/*
 * LA NOUVELLE HISTOIRE (hôte). État : state.progress.flags.saga = { on, step, seen{}, tt, q{}, god, tuto{}, pend[] } (sauvegardé, recopié chez les invités).
 * `on` faux ou clé absente = pas de nouvelle histoire. Indépendant de l'ancienne histoire (flags.story, « Histoire bêta »).
 * Événements émis (lus par ui/story-ui.js) : scene {id, who}, bark {id, who}, choice {id, who, opts}, msg, say. Le jeu n'est jamais bloqué :
 * entre deux jalons, le joueur est libre (les « zones d'ombre »).
 */
(function (I) {
  const D = I.SAGA, TS = I.config.TILE, ORDER = D.STEPS, SEED = 7201, DIM = 'd:' + SEED, SURVIVORS = ['odile', 'gaspard'];
  const st = function (state) { const f = state && state.progress && state.progress.flags.saga; return f && f.on ? f : null; };
  const idx = function (id) { return ORDER.indexOf(id); };
  const game = function () { return I.story.game; };
  const evs = function () { return game().events; };
  const present = function (state) { const a = []; for (const id in state.players) if (!state.players[id].away) a.push(state.players[id]); return a; };
  const ids = function (list) { return list.map(function (p) { return p.id; }); };
  const msg = function (pid, text) { evs().push({ type: 'msg', pid: pid, text: text }); };
  const worldOf = function (state, dim) { return state.worlds[dim] || game()._worldOf(state, dim); };
  const count = function (p, id) { return p.inv.count(id); };
  function bark(id, who) { if (I.STORY.SCENES[id]) evs().push({ type: 'bark', id: id, who: who }); }
  /** Une scène vue jusqu'au bout par le joueur (signalé par l'interface : { t:'sagaDone', id }). Sans interface (tests, invité absent), on se rabat sur une durée. */
  const ready = function (s, id) { return !!(s.dn && s.dn[id]) || (s.tt || 0) > estimate(id) * 1.5 + 12; };
  function done(state, p, id) { const s = st(state); if (!s) return { ok: false, reason: 'off' }; id = String(id); (s.dn || (s.dn = {}))[id] = 1; return { ok: true }; }
  function scene(state, id, who, extra) { const s = st(state); if (!s || !I.STORY.SCENES[id]) return; s.seen[id] = 1; if (s.dn) delete s.dn[id]; s.tt = 0; evs().push(Object.assign({ type: 'scene', id: id, who: who || ids(present(state)) }, extra || {})); }
  function setStep(state, id) { const s = st(state); s.step = id; s.sig = null; s.tt = 0; }
  function estimate(id) { const sc = I.STORY.SCENES[id]; let t = 0; if (sc) for (const l of sc.lines) { const k = l.indexOf('|'), w = l.slice(0, k); t += w === 'fx' ? 1 : 1.2 + 0.055 * (l.length - k); } return Math.min(60, t); }
  function takeItems(p, list) { for (const e of list) { let left = e[1]; for (let i = 0; i < p.inv.slots.length && left > 0; i++) { const sl = p.inv.slots[i]; if (sl && sl.id === e[0]) left -= p.inv.take(i, left); } } }
  const hasAll = function (p, list) { return list.every(function (e) { return count(p, e[0]) >= e[1]; }); };

  function init(state, mode) {
    state.progress.flags.saga = mode === 'saga' ? { on: true, step: 'create', seen: {}, tt: 0, q: {}, tuto: {}, god: false, pend: [], sig: null } : { on: false };
  }
  const on = function (state) { return !!st(state); };

  // ---------- décor : bottes de paille, Gabin ----------
  function free(world, tx, ty) {
    for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = tx + dx, y = ty + dy;
      if (world.isLand(x, y) && !world.structureAt(x, y)) return [x, y];
    }
    return [tx, ty];
  }
  function putOnce(world, type, tx, ty, id) { if (!world.byId.has(id)) { const p = free(world, tx, ty); world.addStructure(type, p[0], p[1], null, id); } }
  function ensure(state) {
    const s = st(state); if (!s) return;
    const home = worldOf(state, 'home'), i = idx(s.step), sp = home.spawn ? [Math.floor(home.spawn.x / TS), Math.floor(home.spawn.y / TS)] : [38, 30];
    const A = I.sagaActors, onStage = !!A.get(s, 'gabin'), sig = s.step + ':' + (s.workbench ? 1 : 0) + ':' + (onStage ? 1 : 0);
    if (s.sig === sig) return; s.sig = sig;
    if (i >= idx('wake') || s.step === 'create') { putOnce(home, 'haybale', sp[0] - 3, sp[1] + 1, 'sg_hay1'); putOnce(home, 'haybale', sp[0] - 2, sp[1] + 1, 'sg_hay2'); }
    const gabin = home.byId.get('npc_gabin'), here = i >= idx('wake') && i < idx('bouton') && !onStage; // (à partir du lobby, Gabin est un acteur qui marche avec le joueur : voir saga-actors.js)
    if (here && !gabin) putOnce(home, 'npc_gabin', sp[0] - 2, sp[1] - 1, 'npc_gabin');
    if (!here && gabin) home.removeStructure(gabin);
    if (i >= idx('repair') && !home.byId.has('sg_bench')) putOnce(home, 'workbench', sp[0] + 2, sp[1] - 2, 'sg_bench');
    if (i >= idx('ch2') && !home.byId.has('sg_fort0') && I.OBJECTS.fence) fortify(home);
    applyDefs(state);
  }
  /** La dernière maison (celle d'Odile) : un enclos de clôtures tout autour, avec une porte ouverte au sud. */
  function fortify(home) {
    const cx = 108, cy = 29, pts = []; let n = 0;
    for (let x = cx - 5; x <= cx + 5; x++) { pts.push([x, cy - 5]); if (x < cx - 1 || x > cx + 1) pts.push([x, cy + 4]); }
    for (let y = cy - 4; y <= cy + 3; y++) { pts.push([cx - 5, y]); pts.push([cx + 5, y]); }
    for (const q of pts) if (home.isLand(q[0], q[1]) && !home.structureAt(q[0], q[1])) home.addStructure('fence', q[0], q[1], null, 'sg_fort' + (n++));
    if (!n) home.byId.set('sg_fort0', { id: 'sg_fort0' });
  }
  /** Le lobby, après la fin : un portail d'or (revisiter) et un portail blanc (créer un monde), de part et d'autre du bouton. */
  function lobbyPortals(state) {
    const lobby = state.worlds && state.worlds.lobby; if (!lobby || lobby.byId.has('sg_gold')) return;
    lobby.addStructure('portal_gold', 19, 22, null, 'sg_gold'); lobby.addStructure('portal_white', 29, 22, null, 'sg_white');
  }
  /** La Main de Dieu remplace le bouton rouge (même fonction, autre dessin). Appelé après l'ancienne histoire (qui règle le gouvernail). */
  function applyDefs(state) {
    const s = st(state), b = I.OBJECTS.red_button, pt = I.OBJECTS.portal, fl = state && state.progress && state.progress.flags; if (!b) return;
    if ((s && s.god) || (fl && fl.godHand)) { b.sprite = 'god_hand_obj'; b.label = 'La Main de Dieu'; } // (en bac à sable aussi : fl.godHand)
    if (pt) { // le vieux portail : brisé (mousse, linteau tombé) tant que la nouvelle histoire ne l'a pas fait réparer
      const broken = !!s && idx(s.step) < idx('lobby'), vines = !!s && idx(s.step) >= idx('ch2') && idx(s.step) < idx('awake');
      pt.sprite = broken ? 'portal_broken' : vines ? 'portal_vines' : 'portal'; pt.glow = !broken && !vines;
    }
    if (I.weather) I.weather.over = s && s.rain ? s.rain : null; // la pluie qui suit l'incendie
  }

  // ---------- commandes ----------
  /** { t:'sagaStart', name, av } : fin de la création du personnage (nom + avatar) → réveil. */
  function start(state, p, cmd, ev) {
    const s = st(state); if (!s || s.step !== 'create') return { ok: false, reason: 'state' };
    const name = String(cmd.name || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
    if (!name) return { ok: false, reason: 'name' };
    p.stats.pname = name; p.av = I.avatar.sanitize(cmd.av || p.av);
    setStep(state, 'wake'); s.wk = 0;
    return { ok: true };
  }
  /** { t:'sagaPick', id, v } : choix d'une réponse (cosmétique : les deux mènent à la même suite, avec un mot différent). */
  function pick(state, p, cmd, ev) {
    const s = st(state); if (!s) return { ok: false, reason: 'off' };
    const id = String(cmd.id), v = cmd.v | 0;
    if (id === 'sg_q1' && s.step === 'wake' && s.wk === 1.5) { s.wk = 2; s.tt = 0; s.wsc = v === 1 ? 'saga_wake_b' : 'saga_wake_a'; scene(state, s.wsc, [p.id]); return { ok: true }; }
    if (id === 'sg_q2' && s.step === 'wake' && s.wk === 3.5) { s.wk = 4; s.tt = 0; scene(state, 'saga_wake_c', [p.id]); return { ok: true }; }
    if (id === 'sg_god') return godPress(state, p, v, ev);
    return { ok: false, reason: 'bad' };
  }

  /** { t:'sagaWoman', av } : la femme du rêve, dessinée par le joueur dans l'éditeur d'avatar. */
  function woman(state, p, cmd) {
    const s = st(state); if (!s || s.step !== 'dream' || !s.dp || s.woman) return { ok: false, reason: 'state' };
    s.woman = I.avatar.pack(I.avatar.sanitize(cmd.av)); s.tt = 0; return { ok: true };
  }
  /** Un échange réussi avec un habitant (town.js) : l'amitié avec Odile et Gaspard grandit. */
  function traded(state, p, id) {
    const s = st(state); if (!s || s.step !== 'ch2' || !s.fr || !(id in s.fr)) return;
    s.fr[id] = (s.fr[id] | 0) + 1;
    const nm = id === 'odile' ? 'Odile' : 'Gaspard';
    msg(p.id, s.fr[id] >= D.NEED ? nm + ' te considère maintenant comme un ami.' : nm + ' te fait un peu plus confiance (' + s.fr[id] + '/' + D.NEED + ').');
  }

  // ---------- interactions ----------
  function talk(state, p, o, ev) {
    const s = st(state); if (!s || o.type !== 'npc_gabin') return false;
    const i = idx(s.step), id = 'saga_talk_' + (s.step === 'tuto' ? 'tuto' : s.step === 'repair' ? 'repair' : i >= idx('lobby') ? 'b' : 'a');
    bark(id, [p.id]); return true;
  }
  /** Le vieux portail de l'île : réparé avec des planches, de la pierre et du cuivre (une seule fois). false = on n'ouvre pas. */
  function portalGate(state, p, ev) {
    const s = st(state); if (!s) return true;
    if (idx(s.step) >= idx('ch2') && idx(s.step) < idx('awake')) { msg(p.id, 'Le portail est couvert de lianes. Il ne répond plus : peut-être qu’il attend quelque chose.'); return false; }
    if (idx(s.step) >= idx('lobby')) return true;
    if (s.step !== 'repair') { msg(p.id, 'Le portail est brisé, mangé par la mousse. Gabin saura peut-être quoi faire.'); return false; }
    if (hasAll(p, D.REPAIR)) {
      takeItems(p, D.REPAIR); setStep(state, 'lobby'); scene(state, 'saga_portail'); return false;
    }
    const need = D.REPAIR.filter(function (e) { return count(p, e[0]) < e[1]; }).map(function (e) { return (I.ITEMS[e[0]] ? I.ITEMS[e[0]].name : e[0]) + ' ×' + e[1] + ' (tu en as ' + Math.min(e[1], count(p, e[0])) + ')'; });
    ev.push({ type: 'say', pid: p.id, title: 'Le portail brisé', text: 'Des gravures racontent ce qu’il veut : ' + need.join(', ') + '.' });
    return false;
  }
  /** Bouton rouge : la Main de Dieu s'installe (objet en main), puis devient le menu de voyage. true = traité. */
  function press(state, p, ev) {
    const s = st(state), fl = state.progress.flags;
    let hi = p.sel; if (!(p.inv.slots[hi] && p.inv.slots[hi].id === D.GOD.ITEM)) hi = p.inv.slots.findIndex(function (x) { return x && x.id === D.GOD.ITEM; }); // la Main se pose même si elle n'est pas dans la main (n'importe où dans le sac)
    const sl = hi >= 0 ? p.inv.slots[hi] : null;
    if (!s) { // bac à sable (et Histoire bêta) : la Main se pose sur le bouton, qui voyage ensuite comme avant mais avec une belle annonce
      if (!fl.godHand && sl && sl.id === D.GOD.ITEM) { p.inv.take(hi, 1); fl.godHand = true; applyDefs(state); evs().push({ type: 'say', pid: p.id, title: 'La Main de Dieu', text: 'Elle se pose sur le bouton rouge et le remplace. Les mondes s’ouvrent à ton geste, et tous les portails se parent de lumière.' }, { type: 'cfx', k: 'ring', x: p.x, y: p.y, r: 40, c: 'rgb(255,230,140)', life: 0.8 }); return true; }
      if (fl.godHand) { ev.push({ type: 'openHand', pid: p.id }); return true; }
      return false;
    }
    if (!s.god && sl && sl.id === D.GOD.ITEM) {
      p.inv.take(hi, 1); s.god = true; applyDefs(state); setStep(state, 'god'); s.pend.push({ id: 'saga_dieu' }); return true;
    }
    if (s.god || fl.godHand) { ev.push({ type: 'openHand', pid: p.id }); return true; } // la Main de Dieu : on choisit le monde (systems/hand.js, ui/hand-ui.js)
    return false;
  }
  function godPress(state, p, v, ev) {
    if (p.dim !== 'lobby') return { ok: false, reason: 'lobby' };
    const s = st(state);
    if (v === 2) {
      if (!s || idx(s.step) < idx('god')) return { ok: false, reason: 'state' };
      if (idx(s.step) >= idx('finale')) { msg(p.id, 'Le Monde de l’ombre est vide : l’Ombre n’y est plus.'); return { ok: true }; }
      if (s.step === 'god') { setStep(state, 'shadow'); s.bw = 0; }
      I.dimension.press(state, p, ev, SEED); return { ok: true };
    }
    I.dimension.press(state, p, ev); return { ok: true };
  }

  // ---------- boucle de l'hôte ----------
  function tick(g, dt) {
    const state = g.state, s = st(state); if (!s) return;
    const A = I.sagaActors, P0 = present(state);
    if (idx(s.step) >= idx('main') && s.act && s.act.length) A.clear(s);
    A.step(s, dt, P0[0]); A.emit(s, evs(), dt);
    s.acc = (s.acc || 0) + dt;
    if (s.acc < 0.25) return;
    const step = s.acc; s.acc = 0; s.tt = (s.tt || 0) + step;
    const P = present(state), me = P[0]; if (!me) return;
    ensure(state);
    const lp = P.filter(function (p) { return p.dim === 'lobby'; }), dp = P.filter(function (p) { return /^d:/.test(p.dim || ''); });
    if (s.pend.length) { const q = s.pend.shift(); scene(state, q.id, ids(P)); }
    switch (s.step) {
      case 'create': break;
      case 'wake':
        if (!s.wk) { s.wk = 1; scene(state, 'saga_wake', ids(P)); }
        else if (s.wk === 1 && ready(s, 'saga_wake')) { s.wk = 1.5; evs().push({ type: 'choice', id: 'sg_q1', who: [me.id], line: 'gabinx|{nom}… enfin, tu te réveilles.', title: '', opts: [{ v: 0, label: 'Qui es-tu ?', sub: '' }, { v: 1, label: 'Où suis-je ?', sub: '' }] }); }
        else if (s.wk === 2 && ready(s, s.wsc || 'saga_wake_a')) { s.wk = 3.5; evs().push({ type: 'choice', id: 'sg_q2', who: [me.id], line: 'gabinx|Tu ne te rappelles de rien ?', title: '', opts: [{ v: 0, label: 'Non.', sub: '' }, { v: 1, label: 'Un peu… tout tourne.', sub: '' }] }); }
        else if (s.wk === 4 && ready(s, 'saga_wake_c')) { s.wk = 5; scene(state, 'saga_flash', ids(P)); }
        else if (s.wk === 5 && ready(s, 'saga_flash')) { s.wk = 6; scene(state, 'saga_flash_b', ids(P)); }
        else if (s.wk === 6 && ready(s, 'saga_flash_b')) { setStep(state, 'tuto'); scene(state, 'saga_acte1', ids(P)); }
        break;
      case 'tuto': {
        let all = true;
        for (const t of D.TUTO) { if (!s.tuto[t[0]] && P.some(function (p) { return count(p, t[0]) >= t[1]; })) s.tuto[t[0]] = 1; if (!s.tuto[t[0]]) all = false; }
        if (all) { setStep(state, 'village'); s.workbench = true; s.vp = 1; gabinOut(state, s); scene(state, 'saga_village_a', ids(P)); }
        break;
      }
      case 'village': village(state, s, step, P); break;
      case 'repair': break;
      case 'lobby': if (lp.length) { setStep(state, 'bouton'); s.bq = 0; A.add(s, { id: 'gabin', dim: 'lobby', x: lp[0].x + 14, y: lp[0].y + 4, mode: 'follow' }); ensure(state); scene(state, 'saga_bouton', ids(lp)); } break;
      case 'bouton': bouton(state, s, lp, dp); break;
      case 'ombre': ombre(state, s, P, dp); break;
      case 'main':
        if (s.after && P.some(function (p) { return p.dim === 'home' && !p.travelTo; })) { s.after = 0; scene(state, 'saga_main', ids(P)); }
        progress(state, P);
        break;
      case 'god': break;
      case 'shadow': shadow(state, s, step, P); break;
      case 'finale': finale(state, s, P); break;
      case 'ruins': if (ready(s, 'saga_ruines') && P.some(function (p) { return p.dim === 'home' && !p.travelTo; })) { setStep(state, 'ch2'); s.fr = { odile: 0, gaspard: 0 }; scene(state, 'saga_ch2', ids(P)); } break;
      case 'ch2':
        if (!s.fr) s.fr = { odile: 0, gaspard: 0 };
        if (s.fr.odile >= D.NEED && s.fr.gaspard >= D.NEED && ready(s, 'saga_ch2')) { setStep(state, 'bed'); scene(state, 'saga_amis', ids(P)); }
        break;
      case 'bed': if (ready(s, 'saga_amis') && hasBed(state)) setStep(state, 'dream'); break; // un lit posé quelque part (île ou maison) : la fatigue peut venir
      case 'dream': // le rêve se joue PENDANT le sommeil (systems/sleep.js : voile noir) : on attend que le joueur s'endorme
        if (!s.dp) break;
        if (!s.woman) { if (s.tt - s.dpt > 90) { s.dpt = s.tt; evs().push({ type: 'dreamPick', pid: me.id }); } }
        else if (!s.dr) { if (s.tt > 1) { s.dr = 1; scene(state, 'saga_reve', ids(P), { woman: s.woman }); } }
        else if (ready(s, 'saga_reve')) { setStep(state, 'awake'); I.sleep.end(state, me.id, evs()); scene(state, 'saga_reveil', ids(P)); } // réveil en pleine nuit : le voile se lève
        break;
      case 'awake':
        if (lp.length) { setStep(state, 'cyber'); scene(state, 'saga_cyber', ids(lp), { woman: s.woman }); }
        break;
      case 'cyber':
        if (!s.fn && ready(s, 'saga_cyber')) { s.fn = 1; scene(state, 'saga_fin', ids(P), { woman: s.woman }); }
        else if (s.fn && ready(s, 'saga_fin')) { setStep(state, 'fin'); }
        break;
    }
    if (idx(s.step) >= idx('fin')) lobbyPortals(state);
  }

  // ---------- mise en scène : Gabin part au village, pose l'établi ; Gabin appuie sur le bouton ; l'Ombre l'enlève ----------
  /** Gabin quitte son poste de PNJ pour devenir un acteur qui marche. */
  function gabinOut(state, s) {
    const home = worldOf(state, 'home'), n = home.byId.get('npc_gabin'), A = I.sagaActors; let x, y;
    if (n) { x = n.x; y = n.y; home.removeStructure(n); } else { const sp = home.spawn || { x: 38 * TS, y: 30 * TS }; x = sp.x - 2 * TS; y = sp.y - TS; }
    A.add(s, { id: 'gabin', dim: 'home', x: x, y: y, dir: 'down' }); s.sig = null;
  }
  function village(state, s, dt, P) {
    const A = I.sagaActors, home = worldOf(state, 'home'), a = A.get(s, 'gabin');
    if (!s.vp || !a) { if (a) A.remove(s, 'gabin'); setStep(state, 'repair'); return; } // (ancienne sauvegarde : on passe directement à la suite)
    if (s.vp === 1 && ready(s, 'saga_village_a')) { // il part vers le village, par la route
      const r = A.route(home, Math.floor(a.x / TS), Math.floor(a.y / TS), 96, 40) || [a.x, a.y, 96.5 * TS, 40.5 * TS];
      s.gp = r; a.path = r.slice(); a.pi = 0; a.mode = 'path'; a.done = 0; s.vp = 2;
    } else if (s.vp === 2 && a.done) { a.vis = 0; s.vw = 0; s.vp = 3; } // il entre dans le village
    else if (s.vp === 3) {
      s.vw += dt;
      if (s.vw > 7) { // il revient, l'établi dans les bras
        const sp = home.spawn ? [Math.floor(home.spawn.x / TS), Math.floor(home.spawn.y / TS)] : [38, 30], b = free(home, sp[0] + 2, sp[1] - 2);
        s.bt = b; const back = A.reverse(s.gp); back.push((b[0] + 0.5) * TS - 6, (b[1] + 1.5) * TS);
        a.vis = 1; a.carry = 'workbench'; a.path = back; a.pi = 0; a.mode = 'path'; a.done = 0; s.vp = 4;
        const g = s.gp; if (g && g.length) { a.x = g[g.length - 2]; a.y = g[g.length - 1]; }
      }
    } else if (s.vp === 4 && a.done) { a.carry = ''; a.an = 'place'; a.ta = 0; a.dir = 'up'; s.vp = 5; }
    else if (s.vp === 5) {
      const b = s.bt || [40, 28];
      if (a.ta > 0.55 && !home.byId.has('sg_bench')) { putOnce(home, 'workbench', b[0], b[1], 'sg_bench'); evs().push({ type: 'place', x: (b[0] + 0.5) * TS, y: (b[1] + 0.5) * TS }, { type: 'cfx', k: 'ring', x: (b[0] + 0.5) * TS, y: (b[1] + 0.5) * TS, r: 24, c: 'rgb(255,230,160)', life: 0.5 }); }
      if (a.ta > 1.3) { a.an = ''; a.dir = 'down'; scene(state, 'saga_village_b', ids(P)); s.vp = 6; }
    } else if (s.vp === 6 && ready(s, 'saga_village_b')) { A.remove(s, 'gabin'); s.vp = 0; setStep(state, 'repair'); }
  }
  function bouton(state, s, lp, dp) {
    const A = I.sagaActors, me = lp[0] || dp[0]; let g = A.get(s, 'gabin');
    if (dp.length) { setStep(state, 'ombre'); s.oq = 0; return; }
    if (!g && me) g = A.add(s, { id: 'gabin', dim: me.dim, x: me.x + 14, y: me.y + 4, mode: 'follow' });
    if (!g || !lp.length) return;
    const lobby = worldOf(state, 'lobby'), b = lobby.objects.filter(function (o) { return o.type === 'red_button'; })[0];
    if (s.bq === 0 && ready(s, 'saga_bouton')) { // Gabin va jusqu'au bouton rouge
      if (b) { g.mode = 'goto'; g.gx = b.x - 2; g.gy = b.y + 13; g.done = 0; s.bq = 1; } else s.bq = 2;
    } else if (s.bq === 1 && g.done) { g.an = 'press'; g.ta = 0; g.dir = 'up'; s.bq = 2; if (b) evs().push({ type: 'cfx', k: 'ring', x: b.x, y: b.y, r: 22, c: 'rgb(255,80,80)', life: 0.5 }); }
    else if (s.bq === 2 && (g.ta > 0.7 || !g.an) && !state.act && (s.tt - (s.bp || -99) > 8)) { I.dimension.press(state, lp[0], evs()); s.bp = s.tt; s.bq = 3; g.an = ''; g.mode = 'follow'; } // Gabin appuie (si le joueur a déjà appuyé, on laisse faire)
    else if (s.bq === 3 && !state.act && (s.tt - s.bp > 8)) s.bq = 2;
  }
  function ombre(state, s, P, dp) {
    const A = I.sagaActors; let g = A.get(s, 'gabin'), o = A.get(s, 'ombre'); s.oq = s.oq | 0;
    if (!dp.length) return; // on attend que le joueur soit dans le monde inconnu
    if (!g) g = A.add(s, { id: 'gabin', dim: dp[0].dim, x: dp[0].x + 14, y: dp[0].y + 4, mode: 'follow' });
    const w = worldOf(state, dp[0].dim);
    if (s.oq === 0 && s.tt > 14) { // l'Ombre se lève du sol, tout près de Gabin
      const at = spot(w, g.x, g.y, 60), x = at ? at.x : g.x + 70, y = at ? at.y : g.y - 8;
      g.mode = 'idle'; g.mv = 0; A.face(g, x, y);
      o = A.add(s, { id: 'ombre', dim: g.dim, x: x, y: y, dir: 'down', an: 'rise', ta: 0 });
      evs().push({ type: 'cfx', k: 'ring', x: x, y: y, r: 54, c: 'rgb(200,170,255)', life: 1 }, { type: 'shake', a: 2 });
      s.oq = 1; scene(state, 'saga_ombre_a', ids(dp));
    } else if (s.oq === 1 && ready(s, 'saga_ombre_a') && o) { o.mode = 'goto'; o.gx = g.x + 17; o.gy = g.y - 1; o.done = 0; o.an = 'walk'; s.oq = 2; }
    else if (s.oq === 2 && o && o.done) { o.an = 'grab'; o.ta = 0; g.an = 'lift'; g.ta = 0; evs().push({ type: 'shake', a: 5 }, { type: 'cfx', k: 'ring', x: g.x, y: g.y, r: 40, c: 'rgb(200,170,255)', life: 0.8 }); s.oq = 3; }
    else if (s.oq === 3 && g.ta > 2.4) { g.vis = 0; s.oq = 4; scene(state, 'saga_ombre_b', ids(dp)); s.leave = 1; }
    else if (s.oq === 4 && s.leave && ready(s, 'saga_ombre_b')) {
      for (const p of dp) I.dimension.go(state, p, 'home', evs());
      A.clear(s); s.leave = 0; setStep(state, 'main'); s.after = 1;
    }
  }

  // ---------- Le Monde de l'ombre : le combat ----------
  /** Un point dégagé autour de (x, y) (en pixels) où se tenir debout, ou null. */
  function spot(w, x, y, r0) {
    for (let r = r0; r < r0 + 260; r += 20) for (let k = 0; k < 16; k++) {
      const a = k * 0.3927 + r * 0.01, e = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, hw: 14, hh: 5 };
      if (w.isWalkable(Math.floor(e.x / TS), Math.floor((e.y - 1) / TS)) && !I.collision.isBlocked(w, e)) return e;
    }
    return null;
  }
  function shadow(state, s, dt, P) {
    const w = state.worlds[DIM], here = P.filter(function (p) { return p.dim === DIM && !p.travelTo; });
    if (!w || !here.length) { s.bw = 0; return; }
    const list = w.mobs || (w.mobs = []), b = list.filter(function (m) { return m.sagab; })[0];
    if (b) {
      if (b.fin) { s.step = 'finale'; s.sig = null; s.tt = 0; s.fz = 0; scene(state, 'saga_possede', ids(P)); return; }
      if (!b.hit2 && b.hp < b.mhp * 0.5) { b.hit2 = 1; bark('saga_boss_hit', ids(here)); }
      return;
    }
    s.bw = (s.bw || 0) + dt; if (s.bw < 3.5) return;
    const me = here[0], at = spot(w, me.x, me.y, 190); if (!at) return;
    const m = I.sagaboss.make(w, at.x, at.y), n = here.length; if (n > 1) { m.mhp = m.hp = Math.round(m.mhp * (1 + 0.6 * (n - 1))); }
    list.push(m); bark('saga_boss_in', ids(here));
    evs().push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 60, c: 'rgb(200,170,255)', life: 1 }, { type: 'shake', a: 3 });
  }

  // ---------- la possession, puis l'île en cendres ----------
  /** L'île après l'incendie : champs cendrés, arbres brûlés, seuls deux villageois survivent ; la maison du joueur ne brûle qu'à l'écran (teinte, voir renderer.js). */
  function destroy(state) {
    const s = st(state), home = worldOf(state, 'home'), R = I.rng;
    s.burn = 1; s.surv = SURVIVORS.slice(); s.rain = { from: state.time.minutes, until: state.time.minutes + 240 };
    for (const o of home.structures || []) if (o.type === 'plot' && o.data && o.data.crop) o.data = { crop: null, t0: 0 };
    for (const o of home.objects || []) if (/^tree_/.test(o.type) && R.hash2(Math.round(o.x), Math.round(o.y), 7201) < 0.4) home.state[o.id] = { hp: 0, until: 1e15, gone: 1 };
    applyDefs(state);
  }
  function finale(state, s, P) {
    if (s.fz === 0 && ready(s, 'saga_possede')) {
      s.fz = 1; s.tt = 0;
      const w = state.worlds[DIM]; if (w) { w.mobs = (w.mobs || []).filter(function (m) { return !m.sagab; }); if (w.mproj) w.mproj.length = 0; }
      for (const p of P) if (p.dim !== 'home') I.dimension.go(state, p, 'home', evs());
      destroy(state); scene(state, 'saga_destruction', ids(P));
    } else if (s.fz === 1 && ready(s, 'saga_destruction')) { s.fz = 2; setStep(state, 'ruins'); scene(state, 'saga_ruines', ids(P)); }
  }
  /** Quête principale : jalons « une fois, pour toujours » (on les garde même si l'objet est utilisé ensuite). */
  function progress(state, P) {
    const s = st(state), q = s.q, lobby = state.worlds && state.worlds.lobby, has = function (type) { return !!(lobby && lobby.structures && lobby.structures.some(function (o) { return o.type === type; })); };
    for (const p of P) {
      if (p.stats.rbWon) q.real = 1;
      if (count(p, 'mv_shard') >= 3) q.mv = 1;
      if (count(p, 'dim_astrolabe') > 0) q.astro = 1;
      if (count(p, 'portal_calc') > 0) q.calc = 1;
      if (count(p, 'obscurium_bar') >= 5) q.obs = 1;
      if (count(p, 'real_mask') > 0) q.mask = 1;
    }
    if (has('astrolabe')) q.astro = 1; if (has('portal_calc')) q.calc = 1;
  }

  // ---------- carnet de quête (lecture seule) ----------
  function tasks(state, s, p) {
    const T = [], yes = function (t, done, n, of) { T.push({ t: t, done: !!done, n: n, of: of }); };
    switch (s.step) {
      case 'tuto': for (const t of D.TUTO) yes(t[2] + ' (' + t[1] + ')', s.tuto[t[0]], s.tuto[t[0]] ? t[1] : Math.min(t[1], count(p, t[0])), t[1]); break;
      case 'repair': for (const e of D.REPAIR) yes((I.ITEMS[e[0]] ? I.ITEMS[e[0]].name : e[0]), count(p, e[0]) >= e[1], Math.min(e[1], count(p, e[0])), e[1]); break;
      case 'lobby': yes('Traverser le portail réparé', false); break;
      case 'main': {
        const q = s.q;
        yes('Vaincre l’Homme du Réel (masque)', q.real && q.mask || count(p, 'real_mask') > 0);
        yes('Fragments du multivers', q.mv, Math.min(3, count(p, 'mv_shard')), 3);
        yes('Astrolabe des Dimensions', q.astro);
        yes('Calculateur de portail', q.calc);
        yes('Lingots d’obscurium', q.obs, Math.min(5, count(p, 'obscurium_bar')), 5);
        yes('Fabriquer la Main de Dieu (établi)', count(p, 'god_hand') > 0);
        yes('La poser sur le bouton rouge', false);
        break;
      }
      case 'god': yes('Se préparer (armure, soins, armes)', false); yes('Ouvrir le Monde de l’ombre (Main de Dieu, lobby)', false); break;
      case 'shadow': yes('Vaincre l’Ombre', false); break;
      case 'ch2': yes('Amitié avec Odile', (s.fr && s.fr.odile >= D.NEED), Math.min(D.NEED, s.fr ? s.fr.odile | 0 : 0), D.NEED); yes('Amitié avec Gaspard', (s.fr && s.fr.gaspard >= D.NEED), Math.min(D.NEED, s.fr ? s.fr.gaspard | 0 : 0), D.NEED); break;
      case 'bed': { const placed = hasBed(state); yes('Fabriquer un lit', placed || count(p, 'bed') > 0); yes('Poser le lit', placed); break; }
      case 'dream': yes('Dormir dans un lit (dès 19 h)', false); break;
      case 'awake': yes('Franchir le portail réveillé', false); break;
    }
    return T;
  }
  function target(state, s, p) {
    const w = state.worlds && state.worlds[p.dim] || (state.world && (p.dim || state.dim) === state.dim ? state.world : null);
    if (!w || (p.dim || state.dim) !== 'home') return null;
    const find = function (type) { return (w.objects || []).filter(function (x) { return x.type === type; })[0] || null; };
    let o = null, label = '';
    if (s.step === 'repair' || s.step === 'lobby') { o = find('portal'); label = 'Vieux portail'; }
    else if (s.step === 'tuto' || s.step === 'village') { o = w.byId.get('npc_gabin'); label = 'Gabin'; }
    else if (s.step === 'awake') { o = find('portal'); label = 'Vieux portail'; }
    if (!o) return null;
    const dx = o.x - p.x, dy = o.y - p.y;
    return { label: label, x: o.x, y: o.y, dist: Math.round(Math.hypot(dx, dy) / TS), arrow: I.quest.arrow(dx, dy) };
  }
  /** Un lit posé quelque part (l'île, une maison, la Ville…). */
  function hasBed(state) { for (const k in state.worlds) { const w = state.worlds[k]; if (w && w.objects && w.objects.some(function (o) { return o.type === 'bed'; })) return true; } return false; }
  /** Le prochain sommeil fait-il faire LE RÊVE ? (étape « dream », la femme pas encore dessinée) */
  function wantsDream(state) { const s = st(state); return !!s && s.step === 'dream' && !s.woman && !s.dr; }
  function beginDream(state, p, ev) { const s = st(state); if (!s) return; s.dp = 1; s.dpt = s.tt; ev.push({ type: 'dreamPick', pid: p.id }); }
  function view(state, p) {
    const s = st(state); if (!s || !p) return null;
    const Q = D.Q[s.step]; if (!Q || s.step === 'create' || s.step === 'wake') return { step: s.step, done: true, sig: s.step };
    const ch = D.CHAPTERS.filter(function (c) { return c.steps.indexOf(s.step) >= 0; })[0], T = tasks(state, s, p);
    return { step: s.step, n: ORDER.indexOf(s.step) + 1, total: ORDER.length, chapter: ch ? ch.name : '', title: Q.title, what: Q.what, why: Q.why, how: Q.how, hint: Q.hint,
      soft: !!Q.soft, tasks: T, target: Q.soft ? null : target(state, s, p), done: false, sig: s.step + '|' + T.map(function (x) { return (x.done ? 1 : 0) + ':' + (x.n | 0); }).join(',') };
  }

  I.saga = { woman: woman, traded: traded, done: done, SEED: SEED, destroy: destroy, st: st, on: on, init: init, start: start, pick: pick, talk: talk, portalGate: portalGate, press: press, tick: tick, ensure: ensure, applyDefs: applyDefs, view: view, wantsDream: wantsDream, beginDream: beginDream };
})((window.Iles = window.Iles || {}));
