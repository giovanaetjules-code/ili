/*
 * Constructions qui contiennent des objets : coffre (20 cases) et four (entrée, combustible, sortie).
 * Fonctions pures sur (monde, joueur, construction) : rien ne dépend de l'interface.
 */
(function (I) {
  const CHEST_SIZE = 20;
  const SUPER_SIZE = 60; // le super-coffre : trie ce qu'il contient par type ; il n'accepte que les objets de SA couleur (sans couleur : les objets sans couleur)
  const MAX_LINKS = 12; // coffres reliés à un relais lunaire
  const chestLike = function (type) { return type === 'chest' || type === 'super_chest'; };
  const sizeOf = function (type) { return type === 'super_chest' ? SUPER_SIZE : CHEST_SIZE; };
  const REACH = 80;
  // combustible -> secondes de chauffe ; fonte : minerai -> lingot
  const FUEL = { wood: 20, stick: 8, plank: 10, coal: 40, bamboo: 6 };
  const SMELT = {
    copper_ore: { need: 2, out: 'copper_bar', time: 6 }, iron_ore: { need: 2, out: 'iron_bar', time: 8 },
    silver_ore: { need: 2, out: 'silver_bar', time: 8 }, gold_ore: { need: 3, out: 'gold_bar', time: 10 },
  };
  I.ORES.forEach(function (o) { SMELT[o.id + '_ore'] = { need: o.need, out: o.id + '_bar', time: o.time }; });
  /** Fonte / combustible d'un objet, couleur comprise : un minerai jaune donne un lingot jaune. */
  function smeltOf(id) {
    const s = I.mat.split(id), sm = SMELT[s.base];
    return sm ? { need: sm.need, time: sm.time, out: I.mat.id(sm.out, s.c) } : null;
  }
  function fuelOf(id) { return FUEL[I.mat.split(id).base] || 0; }

  function newData(type) {
    if (chestLike(type)) return { inv: new I.Inventory(sizeOf(type)) };
    if (type === 'furnace') return { input: null, fuel: null, output: null, burn: 0, progress: 0, lit: false };
    if (type === 'moon_relay') return { links: [] };
    if (type === 'plot') return { crop: null, t0: 0 };
    if (type === 'frame') return { fish: null };
    if (type === 'barn') return I.barn.newData(0);
    if (I.BOAT && I.BOAT.KINDS[type]) return { hp: I.BOAT.KINDS[type].hp }; // coque d'un bateau à quai
    return null;
  }
  function stack(s) { const id = s && I.legacyId(s.id); return id && I.ITEMS[id] && s.qty > 0 ? { id: id, qty: Math.min(99, Math.floor(s.qty)) } : null; }

  function serializeData(o) {
    if (o.type === 'house_site' || o.type === 'house_home') return I.houses.serializeData(o);
    const d = o.data;
    if (!d) return null;
    if (chestLike(o.type)) return { inv: d.inv.toJSON() };
    if (o.type === 'furnace') return { input: d.input, fuel: d.fuel, output: d.output, burn: d.burn, progress: d.progress };
    if (o.type === 'moon_relay') return { links: d.links.slice() };
    if (o.type === 'plot') return { crop: d.crop || null, t0: d.t0, f: d.f ? 1 : 0 };
    if (o.type === 'frame') return { fish: d.fish || null };
    if (o.type === 'barn') return I.barn.serialize(d);
    if (I.BOAT && I.BOAT.KINDS[o.type]) return { hp: Math.round(d.hp * 10) / 10 };
    return null;
  }
  function restoreData(type, raw) {
    if (type === 'house_site' || type === 'house_home') return I.houses.restoreData(type, raw);
    const d = newData(type);
    if (!d || !raw || typeof raw !== 'object') return d;
    if (chestLike(type)) { d.inv = I.Inventory.fromJSON(raw.inv, sizeOf(type)); if (type === 'super_chest') sortInv(d.inv); }
    if (type === 'moon_relay' && Array.isArray(raw.links)) d.links = raw.links.filter(function (x) { return typeof x === 'string'; }).slice(0, MAX_LINKS);
    if (type === 'frame') { d.fish = I.FISH.parse(raw.fish) ? raw.fish : null; }
    if (I.BOAT && I.BOAT.KINDS[type] && isFinite(raw.hp)) d.hp = Math.max(1, Math.min(I.BOAT.KINDS[type].hp, raw.hp));
    if (type === 'plot') { if (raw.crop && I.CROPS[raw.crop] && isFinite(raw.t0)) { d.crop = raw.crop; d.t0 = raw.t0; d.f = raw.f ? 1 : 0; } }
    if (type === 'barn') return I.barn.restore(raw, 0);
    if (type === 'furnace') {
      d.input = stack(raw.input); d.fuel = stack(raw.fuel); d.output = stack(raw.output);
      d.burn = isFinite(raw.burn) ? Math.max(0, raw.burn) : 0; d.progress = isFinite(raw.progress) ? Math.max(0, raw.progress) : 0;
    }
    return d;
  }

  // ---------- fonte ----------
  function tickFurnace(d, dt) {
    const sm = d.input && smeltOf(d.input.id);
    const room = sm && (!d.output || (d.output.id === sm.out && d.output.qty < 99));
    if (!(sm && d.input.qty >= sm.need && room)) { d.progress = 0; d.lit = false; return; }
    if (d.burn <= 0) {
      if (d.fuel && fuelOf(d.fuel.id)) {
        d.burn = fuelOf(d.fuel.id); d.fuel.qty -= 1;
        if (d.fuel.qty <= 0) d.fuel = null;
      } else { d.lit = false; return; } // plus de combustible : la fonte attend
    }
    d.lit = true; d.burn -= dt; d.progress += dt;
    if (d.progress >= sm.time) {
      d.progress = 0;
      d.input.qty -= sm.need;
      if (d.input.qty <= 0) d.input = null;
      if (d.output) d.output.qty += 1; else d.output = { id: sm.out, qty: 1 };
    }
  }
  function tick(world, dt) {
    for (const o of world.structures) if (o.type === 'furnace' && o.data) tickFurnace(o.data, dt);
  }

  // ---------- super-coffre : couleur et tri ----------
  /** Le coffre accepte-t-il cet objet ? Un super-coffre n'accepte que les objets de SA couleur (rouge : rien que du rouge) ; sans couleur, seulement les objets sans couleur. */
  function accepts(o, id) { return o.type !== 'super_chest' || I.mat.split(id).c === (o.c | 0); }
  /** Types d'objets, dans l'ordre du rangement (le super-coffre les range dans cet ordre, de haut en bas). */
  const CATS = [['furniture', 'Meubles'], ['food', 'Nourriture'], ['tool', 'Outils'], ['weapon', 'Armes'], ['armor', 'Armures'], ['seed', 'Graines'], ['ore', 'Minerais et lingots'], ['mat', 'Matériaux'], ['other', 'Divers']];
  const CAT_INDEX = {}; CATS.forEach(function (c, i) { CAT_INDEX[c[0]] = i; });
  function catOf(id) {
    const d = I.ITEMS[id]; if (!d) return 'other';
    if (id.indexOf('wp:') === 0) return 'weapon';
    if (d.tool || d.rod) return 'tool';
    if (d.armor) return 'armor';
    const base = I.mat.split(id).base, f = I.FOOD && I.FOOD[base];
    if ((I.cooking && I.cooking.dish(id)) || (f && !f.noEat)) return 'food';
    if (d.seed) return 'seed';
    if (d.place) return 'furniture';
    if (/_(ore|bar)$/.test(base)) return 'ore';
    if (d.artifact || d.stone || d.rare) return 'other';
    return 'mat';
  }
  function rankOf(id) { return CAT_INDEX[catOf(id)]; }
  /** Fusionne les piles puis range : type (meubles, nourriture, outils…), ordre du catalogue, nom. Les objets hors catalogue (armes, plats) suivent par nom. */
  function sortInv(inv) {
    const tot = {}, ids = [];
    inv.slots.forEach(function (s) { if (s) { if (!tot[s.id]) { tot[s.id] = 0; ids.push(s.id); } tot[s.id] += s.qty; } });
    const pos = {}; I.ITEM_ORDER.forEach(function (id, i) { pos[id] = i; });
    ids.sort(function (a, b) {
      const ra = rankOf(a), rb = rankOf(b); if (ra !== rb) return ra - rb;
      const pa = pos[a] === undefined ? 1e9 : pos[a], pb = pos[b] === undefined ? 1e9 : pos[b];
      if (pa !== pb) return pa - pb;
      return I.ITEMS[a].name.localeCompare(I.ITEMS[b].name) || (a < b ? -1 : 1);
    });
    inv.slots.fill(null); let k = 0;
    for (const id of ids) {
      let left = tot[id]; const max = inv.stackMax(id);
      while (left > 0 && k < inv.size) { const n = Math.min(max, left); inv.slots[k++] = { id: id, qty: n }; left -= n; }
    }
    inv.rev++;
  }

  // ---------- relais lunaire : envoie chaque objet au super-coffre relié de sa couleur, où qu'il soit dans le monde ----------
  /** Coffres reliés encore présents (les liens vers un coffre ramassé ou détruit disparaissent). */
  function linked(world, o) {
    const out = [], keep = [];
    o.data.links.forEach(function (id) { const c = world.byId.get(id); if (c && c.type === 'super_chest' && c.data) { out.push(c); keep.push(id); } });
    o.data.links = keep;
    return out;
  }
  function colorName(id) { const c = I.mat.split(id).c; return c ? I.COLORS[c - 1].name.toLowerCase() : 'sans couleur'; }
  function relayPut(world, p, o, i) {
    if (!near(p, o)) return { ok: false, reason: 'far' };
    const s = p.inv.slots[i];
    if (!s) return { ok: false, reason: 'empty' };
    if (s.k) return { ok: false, reason: 'packed' };
    const cands = linked(world, o).filter(function (c) { return accepts(c, s.id); });
    if (!cands.length) return { ok: false, reason: 'noTarget', color: colorName(s.id) };
    let left = s.qty;
    for (const c of cands) {
      if (left <= 0) break;
      const before = left; left = c.data.inv.add(s.id, left);
      if (left < before) sortInv(c.data.inv);
    }
    if (left === s.qty) return { ok: false, reason: 'full' };
    const moved = s.qty - left; s.qty = left; if (left <= 0) p.inv.slots[i] = null; p.inv.rev++;
    return { ok: true, moved: moved };
  }
  /** Relie / délie un super-coffre du monde (depuis l'écran du relais, donc près de lui). */
  function toggleLink(world, p, o, chestId) {
    if (!near(p, o)) return { ok: false, reason: 'far' };
    const c = world.byId.get(String(chestId));
    if (!c || c.type !== 'super_chest') return { ok: false, reason: 'badItem' };
    const L = o.data.links, k = L.indexOf(c.id);
    if (k >= 0) { L.splice(k, 1); return { ok: true, linked: false }; }
    if (L.length >= MAX_LINKS) return { ok: false, reason: 'maxLinks' };
    L.push(c.id); return { ok: true, linked: true };
  }

  // ---------- transferts ----------
  function near(p, o) { return Math.hypot(p.x - o.x, (p.y - 6) - (o.y - 6)) <= REACH; }

  /** Joueur -> conteneur : déplace toute la pile de la case `i` du sac. */
  function put(p, o, i, world) {
    { const bs = p.inv.slots[i]; if (bs && I.ITEMS[bs.id] && I.ITEMS[bs.id].bound) return { ok: false, reason: 'bound' }; } // objet lié (clé du collectionneur) : ne se range pas
    if (o.type === 'moon_relay') return world ? relayPut(world, p, o, i) : { ok: false, reason: 'badItem' };
    if (!near(p, o)) return { ok: false, reason: 'far' };
    const s = p.inv.slots[i];
    if (!s) return { ok: false, reason: 'empty' };
    if (s.k) return { ok: false, reason: 'packed' };
    const d = o.data;
    if (chestLike(o.type)) {
      if (!accepts(o, s.id)) return { ok: false, reason: 'color', color: I.COLORS[(o.c | 0) - 1].name.toLowerCase() };
      const left = d.inv.add(s.id, s.qty);
      if (left === s.qty) return { ok: false, reason: 'full' };
      s.qty = left; if (left <= 0) p.inv.slots[i] = null; p.inv.rev++;
      if (o.type === 'super_chest') sortInv(d.inv);
      return { ok: true };
    }
    const slot = smeltOf(s.id) ? 'input' : fuelOf(s.id) ? 'fuel' : null;
    if (!slot) return { ok: false, reason: 'badItem' };
    const cur = d[slot];
    if (cur && cur.id !== s.id) return { ok: false, reason: 'occupied' };
    const n = Math.min(s.qty, 99 - (cur ? cur.qty : 0));
    if (n <= 0) return { ok: false, reason: 'full' };
    d[slot] = { id: s.id, qty: (cur ? cur.qty : 0) + n };
    s.qty -= n; if (s.qty <= 0) p.inv.slots[i] = null; p.inv.rev++;
    return { ok: true };
  }

  /** Conteneur -> joueur : `where` = index (coffre) ou 'input' | 'fuel' | 'output' (four). */
  function take(p, o, where) {
    if (!near(p, o)) return { ok: false, reason: 'far' };
    if (o.type === 'moon_relay') return { ok: false, reason: 'empty' };
    const d = o.data;
    if (chestLike(o.type)) {
      const s = d.inv.slots[where];
      if (!s) return { ok: false, reason: 'empty' };
      const left = p.inv.add(s.id, s.qty);
      if (left === s.qty) return { ok: false, reason: 'invFull' };
      s.qty = left; if (left <= 0) d.inv.slots[where] = null; d.inv.rev++;
      if (o.type === 'super_chest') sortInv(d.inv);
      return { ok: true };
    }
    const s = d[where];
    if (!s) return { ok: false, reason: 'empty' };
    const left = p.inv.add(s.id, s.qty);
    if (left === s.qty) return { ok: false, reason: 'invFull' };
    if (left <= 0) d[where] = null; else s.qty = left;
    if (where === 'input') d.progress = 0;
    return { ok: true };
  }

  function isEmpty(o) {
    const d = o.data;
    if (!d) return true;
    if (chestLike(o.type)) return d.inv.slots.every(function (s) { return !s; });
    if (o.type === 'furnace') return !d.input && !d.fuel && !d.output;
    return true;
  }

  I.containers = { MAX_LINKS: MAX_LINKS, CATS: CATS, catOf: catOf, linked: linked, toggleLink: toggleLink, FUEL: FUEL, SMELT: SMELT, smeltOf: smeltOf, fuelOf: fuelOf, CHEST_SIZE: CHEST_SIZE, SUPER_SIZE: SUPER_SIZE, chestLike: chestLike, accepts: accepts, sortInv: sortInv, newData: newData, serializeData: serializeData, restoreData: restoreData, tick: tick, tickFurnace: tickFurnace, put: put, take: take, isEmpty: isEmpty };
})((window.Iles = window.Iles || {}));
