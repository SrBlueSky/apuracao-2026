/* desenho.js — o desenho em WebGL 2, sem biblioteca.
 *
 * Tudo é desenhado no espaço de Dália: ela fica na origem, o chão passa por baixo, X é a direita,
 * Y é para cima e Z é para trás da câmera. O planeta é uma esfera de verdade, mas durante a corrida
 * ele é "aberto" em volta dela por um fator k (dobra): a distância até ela não muda, só a curvatura
 * diminui, e assim dá para ver mais longe num planeta pequeno. Com k = 1 é a bola exata.
 *
 * Global: window.Desenho */
(function (root) {
  "use strict";

  var Mat = root.Mat, SUB = 6;           // cada casa vira SUB × SUB quadradinhos, para o estofado ter volume

  /* ---------- shaders ---------- */

  var DOBRA = `
    uniform mat3 uQuadro;                // direção no planeta -> espaço de Dália
    uniform float uK, uRV;               // fator de abertura e raio visível (k × raio)
    void dobrar(vec3 dir, out vec3 n2, out mat3 giro) {
      vec3 d = uQuadro * dir;
      float r = length(d.xz), t = atan(r, d.y), u = t / uK;
      vec3 a = r > 1e-5 ? vec3(d.x / r, 0., d.z / r) : vec3(1., 0., 0.);
      vec3 lado = vec3(a.z, 0., -a.x);
      vec3 e1 = cos(t) * a - vec3(0., sin(t), 0.), e2 = cos(u) * a - vec3(0., sin(u), 0.);
      n2 = sin(u) * a + vec3(0., cos(u), 0.);
      vec3 n1 = sin(t) * a + vec3(0., cos(t), 0.);
      giro = (mat3(e2, n2, lado) * transpose(mat3(e1, n1, lado))) * uQuadro;
    }`;

  var PLANETA_V = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aDir; layout(location=1) in vec3 aTu; layout(location=2) in vec3 aTv;
    layout(location=3) in vec4 aUV; layout(location=4) in float aCel;
    uniform mat4 uVP; uniform float uFofo;
    ${DOBRA}
    out vec4 vUV; out vec3 vPos, vN, vTu, vTv; flat out int vCel;
    void main() {
      vec3 n; mat3 g; dobrar(aDir, n, g);
      vec2 c = abs(cos(3.14159265 * aUV.xy));
      float h = uFofo * sqrt(c.x * c.y);
      vPos = n * (uRV + h) - vec3(0., uRV, 0.);
      vN = n; vTu = g * aTu; vTv = g * aTv; vUV = aUV; vCel = int(aCel + .5);
      gl_Position = uVP * vec4(vPos, 1.);
    }`;

  var PLANETA_F = `#version 300 es
    precision highp float;
    in vec4 vUV; in vec3 vPos, vN, vTu, vTv; flat in int vCel;
    uniform sampler2D uEstado, uTecido, uChita;
    uniform vec3 uLuz, uOlho, uFio, uSombra, uBorda; uniform float uFofo;
    out vec4 cor;
    float alto(vec2 p) { vec2 c = abs(cos(3.14159265 * p)); return sqrt(c.x * c.y + 1e-4); }
    // costura tracejada ao longo de x, em y = .5
    float ponto(vec2 p, vec2 f, float larg, float n) {
      float aa = max(f.y, .003), l = 1. - smoothstep(larg - aa, larg + aa, abs(p.y - .5));
      float t = abs(fract(p.x * n + .5) - .5), ab = max(f.x * n, .02);
      float tr = 1. - smoothstep(.29 - ab, .29 + ab, t);
      return l * mix(tr, .58, smoothstep(.25, .7, ab)) * min(1., larg / aa);
    }
    void main() {
      vec2 p = vUV.xy, f = fwidth(p);
      vec4 e = texelFetch(uEstado, ivec2(vCel, 0), 0);
      float d = clamp(.5 * max(f.x, f.y), .012, .2);
      vec2 gr = vec2(alto(p + vec2(d, 0.)) - alto(p - vec2(d, 0.)), alto(p + vec2(0., d)) - alto(p - vec2(0., d))) / (2. * d);
      vec3 N = normalize(vN - uFofo * 1.15 * (gr.x * vTu + gr.y * vTv));

      vec2 q = p - .5; float r = length(q), a = atan(q.y, q.x);
      float flor = r * (1. - .17 * cos(a * 6.));
      float m = e.r > .995 ? 1. : smoothstep(0., .03, e.r * .9 - flor);
      // beirada da chita: corte em zigue-zague e pesponto claro
      int b = int(e.b * 255. + .5); float beira = 9., ao = 0.;
      if ((b & 1) != 0 && p.y < beira) { beira = p.y; ao = p.x; }
      if ((b & 2) != 0 && 1. - p.x < beira) { beira = 1. - p.x; ao = p.y; }
      if ((b & 4) != 0 && 1. - p.y < beira) { beira = 1. - p.y; ao = p.x; }
      if ((b & 8) != 0 && p.x < beira) { beira = p.x; ao = p.y; }
      float zig = abs(fract(ao * 7.) - .5) * 2.;
      m *= smoothstep(-.012, .012, beira - .035 - .045 * zig);

      vec3 pano = texture(uTecido, vUV.zw * .5).rgb, chita = texture(uChita, vUV.zw * .25).rgb;
      vec3 base = mix(pano, chita, m);
      float borda = m * (1. - smoothstep(.012, .03, abs(beira - .125))) * (1. - smoothstep(.27, .33, abs(fract(ao * 6.) - .5)));
      base = mix(base, vec3(1., .96, .86), borda);

      float longe = smoothstep(.12, .42, max(f.x, f.y));
      float meio = smoothstep(.1, .16, r);
      vec3 fio = mix(uFio, vec3(1., .97, .9), m * .55);
      float s1 = max(ponto(p, f, .021, 5.), ponto(p.yx, f.yx, .021, 5.)) * meio;
      float s2 = max(ponto(p + vec2(0., .03), f, .03, 5.), ponto(p.yx + vec2(.03, 0.), f.yx, .03, 5.)) * meio;
      base *= 1. - .2 * s2 * (1. - s1) * (1. - longe);
      base = mix(base, fio, s1 * mix(.95, .55, longe));

      float vale = alto(p);
      base *= mix(vec3(.88, .78, .74), vec3(1.), smoothstep(0., .6, vale));
      base *= 1. - e.g * .42 * (1. - smoothstep(.1, .44, r));

      vec3 V = normalize(uOlho - vPos);
      float dl = dot(N, uLuz) * .5 + .5;
      vec3 luz = mix(uSombra, vec3(1.06, 1.04, 1.), smoothstep(.22, .88, dl));
      base *= luz;
      float fr = pow(1. - clamp(dot(vN, V), 0., 1.), 3.);
      base = mix(base, uBorda, fr * .5);
      base += e.a * vec3(1., .95, .8) * .45 * (1. - smoothstep(.1, .62, r));
      cor = vec4(base, 1.);
    }`;

  var PECA_V = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCor;
    layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iCor;
    uniform mat4 uVP; uniform vec3 uLuz, uOlho; uniform float uRV, uSombreando;
    out vec3 vPos, vN, vObj; out vec4 vCor;
    void main() {
      vec4 p = vec4(aPos, 1.);
      vec3 w = vec3(dot(iA, p), dot(iB, p), dot(iC, p));
      vN = vec3(dot(cross(iB.xyz, iC.xyz), aNor), dot(cross(iC.xyz, iA.xyz), aNor), dot(cross(iA.xyz, iB.xyz), aNor));
      vObj = aPos; vCor = vec4(mix(aCor.rgb, aCor.rgb * iCor.rgb, aCor.a), iCor.a); vPos = w;
      if (uSombreando > .5) {              // cai no chão: raio contra a esfera do planeta
        vec3 o = w + vec3(0., uRV, 0.); float R = uRV + .05, b = dot(o, uLuz), c = dot(o, o) - R * R, h = b * b - c;
        if (h < 0. || b < .22 * length(o)) { gl_Position = vec4(2., 2., 2., 1.); return; }   // nem no lado escuro
        vec3 s = o - uLuz * (b - sqrt(h)) - vec3(0., uRV, 0.);
        if (c < 0.) s = w;
        gl_Position = uVP * vec4(s + normalize(uOlho - s) * min(.4, .3 * length(uOlho - s)), 1.);   // um tico à frente do estofado
        return;
      }
      gl_Position = uVP * vec4(w, 1.);
    }`;

  var PECA_F = `#version 300 es
    precision highp float;
    in vec3 vPos, vN, vObj; in vec4 vCor;
    uniform vec3 uLuz, uOlho, uSombra, uBorda; uniform sampler2D uRuido; uniform float uSombreando;
    out vec4 cor;
    void main() {
      if (uSombreando > .5) { cor = vec4(uSombra, 1.); return; }
      vec3 N = normalize(gl_FrontFacing ? vN : -vN), V = normalize(uOlho - vPos);   // pano fino tem dois lados
      float dl = dot(N, uLuz) * .5 + .5;
      float felpa = texture(uRuido, vObj.xz * 2.3 + vObj.yy * vec2(1.7, 2.1)).r;
      vec3 c = vCor.rgb * mix(1., .72 + .36 * felpa, 1. - .6 * vCor.a);
      c *= mix(uSombra * .92, vec3(1.08, 1.05, 1.), smoothstep(.12, .86, dl));
      float fr = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
      c = mix(c, uBorda, fr * .34);
      float br = pow(max(dot(N, normalize(uLuz + V)), 0.), 38.) * vCor.a;
      cor = vec4(c + br * .75, 1.);
    }`;

  var CEU_V = `#version 300 es
    precision highp float;
    out vec2 vT;
    void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vT = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;

  var CEU_F = `#version 300 es
    precision highp float;
    in vec2 vT; uniform vec3 uC1, uC2; uniform vec2 uTela; uniform float uTrama; out vec4 cor;
    void main() {
      vec3 c = mix(uC2, uC1, smoothstep(.25, 1., vT.y));
      vec2 q = gl_FragCoord.xy / uTrama; vec2 i = floor(q); float par = mod(i.x + i.y, 2.);
      vec2 g = fract(q) - .5; float l = par > .5 ? g.x : g.y;
      c *= 1. + .035 * (1. - 8. * l * l) - .012;
      cor = vec4(c, 1.);
    }`;

  var BORDADO_V = `#version 300 es
    precision highp float;
    layout(location=0) in vec4 aOnde; layout(location=1) in vec4 aCaixa;     // direção + tamanho; recorte no atlas
    uniform mat4 uVista, uProj; uniform mat3 uGiro; out vec2 vT;
    void main() {
      vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
      vec4 v = uVista * vec4(uGiro * aOnde.xyz * 60., 0.); v.w = 1.;
      float g = aOnde.x * 9.; vec2 q = (c - .5) * vec2(aCaixa.z / aCaixa.w, 1.) * aOnde.w; 
      if (aCaixa.z < .2) q = mat2(cos(g), sin(g), -sin(g), cos(g)) * q;
      v.xy += q;
      vT = aCaixa.xy + vec2(c.x, 1. - c.y) * aCaixa.zw;
      gl_Position = uProj * v;
    }`;
  var BORDADO_F = `#version 300 es
    precision highp float;
    in vec2 vT; uniform sampler2D uAtlas; out vec4 cor;
    void main() { cor = texture(uAtlas, vT); if (cor.a < .01) discard; }`;

  /* ---------- álgebra da câmera (matrizes 4 × 4 em colunas) ---------- */

  function perspectiva(fov, asp, z0, z1, sx, sy) {   // sx, sy: empurra o quadro para um lado da tela
    var f = 1 / Math.tan(fov / 2);
    return [f / asp, 0, 0, 0, 0, f, 0, 0, -(sx || 0), -(sy || 0), (z1 + z0) / (z0 - z1), -1, 0, 0, 2 * z1 * z0 / (z0 - z1), 0];
  }
  function mirar(o, a) {
    var z = nor([o[0] - a[0], o[1] - a[1], o[2] - a[2]]), x = nor([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -esc(x, o), -esc(y, o), -esc(z, o), 1];
  }
  function vezes4(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var l = 0; l < 4; l++) o[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
    return o;
  }
  function nor(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function esc(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function f3(hex) { return root.Estampas.rgb(hex).map(function (x) { return x / 255; }); }

  /* ---------- motor ---------- */

  function criar(tela) {
    var gl = tela.getContext("webgl2", { antialias: true, alpha: false, stencil: true, powerPreference: "high-performance" });
    if (!gl) return null;
    var modelos = root.Formas.criar(), D = { gl: gl }, prog = {}, vaos = {}, lotes = {}, tex = {}, planeta = null, pal = null, estado = null;
    var aniso = null, bordados = null, nBordados = 0;

    function programa(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) {
        var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("shader: " + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("programa: " + gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u };
    }

    function textura(fonte, repete) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !repete);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      if (aniso && repete) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }

    function atributo(onde, tam, passo, desl, div) {
      gl.enableVertexAttribArray(onde); gl.vertexAttribPointer(onde, tam, gl.FLOAT, false, passo, desl);
      if (div) gl.vertexAttribDivisor(onde, div);
    }

    function montar() {
      aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      prog = { planeta: programa(PLANETA_V, PLANETA_F), peca: programa(PECA_V, PECA_F), ceu: programa(CEU_V, CEU_F), bordado: programa(BORDADO_V, BORDADO_F) };
      vaos = { vazio: gl.createVertexArray() };
      Object.keys(modelos).forEach(function (nome) {
        var m = modelos[nome], v = gl.createVertexArray(), l = lotes[nome] || (lotes[nome] = { dados: new Float32Array(16 * 32), n: 0 });
        gl.bindVertexArray(v);
        [[m.pos, 3], [m.nor, 3], [m.cor, 4]].forEach(function (x, i) {
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, x[0], gl.STATIC_DRAW); atributo(i, x[1], 0, 0);
        });
        l.buf = gl.createBuffer(); l.cabe = 0;
        gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
        for (var i = 0; i < 4; i++) atributo(3 + i, 4, 64, i * 16, 1);
        vaos[nome] = v;
      });
      tex.ruido = textura(root.Estampas.ruido(), true);
      tex.estado = gl.createTexture();
      montarCeu();
    }

    function montarCeu() {                 // onde ficam lua, nuvens e estrelas; fixos no céu do planeta
      var l = [], rnd = root.Regras.sorteio(77), i;
      function por(d, tam, x, y, w, h) { d = nor(d); l.push(d[0], d[1], d[2], tam, x / 1024, y / 1024, w / 1024, h / 1024); }
      por([0.75, 0.62, 0.5], 17, 0, 0, 512, 512);
      for (i = 0; i < 150; i++) {
        var y = 1 - 2 * (i + 0.5) / 150, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * 0.5, k = i % 5;
        por([r * Math.cos(a), y, r * Math.sin(a)], k === 0 ? 3.1 : k < 3 ? 1.9 : 2.3, k < 3 ? 0 : k === 3 ? 128 : 256, 512, 128, 128);
      }
      for (i = 0; i < 16; i++) {
        y = 1 - 2 * (i + 0.5) / 16; r = Math.sqrt(1 - y * y); a = i * 2.39996 + 1;
        if (i % 2) por([r * Math.cos(a), y, r * Math.sin(a)], 9 + rnd() * 3, 512, 0, 512, 256); else por([r * Math.cos(a), y, r * Math.sin(a)], 7 + rnd() * 2, 512, 256, 512, 256);
      }
      nBordados = l.length / 8;
      bordados = gl.createVertexArray(); gl.bindVertexArray(bordados);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.STATIC_DRAW);
      atributo(0, 4, 32, 0, 1); atributo(1, 4, 32, 16, 1);
    }

    D.planeta = function (malha) {
      if (planeta) { gl.deleteVertexArray(planeta.vao); planeta.bufs.forEach(function (b) { gl.deleteBuffer(b); }); }
      var V = SUB + 1, d = new Float32Array(malha.n * V * V * 14), ix = new Uint32Array(malha.n * SUB * SUB * 6), o = 0, q = 0;
      function em(k, u, v) {
        var c = malha.cel[k], a = malha.vert[c[0]], b = malha.vert[c[1]], e = malha.vert[c[2]], f = malha.vert[c[3]], r = [0, 1, 2].map(function (i) {
          return (1 - v) * ((1 - u) * a[i] + u * b[i]) + v * (u * e[i] + (1 - u) * f[i]);
        });
        return nor(r);
      }
      for (var c = 0; c < malha.n; c++) {
        var base = o / 14, fi = malha.coluna(c), fj = malha.linha(c), ff = malha.face(c);
        for (var j = 0; j < V; j++) for (var i = 0; i < V; i++) {
          var u = i / SUB, v = j / SUB, p = em(c, u, v), e = 0.01;
          var a = em(c, u + e, v), b = em(c, u - e, v), f = em(c, u, v + e), g = em(c, u, v - e);
          d.set(p, o); d.set(nor([a[0] - b[0], a[1] - b[1], a[2] - b[2]]), o + 3); d.set(nor([f[0] - g[0], f[1] - g[1], f[2] - g[2]]), o + 6);
          d[o + 9] = u; d[o + 10] = v; d[o + 11] = fi + u + ff * 1.37; d[o + 12] = fj + v + ff * 2.21; d[o + 13] = c;
          o += 14;
        }
        for (j = 0; j < SUB; j++) for (i = 0; i < SUB; i++) {
          var z = base + j * V + i;
          ix[q++] = z; ix[q++] = z + 1; ix[q++] = z + V + 1; ix[q++] = z; ix[q++] = z + V + 1; ix[q++] = z + V;
        }
      }
      var vao = gl.createVertexArray(), b1 = gl.createBuffer(), b2 = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      atributo(0, 3, 56, 0); atributo(1, 3, 56, 12); atributo(2, 3, 56, 24); atributo(3, 4, 56, 36); atributo(4, 1, 56, 52);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b2); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      planeta = { malha: malha, vao: vao, bufs: [b1, b2], n: q };
      estado = new Uint8Array(malha.n * 4);
      gl.bindTexture(gl.TEXTURE_2D, tex.estado);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, malha.n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, estado);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return estado;
    };

    D.paleta = function (p) {
      if (pal === p) return;
      ["tecido", "chita", "atlas"].forEach(function (k) { if (tex[k]) gl.deleteTexture(tex[k]); });
      tex.tecido = textura(root.Estampas.tecido(p.tecido, p.pano, p.pano2), true);
      tex.chita = textura(root.Estampas.chita(p.chita), true);
      tex.atlas = textura(root.Estampas.ceu(p), false);
      pal = p;
      D.cores = { c1: f3(p.ceu[0]), c2: f3(p.ceu[1]), fio: f3(p.fio), sombra: f3(p.sombra), borda: f3(p.borda) };
    };

    D.tamanho = function (w, h) { if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; } };

    // Uma peça a mais no lote do modelo: matriz 3 × 4, cor e brilho.
    D.por = function (nome, m, c, brilho) {
      var l = lotes[nome], o = l.n * 16;
      if (o + 16 > l.dados.length) { var maior = new Float32Array(l.dados.length * 2); maior.set(l.dados); l.dados = maior; }
      var d = l.dados;
      for (var i = 0; i < 12; i++) d[o + i] = m[i];
      if (c) { d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; } else d[o + 12] = d[o + 13] = d[o + 14] = 1;
      d[o + 15] = brilho || 0;
      l.n++;
    };
    D.limpar = function () { for (var k in lotes) lotes[k].n = 0; };

    // cena: { olho, alvo, fov, quadro (9 números em colunas), k, raio, luz, semSombra: {modelo: true}, ceuParado }
    D.quadro = function (cena) {
      if (gl.isContextLost() || !planeta || !pal) return;
      var W = tela.width, H = tela.height, RV = cena.raio * cena.k, C = D.cores, u;
      var proj = perspectiva(cena.fov, W / H, 0.1, 130, cena.sx, cena.sy), vista = mirar(cena.olho, cena.alvo), vp = vezes4(proj, vista), luz = nor(cena.luz);
      gl.viewport(0, 0, W, H);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST);

      gl.useProgram(prog.ceu.p); u = prog.ceu.u; gl.bindVertexArray(vaos.vazio);
      gl.uniform3fv(u.uC1, C.c1); gl.uniform3fv(u.uC2, C.c2); gl.uniform1f(u.uTrama, Math.max(2, cena.escala * 3));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog.bordado.p); u = prog.bordado.u; gl.bindVertexArray(bordados);
      gl.uniformMatrix4fv(u.uVista, false, vista); gl.uniformMatrix4fv(u.uProj, false, proj); gl.uniformMatrix3fv(u.uGiro, false, cena.ceu || cena.quadro);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.atlas); gl.uniform1i(u.uAtlas, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nBordados);
      gl.disable(gl.BLEND);

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
      gl.useProgram(prog.planeta.p); u = prog.planeta.u; gl.bindVertexArray(planeta.vao);
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix3fv(u.uQuadro, false, cena.quadro);
      gl.uniform1f(u.uK, cena.k); gl.uniform1f(u.uRV, RV); gl.uniform1f(u.uFofo, cena.fofo);
      gl.uniform3fv(u.uLuz, luz); gl.uniform3fv(u.uOlho, cena.olho); gl.uniform3fv(u.uFio, C.fio); gl.uniform3fv(u.uSombra, C.sombra); gl.uniform3fv(u.uBorda, C.borda);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.estado); gl.uniform1i(u.uEstado, 0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, planeta.malha.n, 1, gl.RGBA, gl.UNSIGNED_BYTE, estado);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.tecido); gl.uniform1i(u.uTecido, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.chita); gl.uniform1i(u.uChita, 2);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);   // marca onde há chão
      gl.drawElements(gl.TRIANGLES, planeta.n, gl.UNSIGNED_INT, 0);
      gl.disable(gl.STENCIL_TEST);

      gl.disable(gl.CULL_FACE);
      gl.useProgram(prog.peca.p); u = prog.peca.u;
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uLuz, luz); gl.uniform3fv(u.uOlho, cena.olho); gl.uniform1f(u.uRV, RV);
      gl.uniform3fv(u.uSombra, C.sombra); gl.uniform3fv(u.uBorda, C.borda);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.ruido); gl.uniform1i(u.uRuido, 0);
      var nomes = Object.keys(lotes).filter(function (k) { return lotes[k].n; });
      nomes.forEach(function (k) {
        var l = lotes[k]; gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
        if (l.cabe < l.dados.length) { gl.bufferData(gl.ARRAY_BUFFER, l.dados.byteLength, gl.DYNAMIC_DRAW); l.cabe = l.dados.length; }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.dados, 0, l.n * 16);
      });
      // sombras: só onde há chão, e uma vez só (o estêncil não deixa escurecer duas vezes)
      gl.uniform1f(u.uSombreando, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      nomes.forEach(function (k) {
        if (cena.semSombra && cena.semSombra[k]) return;
        gl.bindVertexArray(vaos[k]); gl.drawArraysInstanced(gl.TRIANGLES, 0, modelos[k].n, lotes[k].n);
      });
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(u.uSombreando, 0);
      nomes.forEach(function (k) { gl.bindVertexArray(vaos[k]); gl.drawArraysInstanced(gl.TRIANGLES, 0, modelos[k].n, lotes[k].n); });
      gl.bindVertexArray(null);
    };

    tela.addEventListener("webglcontextlost", function (e) { e.preventDefault(); });
    tela.addEventListener("webglcontextrestored", function () {   // tudo o que era do contexto antigo já se foi: refaz
      var m = planeta && planeta.malha, q = pal;
      planeta = pal = null; tex = {}; montar();
      if (m) D.planeta(m); if (q) D.paleta(q);
      if (D.aoVoltar) D.aoVoltar();
    });
    montar();
    return D;
  }

  root.Desenho = { criar: criar, f3: f3 };
})(window);
