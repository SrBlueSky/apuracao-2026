/* cena.js — transforma a partida (regras.js) em imagem: pose de Dália, câmera, flores que abrem,
 * a onda de chita, borboletas, traças, retalhos voando. Não decide nada do jogo.
 * Global: window.Cena */
(function (root) {
  "use strict";

  var Mat = root.Mat, Malha = root.Malha, R = root.Regras, TAU = Math.PI * 2;
  var LONGE = 1e9;

  function lim(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mola(t) {                       // cresce, passa um pouco do ponto e assenta
    if (t <= 0) return 0; if (t >= 1) return 1;
    return 1 - Math.pow(2, -9 * t) * Math.cos(t * 9.5);
  }
  function suave(t) { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }
  function nor(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function esc(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vet(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function tangente(p, v) { var d = esc(p, v); return nor([v[0] - d * p[0], v[1] - d * p[1], v[2] - d * p[2]]); }

  function criar(D, opc) {
    var S = { calma: !!(opc && opc.calma) };           // calma: menos movimento de câmera
    var p, m, pal, cores, est;
    var agora = 0;                                       // relógio da cena
    var tChita, tFlor, tBotao, tChata, tSolto, tCarretel, tBorb, tocou;
    var graos = [], voos = [], bandeiras = null, tBandeiras = LONGE;
    var P = [0, 0, 1], F = [0, 1, 0], corpoF = [0, 1, 0], camF = [0, 1, 0], alvo = [0, 0, 0], tmp = [0, 0, 0];
    var desvio = null, recuo = 0, passada = 0, altSuave = 0, tremor = 0, tFerida = -LONGE, achatar = 0, tPerdeu = LONGE, tFim = LONGE, giroSeta = 0, setaVis = 0, bando = 0;
    var cam = null, camDe = null, camPara = "titulo", camT = 1, camDur = 1;
    var L = { p: [0, 0, 0], n: [0, 1, 0] };               // resultado de dobrar()
    var quadro = new Float32Array(9), dir, U, tras, kAgora = 1, olho = [0, 5, 5];

    /* ---------- começo ---------- */

    S.comecar = function (partida, paleta) {
      p = partida; pal = paleta;
      if (m !== p.m || !est) { m = p.m; est = D.planeta(m); }
      D.paleta(pal);
      var f = root.Desenho.f3;
      cores = { botao: f(pal.botao), flores: pal.flores.map(f), pompons: pal.pompons.map(f), carretel: f(pal.carretel), alfinete: f(pal.alfinete), asas: pal.chita.flores.map(function (x) { return f(x[0]); }).concat([f(pal.chita.miolo)]) };
      tChita = new Float64Array(m.n).fill(LONGE); tFlor = new Float64Array(m.n).fill(-LONGE); tBotao = new Float64Array(m.n).fill(-LONGE);
      tChata = new Float64Array(m.n).fill(-LONGE); tCarretel = new Float64Array(m.n).fill(-LONGE); tBorb = new Float64Array(m.n).fill(-LONGE);
      tSolto = {}; tocou = new Float64Array(m.n).fill(-LONGE);
      for (var c = 0; c < m.n; c++) if (p.chao[c] === R.CHITA) tChita[c] = -LONGE;
      graos = []; voos = []; tBandeiras = LONGE; bandeiras = null;
      desvio = null; altSuave = 0; tremor = 0; recuo = 0; tFerida = -LONGE; tPerdeu = LONGE; tFim = LONGE; setaVis = 0; bando = 0; passada = 0;
      situar(0, true);
    };

    /* ---------- onde está Dália ---------- */

    function rumoDe(c, d, s, out) {        // olha um quarto de casa adiante, para acompanhar a costura
      var q = s + 0.25;
      if (q >= 1) { var k = Malha.reto(m, c, d); c = k >> 2; d = k & 3; q -= 1; }
      Malha.noCaminho(m, c, d, q, alvo);
      return Malha.rumo(P, alvo, out);
    }

    function aproximar(v, meta, a) {       // gira v (tangente em P) na direção de meta, uma fração a do ângulo
      v = tangente(P, v);
      var ang = Math.atan2(esc(vet(v, meta), P), esc(v, meta)) * a, c = Math.cos(ang), s = Math.sin(ang), w = vet(P, v);
      return [v[0] * c + w[0] * s, v[1] * c + w[1] * s, v[2] * c + w[2] * s];
    }

    function situar(dt, ja) {
      Malha.noCaminho(m, p.c, p.d, p.s, P);
      rumoDe(p.c, p.d, p.s, F);
      if (ja) { corpoF = F.slice(); camF = F.slice(); }
      corpoF = aproximar(corpoF, F, 1 - Math.exp(-dt / 0.045));
      camF = aproximar(camF, F, 1 - Math.exp(-dt / (S.calma ? 0.2 : 0.12)));
      U = P; tras = [-camF[0], -camF[1], -camF[2]]; dir = vet(camF, U);
      quadro[0] = dir[0]; quadro[1] = U[0]; quadro[2] = tras[0];
      quadro[3] = dir[1]; quadro[4] = U[1]; quadro[5] = tras[1];
      quadro[6] = dir[2]; quadro[7] = U[2]; quadro[8] = tras[2];
    }

    /* ---------- a dobra, igual à do shader ---------- */

    function dobrar(x, y, z, h) {
      var lx = dir[0] * x + dir[1] * y + dir[2] * z, ly = U[0] * x + U[1] * y + U[2] * z, lz = tras[0] * x + tras[1] * y + tras[2] * z;
      var r = Math.hypot(lx, lz), t = Math.atan2(r, ly), u = t / kAgora, RV = m.raio * kAgora, ax = 1, az = 0;
      if (r > 1e-6) { ax = lx / r; az = lz / r; }
      L.ax = ax; L.az = az; L.st = Math.sin(t); L.ct = Math.cos(t); L.su = Math.sin(u); L.cu = Math.cos(u);
      var n = L.n; n[0] = L.su * ax; n[1] = L.cu; n[2] = L.su * az;
      L.p[0] = n[0] * (RV + h); L.p[1] = n[1] * (RV + h) - RV; L.p[2] = n[2] * (RV + h);
      return L;
    }
    function dobrarVetor(v) {              // leva uma tangente do planeta para o espaço de Dália
      var x = esc(dir, v), y = esc(U, v), z = esc(tras, v);
      var e = L.ct * (L.ax * x + L.az * z) - L.st * y, n = L.st * (L.ax * x + L.az * z) + L.ct * y, l = L.az * x - L.ax * z;
      return [L.cu * L.ax * e + L.su * L.ax * n + L.az * l, -L.su * e + L.cu * n, L.cu * L.az * e + L.su * L.az * n - L.ax * l];
    }
    function some(folga) {                 // atrás do horizonte ou atrás da câmera
      var x = olho[0] - L.p[0], y = olho[1] - L.p[1], z = olho[2] - L.p[2];
      return (x * L.n[0] + y * L.n[1] + z * L.n[2]) / Math.hypot(x, y, z) < -(folga || 0.22);
    }

    function rente(d) { return lim((Math.hypot(olho[0] - L.p[0], olho[1] - L.p[1], olho[2] - L.p[2]) - d) / 0.9, 0, 1); }   // some com o que passa colado na câmera

    // Base da peça em pé no chão, de frente para a câmera e inclinada para ela.
    function emPe(h, inclina, giro, tam) {
      var n = L.n, cx = olho[0] - L.p[0], cy = olho[1] - L.p[1], cz = olho[2] - L.p[2], q = cx * n[0] + cy * n[1] + cz * n[2];
      var z = nor([cx - q * n[0], cy - q * n[1], cz - q * n[2]]), x = vet(n, z);
      var b = Mat.base(x, n, z, [L.p[0] + n[0] * h, L.p[1] + n[1] * h, L.p[2] + n[2] * h]);
      if (inclina) b = Mat.vezes(b, Mat.girarX(inclina));
      if (giro) b = Mat.vezes(b, Mat.girarY(giro));
      if (tam !== undefined && tam !== 1) b = Mat.vezes(b, typeof tam === "number" ? Mat.escala(tam) : Mat.escala(tam[0], tam[1], tam[2]));
      return b;
    }

    /* ---------- acontecimentos ---------- */

    function centro(c) { return [m.centro[c * 3], m.centro[c * 3 + 1], m.centro[c * 3 + 2]]; }
    function distancia(a, b) { return Math.acos(lim(esc(centro(a), centro(b)), -1, 1)) * m.raio; }

    function estourar(c, n, forca, paleta, modelo) {
      var o = centro(c), h = Math.abs(o[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], x = nor(vet(h, o)), z = vet(x, o);
      for (var i = 0; i < n && graos.length < 280; i++) {
        var a = Math.random() * TAU, v = forca * (0.4 + Math.random() * 0.8), s = forca * (0.9 + Math.random() * 1.1);
        graos.push({
          p: [0, 1, 2].map(function (q) { return o[q] * (m.raio + 0.25); }),
          v: [0, 1, 2].map(function (q) { return (x[q] * Math.cos(a) + z[q] * Math.sin(a)) * v + o[q] * s; }),
          t: 0, vida: 0.7 + Math.random() * 0.7, g: Math.random() * TAU, vg: (Math.random() - 0.5) * 14, eixo: Math.random(),
          c: paleta[(Math.random() * paleta.length) | 0], m: modelo || "petala", tam: 0.75 + Math.random() * 0.6
        });
      }
    }

    S.acontecer = function (e) {
      var i;
      if (e.tipo === "abriu") { tFlor[e.c] = agora; estourar(e.c, 5, 1.5, cores.flores); }
      else if (e.tipo === "fechouBotao" || e.tipo === "roeu") { tBotao[e.c] = agora; estourar(e.c, 7, 1.7, cores.flores); }
      else if (e.tipo === "fechou" || e.tipo === "volta") {
        var l = e.linha || e.area.concat(e.borda);
        l.forEach(function (c) {
          var t = agora + distancia(e.c, c) * (e.linha ? 0.035 : 0.06);
          tChita[c] = Math.min(tChita[c], t); tChata[c] = t;
        });
        (e.dentro || []).forEach(function (c) { tBorb[c] = agora + distancia(e.c, c) * 0.06 + 0.15; });
        (e.soltos || []).forEach(soltar);
        if (!S.calma) recuo = 1;           // a câmera recua um passo para mostrar o que floresceu
        for (i = 0; i < l.length; i += Math.max(1, Math.ceil(l.length / 14))) estourar(l[i], 4, 2.3, cores.asas);
      } else if (e.tipo === "venceu") {
        for (i = 0; i < m.n; i++) if (tChita[i] > agora + 5) { tChita[i] = agora + distancia(e.c, i) * 0.075; tChata[i] = tChita[i]; }
        for (i = 0; i < m.n; i++) if (p.borb[i] && tBorb[i] < 0) tBorb[i] = agora + 0.3;
        e.soltos.forEach(soltar);
        tBandeiras = agora + 0.5; estourar(e.c, 40, 3.4, cores.asas);
      } else if (e.tipo === "feriu") {
        tFerida = agora; tremor = S.calma ? 0 : 1;
        estourar(e.c, 14, 2.4, [[1, 0.95, 0.85], cores.flores[0]]);
      } else if (e.tipo === "perdeu") tPerdeu = agora;
      else if (e.tipo === "pousou") { achatar = 1; }
      else if (e.tipo === "carretel") { tCarretel[e.c] = agora; estourar(e.c, 8, 1.8, [cores.carretel]); }
      else if (e.tipo === "borboleta") { voos.push({ c: e.c, t: 0 }); }
      else if (e.tipo === "pegouTraca") { estourar(e.c, 22, 2.8, cores.asas); voos.push({ c: e.c, t: 0 }); }
      else if (e.tipo === "virou") desvio = { v: corpoF.slice(), x: 0 };
      else if (e.tipo === "fim") tFim = agora;
    };
    function soltar(s) { tSolto[s.c] = { t: agora, era: s.era }; }

    // vitrine da abertura: a chita se desenrola atrás dela e, longe da vista, o pano volta
    S.tapete = function (l) { l.forEach(function (c, i) { tChita[c] = tChata[c] = agora - 0.12 + (i % 2 + 1 >> 1) * 0.05; if (p.borb[c]) tBorb[c] = agora + 0.2; }); };
    S.desfazer = function (c) { tChita[c] = LONGE; tFlor[c] = tBotao[c] = tChata[c] = tBorb[c] = -LONGE; };
    S.adiantar = function (seg) { agora += seg; graos = []; };

    /* ---------- câmera ---------- */

    S.camera = function (nome, dur) {
      if (nome === camPara && cam) return;
      camDe = cam; camPara = nome; camT = 0; camDur = S.calma ? 0.01 : dur || 1.4;
    };

    // az: volta em torno dela (0 = atrás, π/2 = lado direito, π = de frente); el: altura
    function posto(nome, asp) {
      var ret = lim((1.25 - asp) / 0.75, 0, 1), perto = Math.max(1, 9.4 / m.raio);
      if (nome === "titulo") return ret < 0.09
        ? { az: 1.86, el: 0.25, d: 4.1, x: 0, y: 0.5, z: 0, fov: 0.86, k: Math.max(1, 6.4 / m.raio), sx: 0.44, sy: -0.06 }
        : { az: 1.86, el: 0.21, d: 4.1 + 2.2 * ret, x: 0, y: 0.62, z: 0, fov: 0.86, k: Math.max(1, 6 / m.raio), sx: 0, sy: 0.02 };
      // no fim o painel ocupa um lado (ou a metade de baixo) e Dália fica no outro
      if (nome === "fim") return { az: 3.6 + Math.sin(agora * 0.4) * 0.3, el: 0.2, d: 4.2 + 2.2 * ret, x: 0, y: 0.5, z: 0, fov: 0.86, k: Math.max(1, 6 / m.raio), sx: ret < 0.09 ? -0.42 : 0, sy: ret < 0.09 ? -0.12 : 0.36 };
      if (nome === "perdeu") return { az: 2.5 + Math.sin(agora * 0.3) * 0.15, el: 0.42, d: 4.1 + 2.0 * ret, x: 0, y: 0.35, z: 0, fov: 0.86, k: Math.max(1, 7 / m.raio), sx: ret < 0.09 ? -0.47 : 0, sy: ret < 0.09 ? 0 : 0.36 };
      if (nome === "globo") return { az: 0.55, el: 0.72, d: m.raio * (3.3 + 2.1 * ret), x: 0, y: -m.raio * 0.82, z: 0, fov: 0.8, k: 1, sx: 0, sy: -0.05 };
      var r = Math.sin(Math.PI * Math.sqrt(recuo));
      return { az: 0, el: 0.93 + 0.05 * ret + 0.04 * r, d: 6.7 + 3.0 * ret + 0.9 * r, x: 0, y: 0.2, z: -1.95 - 0.75 * ret + 0.85 * r, fov: 0.86 + 0.08 * ret + (p ? p.marcha * 0.018 : 0), k: perto, sx: 0, sy: 0.1 };
    }

    function moverCamera(dt, asp) {
      var a = posto(camPara, asp);
      camT = Math.min(1, camT + dt / camDur);
      if (camDe && camT < 1) {
        var t = suave(camT), b = {};
        for (var q in a) b[q] = camDe[q] + (a[q] - camDe[q]) * t;
        a = b;
      } else camDe = null;
      cam = a;
    }

    /* ---------- Dália ---------- */

    function desenharDalia(dt, yaw, alt, vel) {
      var x = p.noAr ? p.xAr / p.lAr : 0, no = p.noAr, vivo = agora < tPerdeu, fim = agora >= tFim;
      if (!fim) passada += dt * vel * TAU * 0.86;
      var f = passada, ca = Math.sin(f), frente1, frente2, tras1, tras2, bob, arfa, cabeca, corpoY = 0.415;
      if (no) {
        var sobe = Math.cos(x * Math.PI);
        frente1 = 1.15 - 0.2 * (1 - sobe); frente2 = 1.0 - 0.1 * (1 - sobe); tras1 = -1.15 + 0.7 * x; tras2 = -1.0 + 0.6 * x;
        arfa = 0.34 * sobe; bob = 0; cabeca = -0.12 * sobe;
        if (p.carretel) arfa += TAU * suave(x);
      } else {
        frente1 = 0.85 * ca; frente2 = 0.85 * Math.sin(f - 0.55); tras1 = 0.85 * Math.sin(f + 2.7); tras2 = 0.85 * Math.sin(f + 2.2);
        bob = 0.055 * Math.abs(Math.sin(f / 2 + 0.6)) ; arfa = 0.085 * Math.sin(f + 1.1); cabeca = -0.07 * Math.sin(f + 0.6);
      }
      if (fim) {                           // comemora aos pulinhos
        var h = Math.abs(Math.sin(agora * 5.2)); alt += 0.42 * h; frente1 = frente2 = 0.9 * h; tras1 = tras2 = -0.7 * h; bob = 0; arfa = 0.22 * h; cabeca = 0.1; yaw += Math.sin(agora * 2.6) * 0.35;
      }
      var rolar = 0;
      if (agora - tFerida < 0.6) { var q = (agora - tFerida) / 0.6; rolar = Math.sin(q * 20) * 0.35 * (1 - q); arfa -= 0.35 * (1 - q); }
      if (!vivo) { var z = suave((agora - tPerdeu) / 0.45); corpoY = 0.415 - 0.23 * z; frente1 = frente2 = 1.45 * z; tras1 = tras2 = -1.45 * z; arfa = 0; bob = 0.01 * Math.sin(agora * 3) * z; cabeca = -0.18 * z; rolar = 0; }
      if (vivo && p.semDano > 0 && p.modo === "correndo" && Math.floor(agora * 14) % 2) return;

      achatar = Math.max(0, achatar - dt * 5.5);
      var am = 1 - 0.2 * Math.sin(achatar * Math.PI) * achatar, lx = 0, lz = 0;
      if (desvio) {                        // arredonda a esquina: escorrega um tiquinho para fora
        desvio.x += dt * vel; var g = 0.85 * desvio.x * Math.exp(-4.4 * desvio.x);
        lx = esc(dir, desvio.v) * g; lz = esc(tras, desvio.v) * g; if (desvio.x > 1.6) desvio = null;
      }
      var B = Mat.juntar(Mat.mover(lx, alt, lz), Mat.girarY(yaw), Mat.escala(1.22 / Math.sqrt(am), 1.22 * am, 1.22 / Math.sqrt(am)));
      var corpo = Mat.juntar(B, Mat.mover(0, corpoY + bob, 0), Mat.girarX(arfa), Mat.girarZ(rolar));
      var cb = Mat.juntar(corpo, Mat.mover(0, 0.175, -0.27), Mat.girarX(cabeca - arfa * 0.35), Mat.girarZ(!vivo ? Math.sin(agora * 4) * 0.12 : 0));
      D.por("corpo", corpo); D.por("cabeca", cb);
      D.por("orelha", Mat.juntar(cb, Mat.mover(0.125, 0.115, 0.0), Mat.girarZ(-0.62 - 0.12 * ca), Mat.girarX(0.25)));
      D.por("orelha", Mat.juntar(cb, Mat.mover(-0.125, 0.115, 0.0), Mat.girarZ(0.62 + 0.12 * ca), Mat.girarX(0.25)));
      D.por("chapeu", Mat.juntar(cb, Mat.mover(0, 0.146 + (no ? 0.05 * Math.max(0, 2 * x - 1) : 0.012 * Math.abs(ca)), -0.15), Mat.girarX(-0.1)));
      D.por("gola", Mat.juntar(corpo, Mat.mover(0, 0.075, -0.265), Mat.girarX(1.05)));
      D.por("lenco", Mat.juntar(corpo, Mat.mover(0, 0.225, -0.2), Mat.girarX(-0.06 - 0.16 * Math.abs(Math.sin(f * 0.5 + 1)) - (no ? 0.35 : 0)), Mat.girarZ(0.08 * Math.sin(f * 0.5))));
      D.por("perna", Mat.juntar(corpo, Mat.mover(0.145, -0.115, -0.2), Mat.girarX(frente1)));
      D.por("perna", Mat.juntar(corpo, Mat.mover(-0.145, -0.115, -0.2), Mat.girarX(frente2)));
      D.por("perna", Mat.juntar(corpo, Mat.mover(0.15, -0.115, 0.23), Mat.girarX(tras1)));
      D.por("perna", Mat.juntar(corpo, Mat.mover(-0.15, -0.115, 0.23), Mat.girarX(tras2)));
      if (!vivo) for (var i = 0; i < 4; i++) {        // botõezinhos rodando em volta da cabeça
        var a = agora * 3 + i / 4 * TAU;
        D.por("botao", Mat.juntar(cb, Mat.mover(Math.cos(a) * 0.36, 0.36, -0.13 + Math.sin(a) * 0.36), Mat.girarX(1.1), Mat.escala(0.2)), cores.asas[i % cores.asas.length], 0.3);
      }
    }

    // As borboletas pegas vão atrás dela: a revoada cresce até nove, quando a meta está cumprida.
    function desenharRevoada(dt, yaw, alt) {
      var n = Math.min(9, p.borbPegas, Math.ceil(9 * p.borbPegas / Math.max(1, p.borbMeta)));
      bando = lim(bando + lim(n - bando, -dt * 5, dt * 5), 0, 9);
      for (var i = 0; i < Math.ceil(bando); i++) {
        var a = i * 2.4 + agora * 0.7, r = 0.6 + 0.16 * (i % 3), s = Math.min(1, bando - i) * (0.62 + 0.09 * (i % 3));
        var b = Mat.juntar(Mat.girarY(yaw), Mat.mover(Math.cos(a) * r, 0.62 + 0.17 * Math.sin(agora * 3.1 + i * 1.7) + 0.06 * i + alt * 0.7, 0.72 + 0.17 * (i % 4) + 0.12 * Math.sin(agora * 2.1 + i)),
          Mat.girarY(0.4 * Math.sin(agora * 1.9 + i * 2)), Mat.girarX(-1.0), Mat.escala(s));
        asas(b, 0.2 + 0.85 * Math.abs(Math.sin(agora * 13 + i * 1.3)), "asaBorboleta", cores.asas[i % cores.asas.length]);
        D.por("corpoBorboleta", b);
      }
    }

    /* ---------- o chão e o que está nele ---------- */

    function desenharCasas() {
      var o = 0, prox = -1;
      if (p.giro && p.modo !== "perdeu") prox = m.viz[p.c * 4 + p.d];
      for (var c = 0; c < m.n; c++, o += 4) {
        var t = p.chao[c], rev = lim((agora - tChita[c]) / 0.42, 0, 1), sombra = 0;
        var mostraFlor = t === R.FLOR || (t === R.CHITA && agora < tChita[c] + 0.2 && tFlor[c] > -LONGE);
        var mostraBotao = t === R.BOTAO || (t === R.CHITA && agora < tChita[c] && tFlor[c] <= -LONGE && tBorb[c] > -LONGE);
        if (mostraFlor || mostraBotao || t === R.ALFINETE || t === R.CARRETEL || tSolto[c] || p.borb[c]) {
          dobrar(m.centro[c * 3], m.centro[c * 3 + 1], m.centro[c * 3 + 2], 0);
          if (!some()) {
            if (mostraBotao) sombra = porBotao(c); else if (mostraFlor) sombra = porFlor(c);
            if (t === R.ALFINETE) { sombra = 0.7; D.por("alfinetes", emPe(0, 0.05, c * 2.4), cores.alfinete, 0.8); }
            if (t === R.CARRETEL) { sombra = 1; porCarretel(c); }
            if (tSolto[c]) porSolto(c);
            if (p.borb[c] && agora > tBorb[c]) porBorboleta(c);
          }
        }
        est[o] = rev * 255; est[o + 1] = sombra * 255;
        if (rev > 0) {
          var b = 0;
          for (var e = 0; e < 4; e++) if (agora < tChita[m.viz[c * 4 + e]] + 0.2) b |= 1 << e;
          est[o + 2] = b;
        } else est[o + 2] = 0;
        est[o + 3] = Math.max(0, 1 - (agora - tocou[c]) * 3) * 200 + (c === prox ? 90 + 50 * Math.sin(agora * 14) : 0);
      }
    }

    function porBotao(c) {
      var s = mola((agora - tBotao[c]) / 0.5), inc = 0.72 + 0.07 * Math.sin(agora * 2.3 + c * 1.7);
      if (s <= 0) return 0;
      D.por("botao", emPe(0.335 * Math.sin(inc) * s + 0.02, inc, agora * 0.5 + c * 1.3, 1.05 * s), cores.botao, 0.55);
      return s;
    }
    function porFlor(c) {
      var s = mola((agora - tFlor[c]) / 0.55), y = 1, inc = 0.5 + 0.06 * Math.sin(agora * 1.8 + c);
      if (agora > tChata[c] && p.chao[c] === R.CHITA) { y = Math.max(0.02, 1 - (agora - tChata[c]) / 0.2); inc *= y; }
      for (var i = 0; i < p.tracas.length; i++) if (p.tracas[i].c === c && p.tracas[i].modo === "roi") inc += 0.18 * Math.sin(agora * 40);
      var g = Math.max(0, 1 - (agora - tFlor[c]) / 0.5);
      D.por("flor", emPe(0.05 + 0.2 * s * y, inc, c * 2.1 + g * g * 4, [1.08 * s, 1.08 * s * y, 1.08 * s]), cores.flores[(c * 7) % cores.flores.length], 0.05);
      return s * y;
    }
    function porCarretel(c) {
      var t = (agora - tCarretel[c]) / 0.5, a = t < 1 ? 1 + 0.45 * Math.sin(t * 16) * (1 - t) : 1;
      D.por("carretel", emPe(0, 0, c, [1.05 / Math.sqrt(a), 1.05 * a, 1.05 / Math.sqrt(a)]), cores.carretel, 0.12);
    }
    function porSolto(c) {                 // alfinetes e carretéis saltam fora quando a chita chega
      var s = tSolto[c], t = agora - s.t;
      if (t > 1) { delete tSolto[c]; return; }
      D.por(s.era === R.ALFINETE ? "alfinetes" : "carretel", emPe(2.6 * t * (1.25 - t) * 1.4, t * 7, c * 2.4 + t * 9, 1 - t * t), s.era === R.ALFINETE ? cores.alfinete : cores.carretel, 0.5);
    }
    function asas(b, bate, modelo, cor) {
      D.por(modelo, Mat.juntar(b, Mat.girarY(-bate)), cor, 0.05);
      D.por(modelo, Mat.juntar(b, Mat.girarY(Math.PI + bate)), cor, 0.05);
    }
    function porBorboleta(c) {
      var t = agora - tBorb[c], s = mola(t / 0.6), h = 0.62 * s + 0.1 * Math.sin(agora * 3 + c * 2);
      var b = Mat.juntar(emPe(h, 0.65, 0.5 * Math.sin(agora * 1.3 + c)), Mat.girarX(-1.1), Mat.escala(1.05 * s));
      asas(b, 0.25 + 0.75 * Math.abs(Math.sin(agora * 9 + c)), "asaBorboleta", cores.asas[c % cores.asas.length]);
      D.por("corpoBorboleta", b);
    }

    function desenharTracas() {
      p.tracas.forEach(function (t, i) {
        Malha.noCaminho(m, t.c, t.d, t.s, tmp);
        var pp = tmp.slice(), k = Malha.reto(m, t.c, t.d), q = [m.centro[(k >> 2) * 3], m.centro[(k >> 2) * 3 + 1], m.centro[(k >> 2) * 3 + 2]];
        dobrar(pp[0], pp[1], pp[2], 0);
        if (some()) return;
        var fr = dobrarVetor(tangente(pp, q)), n = L.n, roi = t.modo === "roi", h = (roi ? 0.46 : 0.6) + 0.06 * Math.sin(agora * 5 + i);
        var z = [-fr[0], -fr[1], -fr[2]], x = vet(n, z), b = Mat.base(x, n, z, [L.p[0] + n[0] * h, L.p[1] + n[1] * h, L.p[2] + n[2] * h]);
        b = Mat.juntar(b, Mat.girarY(t.modo === "tonta" ? agora * 12 : roi ? 0.25 * Math.sin(agora * 22) : 0), Mat.girarX(roi ? -0.5 : 0.1), Mat.escala(1.12));
        D.por("corpoTraca", b);
        var bate = (roi ? 0.25 : 0.55) * Math.sin(agora * (roi ? 12 : 26) + i);
        D.por("asaTraca", Mat.juntar(b, Mat.mover(0.05, 0.07, 0.02), Mat.girarZ(0.25 + bate), Mat.girarX(-Math.PI / 2)), null, 0.05);
        D.por("asaTraca", Mat.juntar(b, Mat.mover(-0.05, 0.07, 0.02), Mat.girarZ(-0.25 - bate), Mat.girarY(Math.PI), Mat.girarX(-Math.PI / 2)), null, 0.05);
      });
    }

    function desenharPompons() {
      m.cantos.forEach(function (v, i) {
        var d = m.vert[v]; dobrar(d[0], d[1], d[2], 0);
        if (some(0.4)) return;
        var tam = 0.92;                    // fora da corrida a câmera anda rente ao chão: não deixa um pompom tapar tudo
        if (camPara !== "jogo") tam *= rente(camPara === "titulo" ? 3.4 : 2);
        if (tam > 0.02) D.por("pompom", emPe(-0.05, 0.05 * Math.sin(agora * 1.4 + i), i, tam), cores.pompons[i % cores.pompons.length]);
      });
    }

    function montarBandeiras() {           // varais entre os pompons: as doze arestas do cubo
      bandeiras = [];
      var q = m.cantos.map(function (v) { return m.vert[v]; });
      q.forEach(function (a, i) {
        q.forEach(function (b, j) {
          if (j <= i || esc(a, b) < 0.2) return;
          var n = Math.max(6, Math.round(Math.acos(esc(a, b)) * m.raio / 0.62));
          for (var t = 0; t < n; t++) {
            var s = (t + 0.5) / n, d = nor([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]);
            bandeiras.push({ d: d, x: tangente(d, b), h: 1.32 - 0.34 * Math.sin(s * Math.PI), i: bandeiras.length });
          }
        });
      });
    }

    function desenharBandeiras() {
      if (agora < tBandeiras) return;
      if (!bandeiras) montarBandeiras();
      bandeiras.forEach(function (b) {
        var s = mola((agora - tBandeiras - (b.i % 11) * 0.05) / 0.7);
        if (s <= 0) return;
        dobrar(b.d[0], b.d[1], b.d[2], b.h);
        if (some(0.3)) return;
        s *= rente(1.9);
        if (s < 0.02) return;
        var x = dobrarVetor(b.x), n = L.n, bal = 0.25 * Math.sin(agora * 2.4 + b.i);
        D.por("bandeirinha", Mat.juntar(Mat.base(x, n, vet(x, n), L.p), Mat.girarX(bal), Mat.escala(s)), cores.asas[b.i % cores.asas.length]);
      });
    }

    function desenharGraos(dt) {
      for (var i = graos.length - 1; i >= 0; i--) {
        var g = graos[i]; g.t += dt;
        if (g.t > g.vida) { graos.splice(i, 1); continue; }
        var r = Math.hypot(g.p[0], g.p[1], g.p[2]), q;
        for (q = 0; q < 3; q++) { g.v[q] -= g.p[q] / r * 6.2 * dt; g.v[q] *= 1 - 0.9 * dt; g.p[q] += g.v[q] * dt; }
        r = Math.hypot(g.p[0], g.p[1], g.p[2]);
        if (r < m.raio + 0.06) for (q = 0; q < 3; q++) { g.p[q] *= (m.raio + 0.06) / r; g.v[q] *= 0.6; }
        dobrar(g.p[0] / r, g.p[1] / r, g.p[2] / r, Math.max(0.06, r - m.raio));
        if (some(0.3)) continue;
        g.g += g.vg * dt;
        var s = g.tam * Math.min(1, (g.vida - g.t) * 4);
        D.por(g.m, Mat.juntar(Mat.mover(L.p[0], L.p[1], L.p[2]), Mat.girarY(g.g), Mat.girarX(g.g * 0.7 + g.eixo * 3), Mat.escala(s)), g.c);
      }
      for (i = voos.length - 1; i >= 0; i--) {   // borboleta pega sobe em espiral
        var v = voos[i]; v.t += dt;
        if (v.t > 0.8) { voos.splice(i, 1); continue; }
        dobrar(m.centro[v.c * 3], m.centro[v.c * 3 + 1], m.centro[v.c * 3 + 2], 0.7 + v.t * 2.6);
        var b = Mat.juntar(emPe(0, 0.2, v.t * 11, 1.2 * (1 - v.t / 0.8)), Mat.girarX(-0.6));
        asas(b, 0.3 + 0.7 * Math.abs(Math.sin(agora * 24)), "asaBorboleta", cores.asas[v.c % cores.asas.length]);
        D.por("corpoBorboleta", b);
      }
    }

    function desenharSeta(dt) {            // roda em volta dela, como bússola, e aponta o que falta
      var volta = p.modo === "volta", quer = camPara === "jogo" && ((p.modo === "correndo" && p.restam <= 12) || volta), c = quer ? R.maisPerto(p) : -1;
      setaVis = lim(setaVis + (c >= 0 ? dt : -dt) * 4, 0, 1);
      if (c >= 0) {
        var d = centro(c), a = Math.atan2(-esc(dir, d), -esc(tras, d)), dif = a - giroSeta;
        dif = Math.atan2(Math.sin(dif), Math.cos(dif)); giroSeta += dif * (1 - Math.exp(-dt / 0.08));
      }
      if (setaVis > 0.01) D.por("seta", Mat.juntar(Mat.mover(0, 0.42, 0), Mat.girarY(giroSeta), Mat.mover(0, 0, -1.25 - 0.09 * Math.sin(agora * 7)), Mat.girarX(0.15), Mat.escala(mola(setaVis))), volta ? cores.asas[0] : cores.botao, 0.05);
    }

    /* ---------- um quadro ---------- */

    S.quadro = function (dt, larg, alt, escala, vel) {
      agora += dt;
      situar(dt);
      moverCamera(dt, larg / alt);
      kAgora = cam.k;
      var h = R.altura(p);
      altSuave += (h - altSuave) * (1 - Math.exp(-dt / 0.09));
      tremor = Math.max(0, tremor - dt * 2.6); recuo = Math.max(0, recuo - dt * 0.85);
      var tx = tremor * tremor * 0.16 * Math.sin(agora * 71), ty = tremor * tremor * 0.13 * Math.sin(agora * 57), segue = 0.42 * altSuave;
      var ce = Math.cos(cam.el), al = [cam.x + tx, cam.y + segue + ty, cam.z];
      olho = [al[0] + cam.d * ce * Math.sin(cam.az), al[1] + cam.d * Math.sin(cam.el), al[2] + cam.d * ce * Math.cos(cam.az)];
      var yaw = Math.atan2(-esc(dir, corpoF), -esc(tras, corpoF)) , ca = Math.cos(cam.az), sa = Math.sin(cam.az), lz = [-0.5, 0.92, 0.42];
      D.limpar();
      desenharCasas(); desenharTracas(); desenharPompons(); desenharBandeiras(); desenharGraos(dt); desenharSeta(dt);
      desenharRevoada(dt, yaw, altSuave);
      desenharDalia(dt, yaw, h, vel === undefined ? R.velocidade(p) : vel);
      D.quadro({
        olho: olho, alvo: al, fov: cam.fov, sx: cam.sx || 0, sy: cam.sy || 0, quadro: quadro, k: kAgora, raio: m.raio, fofo: 0.13, escala: escala,
        luz: [lz[0] * ca + lz[2] * sa, lz[1], -lz[0] * sa + lz[2] * ca]
      });
    };
    S.pronta = function () { est = null; if (p) { var a = p; est = D.planeta(m = a.m); } };   // depois de perder o contexto
    return S;
  }

  root.Cena = { criar: criar };
})(window);
