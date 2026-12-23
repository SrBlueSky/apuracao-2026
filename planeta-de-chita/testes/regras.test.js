/* Regras e geometria. Rodar: node --test planeta-de-chita/testes/*.test.js */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const Malha = require("../js/malha.js"), R = require("../js/regras.js");

const reto = (m, k) => Malha.reto(m, k >> 2, k & 3);

// Planeta vazio com Dália na face da frente; `poe` recebe {casas à frente: o que tem lá} na reta dela.
function campo(poe, extra) {
  const N = 8, liso = Array(N).fill(".".repeat(N));
  const p = R.nova(Object.assign({ N, vel: 4, faces: Array(6).fill(liso), inicio: [0, 3, 7, 2], tracas: [] }, extra));
  let k = p.c * 4 + p.d;
  p.reta = [k];
  for (let i = 1; i < 4 * N; i++) { k = reto(p.m, k); p.reta.push(k); }
  for (const i in poe || {}) p.chao[p.reta[i] >> 2] = poe[i];
  contar(p);
  return p;
}
function contar(p) { p.total = p.restam = p.chao.reduce((n, t) => n + (t === R.BOTAO ? 1 : 0), 0); if (!p.total) p.total = p.restam = 99; }
function andar(p, casas) { const l = []; for (let i = 0; i < casas * 20; i++) { R.correr(p, 0.05); l.push(...p.eventos.splice(0)); } return l; }
const tipos = (l) => l.map((e) => e.tipo);

test("malha: vizinhança simétrica, voltas retas de 4N casas e oito cantos", () => {
  for (let N = 6; N <= 12; N++) {
    const m = Malha.criar(N);
    assert.equal(m.n, 6 * N * N); assert.equal(m.cantos.length, 8);
    for (let c = 0; c < m.n; c++) for (let d = 0; d < 4; d++) {
      const v = m.viz[c * 4 + d];
      assert.equal(m.viz[v * 4 + m.ent[c * 4 + d]], c);
      let k = c * 4 + d, n = 0;
      do { k = reto(m, k); n++; } while (k !== c * 4 + d && n <= 4 * N);
      assert.equal(n, 4 * N);
    }
  }
});

test("malha: longe dos cantos do cubo, quatro curvas à esquerda voltam ao começo", () => {
  const m = Malha.criar(8);
  let k = m.idx(0, 3, 3) * 4 + 1;
  const ini = k;
  for (let i = 0; i < 4; i++) { k = reto(m, reto(m, k)); k = (k & ~3) | ((k + 1) & 3); }
  assert.equal(k, ini);
});

test("botão pisado vira flor", () => {
  const p = campo({ 2: R.BOTAO, 9: R.BOTAO }), l = andar(p, 3);
  assert.equal(p.chao[p.reta[2] >> 2], R.FLOR); assert.equal(p.restam, 1); assert.ok(tipos(l).includes("abriu"));
});

test("flor pisada tira uma vida, volta a ser botão e dá um tempo sem dano", () => {
  const p = campo({ 2: R.FLOR, 3: R.FLOR, 9: R.BOTAO }), l = andar(p, 4);
  assert.equal(p.vidas, 2); assert.equal(p.ferimentos, 1); assert.equal(p.restam, 2);
  assert.equal(p.chao[p.reta[2] >> 2], R.BOTAO); assert.equal(p.chao[p.reta[3] >> 2], R.FLOR);
  assert.equal(l.filter((e) => e.tipo === "feriu").length, 1);
});

test("três tropeços encerram a partida", () => {
  const p = campo({ 2: R.ALFINETE, 9: R.BOTAO });
  for (let i = 0; i < 3; i++) { p.c = p.reta[0] >> 2; p.d = p.reta[0] & 3; p.s = 0; p.semDano = 0; andar(p, 3); }
  assert.equal(p.modo, "perdeu"); assert.equal(p.vidas, 0);
});

test("o pulo passa por uma ou por duas casas perigosas, em qualquer ponto da casa", () => {
  for (const perigos of [[2], [2, 3]]) for (const s of [0, 0.3, 0.6, 0.9]) {
    const poe = { 12: R.BOTAO }; perigos.forEach((i) => { poe[i] = i % 2 ? R.ALFINETE : R.FLOR; });
    const p = campo(poe); R.correr(p, 1 + s); p.eventos.length = 0; R.pular(p);
    const l = andar(p, 4);
    assert.equal(p.vidas, 3, "perigos " + perigos + " pulando em s=" + s); assert.ok(tipos(l).includes("pousou"));
  }
});

test("o carretel voa por cima de quatro casas", () => {
  const p = campo({ 1: R.CARRETEL, 2: R.FLOR, 3: R.ALFINETE, 4: R.FLOR, 5: R.ALFINETE, 12: R.BOTAO }), l = andar(p, 7);
  assert.equal(p.vidas, 3); assert.ok(tipos(l).includes("carretel")); assert.ok(tipos(l).includes("pousou"));
});

test("curva: vale na próxima esquina, e também logo depois de passar dela", () => {
  let p = campo({ 12: R.BOTAO }); R.correr(p, 0.5); R.virar(p, 1);
  let l = andar(p, 1); assert.ok(tipos(l).includes("virou")); assert.equal(p.d, ((p.reta[1] & 3) + 1) & 3);
  p = campo({ 12: R.BOTAO }); R.correr(p, 1.05); p.eventos.length = 0; R.virar(p, -1);
  assert.equal(p.c, p.reta[1] >> 2); assert.equal(p.d, ((p.reta[1] & 3) + 3) & 3);
});

