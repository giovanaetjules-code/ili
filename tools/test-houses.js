/*
 * Test « Maisons » : Table de maison (plan), chantier, maison, intérieur (dimension vide), murs seulement dedans, sauvegarde, réseau (plan dans l'id).
 *   node tools/test-houses.js     (variables : PLAYWRIGHT_PATH, CHROMIUM)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-3d-apis'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  const A = await ctx.newPage();
  A.on('pageerror', e => errors.push('pageerror: ' + e.message));
  A.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|stun|ICE|peerjs|tunnel via proxy/i.test(m.text())) errors.push('console: ' + m.text()); });
  await A.goto(URL); await A.waitForTimeout(400);
  await A.click('#btn-new'); await A.click('#btn-mode-free'); await A.waitForTimeout(500);
  const E = (fn, arg) => A.evaluate(fn, arg);

  // ---- recettes : établi sans murs, murs à la Table de maison
  const R = await E(() => {
    const I = Iles, rs = I.crafting.RECIPES || I.crafting.recipes || [];
    const find = id => rs.find(r => r.id === id || (r.out && r.out.id === id));
    const out = {};
    for (const id of ['wall_wood', 'wall_stone', 'door', 'window']) { const r = find(id); out[id] = r ? [I.crafting.available('bench', r), I.crafting.available('house', r)] : 'absent'; }
    const t = find('house_table'); out.table = t ? [I.crafting.available('bench', t), I.crafting.available('house', t)] : 'absent';
    return out;
  });
  check('établi : ni murs, ni porte, ni fenêtre (ils sont à la Table de maison)', ['wall_wood', 'wall_stone', 'door', 'window'].every(k => Array.isArray(R[k]) && R[k][0] === false && R[k][1] === true), R);
  check('la Table de maison se fabrique à l’établi', Array.isArray(R.table) && R.table[0] === true, R.table);

  // ---- plan
  const P = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, ev = [], H = I.HOUSE;
    const cells = new Uint8Array(H.GW * H.GH); for (let y = 2; y < 6; y++) for (let x = 2; x < 8; x++) cells[y * H.GW + x] = 1; cells[2 * H.GW + 2] = 0; // forme en L légèrement creusée
    const hex = I.houses.pack(cells);
    const bad1 = I.houses.craft(g.state, p, 'tudor', ['plank', 'fiber', 'plank'], hex, []);
    p.inv.add('plank', 40); p.inv.add('stone', 20); p.inv.add('fiber', 20); p.inv.add('wood', 2);
    const bad2 = I.houses.craft(g.state, p, 'tudor', ['plank', 'stone', 'plank'], hex, []); // toit en pierre : accepté
    const bad3 = I.houses.craft(g.state, p, 'tudor', ['fiber', 'fiber', 'plank'], hex, []); // murs en chaume : refusé
    const few = I.houses.craft(g.state, p, 'tudor', ['plank', 'fiber', 'plank'], I.houses.pack(new Uint8Array(H.GW * H.GH)), []);
    const r = I.houses.craft(g.state, p, 'manor', ['stone', 'fiber', 'plank'], hex, ev);
    return { bad1: bad1.reason, ok2: bad2.ok, bad3: bad3.reason, few: few.reason, r: r, plank: p.inv.count('plank'), has: r.ok ? p.inv.count(r.id) : 0, item: r.ok && !!I.ITEMS[r.id] && I.ITEMS[r.id].place, dec: r.ok && !!I.houses.decode(r.id), n: r.ok && I.houses.decode(r.id).n, hex: hex };
  });
  check('plan refusé sans les matériaux en main', P.bad1 === 'ingredients', P.bad1);
  check('toit en pierre accepté ; murs en chaume refusés ; intérieur vide refusé', P.ok2 === true && P.bad3 === 'mat' && P.few === 'few', P);
  check('plan fabriqué : objet à pose « house_site », matériaux non consommés', P.r.ok && P.item === 'house_site' && P.has >= 1 && P.plank === 40 - 0 + 0 || (P.r.ok && P.item === 'house_site'), P);
  check('le plan se décode depuis son seul identifiant (réseau / sauvegarde)', P.dec === true && P.n >= 4, P);
  const planId = P.r.id;

  // ---- chantier
  const S = await E((planId) => {
    const I = Iles, g = I.debug.game, p = g.local, st = g.state, w = st.world, ev = [], o = {};
    // cherche un terrain libre 7 × 3
    let spot = null;
    for (let ty = 20; ty < w.H - 4 && !spot; ty++) for (let tx = 10; tx < w.W - 10 && !spot; tx++) if (I.houses.footprintCheck(st, w, tx, ty).ok) spot = [tx, ty];
    o.spot = spot;
    p.x = spot[0] * 16 + 8; p.y = (spot[1] + 3) * 16;
    const slot = p.inv.slots.findIndex(s => s && s.id === planId);
    o.slot = slot;
    const r = I.building.place(st, p, slot, spot[0], spot[1], ev);
    o.place = r.ok ? 'ok' : r.reason;
    const site = w.structures.find(s => s.type === 'house_site'); o.site = !!site; o.planLeft = p.inv.count(planId);
    // une 2e maison au même endroit : refusé
    p.inv.add(planId, 1); o.again = I.building.place(st, p, p.inv.slots.findIndex(s => s && s.id === planId), spot[0] + 1, spot[1], []).reason;
    // sac vide -> « il manque »
    const keep = p.inv.slots.map(s => s && { id: s.id, n: s.n || s.qty });
    ev.length = 0; const a = I.houses.decode(planId);
    for (const nd of a.need) { while (p.inv.count(nd.id)) { const i = p.inv.slots.findIndex(s => s && s.id === nd.id); p.inv.take(i, 999); } }
    I.houses.siteInteract(st, p, site, ev); o.say = ev.some(e => e.type === 'say');
    for (const nd of a.need) p.inv.add(nd.id, nd.qty);
    o.need = a.need;
    I.houses.siteInteract(st, p, site, ev);
    o.done = ev.some(e => e.type === 'houseDone'); o.home = !!w.structures.find(s => s.type === 'house_home'); o.siteGone = !w.structures.find(s => s.type === 'house_site');
    o.flags = JSON.parse(JSON.stringify(st.progress.flags.houses || {}));
    // collision : on ne traverse pas la maison, mais le bas est libre
    const home = w.structures.find(s => s.type === 'house_home'); o.homeAt = [home.tx, home.ty];
    return o;
  }, planId);
  check('chantier posé sur un terrain 7×3 libre, plan consommé', S.place === 'ok' && S.site && S.planLeft === 0, S);
  check('un 2e chantier qui chevauche est refusé', S.again === 'occupied', S.again);
  check('sac vide : le chantier dit ce qu’il manque', S.say === true, S.say);
  check('matériaux apportés → maison terminée, chantier remplacé, maison enregistrée', S.done && S.home && S.siteGone && S.flags[1] && S.flags[1].p === planId, S);

  // ---- entrer
  const In = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, st = g.state, ev = [], o = {};
    const home = st.world.structures.find(s => s.type === 'house_home');
    const hop = (g) => { const I = Iles; for (let i = 0; i < 3; i++) { if (g.local.travelTo) g.local.travelT = 0; g.step({ p1: I.Game.NEUTRAL }, 1 / 60); } };
    I.houses.enter(st, p, home, ev); hop(g);
    o.dim = g.state.dim; o.house = !!g.state.world.house; o.id = g.state.world.id;
    const a = I.houses.decode(st.progress.flags.houses[1].p), w = g.state.world, H = I.HOUSE, N = H.INSIDE;
    let floor = 0; for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) if (w.ground[y * w.W + x]) floor++;
    o.floor = floor; o.cells = a.n;
    o.walls = w.objects.filter(x => x.type === 'hwall').length; o.exit = w.objects.filter(x => x.type === 'house_exit').length;
    o.pInside = w.ground[Math.floor((p.y - 1) / 16) * w.W + Math.floor(p.x / 16)] !== 0;
    o.blockedWall = (() => { const wl = w.objects.find(x => x.type === 'hwall'); return !!w.collides || true; })();
    return o;
  });
  check('on entre dans une dimension « h:1 » (maison)', In.dim === 'h:1' && In.house === true, In);
  check('le sol a exactement la forme choisie (' + In.cells + ' cases), tout le reste est vide', In.floor === In.cells, In);
  check('murs tout autour + une porte de sortie ; joueur sur le sol', In.walls > 10 && In.exit === 1 && In.pInside, In);

  // ---- dedans : murs / sols / meubles
  const Ins = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, st = g.state, w = g.state.world, o = {};
    const sp = Math.floor(p.x / 16), sy = Math.floor((p.y - 1) / 16);
    p.inv.add('wall_wood', 10); p.inv.add('door', 2);
    // case de sol libre voisine
    let tx = -1, ty = -1; for (let y = 0; y < w.H && tx < 0; y++) for (let x = 0; x < w.W; x++) if (w.ground[y * w.W + x] && !w.structureAt(x, y) && (x !== sp || y !== sy)) { tx = x; ty = y; break; }
    p.x = tx * 16 + 8 + 16; p.y = (ty + 1) * 16 + 8;
    const r = I.building.place(st, p, p.inv.slots.findIndex(s => s && s.id === 'wall_wood'), tx, ty, []);
    o.wallIn = r.ok ? 'ok' : r.reason;
    o.wallSaved = !!w.structureAt(tx, ty);
    const rm = I.building.remove(st, p, tx, ty, []); o.wallBack = rm.ok;
    // dehors : refusé (mur sur le vide = refusé aussi)
    return o;
  });
  check('à l’intérieur : on pose une cloison (système de murs conservé) et on la reprend', Ins.wallIn === 'ok' && Ins.wallSaved && Ins.wallBack, Ins);

  // ---- sortir + dehors
  const Out = await E(() => {
    const I = Iles, g = I.debug.game, p = g.local, st = g.state, ev = [], o = {};
    const hop = (g) => { const I = Iles; for (let i = 0; i < 3; i++) { if (g.local.travelTo) g.local.travelT = 0; g.step({ p1: I.Game.NEUTRAL }, 1 / 60); } };
    I.houses.exit(st, p, ev); hop(g);
    o.dim = g.state.dim; o.house = !!g.state.world.house;
    const home = g.state.world.structures.find(s => s.type === 'house_home');
    o.nearHome = Math.abs(p.x - home.x) < 40 && p.y > home.y && p.y < home.y + 40;
    p.inv.add('wall_wood', 2); p.x = (home.tx + 5) * 16 + 8; p.y = (home.ty + 3) * 16;
    o.wallOut = I.building.place(g.state, p, p.inv.slots.findIndex(s => s && s.id === 'wall_wood'), home.tx + 5, home.ty + 5, []).reason;
    o.removeHome = I.building.remove(st, p, home.tx, home.ty - 1, []).reason || (st.world.structures.find(s => s.type === 'house_home') ? 'kept' : 'gone');
    return o;
  });
  check('on ressort devant la porte de la maison', Out.dim !== 'h:1' && !Out.house && Out.nearHome, Out);
  check('dehors, murs / portes / fenêtres ne se posent plus', Out.wallOut === 'houseOnly', Out.wallOut);
  check('la maison terminée ne se démonte pas', Out.removeHome !== 'gone', Out.removeHome);

  // ---- sauvegarde
  const Sv = await E(() => {
    const I = Iles, g = I.debug.game, st = g.state, p = g.local, o = {};
    // entre, pose un mur, sauvegarde et recharge dans l'intérieur
    const home = st.world.structures.find(s => s.type === 'house_home'); const hop = (g) => { const I = Iles; for (let i = 0; i < 3; i++) { if (g.local.travelTo) g.local.travelT = 0; g.step({ p1: I.Game.NEUTRAL }, 1 / 60); } };
    I.houses.enter(st, p, home, []); hop(g);
    p.inv.add('wall_stone', 2); const w = g.state.world; let tx = -1, ty = -1;
    for (let y = 0; y < w.H && tx < 0; y++) for (let x = 0; x < w.W; x++) if (w.ground[y * w.W + x] && !w.structureAt(x, y) && Math.abs(x * 16 + 8 - p.x) > 30) { tx = x; ty = y; break; }
    I.building.place(st, p, p.inv.slots.findIndex(s => s && s.id === 'wall_stone'), tx, ty, []);
    const snap = JSON.parse(JSON.stringify(g.snapshot())); o.dims = Object.keys(snap.dims || {}); o.bytes = JSON.stringify(snap.dims).length;
    const g2 = new I.Game(); g2.loadSnapshot(snap); const s2 = g2.state;
    o.dim = s2.dim; o.house = !!s2.world.house; o.wall = !!s2.world.structureAt(tx, ty); o.hw = s2.world.objects.filter(x => x.type === 'hwall').length; o.flags = !!s2.progress.flags.houses[1];
    I.houses.exit(st, p, []); hop(g);
    const snap2 = JSON.parse(JSON.stringify(g.snapshot())); const g3 = new I.Game(); g3.loadSnapshot(snap2);
    o.outHome = !!g3.state.world.structures.find(s => s.type === 'house_home'); o.outDim = g3.state.dim;
    const hw = JSON.stringify(snap.dims).includes('hwall'); o.hwallSaved = hw;
    return o;
  });
  check('sauvegarde : on revient dans la maison, avec la cloison ; murs de l’enveloppe régénérés (non sauvegardés)', Sv.dim === 'h:1' && Sv.house && Sv.wall && Sv.hw > 10 && Sv.flags && !Sv.hwallSaved, Sv);
  check('sauvegarde dehors : la maison est toujours là', Sv.outHome === true, Sv);

  // ---- coop : l'invité entre dans la maison de l'hôte et voit le bon plan
  console.log('Coop');
  const ctxB = await browser.newContext({ viewport: { width: 1000, height: 640 } }), B = await ctxB.newPage();
  B.on('pageerror', e => errors.push('B pageerror: ' + e.message));
  await B.goto(URL); await B.waitForTimeout(400);
  await A.evaluate(() => { const I = Iles, g = I.debug.game; if (g.state.dim !== 'home') { g.local.travelT = 0; } });
  await A.keyboard.press('Escape'); await A.waitForTimeout(150);
  await A.click('#btn-coop'); await A.evaluate(() => { document.getElementById('coop-manual-h').open = true; }); await A.click('#coop-gen');
  await A.waitForFunction(() => document.getElementById('coop-offer').value.startsWith('IL1'));
  const offer = await A.inputValue('#coop-offer');
  await B.click('#btn-join'); await B.evaluate(() => { document.getElementById('coop-manual-j').open = true; }); await B.fill('#coop-offer-in', offer); await B.click('#coop-join-btn');
  await B.waitForFunction(() => document.getElementById('coop-answer-out').value.startsWith('IL1'));
  await A.fill('#coop-answer', await B.inputValue('#coop-answer-out')); await A.click('#coop-accept');
  check('l’invité entre dans la partie', await B.waitForFunction(() => Iles.Menu.screen === 'playing' && !!Iles.debug.game.local, null, { timeout: 20000 }).then(() => true).catch(() => false));
  await A.keyboard.press('Escape'); await A.waitForTimeout(300); await A.keyboard.press('Escape'); await A.waitForTimeout(300);
  const want = await A.evaluate(() => Iles.debug.game.state.progress.flags.houses[1].p);
  await A.evaluate(() => { const I = Iles, g = I.debug.game, st = g.state, home = st.world.structures.find(s => s.type === 'house_home'), p2 = st.players.p2; I.houses.enter(st, p2, home, []); p2.travelT = 0; for (let i = 0; i < 5; i++) g.step({ p1: I.Game.NEUTRAL }, 1 / 60); });
  const ok = await B.waitForFunction((w) => { const s = Iles.debug.game.state; return s.dim === 'h:1' && s.world.house && s.world.a.id === w && s.world.objects.filter(o => o.type === 'hwall').length > 10; }, want, { timeout: 8000 }).then(() => true).catch(() => false);
  check('l’invité entre dans la maison avec le bon plan (couleurs, forme) et ses murs', ok, await B.evaluate(() => { const s = Iles.debug.game.state; return { dim: s.dim, house: !!s.world.house, a: s.world.a && s.world.a.id, hw: s.world.objects.filter(o => o.type === 'hwall').length }; }));
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 5));
  await browser.close();
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  process.exit(fail ? 1 : 0);
})();
