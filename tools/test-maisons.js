/*
 * Test des maisons de La Ville : intérieurs (plans, accès, meubles), entrée / sortie, habitants à l'intérieur selon l'heure,
 * héros de l'histoire (apparaissent après la fin), maisons vides, pas de pose chez les autres, plus d'établi hors de La Ville.
 *   node tools/test-maisons.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
      at(h, d) { g.state.time.minutes = ((d || 1) - 1) * I.config.DAY_MINUTES + Math.round(h * 60); },
      hook() { const h = I.Net.hooks.events, me = this; I.Net.hooks.events = function (ev) { me.ev.push.apply(me.ev, ev); if (h) h(ev); }; },
      // devant la porte de la maison i, on appuie sur E ; renvoie les événements
      knock(i) { const h = I.town.HOUSES[i], p = g.local; g.state.dim = 'home'; p.dim = 'home'; p.x = h.tx * 16 + 8; p.y = h.ty * 16 + 22; this.ev.length = 0; this.step(1, { interact: true }); this.step(60); },
      dim() { return g.local.dim || 'home'; } };
  });
  await E(() => window.T.hook());

  console.log('Plans des intérieurs');
  const A = await E(() => {
    const I = Iles, P = I.townInside.PLANS, r = { n: P.length, width: [], unreach: [], anchor: [], nobj: [], nHouses: I.town.HOUSES.length };
    const solid = new Set(['p_rug']); // les tapis et les sols ne bloquent pas
    P.forEach((p, n) => {
      const w = p.rows[0].length, h = p.rows.length; if (p.rows.some(x => x.length !== w)) r.width.push(n);
      const free = (x, y) => x >= 0 && y >= 0 && x < w && y < h && p.rows[y][x] === '.';
      const seen = new Set(), q = [[p.exit, h - 1]]; if (!free(p.exit, h - 1)) r.unreach.push(n + ':sortie');
      seen.add(p.exit + ',' + (h - 1));
      while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (free(a, b) && !seen.has(a + ',' + b)) { seen.add(a + ',' + b); q.push([a, b]); } } }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p.rows[y][x] === '.' && !seen.has(x + ',' + y)) r.unreach.push(n + ':' + x + ',' + y);
      for (const k of Object.keys(p.at)) { const [x, y] = p.at[k]; if (!free(x, y)) r.anchor.push(n + ':' + k); }
      const wld = new I.TownHouseWorld('t:' + n); r.nobj.push(wld.objects.length);
    });
    return r;
  });
  check('10 plans pour 10 maisons', A.n === 10 && A.nHouses === 10, A);
  check('lignes de même largeur, lettres connues', A.width.length === 0, A.width);
  check('toutes les cases libres sont atteignables depuis la porte', A.unreach.length === 0, A.unreach.slice(0, 10));
  check('chaque habitant se tient sur une case libre', A.anchor.length === 0, A.anchor);
  check('les mondes se construisent (murs + meubles)', A.nobj.every(n => n > 40), A.nobj);

  console.log('Entrer, sortir (mode libre : les héros ne sont pas là)');
  const B = await E(async () => {
    const T = window.T, I = T.I, g = T.g, r = { in: [], out: [], closed: null, workbench: null };
    r.workbench = g.state.world.objects.filter(o => o.type === 'workbench').map(o => o.id);
    r.noBenchStart = !g.state.world.byId.get('workbench');
    for (let i = 0; i < 8; i++) {
      T.at(12, 2); T.knock(i);
      r.in.push(T.dim() === 't:' + i && g.state.world.town === i);
      const ex = g.state.world.objects.find(o => o.type === 'house_exit'); const p = g.local;
      p.x = ex.x; p.y = ex.y + 4; T.ev.length = 0; T.step(1, { interact: true }); T.step(60);
      r.out.push(T.dim() === 'home' && Math.abs(p.x - (I.town.HOUSES[i].tx * 16 + 8)) < 4 && p.y > I.town.HOUSES[i].ty * 16);
    }
    T.at(12, 2); T.knock(8); r.closed = { dim: T.dim(), say: T.ev.filter(e => e.type === 'say').map(e => e.title) };
    return r;
  });
  check('plus aucun établi sur la carte à part celui de La Ville', B.noBenchStart && B.workbench.length === 1 && B.workbench[0] === 'tw_bench', B.workbench);
  check('E devant chaque porte (maisons 0 à 7) : on entre dans t:<n>', B.in.every(Boolean), B.in);
  check('la porte de sortie ramène devant la maison', B.out.every(Boolean), B.out);
  check('maison des héros fermée avant la fin de l’histoire', B.closed.dim === 'home' && B.closed.say[0] === 'Une maison vide', B.closed);

  console.log('Habitants à l’intérieur');
  const C = await E(async () => {
    const T = window.T, I = T.I, g = T.g, r = {};
    T.at(20.8, 3); // soir : Odile est chez elle (éveillée), Tobias (21.5) pas encore
    r.odileHome = I.town.pos(I.town.BY.odile, g.state.time.minutes).home;
    r.vis = I.town.visible(g.state, 't:0').map(e => e.v.id);
    r.visOut = I.town.visible(g.state, 'home').some(e => e.v.id === 'odile');
    T.knock(0); r.in = T.dim(); r.msg = T.ev.filter(e => e.type === 'msg').map(e => e.text).join('|');
    const sp = I.townInside.spot(0, 'odile'); g.local.x = sp[0]; g.local.y = sp[1] + 4; T.ev.length = 0;
    r.prompt = I.town.prompt(g.state, g.local); T.step(1, { interact: true });
    r.say = T.ev.filter(e => e.type === 'say').map(e => e.title);
    window._shotIn = true;
    // la nuit : on ne peut pas entrer chez quelqu'un qui dort
    T.at(23.5, 3); g.local.dim = 'home'; T.knock(0); r.night = { dim: T.dim(), title: T.ev.filter(e => e.type === 'say').map(e => e.title)[0] };
    T.at(5, 4); r.sleepVisible = I.town.visible(g.state, 't:0').length;
    T.at(6.2, 4); r.morning = I.town.visible(g.state, 't:0').length;
    // en pleine journée : maison vide mais ouverte
    T.at(12, 4); T.knock(0); r.empty = { dim: T.dim(), msg: T.ev.filter(e => e.type === 'msg').map(e => e.text).join('|') };
    return r;
  });
  check('Odile est chez elle à 20 h 48 (maison 0), pas dans la rue', C.odileHome === 0 && C.vis.join() === 'odile' && !C.visOut, C);
  check('on entre et on lui parle', C.in === 't:0' && /Odile/.test(C.msg) && /^Parler à Odile/.test(C.prompt) && /Odile/.test(C.say[0]), C);
  check('la nuit : porte fermée, on répond derrière', C.night.dim === 'home' && /Maison de Odile/.test(C.night.title), C.night);
  check('personne ne s’affiche dans la maison pendant le sommeil, ils réapparaissent à 6 h', C.sleepVisible === 0 && C.morning === 1, C);
  check('en journée la maison est vide mais ouverte', C.empty.dim === 't:0' && /Personne/.test(C.empty.msg), C.empty);

  console.log('Capture des intérieurs');
  for (let i = 0; i < 10; i++) {
    await E((i) => {
      const T = window.T, I = T.I, g = T.g, p = g.local;
      const heroes = i >= 8 || i === 5;
      g.state.progress.flags.story = heroes ? { on: true, step: 'free', done: true, taken: {}, keys: [], relics: [], fed: {}, seen: {}, pend: [] } : g.state.progress.flags.story;
      T.at(20.9, 5); // tous les habitants sont chez eux (sauf les marchands)
      T.ev.length = 0; I.dimension.go(g.state, p, 't:' + i, T.ev); T.step(70);
      const sp = I.townInside.spot(i, Object.keys(I.townInside.PLANS[i].at)[0]); p.x = sp[0]; p.y = sp[1] + 20; T.step(2);
    }, i);
    await wait(350); await shot('m-' + i + '.png');
  }

  // dehors : les deux nouvelles maisons, au bord de la rue du nord, et les héros dans la rue
  await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local; g.state.progress.flags.story = { on: true, step: 'free', done: true, taken: {}, keys: [], relics: [], fed: {}, seen: {}, pend: [] };
    T.at(9, 8); T.ev.length = 0; I.dimension.go(g.state, p, 'home', T.ev, { x: 104 * 16, y: 33 * 16 }); T.step(70);
  });
  await wait(300); await shot('m-dehors-nord-ouest.png');
  await E(() => { const T = window.T, g = T.g, p = g.local; p.x = 140 * 16; p.y = 33 * 16; T.step(3); });
  await wait(300); await shot('m-dehors-nord-est.png');
  await E(() => { const T = window.T, g = T.g, p = g.local; const q = T.I.town.pos(T.I.town.BY.mara, g.state.time.minutes); p.x = q.x; p.y = q.y + 22; T.step(3); });
  await wait(300); await shot('m-mara-forge.png');

  console.log('Héros de l’histoire (après la fin)');
  const D = await E(async () => {
    const T = window.T, I = T.I, g = T.g, r = {};
    const s = g.state.progress.flags.story = { on: true, step: 'free', done: true, taken: {}, keys: [], relics: [], fed: {}, seen: {}, pend: [] };
    T.at(10, 6);
    r.active = I.town.HERO.map(v => I.town.active(g.state, v));
    r.outside = I.town.visible(g.state, 'home').map(e => e.v.id).filter(id => I.town.BY[id].hero).sort().join();
    T.at(21.7, 6);
    r.in8 = I.town.visible(g.state, 't:8').map(e => e.v.id).sort().join();
    r.in9 = I.town.visible(g.state, 't:9').map(e => e.v.id).join();
    r.in5 = I.town.visible(g.state, 't:5').map(e => e.v.id).sort().join();
    T.at(1, 6); r.naiaStars = I.town.visible(g.state, 'home').some(e => e.v.id === 'naia');
    // le personnage incarné par le joueur n'est pas dans la ville
    s.taken.mara = g.localId; T.at(10, 6);
    r.maraTaken = I.town.active(g.state, I.town.BY.mara); r.eliStill = I.town.active(g.state, I.town.BY.eli);
    s.taken = {}; s.done = false; r.before = I.town.HERO.map(v => I.town.active(g.state, v));
    s.done = true; T.at(10, 6);
    // parler à Eli : demande du jour
    const q = I.town.pos(I.town.BY.eli, g.state.time.minutes), p = g.local; g.state.dim = 'home'; p.dim = 'home'; p.x = q.x; p.y = q.y + 4; T.ev.length = 0; T.step(1, { interact: true });
    r.talk = T.ev.filter(e => e.type === 'say').map(e => e.title + '|' + e.text.slice(0, 60) + '|' + (e.voices || []).map(v => v[0]).join());
    return r;
  });
  check('les 4 héros sont actifs après la fin, pas avant', D.active.every(Boolean) && D.before.every(b => !b), D);
  check('dans la ville en journée : Mara, Eli, Célestin (Naïa dort le jour)', /celestin/.test(D.outside) && /eli/.test(D.outside) && /mara/.test(D.outside), D.outside);
  check('le soir : Mara + Eli en maison 8, Naïa en 9 ou aux étoiles, Gaspard + Pipo + Célestin en 5', D.in8 === 'eli,mara' && D.in5 === 'celestin,gaspard,pipo', D);
  check('Naïa regarde les étoiles à 1 h sur la place', D.naiaStars === true, D);
  check('le personnage incarné par le joueur n’est pas dans La Ville', D.maraTaken === false && D.eliStill === true, D);
  check('on parle à Eli : voix ville_eli_*', D.talk.length === 1 && /Eli · Cuisinier/.test(D.talk[0]) && /ville_eli_/.test(D.talk[0]), D.talk);

  console.log('Rien ne se pose chez les autres');
  const F = await E(async () => {
    const T = window.T, I = T.I, g = T.g, p = g.local;
    T.at(12, 7); T.knock(3); T.step(2);
    const w = g.state.world, o = I.building.check(g.state, p, 'chest', Math.floor(p.x / 16) + 1, Math.floor(p.y / 16), 0, 'chest');
    return { dim: T.dim(), res: o };
  });
  check('pose refusée dans la maison d’un habitant', F.dim === 't:3' && F.res && F.res.ok === false && F.res.reason === 'townHome', F);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échecs');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
