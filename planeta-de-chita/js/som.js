/* som.js — música e efeitos, tudo sintetizado com WebAudio (nenhum arquivo de som).
 *
 * A música é um baião composto para o jogo: sanfona, cavaquinho, baixo, zabumba e triângulo, em
 * sol mixolídio. O andamento sobe junto com a pressa de Dália. Os efeitos são afinados no mesmo tom.
 * O navegador só libera som depois de um toque: chame ligar() dentro de um clique.
 * Global: window.Som */
(function (root) {
  "use strict";

  var ctx = null, saida, gMusica, gEfeito, chiado, ligados = { musica: true, efeitos: true };
  var tocando = false, passo = 0, proximo = 0, relogio = null, bpm = 104, alvoBpm = 104, clima = "titulo";

  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  var NOTA = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
  function midi(s) { var m = /^([A-G]#?)(\d)$/.exec(s); return NOTA[m[1]] + 12 * (Number(m[2]) + 1); }

  /* ---------- a música: compassos de 2/4 em 8 semicolcheias, nota:duração ---------- */

  var MELODIA = {
    A: ["B4:2 D5:1 B4:2 A4:1 G4:2", "A4:1 B4:1 C#5:2 B4:1 A4:1 G4:2", "E5:2 G5:1 E5:2 D5:1 C5:2", "D5:1 C5:1 B4:2 A4:1 F4:1 G4:2",
        "B4:2 D5:1 B4:2 D5:1 F5:2", "E5:1 F5:1 E5:2 C5:1 A4:1 C5:2", "D5:1 C5:1 A4:2 F#4:1 A4:1 C5:2", "B4:3 A4:1 G4:4"],
    B: ["G5:3 E5:1 C5:2 E5:2", "F5:3 D5:1 B4:4", "A4:1 C5:1 D5:1 F#5:1 A5:2 F#5:2", "G5:3 F5:1 D5:4",
        "E5:1 G5:1 E5:1 C5:1 E5:2 G5:2", "E5:1 G5:1 A#5:1 G5:1 E5:4", "D5:1 F#5:1 A5:1 C6:1 A5:2 F#5:2", "A5:1 F#5:1 D5:1 C5:1 A4:4"],
    C: ["-:2 G4:1 -:1 B4:1 -:1 D5:2", "-:2 F5:1 -:1 D5:1 -:1 B4:2", "-:2 C5:1 -:1 E5:1 -:1 G5:2", "-:2 F5:1 E5:1 D5:1 C5:1 B4:2",
        "-:2 G4:1 -:1 B4:1 -:1 D5:2", "-:2 A4:1 -:1 C5:1 -:1 F5:2", "E5:1 D5:1 C5:1 A4:1 F#4:2 A4:2", "G4:2 -:2 D5:1 C5:1 A4:2"]
  };
  var ACORDES = {
    A: ["G", "G", "C", "G", "G", "F", "D", "G"], B: ["C", "G", "D", "G", "C", "C#o", "D", "D"], C: ["G", "G", "C", "G", "G", "F", "D", "G"]
  };
  var FORMA = ["A", "A", "B", "A", "C", "B"];
  var VOZES = { G: [43, [59, 62, 65]], C: [48, [60, 64, 67]], F: [41, [57, 60, 65]], D: [38, [57, 60, 66]], "C#o": [49, [58, 61, 64]] };

  var partitura = [];                      // [passo] -> { n, d }
  FORMA.forEach(function (s, i) {
    MELODIA[s].forEach(function (c, j) {
      var t = (i * 8 + j) * 8;
      c.split(" ").forEach(function (x) { var q = x.split(":"), d = Number(q[1]); if (q[0] !== "-") partitura[t] = { n: midi(q[0]), d: d }; t += d; });
    });
  });
  var TAMANHO = FORMA.length * 64;

  /* ---------- instrumentos ---------- */

  function envelope(g, t, pico, ataque, dur, solta) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.setValueAtTime(pico * 0.86, Math.max(t + ataque, t + dur));
    g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + ataque, t + dur) + solta);
  }
  function osc(tipo, f, t, fim, dest, desafina) {
    var o = ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (desafina) o.detune.value = desafina;
    o.connect(dest); o.start(t); o.stop(fim); return o;
  }
  function filtro(tipo, f, q, dest) { var b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(dest); return b; }
  function ganho(dest) { var g = ctx.createGain(); g.gain.value = 0; g.connect(dest); return g; }

  function sanfona(n, t, dur, vol, dest) { // duas palhetas levemente desafinadas
    var g = ganho(dest), f = filtro("lowpass", 1500 + n * 22, 0.8, g), fim = t + dur + 0.1;
    envelope(g, t, vol, 0.018, dur * 0.9, 0.06);
    osc("sawtooth", hz(n), t, fim, f, -7); osc("sawtooth", hz(n), t, fim, f, 8); osc("square", hz(n - 12), t, fim, f, 0);
  }
  function cavaco(ns, t, vol) {
    ns.forEach(function (n, i) {
      var g = ganho(gMusica), f = filtro("bandpass", 1700, 0.7, g), q = t + i * 0.008;
      envelope(g, q, vol, 0.003, 0.03, 0.12); osc("sawtooth", hz(n + 12), q, q + 0.2, f, 0);
    });
  }
  function baixo(n, t, dur, vol) { var g = ganho(gMusica); envelope(g, t, vol, 0.008, dur * 0.7, 0.08); osc("triangle", hz(n), t, t + dur + 0.1, g); }
  function zabumba(t, vol, agudo) {
    var g = ganho(gMusica), o = osc("sine", agudo ? 220 : 125, t, t + 0.3, g);
    o.frequency.exponentialRampToValueAtTime(agudo ? 140 : 48, t + (agudo ? 0.06 : 0.12)); envelope(g, t, vol, 0.002, 0.02, agudo ? 0.07 : 0.2);
  }
  function sopro(t, dur, tipo, f, q, vol, dest, f2) {   // chiado filtrado
    var s = ctx.createBufferSource(), g = ganho(dest || gMusica), b = filtro(tipo, f, q, g);
    s.buffer = chiado; s.loop = true; s.connect(b); envelope(g, t, vol, 0.002, dur * 0.3, dur);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    s.start(t, Math.random()); s.stop(t + dur * 1.5 + 0.05);
  }
  function triangulo(t, aberto, vol) {
    sopro(t, aberto ? 0.16 : 0.03, "bandpass", 9200, 5, vol * 1.5);
    var g = ganho(gMusica); envelope(g, t, vol * 0.16, 0.001, 0.01, aberto ? 0.22 : 0.035); osc("square", 6320, t, t + 0.3, g); osc("square", 8170, t, t + 0.3, g);
  }

  /* ---------- sequenciador ---------- */

  function tocarPasso(i, t, dur) {
    var comp = Math.floor(i / 8), b = i % 8, sec = FORMA[Math.floor(comp / 8)], voz = VOZES[ACORDES[sec][comp % 8]], cheio = clima === "jogo";
    var n = partitura[i];
    if (n) sanfona(n.n, t, n.d * dur, cheio ? 0.125 : 0.105, gMusica);
    if (b === 0) baixo(voz[0], t, dur * 3, 0.24);
    if (b === 3) baixo(voz[0] + 7, t, dur * 3, 0.21);
    if (b === 6 && comp % 2) baixo(voz[0] + 12, t, dur * 2, 0.17);
    if (b === 2 || b === 6) cavaco(voz[1], t, 0.085);
    if (b === 5 && comp % 2) cavaco(voz[1], t, 0.05);
    triangulo(t, b % 4 === 2, b % 2 ? 0.045 : 0.08);
    if (b === 0 || b === 3) zabumba(t, b ? 0.27 : 0.33);
    if (cheio && (b === 4 || (b === 7 && comp % 4 === 3))) zabumba(t, 0.12, true);
  }

  function agendar() {
    if (!tocando) return;
    if (ctx.currentTime > proximo + 0.5) proximo = ctx.currentTime + 0.05;     // a aba dormiu
    while (proximo < ctx.currentTime + 0.14) {
      if (passo % 8 === 0) bpm += (alvoBpm - bpm) * 0.5;
      var dur = 60 / bpm / 4, balanco = passo % 2 ? dur * 0.1 : 0;
      tocarPasso(passo, proximo + balanco, dur);
      proximo += dur; passo = (passo + 1) % TAMANHO;
    }
  }

  /* ---------- efeitos ---------- */

  var ESCADA = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91], degrau = 0, tDegrau = 0;

  function sino(n, t, vol, dur) {
    var g = ganho(gEfeito); envelope(g, t, vol, 0.003, 0.02, dur || 0.22);
    osc("triangle", hz(n), t, t + (dur || 0.22) + 0.05, g); osc("sine", hz(n + 12), t, t + (dur || 0.22) + 0.05, g);
  }
  function escorrega(tipo, f1, f2, t, dur, vol) {
    var g = ganho(gEfeito), o = osc(tipo, f1, t, t + dur + 0.1, g); o.frequency.exponentialRampToValueAtTime(f2, t + dur); envelope(g, t, vol, 0.005, dur * 0.6, dur * 0.4);
  }
  function arpejo(ns, t, passoS, vol, dur) { ns.forEach(function (n, i) { sino(n, t + i * passoS, vol, dur); }); }

  var EFEITOS = {
    abriu: function (t) {
      degrau = t - tDegrau > 1.3 ? 0 : Math.min(degrau + 1, ESCADA.length - 1); tDegrau = t;
      sino(ESCADA[degrau], t, 0.16); sopro(t, 0.03, "bandpass", 1800, 1.5, 0.16, gEfeito);
    },
    fechou: function (t, e) {
      var s = Math.min(5, ((e && e.combo) || 1) - 1) * 2;
      arpejo([67, 71, 74, 79, 83, 86].map(function (n) { return n + s; }), t, 0.05, 0.13, 0.35);
      sopro(t, 0.4, "bandpass", 700, 0.8, 0.12, gEfeito, 4200); degrau = 0; tDegrau = 0;
    },
    volta: function (t) { arpejo([67, 71, 74, 77, 79, 83, 86, 89, 91], t, 0.06, 0.13, 0.4); [67, 71, 74].forEach(function (n) { sanfona(n, t + 0.5, 0.5, 0.06, gEfeito); }); },
    pulou: function (t) { escorrega("triangle", 270, 620, t, 0.13, 0.2); },
    pousou: function (t) { sopro(t, 0.06, "lowpass", 620, 0.7, 0.55, gEfeito); },
    virou: function (t) { sopro(t, 0.05, "bandpass", 2600, 1.2, 0.16, gEfeito, 1300); },
    feriu: function (t) { escorrega("sawtooth", 420, 90, t, 0.32, 0.16); sopro(t, 0.28, "bandpass", 2400, 0.9, 0.3, gEfeito, 500); },
    fechouBotao: function () {},
    carretel: function (t) {
      var g = ganho(gEfeito), o = osc("sine", 190, t, t + 0.75, g), l = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(760, t + 0.55); l.frequency.value = 24; lg.gain.setValueAtTime(95, t); lg.gain.linearRampToValueAtTime(4, t + 0.6); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.75);
      envelope(g, t, 0.24, 0.004, 0.35, 0.3);
    },
    borboleta: function (t) { sino(88 + ((Math.random() * 3) | 0) * 2, t, 0.075, 0.14); sino(95, t + 0.05, 0.06, 0.16); },
    revoada: function (t) { arpejo([79, 83, 86, 91, 95], t + 0.05, 0.06, 0.11, 0.35); },
    pegouTraca: function (t) { arpejo([71, 79, 86], t, 0.055, 0.15, 0.2); sopro(t, 0.12, "bandpass", 900, 1, 0.2, gEfeito, 3000); },
    roeu: function (t) { [0, 0.06, 0.12].forEach(function (d) { sopro(t + d, 0.035, "bandpass", 1500, 2.5, 0.2, gEfeito); }); escorrega("triangle", 330, 220, t + 0.1, 0.14, 0.1); },
    acelerou: function (t) { arpejo([74, 77, 79, 81], t, 0.07, 0.1, 0.16); },
    venceu: function (t) {
      [[0, [67, 71, 74]], [0.2, [67, 71, 74]], [0.4, [72, 76, 79]], [0.75, [74, 78, 81]], [1.1, [79, 83, 86]]].forEach(function (c, i) {
        c[1].forEach(function (n) { sanfona(n, t + c[0], i === 4 ? 0.9 : 0.16, 0.075, gEfeito); });
      });
      arpejo([79, 83, 86, 91, 95, 98], t + 1.15, 0.07, 0.09, 0.5);
    },
    fim: function (t) { arpejo([67, 74, 79], t, 0.09, 0.12, 0.5); },
    perdeu: function (t) { [[71, 0], [69, 0.24], [65, 0.48], [62, 0.76]].forEach(function (x, i) { sanfona(x[0], t + x[1], i === 3 ? 0.8 : 0.22, 0.1, gEfeito); sanfona(x[0] - 12, t + x[1], i === 3 ? 0.8 : 0.22, 0.06, gEfeito); }); },
    toque: function (t) { sino(79, t, 0.07, 0.08); },
    ja: function (t) { sino(79, t, 0.14, 0.25); sino(86, t + 0.08, 0.14, 0.3); }
  };

  /* ---------- controle ---------- */

  function volumes() {
    if (!ctx) return;
    gMusica.gain.setTargetAtTime(ligados.musica ? 0.62 : 0, ctx.currentTime, 0.05);
    gEfeito.gain.setTargetAtTime(ligados.efeitos ? 0.9 : 0, ctx.currentTime, 0.02);
  }

  function ligar() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume().catch(function () {}); return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { return false; }
    saida = ctx.createDynamicsCompressor(); saida.threshold.value = -14; saida.ratio.value = 5; saida.connect(ctx.destination);
    gMusica = ctx.createGain(); gMusica.gain.value = 0; gMusica.connect(saida);
    gEfeito = ctx.createGain(); gEfeito.gain.value = 0; gEfeito.connect(saida);
    chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var d = chiado.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes();
    ctx.resume().catch(function () {});
    return true;
  }

  function musica(qual) {                  // "titulo", "jogo" ou null
    if (!ctx) return;
    if (!qual) { tocando = false; clearInterval(relogio); relogio = null; return; }
    if (qual !== clima || !tocando) { clima = qual; if (!tocando) passo = 0; }
    if (!tocando) { tocando = true; proximo = ctx.currentTime + 0.06; bpm = alvoBpm; relogio = setInterval(agendar, 30); agendar(); }
  }

  function efeito(nome, dado) { if (ctx && ligados.efeitos && EFEITOS[nome] && ctx.state === "running") EFEITOS[nome](ctx.currentTime + 0.005, dado); }

  root.Som = {
    ligar: ligar, musica: musica, efeito: efeito,
    andamento: function (marcha, pressa) { alvoBpm = 104 + marcha * 7 + (pressa ? 10 : 0); },
    ajustar: function (oque, sim) { ligados[oque] = sim; volumes(); },
    dormir: function (sim) { if (ctx) (sim ? ctx.suspend() : ctx.resume()).catch(function () {}); },
    _teste: { partitura: partitura, TAMANHO: TAMANHO, FORMA: FORMA, MELODIA: MELODIA }
  };
})(typeof window !== "undefined" ? window : globalThis);
