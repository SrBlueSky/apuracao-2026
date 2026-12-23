/* jogo.js — junta tudo: telas, comandos, placar, dicas, recordes e o relógio.
 * As regras moram em regras.js e o desenho em cena.js/desenho.js; aqui só se liga uma coisa na outra. */
(function () {
  "use strict";

  var R = window.Regras, P = window.Planetas, Som = window.Som;
  function $(id) { return document.getElementById(id); }
  function icone(nome, classe) { return '<svg class="' + (classe || "") + '" aria-hidden="true"><use href="#i-' + nome + '"/></svg>'; }

  /* ---------- o que fica guardado neste navegador ---------- */

  var CHAVE = "planeta-de-chita", guardado = { petalas: {}, recorde: {}, planeta: "algodao", musica: true, efeitos: true, viu: {} };
  try { guardado = Object.assign(guardado, JSON.parse(localStorage.getItem(CHAVE) || "{}")); } catch (e) { /* sem memória, sem problema */ }
  function guardar() { try { localStorage.setItem(CHAVE, JSON.stringify(guardado)); } catch (e) { /* idem */ } }

  var tela = $("tela"), D = null, cena = null;
  try { D = window.Desenho.criar(tela); } catch (e) { console.error(e); }
  if (!D) { $("sem-gl").hidden = false; $("inicio").hidden = true; tela.hidden = true; return; }

  var calma = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  cena = window.Cena.criar(D, { calma: calma });

  var retalho = P.sortear(P.doDia(new Date())), planetas = P.LISTA.concat([retalho]);
  var atual = Math.max(0, planetas.findIndex(function (f) { return f.id === guardado.planeta; }));
  var estado = "inicio", p = null, vitrine = null, espera = 0, chegou = true, retomando = false, painelEm = 0, painelLivre = 0, toque = false;

  /* ---------- tamanho e nitidez ---------- */

  var cheia = Math.min(window.devicePixelRatio || 1, 2), nitidez = cheia, somaMs = 0, medidos = 0, mediaAntes = 0, medindo = true;
  function ajustarTamanho() {
    D.tamanho(Math.max(2, Math.round(innerWidth * nitidez)), Math.max(2, Math.round(innerHeight * nitidez)));
    desenharLetreiro();
  }
  function medir(ms) {                     // aparelho lento: menos pontos na tela, mesma velocidade
    if (!medindo || ms > 200) return;
    somaMs += ms;
    if (++medidos < 50) return;
    var media = somaMs / medidos; medidos = somaMs = 0;
    if (mediaAntes && media > mediaAntes * 0.92) { nitidez = cheia; medindo = false; }      // não adiantou (tela de 30 Hz, por exemplo): volta
    else if (media > 23 && nitidez > 0.7) { nitidez = Math.max(0.7, nitidez * 0.8); mediaAntes = media; }
    else return;
    D.tamanho(Math.round(innerWidth * nitidez), Math.round(innerHeight * nitidez));
  }

  function deitada() { return innerWidth / innerHeight >= 1.15; }    // o mesmo corte do estilo.css

  /* ---------- letreiro: letras recortadas em chita ---------- */

  function desenharLetreiro() {
    if (document.body.dataset.tela !== "inicio" && document.body.dataset.tela !== "carregando") return;
    var c = $("letreiro"), W = innerWidth, H = innerHeight, q = Math.min(window.devicePixelRatio || 1, 2), pal = planetas[atual].cores;
    var larg = deitada() ? Math.min(W * 0.46, 600, H * 0.68) : Math.min(W * 0.92, 560, H * 0.56), altura = larg * 0.475;
    var linhas = [["Planeta de", 0.135, 0.125], ["Chita", 0.31, 0.385]];
    c.width = Math.round(larg * q); c.height = Math.round(altura * q); c.style.width = larg + "px"; c.style.height = altura + "px";
    var g = c.getContext("2d"), estampa = g.createPattern(chitaDe(planetas[atual]), "repeat"); g.scale(q, q);
    g.textBaseline = "alphabetic"; g.lineJoin = "round";
    var recuo = 0;                         // tela larga: o título encosta na margem do texto
    if (deitada()) recuo = (larg - Math.max.apply(null, linhas.map(function (l) { g.font = fonte(larg * l[1]); return g.measureText(l[0]).width * 1.03 + larg * l[1] * 0.17; }))) / 2;
    linhas.forEach(function (l, n) {
      var tam = larg * l[1], base = larg * l[2], x, borda = tam * 0.17, letras = l[0].split("");
      g.font = fonte(tam);
      var largs = letras.map(function (ch) { return g.measureText(ch).width * 1.03; }), total = largs.reduce(function (a, b) { return a + b; }, 0);
      x = (larg - total) / 2 - recuo;
      var postas = letras.map(function (ch, i) { var o = { ch: ch, x: x + largs[i] / 2, y: base + Math.sin(i * 2.3 + n) * tam * 0.03, a: Math.sin(i * 1.9 + n * 2) * 0.05, i: i }; x += largs[i]; return o; });
      function cada(fn) { postas.forEach(function (o) { if (o.ch === " ") return; g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.textAlign = "center"; fn(o); g.restore(); }); }
      cada(function (o) { g.strokeStyle = g.fillStyle = "rgba(40,10,30,.34)"; g.lineWidth = borda; g.strokeText(o.ch, 0, tam * 0.055); });
      cada(function (o) { g.strokeStyle = "#fff6e2"; g.lineWidth = borda; g.strokeText(o.ch, 0, 0); });
      // pesponto no meio da borda creme: risca tracejado largo e apaga o que passa por dentro
      var m = document.createElement("canvas"); m.width = c.width; m.height = c.height; var h = m.getContext("2d"); h.scale(q, q); h.font = g.font; h.lineJoin = "round"; h.textAlign = "center";
      postas.forEach(function (o) {
        if (o.ch === " ") return;
        h.save(); h.translate(o.x, o.y); h.rotate(o.a);
        h.setLineDash([tam * 0.05, tam * 0.038]); h.strokeStyle = pal.destaque; h.lineWidth = borda * 0.62; h.strokeText(o.ch, 0, 0);
        h.setLineDash([]); h.globalCompositeOperation = "destination-out"; h.lineWidth = borda * 0.36; h.strokeText(o.ch, 0, 0); h.fillText(o.ch, 0, 0); h.restore();
      });
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(m, 0, 0); g.restore();
      cada(function (o) {
        var z = tam / 620; g.fillStyle = n ? estampa : pal.destaque; estampa.setTransform(new DOMMatrix([z, 0, 0, z, -o.x * 1.7, -tam * 0.9 + o.i * 23])); g.fillText(o.ch, 0, 0);
        g.strokeStyle = pal.chita.traco; g.lineWidth = Math.max(1, tam * 0.014); g.strokeText(o.ch, 0, 0);
      });
    });
  }
  function fonte(tam) { return "400 " + tam + 'px "Bagel Fat One", "Baloo 2", "Arial Rounded MT Bold", sans-serif'; }
  var chitas = {};
  function chitaDe(f) { var k = f.id === "retalho" ? f.nome : f.id; return chitas[k] || (chitas[k] = window.Estampas.chita(f.cores.chita)); }

  /* ---------- tela inicial ---------- */

  function vestir(f) {                     // as cores da interface seguem o planeta
    var s = document.documentElement.style, c = f.cores;
    s.setProperty("--ceu", c.ceu[0]); s.setProperty("--destaque", c.destaque); s.setProperty("--botao", c.botao); s.setProperty("--flor", c.flores[0]);
    document.querySelector("meta[name=theme-color]").content = c.ceu[0];
  }

  function petalas(id) { return guardado.petalas[id] || [false, false, false]; }

  function mostrarFicha() {
    var f = planetas[atual], q = petalas(f.id);
    $("p-nome").textContent = f.nome; $("p-lema").textContent = f.lema;
    $("p-petalas").innerHTML = f.id === "retalho" ? "" : q.map(function (t) { return icone("flor", t ? "" : "falta"); }).join("");
    $("p-petalas").setAttribute("role", "img"); $("p-petalas").setAttribute("aria-label", q.filter(Boolean).length + " de 3 flores ganhas");
    $("sortear").hidden = f.id !== "retalho";
    document.querySelectorAll(".amostra").forEach(function (b, i) {
      b.setAttribute("aria-pressed", String(i === atual));
      b.querySelectorAll("u").forEach(function (u, k) { u.className = petalas(planetas[i].id)[k] ? "tem" : ""; });
    });
  }

  function montarMostruario() {
    var zig = [], n = 9, i;                // tesoura de picotar
    for (i = 0; i < n; i++) { zig.push([(i + 0.5) / n * 100, 0], [(i + 1) / n * 100, 5]); }
    for (i = 0; i < n; i++) { zig.push([100, (i + 0.5) / n * 100], [95, (i + 1) / n * 100]); }
    for (i = 0; i < n; i++) { zig.push([100 - (i + 0.5) / n * 100, 100], [100 - (i + 1) / n * 100, 95]); }
    for (i = 0; i < n; i++) { zig.push([0, 100 - (i + 0.5) / n * 100], [5, 100 - (i + 1) / n * 100]); }
    $("mostruario").style.setProperty("--zig", "polygon(" + zig.map(function (z) { return z[0].toFixed(1) + "% " + z[1].toFixed(1) + "%"; }).join(",") + ")");
    $("mostruario").innerHTML = planetas.map(function (f, i) {
      return '<button type="button" class="amostra" data-i="' + i + '" aria-label="' + (f.id === "retalho" ? "Retalho, planeta sorteado" : f.nome) + '"><i></i>' + (f.id === "retalho" ? "" : "<b><u></u><u></u><u></u></b>") + "</button>";
    }).join("");
    document.querySelectorAll(".amostra").forEach(function (b, i) { pintarAmostra(b, planetas[i]); });
  }
  function pintarAmostra(b, f) {
    var c = document.createElement("canvas"), g = c.getContext("2d"), T = 128; c.width = c.height = T;
    if (f.id === "retalho") {              // quatro pedaços de chita costurados
      [0, 3, 8, 5].forEach(function (k, i) { g.drawImage(chitaDe(P.LISTA[k]), 180 * i, 90 * i, 420, 420, (i % 2) * 64, (i >> 1) * 64, 64, 64); });
      g.setLineDash([7, 5]); g.strokeStyle = "#fff6e2"; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, T); g.moveTo(0, 64); g.lineTo(T, 64); g.stroke();
    } else g.drawImage(window.Estampas.tecido(f.cores.tecido, f.cores.pano, f.cores.pano2, 256), 0, 0, 256, 256, 0, 0, T, T);
    b.style.setProperty("--img", "url(" + c.toDataURL("image/jpeg", 0.82) + ")");
  }

  function escolher(i, rolar) {
    atual = (i + planetas.length) % planetas.length;
    var f = planetas[atual];
    guardado.planeta = f.id; guardar();
    vestir(f); mostrarFicha(); desenharLetreiro(); abrirVitrine();
    var b = document.querySelectorAll(".amostra")[atual], m = $("mostruario");
    if (rolar !== false && b) m.scrollTo({ left: b.offsetLeft - m.clientWidth / 2 + b.offsetWidth / 2, behavior: calma || rolar === "ja" ? "auto" : "smooth" });
  }

  // Vitrine: na abertura, Dália corre numa reta e a chita se desenrola atrás dela como um tapete.
  function abrirVitrine() {
    var f = planetas[atual];
    p = R.nova(Object.assign({}, f, { tracas: [] })); p.modo = "vitrine";
    var m = p.m, melhor = 0, nota = -1, c, i, k;
    function lados(k) {                    // a casa e duas de cada lado
      var l = [k >> 2];
      [1, 3].forEach(function (v) { var a = Malha.reto(m, k >> 2, ((k & 3) + v) & 3), b = Malha.reto(m, a >> 2, a & 3); l.push(a >> 2, b >> 2); });
      return l;
    }
    for (c = 0; c < m.N * m.N; c++) for (var d = 0; d < 4; d++) {
      var n = 0; k = c * 4 + d;
      for (i = 0; i < 4 * m.N; i++) { lados(k).forEach(function (x, j) { n += p.chao[x] === R.BOTAO ? (j ? 1 : 2) : 0; }); k = Malha.reto(m, k >> 2, k & 3); }
      if (n > nota) { nota = n; melhor = c * 4 + d; }
    }
    p.c = melhor >> 2; p.d = melhor & 3;
    k = melhor;
    for (i = 0; i < 4 * m.N; i++) { lados(k).forEach(function (x) { if (p.chao[x] === R.ALFINETE || p.chao[x] === R.CARRETEL) p.chao[x] = R.VAZIO; }); k = Malha.reto(m, k >> 2, k & 3); }
    vitrine = { orig: p.chao.slice(), rastro: [], lados: lados };
    cena.comecar(p, f.cores); cena.camera("titulo", 0.01);
    for (i = 0; i < 9; i++) andarVitrine();                      // já abre com tapete atrás
    cena.adiantar(3);
  }
  function andarVitrine() {
    var k = Malha.reto(p.m, p.c, p.d), v = vitrine;
    p.c = k >> 2; p.d = k & 3; v.rastro.push(k);
    if (p.chao[p.c] === R.BOTAO) { p.chao[p.c] = R.FLOR; cena.acontecer({ tipo: "abriu", c: p.c }); }
    if (v.rastro.length > 1) {
      var l = v.lados(v.rastro[v.rastro.length - 2]).filter(function (x) { return p.chao[x] !== R.CHITA; });
      l.forEach(function (x, i) { if (v.orig[x] === R.BOTAO && i) p.borb[x] = 1; p.chao[x] = R.CHITA; });
      cena.tapete(l);
    }
    if (v.rastro.length > 4 * p.m.N - 9) {                        // do outro lado do planeta, volta tudo ao pano
      v.lados(v.rastro.shift()).forEach(function (x) { p.chao[x] = v.orig[x]; p.borb[x] = 0; cena.desfazer(x); });
    }
  }

  function irParaInicio() {
    fecharPainel(); estado = "inicio"; document.body.dataset.tela = "inicio";
    $("hud").hidden = $("controles").hidden = $("dica").hidden = true; $("aviso").textContent = "";
    escolher(atual, "ja"); Som.andamento(0); Som.musica("titulo");
    $("jogar").focus({ preventScroll: true });
  }

  /* ---------- corrida ---------- */

  var DICAS = {
    riscado: "Cubra a fila inteira, dando a volta no planeta: ela vira chita e devolve uma vida.",
    juta: "Alfinete espeta. Desvie, ou pule por cima.",
    brim: "O carretel é uma mola: passe nele e voe por cima de quatro casas.",
    flanela: "O pulo passa por cima de duas casas seguidas.",
    feltro: "No coração, deixe o decote por último.",
    la: "Traça desfaz flor. Pule em cima dela e ela vira borboleta."
  };
  var licao = 0, tDica = 0;

  function dica(texto, seg) {
    var d = $("dica"); d.hidden = !texto; if (texto) d.textContent = texto; tDica = texto ? seg || 5 : 0;
  }

  function jogar(rapido) {
    Som.ligar(); Som.efeito("toque");
    fecharPainel(); if (document.activeElement) document.activeElement.blur();
    var f = planetas[atual];
    vitrine = null; vestir(f); p = R.nova(f, (Math.random() * 1e6) | 0);
    cena.comecar(p, f.cores);
    cena.camera("globo", 0.01); chegou = false; retomando = false; espera = rapido ? 1.0 : 2.5;
    estado = "preparo"; document.body.dataset.tela = "jogo";
    $("hud").hidden = false; $("controles").hidden = !toque; $("aviso").textContent = "";
    licao = 0; dica(null); placar(true); aviso(rapido ? "De novo!" : f.nome, rapido ? "" : f.lema);
    Som.andamento(0); Som.musica("jogo");
  }

  function placar(tudo) {
    function por(id, v) { var e = $(id); if (e.textContent !== String(v)) { e.textContent = v; if (!tudo) { e.classList.remove("bate"); void e.offsetWidth; e.classList.add("bate"); } } }
    var volta = p.modo === "volta";         // na volta da vitória o número vira o tempo que resta
    $("h-icone").setAttribute("href", volta ? "#i-tempo" : "#i-botao"); $("h-que").textContent = volta ? "segundos" : "botões faltando";
    por("h-botoes", volta ? Math.max(0, Math.ceil(p.tVolta)) : p.restam);
    por("h-borb", p.borbPegas); $("h-meta").textContent = "/" + p.borbMeta;
    $("h-borb").parentElement.classList.toggle("cheia", p.borbPegas >= p.borbMeta);
    var v = $("h-vidas");
    if (tudo || Number(v.dataset.n) !== p.vidas) {
      v.dataset.n = p.vidas; v.setAttribute("aria-label", p.vidas + (p.vidas === 1 ? " vida" : " vidas"));
      if (v.children.length !== R.VIDAS) v.innerHTML = new Array(R.VIDAS + 1).join(icone("vida"));
      for (var i = 0; i < R.VIDAS; i++) v.children[i].setAttribute("class", i < p.vidas ? "" : "foi");
    }
  }

  function aviso(texto, menor) {
    var a = $("aviso"), d = document.createElement("div");
    d.textContent = texto;
    if (menor) { var s = document.createElement("small"); s.textContent = menor; d.appendChild(s); }
    a.replaceChildren(d);
  }

  var FERIU = { flor: "Pisou na flor!", alfinete: "Ai, alfinete!", traca: "Traça!" };

  function reagir(e) {
    cena.acontecer(e); Som.efeito(e.tipo, e);
    var n;
    if (e.tipo === "fechou") {
      n = e.dentro.length;
      aviso(e.combo > 1 ? "Volta fechada ×" + e.combo : "Volta fechada!", n ? "+" + n + (n === 1 ? " borboleta" : " borboletas") : "");
      vibrar(25);
    } else if (e.tipo === "volta") { aviso("Volta ao mundo!", e.vida ? "Uma vida de volta" : "+500"); vibrar(40); }
    else if (e.tipo === "feriu") { if (p.vidas > 0) aviso(FERIU[e.causa]); vibrar([60, 40, 60]); }
    else if (e.tipo === "acelerou") { Som.andamento(e.marcha); if (!$("aviso").firstChild || $("aviso").firstChild.getAnimations().every(function (a) { return a.playState === "finished"; })) aviso("Mais depressa!"); }
    else if (e.tipo === "revoada") aviso("Revoada completa!", "Borboletas de sobra");
    else if (e.tipo === "pegouTraca") aviso("Traça virou borboleta!");
    else if (e.tipo === "venceu") {
      aviso("Tudo em flor!", e.borboletas ? "Volta da vitória: pegue as borboletas" : ""); Som.andamento(3, true); vibrar([30, 40, 30, 40, 80]); dica(null);
    } else if (e.tipo === "fim") { cena.camera("fim", 1.1); painelEm = 1.0; estado = "fim"; }
    else if (e.tipo === "perdeu") { cena.camera("perdeu", 1.0); painelEm = 1.2; estado = "perdeu"; Som.musica(null); }
    ensinar(e);
  }

  function vibrar(x) { if (toque && navigator.vibrate && guardado.efeitos) try { navigator.vibrate(x); } catch (e) { /* nem todo aparelho deixa */ } }

  // No primeiro planeta, cada passo é explicado na hora em que acontece.
  function ensinar(e) {
    var id = planetas[atual].id;
    if (id !== "algodao") { if (e.tipo === "ja" && DICAS[id] && !guardado.viu[id]) { dica(DICAS[id], 6.5); guardado.viu[id] = true; guardar(); } return; }
    if (e.tipo === "ja") { licao = 1; dica(toque ? "Dália corre sozinha. Toque nas setas para virar na próxima esquina." : "Dália corre sozinha. Use ← e → para virar na próxima esquina.", 9); }
    else if (licao === 1 && e.tipo === "abriu") { licao = 2; dica("Botão pisado vira flor, e flor não se pisa. Contorne o canteiro!", 9); }
    else if (licao < 3 && e.tipo === "fechou") { licao = 3; dica("Fechou a volta, o meio vira chita. Chita é chão firme: pode correr em cima.", 7); }
    else if (licao === 3 && e.tipo === "borboleta") { licao = 4; dica(toque ? "O botão do meio pula. O pulo passa por cima de flor." : "Espaço ou ↑ pula. O pulo passa por cima de flor.", 7); }
    else if (licao < 9 && (e.tipo === "abriu" || e.tipo === "fechou") && p.restam <= 12 && p.restam > 0 && licao > 2) { licao = 9; dica("A seta de feltro aponta o botão mais perto.", 5); }
  }

  /* ---------- painéis ---------- */

  function mostrarPainel(html, classe, larga) {
    var o = $("painel"), c = o.firstElementChild;
    if (estado === "fim" || estado === "perdeu") $("aviso").textContent = "";
    o.className = classe || ""; c.className = "etiqueta cartao" + (larga ? " larga" : ""); c.innerHTML = html; o.hidden = false; c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
    painelLivre = performance.now() + (estado === "fim" || estado === "perdeu" ? 450 : 0);   // quem vinha martelando o pulo não fecha sem querer
    var b = c.querySelector(".principal"); if (b) b.focus({ preventScroll: true });
  }
  function fecharPainel() { $("painel").hidden = true; painelEm = 0; }
  function lugarDoPainel() { return deitada() ? "lado" : "baixo"; }

  function relogio(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  function painelFim() {
    var f = planetas[atual], q = p.petalas, antes = petalas(f.id), rec = guardado.recorde[f.id] || 0, novo = f.id !== "retalho" && p.pontos > rec;
    if (f.id !== "retalho") { guardado.petalas[f.id] = antes.map(function (a, i) { return a || q[i]; }); if (novo) guardado.recorde[f.id] = p.pontos; guardar(); }
    var metas = ["Planeta todo em flor", q[1] ? "Nenhum tropeço" : p.ferimentos === 1 ? "Terminar sem tropeçar (foi 1)" : "Terminar sem tropeçar (foram " + p.ferimentos + ")", (q[2] ? "Revoada: " : "Faltou borboleta: ") + p.borbPegas + " de " + p.borbMeta];
    var ultimo = atual >= P.LISTA.length - 1;
    mostrarPainel('<h2 id="painel-titulo"></h2><ul class="metas">' + metas.map(function (t, i) { return '<li class="' + (q[i] ? "tem" : "falta") + '">' + icone("flor") + "<span>" + t + "</span></li>"; }).join("") + "</ul>" +
      '<dl class="numeros"><div><dt>Pontos</dt><dd>' + p.pontos.toLocaleString("pt-BR") + "</dd></div>" + (f.id === "retalho" ? "" : "<div><dt>" + (novo ? "Novo recorde" : "Recorde") + '</dt><dd class="' + (novo ? "novo" : "") + '">' + Math.max(rec, p.pontos).toLocaleString("pt-BR") + "</dd></div>") + "<div><dt>Tempo</dt><dd>" + relogio(p.tempo) + "</dd></div></dl>" +
      '<div class="botoes"><button type="button" class="principal" data-faz="' + (f.id === "retalho" ? "outro" : "proximo") + '">' + (f.id === "retalho" ? "Sortear outro" : ultimo ? "Planeta sorteado" : "Próximo planeta") + '</button><div class="par"><button type="button" class="leve" data-faz="denovo">De novo</button><button type="button" class="leve" data-faz="inicio">Planetas</button></div></div>', lugarDoPainel());
    $("painel-titulo").textContent = f.nome + " floresceu!";
  }
  function painelPerdeu() {
    mostrarPainel('<h2 id="painel-titulo">A linha arrebentou</h2><p>' + (p.restam === 1 ? "Faltava só 1 botão." : "Faltavam " + p.restam + " botões.") + " " + (p.restam > p.total * 0.5 ? "Fechar voltas rende mais que passar em cada botão." : "Foi por pouco. Mais uma?") +
      '</p><div class="botoes"><button type="button" class="principal" data-faz="denovo">Tentar de novo</button><button type="button" class="leve" data-faz="inicio">Escolher planeta</button></div>', lugarDoPainel());
  }
  function painelPausa() {
    mostrarPainel('<h2 id="painel-titulo">Pausa</h2><p>Dália parou para tomar um cafezinho.</p><div class="botoes"><button type="button" class="principal" data-faz="continuar">Continuar</button>' +
      '<div class="par"><button type="button" class="leve" data-faz="denovo">Recomeçar</button><button type="button" class="leve" data-faz="inicio">Planetas</button></div><div class="par"><button type="button" class="leve" data-faz="musica"></button><button type="button" class="leve" data-faz="efeitos"></button></div></div>');
    rotulosDeSom();
  }
  function rotulosDeSom() {
    ["musica", "efeitos"].forEach(function (k) { var b = document.querySelector('[data-faz="' + k + '"]'); if (b) { b.textContent = (k === "musica" ? "Música: " : "Efeitos: ") + (guardado[k] ? "sim" : "não"); b.setAttribute("aria-pressed", String(guardado[k])); } });
    $("som").setAttribute("aria-pressed", String(guardado.musica || guardado.efeitos)); $("som").setAttribute("aria-label", guardado.musica || guardado.efeitos ? "Desligar o som" : "Ligar o som");
  }

  function painelAjuda() {
    var B = "var(--botao)", F = "var(--flor)";
    function quadro(casas, extra) {        // desenho de 5 × 5 casas
      var s = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#f3e3c3"/><path d="M10 0v100M30 0v100M50 0v100M70 0v100M90 0v100M0 10h100M0 30h100M0 50h100M0 70h100M0 90h100" stroke="#c98d5a" stroke-width="1.300" stroke-dasharray="4 3"/>';
      casas.forEach(function (q) {
        var x = 10 + q[0] * 20, y = 10 + q[1] * 20;
        s += q[2] === "o" ? '<circle cx="' + x + '" cy="' + y + '" r="7.500" fill="' + B + '"/><path d="M' + (x - 2.5) + " " + (y - 2.5) + "l5 5m0-5l-5 5" + '" stroke="#6b3d00" stroke-width="1.600" stroke-linecap="round"/>'
          : q[2] === "f" ? '<g transform="translate(' + (x - 9) + " " + (y - 9) + ') scale(.5625)"><use href="#i-flor" width="32" height="32"/></g>'
          : '<rect x="' + (x - 10) + '" y="' + (y - 10) + '" width="20" height="20" fill="var(--destaque)"/><circle cx="' + x + '" cy="' + y + '" r="5.500" fill="#ffd0dc"/><circle cx="' + x + '" cy="' + y + '" r="2.200" fill="#ffd23f"/>';
      });
      return s + (extra || "") + "</svg>";
    }
    var volta = [[1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3]], seta = '<path d="M10 96V30h0" fill="none"/><path d="M30 92V30h40v26" fill="none" stroke="#35111d" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M62 50l8 9 8-9" fill="none" stroke="#35111d" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>';
    var tudo = volta.concat([[2, 2]]);
    mostrarPainel('<h2 id="painel-titulo">Como jogar</h2><p>Dália nunca para. Você só decide onde ela vira e quando pula.</p><div class="passos">' +
      "<figure>" + quadro(tudo.map(function (q) { return q.concat(["o"]); }), seta) + "<figcaption>Corra pela beirada do canteiro.</figcaption></figure>" +
      "<figure>" + quadro(volta.slice(0, 7).map(function (q) { return q.concat(["f"]); }).concat([[2, 3, "o"], [2, 2, "o"]])) + "<figcaption>Botão pisado vira flor. Flor não se pisa.</figcaption></figure>" +
      "<figure>" + quadro(tudo.map(function (q) { return q.concat(["c"]); }), '<g style="--flor:#ffd23f" transform="translate(30 27) scale(1.25)"><use href="#i-borboleta" width="32" height="32"/></g>') + "<figcaption>Fechou a volta, vira chita: chão firme e borboletas.</figcaption></figure></div>" +
      '<ul class="coisas"><li><b>Volta ao mundo</b>Uma fila inteira em volta do planeta vira chita e devolve uma vida.</li><li><b>Alfinete</b>Espeta. Desvie ou pule.</li><li><b>Carretel</b>É uma mola: voa por cima de quatro casas.</li><li><b>Traça</b>Desfaz flores. Pule nela e ela vira borboleta.</li></ul>' +
      '<p class="teclas">' + (toque ? "Os três botões da tela viram e pulam. Também dá para deslizar o dedo: para os lados vira, para cima pula." : "<kbd>←</kbd> <kbd>→</kbd> viram na próxima esquina. <kbd>espaço</kbd> ou <kbd>↑</kbd> pula. <kbd>P</kbd> pausa, <kbd>R</kbd> recomeça, <kbd>M</kbd> cala o som.") + "</p>" +
      '<div class="botoes"><button type="button" class="principal" data-faz="fechar">Entendi</button></div>', "", true);
  }

  function pausar() { if (estado !== "jogo" && estado !== "preparo") return; estado = "pausa-" + estado; Som.dormir(true); painelPausa(); }
  function continuar() {                   // volta com um fôlego antes de ela sair correndo
    if (estado.indexOf("pausa-") !== 0) return;
    if (estado === "pausa-jogo") { espera = 0.7; retomando = true; }
    estado = "preparo"; fecharPainel(); if (document.activeElement) document.activeElement.blur(); Som.dormir(false);
  }

  var FAZ = {
    denovo: function () { Som.dormir(false); jogar(true); },
    inicio: function () { Som.dormir(false); irParaInicio(); },
    continuar: continuar,
    proximo: function () { atual = Math.min(atual + 1, planetas.length - 1); guardado.planeta = planetas[atual].id; guardar(); jogar(); },
    outro: function () { sortearOutro(); jogar(); },
    fechar: function () { fecharPainel(); $("jogar").focus({ preventScroll: true }); },
    musica: function () { alternar("musica"); }, efeitos: function () { alternar("efeitos"); }
  };
  function alternar(k, v) { guardado[k] = v === undefined ? !guardado[k] : v; guardar(); Som.ajustar(k, guardado[k]); rotulosDeSom(); }
  function sortearOutro() { retalho = P.sortear(1 + Math.floor(Math.random() * 9972)); planetas[planetas.length - 1] = retalho; atual = planetas.length - 1; }

  $("painel").addEventListener("click", function (e) { var b = e.target.closest("[data-faz]"); if (b && performance.now() > painelLivre) { Som.efeito("toque"); FAZ[b.dataset.faz](); } });
  $("jogar").addEventListener("click", function () { jogar(false); });
  $("ajuda").addEventListener("click", function () { Som.ligar(); Som.efeito("toque"); painelAjuda(); });
  $("sortear").addEventListener("click", function () { Som.ligar(); Som.efeito("toque"); sortearOutro(); escolher(atual); });
  $("som").addEventListener("click", function () { var v = !(guardado.musica || guardado.efeitos); Som.ligar(); alternar("musica", v); alternar("efeitos", v); if (v) Som.musica("titulo"); });
  $("pausar").addEventListener("click", pausar);
  $("mostruario").addEventListener("click", function (e) { var b = e.target.closest(".amostra"); if (!b) return; Som.ligar(); Som.efeito("toque"); Som.musica("titulo"); if (Number(b.dataset.i) !== atual) escolher(Number(b.dataset.i)); });

  /* ---------- comandos ---------- */

  function comando(c) {
    if (estado === "preparo") { if (c === "pulo") espera = Math.min(espera, 1.2); else p.giro = c === "esq" ? 1 : -1; return; }   // pular adianta a abertura
    if (estado !== "jogo") return;
    if (c === "esq") R.virar(p, 1); else if (c === "dir") R.virar(p, -1); else R.pular(p);
  }

  var TECLAS = { ArrowLeft: "esq", KeyA: "esq", ArrowRight: "dir", KeyD: "dir", ArrowUp: "pulo", KeyW: "pulo", Space: "pulo" };
  addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var aberto = !$("painel").hidden, c = TECLAS[e.code];
    if (e.code === "KeyM" && !e.repeat) { Som.ligar(); var v = !(guardado.musica || guardado.efeitos); alternar("musica", v); alternar("efeitos", v); return; }
    if (e.code === "Escape" || e.code === "KeyP") {
      if (e.repeat) return;
      if (estado.indexOf("pausa-") === 0) continuar(); else if (aberto && estado === "inicio") FAZ.fechar(); else pausar();
      e.preventDefault(); return;
    }
    if (aberto) {
      if (e.code === "Tab") {              // o foco não sai do painel
        var l = Array.from($("painel").querySelectorAll("button")), i = l.indexOf(document.activeElement); e.preventDefault();
        if (l.length) l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
      }
      return;
    }
    if (estado === "inicio") {
      if (c === "esq" || c === "dir") { e.preventDefault(); if (!e.repeat) { Som.efeito("toque"); escolher(atual + (c === "dir" ? 1 : -1)); } }
      else if ((e.code === "Enter" || e.code === "Space") && (document.activeElement === document.body || document.activeElement === null)) { e.preventDefault(); jogar(false); }
      return;
    }
    if (e.code === "KeyR" && !e.repeat && (estado === "jogo" || estado === "preparo")) { jogar(true); return; }
    if (c) { e.preventDefault(); if (!e.repeat) comando(c); }
  });

  function usarToque() { if (toque) return; toque = true; document.body.dataset.toque = ""; if (estado === "jogo" || estado === "preparo") $("controles").hidden = false; }
  if (window.matchMedia && matchMedia("(pointer: coarse)").matches) usarToque();
  addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") usarToque(); }, true);

  $("controles").querySelectorAll("button").forEach(function (b) {
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); b.classList.add("ativo"); comando(b.dataset.cmd); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { b.addEventListener(t, function () { b.classList.remove("ativo"); }); });
    b.addEventListener("click", function (e) { if (e.detail === 0) comando(b.dataset.cmd); });   // teclado e leitores de tela
  });
  // na tela: deslizar vira ou pula; um toque rápido pula
  var dedo = null;
  tela.addEventListener("pointerdown", function (e) { dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), usado: false }; });
  tela.addEventListener("pointermove", function (e) {
    if (!dedo || dedo.id !== e.pointerId || dedo.usado) return;
    var dx = e.clientX - dedo.x, dy = e.clientY - dedo.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    dedo.usado = true; if (Math.abs(dx) > Math.abs(dy)) comando(dx < 0 ? "esq" : "dir"); else if (dy < 0) comando("pulo");
  });
  addEventListener("pointerup", function (e) { if (dedo && dedo.id === e.pointerId) { if (!dedo.usado && performance.now() - dedo.t < 350) comando("pulo"); dedo = null; } });
  addEventListener("contextmenu", function (e) { if (e.target === tela || e.target.closest("#controles")) e.preventDefault(); });

  document.addEventListener("visibilitychange", function () { if (document.hidden) { pausar(); Som.dormir(true); } else if (estado.indexOf("pausa-") !== 0) Som.dormir(false); });
  addEventListener("blur", function () { if (estado === "jogo") pausar(); });
  addEventListener("resize", function () { ajustarTamanho(); if (!$("painel").hidden && (estado === "fim" || estado === "perdeu")) $("painel").className = lugarDoPainel(); sujo = true; });

  /* ---------- relógio ---------- */

  var antes = 0, sobra = 0, sujo = true, PASSO = 1 / 120;

  function quadro(ms) {
    requestAnimationFrame(quadro);
    var bruto = ms - antes, dt = Math.min(0.05, bruto / 1000); antes = ms;
    if (document.hidden) return;
    if (estado.indexOf("pausa-") === 0) { if (sujo) { sujo = false; cena.quadro(0, innerWidth, innerHeight, nitidez, 0); } return; }
    medir(bruto);
    var vel;
    if (estado === "inicio") {
      p.s += dt * 2.7; vel = 2.7;
      while (p.s >= 1) { p.s -= 1; andarVitrine(); }
    } else if (estado === "preparo") {
      espera -= dt; vel = espera < 1 ? 3 : 0.0001;       // aquece no lugar
      if (!chegou && espera <= 1.4) { chegou = true; cena.camera("jogo", Math.max(0.1, espera - 0.12)); }
      if (espera <= 0) { estado = "jogo"; if (!retomando) { aviso("Já!"); Som.efeito("ja"); ensinar({ tipo: "ja" }); } }
    } else if (estado === "jogo") {
      sobra += dt;
      while (sobra >= PASSO && estado === "jogo") {
        sobra -= PASSO; R.avancar(p, PASSO);
        if (p.eventos.length) { var l = p.eventos; p.eventos = []; l.forEach(reagir); }
      }
      placar();
      if (toque) { var g = p.giro; $("controles").children[0].classList.toggle("espera", g > 0); $("controles").children[2].classList.toggle("espera", g < 0); }
    } else vel = 0;
    if (tDica > 0 && estado === "jogo") { tDica -= dt; if (tDica <= 0) $("dica").hidden = true; }
    if (painelEm > 0) { painelEm -= dt; if (painelEm <= 0) { $("hud").hidden = $("controles").hidden = $("dica").hidden = true; if (estado === "fim") painelFim(); else if (estado === "perdeu") painelPerdeu(); } }
    cena.quadro(dt, innerWidth, innerHeight, nitidez, vel);
  }

  /* ---------- abertura ---------- */

  D.aoVoltar = function () { cena.pronta(); sujo = true; };
  Som.ajustar("musica", guardado.musica); Som.ajustar("efeitos", guardado.efeitos);
  document.body.dataset.tela = "inicio";
  montarMostruario(); rotulosDeSom(); ajustarTamanho(); escolher(atual, "ja");
  if (document.fonts && document.fonts.load) document.fonts.load('400 80px "Bagel Fat One"', "Planeta de Chita").then(desenharLetreiro).catch(function () {});
  requestAnimationFrame(function (ms) { antes = ms; quadro(ms); });
})();
