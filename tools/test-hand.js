/*
 * Test « Main de Dieu » : l'écran de choix (types de monde, couleurs, minerais, donjons), la génération du monde choisi, sa persistance, le hasard, l'ombre.
 * node tools/test-hand.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms), shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await E(() => { Iles.debug.app.newGame('sandbox'); }); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      until(f, max) { for (let i = 0; i < (max || 3000); i++) { this.step(1); if (f()) return true; } return false; }, cmd(c) { return I.commands.run(g.state, g.localId, c, this.ev); } };
    I.Menu.show('playing'); I.dimension.go(g.state, g.local, 'lobby', []); window.T.step(90);
  });

  console.log('Sans la Main : rien ne se passe');
  const A = await E(() => { const T = window.T; const r = T.cmd({ t: 'hand', mode: 'custom', a: 'forest' }); return { ok: r.ok, reason: r.reason, dim: T.g.local.dim }; });
  check('commande refusée tant que la Main n’est pas posée', !A.ok && A.reason === 'nohand' && A.dim === 'lobby', A);

  console.log('Main posée : le bouton rouge ouvre l’écran de choix');
  const B = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    p.inv.add('god_hand', 1); p.sel = p.inv.slots.findIndex(s => s && s.id === 'god_hand'); T.ev.length = 0; o.put = I.saga.press(st, p, T.ev) === true; o.flag = st.progress.flags.godHand === true;
    T.ev.length = 0; I.saga.press(st, p, T.ev); o.open = T.ev.some(e => e.type === 'openHand');
    return o;
  });
  check('la Main se pose, puis chaque appui sur le bouton émet openHand', B.put && B.flag && B.open, B);
  await E(() => { Iles.Menu.openHand(); }); await wait(300);
  const U = await E(() => ({ screen: Iles.Menu.screen, types: document.querySelectorAll('#hand-types .hand-opt').length, colors: document.querySelectorAll('#hand-colors .calc-sw').length, ores: document.querySelectorAll('#hand-ores .calc-ore').length, dg: document.querySelectorAll('#hand-dg .hand-opt').length, shadowHidden: document.getElementById('hand-shadow').classList.contains('hidden') }));
  check('l’écran affiche 10 types, 16 couleurs, 10 minerais, 4 niveaux de donjons (pas de bouton Ombre en bac à sable)', U.screen === 'hand' && U.types === 10 && U.colors === 16 && U.ores === 10 && U.dg === 4 && U.shadowHidden, U);

  console.log('Vrais clics : forestier, rouge + bleu, or + fer, très nombreux');
  await page.locator('#hand-types .hand-opt').nth(1).click(); // forest
  const cols = await E(() => Iles.COLORS.map(c => c.name)); await page.locator('#hand-colors .calc-sw').nth(0).click(); await page.locator('#hand-colors .calc-sw').nth(3).click();
  const oreIds = await E(() => Iles.calc.ORES.slice()); const gi = oreIds.indexOf('gold') + 1, ii = oreIds.indexOf('iron') + 1;
  await page.locator('#hand-ores .calc-ore').nth(gi - 1).click(); await page.locator('#hand-ores .calc-ore').nth(ii - 1).click();
  await page.locator('#hand-dg .hand-opt').nth(3).click();
  const S1 = await E(() => ({ txt: document.getElementById('hand-state').textContent, sel: JSON.stringify(Iles.HandUI.sel) }));
  check('le résumé reflète les choix', /forestier/.test(S1.txt) && /très nombreux/.test(S1.txt) && /or/.test(S1.txt) && /fer/.test(S1.txt), S1);
  await shot('hand-1-ecran.png');
  await page.click('#hand-go');
  const C = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    o.seeds = Object.keys(st.progress.flags.hand || {}); const seed = +o.seeds[0]; o.seed = seed; o.spec = st.progress.flags.hand && st.progress.flags.hand[seed];
    o.act = !!st.act && st.act.seed === seed; o.arrive = T.until(() => p.dim === 'd:' + seed && !p.travelTo, 6000);
    const D = I.dimgen.describe(seed); o.a = D.a; o.b = D.b; o.pal = D.pal.join(','); o.ores = D.ores.map(x => x.type).join(','); o.nat = D.nat; o.dg = D.hand && D.hand.dg; o.name = D.name; o.menu = I.Menu.screen;
    return o;
  });
  check('le portail s’éveille sur la graine choisie et on y arrive', C.seeds.length === 1 && C.seed >= 1500000000 && C.act && C.arrive, C);
  check('le monde a bien le type forestier, les couleurs 1 et 4, l’or et le fer, donjons très nombreux', C.a === 'forest' && C.pal === '1,4' && C.ores === 'ore_gold,ore_iron' && C.nat === false && C.dg === 3, C);
  check('l’écran se referme', C.menu === 'playing', C);

  console.log('Le monde généré correspond (terrain, couleurs, minerais, donjons)');
  const W = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, w = st.world, o = {};
    T.step(30); const D = w.D; o.D = !!D && D.seed === +Object.keys(st.progress.flags.hand)[0] && D.a === 'forest';
    const types = {}; for (let cx = -3; cx <= 3; cx++) for (let cy = -3; cy <= 3; cy++) for (const ob of I.dimgen.genChunk(D, cx, cy).objs) types[ob.type] = (types[ob.type] | 0) + 1;
    o.trees = Object.keys(types).filter(k => /tree/.test(k)).reduce((s, k) => s + types[k], 0);
    o.oreTypes = Object.keys(types).filter(k => /^ore_/.test(k)).sort().join(','); o.gates = (types.dg_gate | 0) + (types.mv_gate | 0);
    return o;
  });
  check('monde généré : forêt (beaucoup d’arbres), seuls l’or et le fer en minerai, des entrées de donjon', W.D && W.trees > 100 && W.oreTypes === 'ore_gold,ore_iron' && W.gates > 0, W);
  // comparaison de densité de donjons, hors ligne, sur des graines réservées : aucun / normal / nombreux / très nombreux
  const G = await E(() => {
    const I = Iles, out = {}; const count = (dg) => { const seed = 1500000001 + dg * 7919; I.HAND[seed] = { a: 'plains', b: null, pal: [3], ores: [], dg: dg }; I.dimgen.forget(seed); const D = I.dimgen.describe(seed); let n = 0; for (let cx = -20; cx < 20; cx++) for (let cy = -20; cy < 20; cy++) { const c = I.dimgen.genChunk(D, cx, cy); n += (c.objs || []).filter(o => o.type === 'dg_gate' || o.type === 'mv_gate').length; } return n; };
    for (let d = 0; d < 4; d++) out['d' + d] = count(d); return out;
  });
  check('donjons : aucun = 0, puis de plus en plus nombreux', G.d0 === 0 && G.d1 > 0 && G.d2 > G.d1 && G.d3 > G.d2, G);

  console.log('Persistance (rechargement) et astrolabe');
  const P = await E(() => {
    const I = Iles, st = I.debug.game.state, seed = +Object.keys(st.progress.flags.hand)[0], before = I.dimgen.describe(seed).name;
    const json = JSON.parse(JSON.stringify(st.progress.flags.hand)); delete I.HAND[seed]; I.dimgen.forget(seed); const lost = I.dimgen.describe(seed).name; I.dimgen.forget(seed);
    I.hand.sync(st); const back = I.dimgen.describe(seed).name;
    return { before, lost, back, same: before === back, differs: before !== lost, hand: !!json[seed] };
  });
  check('perdre le registre (rechargement) puis resynchroniser depuis la sauvegarde redonne le même monde', P.same && P.differs && P.hand, P);

  console.log('Au hasard, couleurs naturelles, entrées invalides, Ombre');
  const R = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    I.dimension.go(st, p, 'lobby', T.ev); T.until(() => p.dim === 'lobby' && !p.travelTo, 600); T.step(20);
    const n0 = Object.keys(st.progress.flags.hand).length; o.random = T.cmd({ t: 'hand', mode: 'random' }).ok && !!st.act; o.noNew = Object.keys(st.progress.flags.hand).length === n0;
    T.until(() => /^d:/.test(p.dim || '') && !p.travelTo, 6000); I.dimension.go(st, p, 'lobby', T.ev); T.until(() => p.dim === 'lobby' && !p.travelTo, 600); T.step(20);
    const r = T.cmd({ t: 'hand', mode: 'custom', a: 'desert', b: 'desert', nat: true, ores: ['gold', 'nimportequoi', 'gold', 'iron', 'copper', 'silver'], dg: 99, pal: [1, 2] });
    const seed = r.seed, D = I.dimgen.describe(seed); o.nat = D.nat === true && D.colors[0] === 'naturelles'; o.b = D.b === null; o.ores = D.ores.length === 3 && D.ores.map(x => x.type).join(',') === 'ore_gold,ore_iron,ore_copper'; o.dg = D.hand.dg === 3;
    T.until(() => p.dim === 'd:' + seed && !p.travelTo, 6000); I.dimension.go(st, p, 'lobby', T.ev); T.until(() => p.dim === 'lobby' && !p.travelTo, 600); T.step(20);
    const bad = T.cmd({ t: 'hand', mode: 'custom', a: 'inconnu', pal: [99, 0, -3], ores: [], dg: -4 }); o.bad = bad.ok; const sp = st.progress.flags.hand[bad.seed]; o.badSpec = JSON.stringify(sp);
    T.until(() => /^d:/.test(p.dim || '') && !p.travelTo, 6000); I.dimension.go(st, p, 'lobby', T.ev); T.until(() => p.dim === 'lobby' && !p.travelTo, 600); T.step(20);
    o.shadowNo = T.cmd({ t: 'hand', mode: 'shadow' }).ok === false; // pas d'histoire : pas de Monde de l'ombre
    return o;
  });
  check('« au hasard » ne crée aucun réglage', R.random && R.noNew, R);
  check('couleurs naturelles, minerais filtrés (3 max, valides), 2 types identiques = 1 seul, donjons bornés', R.nat && R.b && R.ores && R.dg, R);
  check('entrées invalides : monde quand même valide (tout au hasard)', R.bad && JSON.parse(R.badSpec).a === null && JSON.parse(R.badSpec).pal.length === 0 && JSON.parse(R.badSpec).dg === 0, R);
  check('le Monde de l’ombre est refusé hors histoire', R.shadowNo, R);
  console.log('\n' + pass + ' ok, ' + fail + ' échecs'); if (errors.length) console.log(errors.slice(0, 4));
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 3));
  await browser.close(); process.exit(fail ? 1 : 0);
})();
