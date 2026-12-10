/*
 * HISTOIRE (hôte) : l'état du scénario, ses étapes, ses déclencheurs, les PNJ, les gardiens. Le texte est dans content/story-data.js,
 * l'affichage (dialogues, voix) dans ui/story-ui.js. Tout part de `state.progress.flags.story` (sauvegardé et recopié chez les invités) :
 *   { on, step, keys[], portal, relics[], fed{}, seen{}, taken{perso->idJoueur}, mem, vk, astro, done, pend[] }
 * `on` faux (ou clé absente : anciennes parties, mode « bac à sable seul ») = aucune histoire : le jeu est exactement le bac à sable.
 * Événements émis (lus par main.js -> StoryUI) : scene {id, who}, bark {id, who}, choice {id, who, opts}.
 * Le bac à sable n'est jamais bloqué : l'histoire ne fait qu'ajouter des objectifs, des PNJ et des rencontres.
 */
(function (I) {
  const D = I.STORY, TS = I.config.TILE, CH = D.CH, GUARD = D.GUARD, ORDER = D.STEPS.map(function (s) { return s.id; });
  const OFFER = [
    { k: 'cu', label: 'Cuivre', item: 'copper_bar', n: 2, txt: '2 lingots de cuivre' },
    { k: 'wo', label: 'Bois', item: 'plank', n: 6, txt: '6 planches' },
    { k: 'st', label: 'Pierre', item: 'stone', n: 8, txt: '8 pierres' },
    { k: 'wa', label: 'Eau', item: 'shell', n: 4, txt: '4 coquillages (plage)' },
    { k: 'em', label: 'Braise', item: 'coal', n: 3, txt: '3 charbons' },
  ];
  const KILLS = 6, FOUR = ['calix', 'zephyrin', 'ysolde', 'oressa'];
  const HOME_NPC = { mara: [36, 27], eli: [38, 27], celestin: [40, 27], naia: [34, 27] };
  const HALL_NPC = { orrin: [21, 21], mara: [27, 24], eli: [22, 25], celestin: [26, 27], naia: [21, 23] };
  const PHASE = { cook: 'a', drawing: 'a', portal: 'a', hall: 'b', forge: 'b', press1: 'b', verdanse: 'b', return1: 'b', routes: 'c', obscurium: 'd', thane: 'd', ardane: 'd', finale: 'd', festin: 'd', free: 'e' };

  // objets : les PNJ sont des constructions (sauvegardées et recopiées chez les invités comme le reste), le dessin d'enfant et le gouvernail aussi
  CH.n && ['mara', 'eli', 'celestin', 'naia', 'orrin'].forEach(function (k) {
    I.OBJECTS['npc_' + k] = { kind: 'interact', structure: true, collider: [-5, -3, 10, 3], sprite: 'npc_' + k, center: [0, -8], interactR: 26, action: 'npc', label: 'Parler à ' + CH[k].name, shadow: 'small' };
  });
  I.OBJECTS.child_drawing = { kind: 'interact', structure: true, collider: [-7, -3, 14, 3], sprite: 'child_drawing', center: [0, -9], interactR: 24, action: 'drawing', label: 'Examiner le dessin d’enfant', shadow: 'small' };
  I.OBJECTS.rudder = { kind: 'interact', collider: [-10, -7, 20, 7], sprite: 'rudder', center: [0, 6], interactR: 26, action: 'redbutton', label: 'Tourner le gouvernail' };

  const st = function (state) { const f = state && state.progress && state.progress.flags.story; return f && f.on ? f : null; };
  const idx = function (id) { return ORDER.indexOf(id); };
  const game = function () { return I.story.game; };
  const present = function (state) { const a = []; for (const id in state.players) if (!state.players[id].away) a.push(state.players[id]); return a; };
  const inLobby = function (state) { return present(state).filter(function (p) { return p.dim === 'lobby'; }); };
  const ids = function (list) { return list.map(function (p) { return p.id; }); };
  const worldOf = function (state, dim) { return state.worlds[dim] || game()._worldOf(state, dim); };
  const evs = function () { return game().events; };

  function scene(state, id, who) { const s = st(state); if (!s || !D.SCENES[id]) return; s.seen[id] = 1; evs().push({ type: 'scene', id: id, who: who || ids(present(state)) }); }
  function bark(id, who) { if (D.SCENES[id]) evs().push({ type: 'bark', id: id, who: who }); }
  function msg(pid, text) { evs().push({ type: 'msg', pid: pid, text: text }); }
  function setStep(state, id) { const s = st(state); s.step = id; s.sig = null; }
  function removeItem(p, id, n) {
    let left = n; for (let i = 0; i < p.inv.slots.length && left > 0; i++) { const sl = p.inv.slots[i]; if (sl && sl.id === id) left -= p.inv.take(i, left); }
    return n - left;
  }
  function hasItemLike(p, prefix) { for (const sl of p.inv.slots) if (sl && sl.id.indexOf(prefix) === 0) return true; return false; }
  function dishSlot(p, kind) { for (let i = 0; i < p.inv.slots.length; i++) { const sl = p.inv.slots[i], d = sl && I.cooking.dish(sl.id); if (d && (!kind || d.k === kind)) return i; } return -1; }
  function estimate(id) { const sc = D.SCENES[id]; let t = 0; if (sc) for (const l of sc.lines) { const k = l.indexOf('|'), w = l.slice(0, k); if (w !== 'n' && w !== 't' && w !== 'fx') t += 1.2 + 0.055 * (l.length - k); } return Math.min(70, t); }

  // ---------- création, personnages ----------
  function init(state, mode) {
    state.progress.flags.story = mode === 'story'
      ? { on: true, step: 'prologue', keys: [], portal: false, relics: [], fed: {}, seen: {}, taken: {}, mem: 0, vk: 0, astro: false, done: false, pend: [] }
      : { on: false };
  }
  function needsChar(state, p) { const s = st(state); if (!s || !p) return false; for (const k in s.taken) if (s.taken[k] === p.id) return false; return true; }
  function setChar(state, p, c) {
    const s = st(state);
    if (!s || D.PLAYABLE.indexOf(c) < 0) return { ok: false, reason: 'bad' };
    if (s.taken[c] && s.taken[c] !== p.id && state.players[s.taken[c]]) return { ok: false, reason: 'taken' };
    for (const k in s.taken) if (s.taken[k] === p.id) delete s.taken[k];
    s.taken[c] = p.id; p.stats.char = c; p.av = I.avatar.sanitize(CH[c].av); s.sig = null;
    return { ok: true };
  }
  const takenSet = function (state) { const s = st(state), out = {}; if (s) for (const k in s.taken) if (state.players[s.taken[k]]) out[k] = 1; return out; };

  // ---------- PNJ et accessoires (construits / retirés selon l'étape ; reconstruits à chaque chargement) ----------
  function addOnce(world, type, tx, ty, id) { if (!world.byId.has(id)) world.addStructure(type, tx, ty, null, id); }
  function free(world, tx, ty) { // case libre la plus proche (terre ferme, sans construction)
    for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = tx + dx, y = ty + dy;
      if (world.isLand(x, y) && !world.structureAt(x, y)) return [x, y];
    }
    return [tx, ty];
  }
  function putNpcs(world, spots, who, taken) {
    for (const o of world.structures.slice()) if (o.type.indexOf('npc_') === 0) world.removeStructure(o);
    for (const k in spots) if (who.indexOf(k) >= 0 && !taken[k]) { const p = free(world, spots[k][0], spots[k][1]); world.addStructure('npc_' + k, p[0], p[1], null, 'npc_' + k); }
  }
  function ensure(state) {
    const s = st(state); if (!s) return;
    const taken = takenSet(state), sig = [s.step, s.done ? 1 : 0, s.astro ? 1 : 0, Object.keys(taken).sort().join('')].join(':');
    if (s.sig === sig) return; s.sig = sig;
    const home = worldOf(state, 'home'), hall = worldOf(state, 'lobby'), i = idx(s.step), four = ['mara', 'eli', 'celestin', 'naia'];
    if (i >= idx('wake')) { // le camp de l'île : four, table de cuisine, dessin d'enfant
      const sp = function (n, tx, ty, id) { const p = free(home, tx, ty); addOnce(home, n, p[0], p[1], id); };
      sp('furnace', 35, 25, 'st_furnace'); sp('cook_table', 38, 25, 'st_cook'); sp('child_drawing', 41, 25, 'st_drawing');
    }
    putNpcs(home, HOME_NPC, i >= idx('wake') && i < idx('hall') ? four : [], taken);
    if (i >= idx('hall')) { // le Hall : table du forgeron, four, table de cuisine
      const sp = function (n, tx, ty, id) { const p = free(hall, tx, ty); addOnce(hall, n, p[0], p[1], id); };
      sp('forge_table', 18, 22, 'st_forge'); sp('cook_table', 30, 26, 'st_cook2'); sp('furnace', 18, 26, 'st_furnace2');
    }
    putNpcs(hall, HALL_NPC, i >= idx('hall') && !s.done ? four.concat(['orrin']) : s.done ? ['orrin'] : [], taken);
    if (s.astro) addOnce(hall, 'astrolabe', 29, 19, 'st_astro');
    applyDefs(state);
    if (i >= idx('festin') && !hall.D) hall.D = I.dimgen.describe(7108);
  }
  /** Le bouton rouge devient le gouvernail à la fin de l'histoire (même fonction, autre dessin). */
  function applyDefs(state) {
    const s = st(state), done = !!(s && s.done), b = I.OBJECTS.red_button;
    b.sprite = done ? 'rudder' : 'red_button'; b.label = done ? 'Tourner le gouvernail' : 'Appuyer sur le bouton rouge';
    if (I.saga) I.saga.applyDefs(state); // la Main de Dieu (nouvelle histoire) remplace le bouton
  }

  // ---------- étapes ----------
  function destOptions(state) {
    const s = st(state); if (!s) return [];
    const out = [], add = function (seed, sub) { out.push({ v: seed, label: D.DIMS[seed].name, sub: sub }); };
    if (s.step === 'verdanse') add(7101, 'Repousse les monstres');
    if (s.step === 'routes') for (const g of FOUR) if (s.relics.indexOf(g) < 0) add(GUARD[g].seed, CH[g].full);
    if (s.step === 'thane' && s.relics.indexOf('thane') < 0) add(7106, CH.thane.full);
    if (s.step === 'ardane' && s.relics.indexOf('ardane') < 0) add(7107, CH.ardane.full);
    return out;
  }
  function press(state, p, ev) {
    const s = st(state);
    if (s && s.step === 'press1') { I.dimension.press(state, p, ev, 7101); return; }
    const list = s ? destOptions(state) : [];
    if (!list.length) { I.dimension.press(state, p, ev); return; }
    ev.push({ type: 'choice', id: 'dest', who: [p.id], title: 'Où le portail doit-il s’ouvrir ?', opts: list.concat([{ v: 'rand', label: 'Un monde au hasard', sub: 'Explorer, miner, chasser, bâtir : le bac à sable.' }]) });
  }
  function destCommand(state, p, v, ev) {
    const w = state.world;
    if (p.dim !== 'lobby' || !w.lobby) return { ok: false, reason: 'lobby' };
    const b = w.objects.filter(function (o) { return o.type === 'red_button'; })[0];
    if (!b || Math.hypot(b.x - p.x, b.y - p.y) > 70) return { ok: false, reason: 'far' };
    if (v === 'rand') { I.dimension.press(state, p, ev); return { ok: true }; }
    const seed = v | 0; if (!destOptions(state).some(function (o) { return o.v === seed; })) return { ok: false, reason: 'bad' };
    I.dimension.press(state, p, ev, seed); return { ok: true };
  }

  function portalGate(state, p, ev) { // le vieux portail de l'île : cinq offrandes avant d'ouvrir (histoire seulement)
    const s = st(state); if (!s || s.portal || idx(s.step) >= idx('hall')) return true;
    if (!s.seen.portail_indice) { scene(state, 'portail_indice', [p.id]); return false; }
    let put = 0;
    for (const o of OFFER) if (s.keys.indexOf(o.k) < 0 && p.inv.count(o.item) >= o.n) { removeItem(p, o.item, o.n); s.keys.push(o.k); put++; msg(p.id, 'La clef de ' + o.label.toLowerCase() + ' s’enclenche dans la pierre.'); }
    if (s.keys.length >= OFFER.length) { s.portal = true; setStep(state, 'hall'); scene(state, 'portail_ouvert'); return false; }
    if (!put) { const need = OFFER.filter(function (o) { return s.keys.indexOf(o.k) < 0; }).map(function (o) { return o.label + ' : ' + o.txt; }); evs().push({ type: 'say', pid: p.id, title: 'Le portail ancien', text: 'Cinq encoches. Il manque : ' + need.join(' · ') + '.' }); }
    return false;
  }
  function drawing(state, p, ev) {
    const s = st(state);
    if (s && s.step === 'drawing') { scene(state, 'dessin'); setStep(state, 'portal'); }
    else ev.push({ type: 'say', pid: p.id, title: 'Un dessin d’enfant', text: 'Une maison, un ponton, un étang. Les traits sont maladroits, et très soignés.' });
  }
  function talk(state, p, o, ev) {
    const s = st(state), who = o.type.slice(4); if (!s) return;
    const ph = s.done ? 'e' : PHASE[s.step] || 'a', id = 'talk_' + who + '_' + (who === 'orrin' && s.done ? 'e' : ph);
    bark(D.SCENES[id] ? id : 'talk_' + who + '_a', [p.id]);
  }
  function festinOffer(state, p, ev) { // la tarte offerte au portail
    const s = st(state); if (!s || s.step !== 'festin') return false;
    const i = dishSlot(p, 'tart');
    if (i < 0) { ev.push({ type: 'say', pid: p.id, title: 'Le Portail ultime', text: 'Un néant qui a faim. Il lui faut une tarte, une vraie : prépare-la à la table de cuisine du Hall.' }); return true; }
    p.inv.take(i, 1); endStory(state); return true;
  }
  function endStory(state) {
    const s = st(state), all = ids(present(state));
    for (const id of ['festin', 'gouvernail', 'ilya', 'sacrifice', 'epilogue_hall', 'epilogue_ponton', 'epilogue_plage', 'vide', 'postgen']) scene(state, id, all);
    s.done = true; setStep(state, 'free');
    const w = worldOf(state, 'lobby'); if (w.mobs) w.mobs.length = 0; if (w.mproj) w.mproj.length = 0;
    for (const p of present(state)) { p.hp = I.vitals.maxOf(p); p.hun = Math.max(p.hun, 80); }
  }

  // ---------- gardiens ----------
  const guardianOf = function (world) { return world && world.D && world.D.story && world.dungeon ? D.GUARD_BY_SEED[world.D.seed] || null : null; };
  function bossStart(state, world, m, ev) { // le gardien se dresse : sa tirade (il ne bouge pas, on ne peut pas le toucher tant qu'elle dure)
    const gid = guardianOf(world), s = st(state); if (!gid || !s) return;
    m.gid = gid; m.name = CH[gid].name; m.intro = estimate('g_' + gid + '_intro') + (gid === 'ardane' ? estimate('g_ardane_pre') : 0) + 1;
    const who = ids(present(state));
    if (gid === 'ardane') scene(state, 'g_ardane_pre', who);
    bark('g_' + gid + '_intro', who);
  }
  /** Le gardien est à 15 % de vie : on peut l'achever, ou lui offrir un plat (apaisé : plus de butin, et il parle autrement). */
  function sparePrompt(state, world, m, ev) {
    m.sparing = 30; m.st = 'rec'; m.t = m.wt = 30; m.atk = '';
    ev.push({ type: 'choice', id: 'spare', who: ids(present(state)), title: CH[m.gid].full + ' vacille.', opts: [{ v: 'feed', label: 'Lui offrir un plat', sub: 'Il faut un plat cuisiné dans ton sac.' }, { v: 'slay', label: 'L’achever', sub: 'Le combat reprend.' }] });
  }
  function spareCommand(state, p, v, ev) {
    const world = state.world, m = (world.mobs || []).filter(function (x) { return x.boss && x.sparing > 0; })[0];
    if (!m) return { ok: false, reason: 'none' };
    if (v === 'slay') { m.sparing = 0; m.st = 'chase'; m.t = 0; return { ok: true }; }
    const i = dishSlot(p);
    if (i < 0) { msg(p.id, 'Tu n’as aucun plat cuisiné à lui offrir.'); return { ok: false, reason: 'dish' }; }
    p.inv.take(i, 1); m.sparing = 0; world.fedBoss = true;
    I.mobs.kill(world, m, I.mobGen.species(world.D, m.sp), ev, p.id, false);
    return { ok: true };
  }
  function onGuardian(state, world, gid, fed, ev) {
    const s = st(state); if (!s) return;
    const who = ids(present(state)), first = s.relics.indexOf(gid) < 0;
    if (first) s.relics.push(gid);
    s.fed[gid] = fed ? 1 : 0;
    bark('g_' + gid + (fed ? '_fed' : '_slain'), who); bark('g_' + gid + '_end', who);
    for (const id of who) msg(id, 'Relique obtenue : ' + GUARD[gid].rel + '.');
    if (!first) return;
    if (s.step === 'routes' && FOUR.every(function (g) { return s.relics.indexOf(g) >= 0; })) { setStep(state, 'obscurium'); s.pend.push({ id: 'astrolabe', astro: 1 }, { id: 'carnet' }, { id: 'cycle' }); }
    else if (gid === 'thane' && idx(s.step) <= idx('thane')) { setStep(state, 'ardane'); s.pend.push({ id: 'naia_perd' }); }
    else if (gid === 'ardane' && idx(s.step) <= idx('ardane')) setStep(state, 'finale');
  }
  function onFaint(state, p, ev) {
    const s = st(state); if (!s) return;
    s.mem = (s.mem | 0) + 1;
    ev.push({ type: 'msg', pid: p.id, text: 'Un souvenir s’efface : ' + D.MEM[(s.mem - 1) % D.MEM.length] + '.' });
  }

  // ---------- boucle de l'hôte ----------
  function golems(state, dt) { // Acte III : des golems blancs montent à l'assaut du Hall
    const s = st(state), w = worldOf(state, 'lobby'), lp = inLobby(state); if (!lp.length) return;
    if (!w.D) w.D = I.dimgen.describe(7108);
    if (!w.mobs) w.mobs = []; if (!w.mproj) w.mproj = [];
    s.gt = (s.gt || 0) - dt;
    if (s.gt > 0 || w.mobs.length >= 4 + lp.length) return;
    s.gt = 9;
    for (let k = 0; k < 2; k++) for (let tr = 0; tr < 30; tr++) {
      const a = Math.random() * 6.283, x = 24 * TS + 8 + Math.cos(a) * 12.5 * TS, y = 19.5 * TS + Math.sin(a) * 12.5 * TS;
      if (!w.isWalkable(Math.floor(x / TS), Math.floor(y / TS)) || I.collision.isBlocked(w, { x: x, y: y, hw: 7, hh: 5 })) continue;
      const m = I.mobs.make(w, 0, x, y, { id: 'gol' + (s.gn = (s.gn | 0) + 1), tier: 1, elite: false, room: -1, k: k }); m.aggro = 99; m.home = { x: x, y: y, key: 'dg' };
      w.mobs.push(m); break;
    }
  }
  function tick(g, dt) {
    const state = g.state, s = st(state); if (!s) return;
    s.acc = (s.acc || 0) + dt;
    if (s.step === 'festin' && s.pend.length === 0) golems(state, dt);
    if (s.acc < 0.25) return; s.acc = 0;
    const P = present(state), lp = P.filter(function (p) { return p.dim === 'lobby'; });
    ensure(state);
    if (s.pend.length && lp.length) { const lw = ids(lp); for (const q of s.pend) { if (q.astro) s.astro = true; scene(state, q.id, q.id === 'trahison' || q.id === 'recomposition' ? ids(P) : lw); if (q.step) setStep(state, q.step); } s.pend = []; ensure(state); }
    switch (s.step) {
      case 'prologue': if (P.length && P.every(function (p) { return !needsChar(state, p); })) { setStep(state, 'cook'); s.pend = []; for (const id of ['prologue', 'wake', 'camp']) scene(state, id); ensure(state); } break;
      case 'cook': if (P.some(function (p) { return p.book && p.book.length > 0; })) { scene(state, 'tarte'); setStep(state, 'drawing'); } break;
      case 'hall': if (lp.length) { setStep(state, 'forge'); scene(state, 'hall', ids(lp)); ensure(state); } break;
      case 'forge': if (P.some(function (p) { return (p.stats.forged | 0) > 0; })) { setStep(state, 'press1'); scene(state, 'forge', ids(lp.length ? lp : P)); } break;
      case 'press1': { const there = P.filter(function (p) { return p.dim === 'd:7101'; }); if (there.length) { setStep(state, 'verdanse'); scene(state, 'verdanse', ids(there)); } break; }
      case 'verdanse': {
        const w = state.worlds['d:7101']; if (w) s.vk = w.killed | 0;
        if (s.vk >= KILLS) { const there = P.filter(function (p) { return p.dim === 'd:7101'; }); scene(state, 'clairiere', ids(there.length ? there : P)); setStep(state, 'return1'); }
        break;
      }
      case 'return1': if (lp.length) { setStep(state, 'routes'); scene(state, 'routes', ids(lp)); } break;
      case 'obscurium': if (lp.some(function (p) { return hasItemLike(p, 'obscurium_'); })) { setStep(state, 'thane'); scene(state, 'vesper', ids(lp)); } break;
      case 'finale': if (lp.length) { s.pend.push({ id: 'trahison' }, { id: 'recomposition', step: 'festin' }); } break;
    }
  }
  function objective(state, p) {
    const s = st(state); if (!s) return '';
    let t = (D.STEPS[idx(s.step)] || {}).obj || '';
    if (s.step === 'portal' || (s.step === 'drawing' && false)) t += ' Manque : ' + OFFER.filter(function (o) { return s.keys.indexOf(o.k) < 0; }).map(function (o) { return o.label.toLowerCase() + ' (' + o.txt + ')'; }).join(', ') + '.';
    if (s.step === 'verdanse') t += ' (' + Math.min(KILLS, s.vk | 0) + '/' + KILLS + ')';
    if (s.step === 'routes') t += ' ' + FOUR.map(function (g) { return D.DIMS[GUARD[g].seed].name + (s.relics.indexOf(g) >= 0 ? ' ✓' : ''); }).join(' · ');
    const c = p && compass(state, p); if (c) t += '  Donjon : ' + c.arrow + ' ' + c.d + ' cases';
    return t;
  }
  function compass(state, p) { // direction de l'entrée du donjon du gardien, quand on est dans son monde
    const s = st(state), w = state.world; if (!s || !w || !w.chunked || !w.D || !w.D.story) return null;
    const gid = D.GUARD_BY_SEED[w.D.seed]; if (!gid || s.relics.indexOf(gid) >= 0) return null;
    const g = I.dimgen.storyGate(w.D), dx = g.x - p.x / TS, dy = g.y - p.y / TS, a = Math.atan2(dy, dx), A = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
    return { arrow: A[(Math.round(a / (Math.PI / 4)) + 8) % 8], d: Math.round(Math.hypot(dx, dy)) };
  }

  I.story = { game: null, st: st, on: function (state) { return !!st(state); }, init: init, needsChar: needsChar, setChar: setChar, takenSet: takenSet, tick: tick, ensure: ensure, applyDefs: applyDefs,
    press: press, destCommand: destCommand, portalGate: portalGate, drawing: drawing, talk: talk, festinOffer: festinOffer, guardianOf: guardianOf, bossStart: bossStart,
    sparePrompt: sparePrompt, spareCommand: spareCommand, onGuardian: onGuardian, onFaint: onFaint, objective: objective, compass: compass, destOptions: destOptions, OFFER: OFFER, KILLS: KILLS, FOUR: FOUR };
})((window.Iles = window.Iles || {}));
