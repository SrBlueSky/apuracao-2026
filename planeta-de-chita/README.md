# Planeta de Chita

Jogo de navegador. Dália, uma capivara de pano, corre sem parar em volta de planetas-almofada. Botão pisado vira flor, e flor não se pisa. Fechou uma volta de flores, o que ficou dentro vira chita: chão firme e borboletas.

Personagem, planetas, desenhos, regras e música foram feitos para este jogo. Não há imagens nem sons em arquivo: tudo é gerado em código. A pasta é independente do site da apuração.

**Jogar:** abra `index.html` no navegador (precisa de WebGL 2).

| | Teclado | Celular |
|---|---|---|
| Virar na próxima esquina | ← → ou A D | botões da tela, ou deslizar para o lado |
| Pular | espaço, ↑ ou W | botão do meio, toque na tela ou deslizar para cima |
| Pausar, recomeçar, som | P, R, M | botão de pausa |

**Testar:** `node --test planeta-de-chita/testes/*.test.js` confere as regras e prova, com um robô que joga, que os planetas têm saída.

| Arquivo | O que faz |
|---|---|
| `js/regras.js`, `js/malha.js` | regras e geometria, sem tela |
| `js/planetas.js` | os doze planetas, as cores e o sorteio |
| `js/cena.js`, `js/desenho.js` | poses, câmera e WebGL |
| `js/formas.js`, `js/estampas.js` | modelos 3D e tecidos |
| `js/som.js` | música e efeitos |
| `js/jogo.js` | telas, comandos, placar e recordes |

Para criar um planeta, acrescente um item em `LISTA`, no `js/planetas.js`, e rode os testes.
