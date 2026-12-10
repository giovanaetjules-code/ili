/*
 * Test de la vie de La Ville : habitants qui se promènent (emploi du temps), nuit, phrases variées, marchands et échanges, bulles, voix.
 *   node tools/test-village.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
      at(h, d) { g.state.time.minutes = ((d || 1) - 1) * I.config.DAY_MINUTES + Math.round(h * 60); },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      stand(id) { const v = I.town.BY[id], q = I.town.pos(v, g.state.time.minutes), p = g.local; p.x = q.x; p.y = q.y + 4; return q; },
      talk(id) { this.stand(id); this.ev.length = 0; this.step(1, { interact: true }); },
      hook() { const h = I.Net.hooks.events, me = this; I.Net.hooks.events = function (ev) { me.ev.push.apply(me.ev, ev); if (h) h(ev); }; },
      obj(id) { return g.state.world.objects.find(o => o.id === id); } };
  });

  await E(() => window.T.hook());
  console.log('Emplois du temps');
  const A = await E(() => {
    const T = window.T, I = T.I, w = I.debug.game.state.world, W = w.W, r = { bad: [], hiddenNight: 0, nV: I.town.V.length, moves: {}, sprites: 0 };
    for (const v of I.town.V) {
      let prev = null, dist = 0, vis = 0;
      for (let m = 0; m < 1440; m += 1) {
        const q = I.town.pos(v, m); if (q.hide) { prev = null; continue; } vis++;
        const t = w.ground[Math.floor((q.y - 1) / 16) * W + Math.floor(q.x / 16)];
        if (!I.WALKABLE[t]) r.bad.push(v.id + '@' + m);
        if (prev) dist += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q;
      }
      r.moves[v.id] = Math.round(dist);
    }
    r.odile6 = I.town.pos(I.town.BY.odile, 3 * 60).hide; r.odile9 = !I.town.pos(I.town.BY.odile, 9 * 60).hide; r.odile23 = I.town.pos(I.town.BY.odile, 23 * 60).hide;
    r.anselme10 = !I.town.pos(I.town.BY.anselme, 10 * 60).hide; r.anselme22 = I.town.pos(I.town.BY.anselme, 22 * 60).hide;
    r.rubensNight = !I.town.pos(I.town.BY.rubens, 2 * 60).hide;
    // le trajet est continu : jamais de téléportation (> 78 px en 1 minute : la marche fait 60 px/min, plus le glissement vers la place côte à côte)
    r.jumps = [];
    for (const v of I.town.V) { let prev = null; for (let m = 0; m < 1440; m += 1) { const q = I.town.pos(v, m); if (q.hide) { prev = null; continue; } if (prev && Math.hypot(q.x - prev.x, q.y - prev.y) > 78) r.jumps.push(v.id + '@' + m); prev = q; } }
    return r;
  });
  check('16 habitants', A.nV === 16, A.nV);
  check('tous les trajets restent sur la terre ferme', A.bad.length === 0, A.bad.slice(0, 8));
  check('chacun se déplace dans la journée (au moins 80 px parcourus)', Object.keys(A.moves).every(k => A.moves[k] > 80), A.moves);
  check('déplacements continus (aucune téléportation)', A.jumps.length === 0, A.jumps.slice(0, 8));
  check('la nuit on rentre chez soi, le jour on est dehors', A.odile6 && A.odile9 && A.odile23, A);
  check('les marchands sont à leur étal le jour et partent le soir', A.anselme10 && A.anselme22, A);
  check('le garde du pont veille la nuit', A.rubensNight, A);

  console.log('Parler : phrases variées');
  const B = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = { greets: {}, voice: null };
    T.at(9);
    for (let k = 0; k < 40; k++) {
      T.talk('odile'); const e = T.ev.find(e => e.type === 'say'); if (!e) continue;
      r.greets[e.text.split('\n')[0]] = 1; r.voice = e.voices;
    }
    r.label = null; T.stand('tobias'); T.step(1); r.label = p.target && p.target.label;
    r.ask = I.town.askOf(I.town.BY.odile, 1).t;
    return r;
  });
  check('plusieurs salutations différentes pour un même habitant', Object.keys(B.greets).length >= 4, Object.keys(B.greets).length);
  check('les répliques portent un identifiant de voix (ville_odile_…)', B.voice && B.voice.length === 2 && /^ville_odile_hi_0[1-5]$/.test(B.voice[0][0]) && /^ville_odile_ask_0[1-4]$/.test(B.voice[1][0]), B.voice);
  check('invite « Parler à … » près d’un habitant', /Parler à Tobias Quillet/.test(B.label || ''), B.label);
  const C = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    // jamais deux salutations identiques d'affilée
    let last = null, same = 0; for (let k = 0; k < 30; k++) { T.talk('gaspard'); const e = T.ev.find(e => e.type === 'say'); const g = e.text.split('\n')[0]; if (g === last) same++; last = g; }
    r.same = same;
    // demande remplie -> remerciement doublé
    const ask = I.town.askOf(I.town.BY.pipo, 1); p.inv.add(ask.item, ask.n); T.talk('pipo'); const e = T.ev.find(e => e.type === 'say'); r.thx = e && e.voices[0][0]; r.txt = e && e.text;
    T.talk('pipo'); const e2 = T.ev.find(e => e.type === 'say'); r.again = e2 && e2.voices[0][0];
    return r;
  });
  check('jamais deux fois la même salutation d’affilée', C.same === 0, C);
  check('remerciement et « déjà fait » ont leurs voix', /^ville_pipo_thx_0[1-3]$/.test(C.thx || '') && /^ville_pipo_again_0[1-2]$/.test(C.again || ''), C);

  console.log('Maisons la nuit');
  const D = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const o = T.obj('th0'); p.x = o.x; p.y = o.y + 14;
    T.at(9); T.ev.length = 0; T.step(1, { interact: true }); const e1 = T.ev.find(e => e.type === 'msg'); r.day = e1 && e1.text; T.step(70); r.dayDim = T.p().dim; I.dimension.go(T.g.state, T.p(), 'home', T.ev, { x: o.x, y: o.y + 14 }); T.step(70); p.x = o.x; p.y = o.y + 14;
    T.at(23); T.ev.length = 0; T.step(1, { interact: true }); const e2 = T.ev.find(e => e.type === 'say'); r.night = e2 && e2.text; r.nv = e2 && e2.voices && e2.voices[0][0];
    return r;
  });
  check('de jour : la porte s’ouvre sur l’intérieur de la maison', /Tu entres/.test(D.day || '') && D.dayDim === 't:0', D);
  check('de nuit : l’habitant répond derrière la porte (voix ville_odile_night)', /porte reste fermée/.test(D.night || '') && /^ville_odile_night_0[1-2]$/.test(D.nv || ''), D);

  console.log('Marchands');
  const F = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    T.at(10); p.stats.rep = 0;
    r.stock = ['anselme', 'bastienne', 'oswald', 'ysmene', 'mirabelle', 'hortense', 'brunhild'].map(id => I.town.stock(I.town.BY[id], 1).length);
    r.stock2 = I.town.stock(I.town.BY.anselme, 1).join() !== I.town.stock(I.town.BY.anselme, 2).join();
    T.talk('anselme'); r.shop = T.ev.find(e => e.type === 'shop');
    return r;
  });
  check('7 marchands, 6 offres en vitrine chacun, qui changent d’un jour à l’autre', F.stock.every(n => n === 6) && F.stock2, F);
  check('parler à un marchand ouvre la boutique', F.shop && F.shop.who === 'anselme' && /Marchand de graines/.test(F.shop.title), F.shop);
  await E(sh => Iles.Menu.openShop(sh), F.shop); // (dans le jeu, la boucle principale transmet l'événement)
  await wait(300);
  const G0 = await E(() => ({ screen: Iles.Menu.screen, rows: document.querySelectorAll('.shop-row').length, say: document.getElementById('shop-say').textContent.length }));
  check('écran de boutique affiché avec 6 offres et la phrase du marchand', G0.screen === 'shop' && G0.rows === 6 && G0.say > 10, G0);
  await shot('90-boutique.png');
  const G = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const v = I.town.BY.anselme, idx = I.town.stock(v, 1), free = idx.find(i => !v.pool[i][4] && v.pool[i][0] === 'copper_bar'), locked = idx.find(i => v.pool[i][4]);
    r.free = free !== undefined; const o = v.pool[free];
    r.noItem = I.Net.command({ t: 'shopBuy', v: 'anselme', i: free });
    p.inv.add('copper_bar', 3); const b0 = p.inv.count('copper_bar'), g0 = p.inv.count(o[2]);
    r.ok = I.Net.command({ t: 'shopBuy', v: 'anselme', i: free });
    T.step(1); r.paid = b0 - p.inv.count('copper_bar'); r.got = p.inv.count(o[2]) - g0; r.trades = p.stats.trades;
    r.done = T.ev.some(e => e.type === 'shopDone');
    r.notStock = I.Net.command({ t: 'shopBuy', v: 'anselme', i: 99 });
    if (locked !== undefined) { const o2 = v.pool[locked]; p.inv.add(o2[0], o2[1] * 2); r.lock = I.Net.command({ t: 'shopBuy', v: 'anselme', i: locked }); p.stats.rep = 99; r.unlock = I.Net.command({ t: 'shopBuy', v: 'anselme', i: locked }); }
    p.x += 400; r.far = I.Net.command({ t: 'shopBuy', v: 'anselme', i: free });
    r.o = o;
    return r;
  });
  check('échange : lingot payé, marchandise reçue, compteur d’échanges', G.paid === G.o[1] && G.got === G.o[3] && G.trades === 1 && G.done, G);
  check('refus sans les objets, hors vitrine, trop loin', G.noItem && G.noItem.ok === false && G.notStock.ok === false && G.far.ok === false, G);
  check('offres rares : verrouillées sans réputation, ouvertes ensuite', G.lock === undefined || (G.lock.ok === false && G.unlock.ok === true), G);
  await E(() => { Iles.Menu.show('playing'); });

  console.log('Bulles et rendu');
  const H = await E(() => { Iles.HUD.bub = null; Iles.HUD.barkCd = 0; Iles.HUD.barkSeen = {}; const T = window.T; T.at(10); const q = T.stand('oswald'); T.p().y = q.y + 20; T.g.state.time.minutes += 0; return q; });
  await wait(900);
  const bub = await E(() => { const b = document.getElementById('town-bubble'); return { shown: !b.classList.contains('hidden'), txt: b.textContent }; });
  check('une bulle apparaît quand on passe près d’un habitant', bub.shown && bub.txt.length > 5, bub);
  await E(() => { const T = window.T; T.tp = (x, y) => { T.p().x = x * 16 + 8; T.p().y = y * 16 + 8; }; T.at(10); T.tp(122, 40); });
  await wait(700); await shot('91-ville-vivante.png');
  await E(() => { const T = window.T; T.at(10); T.tp(136, 38); }); await wait(700); await shot('92-marche.png');
  await E(() => { const T = window.T; T.at(21.5); T.tp(122, 42); }); await wait(700); await shot('93-ville-soir.png');

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
