/*
 * Intérieur d'une maison : `HouseWorld`, une petite dimension vide. Identifiant 'h:<numéro de maison>' ; le plan de la maison
 * (forme des cases, matériaux) est dans progress.flags.houses[numéro] (voir systems/houses.js).
 * Le sol existe seulement sous les cases choisies ; tout autour, des murs (objets `hwall`, de la couleur des « murs intérieurs » du plan) ;
 * la porte de sortie est dans le mur, sous la case la plus basse. Le reste est du vide. C'est un `World` à carte fixe : collisions,
 * pose de sols / meubles / cloisons, sauvegarde et réseau sont ceux du reste du jeu. Les murs et la porte sont régénérés, jamais sauvegardés.
 */
(function (I) {
  const T = I.TILE, TS = I.config.TILE;

  function build(info) {
    const H = I.HOUSE, N = H.INSIDE, a = info.a, W = N.W, h = N.H, g = new Uint8Array(W * h); // 0 = vide
    const floor = function (cx, cy) { return cx >= 0 && cy >= 0 && cx < H.GW && cy < H.GH && a.cells[cy * H.GW + cx] === 1; };
    // case de sortie : la plus basse, la plus proche du milieu
    let ex = 0, ey = -1;
    for (let y = 0; y < H.GH; y++) for (let x = 0; x < H.GW; x++) if (floor(x, y) && (y > ey || (y === ey && Math.abs(x - H.GW / 2 + 0.5) < Math.abs(ex - H.GW / 2 + 0.5)))) { ex = x; ey = y; }
    for (let y = 0; y < H.GH; y++) for (let x = 0; x < H.GW; x++) if (floor(x, y)) g[(N.OY + y) * W + N.OX + x] = T.STONE;
    const objects = [];
    const mk = function (type, id, tx, ty) { objects.push({ id: id, type: type, x: (N.OX + tx) * TS + 8, y: (N.OY + ty) * TS + 16, variant: 0 }); };
    let n = 0;
    for (let y = -1; y <= H.GH; y++) {
      for (let x = -1; x <= H.GW; x++) {
        if (floor(x, y)) continue;
        let near = false;
        for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (floor(x + i, y + j)) { near = true; break; }
        if (!near) continue;
        if (x === ex && y === ey + 1) mk('house_exit', 'hx', x, y); else mk('hwall', 'hw' + (n++), x, y);
      }
    }
    return {
      W: W, H: h, ground: g, edges: new Uint8Array(W * h), objects: objects, drops: [], nextId: 1,
      spawn: { x: (N.OX + ex) * TS + 8, y: (N.OY + ey) * TS + 12 },
      meta: { house: true, exit: { tx: N.OX + ex, ty: N.OY + ey + 1 } },
    };
  }

  class HouseWorld extends I.World {
    constructor(id, plan) {
      const a = I.houses.decode(plan) || I.houses.decode(I.houses.defaultPlan());
      super(parseInt(id.slice(2), 10) || 1, { house: { a: a } });
      this.id = id; this.house = true; this.swim = false; this.a = a;
      this.hw = new Set(); for (const o of this.objects) if (o.type === 'hwall' || o.type === 'house_exit') this.hw.add(Math.floor((o.y - 1) / TS) * this.W + Math.floor(o.x / TS));
    }
    /** Mur (ou porte) intérieur de la maison sur cette case ? (pour raccorder les murs entre eux) */
    hwallAt(tx, ty) { return this.hw.has(ty * this.W + tx); }
  }

  I.housegen = { build: build };
  I.HouseWorld = HouseWorld;
})((window.Iles = window.Iles || {}));
