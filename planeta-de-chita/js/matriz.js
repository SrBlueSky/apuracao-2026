/* matriz.js — matrizes 3×4 em linhas ([x y z desloc] × 3), do jeito que vão para a placa de vídeo.
 * UMD: window.Mat no navegador; require() no Node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Mat = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function ident() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; }
  function mover(x, y, z) { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; }
  function escala(x, y, z) { return [x, 0, 0, 0, 0, y === undefined ? x : y, 0, 0, 0, 0, z === undefined ? x : z, 0]; }
  function girarX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
  function girarY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
  function girarZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }
  function vezes(a, b) {
    var o = new Array(12);
    for (var i = 0; i < 3; i++) {
      var p = a[i * 4], q = a[i * 4 + 1], r = a[i * 4 + 2];
      for (var j = 0; j < 4; j++) o[i * 4 + j] = p * b[j] + q * b[4 + j] + r * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    }
    return o;
  }
  function juntar() {              // juntar(A, B, C) = A · B · C
    var o = arguments[0];
    for (var i = 1; i < arguments.length; i++) o = vezes(o, arguments[i]);
    return o;
  }
  function ponto(m, p) {
    return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
            m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
            m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  }
  // colunas x, y, z e posição
  function base(x, y, z, p) { return [x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2]]; }
  return { ident: ident, mover: mover, escala: escala, girarX: girarX, girarY: girarY, girarZ: girarZ,
           vezes: vezes, juntar: juntar, ponto: ponto, base: base };
});
