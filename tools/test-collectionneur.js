/*
 * Test « Collectionneur » : clé indestructible, succès des 17 super-coffres, entrée / sortie, monde de la Galerie (socles, chemins), dialogues, rendu.
 *   node tools/test-collectionneur.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 660 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [],
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } } };
  });

  console.log('La clé');
  const A = await E(() => {
    const I = Iles, it = I.ITEMS.collector_key;
    return { ok: !!it && it.stack === 1 && it.bound === true, order: I.ITEM_ORDER.indexOf('collector_key') >= 0, colored: I.ITEM_ORDER.some(id => /^collector_key~/.test(id)), icon: !!I.debug.renderer.S.icons.collector_key };
  });
  check('la clé existe, une seule, liée, sans variantes de couleur, avec icône', A.ok && A.order && !A.colored && A.icon, A);
  const B = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world;
    p.inv.slots.fill(null); p.inv.add('collector_key', 1); p.inv.add('wood', 3);
    const out = { throwKey: I.commands.run(g.state, g.localId, { t: 'throw', i: 0 }, []), thrown: I.harvest.throwStack(w, p, 0), keep: p.inv.slots[0] && p.inv.slots[0].id };
    const chest = w.addStructure('chest', 20, 20, I.containers.newData('chest'), null, 0); p.x = chest.x; p.y = chest.y + 4;
    out.put = I.containers.put(p, chest, 0, w); out.still = p.inv.slots[0] && p.inv.slots[0].id; out.putWood = I.containers.put(p, chest, 1, w).ok;
    return out;
  });
  check('la clé ne se jette pas (commande et lancer direct)', B.throwKey.ok === false && B.thrown === false && B.keep === 'collector_key', B);
  check('la clé ne se range pas dans un coffre (mais le bois, si)', B.put.ok === false && B.still === 'collector_key' && B.putWood === true, B);

  console.log('Le succès des 17 super-coffres');
  const C = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    p.inv.slots.fill(null); p.stats.seen = {}; p.stats.ach = {};
    const ids = ['super_chest'].concat(I.COLORS.map(c => 'super_chest~' + c.id));
    out.ids = ids.every(id => !!I.ITEMS[id]); out.n = ids.length;
    for (let i = 0; i < 16; i++) p.stats.seen[ids[i]] = 1; // 16 sur 17
    for (let i = 0; i < 70; i++) T.step(1); out.partial = !!p.stats.ach.coffres; out.cnt16 = I.collector.chestCount(p);
    p.stats.seen[ids[16]] = 1; for (let i = 0; i < 70; i++) T.step(1);
    out.done = !!p.stats.ach.coffres; out.key = p.inv.slots.some(s => s && s.id === 'collector_key'); out.row = I.codex.ACH.some(a => a.id === 'coffres' && a.reward[0][0] === 'collector_key');
    return out;
  });
  check('17 variantes de super-coffre dans le catalogue', C.ids && C.n === 17, C);
  check('16 sur 17 : pas de succès ; 17 sur 17 : succès + clé dans le sac', !C.partial && C.cnt16 === 16 && C.done && C.key && C.row, C);

  console.log('Entrer et sortir');
  const D = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, por = w.objects.find(o => o.type === 'portal'), out = {};
    p.inv.slots.fill(null); p.inv.add('torch', 1); p.inv.add('collector_key', 1); p.sel = 0;
    p.x = por.x; p.y = por.y + 14; p.dir = 'up';
    T.ev.length = 0; T.step(1, { interact: true }); out.noKey = p.travelTo; // la torche en main : lobby
    for (let i = 0; i < 70; i++) T.step(1); out.lobby = p.dim;
    I.dimension.go(g.state, p, 'home', T.ev, { x: por.x, y: por.y + 28 }); for (let i = 0; i < 70; i++) T.step(1);
    p.sel = 1; T.ev.length = 0; T.step(1, { interact: true }); out.t1 = p.travelTo; out.say = T.ev.some(e => e.type === 'say' && /serrure/.test(e.text));
    for (let i = 0; i < 70; i++) T.step(1);
    const cw = g.state.world; out.dim = p.dim; out.world = !!cw.collector; out.swim = cw.swim; out.walk = cw.isWalkable(Math.floor(p.x / 16), Math.floor((p.y - 1) / 16));
    out.pos = [Math.round(p.x), Math.round(p.y)];
    return out;
  });
  check('sans la clé en main : le portail mène au lobby', D.noKey === 'lobby' && D.lobby === 'lobby', D);
  check('clé en main devant le portail : on arrive dans la Galerie, sur une case praticable', D.t1 === 'collector' && D.dim === 'collector' && D.world && D.say && D.walk && !D.swim, D);

  console.log('Le monde');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g, w = g.state.world, TS = 16, cat = I.collectorgen.catalog(), out = {};
    const pl = w.objects.filter(o => o.type === 'cplinth');
    out.plinths = pl.length; out.expected = cat.all.length; out.base = cat.base.length; out.cols = cat.col.map(a => a.length);
    out.uniq = new Set(pl.map(o => o.item)).size; out.pos = new Set(pl.map(o => o.x + ',' + o.y)).size;
    out.onFloor = pl.every(o => w.isWalkable(Math.floor(o.x / TS), Math.floor((o.y - 1) / TS)));
    out.man = w.objects.some(o => o.type === 'collector_man'); out.hole = w.objects.some(o => o.type === 'collector_exit');
    out.wings = w.wings.length; out.ironColor = w.wings.every((x, i) => x.n === cat.col[i].length);
    // toutes les cases praticables sont reliées à l'arrivée
    const seen = new Uint8Array(w.W * w.H), q = [[Math.floor(g.local.x / TS), Math.floor((g.local.y - 1) / TS)]]; seen[q[0][1] * w.W + q[0][0]] = 1; let reached = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w.W || b >= w.H || seen[b * w.W + a] || !w.isWalkable(a, b)) continue; seen[b * w.W + a] = 1; reached++; q.push([a, b]); } }
    let floor = 0; for (let i = 0; i < w.W * w.H; i++) if (w.ground[i] > 1) floor++;
    out.floor = floor; out.reached = reached;
    // un socle est solide, le tapis non
    const o = pl[0]; out.blocked = I.collision.isBlocked(w, { x: o.x, y: o.y - 1, hw: 3, hh: 2 });
    out.size = [w.W, w.H];
    return out;
  });
  check('un socle par objet du catalogue (tous différents, positions uniques, sur le sol)', F.plinths === F.expected && F.uniq === F.expected && F.pos === F.expected && F.onFloor, F);
  check('hall (objets sans couleur) + 16 ailes de la bonne taille', F.wings === 16 && F.ironColor && F.base + F.cols.reduce((a, b) => a + b, 0) === F.expected && F.cols.every(n => n === F.cols[0]), F);
  check('le Collectionneur et le Terrier sont là', F.man && F.hole, F);
  check('tout le sol est relié à l’arrivée (aucune aile inaccessible)', F.reached === F.floor, F);
  check('un socle est solide', F.blocked === true, F);

  console.log('Dialogues et socles');
  const G = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, out = {}, ev = [];
    p.stats.seen = { wood: 1 }; p.stats.collMet = 0;
    const wood = w.objects.find(o => o.type === 'cplinth' && o.item === 'wood'), other = w.objects.find(o => o.type === 'cplinth' && o.item === 'stone');
    I.collector.exhibit(g.state, p, wood, ev); out.seenTxt = ev.pop();
    I.collector.exhibit(g.state, p, other, ev); out.missTxt = ev.pop();
    I.collector.man(g.state, p, ev); out.first = ev.pop();
    I.collector.man(g.state, p, ev); out.second = ev.pop();
    out.pr = I.collector.progress(p);
    // tout est présenté
    I.collectorgen.catalog().all.forEach(id => { p.stats.seen[id] = 1; });
    I.collector.man(g.state, p, ev); out.full = ev.pop(); out.flag = p.stats.collFull;
    return out;
  });
  check('socle connu : nom et description ; socle manquant : message « pièce manquante »', G.seenTxt && /Bois/.test(G.seenTxt.title) && G.missTxt && /manquante/.test(G.missTxt.text), G);
  check('1re parole : présentation + progression ; ensuite : progression avec un indice', G.first && /Collectionneur/.test(G.first.text) && /sur \d+/.test(G.first.text) && G.second && /manque/.test(G.second.text) && G.pr.n === 1, G);
  check('tout présenté : le Collectionneur annonce que sa récompense viendra plus tard', G.full && /pas encore prête/.test(G.full.text) && G.flag === 1, G);

  console.log('Sortie par le Terrier');
  const H = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, h = w.objects.find(o => o.type === 'collector_exit'), out = {};
    p.x = h.x; p.y = h.y + 6; p.dir = 'up'; p.sel = 0; p.inv.slots.fill(null);
    T.ev.length = 0; T.step(1, { interact: true }); out.t = p.travelTo;
    for (let i = 0; i < 70; i++) T.step(1);
    out.dim = p.dim; out.home = !g.state.world.collector && !!g.state.world.portalObj || g.state.world === g.state.worlds.home;
    return out;
  });
  check('E sur le Terrier : retour sur l’île', H.t === 'home' && H.dim === 'home' && H.home, H);

  console.log('Sauvegarde : la Galerie n’est jamais écrite, un joueur qui y est reste en sécurité');
  const S = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, out = {};
    I.dimension.go(g.state, p, 'collector', []); for (let i = 0; i < 70; i++) T.step(1);
    const snap = JSON.parse(JSON.stringify(g.snapshot()));
    out.keys = Object.keys(snap.dims || {}); out.pdim = JSON.stringify(snap).indexOf('"collector"') >= 0;
    const g2 = new I.Game(); g2.newGame(); g2.loadSnapshot(snap);
    out.back = g2.state.dim; out.ok = g2.state.world && (g2.state.world.collector || g2.state.dim === 'home');
    return out;
  });
  check('la Galerie n’est pas dans les mondes sauvegardés', S.keys.indexOf('collector') < 0, S);
  check('recharger une sauvegarde faite dans la Galerie ne casse rien (on revient sur l’île, ou dans la Galerie)', !!S.ok, S);

  console.log('Rendu');
  const R = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, out = {};
    I.dimension.go(g.state, p, 'collector', []); for (let i = 0; i < 70; i++) T.step(1);
    out.in = !!g.state.world.collector;
    const man = g.state.world.objects.find(o => o.type === 'collector_man'); p.x = man.x; p.y = man.y + 60; p.dir = 'up';
    const cat = I.collectorgen.catalog(); p.stats.seen = {}; cat.all.forEach((id, i) => { if (i % 3 === 0 || i < 40) p.stats.seen[id] = 1; });
    for (let i = 0; i < 90; i++) T.step(1);
    return out;
  });
  check('on est dans la Galerie', R.in, R);
  await wait(500); await shot('collector-hall.png');
  await E(() => { const T = window.T, g = T.g, p = g.local, w = g.state.world, f = w.objects.filter(o => o.type === 'cplinth' && o.wing === 4)[10]; p.x = f.x + 16; p.y = f.y + 30; for (let i = 0; i < 90; i++) T.step(1); });
  await wait(500); await shot('collector-wing.png');
  await E(() => { const T = window.T, g = T.g, p = g.local, w = g.state.world, h = w.objects.find(o => o.type === 'collector_exit'); p.x = h.x; p.y = h.y + 30; for (let i = 0; i < 60; i++) T.step(1); });
  await wait(400); await shot('collector-exit.png');
  const perf = await E(() => { const r = Iles.debug.renderer, t0 = performance.now(); return new Promise(res => { let n = 0; const f = () => { n++; if (n < 40) requestAnimationFrame(f); else res((performance.now() - t0) / 40); }; requestAnimationFrame(f); }); });
  check('le rendu tient (moins de 40 ms par image)', perf < 40, perf);

  check('aucune erreur de console', errors.length === 0, errors.slice(0, 5));
  console.log('\n' + pass + ' réussis, ' + fail + ' échoués');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
