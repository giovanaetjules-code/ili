/*
 * Navigation (côté hôte, comme le reste de la simulation).
 *   board / dock : F sur un bateau à quai = monter à bord (ou le réparer avec une planche en main) ; F à bord, près d'une côte = descendre
 *                  et amarrer le bateau (il redevient un objet posé sur l'eau). État du joueur à bord : p.boat = { k: 'boat' | 'sailboat', hp }.
 *   view / speedMul / drift : le bateau ne va que sur l'eau ; rame (vitesse fixe) ou voile (vent) ; en tempête, les vagues poussent.
 *   update (filter) : tempête en eau profonde = coque abîmée ; coque à 0 = naufrage (le joueur nage, quelques planches flottent).
 *   discover : première visite d'une île à pied = nom + récompense (p.stats.isl, un bit par île).
 * Le vent est une fonction du temps (comme la météo) : identique chez l'hôte et chez les invités.
 */
(function (I) {
  const TS = 16, K = I.BOAT.KINDS, WSEG = 150, SEED = 4417;
  const hash = function (x, y, s) { return I.rng.hash2(x, y, s); };
  const msg = function (ev, p, text) { ev.push({ type: 'msg', pid: p.id, text: text }); };
  const stat = function (p, k, n) { p.stats[k] = (p.stats[k] || 0) + (n === undefined ? 1 : n); };

  function canBoat(world) { return !!(world.swim && !world.chunked && !world.house && !world.dungeon && !world.real && !world.lobby && world.town === undefined && !world.rb); }

  /** « Vue » du monde pour le bateau : seules les cases d'eau sont praticables (les objets restent des obstacles). */
  function view(world) {
    if (world._bview) return world._bview;
    const v = Object.create(world);
    v.isWalkable = function (tx, ty) { return tx >= 0 && ty >= 0 && tx < this.W && ty < this.H && I.isWater(this.tileAt(tx, ty)); };
    world._bview = v; return v;
  }

  // ---------- vent ----------
  function seg(i) { return { a: hash(i, 21, SEED) * Math.PI * 2, f: 0.2 + 0.8 * hash(i, 22, SEED) }; }
  /** Vent à la minute m : { x, y } (direction unitaire vers où il souffle), f force 0..1, a angle (radians). */
  function wind(m) {
    const i = Math.floor(m / WSEG), t = (m - i * WSEG) / WSEG, s = t * t * (3 - 2 * t), A = seg(i), B = seg(i + 1);
    const vx = Math.cos(A.a) * A.f * (1 - s) + Math.cos(B.a) * B.f * s, vy = Math.sin(A.a) * A.f * (1 - s) + Math.sin(B.a) * B.f * s;
    const l = Math.hypot(vx, vy) || 1e-6, storm = I.weather.at(m).storm;
    return { x: vx / l, y: vy / l, a: Math.atan2(vy, vx), f: Math.min(1, Math.max(l * 0.9, storm * 0.95)) };
  }
  function stormAt(state, p) {
    const world = state.world, tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 1) / TS);
    return world.tileAt(tx, ty) === I.TILE.DEEP ? I.weather.at(state.time.minutes).storm : 0; // à l'abri près des côtes (eau peu profonde)
  }

  function speedMul(state, p, mx, my) {
    const K0 = K[p.boat.k], len = Math.hypot(mx, my);
    let v = K0.speed;
    if (K0.sail && len > 0.05) { const w = wind(state.time.minutes), c = (mx * w.x + my * w.y) / len; v *= Math.max(0.72, 1 + 0.55 * w.f * c); }
    return v * (1 - 0.1 * I.weather.at(state.time.minutes).storm);
  }
  function drift(state, p) {
    const st = stormAt(state, p); if (st <= 0) return [0, 0];
    const w = wind(state.time.minutes), k = I.BOAT.STORM_PUSH * st;
    return [w.x * k, w.y * k];
  }

  // ---------- à bord ----------
  function giveBack(state, p, kind) {
    const left = p.inv.add(kind, 1);
    if (left > 0) state.world.spawnDrop(kind, left, p.x, p.y - 4, true);
  }
  function wreck(state, p, ev) {
    const k = p.boat.k; p.boat = null; stat(p, 'wrecks');
    for (let i = 0; i < (k === 'sailboat' ? 4 : 2); i++) state.world.spawnDrop('plank', 1, p.x + (i - 1.5) * 5, p.y - 4, true);
    ev.push({ type: 'boatWreck', pid: p.id, x: p.x, y: p.y });
    msg(ev, p, 'La coque se brise ! Tu nages ; quelques planches flottent.');
  }
  /** Appelé chaque tick d'un joueur à bord, avant le déplacement ; renvoie l'intention filtrée. */
  function filter(state, p, it, dt, ev) {
    const world = state.world, b = p.boat, tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 1) / TS);
    if (!K[b.k]) { p.boat = null; return it; }
    if (!canBoat(world) || !I.isWater(world.tileAt(tx, ty))) { // téléporté, réapparu à terre, changé de monde : le bateau retourne dans le sac
      giveBack(state, p, b.k); p.boat = null; return it;
    }
    p.sw = 0; p.dashT = 0; p.swing = null; p.lunge = null;
    const st = stormAt(state, p);
    if (st > 0) {
      stat(p, 'stormT', dt);
      b.hp -= I.BOAT.STORM_DMG * st * K[b.k].storm * dt;
      p.boatWarn = (p.boatWarn || 0) - dt;
      if (b.hp <= 0) { wreck(state, p, ev); return it; }
      if (p.boatWarn <= 0) { p.boatWarn = 12; msg(ev, p, b.hp < K[b.k].hp * 0.35 ? 'La coque craque : rejoins vite les eaux peu profondes !' : 'La tempête secoue le bateau : longe la côte pour t’abriter.'); }
    }
    return Object.assign({}, it, { use: false, remove: false, dash: false, ab: 0 });
  }

  function afterMove(state, p, ox, oy, dt, ev) {
    const d = Math.hypot(p.x - ox, p.y - oy);
    if (d > 0) { p.boat.acc = (p.boat.acc || 0) + d; if (p.boat.acc >= TS * 4) { const n = Math.floor(p.boat.acc / (TS * 4)); p.boat.acc -= n * TS * 4; stat(p, 'sailed', n * 4); } }
    p.moving = d > 0.01;
  }

  function target(state, p) {
    const world = state.world, land = landSpot(state, p);
    return { id: 'boat_exit', label: land ? 'Descendre (le bateau s’amarre)' : 'Approche-toi d’une côte pour descendre' };
  }

  // ---------- monter / descendre ----------
  function board(state, p, o, ev) {
    const world = state.world, K0 = K[o.type], d = o.data || { hp: K0.hp };
    if (!canBoat(world) || p.boat) return;
    const held = p.inv.slots[p.sel];
    if (d.hp < K0.hp && held && held.id === I.BOAT.REPAIR_WITH) { // réparer avec une planche
      p.inv.take(p.sel, 1); d.hp = Math.min(K0.hp, d.hp + I.BOAT.REPAIR); o.data = d; world.bver++;
      ev.push({ type: 'place', pid: p.id, otype: o.type, x: o.x, y: o.y - 4 }); msg(ev, p, K0.name + ' réparé (' + Math.round(d.hp) + '/' + K0.hp + ').'); return;
    }
    if (p.fish) p.fish = null;
    world.removeStructure(o);
    p.boat = { k: o.type, hp: d.hp }; p.x = o.x; p.y = o.y - 8; p.sw = 0; p.wade = false; p.swing = null; p.boatWarn = 0;
    stat(p, 'boarded');
    ev.push({ type: 'boatBoard', pid: p.id, x: p.x, y: p.y });
    msg(ev, p, K0.name + ' : ZQSD pour naviguer, F près d’une côte pour descendre.');
  }

  /** Case de terre libre à moins de 3 cases (où le joueur peut poser le pied), la plus proche. */
  function landSpot(state, p) {
    const world = state.world, px = p.x / TS, py = (p.y - 1) / TS; let best = null, bd = 1e9;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const tx = Math.floor(px) + dx, ty = Math.floor(py) + dy;
      if (tx < 0 || ty < 0 || tx >= world.W || ty >= world.H || !world.isLand(tx, ty)) continue;
      const d = Math.hypot(tx + 0.5 - px, ty + 0.5 - py); if (d > 3.2 || d >= bd) continue;
      const q = { x: tx * TS + 8, y: ty * TS + 11, hw: p.hw, hh: p.hh };
      if (I.collision.isBlocked(world, q) || world.structureAt(tx, ty)) continue;
      bd = d; best = { tx: tx, ty: ty, x: q.x, y: q.y };
    }
    return best;
  }
  function mooringTile(state, p, land) {
    const world = state.world, px = Math.floor(p.x / TS), py = Math.floor((p.y - 1) / TS); let best = null, bd = 1e9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const tx = px + dx, ty = py + dy;
      if (tx < 0 || ty < 0 || tx >= world.W || ty >= world.H || !I.isWater(world.tileAt(tx, ty)) || world.structureAt(tx, ty)) continue;
      const d = Math.hypot(tx - px, ty - py) + Math.hypot(tx - land.tx, ty - land.ty) * 0.4;
      if (d < bd) { bd = d; best = { tx: tx, ty: ty }; }
    }
    return best;
  }
  function dock(state, p, ev) {
    const world = state.world, land = landSpot(state, p);
    if (!land) { if (p.msgCd <= 0) { msg(ev, p, 'Approche-toi d’une côte (moins de 3 cases) pour descendre.'); p.msgCd = 0.8; } return false; }
    const m = mooringTile(state, p, land);
    if (!m) { msg(ev, p, 'Pas de place pour amarrer le bateau ici.'); return false; }
    world.addStructure(p.boat.k, m.tx, m.ty, { hp: p.boat.hp });
    const k = p.boat.k; p.boat = null; p.x = land.x; p.y = land.y; p.wade = false; stat(p, 'docked');
    ev.push({ type: 'boatDock', pid: p.id, x: p.x, y: p.y });
    msg(ev, p, 'Bateau amarré. F dessus pour repartir.');
    return true;
  }

  // ---------- îles ----------
  function discover(state, p, ev) {
    if (p.boat) return;
    const world = state.world; if (!canBoat(world) || !(p.dim === undefined || p.dim === 'home')) return;
    const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 1) / TS);
    if (p._dk === tx * 1000 + ty) return; p._dk = tx * 1000 + ty;
    if (!world.isLand(tx, ty)) return;
    const d = I.islandAt(tx, ty); if (!d) return;
    const m = p.stats.isl | 0; if ((m >> d.id) & 1) return;
    p.stats.isl = m | (1 << d.id);
    if (d.start) return;
    const n = I.islandsOf(p).filter(function (x) { return !x.start; }).length;
    (d.rew || []).forEach(function (r) { const left = p.inv.add(r[0], r[1]); if (left > 0) world.spawnDrop(r[0], left, p.x, p.y - 4, true); });
    ev.push({ type: 'islandFound', pid: p.id, id: d.id, name: d.name, n: n, total: I.ISLANDS.length - 1, rew: d.rew || [], x: p.x, y: p.y });
  }

  I.boat = { canBoat: canBoat, view: view, wind: wind, speedMul: speedMul, drift: drift, stormAt: stormAt, filter: filter, afterMove: afterMove, target: target, board: board, dock: dock, landSpot: landSpot, discover: discover, WSEG: WSEG };
})((window.Iles = window.Iles || {}));