test("volta fechada: a beirada e o meio viram chita, e cada botão de dentro solta uma borboleta", () => {
  const p = campo({}), m = p.m, casa = (i, j) => m.idx(0, i, j), beira = [];
  for (let i = 2; i <= 5; i++) for (let j = 2; j <= 5; j++) {
    const borda = i === 2 || i === 5 || j === 2 || j === 5;
    p.chao[casa(i, j)] = borda ? R.FLOR : R.BOTAO; if (borda) beira.push(casa(i, j));
  }
  p.chao[casa(2, 3)] = R.BOTAO; p.chao[m.idx(5, 0, 0)] = R.BOTAO; contar(p);      // falta uma flor para fechar; outro botão longe
  p.c = casa(1, 3); p.d = 1; p.s = 0;
  const l = andar(p, 1), f = l.find((e) => e.tipo === "fechou");
  assert.ok(f); assert.equal(f.dentro.length, 4); assert.equal(f.borda.length, 12); assert.equal(p.restam, 1);
  assert.ok(beira.every((c) => p.chao[c] === R.CHITA)); assert.equal(p.borbSoltas, 4);
});

test("volta aberta não vira chita", () => {
  const p = campo({}), m = p.m;
  for (let i = 2; i <= 5; i++) for (let j = 2; j <= 5; j++) p.chao[m.idx(0, i, j)] = i === 2 || i === 5 || j === 2 ? R.FLOR : R.BOTAO;
  p.chao[m.idx(0, 2, 3)] = R.BOTAO; contar(p); p.c = m.idx(0, 1, 3); p.d = 1; p.s = 0;
  assert.ok(!tipos(andar(p, 1)).includes("fechou"));
});

test("volta ao mundo: a fila inteira vira chita e devolve uma vida", () => {
  const p = campo({}); for (let i = 1; i < 32; i++) p.chao[p.reta[i] >> 2] = R.FLOR;
  p.chao[p.reta[1] >> 2] = R.BOTAO; p.chao[p.reta[0] >> 2] = R.FLOR; p.chao[p.m.idx(1, 0, 0)] = R.BOTAO; contar(p); p.vidas = 2;
  const l = andar(p, 1), v = l.find((e) => e.tipo === "volta");
  assert.ok(v); assert.equal(v.linha.length, 32); assert.equal(p.vidas, 3);
  assert.ok(p.reta.every((k) => p.chao[k >> 2] === R.CHITA));
});

test("borboleta: vem também das duas casas vizinhas", () => {
  const p = campo({ 12: R.BOTAO }), k = p.reta[2], m = p.m;
  [k >> 2, m.viz[(k & ~3) + (((k & 3) + 1) & 3)], m.viz[(k & ~3) + (((k & 3) + 3) & 3)]].forEach((c) => { p.borb[c] = 1; });
  andar(p, 3); assert.equal(p.borbPegas, 3);
});

test("traça: rói flor, que volta a ser botão; pulando nela, vira borboleta", () => {
  let p = campo({ 20: R.BOTAO }), casa = p.m.idx(5, 4, 4);
  p.tracas.push({ c: casa, d: 0, s: 0, modo: "voa", t: 0, fastio: 0 });
  p.chao[p.m.viz[casa * 4]] = R.FLOR;
  let l = []; for (let i = 0; i < 60 * 4; i++) { p.c = p.reta[0] >> 2; p.s = 0; R.avancar(p, 1 / 60); l.push(...tipos(p.eventos.splice(0))); }
  assert.ok(l.includes("roendo")); assert.ok(l.includes("roeu")); assert.equal(p.restam, 2);
  p = campo({ 20: R.BOTAO }); p.tracas.push({ c: p.reta[2] >> 2, d: p.reta[2] & 3, s: 0, modo: "tonta", t: 99, fastio: 9 });
  R.correr(p, 1); p.tracas[0].modo = "roi"; p.chao[p.reta[2] >> 2] = R.FLOR; R.pular(p);
  l = []; for (let i = 0; i < 40; i++) { R.avancar(p, 1 / 60); l.push(...tipos(p.eventos.splice(0))); }
  assert.ok(l.includes("pegouTraca")); assert.equal(p.vidas, 3); assert.equal(p.tracas.length, 0);
});

test("último botão: o planeta inteiro vira chita, vem a volta da vitória e as três flores", () => {
  const p = campo({ 1: R.BOTAO, 5: R.ALFINETE }), l = [];
  for (let i = 0; i < 60 * 30 && p.modo !== "fim"; i++) { R.avancar(p, 1 / 60); l.push(...tipos(p.eventos.splice(0))); }
  assert.ok(l.includes("venceu")); assert.equal(l[l.length - 1], "fim");
  assert.ok(p.chao.every((t) => t === R.CHITA)); assert.deepEqual(p.petalas, [true, true, true]); assert.equal(p.vidas, 3);
});

test("a mesma semente dá sempre a mesma partida", () => {
  const joga = () => { const p = campo({ 3: R.BOTAO, 9: R.BOTAO }, { tracas: [[5, 4, 4, 0], [2, 1, 1, 1]] }); for (let i = 0; i < 600; i++) R.avancar(p, 1 / 60); return [p.c, p.pontos, p.vidas, p.tracas.map((t) => [t.c, t.modo])]; };
  assert.deepEqual(joga(), joga());
});
