/*
 * Test du Réel : Éclat du Réel (recette très chère, icône), entrée par le portail (objet en main), monde copie de l'île, rien ne se casse,
 * l’homme et son dialogue, retour, indice de Naïa, rendu photo (captures), pas d'erreur JS.
 *   node tools/test-reel.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [],
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      at(h, d) { g.state.time.minutes = ((d || 1) - 1) * I.config.DAY_MINUTES + Math.round(h * 60); } };
  });

  console.log('L’objet');
  const A = await E(() => {
    const I = Iles, r = I.REAL.RECIPE, item = I.ITEMS.real_shard, rec = I.crafting.BY_ID.real_shard;
    return { item: !!item && item.stack === 1, rec: !!rec, qty: r.ins.reduce((s, x) => s + x[1], 0), kinds: r.ins.length, icon: !!(I.debug.renderer ? I.debug.renderer.S.icons.real_shard : true), order: I.ITEM_ORDER.indexOf('real_shard') >= 0 };
  });
  check('l’Éclat du Réel existe, une seule pièce, recette à l’établi', A.item && A.rec && A.order, A);
  check('recette très chère (au moins 40 ingrédients, 5 sortes)', A.qty >= 40 && A.kinds === 5, A);

  console.log('Entrer par le portail');
  const B = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world, por = w.objects.find(o => o.type === 'portal');
    p.x = por.x; p.y = por.y + 14; p.dir = 'up';
    p.inv.slots.fill(null); p.inv.add('real_shard', 1); p.inv.add('torch', 1); p.sel = 1; // la torche en main : le portail mène au lobby
    T.ev.length = 0; T.step(1, { interact: true }); const noShard = p.travelTo;
    for (let i = 0; i < 70; i++) T.step(1);
    const lobby = p.dim; // revenir
    I.dimension.go(g.state, p, 'home', T.ev, { x: por.x, y: por.y + 28 }); for (let i = 0; i < 70; i++) T.step(1);
    p.sel = 0; T.ev.length = 0; T.step(1, { interact: true }); const t1 = p.travelTo;
    for (let i = 0; i < 70; i++) T.step(1);
    return { noShard, lobby, t1, dim: p.dim, real: !!g.state.world.real, say: T.ev.some(e => e.type === 'say' && /vrai/.test(e.text)) };
  });
  check('sans l’éclat en main : le portail mène toujours au lobby', B.noShard === 'lobby' && B.lobby === 'lobby', B);
  check('avec l’éclat en main : on arrive dans le Réel', B.t1 === 'real' && B.dim === 'real' && B.real && B.say, B);

  console.log('Le monde réel');
  const C = await E(() => {
    const T = window.T, I = T.I, g = T.g, w = g.state.world, home = g.state.worlds.home, TS = 16;
    const types = {}; for (const o of w.objects) types[o.type] = (types[o.type] || 0) + 1;
    const homeIsland = home.objects.filter(o => { const dx = (o.x / TS - 38) / 29.5, dy = (o.y / TS - 35) / 23.5; return dx * dx + dy * dy <= 1 && (I.OBJECTS[o.type].kind === 'resource' || I.OBJECTS[o.type].kind === 'harvest'); }).length;
    let land = 0, far = 0; for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) if (w.ground[y * w.W + x] > 1) { land++; if (x > 70) far++; }
    const same = (a, b) => a.every((v, i) => v === b[i]);
    return { types: Object.keys(types).length, man: types.real_man, portal: types.portal, kept: Object.entries(types).filter(([k]) => I.OBJECTS[k].kind === 'resource' || I.OBJECTS[k].kind === 'harvest').reduce((s, [, n]) => s + n, 0), homeIsland, land, far, town: Object.keys(types).filter(k => /^(tw_|th|town|vil)/.test(k)).length, bench: types.workbench || 0, swim: w.swim, spawn: w.spawn };
  });
  check('copie de l’île : le portail, l’homme, la nature de l’île', C.portal === 1 && C.man === 1 && Math.abs(C.kept - C.homeIsland) <= 4 && C.kept > 300, C);
  check('pas de La Ville ni du reste de l’archipel', C.far === 0 && C.town === 0 && C.bench === 0, C);

  console.log('Rien ne se casse, l’homme, le retour');
  const D = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, w = g.state.world;
    const tree = w.objects.find(o => o.type === 'tree_oak'), fl = w.objects.find(o => o.type.indexOf('flower') === 0), man = w.objects.find(o => o.type === 'real_man');
    // coups de hache
    p.inv.slots.fill(null); p.inv.add(Object.keys(I.ITEMS).find(k => I.ITEMS[k].tool === 'axe'), 1); const axe = p.inv.slots.findIndex(s => s && /^axe/.test(s.id)); p.sel = Math.max(0, axe);
    p.x = tree.x; p.y = tree.y + 10; p.dir = 'up'; T.ev.length = 0;
    for (let i = 0; i < 6; i++) { T.step(1, { use: true, aim: { x: tree.x, y: tree.y - 6 } }); for (let k = 0; k < 30; k++) T.step(1); }
    const hits = T.ev.filter(e => e.type === 'destroy').length, msg = T.ev.some(e => e.type === 'msg' && /trop vrai/.test(e.text));
    // cueillette
    p.x = fl.x; p.y = fl.y + 6; T.ev.length = 0; T.step(1, { interact: true }); const picked = T.ev.some(e => e.type === 'harvest');
    // l'homme
    p.x = man.x; p.y = man.y + 8; T.ev.length = 0; T.step(1, { interact: true }); const meow = T.ev.some(e => e.type === 'realTalk' && e.who === 'man' && e.seq === 'trap');
    // pose
    const chk = I.building.check(g.state, p, 'plank_floor', Math.floor(p.x / 16), Math.floor(p.y / 16), 0, 'plank');
    // retour par le portail
    const por = w.objects.find(o => o.type === 'portal'); p.x = por.x; p.y = por.y + 14; p.sel = 0; T.ev.length = 0; T.step(1, { interact: true });
    for (let i = 0; i < 70; i++) T.step(1);
    return { hits, msg, picked, meow, chk: chk && chk.reason, back: p.dim, home: g.state.world === g.state.worlds.home, near: Math.hypot(p.x - por.x, p.y - por.y - 28) < 40 };
  });
  check('à coups de hache, l’arbre ne tombe pas (message « trop vrai »)', D.hits === 0 && D.msg, D);
  check('on ne cueille rien dans le Réel', !D.picked, D);
  check('l’homme répond (première rencontre)', D.meow, D);
  check('on ne construit pas dans le Réel', D.chk === 'real', D);
  check('retour par le portail : on retrouve l’île, devant le portail', D.back === 'home' && D.home && D.near, D);

  console.log('Sauvegarde, indice de Naïa');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, por = g.state.world.objects.find(o => o.type === 'portal');
    p.inv.slots.fill(null); p.inv.add('real_shard', 1); p.sel = 0; p.x = por.x; p.y = por.y + 14; T.step(1, { interact: true }); for (let i = 0; i < 70; i++) T.step(1);
    const snap = JSON.parse(JSON.stringify(g.snapshot())); // on sauvegarde DANS le Réel
    g.loadSnapshot(snap); const q = g.local;
    const ok = q.dim === 'real' && g.state.world.real === true && Object.keys(snap.dims || {}).indexOf('real') < 0;
    // l'indice (Naïa)
    const ev = []; q.stats.realVisits = 0; q.stats.realHint = 0; const said = I.real.hint(g.state, q, ev, 'Naïa'), again = I.real.hint(g.state, q, ev, 'Naïa');
    return { ok, said, again, n: ev.length };
  });
  check('sauvegarde et chargement dans le Réel (monde jamais écrit dans la sauvegarde)', F.ok, F);
  check('l’indice de Naïa n’est donné qu’une fois', F.said === true && F.again === false && F.n === 1, F);

  console.log('Dialogue de l’homme');
  const Dl = await E(() => { const T = window.T, g = T.g, p = g.local, w = g.state.world, m = w.objects.find(o => o.type === 'real_man'); p.x = m.x; p.y = m.y + 8; p.stats.realMan = 0; p.stats.rbSeen = 0; T.ev.length = 0; T.step(1, { interact: true }); const evs = T.ev.slice(); Iles.Game; for (const e of evs) Iles.RealTalk.onEvent(e); return { open: Iles.RealTalk.open, n: Iles.RealTalk.seq && Iles.RealTalk.seq.length }; });
  check('le dialogue s’ouvre (9 répliques à la première rencontre)', Dl.open && Dl.n === 9, Dl);
  await wait(1500); await shot('real-5-dialogue.png');
  const Dl2 = await E(() => { const RT = Iles.RealTalk; let blips = 0; const sf = Iles.Sfx, ob = sf.blip; sf.blip = function () { blips++; return ob.apply(this, arguments); }; const first = RT.line.e; RT.next(); const done1 = RT.shown === RT.line.t.length; for (let k = 0; k < 40; k++) RT.update(0.1); RT.next(); const second = RT.line.e; for (let k = 0; k < 60; k++) { RT.next(); RT.update(0.2); if (RT.i >= RT.seq.length - 1) break; } const last = RT.i === RT.seq.length - 1; RT.reset(); sf.blip = ob; return { first, second, done1, closed: !RT.open && last, blips }; });
  check('les portraits changent avec l’émotion, E finit la phrase puis passe à la suivante, le dialogue se ferme', Dl2.first === 'choc' && (Dl2.second === 'salut' || Dl2.second === 'sourire') && Dl2.closed, Dl2);
  check('la voix « bip » joue pendant que le texte s’écrit', Dl2.blips > 5, Dl2);

  const Mu = await E(() => { const M = Iles.Music, w = Iles.RealArt && window.T.g.state.world, was = M.missing['Musique_bizzare.mp3']; M.menu.screen === 'playing'; const wanted = M.wanted(); M.missing['Musique_bizzare.mp3'] = false; ['musique_bizzare.mp3', 'musique bizzare.mp3', 'Musique_bizarre.mp3', 'musique bizarre.mp3'].forEach(function (f) { M.missing[f] = true; }); const res = M.resolve(wanted), list = M.list('reel'); return { wanted, res, list }; });
  check('dans le Réel la musique voulue est « reel » (le fichier Musique_bizzare.mp3 se joue en boucle)', Mu.wanted === 'reel' && Mu.res === 'reel' && Mu.list[0] === 'Musique_bizzare.mp3', Mu);

  console.log('Rendu photo (captures)');
  const Rn = await E(() => { const T = window.T, g = T.g, p = g.local; return { real: g.state.world.real === true, dim: p.dim }; });
  check('on est bien dans le Réel pour les captures', Rn.real && Rn.dim === 'real', Rn);
  const spots = [['spawn', w => ({ x: w.spawn.x, y: w.spawn.y })], ['portail', w => { const o = w.objects.find(o => o.type === 'portal'); return { x: o.x, y: o.y + 30 }; }], ['homme', w => { const o = w.objects.find(o => o.type === 'real_man'); return { x: o.x + 20, y: o.y + 14 }; }], ['rivage', w => { const o = w.objects.find(o => o.type === 'signpost'); return { x: o.x + 40, y: o.y + 120 }; }]];
  for (let i = 0; i < spots.length; i++) {
    await E(([i]) => { const T = window.T, g = T.g, p = g.local, w = g.state.world, f = [
      w => ({ x: w.spawn.x, y: w.spawn.y }),
      w => { const o = w.objects.find(o => o.type === 'portal'); return { x: o.x, y: o.y + 30 }; },
      w => { const o = w.objects.find(o => o.type === 'real_man'); return { x: o.x + 20, y: o.y + 14 }; },
      w => { const o = w.objects.find(o => o.type === 'signpost'); return { x: o.x + 40, y: o.y + 120 }; }][i](w); p.x = f.x; p.y = f.y; T.step(20); }, [i]);
    await wait(900); await shot('real-' + (i + 1) + '-' + spots[i][0] + '.png');
  }
  const Rd = await E(() => { const r = Iles.debug.renderer, cv = document.getElementById('real'); return { shown: !!cv && cv.style.display === 'block', w: cv && cv.width, h: cv && cv.height, ready: Iles.RealArt.ready(), sprites: Object.keys(Iles.RealArt.sp).length }; });
  check('le canvas photo est affiché, photos chargées, découpes faites', Rd.shown && Rd.ready && Rd.sprites > 3, Rd);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
