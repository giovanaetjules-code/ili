/*
 * Table du Forgeron : GÉOMÉTRIE. Chaque modèle d'arme est un petit dessin 14×14, construit avec quelques primitives (ligne, disque, rectangle)
 * dans un tableau de caractères, puis lu case par case. Chaque modèle a une SILHOUETTE bien à lui, tous dressés à la verticale (épée large, dague à lame en feuille,
 * lance à tête en feuille, hache à deux tranchants, masse à boule hérissée de pointes).
 *
 * Légende : chaque caractère est une partie de l'arme et appartient à l'un des trois emplacements de la table (zone 0, 1 ou 2) :
 *   o pommeau (0)  0 poignée (0)  1 manche (1)  k garde / renfort (1)  l bas de lame (1)  2 lame (2)  h tête (2)  t pointe (2)
 *   b branche d'arc (1)  s corde d'arc (2)
 *   d détail sombre et w éclat : fixes, ils ne dépendent d'aucun matériau.
 * Ajouter un modèle = écrire une fonction ci-dessous et une entrée dans MODELS (content/forge-data.js).
 */
(function (I) {
  const N = 14;
  const LEGEND = { o: ['pommel', 0], 0: ['grip', 0], 1: ['shaft', 1], k: ['guard', 1], l: ['blade', 1], 2: ['blade', 2], h: ['head', 2], t: ['tip', 2], d: ['detail', -1], w: ['shine', -1], b: ['limb', 1], s: ['string', 2] };

  function canvas() {
    const g = []; for (let y = 0; y < N; y++) g.push(new Array(N).fill('.'));
    const set = function (x, y, ch) { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = ch; };
    return {
      g: g, set: set,
      /** ligne de (x0,y0) à (x1,y1) ; ox,oy : cases voisines ajoutées pour l'épaisseur */
      line: function (x0, y0, x1, y1, ch, thick) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) {
          const x = Math.round(x0 + (x1 - x0) * i / (n || 1)), y = Math.round(y0 + (y1 - y0) * i / (n || 1));
          set(x, y, ch);
          if (thick) for (const t of thick) set(x + t[0], y + t[1], ch);
        }
      },
      rect: function (x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, ch); },
      disc: function (cx, cy, r, ch) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - cx, y - cy) <= r) set(x, y, ch); },
    };
  }

  /** remplit un polygone (liste de [x,y]) */
  function poly(c, pts, ch) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) c.set(x, y, ch);
    }
  }

  /** dessin en texte : une chaîne de 14 caractères par ligne ('.' = vide) */
  function ascii(rows) { return function (c) { rows.forEach(function (r, y) { for (let x = 0; x < N; x++) if (r[x] && r[x] !== '.') c.set(x, y, r[x]); }); }; }

  const SHAPES = {
    // épée large à gouttière centrale, garde courte, pommeau rond
    sword: ascii([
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
    // lame en feuille, garde courte, pommeau rond
    dagger: ascii([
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
    // tête en feuille, collerette, long manche
    spear: ascii([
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
    // hache à deux tranchants
    axe: ascii([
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
    // arc : branches courbes à droite (b), poignée au centre (0), corde tendue à gauche (s)
    bow: ascii([
      '....b.........',
      '.s...bb.......',
      '.s....bb......',
      '.s.....b......',
      '.s.....bb.....',
      '.s......0.....',
      '.s......0.....',
      '.s......0.....',
      '.s......0.....',
      '.s.....bb.....',
      '.s.....b......',
      '.s....bb......',
      '.s...bb.......',
      '....b.........']),
    // boule hérissée de pointes
    mace: function (c) { // boule hérissée de pointes
      c.disc(6.5, 4.5, 3, 'h');
      for (const p of [[6, 1], [7, 1], [3, 4], [3, 5], [10, 4], [10, 5], [3, 2], [10, 2], [3, 7], [10, 7], [6, 8], [7, 8]]) c.set(p[0], p[1], 'h');
      c.set(5, 3, 'w'); c.set(5, 4, 'w');
      c.rect(6, 9, 2, 1, 'k'); c.rect(6, 10, 2, 2, '1'); c.rect(6, 12, 2, 1, '0'); c.rect(6, 13, 2, 1, 'o');
    },
  };

  /** @returns {Array<{x,y,part,st}>} part = emplacement (0, 1 ou 2) qui fournit le matériau ; -1 pour les détails fixes. */
  function build(model) {
    const c = canvas();
    (SHAPES[model] || SHAPES.sword)(c);
    const cells = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = LEGEND[c.g[y][x]];
      if (e) cells.push({ x: x, y: y, st: e[0], part: e[1] });
    }
    return cells;
  }

  I.forgeGeo = { build: build, SIZE: N, SHAPES: SHAPES };
})((window.Iles = window.Iles || {}));
