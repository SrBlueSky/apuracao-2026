/* formas.js — os bonecos do jogo, feitos em código: Dália, botões, flores de fuxico, alfinetes,
 * carretéis, borboletas, traças, a seta e os pompons. Só números: nada de DOM nem de WebGL.
 *
 * Cada modelo sai como { pos, nor, cor } (Float32Array, triângulos soltos). A cor tem um quarto
 * valor: 0 = cor fixa; 1 = multiplicada pela cor da peça na hora de desenhar.
 * Unidade: 1 = uma casa. Dália olha para -Z; o chão é y = 0.
 *
 * UMD: window.Formas no navegador; require() no Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./matriz.js"));
  else root.Formas = factory(root.Mat);
})(typeof self !== "undefined" ? self : this, function (Mat) {
  "use strict";

  var TAU = Math.PI * 2;

  function cor(hex, tinge) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, tinge || 0];
  }
  function tom(x) { return [x, x, x, 1]; }        // recebe a cor da peça, clareada ou escurecida por x

  /* ---------- massa de modelar ---------- */

  function Massa() { this.t = []; }

  Massa.prototype.tri = function (a, b, c, k) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return this;
    this.t.push({ p: [a, b, c], k: k, n: [n[0] / l, n[1] / l, n[2] / l], a: l });
    return this;
  };

  // Superfície f(u, v), u e v de 0 a 1; o lado de fora é du × dv.
  Massa.prototype.grade = function (nu, nv, fn, k) {
    var pts = [], i, j;
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) pts.push(fn(i / nu, j / nv));
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      var o = j * (nu + 1) + i, a = pts[o], b = pts[o + 1], c = pts[o + nu + 2], d = pts[o + nu + 1];
      var q = typeof k === "function" ? k((i + 0.5) / nu, (j + 0.5) / nv) : k;
      this.tri(a, b, c, q); this.tri(a, c, d, q);
    }
    return this;
  };

  function pot(x, e) { return x < 0 ? -Math.pow(-x, e) : Math.pow(x, e); }

  // Elipsoide; com e < 1 fica quadradão (corpo e cabeça de capivara).
  Massa.prototype.bola = function (c, r, k, o) {
    o = o || {};
    var e1 = o.e1 || 1, e2 = o.e2 || 1;
    return this.grade(o.su || 14, o.sv || 9, function (u, v) {
      var f = -u * TAU, t = (v - 0.5) * Math.PI, ct = pot(Math.cos(t), e1), st = pot(Math.sin(t), e1);
      return [c[0] + r[0] * ct * pot(Math.cos(f), e2), c[1] + r[1] * st, c[2] + r[2] * ct * pot(Math.sin(f), e2)];
    }, k);
  };

  // Torno: perfil [[raio, altura], ...] subindo por fora. ks: uma cor, ou uma por trecho.
  Massa.prototype.torno = function (perfil, ks, seg, ondula) {
    var nv = perfil.length - 1;
    return this.grade(seg || 20, nv, function (u, v) {
      var q = perfil[Math.round(v * nv)], f = -u * TAU, r = q[0] * (ondula ? ondula(f, q) : 1);
      return [r * Math.cos(f), q[1], r * Math.sin(f)];
    }, Array.isArray(ks[0]) ? function (u, v) { return ks[Math.min(ks.length - 1, Math.floor(v * nv))]; } : ks);
  };

  // Cápsula do ponto a ao b (raios ra e rb).
  Massa.prototype.tubo = function (a, b, ra, rb, k, seg) {
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]);
    var y = [d[0] / l, d[1] / l, d[2] / l];
    var h = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var x = [h[1] * y[2] - h[2] * y[1], h[2] * y[0] - h[0] * y[2], h[0] * y[1] - h[1] * y[0]], lx = Math.hypot(x[0], x[1], x[2]);
    x = [x[0] / lx, x[1] / lx, x[2] / lx];
    var z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    var perfil = [], i;
    for (i = 0; i <= 3; i++) perfil.push([ra * Math.sin(i / 3 * Math.PI / 2), -ra * Math.cos(i / 3 * Math.PI / 2)]);
    for (i = 0; i <= 3; i++) perfil.push([rb * Math.cos(i / 3 * Math.PI / 2), l + rb * Math.sin(i / 3 * Math.PI / 2)]);
    return this.juntar(new Massa().torno(perfil, k, seg || 8), Mat.base(x, y, z, a));
  };

  // Folha fina com frente e verso: contorno [[x, y], ...] no plano XY, com leve barriga em z.
  Massa.prototype.folha = function (cont, meio, k, barriga) {
    var m = this;
    cont.forEach(function (p, i) {
      var q = cont[(i + 1) % cont.length], z = barriga || 0;
      var a = [meio[0], meio[1], z], b = [p[0], p[1], 0], c = [q[0], q[1], 0];
      m.tri(a, b, c, k); m.tri(a, c, b, k);
    });
    return this;
  };

  Massa.prototype.juntar = function (outra, m) {
    var self = this, esp = (m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])) < 0;
    outra.t.forEach(function (t) {
      var a = Mat.ponto(m, t.p[0]), b = Mat.ponto(m, t.p[1]), c = Mat.ponto(m, t.p[2]);
      if (esp) self.tri(a, c, b, t.k); else self.tri(a, b, c, t.k);
    });
    return this;
  };

  // Normais suaves entre faces que se encontram com menos de `vinco` graus.
  Massa.prototype.pronta = function (vinco) {
    var lim = Math.cos((vinco === undefined ? 48 : vinco) * Math.PI / 180), mapa = new Map(), n = this.t.length;
    var pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), cr = new Float32Array(n * 12);
    function chave(p) { return Math.round(p[0] * 4e3) + "," + Math.round(p[1] * 4e3) + "," + Math.round(p[2] * 4e3); }
    this.t.forEach(function (t) {
      t.p.forEach(function (p) { var k = chave(p); if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(t); });
    });
    this.t.forEach(function (t, i) {
      t.p.forEach(function (p, j) {
        var s = [0, 0, 0];
        mapa.get(chave(p)).forEach(function (o) {
          if (o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2] < lim) return;
          s[0] += o.n[0] * o.a; s[1] += o.n[1] * o.a; s[2] += o.n[2] * o.a;
        });
        var l = Math.hypot(s[0], s[1], s[2]) || 1, q = i * 9 + j * 3;
        pos.set(p, q); nor.set([s[0] / l, s[1] / l, s[2] / l], q); cr.set(t.k, i * 12 + j * 4);
      });
    });
    return { pos: pos, nor: nor, cor: cr, n: n * 3 };
  };

  /* ---------- Dália ---------- */

  var PELO = cor("#b06a36"), PELO2 = cor("#c98a50"), PELO3 = cor("#8a4d26"), ESCURO = cor("#3a2018"), CREME = cor("#fff1d4"),
      PALHA = cor("#f0c659"), PALHA2 = cor("#d9a53c"), VERMELHO = cor("#d81e3f"), ROSA = cor("#ff7fa2"), AMARELO = cor("#ffd23f"),
      BRANCO = cor("#ffffff"), PRETO = cor("#1c1216");

  var CORPO = { c: [0, 0, 0.02], r: [0.25, 0.225, 0.35], e: 0.86 };

  function noCorpo(ang, z, folga) {         // ponto sobre o corpo: ang a partir do alto, z ao longo
    var t = Math.min(0.999, Math.abs((z - CORPO.c[2]) / CORPO.r[2])), k = Math.pow(1 - Math.pow(t, 2 / CORPO.e), CORPO.e / 2) * (folga || 1);
    return [CORPO.r[0] * k * pot(Math.sin(ang), CORPO.e), CORPO.r[1] * k * pot(Math.cos(ang), CORPO.e), z];
  }

  function daliaCorpo() {
    var m = new Massa(), i;
    m.bola(CORPO.c, CORPO.r, function (u, v) { return v < 0.3 ? PELO2 : PELO; }, { su: 22, sv: 14, e1: CORPO.e, e2: CORPO.e });
    m.bola([0, 0.06, -0.24], [0.185, 0.175, 0.16], PELO, { su: 16, sv: 10 });                    // pescoço
    for (i = 0; i < 7; i++) {                                                                      // pesponto nas costas
      var z = -0.1 + i * 0.065;
      m.tubo(noCorpo(-0.17, z, 1.015), noCorpo(0.17, z + 0.012, 1.015), 0.011, 0.011, CREME, 6);
    }
    // remendo de chita no quadril
    m.grade(6, 5, function (u, v) { return noCorpo(0.5 + u * 0.72, 0.28 - v * 0.24, 1.035); }, function (u, v) {
      var a = Math.floor(u * 6), b = Math.floor(v * 5);
      return a === 0 || b === 0 || a === 5 || b === 4 ? CREME : (a + b) % 2 ? ROSA : VERMELHO;
    });
    // etiqueta de pano
    var et = new Massa().folha([[0, 0], [0.13, 0], [0.13, 0.085], [0, 0.085]], [0.065, 0.042], CREME, 0.004)
      .folha([[0.03, 0.03], [0.1, 0.03], [0.1, 0.055], [0.03, 0.055]], [0.065, 0.042], VERMELHO, 0.012);
    m.juntar(et, Mat.juntar(Mat.mover(-0.13, 0.09, 0.3), Mat.girarY(Math.PI * 0.8), Mat.girarX(-0.35)));
    m.bola([0, 0.02, 0.36], [0.05, 0.05, 0.035], PELO3, { su: 10, sv: 6 });
    return m.pronta();
  }

  function daliaCabeca() {
    var m = new Massa();
    m.bola([0, 0.0, -0.13], [0.17, 0.158, 0.21], PELO, { su: 20, sv: 12, e1: 0.8, e2: 0.8 });
    m.bola([0, -0.035, -0.29], [0.138, 0.122, 0.105], function (u, v) { return v < 0.34 ? PELO2 : PELO3; }, { su: 18, sv: 11, e1: 0.68, e2: 0.68 });
    m.bola([0, 0.035, -0.385], [0.082, 0.045, 0.026], ESCURO, { su: 12, sv: 8, e1: 0.8, e2: 0.8 });     // focinho
    m.tubo([0, -0.01, -0.398], [0, -0.075, -0.392], 0.008, 0.008, CREME, 5);                               // boca bordada
    m.tubo([0, -0.075, -0.392], [0.055, -0.098, -0.38], 0.008, 0.008, CREME, 5);
    m.tubo([0, -0.075, -0.392], [-0.055, -0.098, -0.38], 0.008, 0.008, CREME, 5);
    [-1, 1].forEach(function (s) {
      var olho = new Massa().torno([[0, -0.012], [0.04, -0.012], [0.046, 0.004], [0.038, 0.014], [0.03, 0.009], [0, 0.009]], PRETO, 14)
        .bola([0.012, 0.012, 0.011], [0.009, 0.005, 0.009], BRANCO, { su: 6, sv: 4 })
        .bola([-0.012, 0.012, -0.011], [0.006, 0.004, 0.006], BRANCO, { su: 6, sv: 4 });
      m.juntar(olho, Mat.juntar(Mat.mover(s * 0.161, 0.055, -0.2), Mat.girarY(s * 0.32), Mat.girarZ(-s * Math.PI / 2)));
      m.bola([s * 0.15, -0.035, -0.235], [0.022, 0.032, 0.036], ROSA, { su: 8, sv: 6 });                  // bochecha
    });
    return m.pronta();
  }

  function daliaOrelha() {
    return new Massa().bola([0, 0.055, 0], [0.058, 0.066, 0.024], PELO, { su: 12, sv: 8 })
      .bola([0, 0.055, -0.014], [0.034, 0.042, 0.016], ROSA, { su: 10, sv: 6 }).pronta();
  }

  function daliaPerna() {
    return new Massa().tubo([0, 0, 0], [0, -0.19, 0], 0.075, 0.058, PELO, 10)
      .bola([0, -0.232, -0.018], [0.064, 0.042, 0.084], ESCURO, { su: 12, sv: 7 }).pronta();
  }

  function daliaChapeu() {
    var m = new Massa();
    function desfia(f, q) { return q[0] > 0.2 ? 1 + 0.035 * Math.sin(f * 17) + 0.02 * Math.sin(f * 31 + 1) : 1; }
    m.torno([[0, -0.012], [0.14, -0.008], [0.235, 0.012], [0.243, 0.026], [0.14, 0.012], [0.125, 0.014]],
      [PALHA2, PALHA2, PALHA2, PALHA, PALHA], 34, desfia);
    m.torno([[0.13, 0.008], [0.127, 0.045], [0.12, 0.05], [0.112, 0.1], [0.085, 0.128], [0, 0.136]],
      [VERMELHO, VERMELHO, PALHA, PALHA, PALHA], 24);
    // florzinha na fita
    for (var i = 0; i < 5; i++) {
      var a = i / 5 * TAU;
      m.bola([0.035 * Math.cos(a) + 0.075, 0.035 + 0.035 * Math.sin(a), 0.112], [0.024, 0.024, 0.012], ROSA, { su: 7, sv: 5 });
    }
    m.bola([0.075, 0.035, 0.12], [0.018, 0.018, 0.012], AMARELO, { su: 7, sv: 5 });
    return m.pronta();
  }

  function daliaLenco() {                  // a ponta do lenço, que voa para trás
    var m = new Massa(), n = 6;
    m.grade(n, n, function (u, v) {
      var x = (u - 0.5) * 0.36 * (1 - v), y = 0.012 * Math.sin(u * 9) + 0.02 * (1 - Math.pow(2 * u - 1, 2));
      return [x, y, v * 0.3];
    }, function (u, v) { return Math.floor(u * n) % 2 && Math.floor(v * n) % 2 ? AMARELO : v > 0.82 ? CREME : VERMELHO; });
    var verso = new Massa();
    m.t.forEach(function (t) { verso.tri(t.p[0], t.p[2], t.p[1], t.k); });
    return m.juntar(verso, Mat.ident()).pronta();
  }

  function daliaGola() {                   // o lenço amarrado no pescoço
    var m = new Massa();
    m.grade(22, 6, function (u, v) {
      var f = -u * TAU, g = v * TAU, r = 0.03;
      return [(0.17 + r * Math.cos(g)) * Math.cos(f), r * 1.35 * Math.sin(g), (0.16 + r * Math.cos(g)) * Math.sin(f)];
    }, function (u) { return Math.floor(u * 22) % 4 === 0 ? AMARELO : VERMELHO; });
    return m.pronta();
  }

  /* ---------- o que fica no planeta ---------- */

  function botao() {
    var m = new Massa(), i;
    m.torno([[0, -0.045], [0.27, -0.045], [0.315, -0.012], [0.315, 0.026], [0.285, 0.055], [0.235, 0.05], [0.215, 0.022], [0, 0.02]],
      [tom(0.62), tom(0.7), tom(0.94), tom(1.1), tom(1.1), tom(0.8), tom(0.98)], 26);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      m.bola([q[0] * 0.075, 0.021, q[1] * 0.075], [0.04, 0.006, 0.04], tom(0.32), { su: 10, sv: 4 });
    });
    for (i = 0; i < 2; i++) {              // linha em xis
      var s = i ? -1 : 1;
      m.tubo([-0.075, 0.034 + i * 0.01, -0.075 * s], [0.075, 0.034 + i * 0.01, 0.075 * s], 0.017, 0.017, CREME, 6);
    }
    return m.pronta();
  }

  function flor() {
    var m = new Massa(), i, a, FOLHA = cor("#1f9a5b"), FOLHA2 = cor("#157a48");
    function petala(k1, k2, comp, larg, nu, nv) {   // pétala franzida: gordinha na ponta, funda no meio
      return new Massa().grade(nu, nv, function (u, v) {   // quase nada de avesso: ninguém vê
        var f = -u * TAU, t = (v * 0.72 - 0.22) * Math.PI, z = Math.sin(f), l = 0.72 + 0.28 * (0.5 - 0.5 * z);
        return [larg * l * Math.cos(t) * Math.cos(f), 0.055 * Math.sin(t) * (1 - 0.35 * Math.cos(f) * Math.cos(f)) + 0.03 * z * z, comp * Math.cos(t) * z];
      }, function (u, v) { return v < 0.3 ? k2 : k1; });
    }
    for (i = 0; i < 2; i++) {
      a = i * 2.6 + 0.6;
      m.juntar(petala(FOLHA, FOLHA2, 0.17, 0.085, 8, 3), Mat.juntar(Mat.girarY(a), Mat.mover(0, -0.05, -0.3), Mat.girarX(0.25)));
    }
    for (i = 0; i < 6; i++) {
      a = i / 6 * TAU;
      m.juntar(petala(tom(1), tom(0.68), 0.155, 0.135, 11, 4), Mat.juntar(Mat.girarY(a), Mat.mover(0, 0.0, -0.215), Mat.girarX(0.28)));
    }
    for (i = 0; i < 6; i++) {
      a = (i + 0.5) / 6 * TAU;
      m.juntar(petala(tom(1.32), tom(0.9), 0.095, 0.085, 9, 3), Mat.juntar(Mat.girarY(a), Mat.mover(0, 0.055, -0.115), Mat.girarX(0.5)));
    }
    m.torno([[0, 0.05], [0.08, 0.05], [0.092, 0.085], [0.075, 0.11], [0, 0.115]], AMARELO, 14);
    [[-1, 0], [1, 0]].forEach(function (q) { m.bola([q[0] * 0.028, 0.114, 0], [0.013, 0.005, 0.013], ESCURO, { su: 6, sv: 4 }); });
    return m.pronta(80);
  }

  function alfinetes() {                   // três alfinetes cruzados
    var m = new Massa(), ACO = cor("#e8eef4"), ACO2 = cor("#aab7c6");
    [[0.1, 0.0, 0.42, 0.8], [-0.09, 0.07, -0.4, 0.72], [0.0, -0.09, 0.08, 0.92]].forEach(function (a, i) {
      var p = new Massa().torno([[0, 0], [0.026, 0.02], [0.026, a[3] - 0.05], [0.0, a[3] - 0.04]], [ACO2, ACO, ACO], 7)
        .torno([[0, a[3] - 0.075], [0.075, a[3] - 0.045], [0.098, a[3] + 0.02], [0.07, a[3] + 0.085], [0, a[3] + 0.11]], [tom(0.72), tom(0.92), tom(1.08), tom(1.25)], 14);
      m.juntar(p, Mat.juntar(Mat.mover(-a[0] * 1.1, -0.04, -a[1]), Mat.girarZ(-a[2] * 0.75), Mat.girarX(i === 2 ? -0.3 : 0.2)));
    });
    return m.pronta();
  }

  function carretel() {
    var MAD = cor("#e2ad6a"), MAD2 = cor("#b97f42"), perfil = [[0, 0], [0.3, 0], [0.32, 0.03], [0.3, 0.075], [0.2, 0.09]],
        ks = [MAD2, MAD2, MAD, MAD], i;
    for (i = 0; i <= 7; i++) { perfil.push([0.245, 0.1 + i * 0.04], [0.222, 0.12 + i * 0.04]); ks.push(tom(1.08), tom(0.72)); }
    ks.pop(); perfil.pop();
    perfil.push([0.2, 0.41], [0.3, 0.425], [0.32, 0.47], [0.3, 0.5], [0.1, 0.505], [0.08, 0.44], [0, 0.44]);
    ks.push(tom(0.8), MAD, MAD, MAD, MAD2, cor("#8a5a2b"), cor("#6b4320"));
    return new Massa().torno(perfil, ks, 24).tubo([0.23, 0.3, 0.05], [0.4, 0.18, 0.16], 0.016, 0.012, tom(1), 6).pronta(40);
  }

  function asaBorboleta() {                // asa direita, presa em x = 0
    var m = new Massa(), sup = [], inf = [], i;
    for (i = 0; i <= 12; i++) { var a = -0.25 + i / 12 * 1.75, r = 0.33 * (0.72 + 0.28 * Math.sin(i / 12 * Math.PI)); sup.push([0.02 + r * Math.cos(a), 0.02 + r * Math.sin(a)]); }
    for (i = 0; i <= 10; i++) { a = -1.75 + i / 10 * 1.6; r = 0.24 * (0.7 + 0.3 * Math.sin(i / 10 * Math.PI)); inf.push([0.015 + r * Math.cos(a), r * Math.sin(a)]); }
    m.folha([[0, 0]].concat(sup), [0.15, 0.13], tom(1), 0.02).folha([[0, 0]].concat(inf), [0.1, -0.1], tom(0.84), 0.015);
    function pinta(x, y, r, k) { var l = []; for (var j = 0; j < 9; j++) l.push([x + r * Math.cos(j / 9 * TAU), y + r * Math.sin(j / 9 * TAU)]); [0.03, -0.02].forEach(function (z) { m.juntar(new Massa().folha(l, [x, y], k, 0.002), Mat.mover(0, 0, z)); }); }
    pinta(0.19, 0.16, 0.055, CREME); pinta(0.13, -0.11, 0.038, CREME); pinta(0.24, 0.06, 0.028, AMARELO);
    return m.pronta(20);
  }

  function corpoBorboleta() {
    return new Massa().bola([0, 0, 0], [0.028, 0.15, 0.03], ESCURO, { su: 8, sv: 8 }).bola([0, 0.16, 0], [0.036, 0.036, 0.036], ESCURO, { su: 8, sv: 6 })
      .tubo([0.01, 0.18, 0], [0.07, 0.28, 0.02], 0.007, 0.01, ESCURO, 5).tubo([-0.01, 0.18, 0], [-0.07, 0.28, 0.02], 0.007, 0.01, ESCURO, 5).pronta();
  }

  var CINZA = cor("#8d8291"), CINZA2 = cor("#645a6b"), CINZA3 = cor("#c9bfc6");

  function asaTraca() {
    var c = [[0, 0.06], [0.16, 0.16], [0.36, 0.17], [0.42, 0.08], [0.37, -0.06], [0.24, -0.17], [0.09, -0.16], [0, -0.06]];
    var m = new Massa().folha(c, [0.19, 0.02], CINZA3, 0.03), l = [], j;
    for (j = 0; j < 9; j++) l.push([0.25 + 0.06 * Math.cos(j / 9 * TAU), 0.05 + 0.06 * Math.sin(j / 9 * TAU)]);
    [0.034, -0.012].forEach(function (z) { m.juntar(new Massa().folha(l, [0.25, 0.05], CINZA2, 0.002), Mat.mover(0, 0, z)); });
    return m.pronta(20);
  }

  function corpoTraca() {                  // olha para -Z
    var m = new Massa(), i;
    m.bola([0, 0, 0.08], [0.1, 0.1, 0.2], function (u, v) { return Math.floor(u * 14) % 2 ? CINZA : CINZA2; }, { su: 14, sv: 8 });
    m.bola([0, 0.03, -0.13], [0.115, 0.11, 0.1], CINZA3, { su: 12, sv: 8 });
    for (i = -1; i < 2; i += 2) {
      m.bola([i * 0.058, 0.055, -0.205], [0.045, 0.05, 0.03], cor("#ffe45c"), { su: 10, sv: 7 });
      m.bola([i * 0.05, 0.048, -0.231], [0.018, 0.024, 0.012], PRETO, { su: 8, sv: 5 });
      m.tubo([i * 0.02, 0.118, -0.222], [i * 0.105, 0.15, -0.2], 0.014, 0.014, CINZA2, 5);          // sobrancelha brava
      m.tubo([i * 0.04, 0.12, -0.15], [i * 0.15, 0.27, -0.24], 0.01, 0.018, CINZA2, 5);
      m.tubo([i * 0.018, -0.045, -0.215], [i * 0.024, -0.095, -0.222], 0.016, 0.006, BRANCO, 5);    // dentinhos
    }
    return m.pronta();
  }

  function seta() {                        // seta de feltro estofada; aponta para -Z
    var m = new Massa(), deita = Mat.girarX(-Math.PI / 2), i;
    function corte(l, meio, k, y, barriga) {
      var c = l.concat(l.slice().reverse().filter(function (q) { return q[0]; }).map(function (q) { return [-q[0], q[1]]; }));
      m.juntar(new Massa().folha(c.reverse(), meio, k, barriga), Mat.juntar(Mat.mover(0, y, 0), deita));
    }
    corte([[0, 0.64], [0.37, 0.1], [0.17, 0.1], [0.15, -0.37]], [0, 0.16], ESCURO, 0, 0);          // contorno: aparece em cima de qualquer tecido
    corte([[0, 0.55], [0.27, 0.155], [0.11, 0.155], [0.09, -0.31]], [0, 0.18], tom(1.05), 0.015, 0.06);
    for (i = 0; i < 4; i++) m.tubo([0, 0.06 - 0.018 * Math.abs(i - 1), 0.24 - i * 0.16], [0, 0.06 - 0.018 * Math.abs(i - 1.5), 0.16 - i * 0.16], 0.016, 0.016, CREME, 6);
    return m.pronta(50);
  }

  function pompom() {                      // agulha de tricô com pompom: marca os oito cantos do planeta
    var m = new Massa(), MAD = cor("#e2ad6a"), C = [0, 1.12, 0], i, j, n = 230;
    m.torno([[0, 0], [0.045, 0], [0.04, 0.95], [0, 0.96]], MAD, 8);
    m.bola(C, [0.27, 0.27, 0.27], tom(0.6), { su: 12, sv: 8 });
    for (i = 0; i < n; i++) {              // tufos de lã espalhados na esfera
      var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [r * Math.cos(a), y, r * Math.sin(a)];
      var h = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], x = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]], l = Math.hypot(x[0], x[1], x[2]);
      x = [x[0] / l, x[1] / l, x[2] / l];
      var z = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]];
      var tufo = new Massa(), R = 0.335 + 0.022 * Math.sin(i * 7.1), k = [0.84, 1, 1.16, 0.94][i % 4], t = 0.055, b = 0.034;
      for (j = 0; j < 5; j++) {
        var a0 = j / 5 * TAU, a1 = (j + 1) / 5 * TAU, p0 = [t * Math.cos(a0), 0.24, t * Math.sin(a0)], p1 = [t * Math.cos(a1), 0.24, t * Math.sin(a1)];
        var q0 = [b * Math.cos(a0), R - 0.02, b * Math.sin(a0)], q1 = [b * Math.cos(a1), R - 0.02, b * Math.sin(a1)];
        tufo.tri(p0, q0, q1, tom(k * 0.86)); tufo.tri(p0, q1, p1, tom(k * 0.86)); tufo.tri(q0, [0, R, 0], q1, tom(k));
      }
      m.juntar(tufo, Mat.base(x, d, z, C));
    }
    var o = m.pronta(20);
    for (i = 0; i < o.pos.length; i += 3) {   // luz de bola lisa, para parecer fofo e não espinhudo
      var dx = o.pos[i], dy = o.pos[i + 1] - C[1], dz = o.pos[i + 2], q = Math.hypot(dx, dy, dz);
      if (q < 0.2 || q > 0.5) continue;
      o.nor[i] = dx / q; o.nor[i + 1] = dy / q; o.nor[i + 2] = dz / q;
    }
    return o;
  }

  function bandeirinha() {                 // cada uma leva o seu pedaço de barbante
    return new Massa().tubo([-0.33, 0, 0], [0.33, 0, 0], 0.011, 0.011, CREME, 5).folha([[-0.15, 0], [0.15, 0], [0.15, -0.4], [0, -0.27], [-0.15, -0.4]].reverse(), [0, -0.12], tom(1), 0.012).pronta(20);
  }

  function petala() {                      // pétala solta: redonda em cima, bicuda embaixo, um pouco em concha
    var l = [], i, f, r;
    for (i = 0; i < 10; i++) { f = i / 10 * TAU; r = 0.062 * (1 - 0.32 * Math.max(0, -Math.sin(f))); l.push([r * Math.cos(f), 0.02 + 0.085 * Math.sin(f)]); }
    return new Massa().folha(l, [0, 0.03], tom(1), 0.022).pronta(60);
  }

  function criar() {
    return {
      corpo: daliaCorpo(), cabeca: daliaCabeca(), orelha: daliaOrelha(), perna: daliaPerna(), chapeu: daliaChapeu(),
      lenco: daliaLenco(), gola: daliaGola(),
      botao: botao(), flor: flor(), alfinetes: alfinetes(), carretel: carretel(),
      asaBorboleta: asaBorboleta(), corpoBorboleta: corpoBorboleta(), asaTraca: asaTraca(), corpoTraca: corpoTraca(),
      seta: seta(), pompom: pompom(), bandeirinha: bandeirinha(), petala: petala()
    };
  }

  return { criar: criar, cor: cor };
});
