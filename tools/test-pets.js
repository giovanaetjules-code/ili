/*
 * Test des compagnons : apprivoiser (3 friandises, E), limite de 3, bonus, succès, sauvegarde, suivi à l'écran, Codex > Compagnons, relâcher.
 *   node tools/test-pets.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], p() { return g.local; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      clear(c) { const w = g.state.world; return w.objectsIn(c.x - 44, c.y - 44, c.x + 44, c.y + 44).length === 0; },
      near(i) { const w = g.state.world; let c = typeof i === 'string' ? w.creatures.find(x => x.id === i) : w.creatures.find(x => this.clear(x)); if (!c) c = w.creatures[0]; const p = g.local; c.herd.x = c.x; c.herd.y = c.y; p.x = c.x + 1; p.y = c.y; return c; },
      hold(id, qty) { const p = g.local; p.inv.add(id, qty || 20); for (let i = 0; i < 8; i++) if (p.inv.slots[i] && p.inv.slots[i].id === id) { p.sel = i; return; } } };
    g.local.travelTo = 'd:8080'; g.local.travelT = 0; T.step(2); T.step(80);
  });
  const dim = await E(() => ({ n: window.T.g.state.world.creatures.length, seed: window.T.g.state.world.D.seed }));
  check('dimension avec des créatures', dim.n >= 3, dim);

  console.log('Apprivoiser');
  const A = await E(() => {
    const T = window.T, I = T.I, p = T.p(), w = T.g.state.world, r = {};
    const c = T.near(), seed = w.D.seed, fav = I.pets.foodOf(seed, c.sp), other = ['berries', 'mushroom', 'fiber'].find(x => x !== fav);
    r.fav = fav; r.name = I.pets.nameOf(seed, c.sp);
    T.hold(other, 5); T.ev.length = 0; T.step(1, { interact: true }); r.hint = T.ev.filter(e => e.type === 'msg').map(e => e.text);
    T.hold(fav, 20); const n0 = p.inv.count(fav), cid = c.id;
    for (let k = 0; k < 2; k++) { T.near(cid); T.ev.length = 0; T.step(1, { interact: true }); r['m' + k] = T.ev.filter(e => e.type === 'msg').map(e => e.text)[0]; T.step(20); }
    r.aff = c.aff; r.stillThere = w.creatures.includes(c);
    T.near(cid); T.ev.length = 0; T.step(1, { interact: true });
    r.tamed = T.ev.some(e => e.type === 'tamed'); r.gone = !w.creatures.some(x => x.id === cid); r.used = n0 - p.inv.count(fav);
    r.pets = JSON.parse(JSON.stringify(p.stats.pets || []));
    return r;
  });
  check('mauvaise friandise : l\'animal dit ce qu\'il aime', A.hint.length === 1 && /aimerait/.test(A.hint[0]), A);
  check('deux friandises : il apprécie (1/3, 2/3) et reste', /1\/3/.test(A.m0 || '') && /2\/3/.test(A.m1 || '') && A.stillThere && A.aff === 2, A);
  check('3e friandise : compagnon, retiré du monde, 3 friandises consommées', A.tamed && A.gone && A.used === 3 && A.pets.length === 1, A);

  console.log('Limite, bonus');
  const B = await E(() => {
    const T = window.T, I = T.I, p = T.p(), w = T.g.state.world, r = {};
    p.stats.pets = []; const base = { sp: I.artifacts.speedMul(p), tk: I.artifacts.takenMul(p), dm: I.artifacts.dmgMul(p), rg: I.artifacts.regen(p) };
    // un compagnon de chaque bonus
    const mk = (id) => { for (let sp = 0; sp < 40; sp++) if (I.pets.perkOf(100 + sp, 0).id === id) return { seed: 100 + sp, sp: 0, v: 0, day: 1 }; };
    r.perks = {}; for (const id of ['swift', 'tough', 'heal', 'fierce']) { p.stats.pets = [mk(id)]; r.perks[id] = { sp: I.artifacts.speedMul(p), tk: I.artifacts.takenMul(p), dm: I.artifacts.dmgMul(p), rg: I.artifacts.regen(p) }; }
    r.base = base;
    p.stats.pets = [mk('swift'), mk('tough'), mk('heal')];
    p.stats.pets = [mk('swift'), mk('tough'), mk('heal')]; const c = T.near(), fav = I.pets.foodOf(w.D.seed, c.sp); T.hold(fav, 10); const m0 = p.inv.count(fav); T.ev.length = 0; T.step(1, { interact: true });
    r.full = T.ev.filter(e => e.type === 'msg').map(e => e.text)[0]; r.kept = m0 === p.inv.count(fav);
    p.stats.pets = [];
    return r;
  });
  check('bonus : Vif +vitesse, Robuste −dégâts subis, Soigneur régénère, Féroce +dégâts', B.perks.swift.sp > B.base.sp && B.perks.tough.tk < B.base.tk && B.perks.heal.rg > B.base.rg && B.perks.fierce.dm > B.base.dm, B);
  check('3 compagnons maximum : message, friandise non consommée', /3 compagnons/.test(B.full || '') && B.kept, B);

  console.log('Succès, sauvegarde, suivi à l\'écran, Codex');
  const C = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    p.stats.ev = p.stats.ev || {}; p.stats.ev.tamed = 1; p.stats.pets = [{ seed: 8080, sp: 0, v: 0, day: 1 }, { seed: 8080, sp: 1, v: 1, day: 1 }, { seed: 8080, sp: 2, v: 2, day: 1 }]; p.inv.rev++;
    T.step(130); r.ami = !!(p.stats.ach && p.stats.ach.ami); r.trio = !!(p.stats.ach && p.stats.ach.trio);
    const snap = JSON.parse(JSON.stringify(T.g.snapshot())); r.saved = (snap.players[T.g.localId].stats.pets || []).length;
    return r;
  });
  check('succès « Meilleur ami » et « Trio de choc »', C.ami && C.trio, C);
  check('compagnons sauvegardés', C.saved === 3, C);
  await E(() => { const p = window.T.p(); p.x += 120; }); await wait(1500);
  await page.screenshot({ path: path.join(OUT, '88-compagnons-suivent.png') });
  const F0 = await E(() => ({ t: Iles.debug.renderer.t, scr: Iles.Menu.screen })); await wait(1000); const F1 = await E(() => ({ t: Iles.debug.renderer.t, scr: Iles.Menu.screen })); console.log('render', JSON.stringify([F0, F1]), JSON.stringify(errors));
  const V = await E(() => { const I_ = Iles, R = Iles.debug.renderer, p = window.T.p(), a = R.pv && R.pv[window.T.g.localId]; return a ? { pets: I_.pets.list(p).length, n: a.length, d: a.map(v => Math.round(Math.hypot(v.x - p.x, v.y - p.y))) } : null; });
  check('3 compagnons suivent le joueur à moins de 30 px', V && V.n === 3 && V.d.every(d => d < 30), V);
  await page.keyboard.press('k'); await wait(300); await page.click('.cx-tab[data-t="pet"]'); await wait(200);
  const U = await E(() => ({ cards: document.querySelectorAll('#codex-body .cx-be').length, btn: document.querySelectorAll('#codex-body [data-rel]').length }));
  await page.screenshot({ path: path.join(OUT, '89-codex-compagnons.png') });
  check('Codex > Compagnons : 3 fiches avec bouton Relâcher', U.cards === 3 && U.btn === 3, U);
  const Rl = await E(() => { const T = window.T, p = T.p(); window.confirm = () => true; const ok = Iles.Menu.screen === 'codex'; document.querySelector('#codex-body [data-rel="0"]').click(); T.step(3); return { ok, n: (p.stats.pets || []).length }; });
  check('Relâcher : un compagnon de moins', Rl.n === 2, Rl);

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
