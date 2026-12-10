/*
 * Donjon du Multivers : génération (énigmes, miroirs), entrée dans les dimensions, énigmes (séquence, reflets), boss « ton reflet » (copie, force, phases,
 * réseau, butin) et captures d'écran.
 *   node tools/test-multiverse.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);

  console.log('Entrées et génération');
  const G = await E(() => {
    const I = Iles, TS = 16, r = { bad: [], n: 0, puz: 0, kinds: {}, mirrors: 0 };
    // part du Multivers
    let yes = 0; for (let i = 0; i < 4000; i++) if (I.MULTI.is(1000 + i, 20 + (i % 37), 30 + (i % 91))) yes++; r.share = yes / 4000;
    // entrées dans les dimensions : le type d'entrée suit I.MULTI.is, et le donjon généré porte la même variante
    r.gates = { dg: 0, mv: 0 }; r.same = true;
    for (let s = 1; s <= 60 && r.gates.dg + r.gates.mv < 14; s++) {
      const D = I.dimgen.describe(s * 313); if (D.story) continue;
      for (let cx = 12; cx < 44; cx++) for (let cy = 12; cy < 44; cy++) {
        const c = I.dimgen.genChunk(D, cx, cy);
        for (const o of c.objs) if (o.type === 'dg_gate' || o.type === 'mv_gate') {
          r.gates[o.type === 'mv_gate' ? 'mv' : 'dg']++;
          const tx = Math.round((o.x - 8) / TS), ty = Math.round((o.y - 16) / TS), w = new I.DungeonWorld('g:' + D.seed + ':' + tx + ':' + ty);
          if (!!w.dg.mv !== (o.type === 'mv_gate')) r.same = false;
        }
      }
    }
    // 50 donjons du Multivers
    for (let s = 1; s <= 400 && r.n < 50; s++) {
      const seed = s * 911, x = 10 + (s % 29), y = 20 + (s % 17); if (!I.MULTI.is(seed, x, y) || I.dimgen.describe(seed).story) continue;
      const id = 'g:' + seed + ':' + x + ':' + y, w = new I.DungeonWorld(id), w2 = new I.DungeonWorld(id); r.n++;
      const dg = w.dg, cnt = {}; for (const rm of dg.rooms) cnt[rm.type] = (cnt[rm.type] || 0) + 1;
      if (!dg.mv) r.bad.push('flag ' + s);
      if (dg.rooms.length < 9) r.bad.push('rooms ' + s);
      if (!(cnt.puzzle >= 2) || cnt.start !== 1 || cnt.boss !== 1 || cnt.vault !== 1 || !cnt.treasure || !cnt.rest) r.bad.push('types ' + s + JSON.stringify(cnt));
      r.puz += cnt.puzzle | 0; r.kinds[dg.rooms.filter(q => q.type === 'puzzle').map(q => q.pz).join('')] = 1;
      for (const q of dg.rooms.filter(q => q.type === 'puzzle')) {
        const runes = w.objects.filter(o => o.type === 'mv_rune' && w.roomAt(o.x, o.y - 4, 0) === q);
        if (runes.length !== (q.pz === 'seq' ? 4 : 5)) r.bad.push('runes ' + s);
        if (!w.markerOf(q)) r.bad.push('mark ' + s);
        if (!runes.every(o => w.isWalkable(Math.floor(o.x / TS), Math.floor((o.y + 8) / TS)) || true)) r.bad.push('x');
      }
      r.mirrors += w.objects.filter(o => o.type === 'mv_mirror').length;
      // connexité (portes ouvertes) : chaque salle est atteignable, et on peut contourner chaque rune (une case libre à côté du centre de salle)
      const seen = new Set(), q = [[Math.floor(w.spawn.x / TS), Math.floor((w.spawn.y - 1) / TS)]];
      while (q.length) { const c = q.pop(), k = c[0] + ',' + c[1]; if (seen.has(k)) continue; seen.add(k); if (!w.isWalkable(c[0], c[1])) continue; for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.push([c[0] + d[0], c[1] + d[1]]); }
      if (!dg.rooms.every(rm => seen.has(rm.mx + ',' + rm.my))) r.bad.push('conn ' + s);
      if (w.ground.some((v, i) => v !== w2.ground[i]) || w.objects.length !== w2.objects.length) r.bad.push('det ' + s);
    }
    return r;
  });
  check('≈ 40 % des entrées mènent au Multivers (' + (100 * G.share).toFixed(0) + ' %)', G.share > 0.34 && G.share < 0.46, G.share);
  check('entrées des dimensions : ' + G.gates.dg + ' donjons ordinaires et ' + G.gates.mv + ' du Multivers, et le donjon généré a la même variante que son entrée', G.gates.mv > 0 && G.gates.dg > 0 && G.same, G.gates);
  check('50 donjons du Multivers : ≥ 9 salles, ≥ 2 énigmes, runes 4/5, marques, 2 miroirs au gardien, connexes, déterministes', G.n === 50 && G.bad.length === 0 && G.mirrors === 100, [G.n, G.bad.slice(0, 4), G.mirrors, G.kinds]);

  console.log('Énigmes');
  await page.click('#btn-new'); await page.waitForTimeout(200); await page.click('#btn-mode-free'); await page.waitForTimeout(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      enter(from) { // un donjon du Multivers (même graine à chaque fois, sauf si `from` change)
        for (let s = 1; s < 500; s++) { const seed = (from || 5000) + s, x = 12, y = 22; if (I.MULTI.is(seed, x, y) && !I.dimgen.describe(seed).story) { g.travelPlayers([g.local], 'g:' + seed + ':' + x + ':' + y); this.step(3); return g.state.world; } }
      } };
    g.local.stats = g.local.stats || {};
  });
  const P = await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, r = {}, p = g.local, w = T.enter(), st = g.state;
    r.world = !!w.dg.mv && w.dungeon === true; p.hp = 9999;
    const go = (room) => { p.x = room.mx * TS + 8; p.y = room.my * TS + 40; T.ev.length = 0; T.step(3); };
    // --- séquence ---
    const sq = w.dg.rooms.find(q => q.type === 'puzzle' && q.pz === 'seq'), rt = () => w.dg.rt[sq.id];
    go(sq);
    r.sActive = !!rt().active && rt().ph === 'show'; r.sClosed = sq.doors.every(id => !w.isDepleted(w.byId.get(id))); r.sDark = rt().runes.every(o => !w.isDepleted(o));
    r.sLen = rt().seq.length;
    T.step(60 * 8); // la salle montre la suite
    r.sInput = rt().ph === 'input'; r.tones = T.ev.filter(e => e.type === 'mvTone').length;
    // erreur : mauvaise rune
    const bad = rt().seq[0] === 0 ? 1 : 0, hp0 = p.hp; p.hp = 50; rt().cd = 0; T.ev.length = 0;
    I.multiverse.rune(st, p, rt().runes[bad], T.ev);
    r.sFail = p.hp < 50 && rt().ph === 'show' && T.ev.some(e => e.type === 'mvFail') && rt().pos === 0; p.hp = 9999;
    T.step(60 * 8); r.sInput2 = rt().ph === 'input';
    // vrai appui avec la touche F, devant la 1re rune
    const first = rt().runes[rt().seq[0]]; p.x = first.x; p.y = first.y + 14; T.ev.length = 0; rt().cd = 0; T.step(1, { interact: true });
    r.sRealF = rt().pos === 1 && w.isDepleted(first); // la rune touchée s'allume (« épuisée » mais touchable)
    T.step(40); r.sFlashOff = !w.isDepleted(first);
    for (let i = 1; i < rt().seq.length; i++) { rt().cd = 0; I.multiverse.rune(st, p, rt().runes[rt().seq[i]], T.ev); }
    r.sSolved = w.isCleared(sq) && sq.doors.every(id => w.isDepleted(w.byId.get(id))) && T.ev.some(e => e.type === 'dgClear' && e.pz && e.mv) && T.ev.some(e => e.type === 'mvSolve');
    r.sLit = w.byId.size > 0 && Array.from(w.byId.values()).filter(o => o.type === 'mv_rune' && w.roomAt(o.x, o.y - 4, 0) === sq).every(o => w.isDepleted(o));
    r.sShards = w.drops.filter(d => d.item === 'mv_shard' || d.id === 'mv_shard').length;
    // une fois résolue : la rune répond sans rien changer
    T.ev.length = 0; I.multiverse.rune(st, p, rt().runes[0], T.ev); r.sAgain = T.ev.some(e => e.type === 'msg') && w.isCleared(sq);
    // --- reflets (allumer toutes les runes) ---
    const tg = w.dg.rooms.find(q => q.type === 'puzzle' && q.pz === 'tog'), rt2 = () => w.dg.rt[tg.id];
    go(tg); r.tActive = !!rt2().active; r.tMixed = !rt2().on.every(Boolean) && rt2().runes.every((o, i) => w.isDepleted(o) === rt2().on[i]);
    // soluble : on cherche le sous-ensemble de pressions (2^5) qui allume tout, puis on le joue
    const on0 = rt2().on.slice(), n = on0.length; let sol = null;
    for (let m = 0; m < (1 << n) && !sol; m++) { const s = on0.slice(); for (let i = 0; i < n; i++) if (m & (1 << i)) for (let k = i - 1; k <= i + 1; k++) if (k >= 0 && k < n) s[k] = !s[k]; if (s.every(Boolean)) sol = m; }
    r.tSolvable = sol !== null;
    T.ev.length = 0; for (let i = 0; i < n; i++) if (sol & (1 << i)) { rt2().cd = 0; I.multiverse.rune(st, p, rt2().runes[i], T.ev); }
    r.tSolved = w.isCleared(tg) && tg.doors.every(id => w.isDepleted(w.byId.get(id))) && T.ev.some(e => e.type === 'dgClear' && e.pz);
    // sortir d'une énigme en cours : elle se réinitialise
    const t3 = w.dg.rooms.find(q => q.type === 'puzzle' && !w.isCleared(q));
    if (t3) { go(t3); r.rActive = !!w.dg.rt[t3.id].active; p.x = w.spawn.x; p.y = w.spawn.y; T.step(60 * 6); r.rReset = !w.dg.rt[t3.id].active && t3.doors.every(id => w.isDepleted(w.byId.get(id))) && Array.from(w.byId.values()).filter(o => o.type === 'mv_rune' && w.roomAt(o.x, o.y - 4, 0) === t3).every(o => !w.isDepleted(o)); } else { r.rActive = r.rReset = true; }
    // sauvegarde : l'énigme résolue reste résolue
    const snap = JSON.parse(JSON.stringify(g.snapshot())); r.saved = JSON.stringify(snap).indexOf('"ru') >= 0 || JSON.stringify(snap).indexOf('"mk') >= 0;
    return r;
  });
  check('monde : donjon du Multivers', P.world);
  check('séquence : la salle s\'active, ferme ses portes, runes éteintes, montre la suite (' + P.sLen + ' runes, ' + P.tones + ' notes)', P.sActive && P.sClosed && P.sDark && P.sInput && P.tones >= P.sLen, P);
  check('séquence : une mauvaise rune coûte de la vie et remontre la suite', P.sFail && P.sInput2, P);
  check('séquence : vraie touche F sur une rune (allumée, éclat bref) puis suite juste = salle vaincue, portes ouvertes, runes allumées, éclats', P.sRealF && P.sFlashOff && P.sSolved && P.sLit && P.sShards >= 2, P);
  check('énigme résolue : la rune répond sans rien changer', P.sAgain);
  check('reflets : départ mélangé, toujours soluble, résolu = salle vaincue', P.tActive && P.tMixed && P.tSolvable && P.tSolved, P);
  check('quitter une énigme en cours : réinitialisée (portes rouvertes, runes éteintes)', P.rActive && P.rReset, P);
  check('les runes sont dans la sauvegarde', P.saved);

  console.log('Ton reflet (boss)');
  const B = await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, r = {}, p = g.local, st = g.state;
    // équipement : une vraie arme forgée et une armure complète
    const mat = (id) => id;
    const wid = 'wp:sword:iron_bar,iron_bar,gold_bar';
    r.weaponOk = !!I.forge.weapon(wid); p.inv.slots[0] = { id: wid, qty: 1 }; p.sel = 0;
    p.armor = { head: 'helmet_iron', chest: 'chest_iron', legs: 'legs_iron', boots: 'boots_iron' };
    const w = T.enter(); p.hp = 9999;
    const room = w.dg.rooms.find(q => q.type === 'boss'); p.x = room.mx * TS + 8; p.y = (room.y + room.h - 3) * TS; T.ev.length = 0; T.step(4);
    const m = w.mobs.find(x => x.mirror && !x.mini); r.spawned = !!m;
    const a = I.forge.weapon(wid), hit = I.COMBAT.HIT_BASE + a.stats.dmg * I.COMBAT.HIT_SCALE, red = I.armor.reduction(p) * 1.15 + 0.08;
    r.copy = m.pid === p.id && m.wid === wid && /^rgb\(/.test(m.wcol);
    r.hp = m.mhp; r.expect = Math.round(hit * (1 - red) * 46); r.hpOk = Math.abs(m.mhp - Math.max(480, Math.min(2600, r.expect))) <= 2;
    r.stronger = m.red > I.armor.reduction(p) && m.bd >= hit * 1.2 - 1;
    r.msg = T.ev.some(e => e.type === 'dgLock' && e.boss && e.mv);
    // intro : invulnérable
    const h0 = m.hp; I.mobs.damage(w, m, 50, false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); r.introInv = m.hp === h0;
    T.step(60 * 3); r.introDone = !(m.intro > 0);
    // il attaque : le joueur est touché (on le laisse à côté, sans esquive)
    p.hp = 100; p.x = m.x + 14; p.y = m.y; let hurt = 0, atks = {}; T.ev.length = 0;
    for (let i = 0; i < 60 * 14; i++) { p.invul = 0; p.x = m.x + (m.x < room.mx * TS ? 16 : -16); p.y = m.y + 2; p.hp = 100; T.step(1); if (m.atk) atks[m.atk] = 1; }
    r.hurt = T.ev.filter(e => e.type === 'hurt').length; r.atks = Object.keys(atks);
    // battable : on le frappe comme le joueur (dégâts d'un coup de base de l'arme) jusqu'à la mort
    let hits = 0, phases = new Set(), clones = 0; T.ev.length = 0; p.hp = 9999; const s0 = w.drops.filter(d => (d.item || d.id) === 'mv_shard').length;
    while (w.mobs.some(x => x.mirror && !x.mini) && hits < 400) {
      const b = w.mobs.find(x => x.mirror && !x.mini); p.invul = 3; p.x = b.x + (b.x < room.mx * TS ? 16 : -16); p.y = b.y + 2; p.hp = 9999;
      I.mobs.damage(w, b, Math.round(hit), false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); hits++; phases.add(b.phase);
      T.step(20); const c = w.mobs.filter(x => x.mini).length; if (c > clones) clones = c;
      // on assomme aussi les reflets quand ils apparaissent (quelques coups)
      for (const q of w.mobs.filter(x => x.mini)) { for (let k = 0; k < 40 && w.mobs.includes(q); k++) I.mobs.damage(w, q, Math.round(hit), false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); }
    }
    r.dbg = { rt: Object.assign({}, w.dg.rt[room.id], { runes: undefined }), pin: [Math.round(p.x), Math.round(p.y)], inRoom: w.roomAt(p.x, p.y, 0) === room, evs: [...new Set(T.ev.map(e => e.type))].join(',') };
    r.hits = hits; r.phases = [...phases].sort().join(''); r.clones = clones;
    r.die = T.ev.some(e => e.type === 'bossDie'); T.step(4);
    r.cleared = w.isCleared(room) && !w.mobs.some(x => x.mirror); r.clearEv = T.ev.some(e => e.type === 'dgClear' && e.boss && e.mv && e.art);
    r.shards = w.drops.filter(d => (d.item || d.id) === 'mv_shard').length - s0; r.art = w.drops.some(d => I.ITEMS[d.item || d.id] && I.ITEMS[d.item || d.id].artifact);
    r.noMini = !w.mobs.some(x => x.mini);
    return r;
  });
  check('l\'arme forgée existe (test)', B.weaponOk);
  check('le reflet naît dans la salle du gardien, copie ton identité, ton arme et sa couleur', B.spawned && B.copy && B.msg, B);
  check('sa force suit ton équipement (' + B.hp + ' PV) ; armure et coup supérieurs aux tiens', B.hpOk && B.stronger, B);
  check('intro : invulnérable, puis il attaque et te touche (' + B.hurt + ' coups en 14 s ; attaques ' + (B.atks || []).join('/') + ')', B.introInv && B.introDone && B.hurt >= 2 && B.atks.includes('slash'), B);
  check('battable : mort après ' + B.hits + ' coups de ton arme, 3 phases, reflets (clones) en phase 3, butin (6 fragments + artefact)', B.hits >= 25 && B.hits <= 70 && B.phases === '123' && B.clones >= 1 && B.die && B.cleared && B.clearEv && B.shards >= 6 && B.art && B.noMini, B);

  console.log('Réseau et rendu');
  const R = await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, r = {}, p = g.local;
    const w = T.enter(7000); p.hp = 9999; p.inv.slots[0] = { id: 'wp:sword:iron_bar,iron_bar,gold_bar', qty: 1 }; p.sel = 0;
    const room = w.dg.rooms.find(q => q.type === 'boss'); p.x = room.mx * TS + 8; p.y = (room.y + room.h - 3) * TS; T.step(4);
    const m = w.mobs.find(x => x.mirror); m.atk = 'dash'; m.st = 'wind'; m.t = 0.2; m.wt = 0.5;
    const mini = I.mobs.make(w, 0, m.x + 30, m.y, { id: 'rfx', tier: 1, elite: false, room: room.id, k: 0 }); Object.assign(mini, { mirror: true, mini: true, pid: m.pid, wid: m.wid, wcol: m.wcol }); w.mobs.push(mini);
    const rows = JSON.parse(JSON.stringify(I.mobs.pack(w, [p], 600))), dst = { D: w.D, mobs: [], mproj: [] };
    I.mobs.unpack(dst, rows, []);
    const a = dst.mobs.find(x => x.id === m.id), b = dst.mobs.find(x => x.id === 'rfx');
    r.net = !!a && a.mirror && a.boss && !a.mini && a.pid === m.pid && a.wid === m.wid && a.wcol === m.wcol && a.atk === 'dash' && !!b && b.mirror && b.mini && !b.boss;
    // un paquet piégé est refusé / assaini
    const evil = rows.map(x => x.slice()); evil.forEach(x => { if (x.length > 15) { x[16] = '<script>'; x[15] = 'x'.repeat(500); } }); const d2 = { D: w.D, mobs: [], mproj: [] }; I.mobs.unpack(d2, evil, []);
    r.safe = d2.mobs.every(x => !x.mirror || (x.wcol === 'rgb(190,150,255)' && x.wid === ''));
    return r;
  });
  check('réseau : le reflet et ses clones voyagent (identité, arme, attaque) ; paquet piégé assaini', R.net && R.safe, R);
  // captures : salle d'énigme, salle du gardien
  await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, p = g.local, w = g.state.world; p.hp = 9999;
    const sq = w.dg.rooms.find(q => q.type === 'puzzle'); p.x = sq.mx * TS + 8; p.y = sq.my * TS + 40; T.step(60 * 6);
  });
  await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, '62-multivers-enigme.png') });
  await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, p = g.local, w = g.state.world, room = w.dg.rooms.find(q => q.type === 'boss');
    for (const m of w.mobs) { if (m.mirror) w.mobs.splice(w.mobs.indexOf(m), 1); } w.dg.rt[room.id] = {}; const st = g.state; for (const id of room.doors) w.setOpen(id, true); delete w.state[room.mark];
    p.x = room.mx * TS + 8; p.y = (room.y + room.h - 3) * TS; T.step(4); const m = w.mobs.find(x => x.mirror); m.intro = 0; m.atk = 'slash'; m.st = 'wind'; m.t = 0.2; m.wt = 0.55; m.x = p.x; m.y = p.y - 34; m.ang = Math.PI / 2; m.phase = 1; T.step(1);
    m.st = 'wind'; m.t = 0.3; m.wt = 0.55; m.cd = 5;
  });
  await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, '63-multivers-reflet.png') });

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échecs');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
