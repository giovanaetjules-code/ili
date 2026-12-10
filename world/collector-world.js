/*
 * MONDE 'collector' : la Galerie du Collectionneur. Fixe (jamais sauvegardé), on n'y casse ni ne pose rien.
 *  - Le grand HALL (au nord) : le Collectionneur sur son estrade au fond, puis les objets sans couleur sur des socles, de part et d'autre d'un long tapis rouge.
 *  - Un couloir descend jusqu'à 16 AILES (4 x 4), une par couleur : chaque aile expose les objets de sa couleur.
 *  - Le Terrier (retour à l'île) est au bas du hall, là où on arrive.
 * Tout est calculé à partir du catalogue (I.ITEM_ORDER) : si le jeu gagne des objets, la galerie s'agrandit toute seule.
 * Zones (cz) : 0 vide, 1 hall, 2 chemin, 3..18 aile de couleur (3 + indice de couleur), 19 tapis, 20 estrade, 21 mur du fond.
 */
(function (I) {
  const T = I.TILE, TS = I.config.TILE;
  const COLS = 9, WW = 20, GAP = 4, HX0 = 25, HX1 = 71, CARPET = [46, 49], WX0 = 2, DAIS_Y0 = 3, DAIS_Y1 = 11, EY0 = 14;

  let cache = null;
  /** Les objets de la galerie : { base: [ids sans couleur], col: [[ids de la couleur 1], …] } (dans l'ordre du catalogue ; sans les objets sans icône). */
  function catalog() {
    if (cache && cache.n === I.ITEM_ORDER.length) return cache;
    const base = [], col = I.COLORS.map(function () { return []; });
    for (const id of I.ITEM_ORDER) {
      const it = I.ITEMS[id]; if (!it) continue;
      if (it.base && it.c >= 1 && it.c <= col.length) col[it.c - 1].push(id); else if (!it.base) base.push(id);
    }
    cache = { n: I.ITEM_ORDER.length, base: base, col: col, all: base.concat([].concat.apply([], col)) };
    return cache;
  }

  function build() {
    const cat = catalog(), nb = cat.base.length, hr = Math.max(1, Math.ceil(nb / (COLS * 2)));
    const per = Math.max.apply(null, cat.col.map(function (a) { return a.length; })), wr = Math.max(1, Math.ceil(per / COLS)), wh = 2 * wr + 2;
    const HY1 = EY0 + 2 * (hr - 1) + 5, WY0 = HY1 + 1 + 8;
    const W = WX0 + 4 * WW + 3 * GAP + 2, H = WY0 + 4 * wh + 3 * GAP + 2;
    const g = new Uint8Array(W * H), cz = new Uint8Array(W * H), objects = [], wings = [];
    const set = function (x, y, z) { g[y * W + x] = T.PLANK; cz[y * W + x] = z; };
    // hall : mur du fond, puis sol ; estrade et tapis
    for (let y = 0; y < DAIS_Y0; y++) for (let x = HX0; x <= HX1; x++) cz[y * W + x] = 21;
    for (let y = DAIS_Y0; y <= HY1; y++) for (let x = HX0; x <= HX1; x++) set(x, y, 1);
    for (let y = DAIS_Y0; y <= DAIS_Y1; y++) for (let x = 38; x <= 57; x++) cz[y * W + x] = 20;
    for (let y = DAIS_Y1 + 1; y <= HY1; y++) for (let x = CARPET[0]; x <= CARPET[1]; x++) cz[y * W + x] = 19;
    // couloir et chemins entre les ailes
    for (let y = HY1 + 1; y < WY0; y++) for (let x = CARPET[0]; x <= CARPET[1]; x++) set(x, y, 2);
    const wx = function (c) { return WX0 + c * (WW + GAP); }, wy = function (r) { return WY0 + r * (wh + GAP); };
    for (let y = WY0; y < WY0 + 4 * wh + 3 * GAP; y++) for (let x = WX0; x < WX0 + 4 * WW + 3 * GAP; x++) {
      const gx = (x - WX0) % (WW + GAP) >= WW, gy = (y - WY0) % (wh + GAP) >= wh;
      if (gx || gy) set(x, y, 2);
    }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const ci = r * 4 + c, x0 = wx(c), y0 = wy(r);
      for (let y = y0; y < y0 + wh; y++) for (let x = x0; x < x0 + WW; x++) set(x, y, 3 + ci);
      wings.push({ x0: x0, y0: y0, w: WW, h: wh, c: ci, n: cat.col[ci].length });
    }
    // socles
    const mk = function (type, id, tx, ty, extra) { const o = { id: id, type: type, x: tx * TS + 8, y: ty * TS + 16, variant: 0 }; if (extra) Object.assign(o, extra); objects.push(o); return o; };
    cat.base.forEach(function (id, i) { // deux blocs de 9 colonnes (gauche et droite du tapis), remplis ligne par ligne
      const half = i < hr * COLS ? 0 : 1, j = half ? i - hr * COLS : i, col = j % COLS, row = (j / COLS) | 0;
      mk('cplinth', 'x' + i, (half ? 54 : 26) + 2 * col, EY0 + 2 * row, { item: id });
    });
    cat.col.forEach(function (list, ci) {
      const w = wings[ci];
      list.forEach(function (id, j) { mk('cplinth', 'w' + ci + '_' + j, w.x0 + 2 + 2 * (j % COLS), w.y0 + 2 + 2 * ((j / COLS) | 0), { item: id, wing: ci }); });
    });
    const holeY = HY1 - 1, holeX = (CARPET[0] + CARPET[1] + 1) / 2; // x = 48 (limite entre deux cases)
    objects.push({ id: 'hole', type: 'collector_exit', x: holeX * TS, y: holeY * TS + 8, variant: 0 });
    objects.push({ id: 'collector', type: 'collector_man', x: holeX * TS, y: 9 * TS + 16, variant: 0 });
    return {
      W: W, H: H, ground: g, edges: new Uint8Array(W * H), objects: objects, drops: [], nextId: 1,
      spawn: { x: holeX * TS, y: (holeY - 3) * TS + 8 },
      meta: { collector: true, cz: cz, wings: wings, hall: { x0: HX0, x1: HX1, y0: DAIS_Y0, y1: HY1 }, hole: { x: holeX * TS, y: holeY * TS + 8 }, portal: { x: holeX * TS, y: holeY * TS + 8 } },
    };
  }

  class CollectorWorld extends I.World {
    constructor() {
      super(9099, { collector: true });
      this.id = 'collector'; this.collector = true; this.swim = false;
      this.cz = this.meta.cz; this.wings = this.meta.wings;
    }
    zoneAt(tx, ty) { return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H ? 0 : this.cz[ty * this.W + tx]; }
  }

  I.collectorgen = { build: build, catalog: catalog, COLS: COLS };
  I.CollectorWorld = CollectorWorld;
})((window.Iles = window.Iles || {}));
