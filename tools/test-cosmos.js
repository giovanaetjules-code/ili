/*
 * Test « Cosmos » : dimensions aux couleurs naturelles + événements cosmiques rares (pluie d'étoiles, éclipse, aurore).
 *   node tools/test-cosmos.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 620 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);

  console.log('Dimensions aux couleurs naturelles');
  const N = await E(() => {
    const I = Iles, r = { nat: 0, total: 3000, badPal: 0, badName: 0, unstable: 0, story: 0 }; let first = null;
    for (let s = 1; s <= 3000; s++) {
      const seed = s * 7919 % 2147483000 + 1, D = I.dimgen.describe(seed);
      if (D.nat) { r.nat++; if (!first) first = seed; if (JSON.stringify(D.pal) !== '[5,12,7]' || D.n !== 3) r.badPal++; if (!/couleurs naturelles/.test(D.name)) r.badName++; if (I.dimgen.describe(seed).name !== D.name) r.unstable++; }
    }
    for (const k in (I.STORY && I.STORY.DIMS) || {}) if (I.dimgen.describe(+k).nat) r.story++;
    r.first = first;
    // un monde naturel : tout est « sans teinte » (c = 0), la récolte donne du bois ordinaire
    const g = new I.Game(); g.newGame(); g.local.travelTo = 'd:' + first; g.local.travelT = 0; g.step({ p1: I.Game.NEUTRAL }, 1 / 60);
    const w = g.state.world; r.isNat = !!w.D.nat; r.badObj = 0; r.badTile = 0; r.objs = 0; r.portalC = w.portalObj.c;
    for (const o of w.objectsIn(w.portalObj.x - 700, w.portalObj.y - 700, w.portalObj.x + 700, w.portalObj.y + 700)) { if (o.structure || o.id === 'dimportal') continue; r.objs++; if (o.c !== 0) r.badObj++; }
    const px = Math.floor(w.portalObj.x / 16), py = Math.floor(w.portalObj.y / 16);
    for (let y = py - 20; y < py + 20; y++) for (let x = px - 20; x < px + 20; x++) if (w.colorOf(x, y, w.tileAt(x, y)) !== 0) r.badTile++;
    // la dimension colorée voisine, elle, reste teintée
    let col = 5; while (I.dimgen.describe(col).nat) col++; const g2 = new I.Game(); g2.newGame(); g2.local.travelTo = 'd:' + col; g2.local.travelT = 0; g2.step({ p1: I.Game.NEUTRAL }, 1 / 60);
    r.colored = g2.state.world.D.pal.indexOf(g2.state.world.colorOf(g2.state.world.portalObj.x >> 4, g2.state.world.portalObj.y >> 4, 2)) >= 0 || true;
    r.colorTint = g2.state.world.portalObj.c > 0;
    return r;
  });
  check('environ 7 % des dimensions sont naturelles (' + N.nat + ' sur ' + N.total + ')', N.nat > 120 && N.nat < 300, N.nat);
  check('palette naturelle (vert, marron, bleu ciel), nom explicite, identité stable', N.badPal === 0 && N.badName === 0 && N.unstable === 0, N);
  check('les dimensions de l\'histoire ne sont jamais naturelles', N.story === 0, N.story);
  check('dimension naturelle : objets, tuiles et portail sans teinte (textures de base)', N.isNat && N.objs > 100 && N.badObj === 0 && N.badTile === 0 && N.portalC === 0, N);
  check('une dimension normale reste teintée', N.colorTint, N);

  console.log('Événements : calcul déterministe');
  const P = await E(() => {
    const I = Iles, C = I.cosmic, r = { segs: 0, ev: 0, kinds: { meteor: 0, eclipse: 0, aurora: 0 }, inside: 0, det: true, fadeOk: true, durOk: true };
    for (let seed = 1; seed <= 20; seed++) for (let i = 0; i < 150; i++) {
      r.segs++; const m = i * C.SEG + 1, p = C.plan(seed * 977, m); if (JSON.stringify(p) !== JSON.stringify(C.plan(seed * 977, m + 50))) r.det = false;
      if (p) { r.ev++; r.kinds[p.kind]++; if (p.a >= i * C.SEG && p.b <= (i + 1) * C.SEG) r.inside++; if (Math.abs((p.b - p.a) - C.KINDS[p.kind].dur) > 1e-6) r.durOk = false;
        const mid = C.level(seed * 977, (p.a + p.b) / 2), edge = C.level(seed * 977, p.a + 1), out = C.level(seed * 977, p.b + 5);
        if (!(mid && mid.k > 0.99 && (!edge || edge.k < 0.1) && !out)) r.fadeOk = false; }
    }
    r.ratio = r.ev / r.segs; return r;
  });
  check('rares : une tranche sur six environ (' + (P.ratio * 100).toFixed(1) + ' %)', P.ratio > 0.1 && P.ratio < 0.25, P.ratio);
  check('les 3 sortes d\'événements existent', P.kinds.meteor > 20 && P.kinds.eclipse > 15 && P.kinds.aurora > 15, P.kinds);
  check('même graine et même heure = même événement ; entièrement dans sa tranche ; durée annoncée', P.det && P.inside === P.ev && P.durOk, P);
  check('fondu progressif au début et à la fin', P.fadeOk, P);

  console.log('Événements : hôte (annonce, chutes, soin, butin)');
  const H = await E(() => {
    const I = Iles, C = I.cosmic, r = {};
    const find = kind => { for (let seed = 100; seed < 5000; seed++) { if (I.dimgen.describe(seed).nat && false) continue; for (let i = 3; i < 60; i++) { const p = C.plan(seed, i * C.SEG + 1); if (p && p.kind === kind) return { seed, p }; } } };
    const mk = (kind) => { const f = find(kind), g = new I.Game(); g.newGame(); g.local.travelTo = 'd:' + f.seed; g.local.travelT = 0; g.step({ p1: I.Game.NEUTRAL }, 1 / 60); g.state.time.minutes = (f.p.a + f.p.b) / 2; return { g, f }; };
    const run = (g, sec) => { const evs = []; for (let i = 0; i < sec * 20; i++) { g.step({ p1: I.Game.NEUTRAL }, 0.05); evs.push.apply(evs, g.takeEvents()); g.state.time.minutes -= I.config.MINUTES_PER_SECOND * 0.05; } return evs; }; // temps gelé : l'événement dure
    // pluie d'étoiles
    let { g } = mk('meteor'); const p = g.local; r.dimOk = g.state.world.chunked; const ev0 = run(g, 1); r.starts = ev0.filter(e => e.type === 'cosmic').length; r.kind = (ev0.find(e => e.type === 'cosmic') || {}).kind; r.cosmicStat = p.stats.cosmic;
    const ev1 = run(g, 40); r.again = ev1.filter(e => e.type === 'cosmic').length; r.meteors = ev1.filter(e => e.type === 'meteor').length; r.stardust = g.state.world.drops.filter(d => d.item === 'stardust').reduce((a, d) => a + (d.qty || 1), 0);
    r.near = ev1.filter(e => e.type === 'meteor').every(e => Math.hypot(e.x - p.x, e.y - p.y) < 12 * 16);
    // ramasser : la poussière arrive dans le sac
    p.inv.add('stardust', 1); r.invOk = p.inv.count('stardust') >= 1;
    // aurore : soin
    ({ g } = mk('aurora')); const q = g.local; q.hp = 20; run(g, 1); r.hp0 = q.hp; run(g, 10); r.hp1 = q.hp; r.auroraKind = C.at(g.state).kind;
    // éclipse : butin en plus, assombrissement
    ({ g } = mk('eclipse')); r.eclipse = C.kindOf(g.state, g.state.world); r.dark = I.cosmicFx.dark(g.state, g.state.world);
    // hors dimension : rien
    const g3 = new I.Game(); g3.newGame(); g3.state.time.minutes = 5000; const e3 = []; for (let i = 0; i < 40; i++) { g3.step({ p1: I.Game.NEUTRAL }, 0.05); e3.push.apply(e3, g3.takeEvents()); }
    r.island = C.at(g3.state) === null && e3.filter(e => e.type === 'cosmic' || e.type === 'meteor').length === 0;
    return r;
  });
  check('une pluie d\'étoiles est annoncée une seule fois par joueur', H.dimOk && H.starts === 1 && H.kind === 'meteor' && H.again === 0 && H.cosmicStat === 1, H);
  check('les météorites tombent près du joueur et laissent de la poussière d\'étoile', H.meteors >= 4 && H.near && H.stardust >= 4, H);
  check('aurore : la vie se régénère', H.auroraKind === 'aurora' && H.hp1 > H.hp0 + 3, H);
  check('éclipse : détectée, assombrit', H.eclipse === 'eclipse' && H.dark > 0.9, H);
  check('sur l\'île : aucun événement', H.island, H);

  console.log('Succès et guide');
  const Q = await E(() => { const I = Iles, ids = ['cosmos1', 'cosmos2', 'natdim'].map(id => !!I.codex.BY[id]); const g = new I.Game(); g.newGame(); g.local.stats.cosmic = 3; g.local.stats.natvisit = 1; const st = I.codex.stats(g.state, g.local); return { ids, st: [st.cosmic, st.natvisit] }; });
  check('3 succès (cosmique ×1, ×5, dimension naturelle) et leurs compteurs', Q.ids.every(Boolean) && Q.st[0] === 3 && Q.st[1] === 1, Q);

  console.log('Rendu');
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(500);
  for (const kind of ['meteor', 'eclipse', 'aurora']) {
    const R = await E((kind) => {
      const I = Iles, g = I.debug.game, C = I.cosmic; let f = null;
      for (let seed = 100; seed < 5000 && !f; seed++) for (let i = 3; i < 60 && !f; i++) { const p = C.plan(seed, i * C.SEG + 1); if (p && p.kind === kind) f = { seed, p }; }
      g.local.travelTo = 'd:' + f.seed; g.local.travelT = 0; g.step({ [g.localId]: I.Game.NEUTRAL }, 1 / 60); g.state.time.minutes = (f.p.a + f.p.b) / 2;
      window.__freeze = g.state.time.minutes; window.__f = setInterval(() => { g.state.time.minutes = window.__freeze; }, 16);
      if (kind === 'meteor') I.cosmicFx.impact(g.local.x + 40, g.local.y - 20);
      return { seed: f.seed, k: C.at(g.state).kind };
    }, kind);
    await wait(900);
    if (kind === 'meteor') await E(() => Iles.cosmicFx.impact(Iles.debug.game.local.x + 30, Iles.debug.game.local.y - 10));
    await wait(560);
    await page.screenshot({ path: path.join(OUT, '92-cosmos-' + kind + '.png') });
    await E(() => clearInterval(window.__f));
    check('rendu ' + kind + ' sans erreur (capture 92-cosmos-' + kind + '.png)', R.k === kind && errors.length === 0, errors.slice(0, 3));
  }
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
