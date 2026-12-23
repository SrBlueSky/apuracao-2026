/* Planetas: desenhos válidos e todos com saída. Rodar: node --test planeta-de-chita/testes/*.test.js */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const Malha = require("../js/malha.js"), R = require("../js/regras.js"), P = require("../js/planetas.js"), Robo = require("./robo.js");

function conferir(f) {
  assert.equal(f.faces.length, 6);
  f.faces.forEach((l) => { assert.equal(l.length, f.N); l.forEach((x) => assert.match(x, new RegExp("^[.oxc]{" + f.N + "}$"))); });
  const p = R.nova(f); let k = p.c * 4 + p.d;
  assert.ok(p.total >= 10, "poucos botões"); assert.ok(p.borbMeta > 0, "sem borboleta possível");
  assert.equal(p.chao[p.c], R.VAZIO, "começa em casa ocupada");
  for (let i = 0; i < 3; i++) { k = Malha.reto(p.m, k >> 2, k & 3); assert.notEqual(p.chao[k >> 2], R.ALFINETE, "alfinete logo na largada"); }
  for (const c of ["ceu", "flores", "pompons"]) assert.ok(f.cores[c].length >= 2, "cores." + c);
  for (const c of ["destaque", "pano", "pano2", "fio", "botao"]) assert.match(f.cores[c], /^#[0-9a-f]{6}$/i);
}

test("cada planeta tem seu nome, seu lema e seu id", () => {
  for (const q of ["id", "nome", "lema"]) assert.equal(new Set(P.LISTA.map((f) => f[q])).size, P.LISTA.length);
});

P.LISTA.forEach((f) => test(f.nome + ": dá para terminar sem se ferir e soltar todas as borboletas", () => {
  conferir(f);
  assert.ok(Robo.resolver(f, 2, false).certas >= 1, "sem saída");
  assert.ok(Robo.resolver(f, 4, true).certas >= 1, "não dá para soltar todas as borboletas");
}));

test("sorteados: mesma semente, mesmo planeta; o do dia só muda à meia-noite", () => {
  assert.deepEqual(P.sortear(42), P.sortear(42)); assert.notDeepEqual(P.sortear(42).faces, P.sortear(43).faces);
  assert.equal(P.doDia(new Date(2026, 5, 24, 0, 1)), P.doDia(new Date(2026, 5, 24, 23, 59)));
  assert.notEqual(P.doDia(new Date(2026, 5, 24)), P.doDia(new Date(2026, 5, 25)));
});

for (let g = 0; g < 4; g++) test("sorteados " + (g * 6 + 1) + " a " + (g * 6 + 6) + ": todos com saída", () => {
  for (let s = g * 6 + 1; s <= g * 6 + 6; s++) { const f = P.sortear(s); conferir(f); assert.ok(Robo.resolver(f, 3, false).certas >= 1, f.nome); }
});

test("em tempo real, só com os comandos de uma pessoa, o robô termina o primeiro planeta", () => {
  const p = R.nova(P.LISTA[0], 3), passo = Robo.piloto(p, 3, false);
  for (let i = 0; i < 120 * 90 && p.modo !== "fim" && p.modo !== "perdeu"; i++) { R.avancar(p, 1 / 120); passo(); p.eventos.length = 0; }
  assert.equal(p.modo, "fim"); assert.equal(p.vidas, 3);
});
