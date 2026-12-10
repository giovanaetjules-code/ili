/*
 * Test « sommeil, rêve, Main de Dieu, pierres doubles » : voile noir à chaque sommeil, un peu de vie, quête « Un vrai lit » puis quête discrète « Tu es fatigué »,
 * le rêve joué PENDANT le sommeil, changement de sauvegarde avec la Main de Dieu, parure des portails, pierres doubles.   node tools/test-sommeil.js
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); } };
(async () => {
  const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (f, a) => page.evaluate(f, a);
  await page.goto(URL); await page.waitForTimeout(500);
  const setup = () => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } }, has(t) { return this.ev.some(e => e.type === t); }, clr() { this.ev.length = 0; } };
  };

  console.log('Sommeil ordinaire (bac à sable)');
  await E(() => { const a = Iles.debug.app; a.useSlot(1); a.newGame('sandbox'); });
  await E(setup);
  const A = await E(() => {
    const T = window.T, g = T.g, I = T.I, p = g.local, o = {}, w = g.state.world, tx = Math.floor(p.x / 16) + 3, ty = Math.floor(p.y / 16); w.addStructure('bed', tx, ty); p.x = (tx + 0.5) * 16; p.y = (ty + 1) * 16 - 3;
    const bed = null, use = () => I.harvest.interact(g.state, p, g.events);
    g.state.time.minutes = 12 * 60; T.step(2); T.clr(); use(); T.step(1);
    o.dayMsg = T.ev.some(e => e.type === 'msg' && /sommeil/.test(e.text)); o.noStartDay = !T.has('sleepStart');
    g.state.time.minutes = 20 * 60; p.hp = 20; T.clr(); const hp0 = p.hp, max = I.vitals.maxOf(p);
    use(); T.step(1);
    o.start = T.has('sleepStart'); o.lock = I.sleep.sleeping(g.state, p.id);
    const x0 = p.x; for (let i = 0; i < 20; i++) g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL, { right: true, dx: 1 }) }, 1 / 60); o.still = Math.abs(p.x - x0) < 0.5;
    o.mid = g.state.time.minutes; T.step(30); o.beforeFall = !T.has('sleep'); T.step(40); // ~1,3 s
    o.slept = T.has('sleep'); o.h = I.timeutil.hour(g.state.time.minutes); o.hp = p.hp - hp0; o.expect = max * I.sleep.REGEN; o.endEarly = T.has('sleepEnd');
    T.step(120); o.end = T.has('sleepEnd'); o.free = !I.sleep.sleeping(g.state, p.id); o.save = T.has('saveRequest');
    return o;
  });
  check('en journée : « pas sommeil », pas de voile', A.dayMsg && A.noStartDay, A);
  check('la nuit : le voile commence (sleepStart) et le joueur est figé', A.start && A.lock && A.still, A);
  check('le temps ne passe que quand l’écran est noir (pas tout de suite)', A.beforeFall, A);
  check('au réveil : 6 h du matin, la vie remonte d’un tiers', A.slept && Math.abs(A.h - 6) < 0.2 && Math.abs(A.hp - A.expect) < 1.5, A);
  check('le voile se lève (sleepEnd) après coup, le joueur est libre, sauvegarde demandée', A.end && !A.endEarly && A.free && A.save, A);

  console.log('Histoire : quête « Un vrai lit », puis quête discrète, rêve pendant le sommeil');
  await E(() => { const a = Iles.debug.app; a.useSlot(2); a.newGame('saga'); }); await E(setup);
  const B = await E(() => {
    const T = window.T, g = T.g, I = T.I, p = g.local, s = g.state.progress.flags.saga, o = {}, use = () => I.harvest.interact(g.state, p, g.events);
    s.step = 'ch2'; s.fr = { odile: 99, gaspard: 99 }; s.seen = s.seen || {}; s.seen.saga_ch2 = 1; s.tt = 9999; T.step(20);
    o.bedStep = s.step; o.sceneAmis = T.ev.some(e => e.type === 'scene' && e.id === 'saga_amis');
    const v = I.quest.view(g.state, p); o.bedQ = { title: v.title, soft: v.soft, tasks: v.tasks.length, why: /tiers/.test(v.why) };
    s.tt = 9999; T.step(20); o.stillBed = s.step; // pas de lit : on reste
    const w = g.state.worlds.home || g.state.world, tx = Math.floor(p.x / 16) + 3, ty = Math.floor(p.y / 16); w.addStructure('bed', tx, ty); p.x = (tx + 0.5) * 16; p.y = (ty + 1) * 16 - 3; s.tt = 9999; T.step(20);
    o.dreamStep = s.step; const v2 = I.quest.view(g.state, p); o.dreamQ = { title: v2.title, soft: v2.soft, target: v2.target, what: v2.what };
    // la nuit : dormir = le rêve
    g.state.time.minutes = 21 * 60; T.clr(); use(); T.step(1); o.start = T.ev.find(e => e.type === 'sleepStart');
    T.step(80); o.pick = T.has('dreamPick'); o.dpFlag = s.dp; o.hNight = I.timeutil.hour(g.state.time.minutes); o.noEnd = !T.has('sleepEnd'); o.noSleepMsg = !T.has('sleep');
    o.sleeping = I.sleep.sleeping(g.state, p.id);
    const r = I.commands.run(g.state, g.localId, { t: 'sagaWoman', av: I.avatar.pack(I.avatar.random()) }, T.ev); o.woman = r && r.ok;
    for (let i = 0; i < 400 && s.step === 'dream'; i++) { if (s.dr) s.tt = 9999; T.step(1); if (s.step === 'dream' && !s.dr && i > 30) s.tt = 5; }
    o.afterStep = s.step; o.sceneReve = T.ev.some(e => e.type === 'scene' && e.id === 'saga_reve'); o.end = T.has('sleepEnd'); o.free = !I.sleep.sleeping(g.state, p.id);
    o.reveil = T.ev.some(e => e.type === 'scene' && e.id === 'saga_reveil'); o.hWake = I.timeutil.hour(g.state.time.minutes);
    return o;
  });
  check('fin du chapitre 2 : étape « Un vrai lit » + scène des amis', B.bedStep === 'bed' && B.sceneAmis, B);
  check('la quête « Un vrai lit » explique la régénération et se montre normalement', B.bedQ.title === 'Un vrai lit' && !B.bedQ.soft && B.bedQ.why && B.bedQ.tasks === 2, B.bedQ);
  check('sans lit posé, on reste à cette étape', B.stillBed === 'bed', B.stillBed);
  check('lit posé → quête discrète « Tu es fatigué » (sans flèche ni liste)', B.dreamStep === 'dream' && B.dreamQ.soft === true && B.dreamQ.target === null && /fatigué/.test(B.dreamQ.what), B.dreamQ);
  check('le rêve (éditeur de la femme) s’ouvre PENDANT le sommeil, en pleine nuit, voile maintenu', B.start && B.start.dream && B.pick && B.dpFlag === 1 && B.hNight >= 2.9 && B.hNight < 5 && B.noEnd && B.noSleepMsg && B.sleeping, B);
  check('après le dessin : scène du rêve, puis le voile se lève au réveil (scène « Le réveil », encore la nuit)', B.woman && B.afterStep === 'awake' && B.sceneReve && B.end && B.free && B.reveil && B.hWake < 5, B);

  console.log('Voile noir (affichage)');
  const V = await E(async () => {
    const I = Iles, g = I.debug.game, el = document.getElementById('sleep-veil'), o = {}; I.Menu.show('playing');
    I.debug.handleEvents([{ type: 'sleepStart', pid: g.localId }]); await new Promise(r => setTimeout(r, 1300)); o.on = getComputedStyle(el).opacity;
    const hud = document.getElementById('hud'), r = el.getBoundingClientRect(); o.full = r.width >= innerWidth - 1 && r.height >= innerHeight - 1;
    const z = x => { const c = getComputedStyle(x); return c.zIndex; }; o.above = el.compareDocumentPosition(hud) & Node.DOCUMENT_POSITION_PRECEDING ? 'hud avant' : 'hud après'; // le HUD précède le voile : il est dessous
    I.debug.handleEvents([{ type: 'sleepEnd', pid: g.localId }]); await new Promise(r => setTimeout(r, 1800)); o.off = getComputedStyle(el).opacity;
    const sc = document.getElementById('screen-avatar'); o.avatarAfter = !!(el.compareDocumentPosition(sc) & Node.DOCUMENT_POSITION_FOLLOWING); // l'éditeur du rêve est dessiné au-dessus du voile
    return o;
  });
  check('le voile couvre tout l’écran, devient noir puis disparaît ; l’éditeur du rêve reste au-dessus', V.on === '1' && V.full && V.off === '0' && V.avatarAfter, V);

  console.log('Main de Dieu et changement de sauvegarde');
  const H = await E(async () => {
    const I = Iles, a = I.debug.app, o = {};
    const run = () => { const g = I.debug.game, p = g.local; g.travelPlayers([p], 'lobby'); for (let i = 0; i < 5; i++) g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL) }, 1 / 60); g.takeEvents();
      const bt = g.state.world.objects.find(x => x.type === 'red_button'); p.x = bt.x; p.y = bt.y + 18;
      g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL, { interact: true }) }, 1 / 60); const ev = g.takeEvents().map(e => e.type);
      return { open: ev.indexOf('openHand') >= 0, sprite: I.OBJECTS.red_button.sprite }; };
    a.useSlot(3); a.newGame('sandbox'); I.debug.game.state.progress.flags.godHand = true; a.saveNow('x'); o.A = run();
    a.useSlot(4); a.newGame('sandbox'); a.saveNow('x'); o.B = run();
    a.continueGame(3); await new Promise(r => setTimeout(r, 300)); o.A2 = run();
    // histoire : drapeau godHand (triche) sans s.god → la Main marche aussi ; la Main au fond du sac suffit pour la poser
    a.useSlot(5); a.newGame('saga'); let g = I.debug.game; const s = g.state.progress.flags.saga; s.step = 'god'; g.state.progress.flags.godHand = true; o.S1 = run();
    g.state.progress.flags.godHand = false; s.god = false; const p = g.local; p.inv.add('god_hand', 1); p.sel = 0; I.hand && 0;
    const slot = p.inv.slots.findIndex(x => x && x.id === 'god_hand'); o.slot = slot; o.S2 = run(); o.placed = !!(s.god || g.state.progress.flags.godHand); o.left = p.inv.slots.some(x => x && x.id === 'god_hand');
    return o;
  });
  check('Main posée : le bouton ouvre le choix des mondes', H.A.open, H.A);
  check('autre sauvegarde sans Main : pas de choix (bouton normal), aspect remis à zéro', !H.B.open && H.B.sprite === 'red_button', H.B);
  check('on retrouve la première sauvegarde : la Main marche toujours', H.A2.open, H.A2);
  check('histoire : le drapeau « Main de Dieu » suffit aussi', H.S1.open, H.S1);
  check('la Main se pose même si elle est au fond du sac (pas en main)', H.placed && !H.left, H);

  console.log('Portails parés par la Main de Dieu');
  const P = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, o = {}; const r = I.debug.renderer;
    const po = g.state.world.objects.find(x => x.type === 'portal') || null; o.hasPortal = !!po;
    g.state.progress.flags.godHand = true; o.has = I.hand.has(g.state);
    I.debug.app.useSlot(1); I.debug.app.newGame('sandbox'); const g2 = I.debug.game; g2.state.progress.flags.godHand = true; const q = g2.local, pp = g2.state.world.objects.find(x => x.type === 'portal');
    q.x = pp.x; q.y = pp.y + 40; for (let i = 0; i < 3; i++) g2.step({ [g2.localId]: Object.assign({}, I.Game.NEUTRAL) }, 1 / 60);
    let err = null; try { for (let i = 0; i < 30; i++) r.draw(g2.state, I.debug.cam, I.debug.fx, 1 / 60); } catch (e) { err = String(e); } o.err = err; o.hasDiv = typeof r.divine === 'function';
    return o;
  });
  check('l’affichage avec les portails parés ne plante pas', P.hasDiv && !P.err, P);

  console.log('Pierres doubles');
  const D = await E(() => {
    const I = Iles, g = I.debug.game, o = {}; const st = g.state, f = st.progress.flags; f.dblPity = 0; let got = 0, maxMiss = 0, miss = 0, flame = 0, venom = 0; const N = 4000;
    for (let i = 0; i < N; i++) { const id = I.dungeon.doubleStone(st, ['flame', 'venom', 'none', 'frost'][i % 4], 0); if (id) { got++; miss = 0; if (id === 'stone_flamefrost') flame++; if (id === 'stone_venomshock') venom++; } else { miss++; maxMiss = Math.max(maxMiss, miss); } }
    o.rate = got / N; o.maxMiss = maxMiss; o.flame = flame; o.venom = venom; o.items = !!(I.ITEMS.stone_flamefrost && I.ITEMS.stone_venomshock);
    return o;
  });
  check('pierre double : environ une fois sur deux, jamais plus de 3 gardiens sans pierre', D.items && D.rate > 0.4 && D.rate < 0.65 && D.maxMiss <= 3, D);
  check('les deux sortes tombent (flamme-givre et venin-foudre)', D.flame > 200 && D.venom > 200, D);

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
