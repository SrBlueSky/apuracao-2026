/* regras.js — regras PURAS do jogo (sem DOM, sem som, sem desenho).
 *
 * Dália corre sem parar de casa em casa. Pisou num botão, ele vira flor; flor não se pisa.
 * Fechou uma volta de flores, o que ficou dentro vira chita: chão firme, e cada botão de
 * dentro solta uma borboleta. Flores numa volta inteira do planeta também viram chita.
 *
 * Tudo o que a tela e o som precisam saber sai em p.eventos (quem consome, esvazia).
 *
 * UMD: window.Regras no navegador; require() no Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./malha.js"));
  else root.Regras = factory(root.Malha);
})(typeof self !== "undefined" ? self : this, function (Malha) {
  "use strict";

  var VAZIO = 0, BOTAO = 1, FLOR = 2, CHITA = 3, ALFINETE = 4, CARRETEL = 5;
  var LETRAS = { ".": VAZIO, "o": BOTAO, "x": ALFINETE, "c": CARRETEL };

  var VIDAS = 3;
  var PULO = 1.6, PULO_MAX = 2.12, PULO_MIN = 1.2;   // em casas, não em segundos: o alcance não muda com a pressa
  var ALTURA_PULO = 0.95, ALTURA_CARRETEL = 2.3;
  var ALTURA_TOQUE = 0.16;                            // abaixo disso ela já está pisando
  var ATRASO_CURVA = 0.1;                             // curva pedida logo depois da esquina ainda vale
  var SEM_DANO = 1.9, TROPECO = 0.75;                 // segundos
  var TEMPO_VOLTA = 11, TEMPO_VOLTA_CURTA = 3.2;
  var PASSO_TRACA = 1.4, ROER = 2.2, FASTIO = 5.5;
  var REVOADA = 0.75;                                 // parte das borboletas possíveis que vale a pétala

  function sorteio(semente) {          // mulberry32: mesma semente, mesma sequência
    var a = semente >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // fase: { N, vel, faces: [6 desenhos de N linhas], inicio: [face, coluna, linha de cima p/ baixo, lado], tracas: [...] }
  function nova(fase, semente) {
    var m = Malha.criar(fase.N), N = fase.N;
    var p = {
      m: m, fase: fase,
      chao: new Uint8Array(m.n), borb: new Uint8Array(m.n),
      c: 0, d: 0, s: 0,
      noAr: false, xAr: 0, lAr: 0, hAr: 0, carretel: false, querPular: false,
      giro: 0,
      vel: fase.vel, marcha: 0,
      vidas: VIDAS, semDano: 0, tropeco: 0, ferimentos: 0,
      total: 0, restam: 0,
      borbMeta: 0, borbPegas: 0, borbSoltas: 0,
      tracas: [],
      tempo: 0, tVolta: 0, modo: "correndo",          // correndo | volta | fim | perdeu
      pontos: 0, combo: 0, tCombo: 0,
      limite: Math.min(60, Math.floor(m.n * 0.16)),   // maior área que uma volta fechada conquista
      marca: new Int32Array(m.n), carimbo: 0, carimboBase: 0,
      podeAtrasada: false,
      rnd: sorteio(semente || 7),
      eventos: []
    };
    fase.faces.forEach(function (linhas, f) {
      for (var r = 0; r < N; r++) for (var i = 0; i < N; i++) {
        var t = LETRAS[linhas[r][i]];
        if (t) p.chao[m.idx(f, i, N - 1 - r)] = t;
      }
    });
    p.c = m.idx(fase.inicio[0], fase.inicio[1], N - 1 - fase.inicio[2]);
    p.d = fase.inicio[3];
    (fase.tracas || []).forEach(function (t) {
      p.tracas.push({ c: m.idx(t[0], t[1], N - 1 - t[2]), d: t[3], s: 0, modo: "voa", t: 0, fastio: 2 });
    });
    for (var c = 0; c < m.n; c++) if (p.chao[c] === BOTAO) p.total++;
    p.restam = p.total;
    p.borbMeta = Math.ceil(REVOADA * (cercaveis(p).length + p.tracas.length));
    return p;
  }

  // Botões que dá para cercar. Começa pelo lado de fora (áreas grandes demais para conquistar): botão que
  // encosta nele precisa ser aberto a pé. Se o que sobra dentro ainda for grande demais, também é lado de fora.
  function cercaveis(p) {
    var m = p.m, fora = new Uint8Array(m.n), beira = new Uint8Array(m.n), mudou = true, l = [];
    function parede(c) { return p.chao[c] === BOTAO && beira[c]; }
    function areas(ehParede) {
      var visto = new Uint8Array(m.n), achou = false;
      for (var c = 0; c < m.n; c++) {
        if (visto[c] || ehParede(c)) continue;
        var fila = [c]; visto[c] = 1;
        for (var q = 0; q < fila.length; q++) for (var e = 0; e < 4; e++) {
          var w = m.viz[fila[q] * 4 + e];
          if (!visto[w] && !ehParede(w)) { visto[w] = 1; fila.push(w); }
        }
        if (fila.length > p.limite) fila.forEach(function (x) { if (!fora[x] && p.chao[x] !== BOTAO) { fora[x] = 1; achou = true; } });
      }
      return achou;
    }
    areas(function (c) { return p.chao[c] === BOTAO; });
    while (mudou) {
      for (var c = 0; c < m.n; c++) {
        if (p.chao[c] === BOTAO && (fora[m.viz[c * 4]] || fora[m.viz[c * 4 + 1]] || fora[m.viz[c * 4 + 2]] || fora[m.viz[c * 4 + 3]])) beira[c] = 1;
      }
      mudou = areas(parede);
    }
    for (c = 0; c < m.n; c++) if (p.chao[c] === BOTAO && !beira[c]) l.push(c);
    return l;
  }

  function velocidade(p) {
    var v = p.vel * (1 + 0.09 * p.marcha);
    if (p.modo === "volta") v = p.vel * 1.35;
    if (p.tropeco > 0) v *= 0.45 + 0.55 * (1 - p.tropeco / TROPECO);
    return v;
  }

  function altura(p) {
    if (!p.noAr) return 0;
    var x = p.xAr / p.lAr;
    return 4 * p.hAr * x * (1 - x);
  }

  function perigo(p, c) { return p.chao[c] === FLOR || p.chao[c] === ALFINETE; }

  /* ---------- comandos ---------- */

  // lado: +1 esquerda, -1 direita. Vale na próxima esquina.
  function virar(p, lado) {
    if (p.modo !== "correndo" && p.modo !== "volta") return;
    if (!p.noAr && p.s > 0 && p.s < ATRASO_CURVA && p.podeAtrasada) {
      p.d = (p.d + (lado > 0 ? 1 : 3)) & 3;
      p.podeAtrasada = false; p.giro = 0;
      p.eventos.push({ tipo: "virou", lado: lado, atrasada: true });
      return;
    }
    p.giro = lado;
  }

  function pular(p) {
    if (p.modo !== "correndo" && p.modo !== "volta") return;
    if (p.noAr) { if (p.lAr - p.xAr < 0.45) p.querPular = true; return; }
    var a = Malha.reto(p.m, p.c, p.d), b = Malha.reto(p.m, a >> 2, a & 3);
    var l = PULO, ate2 = 2 - p.s;                     // distância até o centro da segunda casa à frente
    if (perigo(p, b >> 2)) l = Math.max(l, Math.min(PULO_MAX, ate2 + 0.12));          // passa por cima das duas
    else if (p.chao[b >> 2] !== VAZIO && p.chao[b >> 2] !== CHITA && ate2 - 0.08 >= PULO_MIN) l = Math.min(l, ate2 - 0.08);
    p.noAr = true; p.xAr = 0; p.lAr = l; p.hAr = ALTURA_PULO; p.carretel = false; p.querPular = false;
    p.eventos.push({ tipo: "pulou" });
  }

  /* ---------- o chão ---------- */

  function pontuar(p, x) { p.pontos += x; }

  function abrir(p, c) {
    p.chao[c] = FLOR; p.restam--;
    pontuar(p, 10);
    p.eventos.push({ tipo: "abriu", c: c });
    cercar(p, c);
    darAVolta(p, c, p.d);
    darAVolta(p, c, (p.d + 1) & 3);
    var feito = 1 - p.restam / p.total;
    var marcha = feito >= 0.75 ? 3 : feito >= 0.5 ? 2 : feito >= 0.25 ? 1 : 0;
    if (marcha > p.marcha && p.restam > 0) { p.marcha = marcha; p.eventos.push({ tipo: "acelerou", marcha: marcha }); }
    if (p.restam === 0) florir(p, c);
  }

  function barreira(p, c) { return p.chao[c] === FLOR || p.chao[c] === CHITA; }

  // A flor nova pode ter fechado uma volta. Inunda a partir de cada vizinha; se a água não vaza, cercou.
  function cercar(p, c) {
    var m = p.m, marca = p.marca, abertas = {};
    m.viz8[c].forEach(function (v) {
      if (barreira(p, v) || marca[v] > p.carimboBase) return;
      var id = ++p.carimbo, area = [v], cheia = false;
      marca[v] = id;
      for (var q = 0; q < area.length && !cheia; q++) for (var e = 0; e < 4; e++) {
        var w = m.viz[area[q] * 4 + e];
        if (marca[w] === id || barreira(p, w)) continue;
        // encostou numa área que já se sabe aberta: é a mesma, também está aberta
        if ((marca[w] > p.carimboBase && abertas[marca[w]]) || area.length >= p.limite) { cheia = true; break; }
        marca[w] = id; area.push(w);
      }
      if (cheia) { abertas[id] = true; return; }
      conquistar(p, c, area);
    });
    p.carimboBase = p.carimbo;
  }

  function conquistar(p, origem, area) {
    var m = p.m, dentro = [], borda = [], soltos = [];
    area.forEach(function (x) {
      if (p.chao[x] === BOTAO) { p.restam--; dentro.push(x); p.borb[x] = 1; p.borbSoltas++; }
      else if (p.chao[x] === ALFINETE || p.chao[x] === CARRETEL) soltos.push({ c: x, era: p.chao[x] });
      p.chao[x] = CHITA;
    });
    area.forEach(function (x) {
      m.viz8[x].forEach(function (w) { if (p.chao[w] === FLOR) { p.chao[w] = CHITA; borda.push(w); } });
    });
    p.combo = p.tCombo > 0 ? p.combo + 1 : 1;
    p.tCombo = 7;
    pontuar(p, (20 * borda.length + 50 * dentro.length) * p.combo);
    p.eventos.push({ tipo: "fechou", c: origem, dentro: dentro, borda: borda, area: area, soltos: soltos, combo: p.combo });
  }

  // Uma reta inteira de flores e chita em volta do planeta.
  function darAVolta(p, c, d) {
    var m = p.m, k = c * 4 + d, l = [], flores = 0;
    do {
      var x = k >> 2;
      if (!barreira(p, x)) return;
      if (p.chao[x] === FLOR) flores++;
      l.push(x);
      k = Malha.reto(m, x, k & 3);
    } while (k !== c * 4 + d);
    if (flores < 4) return;
    l.forEach(function (x) { p.chao[x] = CHITA; });
    var ganhou = p.vidas < VIDAS;
    if (ganhou) p.vidas++;
    pontuar(p, 500);
    p.eventos.push({ tipo: "volta", c: c, linha: l, vida: ganhou });
  }

  // Último botão aberto: o planeta inteiro vira chita e começa a volta da vitória.
  function florir(p, c) {
    var soltos = [];
    for (var x = 0; x < p.m.n; x++) {
      if (p.chao[x] === ALFINETE || p.chao[x] === CARRETEL) soltos.push({ c: x, era: p.chao[x] });
      p.chao[x] = CHITA;
    }
    p.tracas.forEach(function (t) { p.borb[t.c] = 1; p.borbSoltas++; });
    p.tracas = [];
    p.modo = "volta";
    p.semDano = 0; p.tropeco = 0;
    p.tVolta = faltaBorboleta(p) ? TEMPO_VOLTA : TEMPO_VOLTA_CURTA;
    p.eventos.push({ tipo: "venceu", c: c, soltos: soltos, borboletas: faltaBorboleta(p) });
  }

  function faltaBorboleta(p) {
    var q = 0;
    for (var x = 0; x < p.m.n; x++) q += p.borb[x];
    return q;
  }

  function ferir(p, causa) {
    if (p.semDano > 0 || p.modo !== "correndo") return false;
    p.vidas--; p.ferimentos++;
    p.semDano = SEM_DANO; p.tropeco = TROPECO; p.combo = 0; p.tCombo = 0;
    p.eventos.push({ tipo: "feriu", causa: causa, c: p.c, vidas: p.vidas });
    if (p.vidas <= 0) { p.modo = "perdeu"; p.eventos.push({ tipo: "perdeu" }); }
    return true;
  }

  function pisar(p, c) {
    var t = p.chao[c];
    if (t === BOTAO) abrir(p, c);
    else if (t === FLOR) {
      // a flor amassada volta a ser botão: vai ter que passar ali de novo
      if (ferir(p, "flor")) { p.chao[c] = BOTAO; p.restam++; p.eventos.push({ tipo: "fechouBotao", c: c }); }
    } else if (t === ALFINETE) ferir(p, "alfinete");
  }

  function contarBorboleta(p) {
    p.borbPegas++;
    pontuar(p, 50);
    if (p.borbPegas === p.borbMeta) p.eventos.push({ tipo: "revoada" });
  }

  function pegarBorboletas(p) {
    var m = p.m, c = p.c, l = [c, m.viz[c * 4 + ((p.d + 1) & 3)], m.viz[c * 4 + ((p.d + 3) & 3)]];
    for (var i = 0; i < 3; i++) if (p.borb[l[i]]) {
      p.borb[l[i]] = 0;
      p.eventos.push({ tipo: "borboleta", c: l[i] });
      contarBorboleta(p);
    }
  }

  /* ---------- movimento ---------- */

  function lancar(p) {               // carretel: voa por cima de quatro casas
    var k = p.c * 4 + p.d, l = 4.5;
    for (var i = 0; i < 4; i++) k = Malha.reto(p.m, k >> 2, k & 3);
    var quinta = Malha.reto(p.m, k >> 2, k & 3);
    if (perigo(p, quinta >> 2)) l = 5.15;
    p.noAr = true; p.xAr = 0; p.lAr = l; p.hAr = ALTURA_CARRETEL; p.carretel = true; p.querPular = false;
    p.eventos.push({ tipo: "carretel", c: p.c });
  }

  function chegar(p) {
    var k = Malha.reto(p.m, p.c, p.d);
    p.c = k >> 2; p.d = k & 3; p.s = 0;
    p.podeAtrasada = true;
    pegarBorboletas(p);
    if (p.noAr && altura(p) > ALTURA_TOQUE) return;
    var mola = p.chao[p.c] === CARRETEL;
    pisar(p, p.c);
    if (p.modo === "perdeu") return;
    if (p.noAr) return;
    if (p.giro) {
      p.d = (p.d + (p.giro > 0 ? 1 : 3)) & 3;
      p.eventos.push({ tipo: "virou", lado: p.giro });
      p.giro = 0; p.podeAtrasada = false;
    }
    if (mola) lancar(p);
  }

  function pousar(p) {
    var quer = p.querPular;
    p.noAr = false; p.carretel = false; p.querPular = false;
    p.eventos.push({ tipo: "pousou" });
    if (quer) pular(p);
  }

  function correr(p, casas) {
    while (casas > 1e-9 && p.modo !== "perdeu") {
      var passo = Math.min(casas, 1 - p.s);
      if (p.noAr) passo = Math.min(passo, p.lAr - p.xAr);
      p.s += passo; casas -= passo;
      if (p.noAr) { p.xAr += passo; if (p.lAr - p.xAr < 1e-7) pousar(p); }
      if (1 - p.s < 1e-7) chegar(p);
    }
  }

  /* ---------- traças ---------- */

  function escolherRumo(p, t) {
    var m = p.m, melhor = t.d, nota = -1;
    [0, 1, 3].forEach(function (g) {        // nunca dá meia-volta
      var d = (t.d + g) & 3, x = m.viz[t.c * 4 + d];
      var n = p.rnd() + (g === 0 ? 0.6 : 0) + (p.chao[x] === FLOR && t.fastio <= 0 ? 3 : 0) - (p.chao[x] === CHITA ? 1.5 : 0);
      if (n > nota) { nota = n; melhor = d; }
    });
    t.d = melhor;
  }

  var A = [0, 0, 0], B = [0, 0, 0];

  function moverTracas(p, dt) {
    var m = p.m;
    for (var i = p.tracas.length - 1; i >= 0; i--) {
      var t = p.tracas[i];
      t.fastio = Math.max(0, t.fastio - dt);
      if (t.modo === "tonta") { t.t -= dt; if (t.t <= 0) t.modo = "voa"; continue; }
      if (t.modo === "roi") {
        t.t -= dt;
        if (p.chao[t.c] !== FLOR) { t.modo = "voa"; t.fastio = 1; }
        else if (t.t <= 0) {
          p.chao[t.c] = BOTAO; p.restam++;
          t.modo = "voa"; t.fastio = FASTIO;
          p.eventos.push({ tipo: "roeu", c: t.c });
        }
      } else {
        t.s += PASSO_TRACA * dt;
        if (t.s >= 1) {
          var k = Malha.reto(m, t.c, t.d);
          t.c = k >> 2; t.d = k & 3; t.s = 0;
          if (p.chao[t.c] === FLOR && t.fastio <= 0) { t.modo = "roi"; t.t = ROER; p.eventos.push({ tipo: "roendo", c: t.c }); }
          escolherRumo(p, t);
        }
      }
      if (p.modo !== "correndo") continue;
      Malha.noCaminho(m, p.c, p.d, p.s, A);
      Malha.noCaminho(m, t.c, t.d, t.s, B);
      var perto = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * m.raio;
      if (perto > 0.62) continue;
      if (p.noAr && altura(p) > 0.1) {      // caiu em cima: a traça vira borboleta
        p.tracas.splice(i, 1);
        p.borbSoltas++;
        pontuar(p, 100);
        p.eventos.push({ tipo: "pegouTraca", c: t.s < 0.5 ? t.c : m.viz[t.c * 4 + t.d] });
        contarBorboleta(p);
      } else if (ferir(p, "traca")) { t.modo = "tonta"; t.t = 1.6; }
    }
  }

  /* ---------- relógio ---------- */

  function avancar(p, dt) {
    if (p.modo === "perdeu" || p.modo === "fim") return;
    if (p.modo === "correndo") p.tempo += dt;
    p.semDano = Math.max(0, p.semDano - dt);
    p.tropeco = Math.max(0, p.tropeco - dt);
    p.tCombo = Math.max(0, p.tCombo - dt);
    correr(p, velocidade(p) * dt);
    if (p.modo === "perdeu") return;
    moverTracas(p, dt);
    if (p.modo === "volta") {
      p.tVolta -= dt;
      if (p.tVolta > 1.4 && !faltaBorboleta(p)) p.tVolta = 1.4;
      if (p.tVolta <= 0 && !p.noAr) terminar(p);
    }
  }

  function terminar(p) {
    p.modo = "fim";
    var alvo = p.total * 0.42 + 18;                   // segundos de uma corrida folgada
    p.bonusTempo = Math.max(0, Math.round((alvo - p.tempo) * 10));
    p.bonusVidas = p.vidas * 200;
    p.pontos += p.bonusTempo + p.bonusVidas;
    p.petalas = [true, p.ferimentos === 0, p.borbPegas >= p.borbMeta];
    p.eventos.push({ tipo: "fim" });
  }

  // Botão (ou, na volta da vitória, borboleta) mais perto de Dália, para a agulha apontar.
  function maisPerto(p) {
    var m = p.m, melhor = -1, nota = -2;
    Malha.noCaminho(m, p.c, p.d, p.s, A);
    for (var c = 0; c < m.n; c++) {
      if (p.modo === "volta" ? !p.borb[c] : p.chao[c] !== BOTAO) continue;
      var x = A[0] * m.centro[c * 3] + A[1] * m.centro[c * 3 + 1] + A[2] * m.centro[c * 3 + 2];
      if (x > nota) { nota = x; melhor = c; }
    }
    return melhor;
  }

  function copiar(p) {               // para simular jogadas sem mexer na partida
    var q = Object.assign({}, p);
    q.chao = p.chao.slice(); q.borb = p.borb.slice(); q.marca = p.marca.slice();
    q.tracas = p.tracas.map(function (t) { return Object.assign({}, t); });
    q.eventos = [];
    return q;
  }

  return {
    VAZIO: VAZIO, BOTAO: BOTAO, FLOR: FLOR, CHITA: CHITA, ALFINETE: ALFINETE, CARRETEL: CARRETEL, VIDAS: VIDAS,
    nova: nova, avancar: avancar, virar: virar, pular: pular, altura: altura, velocidade: velocidade,
    maisPerto: maisPerto, cercaveis: cercaveis, copiar: copiar, sorteio: sorteio, perigo: perigo, terminar: terminar,
    correr: correr
  };
});
