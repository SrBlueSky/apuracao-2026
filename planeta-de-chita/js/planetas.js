/* planetas.js — os planetas do jogo: cada um é um tecido, com seu desenho de botões e suas cores.
 *
 * Desenho de uma face, visto de fora:  . vazio   o botão   x alfinete   c carretel
 * cinto: as quatro faces em volta (uma linha segue de uma para a outra); topo e fundo: os polos.
 * inicio: [face, coluna, linha, lado]; tracas: idem. Lados: 0 baixo, 1 direita, 2 cima, 3 esquerda.
 *
 * UMD: window.Planetas no navegador; require() no Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./regras.js"), require("./malha.js"));
  else root.Planetas = factory(root.Regras, root.Malha);
})(typeof self !== "undefined" ? self : this, function (Regras, Malha) {
  "use strict";

  function f(txt) { return txt.trim().split(/\s+/); }

  var LISTA = [
    {
      id: "algodao", nome: "Algodão", lema: "Contorne os canteiros",
      N: 7, vel: 3.3, tecido: "algodao",
      cinto: [f(`
        .......
        .......
        ..ooo..
        ..ooo..
        ..ooo..
        .......
        .......`)],
      topo: f(`
        .......
        .......
        ..ooo..
        ..ooo..
        ..ooo..
        .......
        .......`),
      inicio: [0, 2, 6, 2]
    },
    {
      id: "riscado", nome: "Riscado", lema: "Uma fila que dá a volta no mundo",
      N: 8, vel: 3.5, tecido: "riscado",
      cinto: [f(`
        ........
        ..oooo..
        ..oooo..
        ..oooo..
        ........
        oooooooo
        ........
        ........`)],
      topo: f(`
        ........
        ........
        ..oooo..
        ..oooo..
        ..oooo..
        ..oooo..
        ........
        ........`),
      inicio: [0, 0, 7, 2]
    },
    {
      id: "juta", nome: "Juta", lema: "Cuidado com os alfinetes",
      N: 8, vel: 3.6, tecido: "juta",
      cinto: [f(`
        ........
        .ooooo..
        .o...o..
        .o.x.o..
        .o...o..
        .ooooo..
        .......x
        ...x....`), f(`
        ...x....
        ........
        ..oooo..
        ..oooo..
        ..oooo..
        ..oooo..
        ........
        x...x...`)],
      topo: f(`
        x......x
        ........
        ..oooo..
        ..oxxo..
        ..oxxo..
        ..oooo..
        ........
        x......x`),
      inicio: [0, 0, 7, 2]
    },
    {
      id: "brim", nome: "Brim", lema: "O carretel é uma mola",
      N: 9, vel: 3.8, tecido: "brim",
      cinto: [f(`
        .........
        .ooooooo.
        .ooooooo.
        .ooooooo.
        .ooooooo.
        ..ooooo..
        ...ooo...
        .........
        .........`), f(`
        .........
        ....c....
        .........
        .ooo.ooo.
        .ooo.ooo.
        .ooo.ooo.
        .........
        ....c....
        x.......x`)],
      topo: f(`
        x.......x
        .........
        ..ooooo..
        ..o...o..
        ..o.c.o..
        ..o...o..
        ..ooooo..
        .........
        x.......x`),
      inicio: [0, 1, 8, 2]
    },
    {
      id: "flanela", nome: "Flanela", lema: "Xadrez de costura",
      N: 9, vel: 3.9, tecido: "flanela",
      cinto: [f(`
        .........
        .........
        ooooooooo
        ..o...o..
        ..o.x.o..
        ..o...o..
        ooooooooo
        .........
        ....x....`)],
      topo: f(`
        x.......x
        .........
        ..ooooo..
        ..ooooo..
        ..ooooo..
        ..ooooo..
        ..ooooo..
        .........
        x.......x`),
      inicio: [0, 0, 8, 2]
    },
    {
      id: "feltro", nome: "Feltro", lema: "Corações recortados",
      N: 9, vel: 3.7, tecido: "feltro",
      cinto: [f(`
        .........
        ..oo.oo..
        .ooooooo.
        .ooooooo.
        ..ooooo..
        ...ooo...
        ....o....
        .........
        .........`), f(`
        .........
        .ooo.....
        .ooo..x..
        .ooo.....
        .........
        .....ooo.
        ..x..ooo.
        .....ooo.
        .........`)],
      topo: f(`
        x.......x
        ....o....
        ...ooo...
        ..ooooo..
        .ooooooo.
        ..ooooo..
        ...ooo...
        ....o....
        x.......x`),
      inicio: [0, 1, 8, 2]
    },
    {
      id: "la", nome: "Lã", lema: "Traça adora lã: pule nela",
      N: 9, vel: 3.8, tecido: "la",
      cinto: [f(`
        .........
        .........
        ..ooooo..
        ..ooooo..
        ..ooooo..
        ..ooooo..
        ..ooooo..
        .........
        .........`), f(`
        .........
        .ooo.ooo.
        .ooo.ooo.
        .ooo.ooo.
        .........
        ....x....
        ..ooooo..
        ..ooooo..
        .........`)],
      topo: f(`
        x.......x
        .........
        ..ooooo..
        ..o...o..
        ..o...o..
        ..o...o..
        ..ooooo..
        .........
        x.......x`),
      inicio: [0, 1, 8, 2],
      tracas: [[2, 0, 4, 1], [4, 0, 4, 1]]
    },
    {
      id: "trico", nome: "Tricô", lema: "Um ponto para cá, um ponto para lá",
      N: 8, vel: 3.8, tecido: "trico",
      cinto: [f(`
        ........
        .oo..oo.
        .oooooo.
        ..oooo..
        ...oo...
        c......c
        ........
        ...xx...`), f(`
        ........
        ...oo...
        ..oooo..
        .oooooo.
        .oo..oo.
        ........
        ...xx...
        c......c`)],
      topo: f(`
        x......x
        .oooooo.
        .o....o.
        .o.oo.o.
        .o.oo.o.
        .o....o.
        .oooooo.
        x......x`),
      inicio: [0, 0, 7, 2],
      tracas: [[1, 0, 0, 1], [3, 0, 0, 1]]
    },
    {
      id: "renda", nome: "Renda", lema: "Ponto a ponto, sem parar",
      N: 10, vel: 4.1, tecido: "renda",
      cinto: [f(`
        ..........
        .ooo..ooo.
        .ooo..ooo.
        .ooo..ooo.
        ..........
        ....xx....
        .ooo..ooo.
        .ooo..ooo.
        .ooo..ooo.
        ..........`)],
      topo: f(`
        x........x
        ..........
        ..oooooo..
        ..oooooo..
        ..oo..oo..
        ..oo..oo..
        ..oooooo..
        ..oooooo..
        ..........
        x........x`),
      inicio: [0, 1, 9, 2],
      tracas: [[1, 0, 4, 1], [3, 0, 4, 1]]
    },
    {
      id: "veludo", nome: "Veludo", lema: "Canteiros enormes, fôlego comprido",
      N: 10, vel: 4.3, tecido: "veludo",
      cinto: [f(`
        ..........
        .oooooooo.
        .oooooooo.
        .oooooooo.
        .ooo..ooo.
        .ooo..ooo.
        .oooooooo.
        .oooooooo.
        .oooooooo.
        ..........`), f(`
        ....c.....
        ..........
        ..ooo.x...
        ..ooo.....
        ..ooo..x..
        ..x..ooo..
        .....ooo..
        ...x.ooo..
        ..........
        .....c....`)],
      topo: f(`
        x........x
        ..oooooo..
        .oooooooo.
        .oooooooo.
        .oooooooo.
        .oooooooo.
        .oooooooo.
        .oooooooo.
        ..oooooo..
        x........x`),
      inicio: [0, 1, 9, 2],
      tracas: [[2, 0, 0, 1], [4, 0, 0, 1], [5, 0, 0, 1]]
    },
    {
      id: "cetim", nome: "Cetim", lema: "Pequeno, liso e veloz",
      N: 6, vel: 4.4, tecido: "cetim",
      cinto: [f(`
        ......
        .oooo.
        .oooo.
        .oooo.
        .oooo.
        ......`), f(`
        ......
        .oooo.
        .o..o.
        .o..o.
        .oooo.
        ......`)],
      topo: f(`
        ......
        .oooo.
        .oxxo.
        .oxxo.
        .oooo.
        ......`),
      inicio: [0, 0, 5, 2],
      tracas: [[2, 0, 0, 1]]
    },
    {
      id: "seda", nome: "Seda", lema: "O maior de todos",
      N: 11, vel: 4.4, tecido: "seda",
      cinto: [f(`
        ...........
        .ooooo.ooo.
        .ooooo.ooo.
        .ooooo.ooo.
        .ooooo.....
        .ooooo..c..
        ...........
        .ooo.ooooo.
        .ooo.o...o.
        .ooo.ooooo.
        ....x......`), f(`
        .....x.....
        ..ooo.ooo..
        .ooooooooo.
        .ooooooooo.
        .ooooooooo.
        ..ooooooo..
        ...ooooo...
        ....ooo....
        .....o.....
        ...........
        ..x.....x..`)],
      topo: f(`
        x.........x
        ...........
        ..ooooooo..
        ..o.....o..
        ..o.ooo.o..
        ..o.ooo.o..
        ..o.ooo.o..
        ..o.....o..
        ..ooooooo..
        ...........
        x.........x`),
      inicio: [0, 0, 10, 2],
      tracas: [[1, 0, 0, 1], [3, 0, 0, 1], [4, 0, 0, 1], [5, 0, 0, 1]]
    }
  ];


  /* Cores de cada planeta. ceu: alto e baixo; pano/pano2: as duas cores do tecido; flores: as que
   * não se pisa (sempre bem diferentes do pano e do botão); chita: a estampa que nasce no fim. */
  var FOLHAS = { folha: "#23a05f", folha2: "#157a48" };
  function chita(fundo, flores, miolo, miuda, traco, folhas) {
    return Object.assign({ fundo: fundo, flores: flores, miolo: miolo, miuda: miuda, traco: traco }, folhas || FOLHAS);
  }
  var ROSAS = [["#ff7fa6", "#ffd0dc"], ["#ffcc33", "#fff0b0"], ["#ff5a36", "#ffc7a3"]];

  var CORES = {
    algodao: { destaque: "#c4162f", ceu: ["#0a86a4", "#35b9bd"], pano: "#f6ecd8", pano2: "#a98a5c", fio: "#c98d5a", botao: "#ffb31a", flores: ["#e0245e", "#f0396f", "#d01f7a"],
      pompons: ["#ff5a5f", "#ffb31a", "#1f8fd0", "#ff8fb4"], carretel: "#e0245e", alfinete: "#1f6fd0", lua: "#ffe3ec", nuvem: "#fff6e6", linhaNuvem: "#e0245e", estrela: "#ffe7a8", linha: "#e0245e",
      sombra: "#a892a6", borda: "#fffaf0", chita: chita("#d11a38", ROSAS, "#ffd84a", "#fff4e0", "#4a0716") },
    riscado: { destaque: "#1746a0", ceu: ["#e8452f", "#ff8a4f"], pano: "#fbf7ef", pano2: "#6fa8dc", fio: "#1f4f9c", botao: "#ffcf26", flores: ["#e0245e", "#c4177a", "#f0396f"],
      pompons: ["#1f4f9c", "#ffcf26", "#ff7fa6", "#fbf7ef"], carretel: "#d11a38", alfinete: "#e0245e", lua: "#fff0c9", nuvem: "#fff6e6", linhaNuvem: "#1f4f9c", estrela: "#ffe7a8", linha: "#1f4f9c",
      sombra: "#9a93b8", borda: "#ffffff", chita: chita("#1746a0", [["#ff6f9f", "#ffd0dc"], ["#ffcc33", "#fff0b0"], ["#ffffff", "#ffd0dc"]], "#ff8a1f", "#fff4e0", "#07163f") },
    juta: { destaque: "#b01552", ceu: ["#c2185b", "#ec5588"], pano: "#d9b27a", pano2: "#8a6233", fio: "#fff1d0", botao: "#12b5b0", flores: ["#ffc61a", "#ffb000", "#ffd84a"],
      pompons: ["#12b5b0", "#ffc61a", "#fff1d0", "#ff7fa6"], carretel: "#c2185b", alfinete: "#ffffff", lua: "#fff0c9", nuvem: "#ffe3ec", linhaNuvem: "#c2185b", estrela: "#ffd9e6", linha: "#c2185b",
      sombra: "#98798a", borda: "#ffe9c9", chita: chita("#ffbf12", [["#e0245e", "#ff9dbb"], ["#ff5a36", "#ffd0a8"], ["#8e2a9c", "#e3a3ea"]], "#fff4e0", "#fff4e0", "#5a1a08") },
    brim: { destaque: "#2f5288", ceu: ["#f0a818", "#ffd25a"], pano: "#3f659c", pano2: "#a9c1e0", fio: "#ffb454", botao: "#f1c07a", flores: ["#ff5d93", "#ff86ae", "#ff3f7d"],
      pompons: ["#e0245e", "#ffffff", "#12a19a", "#ff86ae"], carretel: "#d11a38", alfinete: "#ffffff", lua: "#ffffff", nuvem: "#fff9ea", linhaNuvem: "#3f659c", estrela: "#fff6d6", linha: "#3f659c",
      sombra: "#7f7fa8", borda: "#d6e6ff", chita: chita("#e8326e", [["#ffd23f", "#fff3bd"], ["#ffffff", "#ffd0dc"], ["#ff8a1f", "#ffe0a8"]], "#d11a38", "#fff4e0", "#560a28") },
    flanela: { destaque: "#0b6f66", ceu: ["#1c4b8f", "#3f86c9"], pano: "#c93a32", pano2: "#5e1220", fio: "#ffe7bd", botao: "#fff3d6", flores: ["#ffc61a", "#ffd84a", "#ffb000"],
      pompons: ["#ffc61a", "#fff3d6", "#12a19a", "#ff7fa6"], carretel: "#12a19a", alfinete: "#8fe0ff", lua: "#fff0c9", nuvem: "#f4f8ff", linhaNuvem: "#c93a32", estrela: "#cfe6ff", linha: "#c93a32",
      sombra: "#8c6f92", borda: "#ffd9c4", chita: chita("#0c7f74", [["#ffc61a", "#fff0b0"], ["#ff6f9f", "#ffd9e4"], ["#ff6a3d", "#ffd0b0"]], "#d11a38", "#fff4e0", "#032e2b", { folha: "#8bd04a", folha2: "#4fa53a" }) },
    feltro: { destaque: "#5b2d91", ceu: ["#ff7d9c", "#ffb7c6"], pano: "#2f8f86", pano2: "#1d6a66", fio: "#ffe9a8", botao: "#ffffff", flores: ["#ff4a3d", "#ff6a3d", "#ff2f55"],
      pompons: ["#ff4a3d", "#ffd23f", "#ffffff", "#7a4fc0"], carretel: "#7a4fc0", alfinete: "#ffd23f", lua: "#fff6e0", nuvem: "#ffffff", linhaNuvem: "#ff4a3d", estrela: "#fff3d6", linha: "#ff4a3d",
      sombra: "#7c86a6", borda: "#d2fff2", chita: chita("#5b2d91", [["#ff6f9f", "#ffd9e4"], ["#ffcc33", "#fff0b0"], ["#36c2c0", "#c5f5ee"]], "#ff8a1f", "#fff4e0", "#1d0838") },
    la: { destaque: "#1b539a", ceu: ["#0b6f78", "#25a79c"], pano: "#eda48f", pano2: "#c96f66", fio: "#fff1dc", botao: "#1f5fb0", flores: ["#ffd23f", "#ffc21a", "#ffe06a"],
      pompons: ["#ffd23f", "#e0245e", "#fff1dc", "#1f5fb0"], carretel: "#e0245e", alfinete: "#ffffff", lua: "#ffe3ec", nuvem: "#eafaf4", linhaNuvem: "#e0245e", estrela: "#c9f2e6", linha: "#e0245e",
      sombra: "#a07b96", borda: "#fff0e2", chita: chita("#e0452a", [["#ffd23f", "#fff3bd"], ["#ff9dbb", "#ffe3ec"], ["#ffffff", "#ffd8b8"]], "#1f5fb0", "#fff4e0", "#4d1004") },
    trico: { destaque: "#2057b5", ceu: ["#c71f37", "#f0524a"], pano: "#fbf4e6", pano2: "#dcc9a6", fio: "#d84a5a", botao: "#ff7a1f", flores: ["#2462c9", "#3a7be0", "#1c4fae"],
      pompons: ["#2462c9", "#ffcf26", "#ffffff", "#12a19a"], carretel: "#2462c9", alfinete: "#d11a38", lua: "#fff0c9", nuvem: "#fff6e6", linhaNuvem: "#2462c9", estrela: "#ffd9c4", linha: "#2462c9",
      sombra: "#a18fa8", borda: "#ffffff", chita: chita("#ffd021", [["#2462c9", "#a9c9ff"], ["#e0245e", "#ff9dbb"], ["#ff6a3d", "#ffd0b0"]], "#fff4e0", "#ffffff", "#40210a") },
    renda: { destaque: "#a81d62", ceu: ["#23305e", "#4b62a8"], pano: "#fffaf2", pano2: "#e0708f", fio: "#b03a63", botao: "#ffc21a", flores: ["#8a2be0", "#7a22c4", "#a044f0"],
      pompons: ["#ffc21a", "#ff7fa6", "#fffaf2", "#36c2c0"], carretel: "#12a19a", alfinete: "#1f5fb0", lua: "#fff6e0", nuvem: "#e9ecff", linhaNuvem: "#b03a63", estrela: "#fff1c9", linha: "#b03a63",
      sombra: "#a78fb4", borda: "#ffffff", chita: chita("#d8247c", [["#ffd23f", "#fff3bd"], ["#ffffff", "#ffd0dc"], ["#36c2c0", "#c5f5ee"]], "#ff8a1f", "#fff4e0", "#4a0630") },
    veludo: { destaque: "#8a1f4a", ceu: ["#e58a1f", "#ffc062"], pano: "#8a1f4a", pano2: "#5c0f33", fio: "#ffcf7a", botao: "#ffe08a", flores: ["#3fd0c0", "#2fbfae", "#6fe3d4"],
      pompons: ["#3fd0c0", "#ffe08a", "#ff7fa6", "#ffffff"], carretel: "#12a19a", alfinete: "#ffffff", lua: "#fff6e0", nuvem: "#fff3dc", linhaNuvem: "#8a1f4a", estrela: "#fff3d0", linha: "#8a1f4a",
      sombra: "#806a90", borda: "#ff9dc0", chita: chita("#0d6e8c", [["#ff6f9f", "#ffd9e4"], ["#ffcc33", "#fff0b0"], ["#ff6a3d", "#ffd0b0"]], "#ffe08a", "#fff4e0", "#04242f") },
    cetim: { destaque: "#c4162f", ceu: ["#1379c4", "#5bbdf0"], pano: "#ffa9c2", pano2: "#ffd6e2", fio: "#c93a6a", botao: "#d11a38", flores: ["#fff3a0", "#ffe766", "#ffffff"],
      pompons: ["#d11a38", "#ffe766", "#ffffff", "#1379c4"], carretel: "#1379c4", alfinete: "#5b2d91", lua: "#fff6e0", nuvem: "#ffffff", linhaNuvem: "#d11a38", estrela: "#e2f3ff", linha: "#d11a38",
      sombra: "#a98bb4", borda: "#ffffff", chita: chita("#12958c", [["#ff7fa6", "#ffe0ea"], ["#ffd23f", "#fff3bd"], ["#ff5a36", "#ffc7a3"]], "#d11a38", "#fff4e0", "#04332f", { folha: "#a3d94a", folha2: "#5fb03a" }) },
    seda: { destaque: "#a81039", ceu: ["#f0561d", "#ffa24a"], pano: "#1b9c96", pano2: "#46c7b4", fio: "#ffe7a0", botao: "#ffd23f", flores: ["#ff3f86", "#ff6aa2", "#e8206c"],
      pompons: ["#ffd23f", "#ff3f86", "#ffffff", "#5b2d91"], carretel: "#5b2d91", alfinete: "#ffffff", lua: "#fff0c9", nuvem: "#fff3dc", linhaNuvem: "#1b7c96", estrela: "#fff0c0", linha: "#1b7c96",
      sombra: "#7a86a8", borda: "#dcfff4", chita: chita("#b5123f", [["#ffcc33", "#fff0b0"], ["#ff7fa6", "#ffe0ea"], ["#ffffff", "#ffd0dc"]], "#ff8a1f", "#fff4e0", "#3d0416") }
  };

  function montar(b) {
    var faces = [0, 1, 2, 3].map(function (i) { return b.cinto[i % b.cinto.length]; });
    faces.push(b.topo, b.fundo || b.topo);
    return Object.assign({}, b, { faces: faces, tracas: b.tracas || [], cores: Object.assign({ tecido: b.tecido }, b.cores || CORES[b.id]) });
  }

  /* ---------- Retalho: o planeta sorteado. A mesma semente dá sempre o mesmo planeta. ---------- */

  var CARIMBOS = [
    ["ooo", "ooo", "ooo"], ["oooo", "oooo", "oooo", "oooo"], ["ooooo", "ooooo", "ooooo", "ooooo", "ooooo"],
    ["oooo", "o..o", "o..o", "oooo"], ["ooooo", "o...o", "o.x.o", "o...o", "ooooo"], ["ooooo", "o...o", "o.o.o", "o...o", "ooooo"],
    [".oo.", "oooo", "oooo", ".oo."], [".ooo.", "ooooo", "ooooo", "ooooo", ".ooo."], ["..o..", ".ooo.", "ooooo", ".ooo.", "..o.."],
    ["oooooo", "oooooo", "oo..oo", "oo..oo", "oooooo", "oooooo"], ["oooooo", "o....o", "o.oo.o", "o.oo.o", "o....o", "oooooo"],
    [".oo.oo.", "ooooooo", "ooooooo", ".ooooo.", "..ooo..", "...o..."], ["ooooooo", "ooooooo", "ooooooo", "ooooooo", ".ooooo.", "..ooo.."]
  ];

  // Primeira casa da beirada com chão livre à frente: nem alfinete nem carretel nas cinco casas seguintes.
  function largada(b) {
    var melhor = [0, 0, b.N - 1, 2], nota = -1;
    var p = Regras.nova(montar(Object.assign({}, b, { inicio: melhor, tracas: [], cores: {} })));
    for (var f = 0; f < 4; f++) for (var i = 0; i < b.N; i++) {
      var c = p.m.idx(f, i, 0), k = c * 4 + 2, livre = 0;
      if (p.chao[c] !== Regras.VAZIO) continue;
      for (; livre < 5; livre++) { k = Malha.reto(p.m, k >> 2, k & 3); if (p.chao[k >> 2] === Regras.ALFINETE || p.chao[k >> 2] === Regras.CARRETEL) break; }
      if (livre > nota) { nota = livre; melhor = [f, i, b.N - 1, 2]; }
    }
    return melhor;
  }

  function sortear(semente) {
    var rnd = Regras.sorteio(semente * 2 + 11), N = [7, 8, 8, 9, 9, 10][Math.floor(rnd() * 6)];
    function um(l) { return l[Math.floor(rnd() * l.length)]; }
    function vazia() { var g = []; for (var r = 0; r < N; r++) g.push(new Array(N).fill(".")); return g; }
    function carimbar(g, d, x, y) { d.forEach(function (l, r) { for (var i = 0; i < l.length; i++) g[y + r][x + i] = l[i]; }); }
    function face(tipo) {
      var g = vazia(), d, i;
      if (tipo === "quatro" && N >= 9) [[1, 1], [N - 4, 1], [1, N - 4], [N - 4, N - 4]].forEach(function (p) { carimbar(g, CARIMBOS[0], p[0], p[1]); });
      else if (tipo === "dois" && N >= 9) { var v = rnd() < 0.5; carimbar(g, CARIMBOS[0], v ? 1 : N - 4, 1); carimbar(g, CARIMBOS[0], v ? N - 4 : 1, N - 4); }
      else {
        do d = um(CARIMBOS); while (d.length > N - 2 || d[0].length > N - 2);
        carimbar(g, d, Math.floor((N - d[0].length) / 2), Math.floor((N - d.length) / 2));
      }
      function longe(x, y, c) {            // nada de alfinete encostado num canteiro
        for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var l = g[y + b]; if (l && l[x + a] && l[x + a] !== "." && l[x + a] !== c) return false; }
        return true;
      }
      for (i = 0; i < 9; i++) {
        var x = Math.floor(rnd() * N), y = Math.floor(rnd() * (N - 2));   // as duas últimas linhas ficam livres para a largada
        if (g[y][x] === "." && longe(x, y, "")) g[y][x] = rnd() < 0.72 ? "x" : "c";
        if (i > 1 && rnd() < 0.45) break;
      }
      return g.map(function (l) { return l.join(""); });
    }
    var b, total;
    do {
      var tipos = ["um", "um", "quatro", "dois"];
      b = { N: N, cinto: [face(um(tipos)), face(um(tipos))], topo: face("um") };
      if (rnd() < 0.5) b.fundo = face(um(tipos));
      total = 0;
      [b.cinto[0], b.cinto[1], b.cinto[0], b.cinto[1], b.topo, b.fundo || b.topo].forEach(function (l) { total += l.join("").split("o").length - 1; });
    } while (total < 60 || total > 190);

    b.inicio = largada(b);
    var quantas = um([0, 0, 1, 2, 3]);
    b.tracas = [[2, 0, 0, 1], [4, 0, 0, 1], [1, N - 1, 0, 3]].slice(0, quantas);
    b.vel = Math.round((3.4 + rnd() * 0.8 + quantas * 0.05) * 10) / 10;
    var base = um(LISTA).id, outra = um(LISTA).id;
    b.cores = Object.assign({}, CORES[base], { chita: CORES[outra].chita, destaque: CORES[outra].destaque });
    b.tecido = LISTA.filter(function (x) { return x.id === base; })[0].tecido;
    b.id = "retalho"; b.semente = semente; b.nome = "Retalho nº\u00a0" + semente; b.lema = "Costurado na sorte";
    return montar(b);
  }

  function doDia(data) {                   // o mesmo para todo mundo, pela data local
    return (data.getFullYear() * 372 + data.getMonth() * 31 + data.getDate()) * 7 % 9973;
  }

  return { LISTA: LISTA.map(montar), montar: montar, sortear: sortear, doDia: doDia, CORES: CORES };
});
