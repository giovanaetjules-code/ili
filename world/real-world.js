/*
 * MONDE RÉEL 'real' : la copie de l'île de départ (même carte, mêmes arbres, rochers, fleurs, portail), sans le reste de l'archipel.
 * Fixe : jamais sauvegardé, on n'y casse rien (voir harvest.js). Dessiné en photos par rendering/real-art.js.
 */
(function (I) {
  const C = I.config, T = I.TILE, TS = C.TILE;
  const KEEP = { portal: 1, signpost: 1, crate: 1, barrel: 1 };

  /** boss = true : l'arène du combat contre l'Homme : la même île, mais vide (aucun objet) ; le sol autour du centre est aplani. */
  function build(seed, boss) {
    const m = I.generateMap(seed); // la carte normale, puis on ne garde que l'île de départ
    const W = m.W, H = m.H, g = m.ground, CX = 38, CY = 35, RX = 29.5, RY = 23.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - CX) / RX, dy = (y - CY) / RY;
      if (dx * dx + dy * dy > 1) g[y * W + x] = T.DEEP;
    }
    m.edges = new Uint8Array(W * H); // les franges de rivage sont refaites par le rendu photo
    m.objects = m.objects.filter(function (o) {
      const d = I.OBJECTS[o.type], tx = Math.floor(o.x / TS), ty = Math.floor((o.y - 1) / TS);
      if (!d || tx < 0 || ty < 0 || tx >= W || ty >= H || g[ty * W + tx] <= T.SHALLOW) return false;
      return KEEP[o.type] || d.kind === 'resource' || d.kind === 'harvest';
    });
    if (boss) {
      m.objects = [];
      const ACX = 38, ACY = 35, AR = 12;
      for (let y = ACY - AR; y <= ACY + AR; y++) for (let x = ACX - AR; x <= ACX + AR; x++) if (Math.hypot(x - ACX, (y - ACY) * 1.15) <= AR) g[y * W + x] = T.GRASS; // arène d'herbe (le rendu la passe en noir et blanc)
      m.meta = Object.assign({}, m.meta, { portal: { x: ACX * TS + 8, y: (ACY + 4) * TS }, arena: { x: ACX * TS + 8, y: ACY * TS + 8, r: AR * TS } });
      m.spawn = { x: m.meta.portal.x, y: m.meta.portal.y + 28 };
      m.drops = [];
      return m;
    }
    // l'homme : sur l'herbe, pas loin de l'arrivée
    let best = null;
    for (let r = 2; r < 12 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) {
      const tx = 34 + dx, ty = 33 + dy, t = g[ty * W + tx];
      if ((t === T.GRASS || t === T.GRASS_DARK) && !m.objects.some(function (o) { return Math.abs(o.x - (tx * TS + 8)) < 14 && Math.abs(o.y - (ty * TS + 16)) < 14; })) { best = [tx, ty]; break; }
    }
    if (best) m.objects.push({ id: 'man', type: 'real_man', x: best[0] * TS + 8, y: best[1] * TS + 16, variant: 0 });
    m.drops = [];
    return m;
  }

  class RealWorld extends I.World {
    constructor(seed, boss) {
      super(seed, { real: boss ? 'boss' : true });
      this.real = true; this.id = boss ? 'realboss' : 'real';
      if (boss) { this.bw = true; this.arena = this.meta.arena; this.rb = I.reelboss ? I.reelboss.fresh() : null; } // bw : monde en noir et blanc ; rb : état du combat (hôte)
    }
  }

  I.realgen = { build: build };
  I.RealWorld = RealWorld;
})((window.Iles = window.Iles || {}));
