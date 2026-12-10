/*
 * Génération des donjons (déterministe) et monde `DungeonWorld`.
 * Identifiant : 'g:<graine de la dimension>:<case x>:<case y>' de l'entrée dans la dimension → mêmes graines = même donjon, chez tous les joueurs.
 * Plan : grille de cellules ; on fait « pousser » un arbre de 7 à 9 salles (une salle par cellule) ; chaque lien est un couloir de 3 cases fermé
 * par une porte à chaque bout. Salles : départ (sortie), combat, élite, trésor (coffres), repos (fontaine) et, au bout le plus lointain, le caveau
 * (gardiens + 3 coffres). Variante Multivers : salles d'énigmes (runes) et boss « ton reflet » (voir content/multiverse-data.js). Le monde est un `World` à carte fixe : collisions, objets, sauvegarde et réseau sont ceux du reste du jeu.
 * Les portes, coffres, fontaines et marques de salle sont des objets : « épuisé » = porte ouverte / coffre vidé / salle vaincue (déjà sauvegardé et diffusé).
 */
(function (I) {
  const T = I.TILE, TS = I.config.TILE, R = I.rng, DG = function () { return I.DUNGEON; };
  const ID_RE = /^g:(\d{1,10}):(\d{1,5}):(\d{1,5})$/;
  const FOREVER = 1e12;

  function parse(id) { const m = ID_RE.exec(id); return m ? { seed: parseInt(m[1], 10), gx: +m[2], gy: +m[3], parent: 'd:' + parseInt(m[1], 10) } : null; }

  function build(info) {
    const C = DG(), CW = C.CW, CH = C.CH, W = C.COLS * CW, H = C.ROWS * CH;
    const rnd = R.mulberry32((info.seed * 31 + info.gx * 7919 + info.gy * 104729) ^ 0x9e3779b1), ri = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); };
    const g = new Uint8Array(W * H).fill(T.WALL);
    // 1. l'arbre de salles
    const cell = {}, rooms = [], links = [], n = info.mv ? ri(I.MULTI.ROOMS[0], I.MULTI.ROOMS[1]) : ri(C.ROOMS[0], C.ROOMS[1]);
    const add = function (cx, cy, from) {
      const r = { id: rooms.length, cx: cx, cy: cy, dist: from ? from.dist + 1 : 0, from: from ? from.id : -1, doors: [], kids: 0 };
      rooms.push(r); cell[cx + ',' + cy] = r; if (from) { links.push([from, r]); from.kids++; } return r;
    };
    add(ri(0, C.COLS - 1), ri(0, C.ROWS - 1), null);
    for (let guard = 0; rooms.length < n && guard < 400; guard++) {
      const a = rooms[Math.floor(rnd() * rooms.length)], d = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)], cx = a.cx + d[0], cy = a.cy + d[1];
      if (cx < 0 || cy < 0 || cx >= C.COLS || cy >= C.ROWS || cell[cx + ',' + cy]) continue;
      add(cx, cy, a);
    }
    // 2. types de salle : départ, GARDIEN (boss) au bout le plus lointain, caveau, puis au hasard (au moins un trésor et un repos)
    let boss = rooms[0]; for (const r of rooms) if (r.dist > boss.dist) boss = r;
    let vault = null; for (const r of rooms) if (r !== rooms[0] && r !== boss && (!vault || r.dist > vault.dist)) vault = r;
    for (const r of rooms) r.type = r.id === 0 ? 'start' : r === boss ? 'boss' : r === vault ? 'vault' : 'fight';
    const rest = rooms.filter(function (r) { return r.type === 'fight'; });
    const take = function () { const k = Math.floor(rnd() * rest.length); return rest.splice(k, 1)[0]; };
    if (rest.length > 2) { take().type = 'treasure'; take().type = 'rest'; }
    if (info.mv) { // Multivers : des salles d'énigmes (séquence, puis reflets, puis au hasard) à la place de certains combats
      const np = Math.min(I.MULTI.MAX_PUZZLES, Math.floor(rest.length / 2));
      for (let k = 0; k < np; k++) { const r = take(); r.type = 'puzzle'; r.pz = k === 0 ? 'seq' : k === 1 ? 'tog' : (rnd() < 0.5 ? 'seq' : 'tog'); }
    }
    for (const r of rest) { const u = rnd(); if (u < 0.22) r.type = 'elite'; else if (u < 0.34 && rooms.filter(function (q) { return q.type === 'treasure'; }).length < 2) r.type = 'treasure'; }
    // 3. les salles (rectangles dans leur cellule) : le sol est creusé
    for (const r of rooms) {
      const start = r.id === 0, big = r.type === 'boss', w = start ? 10 : big ? 18 : 2 * ri(5, 8), h = start ? 8 : big ? 14 : 2 * ri(4, 6);
      r.w = w; r.h = h; r.x = r.cx * CW + 2 + ri(0, CW - 4 - w); r.y = r.cy * CH + 2 + ri(0, CH - 4 - h);
      r.mx = r.x + Math.floor(w / 2); r.my = r.y + Math.floor(h / 2);
      for (let y = r.y; y < r.y + h; y++) for (let x = r.x; x < r.x + w; x++) g[y * W + x] = T.STONE;
    }
    // 4. couloirs (3 cases de large) et portes
    const objects = [];
    let nObj = 0; const mkObj = function (type, tx, ty, v, idp) { const o = { id: (idp || type) + (nObj++), type: type, x: tx * TS + 8, y: ty * TS + 16, variant: v || 0 }; objects.push(o); return o; };
    const brush = function (x, y) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1 && g[yy * W + xx] === T.WALL) g[yy * W + xx] = T.STONE; } };
    const inside = function (r, x, y) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
    for (const l of links) {
      const a = l[0], b = l[1], path = [];
      const vertical = a.cx === b.cx; // voisines l'une au-dessus de l'autre : on part à la verticale
      let x = a.mx, y = a.my; path.push([x, y]);
      const legX = function () { while (x !== b.mx) { x += x < b.mx ? 1 : -1; path.push([x, y]); } }, legY = function () { while (y !== b.my) { y += y < b.my ? 1 : -1; path.push([x, y]); } };
      if (vertical) { legY(); legX(); } else { legX(); legY(); }
      for (const p of path) brush(p[0], p[1]);
      const door = function (room, k, dir) { // première case hors de la salle, sur le chemin ; la porte barre les 3 cases du couloir
        const p = path[k], horiz = dir[0] !== 0;
        for (let o = -1; o <= 1; o++) { const tx = p[0] + (horiz ? 0 : o), ty = p[1] + (horiz ? o : 0); const d = mkObj('dg_door', tx, ty, 0, 'dr'); room.doors.push(d.id); }
      };
      let ia = 0; while (ia < path.length && inside(a, path[ia][0], path[ia][1])) ia++;
      let ib = path.length - 1; while (ib >= 0 && inside(b, path[ib][0], path[ib][1])) ib--;
      if (ia > 0 && ia < path.length) door(a, ia, [path[ia][0] - path[ia - 1][0], path[ia][1] - path[ia - 1][1]]);
      if (ib >= 0 && ib < path.length - 1) door(b, ib, [path[ib + 1][0] - path[ib][0], path[ib + 1][1] - path[ib][1]]);
    }
    // 5. décor et contenu des salles
    for (const r of rooms) {
      const big = r.w >= 12 && r.h >= 10 && r.type !== 'start';
      if (r.type === 'vault') for (let y = r.my - 1; y <= r.my + 1; y++) for (let x = r.mx - 2; x <= r.mx + 1; x++) g[y * W + x] = T.GLOW;
      if (r.type === 'treasure' || r.type === 'rest') for (let y = r.my - 1; y <= r.my; y++) for (let x = r.mx - 1; x <= r.mx; x++) g[y * W + x] = T.GLOW;
      mkObj('dg_brazier', r.x + 1, r.y, 0, 'br'); mkObj('dg_brazier', r.x + r.w - 2, r.y, 0, 'br');
      if (r.w >= 14) mkObj('dg_brazier', r.mx, r.y, 0, 'br');
      if (big) for (const p of [[3, 3], [r.w - 4, 3], [3, r.h - 4], [r.w - 4, r.h - 4]]) mkObj('dg_pillar', r.x + p[0], r.y + p[1], 0, 'pl');
      if (r.type === 'start') mkObj('dg_exit', r.mx, r.my, 0, 'exit');
      else if (r.type === 'treasure') { mkObj('dg_chest', r.mx - 1, r.my - 1, 0, 'ch'); if (r.w >= 12) mkObj('dg_chest', r.mx + 1, r.my - 1, 0, 'ch'); }
      else if (r.type === 'vault') for (const dx of [-2, 0, 2]) mkObj('dg_chest', r.mx + dx, r.my - 1, 0, 'ch');
      else if (r.type === 'puzzle') {
        if (r.pz === 'seq') [[-3, -2], [2, -2], [-3, 1], [2, 1]].forEach(function (d, k) { mkObj('mv_rune', r.mx + d[0], r.my + d[1], k, 'ru'); });
        else for (let k = 0; k < 5; k++) mkObj('mv_rune', r.mx - 4 + 2 * k, r.my - 2, k % 4, 'ru'); // 5 runes en ligne (hors des passages des couloirs)
      }
      else if (r.type === 'boss') { if (info.mv) { mkObj('mv_mirror', r.mx - 6, r.y + 2, 0, 'mi'); mkObj('mv_mirror', r.mx + 5, r.y + 2, 0, 'mi'); } for (let y = r.y + 1; y <= r.y + 2; y++) for (let x = r.mx - 4; x <= r.mx + 3; x++) g[y * W + x] = T.GLOW; for (const dx of [-3, 0, 3]) mkObj('dg_chest', r.mx + dx, r.y + 2, 0, 'ch'); }
      else if (r.type === 'rest') mkObj('dg_fountain', r.mx, r.my, 0, 'fo');
      if (r.type === 'fight' || r.type === 'elite' || r.type === 'vault' || r.type === 'boss' || r.type === 'puzzle') r.mark = mkObj('dg_mark', r.x + 1, r.y + 1, 0, 'mk').id;
    }
    const s = rooms[0];
    const out = rooms.map(function (r) { return { id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, mx: r.mx, my: r.my, type: r.type, dist: r.dist, doors: r.doors, mark: r.mark || null, pz: r.pz || null }; });
    return {
      W: W, H: H, ground: g, edges: new Uint8Array(W * H), objects: objects, drops: [], nextId: 1,
      spawn: { x: s.mx * TS + 8, y: (s.my + 2) * TS + 16 },
      meta: { dungeon: true, dg: { rooms: out, parent: info.parent, gate: { tx: info.gx, ty: info.gy }, maxDist: boss.dist, mv: !!info.mv } },
    };
  }

  class DungeonWorld extends I.World {
    constructor(id) {
      const info = parse(id), D = I.dimgen.describe(info.seed);
      info.mv = !D.story && I.MULTI.is(info.seed, info.gx, info.gy); // variante Multivers (même règle que celle qui dessine l'entrée dans la dimension)
      super(info.seed, { dungeon: info });
      this.id = id; this.D = D; this.dungeon = true; this.tinted = true; this.swim = false; this.mobs = []; this.mproj = []; this.dg = this.meta.dg;
      this.dg.rt = {}; // état de partie (non sauvegardé) : salle active, délais…
      for (const r of this.dg.rooms) for (const d of r.doors) this.state[d] = { hp: 0, until: FOREVER }; // au départ toutes les portes sont ouvertes ; elles se ferment à l'entrée dans une salle de combat
    }
    colorOf(tx, ty, t) { if (this.D.nat && !this.dg.mv) return 0; if (this.dg.mv) return t === T.WALL ? 16 : 9; const p = this.D.pal; return t === T.WALL ? p[0] : p[Math.min(1, p.length - 1)]; }
    /** La salle qui contient cette position (px), ou null. */
    roomAt(x, y, margin) {
      const tx = x / TS, ty = y / TS, m = (margin || 0) / TS;
      for (const r of this.dg.rooms) if (tx >= r.x + m && tx < r.x + r.w - m && ty >= r.y + m && ty < r.y + r.h - m) return r;
      return null;
    }
    markerOf(room) { return room.mark ? this.byId.get(room.mark) : null; }
    isCleared(room) { const o = this.markerOf(room); return !o || this.isDepleted(o); }
    setOpen(id, open) { if (open) this.state[id] = { hp: 0, until: FOREVER }; else delete this.state[id]; }
  }

  I.dungeongen = { build: build, parse: parse, ID_RE: ID_RE, FOREVER: FOREVER };
  I.DungeonWorld = DungeonWorld;
})((window.Iles = window.Iles || {}));
