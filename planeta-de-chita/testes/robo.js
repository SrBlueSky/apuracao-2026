/* robo.js — joga uma fase sozinho, com as regras de verdade, para provar que ela tem saída.
 * jogar() e resolver() andam de esquina em esquina; piloto() joga em tempo real, como uma pessoa.
 * UMD: require() nos testes; window.Robo na página de fotos. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("../js/regras.js"), require("../js/malha.js"));
  else root.Robo = factory(root.Regras, root.Malha);
})(typeof self !== "undefined" ? self : this, function (Regras, Malha) {
"use strict";

const passo = (p) => { Regras.correr(p, 1 - p.s || 1); };

// Anda até a próxima esquina no chão. acao: { pula, giro }
function agir(p, acao) {
  if (acao.pula) Regras.pular(p);
  if (acao.giro) p.giro = acao.giro; else p.giro = 0;
  do passo(p); while (p.noAr || p.s > 1e-6);
}

// Busca em largura pelas (casa, direção) alcançáveis sem encostar em perigo nem em botão proibido.
function buscar(p, evita, limite) {
  const m = p.m, ini = p.c * 4 + p.d, veio = new Map([[ini, null]]), fila = [ini], achados = [], prof = new Map([[ini, 0]]);
  const ruim = (c) => Regras.perigo(p, c) || (evita.has(c) && p.chao[c] === Regras.BOTAO);   // miolo que já virou chita está liberado
  for (let q = 0; q < fila.length; q++) {
    const k = fila[q], h = prof.get(k);
    if (achados.length && h > prof.get(achados[0]) + limite) break;
    if (h > 0 && p.chao[k >> 2] === Regras.BOTAO) { achados.push(k); continue; }
    const a = Malha.reto(m, k >> 2, k & 3), b = Malha.reto(m, a >> 2, a & 3), c = Malha.reto(m, b >> 2, b & 3);
    const saidas = [];
    if (!ruim(a >> 2)) saidas.push([a, false]);
    const dest = Regras.perigo(p, b >> 2) ? c : b;           // o pulo passa por cima de uma casa, ou de duas se preciso
    if (!ruim(dest >> 2)) saidas.push([dest, true]);
    for (const [x, pula] of saidas) {
      if (p.chao[x >> 2] === Regras.CARRETEL) continue;     // o robô não conta com a mola
      for (const g of [0, 1, -1]) {
        const y = (x & ~3) | (((x & 3) + (g > 0 ? 1 : g < 0 ? 3 : 0)) & 3);
        if (veio.has(y)) continue;
        veio.set(y, { de: k, acao: { pula, giro: g } });
        prof.set(y, h + (pula ? 2 : 1) + (g ? 0.1 : 0));
        fila.push(y);
      }
    }
  }
  return { achados, veio, prof };
}

function caminho(veio, k) {
  const l = [];
  for (let v = veio.get(k); v; v = veio.get(v.de)) l.unshift(v.acao);
  return l;
}

// Melhor próximo botão e o caminho até ele. Becos (o decote de um coração, por exemplo) ficam para o fim.
function planejar(p, miolo, rnd) {
  const evita = new Set(miolo);
  for (let t = 0; t < 8; t++) {
    const r = buscar(p, evita, 2);
    if (!r.achados.length) return null;
    let nota = 1e9, melhor = null;
    for (const k of r.achados) {
      const q = Regras.copiar(p);              // olha um botão adiante
      for (const a of caminho(r.veio, k)) agir(q, a);
      if (q.modo === "volta") return caminho(r.veio, k);
      if (q.vidas < p.vidas) continue;
      const s = buscar(q, miolo, 0);
      if (!s.achados.length) { evita.add(k >> 2); continue; }
      const n = r.prof.get(k) + s.prof.get(s.achados[0]) + rnd() * 1.6 - (q.borbSoltas - p.borbSoltas) * 2;
      if (n < nota) { nota = n; melhor = k; }
    }
    if (melhor !== null) return caminho(r.veio, melhor);
  }
  return null;
}

// perfeito: só pisa nos botões da beirada, para todo miolo virar borboleta
function jogar(fase, semente, perfeito) {
  const p = Regras.nova(Object.assign({}, fase, { tracas: [] }), semente);
  const rnd = Regras.sorteio(semente * 7919 + 1), miolo = perfeito ? new Set(Regras.cercaveis(p)) : new Set();
  let casas = 0, curvas = 0, pulos = 0;
  for (let volta = 0; volta < 600 && p.modo === "correndo"; volta++) {
    const plano = planejar(p, miolo, rnd);
    if (!plano) break;
    for (const a of plano) { agir(p, a); casas += a.pula ? 2 : 1; if (a.giro) curvas++; if (a.pula) pulos++; }
  }
  return { ok: p.restam === 0 && p.vidas === 3, p, casas, curvas, pulos };
}

// Sem plano: a jogada que deixa mais caminho livre pela frente (até 14 casas).
function escapar(p, evita) {
  const m = p.m, ruim = (c) => p.chao[c] === Regras.FLOR || p.chao[c] === Regras.ALFINETE || evita.has(c);
  function folego(k, max) {
    const veio = new Set([k]); let borda = [k], h = 0;
    while (borda.length && h < max) {
      const nova = [];
      for (const x of borda) for (const g of [0, 1, 3]) {
        const y = Malha.reto(m, x >> 2, ((x & 3) + g) & 3);
        if (!ruim(y >> 2) && !veio.has(y)) { veio.add(y); nova.push(y); }
      }
      borda = nova; h++;
    }
    return h;
  }
  let melhor = { giro: 0 }, nota = -1;
  const a = Malha.reto(m, p.c, p.d), b = Malha.reto(m, a >> 2, a & 3), c = Malha.reto(m, b >> 2, b & 3), depois = Regras.perigo(p, b >> 2) ? c : b;
  for (const [x, pula] of [[a, false], [depois, true]]) {
    if (ruim(x >> 2)) continue;
    for (const g of [0, 1, -1]) {
      const n = folego((x & ~3) | (((x & 3) + (g > 0 ? 1 : g < 0 ? 3 : 0)) & 3), 14) - (pula ? 0.5 : 0) - (g ? 0.1 : 0);
      if (n > nota) { nota = n; melhor = { pula, giro: g }; }
    }
  }
  return melhor;
}

// Caminho mais curto até uma borboleta, já com o planeta todo de chita.
function cacar(p) {
  const m = p.m, ini = p.c * 4 + p.d, veio = new Map([[ini, null]]), fila = [ini];
  for (let q = 0; q < fila.length; q++) {
    const k = fila[q];
    if (q && [k >> 2, m.viz[(k & ~3) + (((k & 3) + 1) & 3)], m.viz[(k & ~3) + (((k & 3) + 3) & 3)]].some((c) => p.borb[c])) return caminho(veio, k);
    const a = Malha.reto(m, k >> 2, k & 3);
    if (p.modo === "correndo" && Regras.perigo(p, a >> 2)) continue;
    for (const g of [0, 1, -1]) {
      const y = (a & ~3) | (((a & 3) + (g > 0 ? 1 : g < 0 ? 3 : 0)) & 3);
      if (!veio.has(y)) { veio.set(y, { de: k, acao: { giro: g } }); fila.push(y); }
    }
  }
  return null;
}

// Joga em tempo real: chame depois de cada passo do relógio. Só usa os comandos que uma pessoa tem.
function piloto(p, semente, perfeito) {
  const rnd = Regras.sorteio((semente || 1) * 7919 + 1), miolo = perfeito ? new Set(Regras.cercaveis(p)) : new Set();
  let ultima = -1, plano = [], modo = p.modo;
  return function () {
    if ((p.modo !== "correndo" && p.modo !== "volta") || p.noAr || p.c === ultima || p.s > 0.2) return;   // só decide na esquina
    ultima = p.c;
    if (modo !== p.modo) { modo = p.modo; plano = []; }
    // traça por perto conta como perigo
    const evita = new Set();
    p.tracas.forEach((t) => { if (t.modo !== "tonta") { evita.add(t.c); evita.add(p.m.viz[t.c * 4 + t.d]); } });
    const frente = Malha.reto(p.m, p.c, p.d) >> 2;
    const q = Regras.copiar(p); q.s = 0; q.giro = 0;
    if (p.modo === "volta") { if (!plano.length) plano = cacar(q) || []; }
    else {
      if (!plano.length) plano = planejar(q, miolo, rnd) || planejar(q, new Set(), rnd) || [];
      if (!plano.length || (evita.has(frente) && !plano[0].pula)) plano = [escapar(q, evita)];
    }
    const a = plano.shift();
    if (!a) return;
    if (a.pula) Regras.pular(p);
    if (a.giro) p.giro = a.giro;
  };
}

function resolver(fase, tentativas, perfeito) {
  let melhor = null, certas = 0;
  for (let s = 1; s <= tentativas; s++) {
    const r = jogar(fase, s, perfeito);
    if (r.ok) { certas++; if (!melhor || r.casas < melhor.casas) melhor = r; }
  }
  return { certas, melhor };
}

return { jogar, resolver, piloto };
});
