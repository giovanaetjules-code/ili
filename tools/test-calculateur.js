/*
 * Test « Calculateur de portail » : objet, recette (1 obscurium), pose dans le lobby (un seul), réglage, tirage biaisé, écran.
 *   node tools/test-calculateur.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 660 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => { const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL; window.T = { I, g, ev: [], step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } } }; });

  console.log('L’objet');
  const A = await E(() => { const I = Iles, r = I.crafting.BY_ID.portal_calc; return { item: !!I.ITEMS.portal_calc, rec: !!r && r.ins.length === 1 && r.ins[0][0] === 'obscurium_bar' && r.ins[0][1] === 1, icon: !!I.debug.renderer.S.iconURL.portal_calc, spr: !!I.debug.renderer.S.obj.portal_calc }; });
  check('objet, recette « 1 lingot d’obscurium », icône et sprite', A.item && A.rec && A.icon && A.spr, A);

  console.log('Pose dans le lobby');
  const B = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    p.inv.slots.fill(null); p.inv.add('portal_calc', 2); p.sel = 0;
    p.x = 38 * 16; p.y = 38 * 16; out.home = I.building.check(g.state, p, 'portal_calc', 38, 38, 0, 'portal_calc').reason; // ailleurs que dans le lobby : refusé
    I.dimension.go(g.state, p, 'lobby', T.ev); for (let i = 0; i < 70; i++) T.step(1);
    const w = g.state.world, btn = w.objects.find(o => o.type === 'red_button'), tx = Math.floor(btn.x / 16) + 3, ty = Math.floor(btn.y / 16) + 2;
    p.x = tx * 16 + 8; p.y = ty * 16 + 20;
    let fx = -1, fy = -1; for (let y = 0; y < w.H && fx < 0; y++) for (let x = 0; x < w.W; x++) if (w.isLand(x, y) && Math.hypot(x * 16 - btn.x, y * 16 - btn.y) > 12 * 16) { fx = x; fy = y; break; }
    p.x = fx * 16 + 8; p.y = fy * 16 + 20; out.far = I.building.check(g.state, p, 'portal_calc', fx, fy, 0, 'portal_calc').reason;
    p.x = tx * 16 + 8; p.y = ty * 16 + 52;
    const ok = I.building.check(g.state, p, 'portal_calc', tx, ty, 0, 'portal_calc'); out.ok = ok.ok; out.why = ok.reason;
    w.addStructure('portal_calc', tx, ty, null, null, 0);
    out.unique = I.building.check(g.state, p, 'portal_calc', tx + 2, ty + 1, 0, 'portal_calc').reason;
    out.w = w.structures.some(o => o.type === 'portal_calc');
    return out;
  });
  check('refusé hors du lobby, refusé loin du bouton rouge, accepté près du bouton', B.home === 'onlyLobby' && B.far === 'nearButton' && B.ok === true, B);
  check('un seul par lobby', B.unique === 'unique' && B.w, B);

  console.log('Réglage et tirage');
  const C = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    out.bad = I.commands.run(g.state, g.localId, { t: 'calc', c: 99, ore: '' }, []).ok;
    out.badOre = I.commands.run(g.state, g.localId, { t: 'calc', c: 0, ore: 'wood' }, []).ok;
    out.set = I.commands.run(g.state, g.localId, { t: 'calc', c: 5, ore: 'gold' }, []).ok; out.flag = JSON.stringify(g.state.progress.flags.calc);
    const rate = function () { let col = 0, ore = 0, both = 0, n = 300; for (let i = 0; i < n; i++) { const s = I.calc.pick(g.state) || (1 + Math.floor(Math.random() * 2147483646)), D = I.dimgen.describe(s), a = D.pal.indexOf(5) >= 0, b = D.ores.some(q => q.type === 'ore_gold'); if (a) col++; if (b) ore++; if (a && b) both++; } return { col: col / n, ore: ore / n, both: both / n }; };
    out.biased = rate();
    I.commands.run(g.state, g.localId, { t: 'calc', c: 0, ore: '' }, []); out.pick0 = I.calc.pick(g.state);
    let col = 0, ore = 0, both = 0; const n = 300; for (let i = 0; i < n; i++) { const D = I.dimgen.describe(1 + Math.floor(Math.random() * 2147483646)), a = D.pal.indexOf(5) >= 0, b = D.ores.some(q => q.type === 'ore_gold'); if (a) col++; if (b) ore++; if (a && b) both++; }
    out.base = { col: col / n, ore: ore / n, both: both / n };
    // dans l'île : le calculateur ne répond pas
    p.dim = 'home'; out.home = I.commands.run(g.state, g.localId, { t: 'calc', c: 3, ore: '' }, []).ok; p.dim = 'lobby';
    return out;
  });
  check('valeurs invalides refusées, réglage enregistré', C.bad === false && C.badOre === false && C.set === true && C.flag === '{"c":5,"ore":"gold"}', C);
  check('tirage biaisé : bien plus de dimensions vertes (×2 au moins) et d’or (×2 au moins)', C.biased.col > C.base.col * 2 && C.biased.ore > C.base.ore * 2 && C.biased.both > C.base.both * 3, { b: C.biased, base: C.base });
  check('sans réglage, tirage normal (pick = 0) ; réglage refusé hors du lobby', C.pick0 === 0 && C.home === false, C);
  check('ce n’est pas garanti (« plus de chances » seulement)', C.biased.both < 0.95 && C.biased.col < 0.99, C.biased);

  console.log('Lancer le portail avec le calculateur');
  const D = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    I.commands.run(g.state, g.localId, { t: 'calc', c: 5, ore: '' }, []);
    let hit = 0, n = 25; for (let i = 0; i < n; i++) { g.state.act = null; T.ev.length = 0; I.dimension.press(g.state, p, T.ev); const e = T.ev.find(x => x.type === 'dimStart'); if (e && I.dimgen.describe(e.seed).pal.indexOf(5) >= 0) hit++; }
    out.hit = hit / n; g.state.act = null;
    return out;
  });
  check('le bouton rouge utilise le réglage (la plupart des mondes lancés sont verts)', D.hit >= 0.5, D);

  console.log('Écran');
  await E(() => { const T = window.T; T.g.local.dim = 'lobby'; const w = T.g.state.world, o = w.structures.find(o => o.type === 'portal_calc'); T.g.local.x = o.x; T.g.local.y = o.y + 14; T.g.local.dir = 'up'; T.g.local.inv.slots.fill(null); T.ev.length = 0; T.step(1, { interact: true }); if (T.ev.some(e => e.type === 'openCalc')) Iles.Menu.openCalc(); });
  await wait(300);
  const U = await E(() => ({ screen: Iles.Menu.screen, sw: document.querySelectorAll('#calc-colors .calc-sw').length, ores: document.querySelectorAll('#calc-ores .calc-ore').length }));
  check('E sur le calculateur ouvre l’écran : 17 pastilles de couleur (dont « aucune »), 1 + 10 minerais', U.screen === 'calc' && U.sw === 17 && U.ores === 11, U);
  await page.click('#calc-colors .calc-sw:nth-child(8)'); await page.click('#calc-ores .calc-ore:nth-child(4)'); await wait(200);
  const V = await E(() => ({ f: JSON.stringify(Iles.debug.game.state.progress.flags.calc), txt: document.getElementById('calc-state').textContent }));
  check('cliquer règle le calculateur et affiche le résultat attendu', /"c":7/.test(V.f) && /plus de chances/.test(V.txt), V);
  await page.screenshot({ path: path.join(OUT, 'calculateur.png') });
  await page.keyboard.press('Escape'); await wait(150);
  check('Échap ferme', await E(() => Iles.Menu.screen === 'playing'));
  check('aucune erreur de console', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' réussis, ' + fail + ' échoués');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
