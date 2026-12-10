/*
 * L'ÉTABLE : abrite des compagnons apprivoisés (jusqu'à FARM.MAX_ANIMALS), les nourrit via l'auge et produit œufs / lait / laine / fumier.
 * Donnée de l'objet : { animals:[{seed,sp,v,hap}], feed, stock:{egg,milk,wool,manure}, day }  (day = dernier jour de jeu traité).
 * Tout est calculé côté hôte, une fois par jour de jeu (avec rattrapage de 3 jours au plus quand le monde a dormi) ; les invités reçoivent
 * la donnée avec le monde. Commandes : { t:'barn', id, a:'put'|'take'|'feed'|'collect', i, n }.
 */
(function (I) {
  const F = I.FARM;
  const BAD = { ok: false, reason: 'bad' };
  const hash = function (seed, sp) { return Math.abs(((seed | 0) * 2654435761 + (sp + 1) * 40503 + 17) | 0); };
  const dayOf = function (state) { return Math.floor(state.time.minutes / I.config.DAY_MINUTES); };
  const msg = function (ev, p, text) { ev.push({ type: 'msg', pid: p.id, text: text }); };

  function newData(day) { return { animals: [], feed: 0, stock: { egg: 0, milk: 0, wool: 0, manure: 0 }, day: day | 0 }; }

  /** Plan de corps de l'espèce (quad, biped, blob, serpent, bug). */
  function planOf(seed, sp) { try { return I.creatureGen.species(I.dimgen.describe(seed), sp).plan; } catch (e) { return 'quad'; } }
  /** Ce que donne une espèce : œuf, lait ou laine. */
  function productOf(seed, sp) {
    const pl = planOf(seed, sp), h = hash(seed, sp) >> 2;
    if (pl === 'biped' || pl === 'serpent') return 'egg';
    if (pl === 'blob') return 'milk';
    if (pl === 'bug') return 'wool';
    return h % 2 ? 'milk' : 'wool'; // quadrupède
  }
  const clean = function (a) {
    const seed = a && isFinite(a.seed) ? a.seed | 0 : null, sp = a && isFinite(a.sp) ? a.sp | 0 : null;
    if (seed === null || sp === null || sp < 0 || sp > 99) return null;
    return { seed: seed, sp: sp, v: isFinite(a.v) ? a.v | 0 : 0, hap: Math.max(0, Math.min(F.HAPPY_MAX, a.hap | 0)) };
  };
  function restore(raw, day) {
    const d = newData(day);
    if (!raw || typeof raw !== 'object') return d;
    if (Array.isArray(raw.animals)) for (const a of raw.animals) { const c = clean(a); if (c && d.animals.length < F.MAX_ANIMALS) d.animals.push(c); }
    d.feed = Math.max(0, Math.min(F.FEED_CAP, raw.feed | 0));
    if (raw.stock) for (const k in d.stock) d.stock[k] = Math.max(0, Math.min(F.STOCK_CAP, raw.stock[k] | 0));
    d.day = isFinite(raw.day) ? Math.max(0, raw.day | 0) : day | 0;
    return d;
  }
  function serialize(d) { return { animals: d.animals.map(function (a) { return { seed: a.seed, sp: a.sp, v: a.v, hap: a.hap }; }), feed: d.feed, stock: Object.assign({}, d.stock), day: d.day }; }

  /** Ration d'un aliment : foin, fibre, ou légume / fruit / céréale / herbe. 0 si l'animal n'en veut pas. */
  function rationOf(id) {
    if (id === 'hay') return F.HAY_RATIONS;
    if (id === 'fiber') return 1;
    const f = I.FOOD && I.FOOD[id];
    if (f && !f.noEat && (f.cat === 'veg' || f.cat === 'grain' || f.cat === 'fruit' || f.cat === 'herb')) return 1;
    return 0;
  }
  /** Production par jour pour un bonheur donné : 1, 2 puis 3. */
  const yieldOf = function (hap) { return 1 + (hap >= F.HAPPY[0] ? 1 : 0) + (hap >= F.HAPPY[1] ? 1 : 0); };

  /** Un jour passe : chaque animal mange (ou non), produit, et peut laisser du fumier. Renvoie le nombre de produits ajoutés. */
  function dayPass(d) {
    let made = 0;
    for (const a of d.animals) {
      if (d.feed > 0) {
        d.feed--; a.hap = Math.min(F.HAPPY_MAX, a.hap + 1);
        const k = productOf(a.seed, a.sp), n = yieldOf(a.hap);
        const room = F.STOCK_CAP - d.stock[k], add = Math.min(room, n); if (add > 0) { d.stock[k] += add; made += add; }
        if (Math.random() < F.MANURE_CHANCE && d.stock.manure < F.STOCK_CAP) { d.stock.manure++; made++; }
      } else a.hap = Math.max(0, a.hap - 1);
    }
    return made;
  }
  /** Chaque seconde (hôte) : traite les jours écoulés dans tous les monde-objets. */
  function tick(state, dt) {
    const world = state.world; if (!world || !world.structures) return;
    const today = dayOf(state);
    for (const o of world.structures) {
      if (o.type !== 'barn' || !o.data) continue;
      const d = o.data;
      if (d.day >= today) continue;
      let n = Math.min(3, today - d.day); d.day = today;
      if (!d.animals.length) continue;
      while (n-- > 0) dayPass(d);
    }
  }

  const total = function (d) { return d.stock.egg + d.stock.milk + d.stock.wool + d.stock.manure; };
  const barnOf = function (state, p, id) {
    const o = state.world.byId.get(String(id));
    if (!o || o.type !== 'barn' || !o.data) return null;
    if (Math.hypot(p.x - o.x, p.y - o.y) > F.REACH) return { far: true };
    return o;
  };

  /** Commandes du joueur (hôte, solo, invité via l'hôte). */
  function run(state, p, cmd, ev) {
    const o = barnOf(state, p, cmd.id);
    if (!o) return BAD;
    if (o.far) return { ok: false, reason: 'far' };
    const d = o.data, inv = p.inv;
    if (cmd.a === 'put') { // installer un compagnon
      const pets = I.pets.list(p), i = cmd.i | 0;
      if (!(i >= 0 && i < pets.length)) return BAD;
      if (d.animals.length >= F.MAX_ANIMALS) return { ok: false, reason: 'full' };
      const q = pets[i]; pets.splice(i, 1);
      d.animals.push({ seed: q.seed, sp: q.sp, v: q.v | 0, hap: 2 }); inv.rev = (inv.rev | 0) + 1;
      p.stats.barned = (p.stats.barned | 0) + 1;
      msg(ev, p, I.pets.nameOf(q.seed, q.sp) + ' s’installe à l’étable.');
      return { ok: true };
    }
    if (cmd.a === 'take') { // reprendre un compagnon
      const i = cmd.i | 0, a = d.animals[i];
      if (!a) return BAD;
      const pets = I.pets.list(p); if (pets.length >= I.pets.MAX) return { ok: false, reason: 'pets' };
      if (!Array.isArray(p.stats.pets)) p.stats.pets = [];
      d.animals.splice(i, 1); p.stats.pets.push({ seed: a.seed, sp: a.sp, v: a.v, day: I.timeutil.day(state.time.minutes) }); inv.rev = (inv.rev | 0) + 1;
      return { ok: true };
    }
    if (cmd.a === 'feed') { // verser la pile du sac dans l'auge (n rations au plus)
      const i = cmd.i | 0; if (!(i >= 0 && i < inv.size)) return BAD;
      const s = inv.slots[i], r = s && rationOf(s.id); if (!r) return { ok: false, reason: 'food' };
      if (d.feed >= F.FEED_CAP) return { ok: false, reason: 'trough' };
      let n = Math.min(s.qty, Math.max(1, cmd.n | 0 || 1), Math.floor((F.FEED_CAP - d.feed) / r)); if (n < 1) n = 1;
      const put = Math.min(n, s.qty); inv.take(i, put); d.feed = Math.min(F.FEED_CAP, d.feed + put * r);
      return { ok: true };
    }
    if (cmd.a === 'collect') { // récupérer les produits (tout, ou une sorte)
      const kinds = cmd.k && d.stock[cmd.k] !== undefined ? [cmd.k] : Object.keys(d.stock);
      let got = 0, full = false;
      for (const k of kinds) {
        const n = d.stock[k]; if (!(n > 0)) continue;
        const left = inv.add(k, n); got += n - left; d.stock[k] = left; if (left) full = true;
      }
      if (got) { p.stats.farmed = (p.stats.farmed | 0) + got; msg(ev, p, got + ' produit(s) récupéré(s).'); }
      return got ? { ok: true } : { ok: false, reason: full ? 'invFull' : 'empty' };
    }
    return BAD;
  }

  /** E sur l'étable : ouvre l'écran. */
  function open(state, p, o, ev) { ev.push({ type: 'openBarn', pid: p.id, id: o.id }); }

  I.barn = { newData: newData, restore: restore, serialize: serialize, tick: tick, run: run, open: open, productOf: productOf, planOf: planOf, rationOf: rationOf, yieldOf: yieldOf, dayPass: dayPass, total: total };
})((window.Iles = window.Iles || {}));
