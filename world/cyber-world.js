/*
 * MONDE 'cyber' : la Cybercité, an 3000. Fixe (jamais sauvegardé, recréé identique à chaque fois), on n'y casse ni ne pose rien.
 * Une grille de 7 × 5 îlots séparés par des avenues de 10 cases (trottoir de 2, 6 cases de bitume, trottoir de 2 ; coins de carrefour dallés). L'îlot du centre (3, 2) est la grande place : globe holographique,
 * écrans géants, Borne de retour. Les autres portent 1 à 4 immeubles (tours de 5 à 20 cases de large ; les plus hauts, les gratte-ciel, près du centre) entourés d'une marge dallée et séparés par des ruelles de 2 cases.
 * Zones (cz) : 0 vide / mur, 1 bitume, 2 trottoir, 3 immeuble (bloquant), 4 dallage (marge des îlots, place), 5 ruelle.
 * Les immeubles sont solides (tuile 0) : le rendu (rendering/cyber-art.js) dessine toit et façade à partir de meta.buildings, les écrans de meta.screens, les flaques de meta.puddles.
 */
(function (I) {
  const T = I.TILE, TS = I.config.TILE, D = () => I.CYBER, H2 = I.rng.hash2;
  const BX = 7, BY = 5, PITCH = 32, ROAD = 10, SW = 2, IN = 22; // îlots, pas de la grille, largeur d'avenue, largeur de trottoir, côté d'un îlot

  function build(seed) {
    const d = D(), W = BX * PITCH + ROAD, H = BY * PITCH + ROAD, g = new Uint8Array(W * H), cz = new Uint8Array(W * H), objects = [], buildings = [], screens = [], puddles = [];
    const rnd = function (a, b, s) { return H2(a, b, 700 + s + (seed | 0)); };
    const idx = function (x, y) { return y * W + x; };
    let nid = 1; const mk = function (type, tx, ty, extra) { const o = { id: 'c' + (nid++), type: type, x: Math.round(tx * TS), y: Math.round(ty * TS), variant: 0 }; if (extra) Object.assign(o, extra); objects.push(o); return o; };
    // --- sol : avenues (bitume + trottoirs de 2 cases), coins de carrefour dallés, îlots
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const mx = x % PITCH, my = y % PITCH, inRx = x >= BX * PITCH ? x - BX * PITCH : mx, inRy = y >= BY * PITCH ? y - BY * PITCH : my;
      const roadX = mx < ROAD || x >= BX * PITCH, roadY = my < ROAD || y >= BY * PITCH, kx = inRx < SW || inRx >= ROAD - SW, ky = inRy < SW || inRy >= ROAD - SW;
      let z;
      if (roadX && roadY) z = kx && ky ? 2 : 1; // carrefour (les 4 coins sont des îlots de trottoir)
      else if (roadX) z = kx ? 2 : 1;
      else if (roadY) z = ky ? 2 : 1;
      else z = 4; // marge dallée de l'îlot (les immeubles viennent ensuite)
      cz[idx(x, y)] = z; g[idx(x, y)] = T.PLANK;
    }
    const block = function (bx, by) { return { x: bx * PITCH + ROAD, y: by * PITCH + ROAD }; };
    const PLAZA = { bx: 3, by: 2 };
    // --- immeubles : le quartier d'affaires (près de la place) a les plus hauts gratte-ciel
    const rect = function (x0, y0, w, h, key, dist) {
      const r = rnd(x0, y0, 7), tallP = dist <= 1 ? 0.78 : dist <= 3 ? 0.45 : 0.16, slim = w <= 6;
      let fh, tier; // fh : hauteur de la façade (en cases) ; le reste de l'emprise est le toit
      if (h >= 14 && (slim || r < tallP)) { fh = Math.min(h - 6, 11 + Math.floor(rnd(x0, y0, 8) * 4)); tier = 2; } // gratte-ciel
      else if (h >= 14) { fh = 7 + Math.floor(rnd(x0, y0, 8) * 3); tier = 1; }
      else { fh = 5 + Math.floor(rnd(x0, y0, 8) * 2); tier = 0; }
      fh = Math.min(fh, h - 3);
      const b = { id: buildings.length, x0: x0, y0: y0, w: w, h: h, fh: fh, tier: tier, key: key };
      b.screen = w >= 9 && rnd(x0, y0, 1) < 0.62; b.k = Math.floor(rnd(x0, y0, 2) * d.BRANDS.length); b.hue = Math.floor(rnd(x0, y0, 3) * 6); b.style = Math.floor(rnd(x0, y0, 4) * 4);
      b.sign = d.SIGNS[Math.floor(rnd(x0, y0, 5) * d.SIGNS.length)]; b.sign2 = d.SIGNS[Math.floor(rnd(x0, y0, 6) * d.SIGNS.length)];
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { g[idx(x, y)] = 0; cz[idx(x, y)] = 3; }
      buildings.push(b); if (b.screen) screens.push({ x: (x0 + (w - 8) / 2) * TS, y: (y0 + h - b.fh + 1) * TS, w: d.ADW, h: d.ADH, k: b.k, b: b.id, kind: 'facade' });
      return b;
    };
    const alley = function (x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { cz[idx(i, j)] = 5; g[idx(i, j)] = T.PLANK; } };
    for (let by = 0; by < BY; by++) for (let bx = 0; bx < BX; bx++) {
      if (bx === PLAZA.bx && by === PLAZA.by) continue;
      const o = block(bx, by), x0 = o.x + 1, y0 = o.y + 1, r = rnd(bx, by, 9), dist = Math.abs(bx - PLAZA.bx) + Math.abs(by - PLAZA.by); // 20 × 20 libres
      if (r < 0.14) rect(x0, y0, 20, 20, 'A', dist);
      else if (r < 0.30) { rect(x0, y0, 9, 20, 'B', dist); rect(x0 + 11, y0, 9, 20, 'B', dist); alley(x0 + 9, y0, 2, 20); }
      else if (r < 0.44) { rect(x0, y0, 20, 9, 'D', dist); rect(x0, y0 + 11, 20, 9, 'D', dist); alley(x0, y0 + 9, 20, 2); }
      else if (r < 0.56) { rect(x0, y0, 9, 9, 'C', dist); rect(x0 + 11, y0, 9, 9, 'C', dist); rect(x0, y0 + 11, 9, 9, 'C', dist); rect(x0 + 11, y0 + 11, 9, 9, 'C', dist); alley(x0 + 9, y0, 2, 20); alley(x0, y0 + 9, 20, 2); }
      else if (r < 0.68) { rect(x0, y0, 20, 9, 'E', dist); rect(x0, y0 + 11, 9, 9, 'E', dist); rect(x0 + 11, y0 + 11, 9, 9, 'E', dist); alley(x0, y0 + 9, 20, 2); alley(x0 + 9, y0 + 11, 2, 9); }
      else if (r < 0.80) { rect(x0, y0, 9, 20, 'F', dist); rect(x0 + 11, y0, 9, 9, 'F', dist); rect(x0 + 11, y0 + 11, 9, 9, 'F', dist); alley(x0 + 9, y0, 2, 20); alley(x0 + 11, y0 + 9, 9, 2); }
      else { rect(x0, y0, 5, 20, 'G', dist); rect(x0 + 7, y0, 6, 20, 'G', dist); rect(x0 + 15, y0, 5, 20, 'G', dist); alley(x0 + 5, y0, 2, 20); alley(x0 + 13, y0, 2, 20); } // trois tours fines
    }
    // --- la grande place
    const pz = block(PLAZA.bx, PLAZA.by), pcx = pz.x + 11, pcy = pz.y + 10;
    mk('cy_globe', pcx, pcy + 1); mk('cy_big', pcx - 8, pz.y + 3, { k: 3 }); mk('cy_big', pcx + 8, pz.y + 3, { k: 8 });
    mk('cy_big', pcx - 8, pz.y + 15, { k: 6 }); mk('cy_big', pcx + 8, pz.y + 15, { k: 10 });
    const exit = mk('cy_exit', pcx, pz.y + 20);
    // --- mobilier : lampadaires (le long du bord de trottoir), feux de circulation, abribus, voitures garées, bouches de vapeur, hologrammes, distributeurs
    const lampAt = function (tx, ty) { mk('cy_lamp', tx + 0.5, ty + 1); };
    for (let by = 0; by <= BY; by++) for (let x = 3; x < W - 2; x += 9) { const y0 = by * PITCH; if (cz[idx(x, y0 + 1)] === 2) lampAt(x, y0 + 1); if (cz[idx(x + 4, y0 + ROAD - 2)] === 2) lampAt(x + 4, y0 + ROAD - 2); }
    for (let bx = 0; bx <= BX; bx++) for (let y = 3; y < H - 2; y += 9) { const x0 = bx * PITCH; if (cz[idx(x0 + 1, y)] === 2) lampAt(x0 + 1, y); if (cz[idx(x0 + ROAD - 2, y + 4)] === 2) lampAt(x0 + ROAD - 2, y + 4); }
    for (let by = 0; by <= BY; by++) for (let bx = 0; bx <= BX; bx++) { // feux de circulation sur les coins des carrefours (+ un abribus sur le trottoir voisin)
      const ox = bx * PITCH, oy = by * PITCH;
      for (const c of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const tx = ox + (c[0] ? ROAD - 1 : 0), ty = oy + (c[1] ? ROAD - 1 : 0); if (tx < W && ty < H && cz[idx(tx, ty)] === 2 && rnd(bx * 4 + c[0] * 2 + c[1], by, 41) < 0.55) mk('cy_signal', tx + 0.5, ty + 1, { ph: rnd(bx, by, 42 + c[0] + c[1] * 2) });
      }
      const sx = ox + ROAD + 6 + Math.floor(rnd(bx, by, 43) * 8), sy = oy + 1; // abribus : sur le trottoir nord de l'avenue horizontale, entre deux carrefours
      if (rnd(bx, by, 44) < 0.5 && sx + 3 < W && cz[idx(sx, sy)] === 2 && cz[idx(sx + 2, sy)] === 2) mk('cy_stop', sx + 1, sy + 1, { k: Math.floor(rnd(bx, by, 45) * d.BRANDS.length) });
    }
    for (let i = 0; i < 130; i++) { // voitures garées le long des trottoirs (côté bitume)
      const horiz = rnd(i, 1, 11) < 0.5, band = Math.floor(rnd(i, 2, 11) * (horiz ? BY + 1 : BX + 1)), p = 4 + Math.floor(rnd(i, 3, 11) * ((horiz ? W : H) - 10)), side = rnd(i, 4, 11) < 0.5 ? SW : ROAD - SW - 1;
      const tx = horiz ? p : band * PITCH + side, ty = horiz ? band * PITCH + side : p;
      const ix = Math.floor(tx), iy = Math.floor(ty);
      if (ix < 2 || iy < 2 || ix >= W - 2 || iy >= H - 2 || cz[idx(ix, iy)] !== 1) continue;
      const along = horiz ? ix % PITCH : iy % PITCH; if (along < ROAD + 3 || along > PITCH - 4) continue; // pas dans un carrefour ni sur un passage piéton
      mk('cy_car', tx + 0.5, ty + 1, { variant: Math.floor(rnd(i, 5, 11) * 6), vert: !horiz });
    }
    for (let i = 0; i < 70; i++) { const x = 3 + Math.floor(rnd(i, 1, 12) * (W - 6)), y = 3 + Math.floor(rnd(i, 2, 12) * (H - 6)); if (cz[idx(x, y)] === 1) mk('cy_vent', x + 0.5, y + 0.5); }
    for (let by = 0; by <= BY; by++) for (let bx = 0; bx <= BX; bx++) { // hologrammes à certains carrefours (coin sud-est)
      if (rnd(bx, by, 13) < 0.5 && !(bx === PLAZA.bx && by === PLAZA.by)) { const tx = bx * PITCH + ROAD - 2, ty = by * PITCH + ROAD - 2; if (tx + 1 < W && ty + 1 < H && cz[idx(tx, ty)] !== 3 && !objects.some(o => o.type === 'cy_signal' && Math.abs(o.x - tx * TS) < 20 && Math.abs(o.y - ty * TS) < 28)) mk('cy_holo', tx + 0.5, ty + 1, { k: Math.floor(rnd(bx, by, 14) * d.BRANDS.length) }); }
    }
    for (const b of buildings) { // distributeurs : dans la marge, devant certains immeubles
      if (rnd(b.x0, b.y0, 15) < 0.55) { const tx = b.x0 + 1 + Math.floor(rnd(b.x0, b.y0, 16) * (b.w - 2)), ty = b.y0 + b.h; if (cz[idx(tx, ty)] === 4) mk('cy_kiosk', tx + 0.5, ty + 1, { k: Math.floor(rnd(b.x0, b.y0, 17) * d.BRANDS.length) }); }
    }
    // --- flaques : sur le bitume, les trottoirs et la place
    for (let cy = 0; cy < H / 6; cy++) for (let cx = 0; cx < W / 6; cx++) {
      const n = rnd(cx, cy, 20) < 0.7 ? (rnd(cx, cy, 21) < 0.4 ? 2 : 1) : 0;
      for (let i = 0; i < n; i++) {
        const x = (cx * 6 + rnd(cx, cy, 22 + i) * 6) * TS, y = (cy * 6 + rnd(cx, cy, 24 + i) * 6) * TS, tx = Math.floor(x / TS), ty = Math.floor(y / TS);
        if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1) continue; const z = cz[idx(tx, ty)];
        if (z !== 1 && z !== 4 && z !== 2) continue;
        const rx = 14 + rnd(cx, cy, 26 + i) * 34, ry = 5 + rnd(cx, cy, 28 + i) * 8; // doit rester sur du sol libre
        let ok = true; for (const q of [[-rx, 0], [rx, 0], [0, -ry], [0, ry]]) { const zz = cz[idx(Math.floor((x + q[0]) / TS), Math.floor((y + q[1]) / TS))]; if (zz === 3 || zz === 0) ok = false; }
        if (ok) puddles.push({ x: x, y: y, rx: rx, ry: ry, s: rnd(cx, cy, 30 + i) });
      }
    }
    for (let i = 0; i < 6; i++) puddles.push({ x: (pcx - 5 + i * 2) * TS, y: (pcy + 6 + (i % 2) * 2) * TS, rx: 18 + (i % 3) * 8, ry: 6 + (i % 2) * 2, s: 0.1 * i }); // la place est bien mouillée
    { // pas de flaque derrière ou sous un grand objet (écran, globe, hologramme, borne, lampadaire, voiture) : elle serait dessinée par-dessus
      const R = { cy_big: [66, 78, 4], cy_globe: [40, 78, 4], cy_holo: [26, 72, 2], cy_kiosk: [12, 26, 2], cy_lamp: [7, 34, 2], cy_car: [20, 16, 4], cy_exit: [14, 8, 8], cy_signal: [8, 40, 2], cy_stop: [30, 30, 4] };
      for (let i = puddles.length - 1; i >= 0; i--) { const q = puddles[i]; for (const o of objects) { const r = R[o.type]; if (r && Math.abs(q.x - o.x) < r[0] + q.rx && q.y + q.ry > o.y - r[1] && q.y - q.ry < o.y + r[2]) { puddles.splice(i, 1); break; } } }
    }
    { // elle : trois rencontres, à trois endroits (la place, devant un écran de façade près de la place, près de la borne de retour)
      const sb = buildings.filter(b => b.screen).sort((a, b) => Math.hypot(a.x0 + a.w / 2 - pcx, a.y0 + a.h - pcy) - Math.hypot(b.x0 + b.w / 2 - pcx, b.y0 + b.h - pcy))[0];
      const spots = [[pcx + 3, pz.y + 14], sb ? [sb.x0 + 2, sb.y0 + sb.h] : [pcx - 3, pz.y + 5], [pcx - 4, pz.y + 19]];
      spots.forEach(function (q, i) { mk('cy_her', q[0] + 0.5, q[1] + 1, { stage: i }); });
    }
    const sp = { x: pcx * TS, y: (pz.y + 17) * TS };
    return { W: W, H: H, ground: g, edges: new Uint8Array(W * H), objects: objects, drops: [], nextId: nid + 1, spawn: sp,
      meta: { cyber: true, cz: cz, buildings: buildings, screens: screens, puddles: puddles, plaza: { x: pcx * TS, y: pcy * TS }, exit: { x: exit.x, y: exit.y }, portal: { x: exit.x, y: exit.y } } };
  }

  class CyberWorld extends I.World {
    constructor() {
      super(3000, { cyber: true });
      this.id = 'cyber'; this.cyber = true; this.swim = false; this.cz = this.meta.cz;
    }
    zoneAt(tx, ty) { return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H ? 0 : this.cz[ty * this.W + tx]; }
  }
  I.cybergen = { build: build, PITCH: PITCH, ROAD: ROAD, SW: SW, BX: BX, BY: BY };
  I.CyberWorld = CyberWorld;
})((window.Iles = window.Iles || {}));
