/*
 * Test « coffre porté » : clic droit sur un coffre plein (toutes tailles et couleurs) = on le porte avec son contenu, on le repose, le contenu revient.
 *   node tools/test-coffre-porte.js
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game;
    window.T = { I, g, p() { return g.local; }, w() { return g.state.world; },
      slot(id) { return g.local.inv.slots.findIndex(x => x && x.id === id); },
      put(id, x, y) { const p = g.local; p.x = x * 16 + 8; p.y = (y + 3) * 16 + 4; const r = I.building.place(g.state, p, this.slot(id), x, y, []); return r.ok ? 'ok' : r.reason; },
      rm(tx, ty) { const ev = []; const r = I.building.remove(g.state, g.local, tx, ty, ev); return { r, ev }; } };
  });
  // trouver 3 emplacements libres
  const spots = await E(() => { const p = T.p(); p.inv.add('chest', 3); const out = [];
    for (let y = 20; y < 44 && out.length < 3; y += 3) for (let x = 36; x < 64 && out.length < 3; x += 3) { const r = T.put('chest', x, y); if (r === 'ok') out.push([x, y]); }
    return out; });
  check('3 coffres posés', spots.length === 3, spots);
  const R = await E((spots) => {
    const I = Iles, p = T.p(), w = T.w(), r = {};
    const at = (s) => w.structureAt(s[0], s[1]);
    const o = at(spots[0]); o.data.inv.add('stone', 40); o.data.inv.add('plank', 5); o.data.inv.add('fiber', 99); o.data.inv.add('fiber', 7);
    const before = JSON.stringify(o.data.inv.toJSON());
    r.fiberSlots = o.data.inv.slots.filter(s => s && s.id === 'fiber').length;
    p.x = o.x; p.y = o.y + 18;
    const n0 = p.inv.slots.filter(Boolean).length;
    const x = T.rm(spots[0][0], spots[0][1]); r.ok = x.r.ok; r.msg = x.ev.filter(e => e.type === 'msg').map(e => e.text)[0];
    r.gone = !w.structureAt(spots[0][0], spots[0][1]);
    const si = p.inv.slots.findIndex(s => s && s.k); r.packedSlot = si >= 0; r.qty = p.inv.slots[si].qty; r.id = p.inv.slots[si].id;
    r.n1 = p.inv.slots.filter(Boolean).length - n0;
    // un 2e coffre vide : se ramasse normalement, ne se fusionne pas avec le chargé
    const o1 = at(spots[1]); p.x = o1.x; p.y = o1.y + 18; const x2 = T.rm(spots[1][0], spots[1][1]); r.empty = x2.r.ok; r.normalStack = p.inv.slots.filter(s => s && s.id === 'chest' && !s.k).map(s => s.qty);
    // fusion/déplacement : jamais de fusion avec le chargé
    p.inv.add('chest', 1); const cs = p.inv.slots.map((s, i) => s && s.id === 'chest' ? i : -1).filter(i => i >= 0); r.chestSlots = cs.length;
    p.inv.sort(8); r.afterSort = p.inv.slots.filter(s => s && s.k).length;
    // sérialisation (sauvegarde et réseau)
    const j = JSON.parse(JSON.stringify(p.inv.toJSON())); const back = I.Inventory.fromJSON(j, p.inv.size); r.json = back.slots.filter(s => s && s.k).length === 1 && JSON.stringify(back.slots.find(s => s && s.k).k) === before;
    // le reposer ailleurs : le contenu revient
    p.inv.sel = 0; const pi = p.inv.slots.findIndex(s => s && s.k); p.inv.move(pi, 0); p.sel = 0;
    const res = T.put('chest', spots[0][0] + 0, spots[0][1]); r.placed = res;
    const o2 = at(spots[0]); r.content = o2 && JSON.stringify(o2.data.inv.toJSON()) === before; r.stillPacked = p.inv.slots.filter(s => s && s.k).length;
    return r;
  }, spots);
  check('clic droit sur un coffre plein : porté avec son contenu', R.ok && R.gone && R.packedSlot && R.qty === 1 && /portes le coffre/.test(R.msg || ''), R);
  check('il occupe une seule case du sac', R.n1 === 1, R);
  check('un coffre vide se ramasse normalement et ne fusionne pas avec le chargé', R.empty && R.chestSlots >= 2 && R.afterSort === 1, R);
  check('le coffre chargé survit à la sérialisation (sauvegarde, coop)', R.json, R);
  check('reposé : tout le contenu est revenu à l\'identique, plus de coffre chargé dans le sac', R.placed === 'ok' && R.content && R.stillPacked === 0, R);
  const S = await E(() => {
    const I = Iles, p = T.p(), w = T.w(), r = {};
    // super-coffre coloré
    p.inv.add('super_chest~red', 1); r.have = p.inv.count('super_chest~red');
    let spot = null; for (let y = 20; y < 44 && !spot; y += 4) for (let x = 36; x < 64 && !spot; x += 4) { if (T.put('super_chest~red', x, y) === 'ok') spot = [x, y]; }
    r.spot = !!spot; if (!spot) return r;
    const o = w.structureAt(spot[0], spot[1]); r.color = o.c; o.data.inv.add('apple', 3); o.data.inv.add('chest', 2);
    p.x = o.x; p.y = o.y + 18; const x = T.rm(spot[0], spot[1]); r.ok = x.r.ok;
    const sl = p.inv.slots.find(s => s && s.k); r.id = sl && sl.id;
    // jeter refusé, déposer dans un coffre refusé, ingrédient de recette : le chargé est pris en dernier
    const ev = []; const ti = p.inv.slots.indexOf(sl); r.throw = I.commands.run(T.g.state, T.g.localId, { t: 'throw', i: ti }, ev); r.thrown = T.w().drops.filter(d => d.item.indexOf('super_chest') === 0).length;
    const cs = T.w().structures.find(s => s.type === 'chest'); p.x = cs.x; p.y = cs.y + 18; r.put = I.containers.put(p, cs, ti, T.w());
    p.inv.add('super_chest~red', 1); I.inv_takeAny(p.inv, 'super_chest~red', 1); r.packedLeft = p.inv.slots.filter(s => s && s.k).length;
    // pose et vérification de la couleur
    const pi = p.inv.slots.findIndex(s => s && s.k); p.inv.move(pi, 1); p.sel = 1; r.place = T.put('super_chest~red', spot[0], spot[1]);
    const o2 = w.structureAt(spot[0], spot[1]); r.back = o2 && o2.c === 3 || (o2 && o2.c === r.color); r.items = o2 && o2.data.inv.count('apple') === 3 && o2.data.inv.count('chest') === 2;
    return r;
  });
  check('super-coffre coloré : porté, reposé avec sa couleur et son contenu', S.ok && S.id === 'super_chest~red' && S.place === 'ok' && S.back && S.items, S);
  check('un coffre chargé ne peut être ni jeté ni rangé dans un coffre ; pris en dernier comme ingrédient', S.throw.ok === false && S.thrown === 0 && S.put.reason === 'packed' && S.packedLeft === 1, S);
  // sac plein : refus, le coffre reste en place
  const F = await E(() => {
    const p = T.p(), w = T.w(), r = {};
    p.inv.add('chest', 1); let spot = null; for (let y = 20; y < 44 && !spot; y += 3) for (let x = 36; x < 64 && !spot; x += 3) { if (T.put('chest', x, y) === 'ok') spot = [x, y]; }
    const o = w.structureAt(spot[0], spot[1]); o.data.inv.add('stone', 5);
    for (let i = 0; i < p.inv.size; i++) if (!p.inv.slots[i]) p.inv.slots[i] = { id: 'plank', qty: 99 };
    p.x = o.x; p.y = o.y + 18; const x = T.rm(spot[0], spot[1]); r.res = x.r; r.still = !!w.structureAt(spot[0], spot[1]); r.txt = Iles.building.TEXT.invFull;
    return r;
  });
  check('sac plein : refusé, le coffre reste en place avec son contenu', F.res.ok === false && F.res.reason === 'invFull' && F.still && /sac est plein/.test(F.txt), F);
  // interface
  await E(() => { const p = T.p(); for (let i = 0; i < p.inv.size; i++) p.inv.slots[i] = null; p.inv.add('chest', 1); const o = T.g.state.world.structures.find(s => s.type === 'chest'); o.data.inv.add('stone', 2); p.x = o.x; p.y = o.y + 18; const tx = Math.floor(o.x / 16), ty = Math.floor((o.y - 1) / 16); T.rm(tx, ty); p.inv.rev++; Iles.Menu.show('inventory'); });
  await wait(300);
  const U = await E(() => ({ packed: document.querySelectorAll('#screen-inventory .slot.packed').length }));
  check('l\'inventaire marque le coffre chargé (liseré doré)', U.packed >= 1, U);
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
