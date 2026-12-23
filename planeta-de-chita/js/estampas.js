/* estampas.js — os panos do jogo, pintados em <canvas>: o tecido de cada planeta, a chita que
 * nasce quando a volta fecha e os bordados do céu. Tudo repete sem emenda.
 * Global: window.Estampas */
(function (root) {
  "use strict";

  var TAU = Math.PI * 2;

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function misturar(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); }).join(",") + ")";
  }
  function tela(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; }

  /* ---------- tecidos: 512 px = 2 × 2 casas ---------- */

  // cada receita devolve [quanto da segunda cor, brilho] para o ponto (x, y); fio(i) é um acaso fixo por fio
  var RECEITAS = {
    algodao: function (x, y, fio) {
      var p = 8, u = Math.floor(x / p), v = Math.floor(y / p), cima = (u + v) & 1;
      var t = cima ? Math.cos((x % p) / p * TAU - Math.PI) : Math.cos((y % p) / p * TAU - Math.PI);
      return [fio(u * 131 + v * 17) > 0.996 ? 0.45 : 0, 0.965 + 0.035 * t + 0.03 * (cima ? fio(u) : fio(v + 700)) - 0.015];
    },
    riscado: function (x, y, fio) {
      var f = (x % 64) / 64, b = f < 0.34 ? 1 : f > 0.62 && f < 0.69 ? 1 : 0;
      return [b, 0.95 + 0.05 * Math.cos(y / 4 * Math.PI) * (((x >> 2) & 1) ? 1 : -1) + 0.05 * fio((y >> 2) + 300)];
    },
    juta: function (x, y, fio) {
      var p = 32, u = Math.floor(x / p), v = Math.floor(y / p), fx = (x % p) / p - 0.5, fy = (y % p) / p - 0.5, cima = (u + v) & 1;
      var a = cima ? fx : fy, b = cima ? fy : fx, larg = 0.4 + 0.07 * fio(cima ? u : v + 90);
      if (Math.abs(fx) > 0.43 && Math.abs(fy) > 0.43) return [1, 0.5];
      var corpo = Math.max(0, 1 - Math.pow(Math.abs(a) / larg, 4)), arco = 0.72 + 0.34 * Math.cos(b * Math.PI);
      var fibra = 0.06 * Math.sin((a * 40 + b * 9) + 3 * fio(u * 7 + v));
      return [corpo > 0.05 ? 0.12 * fio(u * 31 + v * 57) : 0.7, (corpo > 0.05 ? 0.62 + 0.4 * corpo * arco : 0.58) + fibra];
    },
    brim: function (x, y, fio) {
      var d = (x + y * 2) % 16, l = d < 9 ? 1 : 0;
      var v = 0.86 + (l ? 0.13 * Math.sin(d / 9 * Math.PI) : -0.05) + 0.11 * (fio(x >> 2) - 0.5);
      return [(l ? 0 : 0.34) + 0.12 * fio((x >> 2) + 500) * l, v];
    },
    flanela: function (x, y, fio) {
      function faixa(q) { var f = (q % 256) / 256; return f < 0.3 ? 1 : f > 0.46 && f < 0.5 ? 0.9 : f > 0.8 && f < 0.84 ? 0.9 : 0; }
      var t = faixa(x) * 0.5 + faixa(y) * 0.5, sarja = ((x + y) % 8) < 4 ? 1 : -1;
      return [t, 0.97 + 0.035 * sarja + 0.05 * (fio(x * 3 + y * 977) - 0.5)];
    },
    feltro: function (x, y, fio) {
      var n = fio((x >> 1) * 37 + (y >> 1) * 7919), m = fio((x >> 3) * 53 + (y >> 4) * 1931), g = fio((x >> 4) * 11 + (y >> 3) * 443);
      return [0.22 * m * n, 0.93 + 0.09 * n + 0.05 * g];
    },
    la: function (x, y, fio) {              // lã batida: cachinhos
      var px = 32, py = 32, v = Math.floor(y / py), xx = (x + (v & 1) * 16) % 512, u = Math.floor(xx / px);
      var fx = (xx % px) / px - 0.5, fy = (y % py) / py - 0.5, a = fio(u * 91 + v * 13) * TAU, r = Math.hypot(fx, fy);
      var e = Math.sin(r * 26 - Math.atan2(fy, fx) - a);
      return [0.25 * fio(u * 7 + v * 301), 0.86 + 0.12 * e * (1 - r) + 0.12 * (0.5 - r)];
    },
    trico: function (x, y, fio) {           // malha em V
      var p = 32, u = Math.floor(x / p), fx = (x % p) / p, lado = fx < 0.5 ? fx * 2 : 2 - fx * 2;
      var q = y + (1 - lado) * 20 + 512, fy = (q % p) / p, borda = Math.min(lado, 1 - lado * 0.72) * 2;
      var corda = Math.sin(fy * Math.PI) * Math.min(1, borda * 1.7);
      return [0.1 * fio(u * 17 + Math.floor(q / p) * 5), 0.62 + 0.4 * Math.pow(Math.max(0, corda), 0.55) + 0.03 * Math.sin((fy + lado) * 22)];
    },
    renda: function (x, y) {                // renda branca por cima da segunda cor
      var p = 128, fx = (x % p) / p - 0.5, fy = (y % p) / p - 0.5, r = Math.hypot(fx, fy), a = Math.atan2(fy, fx);
      var flor = 0.2 + 0.07 * Math.cos(a * 6), g = 0;
      if (Math.abs(r - flor) < 0.028 || r < 0.05 || (r < flor && Math.abs(Math.sin(a * 3)) < 0.16)) g = 1;
      var cx = Math.abs(fx) - 0.5, cy = Math.abs(fy) - 0.5, rc = Math.hypot(cx, cy);
      if (Math.abs(rc - 0.2) < 0.022 || Math.abs(rc - 0.1) < 0.02) g = 1;
      var rede = Math.min(Math.abs(((x + y) % 32) - 16), Math.abs(((x - y + 512) % 32) - 16));
      if (rede > 14.2) g = Math.max(g, 0.62);
      return [1 - g, 0.95 + 0.05 * g];
    },
    veludo: function (x, y, fio) {
      var o = Math.sin(x / 512 * TAU * 2 + 1.3 * Math.sin(y / 512 * TAU)) * Math.sin(y / 512 * TAU * 3 + x / 512 * TAU);
      return [0.2 + 0.2 * o, 0.93 + 0.07 * o + 0.05 * (fio(x * 7 + y * 509) - 0.5)];
    },
    cetim: function (x, y, fio) {
      var o = Math.sin((x + y) / 512 * TAU + 0.8 * Math.sin((x - y) / 512 * TAU));
      return [Math.max(0, o) * 0.6, 0.97 + 0.05 * o + 0.025 * Math.cos((x + ((y >> 2) * 3)) * 0.8)];
    },
    seda: function (x, y) {                 // moiré
      var o = Math.sin(y / 512 * TAU * 16 + 2.2 * Math.sin(x / 512 * TAU * 2) + 1.4 * Math.sin((x + y) / 512 * TAU * 3));
      return [0.5 + 0.5 * Math.sin(x / 512 * TAU + y / 512 * TAU), 0.94 + 0.055 * o];
    }
  };

  function tecido(tipo, cor1, cor2, lado) {   // lado: só um pedaço, para as amostras do início
    var T = lado || 512, c = tela(T), g = c.getContext("2d"), d = g.createImageData(T, T), a = rgb(cor1), b = rgb(cor2);
    var acaso = new Float32Array(4096), s = 12345;
    for (var i = 0; i < 4096; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; acaso[i] = s / 0x7fffffff; }
    function fio(k) { return acaso[(k * 2654435761 >>> 0) & 4095]; }
    var receita = RECEITAS[tipo] || RECEITAS.algodao, o = 0;
    for (var y = 0; y < T; y++) for (var x = 0; x < T; x++) {
      var r = receita(x, y, fio), m = Math.min(1, Math.max(0, r[0])), l = r[1];
      for (var q = 0; q < 3; q++) d.data[o++] = Math.min(255, (a[q] + (b[q] - a[q]) * m) * l);
      d.data[o++] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  /* ---------- chita: 1024 px = 4 × 4 casas ---------- */

  function caminhoPetala(g, R, gorda) {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-gorda * R, -0.22 * R, -gorda * 1.12 * R, -0.95 * R, -0.13 * R, -R);
    g.quadraticCurveTo(0, -0.87 * R, 0.13 * R, -R);
    g.bezierCurveTo(gorda * 1.12 * R, -0.95 * R, gorda * R, -0.22 * R, 0, 0);
    g.closePath();
  }

  function floronaAberta(g, R, base, clara, miolo, traco) {   // flor grande de cinco pétalas, listrada por dentro
    var n = 5, i, j;
    for (i = 0; i < n; i++) {
      g.save(); g.rotate(i / n * TAU);
      caminhoPetala(g, R, 0.56);
      g.fillStyle = base; g.fill(); g.lineWidth = R * 0.05; g.strokeStyle = traco; g.stroke();
      g.save(); caminhoPetala(g, R, 0.56); g.clip();
      g.fillStyle = clara;
      for (j = -2; j <= 2; j++) {
        g.beginPath(); g.moveTo(0, 0);
        g.quadraticCurveTo(j * R * 0.13 - R * 0.045, -R * 0.45, j * R * 0.17, -R * (0.86 - Math.abs(j) * 0.09));
        g.quadraticCurveTo(j * R * 0.13 + R * 0.045, -R * 0.45, 0, 0); g.fill();
      }
      g.restore(); g.restore();
    }
    g.beginPath(); g.arc(0, 0, R * 0.21, 0, TAU); g.fillStyle = miolo; g.fill(); g.lineWidth = R * 0.045; g.strokeStyle = traco; g.stroke();
    for (i = 0; i < 9; i++) { g.beginPath(); g.arc(Math.cos(i / 9 * TAU) * R * 0.31, Math.sin(i / 9 * TAU) * R * 0.31, R * 0.035, 0, TAU); g.fillStyle = miolo; g.fill(); g.lineWidth = R * 0.016; g.stroke(); }
  }

  function floronaDobrada(g, R, base, clara, miolo, traco) {  // flor de muitas camadas
    [[9, 1, base], [7, 0.72, clara], [6, 0.46, base]].forEach(function (k, c) {
      for (var i = 0; i < k[0]; i++) {
        g.save(); g.rotate((i + c * 0.5) / k[0] * TAU);
        g.beginPath(); g.ellipse(0, -R * k[1] * 0.62, R * k[1] * 0.33, R * k[1] * 0.4, 0, 0, TAU);
        g.fillStyle = k[2]; g.fill(); g.lineWidth = R * 0.042; g.strokeStyle = traco; g.stroke();
        g.beginPath(); g.moveTo(0, -R * k[1] * 0.42); g.lineTo(0, -R * k[1] * 0.78); g.lineWidth = R * 0.024; g.stroke();
        g.restore();
      }
    });
    g.beginPath(); g.arc(0, 0, R * 0.17, 0, TAU); g.fillStyle = miolo; g.fill(); g.lineWidth = R * 0.042; g.strokeStyle = traco; g.stroke();
  }

  function folhona(g, R, c1, c2, traco) {
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-R * 0.44, -R * 0.3, -R * 0.34, -R * 0.8, 0, -R); g.bezierCurveTo(R * 0.34, -R * 0.8, R * 0.44, -R * 0.3, 0, 0);
    g.fillStyle = c1; g.fill(); g.lineWidth = R * 0.05; g.strokeStyle = traco; g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.bezierCurveTo(R * 0.34, -R * 0.8, R * 0.44, -R * 0.3, 0, 0); g.fillStyle = c2; g.fill();
    g.lineWidth = R * 0.03; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.94);
    for (var i = 1; i < 5; i++) { var y = -R * (0.12 + i * 0.16); g.moveTo(0, y); g.lineTo(-R * 0.22, y - R * 0.13); g.moveTo(0, y); g.lineTo(R * 0.22, y - R * 0.13); }
    g.stroke();
  }

  function miuda(g, R, c, miolo, traco) {
    for (var i = 0; i < 7; i++) {
      g.save(); g.rotate(i / 7 * TAU); g.beginPath(); g.ellipse(0, -R * 0.62, R * 0.27, R * 0.4, 0, 0, TAU);
      g.fillStyle = c; g.fill(); g.lineWidth = R * 0.09; g.strokeStyle = traco; g.stroke(); g.restore();
    }
    g.beginPath(); g.arc(0, 0, R * 0.3, 0, TAU); g.fillStyle = miolo; g.fill(); g.lineWidth = R * 0.09; g.strokeStyle = traco; g.stroke();
  }

  // pal: { fundo, flores: [[base, clara], ...], miolo, miuda, folha, folha2, traco }
  function chita(pal) {
    var T = 1024, c = tela(T), g = c.getContext("2d"), rnd = root.Regras.sorteio(41), postas = [];
    g.fillStyle = pal.fundo; g.fillRect(0, 0, T, T);

    function repetir(x, y, R, giro, fn) {    // desenha também do outro lado quando encosta na borda
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
        var px = x + dx * T, py = y + dy * T;
        if (px < -R || px > T + R || py < -R || py > T + R) continue;
        g.save(); g.translate(px, py); g.rotate(giro); fn(); g.restore();
      }
    }
    function livre(x, y, R, folga) {
      return postas.every(function (p) {
        var ax = Math.abs(p[0] - x), ay = Math.abs(p[1] - y);
        return Math.hypot(Math.min(ax, T - ax), Math.min(ay, T - ay)) > p[2] + R + folga;
      });
    }
    var grandes = [[250, 270, 200, 0], [742, 208, 172, 1], [512, 668, 208, 1], [36, 724, 168, 2], [866, 640, 150, 0], [512, 60, 92, 2]];
    grandes.forEach(function (f, i) {
      for (var k = 0; k < 5; k++) {
        var a = k / 5 * TAU + i * 0.8, r = f[2];
        repetir(f[0] + Math.cos(a) * r * 0.62, f[1] + Math.sin(a) * r * 0.62, r, a + Math.PI / 2, function () { folhona(g, r * 0.78, pal.folha, pal.folha2, pal.traco); });
      }
    });
    grandes.forEach(function (f, i) {
      var k = pal.flores[f[3] % pal.flores.length];
      repetir(f[0], f[1], f[2], i * 1.1, function () { (i % 2 ? floronaDobrada : floronaAberta)(g, f[2], k[0], k[1], pal.miolo, pal.traco); });
      postas.push([f[0], f[1], f[2] * 0.96]);
    });
    for (var t = 0; t < 900; t++) {
      var x = rnd() * T, y = rnd() * T, R = t < 500 ? 42 : 26;
      if (!livre(x, y, R, 8)) continue;
      postas.push([x, y, R]);
      (function (x, y, R, g0) { repetir(x, y, R * 1.2, g0, function () { miuda(g, R, pal.miuda, pal.miolo, pal.traco); }); })(x, y, R, rnd() * TAU);
    }
    for (t = 0; t < 700; t++) {
      x = rnd() * T; y = rnd() * T;
      if (!livre(x, y, 9, 7)) continue;
      postas.push([x, y, 9]);
      repetir(x, y, 12, 0, function () { g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fillStyle = pal.miuda; g.fill(); });
    }
    // trama por cima, bem de leve
    var d = g.getImageData(0, 0, T, T), o = 0;
    for (y = 0; y < T; y++) for (x = 0; x < T; x++, o += 4) {
      var l = 1 + 0.028 * ((((x >> 2) + (y >> 2)) & 1) ? Math.cos(x * Math.PI / 2) : Math.cos(y * Math.PI / 2)) - 0.012;
      d.data[o] *= l; d.data[o + 1] *= l; d.data[o + 2] *= l;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  /* ---------- bordados do céu: um atlas de 1024 px ---------- */

  function nuvem(g, x, y, bolas, cor, linha) {
    function forma(folga) {
      g.beginPath();
      bolas.forEach(function (b) { g.moveTo(x + b[0] + b[2] - folga, y + b[1]); g.arc(x + b[0], y + b[1], Math.max(1, b[2] - folga), 0, TAU); });
    }
    g.save();
    g.shadowColor = "rgba(20,10,30,.28)"; g.shadowBlur = 10; g.shadowOffsetY = 9;
    forma(0); g.fillStyle = cor; g.fill(); g.restore();
    forma(0); g.fillStyle = cor; g.fill();
    // pesponto: contorno tracejado, apagando o que cai dentro das outras bolas
    var t = tela(520, 300), h = t.getContext("2d");
    h.setLineDash([17, 11]); h.lineCap = "round"; h.lineWidth = 6; h.strokeStyle = linha;
    bolas.forEach(function (b) { h.beginPath(); h.arc(b[0], b[1], b[2] - 15, 0, TAU); h.stroke(); });
    h.globalCompositeOperation = "destination-out"; h.setLineDash([]);
    bolas.forEach(function (b) { h.beginPath(); h.arc(b[0], b[1], b[2] - 19, 0, TAU); h.fill(); });
    g.drawImage(t, x, y);
  }

  function ceu(pal) {
    var T = 1024, c = tela(T), g = c.getContext("2d"), i;
    // lua: um botão de madrepérola (0,0,512)
    var gr = g.createRadialGradient(200, 180, 20, 256, 256, 240);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.55, misturar(pal.lua, "#ffffff", 0.35)); gr.addColorStop(1, pal.lua);
    g.beginPath(); g.arc(256, 256, 236, 0, TAU); g.fillStyle = gr; g.fill();
    g.lineWidth = 12; g.strokeStyle = "rgba(60,30,60,.16)"; g.beginPath(); g.arc(256, 256, 188, 0, TAU); g.stroke();
    g.lineWidth = 8; g.strokeStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(259, 261, 180, 0, TAU); g.stroke();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      g.beginPath(); g.arc(256 + q[0] * 56, 256 + q[1] * 56, 27, 0, TAU); g.fillStyle = pal.ceu[0]; g.fill();
      g.lineWidth = 7; g.strokeStyle = "rgba(60,30,60,.25)"; g.beginPath(); g.arc(256 + q[0] * 56, 256 + q[1] * 56, 27, Math.PI, TAU); g.stroke();
    });
    g.lineWidth = 17; g.lineCap = "round"; g.strokeStyle = pal.linha;
    g.beginPath(); g.moveTo(200, 200); g.lineTo(312, 312); g.moveTo(312, 200); g.lineTo(200, 312); g.stroke();
    // nuvens (512,0) e (512,256), 512 × 256
    nuvem(g, 512, 0, [[110, 150, 72], [205, 112, 92], [312, 130, 84], [402, 160, 62], [250, 176, 60], [160, 176, 48], [345, 180, 44]], pal.nuvem, pal.linhaNuvem);
    nuvem(g, 512, 256, [[140, 158, 58], [226, 130, 76], [318, 152, 60], [262, 178, 44], [190, 180, 40]], pal.nuvem, pal.linhaNuvem);
    // estrelas em ponto-cruz e ponto-estrela (0,512)+, 128 cada
    function xis(x, y, r, cor) {
      g.lineCap = "round"; g.strokeStyle = "rgba(20,10,30,.22)"; g.lineWidth = 15;
      g.beginPath(); g.moveTo(x - r, y - r + 5); g.lineTo(x + r, y + r + 5); g.moveTo(x + r, y - r + 5); g.lineTo(x - r, y + r + 5); g.stroke();
      g.strokeStyle = cor; g.lineWidth = 14; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
    }
    xis(64, 576, 30, pal.estrela);
    g.lineCap = "round"; g.strokeStyle = pal.estrela; g.lineWidth = 11;
    for (i = 0; i < 8; i++) { var a = i / 8 * TAU, r = i % 2 ? 34 : 50; g.beginPath(); g.moveTo(192 + Math.cos(a) * 11, 576 + Math.sin(a) * 11); g.lineTo(192 + Math.cos(a) * r, 576 + Math.sin(a) * r); g.stroke(); }
    g.save(); g.translate(320, 576); miuda(g, 46, pal.estrela, pal.lua, pal.ceu[0]); g.restore();
    return c;
  }

  function ruido() {                        // felpa miúda, para nada parecer plástico
    var T = 256, c = tela(T), g = c.getContext("2d"), d = g.createImageData(T, T), rnd = root.Regras.sorteio(5);
    for (var i = 0; i < T * T; i++) { var v = 200 + rnd() * 55; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    g.globalAlpha = 0.5;
    for (i = 0; i < 1400; i++) {
      var x = rnd() * T, y = rnd() * T, a = rnd() * TAU, l = 6 + rnd() * 9;
      g.strokeStyle = rnd() > 0.5 ? "#ffffff" : "#b9b9b9"; g.lineWidth = 1;
      for (var dx = -T; dx <= T; dx += T) for (var dy = -T; dy <= T; dy += T) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
    }
    return c;
  }

  root.Estampas = { tecido: tecido, chita: chita, ceu: ceu, ruido: ruido, rgb: rgb };
})(window);
