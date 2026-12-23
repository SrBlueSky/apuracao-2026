/* malha.js — geometria PURA do planeta (sem DOM, sem WebGL).
 *
 * O planeta é uma esfera de verdade, coberta por casas de quatro lados. Ela nasce de um cubo:
 * seis faces de N × N casas, sopradas até virar bola e depois relaxadas para as casas ficarem
 * com áreas parecidas. Toda casa tem quatro vizinhas, inclusive perto dos oito cantos do cubo,
 * então "seguir reto" e "virar" sempre fazem sentido. Uma volta reta tem 4 × N casas.
 *
 * Lados da casa (anti-horário, vista de fora): 0 baixo, 1 direita, 2 cima, 3 esquerda.
 * Quem sai pelo lado d vira à esquerda com d + 1 e à direita com d + 3 (módulo 4).
 *
 * UMD: window.Malha no navegador; require() no Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Malha = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Cada face: eixo u (direita), eixo v (cima) e eixo w (para fora), com u × v = w.
  var FACES = [
    { nome: "frente",   u: [1, 0, 0],  v: [0, 1, 0],  w: [0, 0, 1] },
    { nome: "direita",  u: [0, 0, -1], v: [0, 1, 0],  w: [1, 0, 0] },
    { nome: "tras",     u: [-1, 0, 0], v: [0, 1, 0],  w: [0, 0, -1] },
    { nome: "esquerda", u: [0, 0, 1],  v: [0, 1, 0],  w: [-1, 0, 0] },
    { nome: "topo",     u: [1, 0, 0],  v: [0, 0, -1], w: [0, 1, 0] },
    { nome: "fundo",    u: [1, 0, 0],  v: [0, 0, 1],  w: [0, -1, 0] }
  ];
  var RELAXAR = 4;        // passadas de relaxamento: mais que isso só encolhe as casas dos cantos
  var guardadas = {};

  function normalizar(a) {
    var l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  function area(a, b, c, d) {   // quadrilátero abcd, pelas diagonais
    var p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    return Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]) / 2;
  }

  function criar(N) {
    if (guardadas[N]) return guardadas[N];
    var vert = [], achado = new Map(), cel = [], n = 6 * N * N;

    function vertice(p) {        // os vértices das bordas são compartilhados entre as faces
      var k = Math.round(p[0] * 1e5) + "," + Math.round(p[1] * 1e5) + "," + Math.round(p[2] * 1e5);
      if (!achado.has(k)) { achado.set(k, vert.length); vert.push(p); }
      return achado.get(k);
    }

    FACES.forEach(function (F) {
      var g = [];
      for (var j = 0; j <= N; j++) for (var i = 0; i <= N; i++) {
        var a = Math.tan((i / N - 0.5) * Math.PI / 2), b = Math.tan((j / N - 0.5) * Math.PI / 2);
        g.push(vertice(normalizar([0, 1, 2].map(function (q) { return F.w[q] + a * F.u[q] + b * F.v[q]; }))));
      }
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
        var o = j * (N + 1) + i;
        cel.push([g[o], g[o + 1], g[o + N + 2], g[o + N + 1]]);
      }
    });

    var deQuem = vert.map(function () { return []; });
    cel.forEach(function (c, i) { c.forEach(function (v) { deQuem[v].push(i); }); });

    function centroDe(c) {
      return normalizar([0, 1, 2].map(function (q) {
        return vert[c[0]][q] + vert[c[1]][q] + vert[c[2]][q] + vert[c[3]][q];
      }));
    }

    for (var k = 0; k < RELAXAR; k++) {
      var cs = cel.map(centroDe);
      var as = cel.map(function (c) { return area(vert[c[0]], vert[c[1]], vert[c[2]], vert[c[3]]); });
      vert = vert.map(function (_, v) {
        var s = [0, 0, 0];
        deQuem[v].forEach(function (c) { for (var q = 0; q < 3; q++) s[q] += cs[c][q] * as[c]; });
        return normalizar(s);
      });
    }

    // vizinhança: duas casas que dividem uma aresta
    var viz = new Int32Array(n * 4), ent = new Uint8Array(n * 4), arestas = new Map();
    cel.forEach(function (c, i) {
      for (var e = 0; e < 4; e++) {
        var a = c[e], b = c[(e + 1) & 3], ch = Math.min(a, b) * 100000 + Math.max(a, b);
        if (!arestas.has(ch)) { arestas.set(ch, i * 4 + e); continue; }
        var o = arestas.get(ch), oc = o >> 2, oe = o & 3;
        viz[i * 4 + e] = oc; ent[i * 4 + e] = oe;
        viz[o] = i; ent[o] = e;
      }
    });

    var viz8 = cel.map(function (c, i) {
      var s = new Set();
      c.forEach(function (v) { deQuem[v].forEach(function (o) { if (o !== i) s.add(o); }); });
      return Array.from(s);
    });

    var centro = new Float32Array(n * 3), meio = new Float32Array(n * 12);
    var areaTotal = 0;
    cel.forEach(function (c, i) {
      centro.set(centroDe(c), i * 3);
      for (var e = 0; e < 4; e++) {
        var a = vert[c[e]], b = vert[c[(e + 1) & 3]];
        meio.set(normalizar([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), i * 12 + e * 3);
      }
      areaTotal += area(vert[c[0]], vert[c[1]], vert[c[2]], vert[c[3]]);
    });

    var m = {
      N: N, n: n, vert: vert, cel: cel, viz: viz, ent: ent, viz8: viz8, centro: centro, meio: meio,
      raio: Math.sqrt(n / areaTotal),       // com este raio, a casa média tem lado 1
      cantos: deQuem.reduce(function (l, d, v) { if (d.length === 3) l.push(v); return l; }, []),
      idx: function (f, i, j) { return f * N * N + j * N + i; },
      face: function (c) { return Math.floor(c / (N * N)); },
      coluna: function (c) { return (c % (N * N)) % N; },
      linha: function (c) { return Math.floor((c % (N * N)) / N); }
    };
    guardadas[N] = m;
    return m;
  }

  // Casa seguinte em linha reta. Devolve casa * 4 + direção nova.
  function reto(m, c, d) {
    var k = c * 4 + d;
    return m.viz[k] * 4 + ((m.ent[k] + 2) & 3);
  }

  // Ponto (vetor unitário) a uma fração s do caminho entre a casa c e a próxima, pela costura:
  // do centro até o meio da borda e do meio da borda até o outro centro.
  function noCaminho(m, c, d, s, out) {
    var k = c * 4 + d, a, ai, b, bi, t;
    if (s < 0.5) { a = m.centro; ai = c * 3; b = m.meio; bi = k * 3; t = s * 2; }
    else { a = m.meio; ai = k * 3; b = m.centro; bi = m.viz[k] * 3; t = s * 2 - 1; }
    var x = a[ai] + (b[bi] - a[ai]) * t, y = a[ai + 1] + (b[bi + 1] - a[ai + 1]) * t, z = a[ai + 2] + (b[bi + 2] - a[ai + 2]) * t;
    var l = Math.hypot(x, y, z);
    out[0] = x / l; out[1] = y / l; out[2] = z / l;
    return out;
  }

  // Rumo (tangente unitária) no ponto p, olhando para o vetor unitário q.
  function rumo(p, q, out) {
    var d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    var x = q[0] - d * p[0], y = q[1] - d * p[1], z = q[2] - d * p[2], l = Math.hypot(x, y, z) || 1;
    out[0] = x / l; out[1] = y / l; out[2] = z / l;
    return out;
  }

  return { criar: criar, reto: reto, noCaminho: noCaminho, rumo: rumo, FACES: FACES };
});
