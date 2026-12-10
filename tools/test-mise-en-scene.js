/*
 * Test « mise en scène » : Gabin part au village et revient avec l'établi, il appuie sur le bouton du vrai lobby, l'Ombre l'enlève ;
 * barres noires qui s'écartent quand c'est le tour du joueur ; flashback terminé sur l'île ; carnet de quête en mode histoire.   node tools/test-mise-en-scene.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 600 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-saga'); await wait(500);
  await page.fill('#av-name', 'Léo'); await page.click('#av-ok'); await wait(300);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [],
      step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); const es = g.takeEvents(); this.ev.push.apply(this.ev, es); I.debug.handleEvents(es); for (const e of es) if (e.type === 'scene' && /^saga_/.test(e.id)) I.commands.run(g.state, g.localId, { t: 'sagaDone', id: e.id }, []); } },
      until(f, max) { for (let i = 0; i < (max || 3000); i++) { this.step(1); if (f()) return true; } return false; },
      flags() { return g.state.progress.flags.saga; }, act(id) { return (this.flags().act || []).find(a => a.id === id); } };
    I.StoryUI.reset();
  });
  // On saute directement à l'étape « tuto » terminée
  const R1 = await E(() => {
    const T = T0 = window.T, I = T.I, p = T.g.local, o = {}, s = T.flags();
    s.step = 'tuto'; s.sig = null; s.wk = 6; p.inv.add('wood', 6); p.inv.add('stone', 4); p.inv.add('plank', 4);
    T.step(30); o.step = s.step; o.a = !!T.act('gabin');
    const home = T.g.state.world; o.npc = home.structures.some(x => x.type === 'npc_gabin');
    o.far = false; let maxd = 0, vis0 = 1, hid = false, carry = false, benchSeen = false;
    for (let i = 0; i < 12000 && s.step === 'village'; i++) { T.step(1); const a = T.act('gabin'); if (a) { maxd = Math.max(maxd, Math.hypot(a.x - p.x, a.y - p.y)); if (!a.vis) hid = true; if (a.carry) carry = true; } }
    o.maxd = Math.round(maxd); o.hid = hid; o.carry = carry; o.step = s.step;
    o.bench = home.structures.some(x => x.type === 'workbench'); o.npcBack = (T.step(40), home.structures.some(x => x.type === 'npc_gabin'));
    o.actGone = !T.act('gabin');
    return o;
  });
  check('Gabin devient un acteur (plus de PNJ fixe) quand le tuto est fini', R1.a && !R1.npc, R1);
  check('il s’éloigne vraiment (>300 px), disparaît dans le village, revient en portant l’établi', R1.maxd > 300 && R1.hid && R1.carry, R1);
  check('l’établi est posé, Gabin redevient PNJ, étape « réparer »', R1.bench && R1.npcBack && R1.actGone && R1.step === 'repair', R1);

  // Rendu : Gabin visible à l'écran
  await E(() => { const T = window.T, p = T.g.local, s = T.flags(); s.step = 'tuto'; s.sig = null; s.tuto = {}; s.vp = 0; });
  const SH = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, s = T.flags(), o = {}; I.Menu.show('playing');
    p.inv.add('wood', 6); p.inv.add('stone', 4); p.inv.add('plank', 4); T.step(20);
    T.until(() => { const a = T.act('gabin'); return a && a.mode === 'path'; }, 3000); T.step(200);
    const a = T.act('gabin'); o.pos = a && [Math.round(a.x), Math.round(a.y)]; o.view = I.actorView.list.length;
    // le joueur se place près de lui pour la capture
    p.x = a.x - 30; p.y = a.y + 6; T.step(30); return o;
  });
  await wait(300); await shot('mes-1-gabin-marche.png');
  check('l’écran reçoit les acteurs (I.actorView)', SH.view >= 1, SH);

  // Lobby : Gabin accompagne, va au bouton, appuie
  const R2 = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, o = {}, s = T.flags();
    s.act = []; s.step = 'lobby'; s.sig = null; s.vp = 0; I.StoryUI.reset();
    I.dimension.go(T.g.state, p, 'lobby', T.ev); T.step(100);
    o.step = s.step; const a = T.act('gabin'); o.dim = a && a.dim; o.near = a && Math.round(Math.hypot(a.x - p.x, a.y - p.y)); o.near = Math.min(o.near, 9999);
    o.scene = T.ev.some(e => e.type === 'scene' && e.id === 'saga_bouton'); o.bg = I.StoryUI.D ? 0 : 0;
    o.sceneBg = !Iles.STORY.SCENES.saga_bouton.bg;
    const b = T.g.state.world.objects.find(x => x.type === 'red_button'); let went = false, pressed = false;
    for (let i = 0; i < 1500 && !/^d:/.test(p.dim); i++) { T.step(1); const g = T.act('gabin'); if (g && g.an === 'press') pressed = true; if (g && b && Math.hypot(g.x - b.x, g.y - b.y) < 24) went = true; }
    o.went = went; o.pressed = pressed; o.arrived = /^d:/.test(p.dim || '');
    return o;
  });
  check('au lobby : Gabin est visible et accompagne le joueur', R2.dim === 'lobby' && R2.near < 120, R2);
  check('le décor derrière la scène est le vrai lobby (pas de fond peint)', R2.sceneBg && R2.scene, R2);
  check('Gabin marche jusqu’au bouton rouge, appuie, on part', R2.went && R2.pressed && R2.arrived, R2);

  // Ombre : monde inconnu
  const R3 = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, o = {}, s = T.flags();
    o.step = s.step; let sawOmbre = false, lifted = false, hidden = false;
    for (let i = 0; i < 9000 && (s.step === 'ombre' || s.step === 'bouton'); i++) { T.step(1); if (T.act('ombre')) sawOmbre = true; const g = T.act('gabin'); if (g && g.an === 'lift') lifted = true; if (g && !g.vis) hidden = true; if (sawOmbre && i % 600 === 0) { } }
    o.sawOmbre = sawOmbre; o.lifted = lifted; o.hidden = hidden; o.final = s.step; o.scenes = T.ev.filter(e => e.type === 'scene').map(e => e.id).filter(x => /ombre/.test(x));
    return o;
  });
  check('l’Ombre se lève, attrape Gabin (soulevé, disparaît), puis retour sur l’île', R3.sawOmbre && R3.lifted && R3.hidden && R3.final === 'main' && R3.scenes.join() === 'saga_ombre_a,saga_ombre_b', R3);

  // Capture de l'ombre : on rejoue la scène en sautant à l'étape
  await E(() => { const T = window.T, p = T.g.local, I = T.I, s = T.flags(); s.act = []; s.step = 'bouton'; s.sig = null; s.bq = 0; I.dimension.go(T.g.state, p, 'lobby', T.ev); T.step(60); I.StoryUI.reset(); });
  await E(() => { const T = window.T, p = T.g.local; T.until(() => /^d:/.test(p.dim || ''), 4000); T.step(20); });
  await E(() => { const T = window.T; T.until(() => T.act('ombre'), 3000); T.step(200); });
  await wait(200); await shot('mes-2-ombre.png');
  const bars = await E(() => {
    const SU = Iles.StoryUI, $ = id => document.getElementById(id); $('story').classList.remove('hidden');
    const out = {}; SU.cur = { id: 'x', sc: { lines: ['joueur|salut', 'gabin|ok'] }, vn: [0, 0], i: -1, mode: 'none', shown: 0, text: '', typed: false, vdone: false, voiced: false, auto: 0.6, t: 0, dur: 0, bg: null, lt0: 0, speaker: null };
    SU.nextLine(); out.turn = $('story').classList.contains('turn'); SU.nextLine(); out.noturn = !$('story').classList.contains('turn'); SU.cur = null; $('story').classList.add('hidden');
    return out;
  });
  check('barres noires : elles s’écartent quand le joueur parle, reviennent ensuite', bars.turn && bars.noturn, bars);

  // Flashback : la dernière réplique est sur l'île
  const F = await E(() => { const S = Iles.STORY.SCENES; return { galerie: S.saga_flash.bg === 'galerie' && !S.saga_flash.lines.some(l => /^joueur\|/.test(l)), ile: !S.saga_flash_b.bg && /^joueur\|Oui/.test(S.saga_flash_b.lines[0]) }; });
  check('le flashback finit sans la réplique du joueur ; celle-ci se dit sur l’île', F.galerie && F.ile, F);

  // Carnet de quête
  const Q = await E(() => {
    const I = Iles, T = window.T, s = T.flags(), st = T.g.state, p = T.g.local, o = {};
    s.step = 'repair'; s.sig = null; I.Menu.show('playing');
    const host = document.createElement('div'); I.CodexUI.body = host; I.CodexUI.r_qst(st, p); o.txt = host.textContent.slice(0, 120);
    o.libre = /mode libre/.test(host.textContent); return o;
  });
  check('Mon carnet → Quête en cours fonctionne en mode histoire (plus de « mode libre »)', !Q.libre && /Réparer/.test(Q.txt), Q);
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 3));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
