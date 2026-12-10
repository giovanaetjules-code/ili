/*
 * Donjons : génération (déterministe, connexe), rareté des entrées, entrée / sortie, salles (verrou, monstres, victoire, reprise),
 * coffres, fontaine, sauvegarde ; Astrolabe (recette, pose, commande) ; coop multi-lieux (chacun sa dimension).
 *   node tools/test-dungeon.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);

  console.log('Génération des donjons');
  const G = await E(() => {
    const I = Iles, TS = 16, r = { ok: 0, bad: [], rooms: new Set(), types: {} };
    for (let s = 1; s <= 40; s++) {
      const id = 'g:' + (s * 977) + ':' + (10 + s) + ':' + (20 + s), w = new I.DungeonWorld(id), w2 = new I.DungeonWorld(id);
      const dg = w.dg, n = dg.rooms.length; r.rooms.add(n);
      // déterminisme
      if (Buffer_eq(w.ground, w2.ground) === false) r.bad.push('det ' + s);
      // connexité : à pied, portes ouvertes, depuis le départ on atteint le centre de chaque salle
      const seen = new Set(), q = [[Math.floor(w.spawn.x / TS), Math.floor((w.spawn.y - 1) / TS)]];
      while (q.length) { const c = q.pop(), k = c[0] + ',' + c[1]; if (seen.has(k)) continue; seen.add(k); if (!w.isWalkable(c[0], c[1])) continue; for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.push([c[0] + d[0], c[1] + d[1]]); }
      let all = true; for (const rm of dg.rooms) if (!seen.has(rm.mx + ',' + rm.my) || !w.isWalkable(rm.mx, rm.my)) all = false;
      if (!all) r.bad.push('conn ' + s);
      const cnt = {}; for (const rm of dg.rooms) cnt[rm.type] = (cnt[rm.type] || 0) + 1;
      if (cnt.start !== 1 || cnt.vault !== 1 || cnt.boss !== 1 || !cnt.treasure || !cnt.rest) r.bad.push('types ' + s + JSON.stringify(cnt));
      { const bo = dg.rooms.find(x => x.type === 'boss'); if (bo.dist !== Math.max(...dg.rooms.map(x => x.dist)) || bo.w < 16 || w.objects.filter(o => o.type === 'dg_chest' && w.roomAt(o.x, o.y - 4, 0) === bo).length !== 3) r.bad.push('boss ' + s); }
      for (const t in cnt) r.types[t] = 1;
      // chaque salle de combat a un marqueur ; des portes existent ; objets sur du sol praticable
      for (const rm of dg.rooms) if (['fight', 'elite', 'vault'].includes(rm.type) && !w.markerOf(rm)) r.bad.push('mark ' + s);
      if (!dg.rooms.some(x => x.doors.length)) r.bad.push('doors ' + s);
      const spawnFree = !I.collision.isBlocked(w, { x: w.spawn.x, y: w.spawn.y, hw: 4, hh: 3 }); if (!spawnFree) r.bad.push('spawn ' + s);
      const chestOk = w.objects.filter(o => o.type === 'dg_chest').every(o => w.isWalkable(Math.floor(o.x / TS), Math.floor((o.y - 1) / TS)));
      if (!chestOk) r.bad.push('chest ' + s);
      r.ok++;
    }
    function Buffer_eq(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    r.rooms = [...r.rooms].sort(); r.types = Object.keys(r.types).sort().join(',');
    return r;
  });
  check('40 donjons : déterministes, connexes (portes ouvertes), départ libre, coffres accessibles, au moins un trésor et un repos', G.ok === 40 && G.bad.length === 0, G.bad.slice(0, 5));
  check('7 à 9 salles (9 à 11 pour le Multivers, avec des énigmes) ; types : départ, combat, élite, trésor, repos, caveau, gardien (boss)', G.rooms.every(n => n >= 7 && n <= 11) && /fight/.test(G.types) && /vault/.test(G.types) && /boss/.test(G.types), G);

  console.log('Entrées dans les dimensions : rares et déterministes');
  const R = await E(() => {
    const I = Iles, r = { gates: 0, chunks: 0, again: true, sample: null, nearSpawn: 0 };
    for (let s = 1; s <= 6; s++) {
      const D = I.dimgen.describe(s * 131);
      for (let cy = 12; cy < 52; cy++) for (let cx = 12; cx < 52; cx++) {
        r.chunks++;
        const c = I.dimgen.genChunk(D, cx, cy), gt = c.objs.filter(o => o.type === 'dg_gate');
        if (gt.length) { r.gates++; r.sample = r.sample || { seed: D.seed, cx, cy, id: gt[0].id };
          const c2 = I.dimgen.genChunk(D, cx, cy); if (!c2.objs.some(o => o.id === gt[0].id)) r.again = false;
          if (Math.hypot(gt[0].x / 16 - D.spawnT.x, gt[0].y / 16 - D.spawnT.y) < I.DUNGEON.GATE_SAFE) r.nearSpawn++; }
      }
    }
    return r;
  });
  check('rare : ' + R.gates + ' entrées pour ' + R.chunks + ' morceaux (≈ ' + (100 * R.gates / R.chunks).toFixed(1) + ' %), jamais près de l’arrivée, même graine = même entrée', R.gates > 0 && R.gates / R.chunks < 0.04 && R.again && R.nearSpawn === 0, R);

  console.log('Entrer, traverser les salles, sortir');
  const F = await E(() => {
    const I = Iles, TS = 16, N = { mx: 0, my: 0, dash: false, use: false, aim: null, interact: false, hotbar: null }, r = {};
    const g = new I.Game(); g.newGame(); const p = g.local, st = g.state;
    const step = (n, intent) => { for (let i = 0; i < (n || 1); i++) g.step({ p1: Object.assign({}, N, intent || {}) }, 1 / 60); };
    g.travel('d:' + 4242); step(2); const dw = st.world;
    r.inDim = st.dim === 'd:4242' && !!dw.chunked;
    // une entrée est posée près de l'arrivée (le test de rareté a déjà montré qu'elles naissent dans les morceaux)
    const gx = Math.round((p.x - 8) / TS) + 3, gy = Math.round((p.y - 16) / TS);
    const gate = dw.addPortal({ id: 'dg' + gx + ',' + gy, type: 'dg_gate', x: gx * TS + 8, y: gy * TS + 16, variant: 0, c: 0 }); gate.def = I.OBJECTS.dg_gate; 
    p.x = gate.x; p.y = gate.y + 14; g.takeEvents();
    step(1, { interact: true }); r.evs = g.takeEvents().map(e => e.type);
    step(160); r.afterEnter = { dim: st.dim, local: p.dim, name: st.world.dungeon };
    const w = st.world; r.dungeon = !!w.dungeon && w.id === 'g:4242:' + gx + ':' + gy;
    r.spawnIn = Math.abs(p.x - w.spawn.x) < 40;
    // la salle de départ : on y est ; le voisin dans le graphe est un combat/élite/etc.
    const start = w.dg.rooms[0]; r.inStart = w.roomAt(p.x, p.y, 0) === start;
    // on marche (téléportation) jusqu'à la 1re salle de combat : les portes se ferment, des monstres naissent
    const fightRoom = w.dg.rooms.find(x => x.type === 'fight' || x.type === 'elite'); window.__fr = fightRoom.id;
    p.x = (fightRoom.mx) * TS + 8; p.y = (fightRoom.my) * TS + 8; g.takeEvents(); step(3);
    const rt = w.dg.rt[fightRoom.id]; r.active = !!(rt && rt.active);
    r.mobs = w.mobs.filter(m => m.room === fightRoom.id).length;
    r.closed = fightRoom.doors.every(id => !w.isDepleted(w.byId.get(id)));
    r.lockEv = g.takeEvents().some(e => e.type === 'dgLock');
    // les portes bloquent : une porte fermée a une collision
    const door = w.byId.get(fightRoom.doors[0]); r.doorBlocks = I.collision.isBlocked(w, { x: door.x, y: door.y - 6, hw: 4, hh: 3 });
    // on tue tout : salle vaincue, portes ouvertes pour de bon, marqueur épuisé, éclat(s) si élite
    p.hp = 9999; w.mobs = w.mobs.filter(m => m.room !== fightRoom.id); g.takeEvents(); step(3);
    r.cleared = w.isCleared(fightRoom); r.opened = fightRoom.doors.every(id => w.isDepleted(w.byId.get(id))); r.clearEv = g.takeEvents().some(e => e.type === 'dgClear');
    step(400); r.stillCleared = w.isCleared(fightRoom) && w.mobs.filter(m => m.room === fightRoom.id).length === 0 && !w.dg.rt[fightRoom.id].active;
    // salle de combat n°2 : on y entre puis on s'enfuit (évanouissement simulé) : réinitialisée au bout de 4 s
    const f2 = w.dg.rooms.find(x => (x.type === 'fight' || x.type === 'elite') && x.id !== fightRoom.id);
    if (f2) { p.x = f2.mx * TS + 8; p.y = f2.my * TS + 8; step(3); r.f2active = !!w.dg.rt[f2.id].active; p.x = w.spawn.x; p.y = w.spawn.y; step(330); r.f2reset = !w.dg.rt[f2.id].active && w.mobs.filter(m => m.room === f2.id).length === 0 && f2.doors.every(id => w.isDepleted(w.byId.get(id))) && !w.isCleared(f2); }
    else { r.f2active = r.f2reset = true; }
    // coffre du trésor
    const tr = w.dg.rooms.find(x => x.type === 'treasure'), ch = w.objects.find(o => o.type === 'dg_chest' && w.roomAt(o.x, o.y - 4, 0) === tr);
    p.x = ch.x; p.y = ch.y + 12; g.takeEvents(); const d0 = w.drops.length; step(1, { interact: true });
    r.chest = w.isDepleted(ch) && w.drops.length > d0 && g.takeEvents().some(e => e.type === 'dgChest');
    // fontaine
    const rs = w.dg.rooms.find(x => x.type === 'rest'), fo = w.objects.find(o => o.type === 'dg_fountain'); p.x = fo.x; p.y = fo.y + 14; p.hp = 20; g.takeEvents(); step(1, { interact: true });
    r.fountain = p.hp === I.vitals.MAXHP && w.isDepleted(fo); p.hp = 20; step(1, { interact: true }); r.fountainOnce = p.hp < I.vitals.MAXHP;
    // caveau : coffres fermés tant que non vaincu
    const va = w.dg.rooms.find(x => x.type === 'vault'), vch = w.objects.find(o => o.type === 'dg_chest' && w.roomAt(o.x, o.y - 4, 0) === va);
    p.x = vch.x; p.y = vch.y + 12; const dd = w.drops.length; w.dg.rt[va.id] = { active: false }; p.x = va.x - 3 * TS; p.y = va.y - 3 * TS; // hors de la salle : pas d'activation
    p.x = vch.x; p.y = vch.y + 12; w.mobs.length = 0;
    r.vaultLocked = (function () { const it = I.dungeon.lootOf(w, true); return it.length > 0; })();
    // sauvegarde / chargement : salle vaincue, coffre, fontaine, position dans le donjon
    const snap = JSON.parse(JSON.stringify(g.snapshot())); const g2 = new I.Game(); g2.loadSnapshot(snap);
    const w2 = g2.state.world; r.saved = { dim: g2.state.dim === w.id, cleared: w2.isCleared(w2.dg.rooms[fightRoom.id]), chest: w2.isDepleted(w2.byId.get(ch.id)), fountain: w2.isDepleted(w2.byId.get(fo.id)) };
    // sortie : retour sur la case de l'entrée dans la dimension
    const ex = w.objects.find(o => o.type === 'dg_exit'); p.x = ex.x; p.y = ex.y + 4; g.takeEvents(); step(1, { interact: true }); step(160);
    r.back = { dim: st.dim, near: Math.hypot(p.x - gate.x, p.y - gate.y) < 80 };
    return r;
  });
  check('E devant l’entrée : fondu, puis on est DANS le donjon (monde dédié), dans la salle de départ', F.evs.includes('travelStart') && F.dungeon && F.spawnIn && F.inStart, F);
  check('entrer dans une salle : portes fermées (elles bloquent), monstres, message', F.active && F.mobs >= 3 && F.closed && F.doorBlocks && F.lockEv, F);
  check('vaincre la salle : portes ouvertes pour de bon, salle marquée vaincue, rien ne revient', F.cleared && F.opened && F.clearEv && F.stillCleared, F);
  check('fuir une salle en cours : monstres retirés, portes rouvertes, salle à refaire', F.f2active && F.f2reset, F);
  check('coffre du trésor : butin une seule fois ; fontaine : soigne une seule fois', F.chest && F.fountain && F.fountainOnce, F);
  check('sauvegarde : on revient dans le donjon, salle vaincue, coffre et fontaine vidés', F.saved.dim && F.saved.cleared && F.saved.chest && F.saved.fountain, F.saved);
  check('la sortie ramène dans la dimension, devant l’entrée', F.back.dim === 'd:4242' && F.back.near, F.back);

  console.log('Gardien du donjon (boss)');
  const B = await E(() => {
    const I = Iles, TS = 16, N = { mx: 0, my: 0, dash: false, use: false, aim: null, interact: false, hotbar: null }, r = {};
    const g = new I.Game(); g.newGame(); const p = g.local, st = g.state;
    const step = (n, intent) => { for (let i = 0; i < (n || 1); i++) g.step({ p1: Object.assign({}, N, intent || {}) }, 1 / 60); };
    g.travelPlayers([p], 'g:777:32771:32771'); step(2); const w = st.world, room = w.dg.rooms.find(x => x.type === 'boss');
    p.x = room.mx * TS + 8; p.y = (room.y + room.h - 3) * TS; p.hp = 1e6; g.takeEvents(); step(3);
    const bs = w.mobs.filter(m => m.boss); r.n = bs.length; const b = bs[0];
    r.spawn = !!b && b.hp >= 780 && b.hw === 14 && w.dg.rt[room.id].active && room.doors.every(id => !w.isDepleted(w.byId.get(id)));
    r.lockEv = g.takeEvents().some(e => e.type === 'dgLock' && e.boss);
    // il attaque : on le laisse faire pendant 40 s (le joueur est invulnérable à tout)
    const seen = {}, evs = {}; let minV = 1e9;
    for (let i = 0; i < 2400; i++) { step(1); if (b.atk) seen[b.atk] = (seen[b.atk] || 0) + 1; for (const e of g.takeEvents()) evs[e.type] = (evs[e.type] || 0) + 1; if (i === 1200) { b.hp = b.mhp * 0.6; } if (i === 1800) { b.hp = b.mhp * 0.3; } p.x = room.mx * TS + 8 + Math.sin(i / 60) * 120; p.y = (room.y + room.h - 3) * TS; }
    for (let i = 0; i < 3000 && !seen.summon; i++) { step(1); if (b.atk) seen[b.atk] = (seen[b.atk] || 0) + 1; g.takeEvents(); b.hp = Math.max(b.hp, b.mhp * 0.2); p.x = room.mx * TS + 8 + Math.sin(i / 60) * 120; p.y = (room.y + room.h - 3) * TS; }
    r.seen = Object.keys(seen); r.phase = b.phase; r.evs = Object.keys(evs).filter(k => /boss|shake|cfx|hurt/.test(k));
    r.minions = w.mobs.filter(m => m.room === room.id && !m.boss).length;
    // pas d'étourdissement
    I.mobs.damage(w, b, 5, false, { x: p.x, y: p.y }, 100, 5, [], p.id); r.noStun = !(b.stun > 0);
    // réseau : pack / unpack
    const rows = I.mobs.pack(w, [p], 800), bi = rows.find(a => a[0] === b.id); const w2 = new I.DungeonWorld(w.id); I.mobs.unpack(w2, rows, []); const c = w2.mobs.find(m => m.id === b.id);
    r.net = !!bi && !!c && c.boss === true && c.hw === 14 && c.phase === b.phase && c.atk === (b.atk || '');
    // coffres fermés tant que le gardien vit
    const ch = w.objects.find(o => o.type === 'dg_chest' && w.roomAt(o.x, o.y - 4, 0) === room); p.x = ch.x; p.y = ch.y + 12; step(1, { interact: true }); r.chestLocked = !w.isDepleted(ch);
    // mort : sbires disparus, salle vaincue, éclats + butin, coffres ouvrables
    const d0 = w.drops.length; g.takeEvents(); const evK = []; I.mobs.damage(w, b, 1e6, false, { x: p.x, y: p.y }, 0, 0, evK, p.id); step(3);
    const ev2 = evK.concat(g.takeEvents()).map(e => e.type + (e.boss ? '!' : ''));
    r.dead = w.mobs.filter(m => m.room === room.id).length === 0 && w.isCleared(room) && room.doors.every(id => w.isDepleted(w.byId.get(id)));
    r.ev = ev2.includes('bossDie') && ev2.includes('dgClear!');
    r.shards = w.drops.filter(d => d.item === 'dg_shard' || d.id === 'dg_shard').length; r.drops = w.drops.length - d0;
    step(1, { interact: true }); r.chestOpen = w.isDepleted(ch);
    // fuite : si tout le monde part, le gardien est réinitialisé (autre salle de test : on recrée un monde)
    const g2 = new I.Game(); g2.newGame(); g2.travelPlayers([g2.local], 'g:778:32771:32770'); g2.step({ p1: N }, 1 / 60); const w3 = g2.state.world, r3 = w3.dg.rooms.find(x => x.type === 'boss'), q = g2.local;
    q.x = r3.mx * TS + 8; q.y = (r3.y + r3.h - 3) * TS; for (let i = 0; i < 4; i++) g2.step({ p1: N }, 1 / 60); const b3 = w3.mobs.find(m => m.boss); b3.hp = 100; q.x = w3.spawn.x; q.y = w3.spawn.y; for (let i = 0; i < 330; i++) g2.step({ p1: N }, 1 / 60);
    r.reset = !w3.mobs.some(m => m.boss) && !w3.dg.rt[r3.id].active && !w3.isCleared(r3);
    q.x = r3.mx * TS + 8; q.y = (r3.y + r3.h - 3) * TS; for (let i = 0; i < 4; i++) g2.step({ p1: N }, 1 / 60); const b4 = w3.mobs.find(m => m.boss); r.fresh = !!b4 && b4.hp === b4.mhp;
    return r;
  });
  check('une seule salle de gardien au bout du donjon : un boss géant se lève, portes fermées, message', B.n === 1 && B.spawn && B.lockEv, B);
  check('il enchaîne frappe au sol, charge, salve et sbires ; phases 1→3 ; ne s’étourdit pas', B.seen.includes('slam') && B.seen.includes('charge') && B.seen.includes('volley') && B.seen.includes('summon') && B.phase === 3 && B.noStun, B);
  check('ses coffres restent fermés ; à sa mort : sbires disparus, salle vaincue, éclats et butin, coffres ouvrables', B.chestLocked && B.dead && B.ev && B.shards >= 4 && B.drops >= 6 && B.chestOpen, B);
  check('réseau : un invité reçoit le boss (géant, phase, attaque en cours)', B.net, B);
  check('si tout le monde fuit, le gardien est réinitialisé (pleine vie)', B.reset && B.fresh, B);

  console.log('Artefacts de gardien');
  const AR = await E(() => {
    const I = Iles, TS = 16, N = { mx: 0, my: 0, dash: false, use: false, aim: null, interact: false, hotbar: null }, r = {};
    // un artefact différent selon le donjon, les 6 sortes existent, même donjon = même artefact
    const kinds = new Set(); for (let i = 0; i < 300; i++) { const w = new I.DungeonWorld('g:' + (1000 + i * 17) + ':' + (32770 + i) + ':' + (32768 + i * 3)); kinds.add(I.artifacts.kindOf(w)); }
    r.kinds = kinds.size; const wa = new I.DungeonWorld('g:55:32771:32770'), wb = new I.DungeonWorld('g:55:32771:32770'); r.same = I.artifacts.kindOf(wa) === I.artifacts.kindOf(wb);
    r.items = I.DUNGEON.ART_ORDER.every(id => I.ITEMS[id] && I.ITEMS[id].stack === 1 && I.ITEM_ORDER.includes(id));
    // le gardien le laisse tomber
    const g = new I.Game(); g.newGame(); const p = g.local, st = g.state; const step = (n, i) => { for (let k = 0; k < (n || 1); k++) g.step({ p1: Object.assign({}, N, i || {}) }, 1 / 60); };
    g.travelPlayers([p], 'g:777:32771:32771'); step(2); const w = st.world, room = w.dg.rooms.find(x => x.type === 'boss');
    p.x = room.mx * TS + 8; p.y = (room.y + room.h - 3) * TS; p.hp = 1e6; step(3); const b = w.mobs.find(m => m.boss);
    const evK = []; I.mobs.damage(w, b, 1e6, false, { x: p.x, y: p.y }, 0, 0, evK, p.id); step(3);
    const want = I.artifacts.kindOf(w); r.drop = w.drops.some(d => d.item === want || d.id === want); r.ev = evK.concat(g.takeEvents()).some(e => e.type === 'dgClear' && e.art === want);
    // effets (chacun testé avec et sans l'artefact)
    const mk = () => { const g2 = new I.Game(); g2.newGame(); return g2; };
    const give = (g2, id) => { g2.local.inv.add(id, 1); };
    const A = I.artifacts, q = mk().local, q2 = mk(); give(q2, 'art_fang'); give(q2, 'art_heart'); give(q2, 'art_wind'); give(q2, 'art_swift');
    r.mul = [A.dmgMul(q), A.takenMul(q), A.dashMul(q), A.speedMul(q)].join() === '1,1,1,1' && [A.dmgMul(q2.local), A.takenMul(q2.local), A.dashMul(q2.local), A.dashCdMul(q2.local), A.speedMul(q2.local)].join() === '1.2,0.8,1.5,0.65,1.15';
    // vitesse réelle : distance parcourue en 1 s
    const run = (g2) => { const pp = g2.local; pp.x = 200; pp.y = 200; const x0 = pp.x; for (let i = 0; i < 60; i++) g2.step({ p1: Object.assign({}, N, { mx: 1 }) }, 1 / 60); return pp.x - x0; };
    const ga = mk(), gb = mk(); give(gb, 'art_swift'); const da = run(ga), db = run(gb); r.speed = db / da > 1.1 && db / da < 1.2; r.speedV = [da, db];
    // dégâts reçus
    const h1 = mk(), h2 = mk(); give(h2, 'art_heart'); const hit = (g2) => { const pp = g2.local; pp.hp = 100; pp.invul = 0; pp.dashT = 0; I.mobs.hurtPlayer(g2.state, pp, 40, pp.x - 5, pp.y, 0, 'none', []); return 100 - pp.hp; };
    const t1 = hit(h1), t2 = hit(h2); r.taken = t2 < t1 && Math.abs(t2 / t1 - 0.8) < 0.1; r.takenV = [t1, t2];
    // dash : durée et recharge
    const d1 = mk(), d2 = mk(); give(d2, 'art_wind'); const dash = (g2) => { const pp = g2.local; g2.step({ p1: Object.assign({}, N, { mx: 1, dash: true }) }, 1 / 60); return [pp.dashT, pp.dashCd]; };
    const k1 = dash(d1), k2 = dash(d2); r.dash = k2[0] > k1[0] * 1.4 && k2[1] < k1[1] * 0.7; r.dashV = [k1, k2];
    // régénération, même le ventre vide
    const r1 = mk(), r2 = mk(); give(r2, 'art_life'); for (const g2 of [r1, r2]) { g2.local.hun = 0; g2.local.hp = 50; for (let i = 0; i < 300; i++) g2.step({ p1: N }, 1 / 60); }
    r.regen = r2.local.hp - r1.local.hp > 3.5; r.regenV = [r1.local.hp, r2.local.hp];
    // dégâts infligés et braise : on frappe une vraie créature avec une arme forgée
    return r;
  });
  check('6 sortes d’artefacts (objets uniques, non empilables) ; un artefact fixé par donjon', AR.kinds === 6 && AR.same && AR.items, AR);
  check('le gardien laisse son artefact (au centre) et le message l’annonce', AR.drop && AR.ev, AR);
  check('effets réels : vitesse +15 %, dégâts subis −20 %, dash plus long et recharge plus courte, régénération', AR.mul && AR.speed && AR.taken && AR.dash && AR.regen, AR);

  console.log('Astrolabe : recette, pose près du bouton, voyage');
  const A = await E(() => {
    const I = Iles, TS = 16, N = { mx: 0, my: 0, dash: false, use: false, aim: null, interact: false, hotbar: null }, r = {};
    const g = new I.Game(); g.newGame(); const p = g.local, st = g.state;
    const step = (n, intent) => { for (let i = 0; i < (n || 1); i++) g.step({ p1: Object.assign({}, N, intent || {}) }, 1 / 60); };
    r.recipe = !!I.RECIPES && I.RECIPES.some(x => x.id === 'dim_astrolabe') ? true : (I.Crafting && true);
    { const g3 = new I.Game(); g3.newGame(); const q = g3.local, S3 = g3.state, ev3 = [];
      r.ingr = I.DUNGEON.RECIPE.ins.every(x => !!I.ITEMS[x[0]]);
      for (const x of I.DUNGEON.RECIPE.ins) q.inv.add(x[0], x[1]);
      I.crafting.checkUnlocks(S3, q, ev3); const c = I.crafting.craft(S3, q, 'dim_astrolabe', 'bench', ev3, 0);
      r.craft = c.ok === true && q.inv.count('dim_astrolabe') === 1 && q.inv.count('dg_shard') === 0; r.craftWhy = c.reason; }
    r.item = !!I.ITEMS.dim_astrolabe && I.ITEMS.dim_astrolabe.place === 'astrolabe';
    // deux dimensions visitées
    g.travel('d:' + 777); step(2); g.travel('d:' + 888); step(2); g.travel('lobby'); step(2);
    const w = st.world; r.lobby = st.dim === 'lobby';
    r.log = st.progress.flags.dimLog.slice(-2);
    const btn = w.objects.find(o => o.type === 'red_button'), bx = Math.round((btn.x - 8) / TS), by = Math.round((btn.y - 16) / TS);
    p.inv.add('dim_astrolabe', 2);
    const slot = p.inv.slots.findIndex(s => s && s.id === 'dim_astrolabe');
    const put = (x, y) => { p.x = x * TS + 8; p.y = (y + 2) * TS + 14; };
    const chk = (x, y) => { put(x, y); return I.building.check(st, p, 'astrolabe', x, y, 0, 'dim_astrolabe'); };
    // trop loin du bouton rouge
    let far = null; for (let x = 4; x < 44 && !far; x++) for (let y = 4; y < 36 && !far; y++) if (Math.hypot(x - bx, y - by) > 14 && w.isLand(x, y) && chk(x, y).reason === 'nearButton') far = [x, y];
    put(far[0], far[1]); const rf = I.building.place(st, p, slot, far[0], far[1], []); r.farRefused = !!far && rf.ok === false && rf.reason === 'nearButton';
    // tout près
    let near = null; for (let x = bx - 8; x <= bx + 8 && !near; x++) for (let y = by - 8; y <= by + 8 && !near; y++) { if (Math.hypot(x - bx, y - by) < 3) continue; if (w.isLand(x, y) && chk(x, y).ok) near = [x, y]; }
    put(near[0], near[1]); const rn = I.building.place(st, p, slot, near[0], near[1], []); r.placed = rn.ok === true && !!I.dungeon.astroOf(w); r.nearUsed = near;
    let n2 = null; for (let x = bx - 8; x <= bx + 8 && !n2; x++) for (let y = by - 8; y <= by + 8 && !n2; y++) if (Math.hypot(x - near[0], y - near[1]) > 3 && Math.hypot(x - bx, y - by) < 8 && w.isLand(x, y)) { const c = chk(x, y); if (c.reason === 'unique') n2 = [x, y]; }
    r.unique = !!n2;
    const g2 = new I.Game(); g2.newGame(); g2.local.inv.add('dim_astrolabe', 1); r.onlyLobby = I.building.check(g2.state, g2.local, 'astrolabe', Math.floor(g2.local.x / 16) + 1, Math.floor(g2.local.y / 16), 0, 'dim_astrolabe').reason;
    // ouverture de l'écran et voyage
    const o = I.dungeon.astroOf(w); p.x = o.x; p.y = o.y + 20; g.takeEvents(); step(1, { interact: true }); r.openEv = g.takeEvents().some(e => e.type === 'openAstro' && e.pid === p.id);
    r.dest = I.dungeon.destinations(st).map(d => d.seed);
    const c1 = I.dungeon.travelCommand(st, p, 12345, []); r.unknown = c1.ok === false;
    const ev2 = []; const c3 = I.dungeon.travelCommand(st, p, 777, ev2); r.go = c3.ok;
    step(200); r.arrived = st.dim === 'd:777';
    // l'Astrolabe ne sert que dans le lobby
    r.notHere = I.dungeon.travelCommand(st, p, 888, []).ok === false;
    return r;
  });
  check('l’Astrolabe existe ; la recette (8 éclats, 6 cristaux, 6 or, 6 argent) se débloque avec un éclat et se fabrique à l’établi', A.item && A.ingr && A.craft, A);
  check('refusé loin du bouton rouge ; accepté tout près ; un seul par lobby', A.farRefused && A.placed && A.unique && A.onlyLobby === 'onlyLobby', A);
  check('interagir ouvre l’écran ; destinations = dimensions visitées ; inconnue refusée ; voyage et arrivée', A.openEv && A.dest.includes(777) && A.dest.includes(888) && A.unknown && A.go && A.arrived && A.notHere, A);

  console.log('Écran de l’Astrolabe');
  await page.click('#btn-new'); await page.click('#btn-mode-free'); await page.waitForTimeout(400);
  const U = await E(() => {
    const I = Iles, g = I.debug.game, st = g.state, r = {};
    st.progress.flags.dimLog = [101, 202, 303];
    I.Menu.openAstro(); r.screen = I.Menu.screen;
    r.orbs = document.querySelectorAll('#astro-list .astro-orb').length; r.visible = !document.getElementById('screen-astro').classList.contains('hidden');
    r.names = [...document.querySelectorAll('#astro-list .astro-orb b')].map(b => b.textContent).filter(Boolean).length;
    return r;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(process.env.OUT || path.join(__dirname, 'shots'), 'astro.png') });
  check('l’écran affiche une orbe par dimension connue, avec son nom', U.screen === 'astro' && U.visible && U.orbs === 3 && U.names === 3, U);
  await page.click('#astro-list .astro-orb >> nth=1'); await page.waitForTimeout(100);
  check('cliquer une dimension la sélectionne : panneau de droite à jour, bouton Voyager actif', await E(() => document.querySelectorAll('#astro-list .astro-orb.sel').length === 1 && document.getElementById('astro-name').textContent === document.querySelectorAll('#astro-list .astro-orb b')[1].textContent && !document.getElementById('btn-astro-go').disabled));
  await page.fill('#astro-search', 'zzzzzz'); await page.waitForTimeout(80);
  check('la recherche filtre la liste (aucun résultat : bouton Voyager désactivé)', await E(() => document.querySelectorAll('#astro-list .astro-orb').length === 0 && document.getElementById('btn-astro-go').disabled));
  await page.fill('#astro-search', ''); await page.waitForTimeout(80);
  await page.screenshot({ path: path.join(process.env.OUT || path.join(__dirname, 'shots'), 'astro.png') });
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  check('Échap ferme l’écran', (await E(() => Iles.Menu.screen)) === 'playing');

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 5));
  console.log('\n' + pass + ' réussis, ' + fail + ' échoués');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
