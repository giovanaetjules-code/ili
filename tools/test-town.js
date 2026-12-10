/*
 * Test de La Ville et de l'archipel : carte, pont, habitants, demandes du jour, réputation, captures.
 *   node tools/test-town.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
      p() { return g.local; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      use(o) { const p = g.local; p.x = o.x; p.y = o.y + 14; this.ev.length = 0; this.step(1, { interact: true }); },
      talk(id) { const v = I.town.BY[id], q = I.town.pos(v, g.state.time.minutes), p = g.local; p.x = q.x; p.y = q.y + 4; this.ev.length = 0; this.step(1, { interact: true }); },
      obj(id) { return g.state.world.objects.find(o => o.id === id); },
      tp(tx, ty) { const p = g.local; p.x = tx * 16 + 8; p.y = ty * 16 + 8; } };
  });

  await E(() => { Iles.debug.game.state.time.minutes = 9 * 60; });
  console.log('Carte et pont');
  const M = await E(() => {
    const w = Iles.debug.game.state.world, T = Iles.TILE, W = w.W, H = w.H, W_ = Iles.WALKABLE;
    const r = { W, H };
    // flood fill à pied depuis le point d'apparition : la ville est-elle atteignable sans nager ?
    const seen = new Uint8Array(W * H), sx = Math.floor(w.spawn.x / 16), sy = Math.floor(w.spawn.y / 16), q = [[sx, sy]]; seen[sy * W + sx] = 1;
    let reach = 0;
    while (q.length) { const [x, y] = q.pop(); reach++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx]) continue; if (!W_[w.ground[ny * W + nx]]) continue; seen[ny * W + nx] = 1; q.push([nx, ny]); } }
    r.reachTown = !!seen[Iles.town.CY * W + Iles.town.CX]; r.reach = reach;
    r.cobble = Array.from(w.ground).filter(t => t === T.COBBLE).length;
    r.planks = Array.from(w.ground).filter(t => t === T.PLANK).length;
    r.villagers = w.objects.filter(o => /^vil_/.test(o.type)).length; r.nV = Iles.town.V.length;
    r.houses = w.objects.filter(o => /^town_house_/.test(o.type)).length;
    r.tables = ['tw_forge', 'tw_cook', 'tw_house', 'tw_ench', 'tw_bench'].filter(id => w.objects.some(o => o.id === id)).length;
    // aucun objet bloquant sur l'eau dans la ville
    r.wet = w.objects.filter(o => /^(vil_|town_house_|tw_)/.test(o.type + o.id)).filter(o => { const t = w.ground[Math.floor((o.y - 1) / 16) * W + Math.floor(o.x / 16)]; return t <= 1; }).map(o => o.id);
    return r;
  });
  check('monde 160×112', M.W === 160 && M.H === 112, M);
  check('la ville est atteignable à pied depuis le point de départ (Grand Pont)', M.reachTown, M);
  check('pavés et planches du pont présents', M.cobble > 300 && M.planks > 20, M);
  check('16 habitants (mobiles, hors objets), 10 maisons, 5 tables de fabrication', M.villagers === 0 && M.nV === 16 && M.houses === 10 && M.tables === 5, M);
  check('aucun habitant, maison ni table sur l\'eau', M.wet.length === 0, M.wet);

  console.log('Demandes du jour');
  const Q = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    T.talk('odile');
    const e1 = T.ev.filter(e => e.type === 'say'); r.say1 = e1.length && e1[0].text; r.title = e1.length && e1[0].title;
    const ask = I.town.askOf(I.town.BY.odile, I.timeutil.day(I.debug.game.state.time.minutes));
    p.inv.add(ask.item, ask.n); const before = p.inv.count(ask.item);
    T.talk('odile');
    const e2 = T.ev.filter(e => e.type === 'say'); r.say2 = e2.length && e2[0].text;
    r.taken = before - p.inv.count(ask.item); r.rep = p.stats.rep; r.done = T.ev.some(e => e.type === 'townDone');
    r.gotReward = ask.r.every(x => p.inv.count(x[0]) >= x[1]);
    T.talk('odile'); const e3 = T.ev.filter(e => e.type === 'say'); r.say3 = e3.length && e3[0].text; r.rep3 = p.stats.rep;
    r.ask = ask;
    return r;
  });
  check('parler : demande du jour affichée', /Il te faut/.test(Q.say1 || '') && /Odile/.test(Q.title || ''), Q);
  check('livrer : objets pris, récompense reçue, réputation +1', Q.taken === Q.ask.n && Q.gotReward && Q.rep === 1 && Q.done && /Tu reçois/.test(Q.say2 || ''), Q);
  check('une seule demande par jour et par habitant', /Réputation/.test(Q.say3 || '') && !/Tu reçois/.test(Q.say3 || '') && Q.rep3 === 1, Q);
  const Z = await E(() => {
    const T = window.T, I = T.I, g = I.debug.game, p = T.p();
    g.state.time.minutes += I.config.DAY_MINUTES; // le lendemain
    T.talk('odile'); const e = T.ev.filter(e => e.type === 'say');
    return e.length && /Il te faut/.test(e[0].text);
  });
  check('le lendemain, une nouvelle demande', Z);
  const O = await E(() => { const T = window.T, I = T.I, g = T.g; const ids = ['sign_bridge', 'sign_town', 'th0']; const out = ids.map(id => { const o = T.obj(id); T.use(o); return T.ev.some(e => e.type === 'say' || (id === 'th0' && e.type === 'msg' && /Tu entres/.test(e.text))); }); const o = T.obj('th0'); T.step(70); out.push(g.local.dim === 't:0'); I.dimension.go(g.state, g.local, 'home', T.ev, { x: o.x, y: o.y + 14 }); T.step(70); return out; });
  check('maisons et panneaux : texte affiché', O.every(Boolean), O);
  const S = await E(() => { const g = Iles.debug.game; const j = JSON.stringify(g.local.stats); return j.indexOf('vq') >= 0; });
  check('progression dans les stats du joueur (sauvegardée)', S);

  console.log('Captures');
  const cam = async (tx, ty, name) => { await E(([x, y]) => { window.T.tp(x, y); }, [tx, ty]); await wait(500); await shot(name); };
  await E(() => Iles.Menu.hide && Iles.Menu.hide());
  await cam(122, 41, '80-ville-place.png'); await cam(112, 33, '81-ville-maisons.png'); await cam(80, 40, '82-pont.png'); await cam(58, 40, '83-depart-pont.png');
  await E(() => { const T = window.T; T.tp(122, 41); Iles.debug.game.state.time.minutes = 20 * 60; }); await wait(500); await shot('84-ville-nuit.png');

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
