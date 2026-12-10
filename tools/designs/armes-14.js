/* Propositions de modèles d'armes 14×14 (même légende que forge-geometry.js). 3 par arme : a, b = droites, c = en diagonale. */
(function (root) {
  const N = 14;
  function canvas() {
    const g = []; for (let y = 0; y < N; y++) g.push(new Array(N).fill('.'));
    const set = function (x, y, ch) { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = ch; };
    return { g: g, set: set,
      line: function (x0, y0, x1, y1, ch, thick) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / (n || 1)), y = Math.round(y0 + (y1 - y0) * i / (n || 1)); set(x, y, ch); if (thick) for (const t of thick) set(x + t[0], y + t[1], ch); } },
      rect: function (x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, ch); },
      disc: function (cx, cy, r, ch) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - cx, y - cy) <= r) set(x, y, ch); } };
  }
  function ascii(rows) { return function (c) { rows.forEach(function (r, y) { for (let x = 0; x < N; x++) if (r[x] && r[x] !== '.') c.set(x, y, r[x]); }); }; }

  const D = {
    sword_a: ascii([
      '......tt......',
      '......2w......',
      '......22......',
      '......2w......',
      '......22......',
      '......2w......',
      '......22......',
      '......ll......',
      '..kkkkkkkkkk..',
      '..k...00...k..',
      '......00......',
      '......00......',
      '.....oooo.....',
      '......oo......']),
    sword_b: ascii([
      '......tt......',
      '.....t22t.....',
      '.....2dw2.....',
      '.....2d22.....',
      '.....2d22.....',
      '.....2d22.....',
      '.....2d22.....',
      '.....2d22.....',
      '.....llll.....',
      '...kkkkkkkk...',
      '......00......',
      '......00......',
      '.....oooo.....',
      '......oo......']),
    sword_c: function (c) { // sabre courbe, en diagonale
      c.line(7, 7, 10, 4, 'l', [[1, 0]]); c.line(11, 3, 12, 1, '2', [[1, 0]]); c.set(11, 2, '2'); c.set(10, 3, '2'); c.set(11, 4, '2');
      c.set(13, 0, 't'); c.set(12, 0, 't'); c.set(13, 1, 't'); c.set(11, 1, 't');
      c.set(10, 5, 'w'); c.set(12, 2, 'w');
      c.line(3, 6, 6, 9, 'k', [[1, 0], [0, -1]]); c.set(3, 5, 'k');
      c.line(5, 8, 2, 11, '0', [[1, 0]]);
      c.rect(0, 12, 2, 2, 'o'); c.set(1, 11, 'o');
    },
    dagger_a: ascii([
      '..............',
      '......tt......',
      '......22......',
      '.....2222.....',
      '.....2w22.....',
      '.....2w22.....',
      '.....2222.....',
      '......22......',
      '......ll......',
      '....kkkkkk....',
      '......00......',
      '.....oooo.....',
      '......oo......',
      '..............']),
    dagger_b: ascii([
      '..............',
      '......tt......',
      '......2w......',
      '......22......',
      '......2w......',
      '......22......',
      '......ll......',
      '.....kkkk.....',
      '......00......',
      '......00......',
      '.....oooo.....',
      '.....o..o.....',
      '.....oooo.....',
      '..............']),
    dagger_c: function (c) { // lame courte et large, en diagonale
      c.line(8, 6, 11, 3, '2', [[1, 0], [0, 1]]); c.set(12, 2, '2'); c.set(13, 1, 't'); c.set(12, 1, 't'); c.set(13, 2, 't');
      c.set(10, 4, 'w'); c.set(11, 3, 'w'); c.set(7, 7, 'l');
      c.line(3, 6, 7, 10, 'k', [[1, 0]]);
      c.line(5, 9, 2, 12, '0', [[1, 0]]); c.rect(0, 12, 2, 2, 'o'); c.set(1, 11, 'o');
    },
    spear_a: ascii([
      '......tt......',
      '......22......',
      '.....2w22.....',
      '.....2w22.....',
      '......22......',
      '......ll......',
      '.....kkkk.....',
      '......11......',
      '......11......',
      '......11......',
      '......00......',
      '......00......',
      '......oo......',
      '......oo......']),
    spear_b: ascii([
      '......tt......',
      '......22......',
      '......2w......',
      '.....2222.....',
      '....2.22.2....',
      '.....kkkk.....',
      '......11......',
      '......11......',
      '......11......',
      '......00......',
      '......00......',
      '......00......',
      '......oo......',
      '......oo......']),
    spear_c: function (c) { // lance en diagonale à tête effilée
      c.line(2, 11, 9, 4, '1', [[1, 0]]); c.line(2, 11, 4, 9, '0', [[1, 0]]); c.rect(0, 12, 2, 2, 'o'); c.set(1, 11, 'o');
      c.line(8, 5, 10, 7, 'k'); c.line(7, 4, 9, 6, 'k'); c.set(8, 4, 'k'); c.set(9, 5, 'k');
      c.line(10, 3, 12, 1, '2', [[1, 0], [0, 1]]); c.line(10, 5, 11, 4, '2'); c.set(9, 3, '2');
      c.set(13, 0, 't'); c.set(12, 0, 't'); c.set(13, 1, 't'); c.set(11, 2, 'w');
    },
    axe_a: function (c) { // hache à tête en demi-lune
      for (let y = 0; y < N; y++) c.set(5, y, y < 10 ? '1' : y < 13 ? '0' : 'o');
      for (let y = 0; y < N; y++) for (let x = 6; x < N; x++) if (Math.hypot(x - 6, y - 4) <= 4.6) c.set(x, y, 'h');
      c.set(5, 13, 'o'); c.set(6, 13, 'o'); c.set(6, 12, 'o'); c.set(9, 1, 'w'); c.set(10, 2, 'w'); c.set(5, 8, 'k'); c.set(6, 8, 'k');
    },
    mace_a: function (c) { // boule hérissée de pointes
      c.disc(6.5, 4.5, 3, 'h');
      for (const p of [[6, 1], [7, 1], [3, 4], [3, 5], [10, 4], [10, 5], [3, 2], [10, 2], [3, 7], [10, 7], [6, 8], [7, 8]]) c.set(p[0], p[1], 'h');
      c.set(5, 3, 'w'); c.set(5, 4, 'w');
      c.rect(6, 9, 2, 1, 'k'); c.rect(6, 10, 2, 2, '1'); c.rect(6, 12, 2, 1, '0'); c.rect(6, 13, 2, 1, 'o');
    },
    axe_b: ascii([
      '..............',
      '..hh..11..hh..',
      '.hhhh.11.hhhh.',
      '.hhhhh11hhhhh.',
      '.hhhhk11khhhh.',
      '.hhhh.11.hhhh.',
      '..hh..11..hh..',
      '......11......',
      '......11......',
      '......00......',
      '......00......',
      '......00......',
      '......oo......',
      '......oo......']),
    axe_c: function (c) { // hache à barbe, en diagonale
      c.line(2, 12, 10, 4, '1', [[1, 0]]); c.line(2, 12, 5, 9, '0', [[1, 0]]); c.rect(0, 12, 2, 2, 'o'); c.set(1, 11, 'o');
      c.line(9, 6, 11, 4, 'k', [[-1, 0]]);
      c.line(7, 2, 12, 2, 'h'); c.line(8, 3, 13, 3, 'h'); c.line(9, 4, 13, 4, 'h'); c.line(10, 5, 13, 5, 'h');
      c.line(11, 6, 13, 6, 'h'); c.line(12, 7, 13, 7, 'h'); c.line(8, 1, 11, 1, 'h'); c.set(9, 0, 'h'); c.set(10, 0, 'h');
      c.set(12, 3, 'w'); c.set(9, 2, 'w'); c.set(13, 8, 'h');
    },
    mace_b: ascii([
      '......hh......',
      '.....hhhh.....',
      '....hhwhhh....',
      '...hhhhhhhh...',
      '....hhhhhh....',
      '....hhhhhh....',
      '.....hhhh.....',
      '......kk......',
      '......11......',
      '......11......',
      '......11......',
      '......00......',
      '......00......',
      '.....oooo.....']),
    mace_c: function (c) { // massue à clous, en diagonale
      c.line(2, 12, 8, 6, '1', [[1, 0]]); c.line(2, 12, 5, 9, '0', [[1, 0]]); c.rect(0, 12, 2, 2, 'o'); c.set(1, 11, 'o');
      c.line(8, 6, 9, 5, 'k', [[0, 1]]);
      c.line(9, 4, 12, 1, 'h', [[1, 0], [0, 1], [1, 1]]); c.line(8, 3, 11, 0, 'h', [[1, 0]]); c.set(10, 5, 'h'); c.set(11, 4, 'h'); c.set(13, 2, 'h'); c.set(12, 3, 'h');
      c.set(10, 2, 'w'); c.set(12, 5, 'h'); c.set(8, 2, 'h'); c.set(13, 0, 'h');
    },
  };
  const MODEL_OF = { sword: ['sword_a', 'sword_b', 'sword_c'], dagger: ['dagger_a', 'dagger_b', 'dagger_c'], spear: ['spear_a', 'spear_b', 'spear_c'], axe: ['axe_a', 'axe_b', 'axe_c'], mace: ['mace_a', 'mace_b', 'mace_c'] };
  root.DESIGNS = { D: D, MODEL_OF: MODEL_OF, N: N, canvas: canvas };
  const LEG = { o: ['pommel', 0], 0: ['grip', 0], 1: ['shaft', 1], k: ['guard', 1], l: ['blade', 1], 2: ['blade', 2], h: ['head', 2], t: ['tip', 2], d: ['detail', -1], w: ['shine', -1] };
  root.DESIGNS.cells = function (name) { const c = canvas(); D[name](c); const out = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = LEG[c.g[y][x]]; if (e) out.push({ x: x, y: y, st: e[0], part: e[1] }); } return out; };
})(typeof window !== 'undefined' ? window : module.exports);
