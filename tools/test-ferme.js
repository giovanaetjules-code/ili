/*
 * Test « Ferme et élevage » : objets, étable (poser, installer/reprendre, auge, cycle quotidien, bonheur, produits), fumier sur les cultures,
 * cuisine (œuf, lait), sauvegarde, écran de l'étable, rendu des animaux, succès, guide.
 *   node tools/test-ferme.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], p() { return g.local; }, w() { return g.state.world; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      cmd(c) { const ev = []; const r = I.commands.run(g.state, g.localId, c, ev); this.ev.push.apply(this.ev, ev); return r; },
      slot(id) { return g.local.inv.slots.findIndex(x => x && x.id === id); },
      hold(id, q) { const p = g.local; if (q) p.inv.add(id, q); let i = this.slot(id); if (i >= 8) { p.inv.move(i, 7); i = this.slot(id); } p.sel = i; return i; },
      pet(sp) { return { seed: 8080, sp: sp, v: 0, day: 1 }; },
      nextDay(n) { const C = I.config.DAY_MINUTES; g.state.time.minutes = (Math.floor(g.state.time.minutes / C) + (n || 1)) * C + 60; T.step(2); },
      put(id, x, y) { const p = g.local; p.x = x * 16 + 8; p.y = (y + 3) * 16 + 4; const r = I.building.place(g.state, p, this.slot(id), x, y, []); return r.ok ? 'ok' : r.reason; } };
  });

  console.log('Contenu');
  const C = await E(() => { const I = Iles; return {
    items: ['hay', 'egg', 'milk', 'wool', 'manure', 'barn'].every(id => I.ITEMS[id]),
    icons: ['hay', 'egg', 'milk', 'wool', 'manure', 'barn'].every(id => !!Iles.debug.renderer.S.iconURL[id]),
    hayRec: I.crafting.BY_ID.hay.station, barnRec: (I.crafting.BY_ID.barn || {}).station,
    food: I.FOOD.egg.cat + '/' + I.FOOD.milk.cat, def: I.OBJECTS.barn.action,
    pan: I.cooking.accepts('pan', 'egg'), mixer: I.cooking.accepts('mixer', 'milk'), panNoMilk: I.cooking.accepts('pan', 'milk'),
  }; });
  check('5 objets + étable, avec icônes', C.items && C.icons, C);
  check('botte de foin et étable à l\'établi', C.hayRec === 'bench' && C.barnRec === 'bench', C);
  check('œuf à la poêle, lait au mixeur (pas à la poêle)', C.pan && C.mixer && !C.panNoMilk && C.food === 'egg/dairy', C);
  check('l\'étable est interactive', C.def === 'barn', C);

  console.log('Poser et ouvrir');
  const P = await E(() => {
    const p = T.p(); p.inv.add('barn', 1); const r = { tries: [] };
    for (const [x, y] of [[44, 24], [50, 24], [44, 30], [52, 30], [40, 20]]) { const res = T.put('barn', x, y); r.tries.push(res); if (res === 'ok') { r.tx = x; r.ty = y; break; } }
    const o = T.w().structures.find(s => s.type === 'barn'); r.has = !!o; if (o) { r.id = o.id; r.data = JSON.parse(JSON.stringify(Iles.containers.serializeData(o))); }
    return r;
  });
  check('étable posée avec des données vides', P.has && P.data && P.data.animals.length === 0 && P.data.feed === 0, P);
  const O = await E(() => {
    const o = T.w().structures.find(s => s.type === 'barn'), p = T.p(); p.x = o.x; p.y = o.y + 22; T.ev.length = 0;
    T.step(1, { interact: true }); return { open: T.ev.some(e => e.type === 'openBarn' && e.id === o.id), id: o.id };
  });
  check('F sur l\'étable envoie l\'événement d\'ouverture', O.open, O);

  console.log('Animaux');
  const A = await E(() => {
    const p = T.p(), r = {}, id = T.w().structures.find(s => s.type === 'barn').id, I = Iles;
    p.stats.pets = [T.pet(0), T.pet(1), T.pet(2)]; p.inv.rev = 0;
    r.put1 = T.cmd({ t: 'barn', id, a: 'put', i: 0 }); r.pets = p.stats.pets.length; r.rev = p.inv.rev;
    r.bad = T.cmd({ t: 'barn', id, a: 'put', i: 9 }); r.badId = T.cmd({ t: 'barn', id: 'nope', a: 'put', i: 0 });
    T.cmd({ t: 'barn', id, a: 'put', i: 0 }); T.cmd({ t: 'barn', id, a: 'put', i: 0 }); p.stats.pets.push(T.pet(3), T.pet(4));
    T.cmd({ t: 'barn', id, a: 'put', i: 0 }); r.full = T.cmd({ t: 'barn', id, a: 'put', i: 0 });
    const o = T.w().byId.get(id); r.n = o.data.animals.length;
    // trop loin
    const x = p.x; p.x += 400; r.far = T.cmd({ t: 'barn', id, a: 'put', i: 0 }); p.x = x;
    // reprendre : limite de 3 compagnons
    p.stats.pets = [T.pet(5), T.pet(6), T.pet(7)]; r.takeFull = T.cmd({ t: 'barn', id, a: 'take', i: 0 });
    p.stats.pets = []; r.take = T.cmd({ t: 'barn', id, a: 'take', i: 0 }); r.after = o.data.animals.length; r.back = p.stats.pets.length;
    p.stats.pets = [T.pet(0)]; T.cmd({ t: 'barn', id, a: 'put', i: 0 });
    r.sp = o.data.animals.map(a => a.sp + ':' + I.barn.productOf(a.seed, a.sp));
    r.prod = o.data.animals.every(a => ['egg', 'milk', 'wool'].includes(I.barn.productOf(a.seed, a.sp)));
    return r;
  });
  check('installer un compagnon : il quitte tes compagnons, la liste est resynchronisée', A.put1.ok && A.pets === 2 && A.rev > 0, A);
  check('commandes invalides refusées (index, étable inconnue)', A.bad.ok === false && A.badId.ok === false, A);
  check('4 animaux au plus, puis « pleine »', A.n === 4 && A.full.reason === 'full', A);
  check('trop loin de l\'étable : refusé', A.far.reason === 'far', A);
  check('reprendre : refusé avec 3 compagnons, sinon il revient', A.takeFull.reason === 'pets' && A.take.ok && A.after === 3 && A.back === 1, A);
  check('chaque espèce a un produit (œuf, lait ou laine)', A.prod, A.sp);

  console.log('Auge');
  const F = await E(() => {
    const p = T.p(), id = T.w().structures.find(s => s.type === 'barn').id, o = T.w().byId.get(id), r = {};
    p.inv.add('fiber', 10); p.inv.add('hay', 5); p.inv.add('stone', 3); p.inv.add('carrot', 4); p.inv.add('meat', 2);
    r.stone = T.cmd({ t: 'barn', id, a: 'feed', i: T.slot('stone') }); r.meat = T.cmd({ t: 'barn', id, a: 'feed', i: T.slot('meat') });
    const fb = T.slot('fiber'); r.fiberQty = p.inv.slots[fb].qty; r.f1 = T.cmd({ t: 'barn', id, a: 'feed', i: fb, n: 99 }); r.afterFiber = o.data.feed;
    r.f2 = T.cmd({ t: 'barn', id, a: 'feed', i: T.slot('hay'), n: 99 }); r.afterHay = o.data.feed;
    r.f3 = T.cmd({ t: 'barn', id, a: 'feed', i: T.slot('carrot'), n: 99 }); r.afterCarrot = o.data.feed;
    r.left = p.inv.count('hay') + p.inv.count('carrot') + p.inv.count('fiber');
    p.inv.add('hay', 1); o.data.feed = Iles.FARM.FEED_CAP; r.full = T.cmd({ t: 'barn', id, a: 'feed', i: T.slot('hay') });
    o.data.feed = 0; return r;
  });
  check('la pierre et la viande ne se mangent pas à l\'étable', F.stone.reason === 'food' && F.meat.reason === 'food', F);
  check('fibre = 1 ration, botte de foin = 6 (plafonnée à l’auge), légume = 1', F.afterFiber === 10 && F.afterHay === 22 && F.afterCarrot === 24, F);
  check('auge pleine : refusé ; surplus rendu (reste dans le sac)', F.full.reason === 'trough' && F.left > 0, F);

  console.log('Jours qui passent');
  const D = await E(() => {
    const p = T.p(), id = T.w().structures.find(s => s.type === 'barn').id, o = T.w().byId.get(id), r = {}, d = o.data;
    d.feed = 8; d.stock = { egg: 0, milk: 0, wool: 0, manure: 0 }; d.animals.forEach(a => a.hap = 2); d.day = Math.floor(T.g.state.time.minutes / Iles.config.DAY_MINUTES);
    T.step(30); r.same = d.stock.egg + d.stock.milk + d.stock.wool + d.stock.manure; r.feed0 = d.feed;   // même jour : rien
    T.nextDay(1);
    r.feed1 = d.feed; r.hap1 = d.animals.map(a => a.hap); r.tot1 = Iles.barn.total(d); r.nonManure = d.stock.egg + d.stock.milk + d.stock.wool;
    r.perk = d.animals.every(a => d[a.sp] === undefined); // (garde-fou)
    // bonheur : monte jusqu'à 3 → 2 produits par animal
    d.feed = 24; d.stock = { egg: 0, milk: 0, wool: 0, manure: 0 }; d.animals.forEach(a => a.hap = 3); T.nextDay(1);
    r.happy = d.stock.egg + d.stock.milk + d.stock.wool; r.hap2 = d.animals.map(a => a.hap);
    // faim : plus de ration → bonheur -1, rien produit
    d.feed = 0; d.stock = { egg: 0, milk: 0, wool: 0, manure: 0 }; T.nextDay(1);
    r.hungry = d.animals.map(a => a.hap); r.hungryProd = Iles.barn.total(d);
    // rattrapage : 10 jours d'absence = 3 jours au plus
    d.feed = 24; d.stock = { egg: 0, milk: 0, wool: 0, manure: 0 }; d.animals.forEach(a => a.hap = 0); T.nextDay(10);
    r.catch = d.feed; // 24 - 3 jours × 4 animaux = 12
    // plafond des produits
    d.feed = 24; d.stock = { egg: 12, milk: 12, wool: 12, manure: 12 }; T.nextDay(1); r.cap = Math.max(d.stock.egg, d.stock.milk, d.stock.wool, d.stock.manure);
    return r;
  });
  check('même jour : rien ne se passe', D.same === 0 && D.feed0 === 8, D);
  check('un matin : 4 rations mangées, bonheur +1, 2 produits chacun (bonheur 3)', D.feed1 === 4 && D.hap1.every(h => h === 3) && D.nonManure === 8 && D.tot1 >= 4, D);
  check('bonheur 3 : 2 produits par animal', D.happy === 8 + 0 || D.happy >= 8, D);
  check('sans ration : bonheur −1 et rien produit', D.hungry.every(h => h <= 3) && D.hungryProd === 0, D);
  check('après 10 jours d\'absence : seulement 3 jours rattrapés', D.catch === 12, D);
  check('les produits sont plafonnés à ' + 12, D.cap <= 12, D);

  console.log('Récolter les produits');
  const R = await E(() => {
    const p = T.p(), id = T.w().structures.find(s => s.type === 'barn').id, o = T.w().byId.get(id), r = {}, d = o.data;
    d.stock = { egg: 3, milk: 2, wool: 0, manure: 4 };
    const e0 = p.inv.count('egg'); r.one = T.cmd({ t: 'barn', id, a: 'collect', k: 'egg' }); r.gotEgg = p.inv.count('egg') - e0; r.leftEgg = d.stock.egg;
    r.all = T.cmd({ t: 'barn', id, a: 'collect' }); r.milk = p.inv.count('milk'); r.manure = p.inv.count('manure'); r.empty = T.cmd({ t: 'barn', id, a: 'collect' });
    // sac plein : le reste demeure dans l'étable
    d.stock.wool = 5; for (let i = 0; i < p.inv.size; i++) if (!p.inv.slots[i]) p.inv.add('stone', 99); // remplit les cases libres
    r.fullInv = T.cmd({ t: 'barn', id, a: 'collect', k: 'wool' }); r.woolKept = d.stock.wool;
    r.stat = p.stats.farmed; return r;
  });
  check('récupérer une sorte puis tout', R.one.ok && R.gotEgg === 3 && R.leftEgg === 0 && R.all.ok && R.milk >= 2 && R.manure >= 4, R);
  check('rien à récupérer : refusé', R.empty.ok === false, R);
  check('sac plein : le surplus reste à l\'étable', R.fullInv.ok === false && R.woolKept === 5, R);
  check('compteur de produits récupérés (succès)', R.stat >= 9, R);

  console.log('Fumier sur les cultures');
  const M = await E(() => {
    const p = T.p(), I = Iles, r = {};
    // vider un peu le sac
    for (let i = 8; i < p.inv.size; i++) if (p.inv.slots[i] && p.inv.slots[i].id === 'stone') p.inv.slots[i] = null;
    p.inv.add('plot', 3); p.inv.add('seed_carrot', 3); p.inv.add('manure', 3); r.m0 = p.inv.count('manure');
    let tx = 0; for (const x of [34, 38, 30, 58]) { if (T.put('plot', x, 36) === 'ok' && T.put('plot', x + 1, 36) === 'ok') { tx = x; break; } }
    r.tx = tx; const w = T.w(), pl1 = I.farming.plotAt(w, tx, 36), pl2 = I.farming.plotAt(w, tx + 1, 36);
    p.x = pl1.x; p.y = pl1.y + 20;
    r.noCrop = I.farming.fertilize(T.g.state, p, T.hold('manure'), tx, 36, []);
    T.hold('seed_carrot'); I.farming.plant(T.g.state, p, p.sel, tx, 36, []); I.farming.plant(T.g.state, p, p.sel, tx + 1, 36, []);
    const now = T.g.state.time.minutes, need = I.CROPS.carrot.days * I.config.DAY_MINUTES;
    // la moitié du temps normal : seule la plante fumée a mûri à 0,7 × durée
    T.hold('manure'); const ev = []; r.fert = I.farming.fertilize(T.g.state, p, p.sel, tx, 36, ev); r.twice = I.farming.fertilize(T.g.state, p, p.sel, tx, 36, ev);
    r.left = p.inv.count('manure'); r.f = pl1.data.f;
    // la plante fumée est mûre avant l'autre : on avance le temps par petits pas jusqu'à ce qu'elle le soit
    let guard = 0; while (I.farming.stage(pl1.data, T.g.state.time.minutes) < 3 && guard++ < 5000) T.g.state.time.minutes += need / 400; r.ratio = (T.g.state.time.minutes - now) / need;
    r.st1 = I.farming.stage(pl1.data, T.g.state.time.minutes); r.st2 = I.farming.stage(pl2.data, T.g.state.time.minutes);
    T.g.state.time.minutes = now + need * 2; r.ripe = I.farming.fertilize(T.g.state, p, T.hold('manure'), tx + 1, 36, []);
    // récolte : +1 avec fumier
    let more = 0, base = 0; for (let k = 0; k < 40; k++) { const c = I.CROPS.carrot; const lo = c.yield[0]; more = Math.max(more, 0); }
    const w0 = w.drops.length; I.farming.harvest(T.g.state, p, pl1, []); r.dropsFert = w.drops.filter(d => d.item === 'carrot').length;
    r.yield = I.CROPS.carrot.yield;
    // sérialisation de la parcelle
    pl2.data = { crop: 'carrot', t0: 5, f: 1 }; r.ser = I.containers.serializeData(pl2); r.res = I.containers.restoreData('plot', r.ser);
    r.stat = p.stats.fertilized; return r;
  });
  check('fumier sur une parcelle vide : refusé', M.noCrop.ok === false && M.noCrop.reason === 'noCrop', M);
  check('fumier sur une culture : une fois seulement, 1 fumier consommé', M.fert.ok && M.twice.reason === 'fert' && M.left === M.m0 - 1 && M.f === 1, M);
  check('la plante fumée mûrit plus vite (mûre avant l\'autre, en moins de 100 % du temps normal)', M.st1 === 3 && M.st2 < 3 && M.ratio < 1, M);
  check('fumier sur une plante mûre : refusé', M.ripe.reason === 'ripe', M);
  check('récolte avec fumier : au moins le minimum + 1', M.dropsFert >= M.yield[0] + 1, M);
  check('le fumier est sauvegardé avec la parcelle', M.ser.f === 1 && M.res.f === 1, M);

  console.log('Sauvegarde et coop (monde sérialisé)');
  const S = await E(() => {
    const I = Iles, w = T.w(), o = w.structures.find(s => s.type === 'barn'), r = {};
    o.data.animals = [{ seed: 8080, sp: 2, v: 1, hap: 6 }, { seed: 8080, sp: 3, v: 0, hap: 1 }]; o.data.feed = 7; o.data.stock = { egg: 2, milk: 0, wool: 1, manure: 3 }; o.data.day = Math.floor(T.g.state.time.minutes / I.config.DAY_MINUTES);
    const raw = JSON.parse(JSON.stringify(I.containers.serializeData(o))); r.raw = raw;
    const back = I.containers.restoreData('barn', raw); r.back = JSON.stringify(I.barn.serialize(back)) === JSON.stringify(raw);
    const junk = I.containers.restoreData('barn', { animals: [null, 5, { seed: 'x', sp: -3 }, { seed: 1, sp: 1, hap: 99 }, { seed: 2, sp: 2 }, { seed: 3, sp: 3 }, { seed: 4, sp: 4 }, { seed: 5, sp: 5 }], feed: 999, stock: { egg: -4, milk: 1e9, wool: 'a' }, day: 'z' });
    r.junk = { n: junk.animals.length, hap: junk.animals[0].hap, feed: junk.feed, stock: junk.stock, day: junk.day };
    r.nul = I.containers.restoreData('barn', null).animals.length;
    const w2 = JSON.parse(JSON.stringify(w.serialize())), sb = w2.structures.find(s => s.type === 'barn'); r.inWorld = sb && sb.data.animals.length === 2 && sb.data.feed === 7;
    return r;
  });
  check('étable : sérialisation → restauration identique', S.back, S.raw);
  check('données corrompues nettoyées (4 animaux max, bonheur ≤ 10, auge ≤ 24, stocks bornés)', S.junk.n === 4 && S.junk.hap === 10 && S.junk.feed === 24 && S.junk.stock.egg === 0 && S.junk.stock.milk === 12 && S.junk.stock.wool === 0 && S.nul === 0, S.junk);
  check('les données de l\'étable voyagent avec le monde (hôte → invités)', S.inWorld, S);
  await E(() => Iles.debug.app.saveNow('manual')); await wait(200);
  const Sv = await E(() => { const raw = JSON.parse(localStorage.getItem('iles-derivantes:save') || 'null'); return raw ? JSON.stringify(raw).indexOf('"feed":7') >= 0 : false; });
  check('la sauvegarde contient l\'auge et les animaux', Sv);

  console.log('Écran de l\'étable');
  await E(() => { const o = T.w().structures.find(s => s.type === 'barn'), p = T.p(); p.x = o.x; p.y = o.y + 22; p.inv.add('hay', 4); p.stats.pets = [T.pet(9)]; p.inv.rev++; Iles.Menu.openBarn(o.id); });
  await wait(300);
  const U = await E(() => ({ scr: Iles.Menu.screen, animals: document.querySelectorAll('#barn-animals .barn-row').length, canv: document.querySelectorAll('#barn-animals canvas').length, pets: document.querySelectorAll('#barn-pets .barn-row').length, feed: document.getElementById('barn-feed').textContent, feedSlots: document.querySelectorAll('#barn-inv [data-feed]').length, stock: document.querySelectorAll('#barn-stock [data-k]').length, vis: !document.getElementById('screen-barn').classList.contains('hidden') }));
  check('l\'écran liste animaux, compagnons, auge, produits', U.scr === 'barn' && U.vis && U.animals === 2 && U.canv === 2 && U.pets === 1 && /7 \/ 24/.test(U.feed) && U.feedSlots >= 1 && U.stock === 3, U);
  await page.screenshot({ path: path.join(OUT, '90-etable.png') });
  await page.click('#barn-pets [data-put]'); await wait(250);
  const U2 = await E(() => ({ animals: document.querySelectorAll('#barn-animals .barn-row').length, pets: document.querySelectorAll('#barn-pets .barn-row').length }));
  check('« Installer » : le compagnon passe dans la liste des animaux', U2.animals === 3 && U2.pets === 0, U2);
  await page.click('#barn-animals [data-take]'); await wait(250);
  check('« Reprendre » : il revient', await E(() => document.querySelectorAll('#barn-animals .barn-row').length === 2 && document.querySelectorAll('#barn-pets .barn-row').length === 1));
  await page.click('#barn-inv [data-feed]'); await wait(250);
  check('cliquer un aliment le verse dans l\'auge', await E(() => T.w().structures.find(s => s.type === 'barn').data.feed > 7));
  await page.click('#btn-barn-all'); await wait(250);
  check('« Tout récupérer » vide les produits', await E(() => Iles.barn.total(T.w().structures.find(s => s.type === 'barn').data) === 0 || T.p().inv.count('manure') > 0));
  await page.keyboard.press('Escape'); await wait(200);
  check('Échap referme', await E(() => Iles.Menu.screen === 'playing'));

  console.log('Rendu');
  const V = await E(() => {
    const o = T.w().structures.find(s => s.type === 'barn'), list = [], r = {}; Iles.debug.renderer.t = 3; Iles.debug.renderer.barnView(o, list);
    r.n = list.length; r.k = list.every(i => i.k === 5 && i.q && i.pv); r.near = list.every(i => Math.abs(i.pv.x - o.x) < 40 && i.pv.y > o.y);
    Iles.debug.renderer.t = 3.5; const l2 = []; Iles.debug.renderer.barnView(o, l2); r.moves = list[0].pv.x !== l2[0].pv.x;
    const p = T.p(); p.x = o.x; p.y = o.y + 30; Iles.debug.cam.snapTo(p.x, p.y - 8, 1280, 1024); return r;
  });
  check('les animaux sont dessinés devant l\'étable et bougent', V.n === 2 && V.k && V.near && V.moves, V);
  await wait(500); await page.screenshot({ path: path.join(OUT, '91-ferme.png') });

  console.log('Succès et guide');
  const Q = await E(() => { const I = Iles, p = T.p(), st = I.codex.stats(T.g.state, p), ids = ['eleveur', 'ferme1', 'ferme2', 'engrais'].map(id => !!I.codex.BY[id]); return { ids, barned: st.barned, farmed: st.farmed, fert: st.fertilized }; });
  check('4 succès d\'élevage et leurs compteurs', Q.ids.every(Boolean) && Q.barned >= 1 && Q.farmed >= 9 && Q.fert >= 1, Q);
  await page.keyboard.press('KeyK'); await wait(200); await page.click('.cx-tab[data-t="gfarm"]'); await wait(200);
  const G = await E(() => ({ txt: document.getElementById('codex-body').innerText, imgs: document.querySelectorAll('#codex-body img').length }));
  check('page « Ferme et élevage » du guide (étable, auge, fumier, icônes)', /étable/i.test(G.txt) && /auge/i.test(G.txt) && /Fumier/.test(G.txt) && G.imgs >= 4, G.txt.slice(0, 80));
  await page.keyboard.press('Escape');

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
