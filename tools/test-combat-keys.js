/* K, T, C bloquées en combat ; musique de combat dans les couloirs des donjons : node tools/test-combat-keys.js */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
(async () => {
  const browser = await chromium.launch({ args: ['--disable-3d-apis'] }), page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  const E = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await wait(400);
  await E(() => Iles.debug.app.newGame('sandbox')); await wait(600); await E(() => Iles.Menu.show('playing')); await wait(300);
  const scr = () => E(() => Iles.Menu.screen);
  console.log('Touches en combat');
  for (const [key, open] of [['KeyK', 'codex'], ['KeyT', 'talents'], ['KeyC', 'crafting']]) {
    await E(() => { Iles.Music.combatUntil = performance.now() + 20000; }); await page.keyboard.press(key.replace('Key', '').toLowerCase()); await wait(300);
    check(key + ' : sans effet en plein combat', await scr() === 'playing', await scr());
    await E(() => { Iles.Music.combatUntil = 0; }); await page.keyboard.press(key.replace('Key', '').toLowerCase()); await wait(300);
    check(key + ' : marche hors combat (' + open + ')', await scr() === open, await scr());
    await page.keyboard.press('Escape'); await wait(300); await E(() => Iles.Menu.show('playing')); await wait(200);
  }
  // un monstre qui poursuit à proximité = combat (appel synchrone : la boucle de jeu ne voit pas le faux monstre)
  const F = await E(() => { const g = Iles.debug.game, w = g.state.world, p = g.local, f = Iles.debug.fighting, o = {}; w.mobs = w.mobs || []; o.calme = f(); const m = { hp: 10, st: 'chase', x: p.x + 40, y: p.y }; w.mobs.push(m); o.chasse = f(); m.st = 'idle'; o.dort = f(); m.st = 'chase'; m.x = p.x + 900; o.loin = f(); w.mobs.length = 0; return o; });
  check('combat détecté : monstre qui poursuit à côté', F.chasse === true && F.calme === false && F.dort === false && F.loin === false, F);

  console.log('Musique de donjon');
  const M = await E(() => {
    const I = Iles, mu = I.Music, g = I.debug.game, real = mu.list;
    mu.list = function (k) { return k === 'combat' || k === 'boss' ? ['x.mp3'] : real.call(this, k); };
    const w = g.state.world, save = { d: w.dungeon, r: w.roomAt, c: w.isCleared };
    const out = {}; w.dungeon = true; w.isCleared = () => false;
    for (const [name, room] of [['start', { type: 'start' }], ['salle', { type: 'fight' }], ['couloir', null], ['boss', { type: 'boss' }]]) { w.roomAt = () => room; out[name] = mu.wanted(); }
    w.dungeon = save.d; w.roomAt = save.r; w.isCleared = save.c; mu.list = real; return out;
  });
  check('salle de départ : pas de musique de combat', M.start !== 'combat' && M.start !== 'boss', M);
  check('salle de combat : musique de combat', M.salle === 'combat', M);
  check('couloir : la musique de combat continue', M.couloir === 'combat', M);
  check('salle du gardien : musique avec paroles', M.boss === 'boss', M);
  check('aucune erreur JavaScript', errs.length === 0, errs.slice(0, 3));
  console.log(pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
