/*
 * Logique des donjons (hôte). Salle par salle :
 *  - une salle de combat / d'élite / le caveau s'ACTIVE quand un joueur y entre franchement : ses portes se ferment, ses monstres apparaissent ;
 *  - quand le dernier monstre tombe, la salle est VAINCUE : portes ouvertes pour de bon (marque « épuisée », sauvegardée) ;
 *  - si tous les joueurs quittent la salle (évanouis…) avant la fin, elle se réinitialise : monstres retirés, portes rouvertes.
 *  - les coffres (trésor, caveau) et la fontaine (repos) se vident une seule fois. Le caveau n'ouvre ses coffres qu'une fois vaincu.
 * Aussi : entrée / sortie du donjon (interact) et commande de l'Astrolabe.
 */
(function (I) {
  const TS = I.config.TILE, FOREVER = I.dungeongen.FOREVER;
  const rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };

  function present(state) { const pts = []; for (const id in state.players) { const p = state.players[id]; if (!p.away) pts.push(p); } return pts; }

  function doorRects(world, room) { return room.doors.map(function (id) { const o = world.byId.get(id); return o ? { x: o.x, y: o.y - 8 } : null; }).filter(Boolean); }

  // ---------- monstres d'une salle ----------
  function spawnRoom(world, room, pts, ev) {
    if (room.type === 'boss') { world.mobs.push(world.dg.mv ? I.mirror.make(world, room, pts) : I.boss.make(world, room, Math.min(4, 1 + Math.floor(room.dist * 0.6)))); return 1; } // Multivers : ton reflet
    const D = world.D, nSp = I.mobGen.count(D), doors = doorRects(world, room);
    const tier = Math.min(4, 1 + Math.floor(room.dist * 0.6));
    const a = rnd(0, nSp - 1), b = rnd(0, nSp - 1), pool = [a, b];
    const solid = []; for (let i = 0; i < nSp; i++) if (I.mobGen.species(D, i).arch !== 'swarmer') solid.push(i);
    const total = room.type === 'vault' ? 5 : room.type === 'elite' ? 4 : Math.min(6, 3 + (room.dist >= 3 ? 1 : 0) + rnd(0, 1)), elites = room.type === 'vault' ? 2 : room.type === 'elite' ? 2 : (Math.random() < 0.2 ? 1 : 0);
    let made = 0;
    for (let k = 0; k < total; k++) {
      const elite = k < elites, si = elite && solid.length ? solid[rnd(0, solid.length - 1)] : pool[k % 2];
      for (let tr = 0; tr < 30; tr++) {
        const x = (room.x + 2 + Math.random() * (room.w - 4)) * TS, y = (room.y + 2 + Math.random() * (room.h - 4)) * TS, S = I.mobGen.species(D, si), e = { x: x, y: y, hw: 7, hh: 5 };
        if (I.collision.isBlocked(world, e) || !world.isWalkable(Math.floor(x / TS), Math.floor(y / TS))) continue;
        let bad = false;
        for (const p of pts) if (Math.hypot(p.x - x, p.y - y) < 90) bad = true;
        for (const d of doors) if (Math.hypot(d.x - x, d.y - y) < 40) bad = true;
        if (bad && tr < 25) continue;
        world.mobs.push(I.mobs.make(world, si, x, y, { id: 'dg' + room.id + '_' + (world.dg.rt.n = (world.dg.rt.n | 0) + 1), tier: tier + (elite && tier < 4 ? 0 : 0), elite: elite, room: room.id, k: k }));
        made++; break;
      }
    }
    return made;
  }

  function lock(world, room, pts) {
    const rects = doorRects(world, room);
    for (const d of rects) for (const p of pts) if (Math.hypot(p.x - d.x, p.y - d.y) < 14 && !world.roomAt(p.x, p.y, 0)) return false; // quelqu'un est dans l'encadrement : on attend
    for (const id of room.doors) world.setOpen(id, false);
    return true;
  }
  function unlock(world, room) { for (const id of room.doors) world.setOpen(id, true); }

  function activate(state, room, ev) {
    const world = state.world, rt = world.dg.rt[room.id] || (world.dg.rt[room.id] = {});
    const pts = present(state);
    if (!lock(world, room, pts)) return;
    rt.active = true; rt.empty = 0; rt.spawned = false;
    const n = spawnRoom(world, room, pts, ev);
    rt.spawned = true;
    if (room.type === 'boss' && I.story) { const bm = (world.mobs || []).filter(function (x) { return x.boss; })[0]; if (bm) I.story.bossStart(state, world, bm, ev); }
    ev.push({ type: 'dgLock', x: room.mx * TS, y: room.my * TS, vault: room.type === 'vault', boss: room.type === 'boss', mv: !!world.dg.mv }); // le message s'affiche chez tous ceux qui sont dans le donjon
    if (!n) clear(state, room, ev);
  }

  /** Pierre DOUBLE (flamme + givre, venin + foudre) : le gardien en laisse une avec une chance qui monte à chaque gardien sans pierre (40 %, 60 %, 80 %, puis 100 % : au moins une tous les 4 gardiens ; +30 % dans un donjon du multivers). Pierre de l'élément du gardien si elle existe. */
  function doubleStone(state, elem, bonus) {
    const f = state.progress.flags, pity = f.dblPity | 0;
    if (Math.random() >= Math.min(1, 0.4 + 0.2 * pity + (bonus || 0))) { f.dblPity = pity + 1; return null; }
    f.dblPity = 0;
    const own = elem === 'flame' || elem === 'frost' ? 'stone_flamefrost' : elem === 'venom' || elem === 'shock' ? 'stone_venomshock' : null;
    const id = own || (Math.random() < 0.5 ? 'stone_flamefrost' : 'stone_venomshock');
    return I.ITEMS[id] ? id : null;
  }

  function clear(state, room, ev) {
    const world = state.world, rt = world.dg.rt[room.id]; if (rt) { rt.active = false; rt.spawned = false; }
    unlock(world, room);
    const mk = world.markerOf(room); if (mk) world.state[mk.id] = { hp: 0, until: FOREVER };
    let art = null; const boss = room.type === 'boss', sh = boss ? 4 : room.type === 'vault' ? 2 : room.type === 'elite' || room.type === 'puzzle' ? 1 : 0;
    if (world.dg.mv && (boss || room.type === 'puzzle')) for (let i = 0, n = boss ? 6 : 2; i < n; i++) world.spawnDrop('mv_shard', 1, room.mx * TS + (i - (n - 1) / 2) * 9, room.my * TS + 14, true).z = 8; // fragments du multivers
    for (let i = 0; i < sh; i++) world.spawnDrop('dg_shard', 1, room.mx * TS + (i - (sh - 1) / 2) * 10, room.my * TS + 8, true).z = 8;
    if (boss) { // le gardien laisse un butin de caveau, déposé au centre de la salle
      const S = I.mobGen.species(world.D, I.boss.pickSpecies(world.D)), L = lootOf(world, true);
      if (S.elem !== 'none' && I.ITEMS['stone_' + S.elem]) L.push(['stone_' + S.elem, rnd(1, 2)]);
      const dbl = doubleStone(state, S.elem, world.dg.mv ? 0.3 : 0); if (dbl) { L.push([dbl, 1]); for (const q of present(state)) ev.push({ type: 'msg', pid: q.id, text: 'Une pierre double brille dans le butin du gardien !' }); }
      for (const l of L) for (let i = 0; i < l[1]; i++) world.spawnDrop(l[0], 1, room.mx * TS + (Math.random() - 0.5) * 36, room.my * TS + 6 + Math.random() * 14, true).z = 8;
      art = I.artifacts.kindOf(world); world.spawnDrop(art, 1, room.mx * TS, room.my * TS + 2, true).z = 14; // l'artefact : une pièce unique, au centre
    }
    if (!boss) I.talents.giveAll(state, room.type === 'puzzle' ? 45 : room.type === 'elite' ? 25 : room.type === 'vault' ? 15 : 18, ev); // XP d'une salle libérée (le gardien en donne via sa mort)
    ev.push({ type: 'dgClear', x: room.mx * TS, y: room.my * TS, vault: room.type === 'vault', boss: boss, art: art, pz: room.type === 'puzzle', mv: !!world.dg.mv });
    const gid = boss && I.story && I.story.guardianOf(world); // gardien de l'histoire : relique, tirade finale
    if (gid) { const fed = !!world.fedBoss; world.fedBoss = false; if (fed) for (let i = 0; i < 4; i++) world.spawnDrop('dg_shard', 1, room.mx * TS + (i - 1.5) * 12, room.my * TS + 16, true).z = 8; I.story.onGuardian(state, world, gid, fed, ev); }
  }

  function reset(state, room) {
    const world = state.world, rt = world.dg.rt[room.id]; if (rt) { rt.active = false; rt.spawned = false; }
    world.mobs = world.mobs.filter(function (m) { return m.room !== room.id; });
    if (world.mproj) world.mproj.length = 0;
    unlock(world, room);
  }

  function step(state, dt, ev) {
    const world = state.world, dg = world.dg; if (!dg) return;
    const pts = present(state);
    if (dg.mv) I.multiverse.step(state, dt, ev, pts); // énigmes à runes
    for (const room of dg.rooms) {
      if (room.type !== 'fight' && room.type !== 'elite' && room.type !== 'vault' && room.type !== 'boss') continue;
      if (world.isCleared(room)) continue;
      const rt = dg.rt[room.id] || (dg.rt[room.id] = {});
      let inside = 0, deep = 0;
      for (const p of pts) { if (world.roomAt(p.x, p.y, 0) === room) inside++; if (world.roomAt(p.x, p.y, 20) === room) deep++; }
      if (!rt.active) { if (deep) activate(state, room, ev); continue; }
      if (!inside) { rt.empty = (rt.empty || 0) + dt; if (rt.empty > 4) reset(state, room); continue; }
      rt.empty = 0;
      let alive = 0; for (const m of world.mobs) if (m.room === room.id) alive++;
      if (rt.spawned && alive === 0) clear(state, room, ev);
    }
  }

  // ---------- butin ----------
  function lootOf(world, vault) {
    const out = [], ELEMS = I.ENCH.ELEM_ORDER, D = world.D;
    const shards = vault ? rnd(2, 3) : (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
    if (shards) out.push(['dg_shard', shards]);
    const stones = vault ? 2 : Math.random() < 0.4 ? 1 : 0;
    const dblChest = vault && Math.random() < 0.08 ? (Math.random() < 0.5 ? 'stone_flamefrost' : 'stone_venomshock') : null; // un caveau cache parfois une pierre double
    for (let i = 0; i < stones; i++) out.push(['stone_' + ELEMS[rnd(0, ELEMS.length - 1)], 1]);
    if (dblChest) out.push([dblChest, 1]);
    const ore = D.ores[rnd(0, D.ores.length - 1)];
    if (ore) out.push([ore.type.slice(4) + '_bar', vault ? rnd(4, 6) : rnd(2, 4)]);
    if (vault) out.push(['crystal', rnd(2, 3)]); else if (Math.random() < 0.4) out.push(['crystal', 1]);
    return out.filter(function (l) { return I.ITEMS[l[0]]; });
  }

  // ---------- interactions (appelées depuis harvest.interact) ----------
  function interact(state, p, o, ev) {
    const world = state.world;
    switch (o.def.action) {
      case 'dgEnter': {
        const tx = Math.round((o.x - 8) / TS), ty = Math.round((o.y - 16) / TS);
        ev.push({ type: 'msg', pid: p.id, text: o.type === 'mv_gate' ? 'Tu traverses le miroir…' : 'Tu t’enfonces dans le donjon…' });
        I.dimension.go(state, p, 'g:' + world.D.seed + ':' + tx + ':' + ty, ev);
        break;
      }
      case 'dgExit': {
        const g = world.dg.gate;
        I.dimension.go(state, p, world.dg.parent, ev, { x: g.tx * TS + 8, y: g.ty * TS + 16 + 34 });
        break;
      }
      case 'dgChest': {
        if (world.isDepleted(o)) return;
        const room = world.roomAt(o.x, o.y - 4, 0);
        if (room && (room.type === 'vault' || room.type === 'boss') && !world.isCleared(room)) { ev.push({ type: 'msg', pid: p.id, text: room.type === 'boss' ? 'Le gardien veille sur ces coffres.' : 'Les gardiens veillent encore sur le caveau.' }); return; }
        world.state[o.id] = { hp: 0, until: FOREVER };
        for (const l of lootOf(world, !!(room && (room.type === 'vault' || room.type === 'boss')))) for (let i = 0; i < l[1]; i++) world.spawnDrop(l[0], 1, o.x + (Math.random() - 0.5) * 14, o.y - 2, true).z = 8;
        ev.push({ type: 'dgChest', pid: p.id, x: o.x, y: o.y - 6 });
        break;
      }
      case 'dgFountain': {
        if (world.isDepleted(o)) return;
        world.state[o.id] = { hp: 0, until: FOREVER };
        for (const q of present(state)) if (Math.hypot(q.x - o.x, q.y - o.y) < 60) { q.hp = I.vitals.maxOf(q); q.hun = Math.min(I.vitals.MAXHUN, q.hun + 35); q.st = { poison: 0, burn: 0, slow: 0, stun: 0 }; }
        ev.push({ type: 'dgFountain', pid: p.id, x: o.x, y: o.y - 8 });
        ev.push({ type: 'msg', pid: p.id, text: 'L’eau claire te soigne et te rassasie. Elle se tarit.' });
        break;
      }
      case 'astro': ev.push({ type: 'openAstro', pid: p.id }); break;
      default: break;
    }
  }

  // ---------- Astrolabe : liste des dimensions visitées, voyage ----------
  function astroOf(world) { for (const o of world.structures) if (o.type === 'astrolabe' || o.type === 'portal_gold') return o; return null; } // (le portail d'or de la fin de l'histoire fait office d'Astrolabe)

  /** Dimensions que l'on peut rejoindre (la plus récente d'abord) : [{ seed, name, pal, arch, here: [ids des joueurs sur place] }]. */
  function destinations(state) {
    const log = state.progress.flags.dimLog || [], out = [];
    for (let i = log.length - 1; i >= 0; i--) {
      const D = I.dimgen.describe(log[i]), here = [];
      for (const id in state.players) { const q = state.players[id]; if (!q.away && q.dim === 'd:' + D.seed) here.push(id); }
      out.push({ seed: D.seed, name: I.dimension.name(D.seed) || D.name, pal: D.pal, nat: !!D.nat, a: D.a, b: D.b, here: here });
    }
    return out;
  }

  function travelCommand(state, p, seed, ev) {
    if (p.dim !== 'lobby' || state.dim !== 'lobby') return { ok: false, reason: 'lobby' };
    const o = astroOf(state.world);
    if (!o) return { ok: false, reason: 'none' };
    if (Math.hypot(p.x - o.x, p.y - 6 - o.y) > 90) return { ok: false, reason: 'far' };
    const log = state.progress.flags.dimLog || [];
    if (!Number.isInteger(seed) || log.indexOf(seed) < 0) return { ok: false, reason: 'unknown' };
    if (!I.dimension.go(state, p, 'd:' + seed, ev)) return { ok: false, reason: 'busy' };
    ev.push({ type: 'msg', pid: p.id, text: 'L’Astrolabe tourne… le portail s’ouvre sur ' + (I.dimension.name(seed) || 'la dimension') + '.' });
    return { ok: true };
  }

  I.dungeon = { doubleStone: doubleStone, step: step, interact: interact, lootOf: lootOf, destinations: destinations, travelCommand: travelCommand, astroOf: astroOf, activate: activate, clear: clear, reset: reset, lock: lock, unlock: unlock, present: present };
})((window.Iles = window.Iles || {}));
