/*
 * COMPAGNONS : on apprivoise une créature passive en lui donnant 3 fois sa friandise (E, friandise en main, à côté d'elle). Elle rejoint alors
 * le joueur (jusqu'à 3), le suit partout (dimensions, donjons, ville, maisons) et lui donne un petit bonus selon l'espèce.
 *   p.stats.pets = [{ seed, sp, v, day }]   (sauvegardé et synchronisé comme le reste de p.stats)
 * La simulation (apprivoisement, bonus) est côté hôte ; le suivi à l'écran est purement visuel et calculé par chaque client (renderer).
 */
(function (I) {
  const FOODS = ['berries', 'mushroom', 'fiber'], NEED = 3, MAX = 3, RANGE = 28;
  const PERKS = [
    { id: 'swift', name: 'Vif', desc: '+6 % de vitesse' },
    { id: 'tough', name: 'Robuste', desc: '−8 % de dégâts subis' },
    { id: 'heal', name: 'Soigneur', desc: 'Régénère doucement ta vie' },
    { id: 'fierce', name: 'Féroce', desc: '+8 % de dégâts' },
  ];
  const SYL = ['pi', 'mu', 'lo', 'fa', 'ti', 'bo', 'ru', 'ne', 'ka', 'su', 'wi', 'do', 'mi', 'zo', 'la', 'ke'];
  const hash = function (seed, sp) { return Math.abs(((seed | 0) * 2654435761 + (sp + 1) * 40503) | 0); };
  const foodOf = function (seed, sp) { return FOODS[hash(seed, sp + 7) % FOODS.length]; };
  const perkOf = function (seed, sp) { return PERKS[(hash(seed, sp + 3) >> 3) % PERKS.length]; };
  const nameOf = function (seed, sp) {
    try { const n = I.creatureGen.species(I.dimgen.describe(seed), sp).name; if (n) return n; } catch (e) { /* nom de secours */ }
    const h = hash(seed, sp); return (SYL[h % 16] + SYL[(h >> 4) % 16] + SYL[(h >> 8) % 16]).replace(/^./, function (c) { return c.toUpperCase(); });
  };
  const list = function (p) { return p && p.stats && Array.isArray(p.stats.pets) ? p.stats.pets : []; };
  const count = function (p, id) { let n = 0; for (const q of list(p)) if (perkOf(q.seed, q.sp).id === id) n++; return n; };
  const msg = function (ev, p, text) { ev.push({ type: 'msg', pid: p.id, text: text }); };
  const fname = function (id) { return I.ITEMS[id] ? I.ITEMS[id].name.toLowerCase() : id; };

  /** Créature passive la plus proche à portée (ou null). */
  function near(state, p) {
    const world = state.world, L = world.creatures; if (!L || !L.length || !world.D) return null;
    let cr = null, best = RANGE;
    for (const c of L) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < best) { best = d; cr = c; } }
    return cr ? { cr: cr, d: best } : null;
  }
  /** Texte de l'invite affichée près d'une créature (null s'il n'y en a pas). */
  function prompt(state, p) {
    const n = near(state, p); if (!n) return null;
    const sel = p.inv.slots[p.sel];
    return sel && FOODS.indexOf(sel.id) >= 0 ? 'Donner ' + fname(sel.id) : 'Observer';
  }

  /** E à côté d'une créature (hôte) : renvoie true si l'action a été prise en charge. */
  function feed(state, p, ev, o) {
    const world = state.world, L = world.creatures, n = near(state, p); if (!n) return false;
    const cr = n.cr, best = n.d;
    if (o) { const c = o.def && o.def.center ? [o.x + o.def.center[0], o.y + o.def.center[1]] : [o.x, o.y]; if (Math.hypot(c[0] - p.x, c[1] - p.y) <= best) return false; } // l'objet est plus proche
    const seed = world.D.seed, name = nameOf(seed, cr.sp), fav = foodOf(seed, cr.sp), sel = p.inv.slots[p.sel];
    cr.calm = 20; cr.flee = 0;
    if (!sel || sel.id !== fav) { if (!cr.hinted) { cr.hinted = true; msg(ev, p, name + ' aimerait ' + fname(fav) + '. Tiens-en en main et appuie sur F près d’elle.'); } return true; }
    if (list(p).length >= MAX) { msg(ev, p, 'Tu as déjà ' + MAX + ' compagnons. Relâche-en un dans le Codex (K).'); return true; }
    p.inv.take(p.sel, 1); cr.aff = (cr.aff | 0) + 1;
    if (cr.aff < NEED) { msg(ev, p, name + ' apprécie ! (' + cr.aff + '/' + NEED + ')'); return true; }
    const i = L.indexOf(cr); if (i >= 0) L.splice(i, 1);
    if (!Array.isArray(p.stats.pets)) p.stats.pets = [];
    p.stats.pets.push({ seed: seed, sp: cr.sp, v: cr.v, day: I.timeutil.day(state.time.minutes) });
    p.inv.rev = (p.inv.rev | 0) + 1; // pour que les invités reçoivent la nouvelle liste
    ev.push({ type: 'tamed', pid: p.id, x: cr.x, y: cr.y });
    msg(ev, p, name + ' te suit désormais ! (' + perkOf(seed, cr.sp).name + ' : ' + perkOf(seed, cr.sp).desc + ')');
    return true;
  }

  function release(state, p, i) {
    const a = list(p); if (!(i >= 0 && i < a.length)) return false;
    a.splice(i, 1); p.inv.rev = (p.inv.rev | 0) + 1; return true;
  }

  I.pets = {
    MAX: MAX, NEED: NEED, PERKS: PERKS, foodOf: foodOf, perkOf: perkOf, near: near, prompt: prompt, nameOf: nameOf, list: list, feed: feed, release: release,
    speedMul: function (p) { return 1 + 0.06 * count(p, 'swift'); },
    takenMul: function (p) { return Math.pow(0.92, count(p, 'tough')); },
    dmgMul: function (p) { return 1 + 0.08 * count(p, 'fierce'); },
    regen: function (p) { return 0.3 * count(p, 'heal'); },
  };
})((window.Iles = window.Iles || {}));
