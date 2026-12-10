/*
 * Test du Codex et des succès : suivi des stats, succès + récompenses, bestiaire, collection, écran (touche K), sauvegarde.
 *   node tools/test-codex.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } } };
  });

  console.log('Suivi et succès');
  const A = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    r.n = I.codex.ACH.length; r.ids = new Set(I.codex.ACH.map(a => a.id)).size;
    r.itemsOk = I.codex.ACH.every(a => a.reward.every(x => I.ITEMS[x[0]]));
    p.inv.add('stone', 3); T.step(70); // une seconde ou plus : objets découverts
    r.seen = !!(p.stats.seen && p.stats.seen.stone);
    // événements comptés
    I.codex.events(T.g.state, [{ type: 'craft', pid: p.id }], 0);
    T.step(70); r.craftCount = p.stats.ev && p.stats.ev.craft;
    // succès : 'nuit' (dormir 1 fois)
    const before = p.inv.count('torch'); I.codex.events(T.g.state, [{ type: 'sleep', pid: p.id }], 0); T.ev.length = 0; T.step(70);
    r.nuit = !!(p.stats.ach && p.stats.ach.nuit); r.torch = p.inv.count('torch') - before; r.evAch = T.ev.filter(e => e.type === 'ach' && e.id === 'nuit').length;
    T.ev.length = 0; T.step(130); r.noRepeat = T.ev.filter(e => e.type === 'ach' && e.id === 'nuit').length === 0;
    // sac plein : la récompense attend
    p.stats.ev.faint = 1; for (let i = 0; i < p.inv.size; i++) { const sl = p.inv.slots[i]; if (!sl) p.inv.slots[i] = { id: 'axe', qty: 1 }; else sl.qty = I.ITEMS[sl.id].stack; }
    const full = p.inv.slots.every(s => s && s.qty >= (I.ITEMS[s.id].stack)); 
    T.step(130); r.waitFull = full ? !(p.stats.ach && p.stats.ach.k0) : 'sac non plein';
    return r;
  });
  check('42 succès, identifiants uniques, récompenses valides', A.n >= 40 && A.ids === A.n && A.itemsOk, A);
  check('objets découverts enregistrés', A.seen, A);
  check('événements comptés (fabrication)', A.craftCount === 1, A);
  check('succès obtenu une fois : récompense reçue, bannière émise', A.nuit && A.torch === 3 && A.evAch === 1 && A.noRepeat, A);
  check('sac plein : la récompense attend de la place', A.waitFull === true, A);

  console.log('Bestiaire');
  const B = await E(() => {
    const T = window.T, I = T.I, p = T.p();
    const D = I.dimgen.describe(4242);
    I.codex.events(T.g.state, [{ type: 'cDie', pid: p.id, hostile: true, sp: 0, seed: D.seed }, { type: 'cDie', pid: p.id, hostile: true, sp: 0, seed: D.seed }, { type: 'cDie', pid: p.id, hostile: false, sp: 1, seed: D.seed }], 0);
    const m = p.stats.cdx.m; return { k: p.stats.cdx.k, h: p.stats.cdx.h, species: Object.keys(m).length, n: m[D.seed + ':0:h'] && m[D.seed + ':0:h'][3] };
  });
  check('kills comptés par espèce (monstres et animaux)', B.k === 3 && B.h === 2 && B.species === 2 && B.n === 2, B);

  console.log('Écran du Codex');
  await E(() => { const p = window.T.p(); p.stats.met = { odile: 1 }; p.stats.rep = 5; p.stats.vq = {}; });
  await page.keyboard.press('k'); await wait(300);
  const U = await E(() => ({ screen: Iles.Menu.screen, tabs: document.querySelectorAll('.cx-tab').length, ach: document.querySelectorAll('.cx-ach').length, ok: document.querySelectorAll('.cx-ach.ok').length }));
  check('K ouvre l\'Encyclopédie : 20 onglets (carnet + guide), tous les succès listés', U.screen === 'codex' && U.tabs === 20 && U.ach >= 40 && U.ok >= 1, U);
  await page.screenshot({ path: path.join(OUT, '86-codex-succes.png') });
  const tabs = {};
  for (const t of ['col', 'bes', 'mon', 'hab']) { await page.click('.cx-tab[data-t="' + t + '"]'); await wait(150); tabs[t] = await E(() => ({ n: document.querySelectorAll('#codex-body .cx-item, #codex-body .cx-be').length, txt: document.getElementById('codex-body').innerText.slice(0, 60) })); await page.screenshot({ path: path.join(OUT, '87-codex-' + t + '.png') }); }
  check('collection : objets affichés', tabs.col.n > 30, tabs.col);
  check('bestiaire : 2 espèces', tabs.bes.n === 2, tabs.bes);
  check('habitants : 16 fiches', tabs.hab.n === 16, tabs.hab);
  await page.keyboard.press('Escape'); await wait(150);
  check('Échap ferme le Codex', await E(() => Iles.Menu.screen === 'playing'));
  await E(() => Iles.Menu.show('pause')); await wait(100);
  const P = await E(() => document.getElementById('pause-info').innerText);
  check('carnet de bord : succès et titre', /Succès/.test(P), P);

  console.log('Sauvegarde');
  const S = await E(() => { const I = Iles, g = I.debug.game; const snap = JSON.parse(JSON.stringify(g.snapshot())); const pl = snap.players[g.localId]; return { ach: !!(pl.stats.ach && pl.stats.ach.nuit), cdx: !!(pl.stats.cdx && pl.stats.cdx.k === 3), seen: !!pl.stats.seen }; });
  check('succès, bestiaire et découvertes sont sauvegardés', S.ach && S.cdx && S.seen, S);

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
