/*
 * Test « Cybercité » : génération (connexité, 12 marques), entrée par la Main de Dieu, interactions, sortie, sauvegarde, rendu (captures + temps d'image).
 * node tools/test-cyber.js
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
    window.T = { I, g, ev: [], step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      cmd(c) { return I.commands.run(g.state, g.localId, c, this.ev); } };
    I.Menu.show('playing'); I.dimension.go(g.state, g.local, 'lobby', []); window.T.step(90);
  });

  console.log('Données : marques et monde');
  const D = await E(() => {
    const I = Iles, B = I.CYBER.BRANDS, w = new I.CyberWorld(), c = {}; for (const o of w.objects) c[o.type] = (c[o.type] || 0) + 1;
    const ok = {}; for (const b of B) ok[b.id] = typeof b.say === 'string' && b.say.length > 20 && !!I.CyberArt.ad(B.indexOf(b), 1.3);
    // connexité : de l'apparition à la borne, aux kiosques et hologrammes (cases marchables, 4 voisins)
    const W = w.W, H = w.H, seen = new Uint8Array(W * H), q = [], sx = Math.floor(w.spawn.x / 16), sy = Math.floor(w.spawn.y / 16); q.push(sy * W + sx); seen[sy * W + sx] = 1;
    while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || !w.isWalkable(nx, ny)) continue; seen[ny * W + nx] = 1; q.push(ny * W + nx); } }
    const reach = o => { const x = Math.floor(o.x / 16), y = Math.floor(o.y / 16); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (seen[(y + dy) * W + x + dx]) return true; return false; };
    const inter = w.objects.filter(o => o.type === 'cy_kiosk' || o.type === 'cy_holo' || o.type === 'cy_exit');
    let walk = 0; for (let i = 0; i < W * H; i++) if (w.cz[i] !== 3 && w.cz[i] !== 0 && w.isWalkable(i % W, (i / W) | 0)) walk++;
    const bl = w.meta.buildings; return { bld: bl.length, tall: bl.filter(b => b.tier === 2).length, maxFh: Math.max.apply(null, bl.map(b => b.fh)), brands: B.length, adsOk: Object.values(ok).every(Boolean), counts: c, W, H, unreach: inter.filter(o => !reach(o)).length, inter: inter.length, walkReach: seen.reduce((a, b) => a + b, 0) / walk, humans: w.objects.filter(o => /npc|villager|human/.test(o.type)).length, natural: w.objects.filter(o => /tree|palm|bush|flower|rock|crystal|ore|grass/.test(o.type)).length };
  });
  check('au moins 10 marques inventées, chacune avec une pub qui se dessine et un texte', D.brands >= 10 && D.adsOk, D);
  check('le monde existe (ville dense) avec écrans, hologrammes, distributeurs, borne', D.W >= 200 && D.counts.cy_big >= 4 && D.counts.cy_holo >= 8 && D.counts.cy_kiosk >= 8 && D.counts.cy_signal >= 20 && D.counts.cy_stop >= 4 && D.counts.cy_exit === 1, D);
  check('beaucoup d’immeubles dont des gratte-ciel (façades jusqu’à 11+ cases)', D.bld >= 70 && D.tall >= 10 && D.maxFh >= 11, D);
  check('tout ce qui sert est atteignable à pied depuis l’arrivée', D.unreach === 0 && D.walkReach > 0.97, D);
  check('personne, et rien de naturel', D.humans === 0 && D.natural === 0, D);

  console.log('Entrée par la Main de Dieu');
  const A = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    o.refus = T.cmd({ t: 'hand', mode: 'cyber' }).reason;
    st.progress.flags.godHand = true; T.ev.length = 0; const r = T.cmd({ t: 'hand', mode: 'cyber' }); o.ok = r.ok;
    for (let i = 0; i < 80; i++) T.step(1);
    o.dim = p.dim; o.world = !!st.world.cyber; o.msg = T.ev.some(e => e.type === 'msg' && /L’an 3000|an 3000/.test(e.text));
    o.free = !I.collision.isBlocked(st.world, p);
    return o;
  });
  check('sans la Main, refusé ; avec la Main, on arrive dans la Cybercité', A.refus === 'nohand' && A.ok && A.dim === 'cyber' && A.world && A.free, A);
  check('le message d’arrivée est annoncé', A.msg, A);

  console.log('Rendu');
  await page.keyboard.press('h'); await wait(200);
  const spots = await E(() => {
    const w = Iles.debug.game.state.world; const pl = w.meta.plaza, ex = w.meta.exit;
    const pu = w.meta.puddles.slice().sort((a, b) => b.rx - a.rx)[0];
    const tw = w.meta.buildings.filter(b => b.tier === 2).sort((a, b) => b.fh - a.fh)[0], P = Iles.cybergen.PITCH, R = Iles.cybergen.ROAD, cross = { x: (2 * P + R / 2) * 16, y: (2 * P + R / 2 + 4) * 16 };
    const holo = w.objects.find(o => o.type === 'cy_holo'), kiosk = w.objects.find(o => o.type === 'cy_kiosk'), b = w.meta.buildings.find(b => b.screen);
    return { spawn: w.spawn, plaza: { x: pl.x, y: pl.y + 40 }, puddle: { x: pu.x, y: pu.y + 24 }, holo: { x: holo.x, y: holo.y + 20 }, kiosk: { x: kiosk.x, y: kiosk.y + 18 }, facade: { x: (b.x0 + b.w / 2) * 16, y: (b.y0 + b.h) * 16 + 30 }, exit: { x: ex.x, y: ex.y + 24 }, tower: { x: (tw.x0 + tw.w / 2) * 16, y: (tw.y0 + tw.h) * 16 + 40 }, cross: cross, towerTop: { x: (tw.x0 + tw.w / 2) * 16, y: (tw.y0 + 4) * 16 } };
  });
  const tp = async (pt, n) => { await E(pt => { const g = Iles.debug.game, p = g.local; p.x = pt.x; p.y = pt.y; Iles.debug.cam.snapTo(p.x, p.y - 8, g.state.world.W * 16, g.state.world.H * 16); }, pt); await wait(n || 900); };
  for (const k of ['spawn', 'plaza', 'puddle', 'holo', 'kiosk', 'facade', 'exit', 'tower', 'cross', 'towerTop']) { await tp(spots[k]); await shot('cyber-' + k + '.png'); }
  const F = await E(() => {
    const r = Iles.debug.renderer, g = Iles.debug.game, T = window.T, ts = []; T.step(2);
    for (let i = 0; i < 40; i++) { const t0 = performance.now(); r.draw(g.state, Iles.debug.cam, Iles.debug.fx, 1 / 60); ts.push(performance.now() - t0); }
    ts.sort((a, b) => a - b); return { med: ts[20], p90: ts[36], max: ts[39] };
  });
  console.log('   temps de dessin (ms): médiane ' + F.med.toFixed(1) + ', p90 ' + F.p90.toFixed(1) + ', max ' + F.max.toFixed(1));
  check('le dessin d’une image reste raisonnable (médiane < 40 ms en logiciel sans GPU)', F.med < 40, F);

  console.log('Interactions');
  const K = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, o = {};
    const kiosk = w.objects.find(x => x.type === 'cy_kiosk'); p.x = kiosk.x; p.y = kiosk.y + 8; p.dir = 'up'; p.sel = 0; T.ev.length = 0; T.step(1, { interact: true });
    o.kiosk = T.ev.some(e => e.type === 'say' && e.title === I.CYBER.BRANDS[kiosk.k % 12].name);
    T.step(40); const holo = w.objects.find(x => x.type === 'cy_holo'); p.x = holo.x; p.y = holo.y + 8; p.dir = 'up'; T.ev.length = 0; T.step(1, { interact: true });
    o.holo = T.ev.some(e => e.type === 'say');
    p.stats.cyberAds = p.stats.cyberAds | 0; o.ads = p.stats.cyberAds;
    const ex = w.objects.find(x => x.type === 'cy_exit'); p.x = ex.x; p.y = ex.y + 6; p.dir = 'up'; T.ev.length = 0; T.step(1, { interact: true }); o.t = p.travelTo;
    for (let i = 0; i < 80; i++) T.step(1);
    o.dim = p.dim; o.fish = I.fishing && I.fishing.canFish ? I.fishing.canFish(w) : null;
    return o;
  });
  check('E sur un distributeur ou un hologramme : la marque parle', K.kiosk && K.holo && K.ads >= 2, K);
  check('E sur la Borne de retour : retour au lobby', K.t === 'lobby' && K.dim === 'lobby', K);

  console.log('La rencontre');
  const M = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local; I.dimension.go(g.state, p, 'cyber', []); for (let i = 0; i < 80; i++) T.step(1);
    const w = g.state.world, f = g.state.progress.flags, o = {}, her = w.objects.filter(x => x.type === 'cy_her').sort((a, b) => a.stage - b.stage);
    o.n = her.length; f.love = 0;
    const talk = h => { p.x = h.x; p.y = h.y + 12; p.dir = 'up'; T.step(40); T.ev.length = 0; T.step(1, { interact: true }); return T.ev.filter(e => e.type === 'scene').map(e => e.id); };
    o.wrong = talk(her[1]).length; o.s0 = talk(her[0]); o.l1 = f.love;
    o.s1 = talk(her[1]); o.s2 = talk(her[2]); o.l3 = f.love; o.love = p.stats.cyberLove;
    o.after = talk(her[0]); o.after2 = talk(her[0]);
    o.lines = ['cy_love0', 'cy_love1', 'cy_love2', 'cy_love_x0', 'cy_love_x3'].every(id => I.STORY.SCENES[id] && I.STORY.SCENES[id].lines.every(l => /^(n|femme|joueur)\|.{5,}/.test(l)));
    o.pos = her.map(h => [Math.round(h.x / 16), Math.round(h.y / 16), w.zoneAt(Math.floor(h.x / 16), Math.floor(h.y / 16))]);
    f.love = 0; return o;
  });
  check('trois rencontres dans l’ordre (la mauvaise est ignorée), puis phrases libres', M.n === 3 && M.wrong === 0 && M.s0[0] === 'cy_love0' && M.l1 === 1 && M.s1[0] === 'cy_love1' && M.s2[0] === 'cy_love2' && M.l3 === 3 && M.love === 1 && /^cy_love_x/.test(M.after[0]) && M.after2[0] !== M.after[0] && M.lines, M);
  await E(() => { Iles.debug.game.state.progress.flags.love = 0; });
  for (const st of [0, 1, 2]) { const q = await E(st => { const h = Iles.debug.game.state.world.objects.find(x => x.type === 'cy_her' && x.stage === st); Iles.debug.game.state.progress.flags.love = st; return { x: h.x, y: h.y + 26 }; }, st); await tp(q); await shot('cyber-elle' + st + '.png'); }
  await E(() => { Iles.debug.game.state.progress.flags.love = 0; });

  console.log('Sauvegarde');
  const S = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    I.dimension.go(g.state, p, 'cyber', []); for (let i = 0; i < 80; i++) T.step(1);
    const snap = JSON.parse(JSON.stringify(g.snapshot()));
    out.keys = Object.keys(snap.dims || {}); out.in = JSON.stringify(snap).indexOf('cy_lamp') >= 0;
    const g2 = new I.Game(); g2.newGame(); g2.loadSnapshot(snap); out.back = g2.state.dim; out.ok = !!(g2.state.world && (g2.state.world.cyber || g2.state.dim === 'home' || g2.state.dim === 'lobby'));
    return out;
  });
  check('la Cybercité n’est jamais écrite dans la sauvegarde et un rechargement depuis elle fonctionne', S.keys.indexOf('cyber') < 0 && !S.in && S.ok, S);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
