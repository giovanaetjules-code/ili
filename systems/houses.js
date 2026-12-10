/*
 * Maisons : LOGIQUE (hôte / solo ; aucun DOM). Données : content/house-data.js · intérieur : world/house-world.js · dessin : rendering/house-art.js.
 *
 * Un PLAN est un objet d'inventaire dont l'identifiant EST le plan : « hp:<modèle>:<murs>,<toit>,<intérieur>:<cases en hexa> »
 * (par exemple « hp:cottage:plank~yellow,fiber,stone:3ff… »). Même plan = même objet partout (sac, coffre, sauvegarde, coop) sans stockage en plus :
 * la fiche est recalculée à la demande (I.ITEMS est enveloppé d'un proxy qui reconnaît ces identifiants, voir systems/forge.js).
 * Cycle : Table de maison (dessiner le plan) → poser le plan = CHANTIER → apporter les matériaux (E) → MAISON → entrer = dimension 'h:<n>'.
 * progress.flags.houses[n] = { p: plan, at: lieu où la maison se dresse, tx, ty } ; houseSeq = dernier numéro attribué.
 */
(function (I) {
  const H = I.HOUSE, PREFIX = 'hp:', TS = I.config.TILE, N = H.GW * H.GH;

  // ---------- matériaux ----------
  function matOk(slot, id) {
    if (typeof id !== 'string' || id.length > 40 || !I.ITEMS[id]) return false;
    return H.ALLOW[slot].indexOf(I.mat.split(id).base) >= 0;
  }
  function rgbOf(id) { const s = I.mat.split(id); return s.c && I.COLORS[s.c - 1] ? I.COLORS[s.c - 1].rgb : H.MAT[s.base].rgb; }
  function matName(id) { const s = I.mat.split(id); return H.MAT[s.base].noun + (s.c && I.COLORS[s.c - 1] ? ' ' + I.COLORS[s.c - 1].name.toLowerCase() : ''); }

  // ---------- cases de l'intérieur ----------
  function pack(cells) { let s = ''; for (let k = 0; k < N; k += 4) s += ((cells[k] ? 8 : 0) | (cells[k + 1] ? 4 : 0) | (cells[k + 2] ? 2 : 0) | (cells[k + 3] ? 1 : 0)).toString(16); return s; }
  function unpack(hex) {
    if (typeof hex !== 'string' || hex.length !== N / 4 || !/^[0-9a-f]+$/.test(hex)) return null;
    const c = new Uint8Array(N);
    for (let k = 0; k < N / 4; k++) { const v = parseInt(hex[k], 16); c[4 * k] = (v >> 3) & 1; c[4 * k + 1] = (v >> 2) & 1; c[4 * k + 2] = (v >> 1) & 1; c[4 * k + 3] = v & 1; }
    return c;
  }
  /** { n, ok, reason } : assez de cases (H.MIN_CELLS) et d'un seul tenant (voisines par un côté). */
  function cellInfo(cells) {
    let n = 0, start = -1;
    for (let k = 0; k < N; k++) if (cells[k]) { n++; if (start < 0) start = k; }
    if (n < H.MIN_CELLS) return { n: n, ok: false, reason: 'few' };
    const seen = new Uint8Array(N), q = [start]; seen[start] = 1; let m = 0;
    while (q.length) {
      const k = q.pop(), x = k % H.GW, y = (k - x) / H.GW; m++;
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + d[0], ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= H.GW || ny >= H.GH) continue;
        const j = ny * H.GW + nx;
        if (cells[j] && !seen[j]) { seen[j] = 1; q.push(j); }
      }
    }
    return m === n ? { n: n, ok: true } : { n: n, ok: false, reason: 'split' };
  }

  // ---------- analyse d'un plan ----------
  /** Toujours de quoi dessiner l'aperçu ; ok seulement si tout est valide. reason : 'model' | 'mat' (slot) | 'incomplete' | 'few' | 'split'. */
  function analyze(model, mats, cells) {
    const M = H.MODELS[model], out = { ok: false, model: model, mats: mats, cells: cells, n: 0 };
    if (!M) return Object.assign(out, { reason: 'model' });
    if (!cells || cells.length !== N) return Object.assign(out, { reason: 'bad' });
    const ci = cellInfo(cells); out.n = ci.n;
    for (let i = 0; i < 3; i++) {
      const id = mats && mats[i];
      if (!id) return Object.assign(out, { reason: 'incomplete', slot: i });
      if (!matOk(H.SLOTS[i].k, id)) return Object.assign(out, { reason: 'mat', slot: i });
    }
    if (!ci.ok) return Object.assign(out, { reason: ci.reason });
    const id = PREFIX + model + ':' + mats.join(',') + ':' + pack(cells);
    return Object.assign(out, { ok: true, id: id, name: M.name, label: M.name + ' (' + matName(mats[0]) + ', toit ' + matName(mats[1]) + ')', need: needOf(mats, ci.n) });
  }
  /** Matériaux du chantier, un par emplacement : [{ id, qty }, …]. */
  function needOf(mats, n) {
    return H.SLOTS.map(function (s, i) { return { id: mats[i], qty: Math.max(1, Math.ceil((H.NEED[s.k] + (s.k === 'inner' ? n : 0)) * H.MAT[I.mat.split(mats[i]).base].per)) }; });
  }

  const cache = new Map();
  /** « hp:… » -> analyse (ou null si invalide). */
  function decode(id) {
    if (typeof id !== 'string' || id.length > 220 || id.indexOf(PREFIX) !== 0) return null;
    if (cache.has(id)) return cache.get(id);
    let a = null;
    const p = id.slice(PREFIX.length).split(':');
    if (p.length === 3) {
      const cells = unpack(p[2]), mats = p[1].split(',');
      if (cells && mats.length === 3) { const r = analyze(p[0], mats, cells); if (r.ok && r.id === id) a = r; }
    }
    cache.set(id, a);
    return a;
  }
  function defaultPlan() { const c = new Uint8Array(N); for (let y = 2; y < 6; y++) for (let x = 2; x < 8; x++) c[y * H.GW + x] = 1; return analyze('cottage', ['plank', 'fiber', 'plank'], c).id; }

  function itemOf(id) {
    const a = decode(id);
    return a ? { name: 'Plan : ' + a.label, desc: H.MODELS[a.model].name + ', ' + a.n + ' cases à l’intérieur. Pose-le sur un terrain dégagé (7 × 3 cases) pour ouvrir un chantier, puis apporte les matériaux.', stack: 1, place: 'house_site', plan: true, nocolor: true } : undefined;
  }

  // ---------- fabrication du plan (Table de maison) ----------
  function craft(state, p, model, mats, hex, ev) {
    const cells = unpack(hex);
    if (!cells || !Array.isArray(mats) || mats.length !== 3 || !H.MODELS[model]) return { ok: false, reason: 'bad' };
    const a = analyze(model, mats.map(function (m) { return typeof m === 'string' && m ? m : null; }), cells);
    if (!a.ok) return { ok: false, reason: a.reason, slot: a.slot };
    for (const id of a.mats) if (p.inv.count(id) < 1) return { ok: false, reason: 'ingredients' }; // le matériau sert d'échantillon (couleur), il n'est pas consommé
    if (p.inv.add(a.id, 1) > 0) return { ok: false, reason: 'full' };
    p.stats['got_' + a.id] = (p.stats['got_' + a.id] | 0) + 1;
    p.stats.houses_planned = (p.stats.houses_planned | 0) + 1;
    ev.push({ type: 'craft', pid: p.id, recipe: 'house', name: 'Plan : ' + a.label, qty: 1 });
    return { ok: true, id: a.id, name: a.label };
  }

  // ---------- terrain ----------
  /** La maison tient-elle ici ? Cases (tx-3..tx+3, ty-2..ty) toutes libres. */
  function footprintCheck(state, world, tx, ty) {
    if (world.lobby || world.dungeon || world.house) return { ok: false, reason: 'houseWhere' };
    const x0 = tx - (H.FOOT[0] - 1) / 2, x1 = tx + (H.FOOT[0] - 1) / 2, y0 = ty - H.FOOT[1] + 1;
    if (x0 < 0 || y0 < 0 || x1 >= world.W || ty >= world.H) return { ok: false, reason: 'terrain' };
    for (let y = y0; y <= ty; y++) for (let x = x0; x <= x1; x++) {
      if (!world.isLand(x, y)) return { ok: false, reason: 'terrain' };
      if (world.structureAt(x, y) || world.floorAt(x, y)) return { ok: false, reason: 'occupied' };
    }
    for (const o of world.structures) if (o.def.footprint && Math.abs(o.tx - tx) <= H.FOOT[0] - 1 && Math.abs(o.ty - ty) <= H.FOOT[1] - 1) return { ok: false, reason: 'occupied' };
    for (const o of world.objectsIn(x0 * TS - 24, y0 * TS, (x1 + 1) * TS + 24, (ty + 1) * TS + 40)) {
      if (o.structure) continue;
      const ox = Math.floor(o.x / TS), oy = Math.floor((o.y - 1) / TS);
      if (ox < x0 || ox > x1 || oy < y0 || oy > ty) continue;
      if (world.isGone(o) || (world.isDepleted(o) && !o.rectCut)) continue;
      return { ok: false, reason: 'occupied' };
    }
    const r = { x: x0 * TS, y: y0 * TS, w: (x1 - x0 + 1) * TS, h: (ty - y0 + 1) * TS };
    for (const id in state.players) {
      const q = state.players[id];
      if (!I.here(state, q)) continue;
      if (q.x + q.hw > r.x && q.x - q.hw < r.x + r.w && q.y > r.y && q.y - 2 * q.hh < r.y + r.h) return { ok: false, reason: 'player' };
    }
    return { ok: true };
  }

  /** Chantier ou maison dont l'empreinte couvre cette case (pour viser n'importe quel point du chantier). */
  function footAt(world, tx, ty) {
    for (const o of world.structures) if (o.def.footprint && Math.abs(tx - o.tx) <= (H.FOOT[0] - 1) / 2 && ty <= o.ty && ty > o.ty - H.FOOT[1]) return o;
    return null;
  }

  // ---------- chantier ----------
  function placeSite(state, p, slotIndex, tx, ty, ev) {
    const slot = p.inv.slots[slotIndex], a = slot && decode(slot.id);
    if (!a) return { ok: false, reason: 'item' };
    const o = state.world.addStructure('house_site', tx, ty, { plan: a.id, got: [0, 0, 0] });
    p.inv.take(slotIndex, 1);
    ev.push({ type: 'place', pid: p.id, otype: 'house_site', x: o.x, y: o.y - 4 });
    ev.push({ type: 'msg', pid: p.id, text: 'Chantier ouvert : approche-toi et appuie sur F pour apporter les matériaux.' });
    return { ok: true, obj: o };
  }

  function takeItems(inv, id, qty) {
    let left = qty;
    for (let i = inv.size - 1; i >= 0 && left > 0; i--) { const s = inv.slots[i]; if (s && s.id === id) left -= inv.take(i, left); } // le sac d'abord, la barre rapide ensuite
    return qty - left;
  }
  function itemName(id) { return I.ITEMS[id] ? I.ITEMS[id].name : id; }
  const LAB = ['murs', 'toit', 'intérieur'];
  function progressText(a, got) { return a.need.map(function (nd, i) { return LAB[i] + ' ' + got[i] + '/' + nd.qty; }).join(' · '); }

  /** E sur le chantier : dépose tout ce qui manque et que le sac contient ; la maison se dresse quand tout est là. */
  function siteInteract(state, p, o, ev) {
    const d = o.data, a = d && decode(d.plan);
    if (!a) { ev.push({ type: 'msg', pid: p.id, text: 'Ce chantier est abandonné.' }); return; }
    let given = 0;
    a.need.forEach(function (nd, i) { const want = nd.qty - d.got[i]; if (want > 0) { const t = takeItems(p.inv, nd.id, Math.min(want, p.inv.count(nd.id))); d.got[i] += t; given += t; } });
    if (given) p.inv.rev++;
    if (a.need.every(function (nd, i) { return d.got[i] >= nd.qty; })) { finishSite(state, p, o, a, ev); return; }
    if (given) { ev.push({ type: 'houseDeposit', pid: p.id, x: o.x, y: o.y - 8 }); ev.push({ type: 'msg', pid: p.id, text: 'Matériaux déposés. Chantier : ' + progressText(a, d.got) + '.' }); return; }
    const miss = a.need.map(function (nd, i) { return nd.qty - d.got[i] > 0 ? (nd.qty - d.got[i]) + ' × ' + itemName(nd.id) : null; }).filter(Boolean);
    ev.push({ type: 'say', pid: p.id, title: 'Chantier — ' + a.name, text: 'Il manque encore : ' + miss.join(', ') + '. (' + progressText(a, d.got) + ')' });
  }

  function finishSite(state, p, o, a, ev) {
    const world = state.world, flags = state.progress.flags, tx = o.tx, ty = o.ty;
    const hs = flags.houses = flags.houses && typeof flags.houses === 'object' ? flags.houses : {};
    const n = (flags.houseSeq = (flags.houseSeq | 0) + 1);
    hs[n] = { p: a.id, at: state.dim || 'home', tx: tx, ty: ty };
    world.removeStructure(o);
    const h = world.addStructure('house_home', tx, ty, { n: n, plan: a.id });
    p.stats.houses_built = (p.stats.houses_built | 0) + 1;
    ev.push({ type: 'place', pid: p.id, otype: 'house_home', x: h.x, y: h.y - 20 });
    ev.push({ type: 'houseDone', pid: p.id, x: h.x, y: h.y - 20 });
    ev.push({ type: 'msg', pid: p.id, text: 'La maison est terminée ! Entre par la porte (F).' });
  }

  /** Démonter un chantier : le plan et les matériaux déjà apportés reviennent au joueur. */
  function removeSite(state, p, o, ev) {
    const d = o.data, a = d && decode(d.plan), world = state.world;
    if (a) a.need.forEach(function (nd, i) { if (d.got[i] > 0) I.house.giveBack(world, p, nd.id, d.got[i], o); });
    world.removeStructure(o);
    if (a) I.house.giveBack(world, p, a.id, 1, o);
    ev.push({ type: 'remove', pid: p.id, otype: 'house_site', x: o.x, y: o.y - 4 });
    return { ok: true };
  }

  // ---------- entrer / sortir ----------
  function enter(state, p, o, ev) {
    const n = o.data && o.data.n, h = n && state.progress.flags.houses && state.progress.flags.houses[n];
    if (!h) { ev.push({ type: 'msg', pid: p.id, text: 'La porte est condamnée.' }); return; }
    if (I.dimension.go(state, p, 'h:' + n, ev)) ev.push({ type: 'msg', pid: p.id, text: 'Tu entres dans la maison…' });
  }
  function numberOf(world) { return world && world.house ? parseInt(world.id.slice(2), 10) : 0; }
  function exit(state, p, ev) {
    const w = state.world;
    if (w.town !== undefined) { const th = I.town.HOUSES[w.town]; I.dimension.go(state, p, 'home', ev, { x: th.tx * TS + 8, y: th.ty * TS + 16 + 16 }); return; } // maison de La Ville : on ressort devant sa porte
    const h = w.house && state.progress.flags.houses && state.progress.flags.houses[numberOf(w)];
    const at = h ? { x: h.tx * TS + 8, y: h.ty * TS + 16 + 16 } : null;
    I.dimension.go(state, p, h ? h.at : 'home', ev, at);
  }
  /** Plan de la maison 'h:<n>' (ou null si le plan est introuvable : on prend alors un plan par défaut). */
  function planOfDim(progress, dim) {
    const n = parseInt(String(dim).slice(2), 10), hs = progress && progress.flags && progress.flags.houses, h = hs && hs[n];
    return h && typeof h.p === 'string' ? h.p : null;
  }

  // ---------- données des structures (sauvegarde) ----------
  function serializeData(o) {
    const d = o.data; if (!d) return null;
    return o.type === 'house_site' ? { plan: d.plan, got: d.got } : { n: d.n, plan: d.plan };
  }
  function restoreData(type, raw) {
    if (!raw || typeof raw !== 'object') return type === 'house_site' ? { plan: defaultPlan(), got: [0, 0, 0] } : { n: 0, plan: defaultPlan() };
    const plan = decode(raw.plan) ? raw.plan : defaultPlan();
    if (type === 'house_site') {
      const a = decode(plan), got = Array.isArray(raw.got) ? raw.got : [];
      return { plan: plan, got: [0, 1, 2].map(function (i) { return Math.max(0, Math.min(a.need[i].qty, isFinite(got[i]) ? Math.floor(got[i]) : 0)); }) };
    }
    return { n: Number.isInteger(raw.n) && raw.n > 0 ? raw.n : 0, plan: plan };
  }

  I.houses = {
    PREFIX: PREFIX, matOk: matOk, rgbOf: rgbOf, matName: matName, pack: pack, unpack: unpack, cellInfo: cellInfo, analyze: analyze, decode: decode, defaultPlan: defaultPlan, itemOf: itemOf, craft: craft,
    footprintCheck: footprintCheck, footAt: footAt, placeSite: placeSite, siteInteract: siteInteract, removeSite: removeSite, enter: enter, exit: exit, numberOf: numberOf, planOfDim: planOfDim,
    serializeData: serializeData, restoreData: restoreData, progressText: progressText,
  };
})((window.Iles = window.Iles || {}));
