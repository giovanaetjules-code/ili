/*
 * INTÉRIEURS DES MAISONS DE LA VILLE : 't:<numéro de maison>' (voir content/town.js, HOUSES). Un monde fixe, comme l'intérieur d'une maison
 * de joueur (même moteur, mêmes murs raccordés, porte de sortie), mais dessiné à la main : une pièce par maison, meublée pour son habitant.
 * Les meubles sont des objets du monde (jamais sauvegardés, jamais déplaçables) ; on ne peut rien poser ici.
 * Chaque plan est un tableau de lignes : '.' sol, ' ' rien (vide), une lettre = un meuble (voir LEGEND) posé sur le sol.
 *   floor   : tuile du sol            rugs : tapis [x0, y0, x1, y1, couleur 1..16]        win : colonnes du mur du fond qui ont une fenêtre
 *   wall    : matériau des murs       exit : colonne de la porte (défaut : le milieu)     at : où se tient chaque habitant (colonne, ligne)
 */
(function (I) {
  const T = I.TILE, TS = I.config.TILE, W = 36, H = 24, OX = 11, OY = 6;

  const LEGEND = {
    k: 'bookshelf', t: 'table', c: 'chair', b: 'p_bed', p: 'flower_pot', s: 'statue', m: 'mirror', f: 'p_chimney', d: 'p_desk', g: 'p_globe',
    e: 'p_telescope', n: 'p_anvil', u: 'p_furnace', v: 'p_stove', w: 'p_wardrobe', j: 'p_jars', y: 'p_barrel', z: 'p_crate', h: 'hay', a: 'p_sacks',
    l: 'candelabra', r: 'p_herbs', o: 'p_toyboat', x: 'cook_table', q: 'p_furnace', B: 'banner', N: 'bench_seat', A: 'p_hammock', Q: 'p_books',
    G: 'p_netrack', S: 'p_stool', i: 'p_pie', F: 'forge_table', L: 'town_lamp',
  };

  const PLANS = [
    { // 0 · Odile Brisemer, la maire : un bureau, des dossiers, une cheminée
      floor: T.PLANK, wall: 'plank', win: [2, 8], rugs: [[3, 2, 8, 5, 1]], exit: 5, at: { odile: [6, 4] },
      rows: ['kk.f..d..mkk', '.B........Bp', '............', '...ctttc....', '............', '..........b.', 'p...........', '............'],
    },
    { // 1 · Tobias Quillet, le colporteur : un bric-à-brac de marchandises
      floor: T.PLANK, wall: 'plank~lime', win: [3, 8], rugs: [[3, 3, 7, 5, 12]], exit: 5, at: { tobias: [5, 4] },
      rows: ['zyz.a.w.a.kz', 'a..........y', '...........z', '..S.t.S....a', '....o...Q...', 'b.......p...', '.....l......', '............'],
    },
    { // 2 · Clémence Valois, la bibliothécaire : des livres partout
      floor: T.STONE, wall: 'stone', win: [4, 9], rugs: [[3, 3, 8, 5, 8]], exit: 6, at: { clemence: [6, 4] },
      rows: ['kkkkkk.kkkkk', 'k..........k', 'k..Q..g...pk', 'k.c.t.c....k', 'k..........k', 'k.b.....Q..k', '............', '............'],
    },
    { // 3 · Pétronille, la cuisinière : une vraie cuisine, la table est faite pour qu'on y mange
      floor: T.COBBLE, wall: 'plank~yellow', win: [3, 8], rugs: [[4, 4, 8, 6, 3]], exit: 5, at: { petronille: [6, 2] },
      rows: ['jjxqvj.jj.wk', 'r.......r...', '............', '....tctc....', '....cicc....', 'b..........p', '............', '............'],
    },
    { // 4 · Brunhild Cendrelame, la forgeronne : un petit atelier au fond de la maison
      floor: T.COBBLE, wall: 'stone', win: [5], rugs: [], exit: 5, at: { brunhild: [5, 3] },
      rows: ['uuF.n.zzy..k', '.........a..', '..........z.', '....t.......', '...cS.......', 'b.........Q.', '............', '............'],
    },
    { // 5 · Gaspard Marée, le pêcheur : filets, rames, et la chambre d'ami de Célestin au fond
      floor: T.PLANK, wall: 'plank~sky', win: [2, 9], rugs: [[3, 3, 7, 5, 7]], exit: 6, at: { gaspard: [5, 4], pipo: [8, 4], celestin: [10, 1] },
      rows: ['GGz.k.fy..Aw', 'G...........', '..........o.', '..S.t.S.....', '...c...b....', 'b...........', '..a.....Q.p.', '............'],
    },
    { // 6 · Lysandre Verdier, le botaniste : une serre dans la maison
      floor: T.DIRT, wall: 'plank~green', win: [3, 8], rugs: [], exit: 5, at: { lysandre: [5, 3] },
      rows: ['rr.jpjp.rrk.', 'p.........p.', '............', '..p.t.c...p.', '............', 'b.....pp....', '..p.....p...', 'p...........'],
    },
    { // 7 · Hortense Pailleux, l'éleveuse : de la paille, des sacs, une cheminée pour les soirs d'hiver
      floor: T.PLANK, wall: 'plank~orange', win: [3, 8], rugs: [[4, 3, 8, 5, 2]], exit: 5, at: { hortense: [8, 3] },
      rows: ['aah.f.hhaay.', 'a.........y.', '..........z.', '....tcc.....', '....c.......', 'b...........', '.hh.......Q.', '............'],
    },
    { // 8 · Mara et Eli : la forge d'un côté, la cuisine de l'autre, deux lits (apparaît à la fin de l'histoire)
      floor: T.COBBLE, wall: 'plank~brown', win: [3, 9], rugs: [[5, 3, 9, 5, 2]], exit: 6, at: { mara: [3, 1], eli: [6, 2] },
      rows: ['uFn.zxqvj.kb', '..........b.', '............', '...tcct.....', '....cc......', '..a.........', '.hz.........', '............'],
    },
    { // 9 · Naïa Sorel : l'observatoire, des cartes du ciel, un télescope devant la fenêtre
      floor: T.STONE, wall: 'plank~purple', win: [3, 5, 8], rugs: [[4, 3, 8, 5, 8]], exit: 6, at: { naia: [6, 3] },
      rows: ['ke.g.e..kkw.', '............', '..Q.........', '...tc..S....', '............', 'b.....Q.....', '............', '............'],
    },
  ];

  function build(n) {
    const P = PLANS[n], rows = P.rows, w = rows[0].length, h = rows.length, g = new Uint8Array(W * H), objects = [];
    const floor = function (cx, cy) { return cx >= 0 && cy >= 0 && cx < w && cy < h && rows[cy][cx] !== ' '; };
    const mk = function (type, id, tx, ty, extra) { const o = { id: id, type: type, x: (OX + tx) * TS + 8, y: (OY + ty) * TS + 16, variant: 0 }; if (extra) Object.assign(o, extra); objects.push(o); return o; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (floor(x, y)) g[(OY + y) * W + OX + x] = P.floor;
    (P.rugs || []).forEach(function (r, i) { for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) if (floor(x, y) && rows[y][x] === '.') mk('carpet', 'rug' + i + '_' + x + '_' + y, x, y, { c: r[4] }); });
    const ex = P.exit, ey = h - 1;
    let k = 0;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (floor(x, y)) continue;
      let near = false;
      for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (floor(x + i, y + j)) { near = true; break; }
      if (!near) continue;
      if (x === ex && y === ey + 1) mk('house_exit', 'hx', x, y);
      else mk('hwall', 'hw' + (k++), x, y, y === -1 && (P.win || []).indexOf(x) >= 0 ? { win: true } : null);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x]; if (ch === '.' || ch === ' ') continue;
      const type = LEGEND[ch]; if (!type) throw new Error('plan ' + n + ' : lettre inconnue « ' + ch + ' »');
      mk(type, 'f' + x + '_' + y, x, y, (type === 'p_crate' || type === 'p_barrel') ? { variant: (x + y) & 1 } : null);
    }
    return {
      W: W, H: H, ground: g, edges: new Uint8Array(W * H), objects: objects, drops: [], nextId: 1,
      spawn: { x: (OX + ex) * TS + 8, y: (OY + ey) * TS + 12 },
      meta: { house: true, town: n, exit: { tx: OX + ex, ty: OY + ey + 1 } },
    };
  }

  /** Position (pixels, pieds) d'un habitant chez lui. */
  function spot(n, who) { const a = PLANS[n] && PLANS[n].at && PLANS[n].at[who]; return a ? [(OX + a[0]) * TS + 8, (OY + a[1]) * TS + 14] : null; }

  class TownHouseWorld extends I.World {
    constructor(id) {
      const n = parseInt(id.slice(2), 10) | 0;
      super(7000 + n, { townHome: n });
      this.id = id; this.house = true; this.town = n; this.swim = false;
      this.a = { mats: ['plank', 'plank', PLANS[n].wall] }; // seul le matériau des murs intérieurs sert au dessin
      this.hw = new Set(); for (const o of this.objects) if (o.type === 'hwall' || o.type === 'house_exit') this.hw.add(Math.floor((o.y - 1) / TS) * this.W + Math.floor(o.x / TS));
    }
    hwallAt(tx, ty) { return this.hw.has(ty * this.W + tx); }
  }

  I.townInside = { PLANS: PLANS, LEGEND: LEGEND, build: build, spot: spot, OX: OX, OY: OY };
  I.TownHouseWorld = TownHouseWorld;
})((window.Iles = window.Iles || {}));
