/*
 * Énigmes du donjon du Multivers (hôte). Une salle « puzzle » s'ACTIVE quand un joueur y entre franchement : les portes se ferment ; on la résout ou
 * on en sort (elle se réinitialise si tout le monde la quitte). Résolue = salle vaincue (portes ouvertes, marque sauvegardée, éclats).
 *  - « seq » (séquence) : 4 runes de couleur ; la salle montre une suite de 3 à 5 runes (elles s'allument une à une), puis on la rejoue en touchant les
 *    runes (touche F). Une erreur coûte un peu de vie et la suite est remontrée.
 *  - « tog » (reflets) : 5 runes en ligne, toucher une rune change son état ET celui de ses voisines ; il faut toutes les allumer. Le départ est mélangé à
 *    partir de l'état résolu avec de vraies pressions : toujours soluble.
 * Une rune allumée = objet « épuisé » (sprite `mv_rune_lit`), donc sauvegardé et diffusé comme les portes.
 */
(function (I) {
  const TS = I.config.TILE;
  const rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  const say = function (ev, pts, text) { for (const p of pts) ev.push({ type: 'msg', pid: p.id, text: text }); };

  function runesOf(world, room, rt) {
    if (rt.runes) return rt.runes;
    const out = []; world.byId.forEach(function (o) { if (o.type === 'mv_rune' && world.roomAt(o.x, o.y - 4, 0) === room) out.push(o); });
    out.sort(function (a, b) { return room.pz === 'seq' ? (a.variant - b.variant) : (a.x - b.x); });
    return (rt.runes = out);
  }
  const setLit = function (world, o, on) { world.setOpen(o.id, on); };
  const dark = function (world, rt) { for (const o of rt.runes) setLit(world, o, false); };
  const tone = function (ev, o, i) { ev.push({ type: 'mvTone', i: i % 4, x: o.x, y: o.y - 8, c: I.MULTI.RUNES[i % 4] }); };

  function begin(state, room, rt, ev, pts) {
    const world = state.world;
    if (!I.dungeon.lock(world, room, pts)) return;
    rt.active = true; rt.empty = 0; rt.pos = 0; rt.cd = 0; rt.fl = {}; rt.runes = null;
    runesOf(world, room, rt); dark(world, rt);
    ev.push({ type: 'dgLock', x: room.mx * TS, y: room.my * TS, mv: true, pz: true });
    if (room.pz === 'seq') {
      const L = 3 + (room.dist >= 3 ? 1 : 0) + (Math.random() < 0.5 ? 1 : 0); rt.seq = []; for (let i = 0; i < L; i++) rt.seq.push(rnd(0, 3));
      rt.ph = 'show'; rt.si = 0; rt.show = false; rt.tm = 1.6;
      say(ev, pts, 'Retiens la suite des runes, puis touche-les dans le même ordre (F).');
    } else {
      const n = rt.runes.length; rt.on = new Array(n).fill(true);
      do { rt.on.fill(true); for (let k = rnd(3, 5); k > 0; k--) press(rt, rnd(0, n - 1)); } while (rt.on.every(Boolean));
      rt.runes.forEach(function (o, i) { setLit(world, o, rt.on[i]); });
      say(ev, pts, 'Allume toutes les runes : chacune change aussi ses voisines.');
    }
  }
  function press(rt, i) { for (let k = i - 1; k <= i + 1; k++) if (k >= 0 && k < rt.on.length) rt.on[k] = !rt.on[k]; }

  function reset(state, room, rt) {
    const world = state.world; rt.active = false; if (rt.runes) dark(world, rt);
    I.dungeon.unlock(world, room);
  }
  function solve(state, room, rt, ev) {
    const world = state.world;
    for (const o of rt.runes) setLit(world, o, true);
    ev.push({ type: 'mvSolve', x: room.mx * TS, y: room.my * TS });
    I.dungeon.clear(state, room, ev);
  }

  function step(state, dt, ev, pts) {
    const world = state.world, dg = world.dg;
    for (const room of dg.rooms) {
      if (room.type !== 'puzzle' || world.isCleared(room)) continue;
      const rt = dg.rt[room.id] || (dg.rt[room.id] = {});
      let inside = 0, deep = 0;
      for (const p of pts) { if (world.roomAt(p.x, p.y, 0) === room) inside++; if (world.roomAt(p.x, p.y, 20) === room) deep++; }
      if (!rt.active) { if (deep) begin(state, room, rt, ev, pts); continue; }
      if (!inside) { rt.empty = (rt.empty || 0) + dt; if (rt.empty > 4) reset(state, room, rt); continue; }
      rt.empty = 0; rt.cd = Math.max(0, rt.cd - dt);
      for (const k in rt.fl) { rt.fl[k] -= dt; if (rt.fl[k] <= 0) { delete rt.fl[k]; setLit(world, rt.runes[k], false); } } // éclat bref d'une rune touchée
      if (room.pz !== 'seq' || rt.ph !== 'show') continue;
      rt.tm -= dt; if (rt.tm > 0) continue;
      if (rt.show) { setLit(world, rt.runes[rt.seq[rt.si]], false); rt.show = false; rt.si++; rt.tm = 0.3; }
      else if (rt.si >= rt.seq.length) { rt.ph = 'input'; rt.pos = 0; say(ev, pts, 'À toi : rejoue la suite.'); }
      else { const i = rt.seq[rt.si], o = rt.runes[i]; setLit(world, o, true); tone(ev, o, i); rt.show = true; rt.tm = 0.55; }
    }
  }

  /** Un joueur touche une rune (touche F). */
  function rune(state, p, o, ev) {
    const world = state.world, dg = world.dg; if (!dg || !dg.mv) return;
    const room = world.roomAt(o.x, o.y - 4, 0); if (!room || room.type !== 'puzzle') return;
    const msg = function (t) { ev.push({ type: 'msg', pid: p.id, text: t }); };
    if (world.isCleared(room)) { msg('Les reflets sont apaisés : la rune brille doucement.'); return; }
    const rt = dg.rt[room.id]; if (!rt || !rt.active || !rt.runes) { msg('La rune reste muette. Avance dans la salle.'); return; }
    if (rt.cd > 0) return; rt.cd = 0.25;
    const i = rt.runes.indexOf(o); if (i < 0) return;
    if (room.pz === 'seq') {
      if (rt.ph !== 'input') { msg('Observe d’abord la suite.'); return; }
      if (i === rt.seq[rt.pos]) {
        rt.fl[i] = 0.4; setLit(world, o, true); tone(ev, o, i); rt.pos++;
        if (rt.pos >= rt.seq.length) solve(state, room, rt, ev);
      } else {
        ev.push({ type: 'cfx', k: 'ring', x: o.x, y: o.y - 6, r: 26, c: '#ff4a5a', life: 0.4 }, { type: 'mvFail', x: o.x, y: o.y - 8 });
        I.mobs.hurtPlayer(state, p, 6, o.x, o.y, 0, 'none', ev);
        dark(world, rt); rt.fl = {}; rt.ph = 'show'; rt.si = 0; rt.show = false; rt.tm = 1.4; rt.pos = 0;
        msg('Mauvaise rune… la suite se rejoue.');
      }
    } else {
      press(rt, i); rt.runes.forEach(function (r, k) { setLit(world, r, rt.on[k]); }); tone(ev, o, i);
      if (rt.on.every(Boolean)) solve(state, room, rt, ev);
    }
  }

  I.multiverse = { step: step, rune: rune };
})((window.Iles = window.Iles || {}));
