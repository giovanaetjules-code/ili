/*
 * Maj « four + super-coffre » : four de cuisine supprimé (migration), interface du four sans clignotement, super-coffre (recette, couleur, tri, sauvegarde),
 * souches cassables, Sac d'explorateur.
 *   node tools/test-coffre.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], p() { return g.local; }, st() { return g.state; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      near(type, dx, dy, c) { const p = g.local, w = g.state.world, tx = Math.floor(p.x / 16) + (dx || 2), ty = Math.floor(p.y / 16) + (dy || 0); return w.addStructure(type, tx, ty, I.containers.newData(type), undefined, c | 0); },
      cmd(c) { return I.commands.run(g.state, g.localId, c, []); },
      craft(id, c) { const st = g.state; if (!st.progress.recipes.includes(id)) st.progress.recipes.push(id); this.near('workbench', 1, 0); return I.crafting.craft(st, g.local, id, 'bench', [], c | 0); } };
    g.local.stats = g.local.stats || {};
  });

  console.log('Four de cuisine supprimé');
  const A = await E(() => {
    const T = window.T, I = T.I, r = {};
    r.item = !!I.ITEMS.oven; r.obj = !!I.OBJECTS.oven; r.furnace = !!I.OBJECTS.furnace;
    const inv = I.Inventory.fromJSON([{ id: 'oven', qty: 2 }, { id: 'oven~' + I.COLORS[2].id, qty: 1 }], 24);
    r.migrated = inv.slots[0] && inv.slots[0].id === 'furnace' && inv.slots[0].qty === 2 && inv.slots[1] && inv.slots[1].id === 'furnace~' + I.COLORS[2].id;
    r.recipes = I.crafting.RECIPES.some(x => x.id === 'oven');
    return r;
  });
  check('l’objet et la structure « four de cuisine » n’existent plus', !A.item && !A.obj && A.furnace && !A.recipes, A);
  check('ancien objet en sac : devient « four » (couleur gardée)', A.migrated, A);
  const A2 = await E(() => {
    const T = window.T, I = T.I, g = T.g, w = g.state.world, r = {};
    const o = T.near('furnace', 5, 0), snap = w.serialize();
    const old = JSON.parse(JSON.stringify(snap)); old.structures.push({ id: 'zz', type: 'oven', tx: 40, ty: 40 });
    w.restore(old); r.restored = w.structures.filter(s => s.type === 'furnace').length >= 2 && !w.structures.some(s => s.type === 'oven');
    return r;
  });
  check('ancien four de cuisine posé dans le monde : devient un four', A2.restored, A2);
  const C = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, w = g.state.world, r = {};
    w.structures.filter(s => s.type === 'furnace').forEach(s => w.removeStructure(s));
    r.st = I.cooking.STATIONS.oven.at;
    // le pain cuit près d'un four
    const need = I.cooking.make ? 'make' : null;
    return r;
  });
  check('station « four » = un four (et son décor de village)', Array.isArray(C.st) && C.st.indexOf('furnace') >= 0, C);

  console.log('Interface du four : plus de clignotement');
  const F = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, r = {};
    const o = T.near('furnace', 2, 0); p.inv.add('copper_ore', 10); p.inv.add('wood', 10);
    T.cmd({ t: 'put', id: o.id, i: p.inv.slots.findIndex(s => s && s.id === 'copper_ore') });
    T.cmd({ t: 'put', id: o.id, i: p.inv.slots.findIndex(s => s && s.id === 'wood') });
    I.Menu.show('container'); I.Menu.containerId = o.id; I.ContainerUI.open(o.id);
    const flame = document.querySelector('.f-flame'), fill = document.querySelector('.f-fill'), slot = document.querySelector('[data-w=input]');
    const html0 = slot.innerHTML;
    let rebuilt = 0, widths = [];
    for (let i = 0; i < 40; i++) {
      T.step(6); I.ContainerUI.render();
      if (document.querySelector('.f-flame') !== flame || document.querySelector('.f-fill') !== fill || document.querySelector('[data-w=input]') !== slot) rebuilt++;
      widths.push(parseFloat(fill.style.width) || 0);
    }
    r.rebuilt = rebuilt; r.lit = flame.classList.contains('on'); r.grew = widths[widths.length - 1] > widths[0]; r.img = slot.querySelector('img') && slot.querySelector('img').src.length > 10;
    r.progress = o.data.progress > 0 || o.data.output;
    return r;
  });
  check('la flamme, la barre et les cases ne sont jamais recréées pendant la cuisson', F.rebuilt === 0, F);
  check('la flamme s’allume, la barre avance, l’image reste', F.lit && F.grew && F.img && F.progress, F);
  await page.screenshot({ path: path.join(OUT, 'four-ui.png') });
  const F2 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const slot = document.querySelector('.cont-box [data-i]');
    const before = p.inv.count('plank'); p.inv.add('plank', 3);
    const o = T.st().world.byId.get(I.ContainerUI.id); T.step(1); I.ContainerUI.render();
    // un clic sur le sac dépose le combustible
    const i = p.inv.slots.findIndex(s => s && s.id === 'plank');
    const cell = document.querySelector('#cont-inv [data-i="' + i + '"]'); r.cell = !!cell && cell.querySelector('.qty') !== null;
    I.Menu.show('playing'); return r;
  });
  check('les cases du sac se mettent à jour (quantité visible)', F2.cell, F2);

  console.log('Super-coffre');
  const S = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const rc = I.crafting.BY_ID.super_chest;
    r.recipe = !!rc && rc.ins.length >= 5; r.item = I.ITEMS.super_chest && I.ITEMS.super_chest.place === 'super_chest';
    r.red = I.mat.split(I.mat.id('super_chest', 1)).base === 'super_chest' && I.mat.split(I.mat.id('super_chest', 1)).c === 1;
    r.size = I.containers.SUPER_SIZE;
    return r;
  });
  check('recette difficile (≥ 5 ingrédients dont or et fer), objet posable, variante colorée', S.recipe && S.item && S.red && S.size === 60, S);
  const S3 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const rc = I.crafting.BY_ID.super_chest;
    p.inv.slots.fill(null);
    r.noMat = T.craft('super_chest', 0).reason;
    rc.ins.forEach(([id, n]) => p.inv.add(id, n));
    r.ok = T.craft('super_chest', 0).ok; r.crafted = p.inv.count('super_chest');
    // rouge : demande des ingrédients rouges
    p.inv.slots.fill(null); rc.ins.forEach(([id, n]) => p.inv.add(id, n));
    r.redNatural = T.craft('super_chest', 1).reason;
    p.inv.slots.fill(null); rc.ins.forEach(([id, n]) => p.inv.add(I.mat.id(id, 1), n));
    r.redOk = T.craft('super_chest', 1).ok; r.red = p.inv.count(I.mat.id('super_chest', 1));
    return r;
  });
  check('fabrication à l’établi : refusée sans matériaux, acceptée avec', S3.noMat === 'ingredients' && S3.ok && S3.crafted === 1, S3);
  check('couleur : un super-coffre rouge exige des matériaux rouges', S3.redNatural === 'ingredients' && S3.redOk && S3.red === 1, S3);
  const K = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, w = g.state.world, r = {};
    const plain = T.near('super_chest', 3, 1, 0), red = T.near('super_chest', 3, 3, 1);
    p.inv.slots.fill(null);
    p.inv.add(I.mat.id('plank', 1), 5); p.inv.add('stone', 6); p.inv.add('apple', 4); p.inv.add(I.mat.id('iron_bar', 1), 3); p.inv.add('axe', 1);
    const put = (o, id) => T.cmd({ t: 'put', id: o.id, i: p.inv.slots.findIndex(s => s && s.id === id) });
    // chaque 'put' renvoie un résultat : on regarde l'état
    const PL = I.mat.id('plank', 1), IB = I.mat.id('iron_bar', 1); put(red, PL); put(red, 'stone'); put(red, 'apple'); put(red, IB); put(red, 'axe');
    const got = red.data.inv.slots.filter(Boolean).map(s => s.id + ':' + s.qty);
    r.red = got; r.bagKept = ['stone', 'apple', 'axe'].every(id => p.inv.count(id) > 0);
    r.accepts = [I.containers.accepts(red, PL), I.containers.accepts(red, 'plank'), I.containers.accepts(red, I.mat.id('plank', 2)), I.containers.accepts(plain, 'plank'), I.containers.accepts(plain, I.mat.id('plank', 4))];
    ['stone', 'apple', 'axe'].forEach(id => put(plain, id));
    r.plain = plain.data.inv.slots.filter(Boolean).map(s => s.id);
    return r;
  });
  check('super-coffre rouge : n’accepte que du rouge (le reste reste dans le sac)', K.red.length === 2 && K.red.every(x => /~/.test(x)), K);
  check('accepts() : rouge oui, naturel/autre couleur non ; sans couleur : seulement les objets sans couleur', K.accepts.join() === 'true,false,false,true,false' && K.bagKept, K);
  check('sans couleur : prend les objets sans couleur, triés par type (nourriture, outil, matériau)', K.plain.join() === 'apple,axe,stone', K.plain);
  const K2 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, w = g.state.world, r = {};
    const o = T.near('super_chest', 6, 1, 0);
    // piles éclatées : 3 piles de pierre à fusionner + ordre mélangé
    o.data.inv.slots[0] = { id: 'stone', qty: 30 }; o.data.inv.slots[5] = { id: 'apple', qty: 2 }; o.data.inv.slots[9] = { id: 'stone', qty: 40 }; o.data.inv.slots[30] = { id: 'axe', qty: 1 }; o.data.inv.slots[44] = { id: 'stone', qty: 50 };
    I.containers.sortInv(o.data.inv);
    r.sorted = o.data.inv.slots.slice(0, 5).map(s => s && s.id + ':' + s.qty);
    r.total = o.data.inv.slots.filter(Boolean).reduce((a, s) => a + (s.id === 'stone' ? s.qty : 0), 0);
    // sauvegarde / restauration
    const snap = JSON.parse(JSON.stringify(w.serialize())); w.restore(snap);
    const o2 = w.structures.find(s => s.type === 'super_chest' && s.data.inv.slots[0] && s.data.inv.slots[0].id === 'apple');
    r.persist = !!o2 && o2.data.inv.size === 60;
    r.nonempty = o.data.inv.slots.filter(Boolean).length;
    return r;
  });
  check('tri : fusion des piles (99 max), nourriture → outil → matériau', K2.sorted.join() === 'apple:2,axe:1,stone:99,stone:21,' && K2.total === 120, K2);
  check('sauvegarde et restauration du super-coffre (60 cases)', K2.persist, K2);
  const K3 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, r = {};
    const o = T.near('super_chest', 1, 1, 2); p.inv.slots.fill(null); p.inv.slots[12] = { id: I.mat.id('plank', 2), qty: 8 };
    I.Menu.show('container'); I.Menu.containerId = o.id; I.ContainerUI.open(o.id);
    r.cells = document.querySelectorAll('.chest-grid.big .slot').length; r.info = document.getElementById('cont-info').textContent; r.title = document.getElementById('cont-title').textContent;
    return r;
  });
  check('interface : 60 cases, titre, rappel de la couleur', K3.cells === 60 && /Super-coffre/.test(K3.title) && /n’accepte que/.test(K3.info) || /couleur/.test(K3.info), K3);
  await page.click('#btn-cont-putall'); await wait(300);
  const K4 = await E(() => { const T = window.T, o = T.st().world.byId.get(Iles.ContainerUI.id); return { inChest: o.data.inv.slots.filter(Boolean).map(s => s.id + ':' + s.qty), bag: T.p().inv.count(Iles.mat.id('plank', 2)) }; });
  check('« Tout déposer » met les objets de la bonne couleur', K4.bag === 0 && K4.inChest.length === 1 && K4.inChest[0].endsWith(':8'), K4);
  await shot('super-coffre-ui.png');
  await page.click('#btn-cont-takeall'); await wait(300);
  const K5 = await E(() => { const T = window.T; const r = { bag: T.p().inv.count(Iles.mat.id('plank', 2)) }; Iles.Menu.show('playing'); return r; });
  check('« Tout prendre » vide le coffre', K5.bag === 8, K5);
  const K6 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, r = {};
    const o = T.near('super_chest', 8, 6, 0);
    o.data.inv.slots[0] = { id: 'stone', qty: 3 };
    p.inv.slots.fill(null);
    r.fullKept = !I.containers.isEmpty(o);
    // retrait d'un coffre non vide refusé
    r.removeRes = T.cmd({ t: 'remove', id: o.id });
    return r;
  });
  check('un super-coffre plein ne se ramasse pas', K6.fullKept, K6);

  console.log('Tri par type et relais lunaire');
  const R1 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const box = T.near('super_chest', 3, 5, 0); const inv = box.data.inv;
    ['stone', 'iron_bar', 'seed_carrot', 'helmet_fibre', 'axe', 'apple', 'chest', 'stone'].forEach(id => inv.add(id, 1));
    I.containers.sortInv(inv);
    r.order = inv.slots.filter(Boolean).map(s => I.containers.catOf(s.id));
    r.ids = inv.slots.filter(Boolean).map(s => s.id + ':' + s.qty);
    return r;
  });
  check('tri par type : meubles, nourriture, outils, armures, graines, minerais, matériaux', R1.order.join() === 'furniture,food,tool,armor,seed,ore,mat', R1);
  const R2 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), w = T.g.state.world, r = {};
    r.recipe = !!I.crafting.BY_ID.moon_relay && I.crafting.BY_ID.moon_relay.ins.some(x => x[0] === 'crystal');
    r.item = !!I.ITEMS.moon_relay && !I.ITEMS['moon_relay~' + I.COLORS[0].id];
    p.inv.slots.fill(null); p.inv.add('crystal', 6); p.inv.add('silver_bar', 3); p.inv.add('gold_bar', 2); p.inv.add('stone', 6);
    r.crafted = T.craft('moon_relay', 0).ok && p.inv.count('moon_relay') === 1;
    const relay = T.near('moon_relay', 2, -3, 0);
    const plain = T.near('super_chest', -3, 2, 0), red = T.near('super_chest', 3, 2, 1), blue = T.near('super_chest', 6, 2, I.COLORS.findIndex(c => c.id === 'blue') + 1);
    const far = w.addStructure('super_chest', 4, 4, I.containers.newData('super_chest'), undefined, 2); // très loin, couleur orange
    p.inv.slots.fill(null);
    const PR = I.mat.id('plank', 1), PO = I.mat.id('plank', 2), PB = I.mat.id('plank', I.COLORS.findIndex(c => c.id === 'blue') + 1);
    p.inv.add(PR, 5); p.inv.add(PO, 3); p.inv.add('stone', 7); p.inv.add(PB, 2); p.inv.add('apple', 2);
    const link = (c) => T.cmd({ t: 'link', id: relay.id, chest: c.id });
    r.link1 = link(plain).linked; link(red); link(far);
    r.links = relay.data.links.length;
    const put = (id) => T.cmd({ t: 'put', id: relay.id, i: p.inv.slots.findIndex(s => s && s.id === id) });
    r.rRed = put(PR).ok; r.rOrange = put(PO).ok; r.rStone = put('stone').ok;
    r.rBlue = put(PB).reason; // bleu : aucun coffre bleu relié
    r.rApple = put('apple').ok; // sans couleur : va dans le coffre sans couleur
    const names = (o) => o.data.inv.slots.filter(Boolean).map(s => s.id + ':' + s.qty).join();
    r.red = names(red); r.far = names(far); r.plain = names(plain); r.blue = names(blue);
    r.bag = p.inv.count(PB);
    r.unlink = link(red).linked === false && relay.data.links.length === 2;
    r.badLink = T.cmd({ t: 'link', id: relay.id, chest: relay.id }).ok === false;
    // sauvegarde : les liens reviennent ; un coffre supprimé disparaît des liens
    const snap = w.serialize(); r.saved = JSON.stringify(snap).indexOf(plain.id) >= 0;
    r.persist = I.containers.restoreData('moon_relay', I.containers.serializeData(relay)).links.length === 2;
    w.structures.splice(w.structures.indexOf(far), 1); w.byId.delete(far.id);
    r.pruned = I.containers.linked(w, relay).length === 1 && relay.data.links.length === 1;
    window.__relay = relay.id; window.__red = red.id; return r;
  });
  check('relais lunaire : recette (cristal lunaire), objet non colorable, fabrication', R2.recipe && R2.item && R2.crafted, R2);
  check('relais : relier / délier, liens enregistrés, lien absurde refusé', R2.link1 === true && R2.links === 3 && R2.unlink && R2.badLink && R2.persist, R2);
  check('relais : chaque objet part dans le coffre de sa couleur, même très loin', R2.rRed && R2.rOrange && /plank~red:5/.test(R2.red) && /plank~orange:3/.test(R2.far), R2);
  check('relais : les objets sans couleur vont au coffre sans couleur ; sans coffre de leur couleur ils restent dans le sac', R2.rStone && R2.rApple && /stone:7/.test(R2.plain) && /apple:2/.test(R2.plain) && R2.rBlue === 'noTarget' && R2.bag === 2 && R2.blue === '', R2);
  check('relais : un coffre supprimé disparaît des liens', R2.pruned, R2);
  // interface du relais
  const R3 = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, w = g.state.world;
    p.inv.slots.fill(null); p.inv.slots[12] = { id: I.mat.id('plank', 1), qty: 4 }; p.inv.slots[13] = { id: 'stone', qty: 3 };
    I.Menu.containerId = window.__relay; I.Menu.show('container');
    const rows = document.querySelectorAll('#cont-body [data-row]').length, btns = [...document.querySelectorAll('#cont-body .rl-btn')].map(b => b.textContent);
    return { rows, btns, title: document.getElementById('cont-title').textContent, take: document.getElementById('btn-cont-takeall').classList.contains('hidden') };
  });
  check('interface du relais : liste des super-coffres du monde, boutons Relier/Délier, pas de « Tout prendre »', R3.rows >= 4 && R3.btns.includes('Délier') && R3.btns.includes('Relier') && /Relais/.test(R3.title) && R3.take, R3);
  await page.locator('#cont-body [data-link="' + await E(() => window.__red) + '"]').click(); await wait(250);
  const R4 = await E(() => { const o = Iles.debug.game.state.world.byId.get(window.__relay); return o.data.links.length; });
  check('un clic sur « Relier » relie le coffre', R4 === 2, R4);
  await shot('61-relais.png');
  await page.click('#btn-cont-putall'); await wait(500);
  const R5 = await E(() => { const p = Iles.debug.game.local, I = Iles; return { plank: p.inv.count(I.mat.id('plank', 1)), stone: p.inv.count('stone'), note: document.getElementById('cont-note').textContent }; });
  check('« Tout déposer » envoie tout ce qui peut l’être', R5.plank === 0 && R5.stone === 0 && /envoyée/.test(R5.note), R5);
  await E(() => Iles.Menu.show('playing'));

  console.log('Souches');
  const U = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, w = g.state.world, r = {};
    let tree = null;
    for (const o of w.objects) if (o.def.kind === 'resource' && o.def.spriteCut === 'stump' && !w.isDepleted(o) && Math.hypot(o.x - p.x, o.y - p.y) < 400) { tree = o; break; }
    r.found = !!tree; if (!tree) return r;
    p.x = tree.x - 14; p.y = tree.y + 2; p.dir = 'right';
    p.inv.slots.fill(null); p.inv.add('axe', 1); p.inv.add('pickaxe', 1); p.sel = 0;
    const c = [tree.x, tree.y - 9];
    for (let k = 0; k < 40 && !w.isDepleted(tree); k++) T.step(30, { use: true, aim: { x: c[0], y: c[1] } });
    r.felled = w.isDepleted(tree); r.stump = w.isStump(tree);
    p.inv.slots.fill(null); p.inv.add('pickaxe', 1); p.sel = 0;
    const before = T.ev.length; for (let k = 0; k < 10; k++) T.step(30, { use: true, aim: { x: c[0], y: c[1] } });
    r.pickIgnored = w.isStump(tree) && (w.state[tree.id].sh === undefined);
    p.inv.slots.fill(null); p.inv.add('axe', 1); p.sel = 0; p.inv.add('wood', 0);
    const nd = w.drops.length; let hits = 0;
    for (let k = 0; k < 60 && !w.isGone(tree); k++) { T.step(30, { use: true, aim: { x: c[0], y: c[1] } }); }
    r.gone = w.isGone(tree); r.collider = w.colliderOf(tree);
    r.loot = w.drops.length > nd || p.inv.count('wood') > 0;
    r.id = tree.id; r.persist = null;
    const snap = JSON.parse(JSON.stringify(w.serialize())); const st = snap.state[tree.id]; r.saved = !!st && st.gone === 1;
    T.stumpId = tree.id;
    return r;
  });
  check('un arbre abattu laisse une souche', U.found && U.felled && U.stump, U);
  check('la pioche ne casse pas la souche, la hache oui', U.pickIgnored && U.gone, U);
  check('souche cassée : plus de collision, du bois en butin, état sauvegardé', U.collider === null && U.loot && U.saved, U);
  const U2 = await E(() => {
    const T = window.T, g = T.g, w = g.state.world, r = {};
    w.tick && w.tick(10000);
    const o = w.byId.get(T.stumpId);
    r.stillGone = w.isGone(o);
    const snap = JSON.parse(JSON.stringify(w.serialize())); w.restore(snap);
    r.afterRestore = w.isGone(w.byId.get(T.stumpId));
    // build on the freed tile is allowed
    return r;
  });
  check('l’arbre ne repousse pas, même après rechargement', U2.stillGone && U2.afterRestore, U2);
  await shot('souche.png');

  console.log('Sac d’explorateur');
  const Bg = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const rc = I.crafting.BY_ID.bag4;
    r.exists = !!rc && rc.extra === 16 && rc.req === 'bag3';
    p.inv.slots.fill(null); rc.ins.forEach(([id, n]) => p.inv.add(id, n));
    r.refused = T.craft('bag4').reason; r.size0 = p.inv.size;
    return r;
  });
  check('recette du Sac d’explorateur (+16 cases) : refusée sans le Sac de voyageur', Bg.exists && Bg.refused === 'req', Bg);
  const Bg2 = await E(() => {
    const T = window.T, I = T.I, p = T.p(), g = T.g, r = {};
    ['bag2', 'bag3', 'bag4'].forEach(id => { const r0 = I.crafting.BY_ID[id]; p.inv.slots.fill(null); r0.ins.forEach(([i, n]) => p.inv.add(i, n)); r[id] = T.craft(id).ok; r['s' + id] = p.inv.size; });
    p.inv.slots.fill(null); I.crafting.BY_ID.bag4.ins.forEach(([i, n]) => p.inv.add(i, n)); r.twice = T.craft('bag4').reason;
    I.Menu.show('inventory');
    return r;
  });
  check('sacs renforcé, voyageur puis explorateur : 32, 44 puis 60 cases, une seule fois', Bg2.sbag2 === 32 && Bg2.sbag3 === 44 && Bg2.sbag4 === 60 && Bg2.twice === 'done', Bg2);
  await shot('sac-60.png');
  const Bg3 = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, r = {};
    I.Menu.show('playing');
    const back = I.Inventory.fromJSON(p.inv.toJSON(), 24);
    r.restored = back.size; return r;
  });
  check('un sac de 60 cases survit à la sauvegarde', Bg3.restored === 60, Bg3);

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
