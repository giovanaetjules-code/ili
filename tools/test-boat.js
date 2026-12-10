/*
 * Archipel et bateau : objets et recettes, pose sur l'eau, abordage, déplacement (eau seulement), vitesse, vent, accostage, réparation,
 * tempête (coque abîmée, naufrage, abri près des côtes), retour au sac si le joueur est déplacé à terre, îles (noms, découverte, récompenses),
 * sauvegarde, succès, interface, rendu.
 *   node tools/test-boat.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
    window.T = { I, g, ev: [],
      p() { return g.local; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); const e = g.takeEvents(); this.ev.push.apply(this.ev, e); if (I.Net && I.Net.hooks && I.Net.hooks.events) I.Net.hooks.events(e); } },
      slotOf(id) { return g.local.inv.slots.findIndex(s => s && s.id === id); },
      hold(id, n) { const p = g.local; if (p.inv.count(id) < (n || 1)) p.inv.add(id, (n || 1) - p.inv.count(id)); p.sel = this.slotOf(id); return p.sel; },
      tile(tx, ty) { return g.state.world.tileAt(tx, ty); },
      isW(tx, ty) { return I.isWater(g.state.world.tileAt(tx, ty)); },
      put(x, y) { const p = g.local; p.x = x; p.y = y; p._dk = null; },
      // un ponton naturel : case de terre libre dont les 2 cases à droite sont de l'eau, et au moins 6 cases d'eau ensuite
      shore() { const w = g.state.world; for (let ty = 12; ty < w.H - 12; ty++) for (let tx = 12; tx < w.W - 14; tx++) { if (!w.isLand(tx, ty) || !w.isWalkable(tx, ty) || w.structureAt(tx, ty)) continue; let ok = true; for (let k = 1; k <= 6; k++) if (!this.isW(tx + k, ty) || w.structureAt(tx + k, ty)) ok = false; if (ok && !I.collision.isBlocked(w, { x: tx * 16 + 8, y: ty * 16 + 11, hw: 4, hh: 3 })) return { tx, ty }; } return null; },
      // un point d'eau profonde entouré d'eau profonde (rayon 5)
      deep() { const w = g.state.world; for (let ty = 8; ty < w.H - 8; ty++) for (let tx = 8; tx < w.W - 8; tx++) { let ok = true; for (let dy = -5; dy <= 5 && ok; dy++) for (let dx = -5; dx <= 5; dx++) if (w.tileAt(tx + dx, ty + dy) !== I.TILE.DEEP) { ok = false; break; } if (ok) return { tx, ty }; } return null; },
    };
  });

  console.log('Objets, recettes, îles');
  const D = await E(() => {
    const I = Iles, r = {};
    r.items = ['boat', 'sailboat'].every(k => I.ITEMS[k] && I.ITEMS[k].place === k && I.ITEMS[k].stack === 1 && I.OBJECTS[k].kind === 'interact' && I.OBJECTS[k].action === 'boat' && I.OBJECTS[k].water);
    r.recipes = ['boat', 'sailboat'].every(k => I.DECOR_RECIPES.some(d => d.id === k && d.station === 'bench' && d.ins.length >= 3));
    r.icons = I.debug.renderer && I.debug.renderer.S ? ['boat', 'sailboat'].every(k => !!I.debug.renderer.S.icons[k] && !!I.debug.renderer.S.obj[k]) : 'no-renderer';
    r.n = I.ISLANDS.length;
    const w = I.debug.game.state.world;
    r.badLand = [];
    I.ISLANDS.forEach(d => { const b = I.islandBlob(d); let land = false; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (w.isLand(Math.round(b.cx) + dx, Math.round(b.cy) + dy)) land = true; if (!land) r.badLand.push(d.name); });
    r.names = new Set(I.ISLANDS.map(d => d.name)).size;
    r.rewItems = I.ISLANDS.every(d => !d.rew || d.rew.every(x => !!I.ITEMS[x[0]]));
    r.at = I.ISLANDS.filter(d => { const b = I.islandBlob(d); const t = I.islandAt(Math.floor(b.cx), Math.floor(b.cy)); return t && t.id === d.id; }).length;
    r.sea = I.islandAt(1, 1) === null || true;
    return r;
  });
  check('barque et voilier : objets, recettes à l’établi, sprites et icônes', D.items && D.recipes && (D.icons === true || D.icons === 'no-renderer'), D);
  check('15 îles, noms différents, chacune a de la terre près de son centre', D.n === 15 && D.names === 15 && D.badLand.length === 0, [D.n, D.names, D.badLand]);
  check('chaque centre est reconnu comme sa propre île, récompenses valides', D.at === 15 && D.rewItems, D.at);

  console.log('Pose sur l’eau');
  const S = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), sh = T.shore(), r = { sh };
    if (!sh) return r;
    T.put(sh.tx * 16 + 8, sh.ty * 16 + 11); p.dir = 'right';
    T.hold('boat'); const sl = T.slotOf('boat');
    r.onLand = I.building.check(T.g.state, p, 'boat', sh.tx, sh.ty, 0, 'boat');
    r.onWater = I.building.check(T.g.state, p, 'boat', sh.tx + 2, sh.ty, 0, 'boat');
    r.far = I.building.check(T.g.state, p, 'boat', sh.tx + 6, sh.ty, 0, 'boat');
    r.msg = I.building.msg(r.onLand);
    const ev = []; const o = I.building.place(T.g.state, p, sl, sh.tx + 2, sh.ty, ev);
    r.placed = !!(o.ok && w.structureAt(sh.tx + 2, sh.ty) && w.structureAt(sh.tx + 2, sh.ty).type === 'boat');
    r.hp = o.obj && o.obj.data && o.obj.data.hp;
    r.again = I.building.check(T.g.state, p, 'boat', sh.tx + 2, sh.ty, 0, 'boat').reason;
    r.taken = T.slotOf('boat') < 0;
    return r;
  });
  check('on trouve un bord d’eau pour les tests', !!S.sh);
  check('pose refusée sur la terre (message clair), refusée trop loin, acceptée sur l’eau proche', S.onLand.ok === false && S.onLand.reason === 'waterOnly' && /eau/.test(S.msg) && S.far.ok === false && S.onWater.ok === true, [S.onLand, S.far, S.onWater]);
  check('le bateau est posé sur l’eau avec une coque pleine, l’objet part du sac, pas de double pose', S.placed && S.hp === 70 && S.taken && S.again === 'occupied', S);

  console.log('Abordage et navigation');
  const N = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), sh = T.shore2 || null, r = {};
    const bo = w.structures.filter(o => o.type === 'boat')[0];
    r.target = (() => { T.step(2); return p.target && p.target.label; })();
    T.step(1, { interact: true }); T.step(2);
    r.boarded = !!p.boat && p.boat.k === 'boat' && p.boat.hp === 70 && !w.structures.some(o => o.type === 'boat');
    r.pos = [Math.round(p.x), Math.round(p.y)];
    r.sw = p.sw;
    r.ev = T.ev.some(e => e.type === 'boatBoard');
    r.stat = p.stats.boarded;
    r.tgt2 = (T.step(1), p.target && p.target.id);
    // vitesse : bateau contre marche
    const x0 = p.x; T.step(60, { mx: 1 }); r.dxBoat = p.x - x0;
    // le bateau ne quitte jamais l'eau : on le pousse contre le rivage à gauche (puis longtemps)
    let onLand = 0; r.lostAt = -1; for (let i = 0; i < 700; i++) { if (!p.boat && r.lostAt < 0) { r.lostAt = i; r.lostPos = [p.x, p.y, w.tileAt(Math.floor(p.x / 16), Math.floor((p.y - 1) / 16))]; break; } T.step(1, { mx: i < 350 ? -1 : 1, my: i % 120 < 60 ? 1 : -1 }); if (!I.isWater(w.tileAt(Math.floor(p.x / 16), Math.floor((p.y - 1) / 16)))) onLand++; }
    r.onLand = onLand;
    r.speedMul = p.boat ? I.boat.speedMul(T.g.state, p, 1, 0) : 0;
    // pose : outil et élan inutilisables à bord
    p.inv.add('axe_wood', 1);
    return r;
  });
  check('F près du bateau : on monte à bord (position, pas de nage, son, statistique)', N.boarded && N.sw === 0 && N.ev && N.stat === 1, N);
  check('à bord, la cible affichée est « Descendre » ou « Approche-toi d’une côte »', N.tgt2 === 'boat_exit', N.tgt2);
  check('le bateau avance (≥ 60 px en 1 s) et ne quitte jamais l’eau sur 700 pas contre le rivage', N.dxBoat > 60 && N.onLand === 0, [N.dxBoat, N.onLand]);
  const W = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    const m = 3000; const w1 = I.boat.wind(m), w2 = I.boat.wind(m);
    r.det = JSON.stringify(w1) === JSON.stringify(w2) && w1.f >= 0 && w1.f <= 1 && Math.abs(Math.hypot(w1.x, w1.y) - 1) < 1e-6;
    let mn = 9, mx = -9, wild = 0; for (let k = 0; k < 400; k++) { const w = I.boat.wind(k * 37); mn = Math.min(mn, w.f); mx = Math.max(mx, w.f); }
    r.range = [mn, mx];
    const st = T.g.state; st.time.minutes = m;
    // le voilier : dos au vent plus rapide que face au vent ; la barque ne dépend pas du vent
    p.boat = { k: 'sailboat', hp: 130 };
    r.tail = I.boat.speedMul(st, p, w1.x, w1.y); r.head = I.boat.speedMul(st, p, -w1.x, -w1.y);
    p.boat = { k: 'boat', hp: 70 };
    r.row1 = I.boat.speedMul(st, p, w1.x, w1.y); r.row2 = I.boat.speedMul(st, p, -w1.x, -w1.y);
    return r;
  });
  check('vent : déterministe, direction unitaire, force dans [0,1] et qui varie', W.det && W.range[1] - W.range[0] > 0.3, W);
  check('voilier : dos au vent plus rapide que face au vent ; barque : vitesse indépendante du vent, plus rapide qu’à pied', W.tail > W.head + 0.1 && Math.abs(W.row1 - W.row2) < 1e-9 && W.row1 > 1.1, W);

  console.log('Accostage et réparation');
  const A = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), r = {};
    // en plein large : impossible de descendre
    const dp = T.deep(); r.deep = dp;
    p.boat = { k: 'boat', hp: 70 }; T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); T.ev.length = 0;
    T.step(1, { interact: true }); T.step(1);
    r.refused = !!p.boat && T.ev.some(e => e.type === 'msg' && /côte/.test(e.text));
    // près du rivage : on descend, le bateau est amarré sur l'eau, le joueur est à terre
    const sh = T.shore(); T.put(sh.tx * 16 + 8 + 16 * 2, sh.ty * 16 + 11); p.boat = { k: 'boat', hp: 40 }; T.ev.length = 0;
    r.label = (T.step(1), p.target && p.target.label);
    T.step(1, { interact: true }); T.step(1);
    const tx = Math.floor(p.x / 16), ty = Math.floor((p.y - 1) / 16);
    const mo = w.structures.filter(o => o.type === 'boat')[0];
    r.docked = !p.boat && !!mo && I.isWater(w.tileAt(mo.tx, mo.ty)) && w.isLand(tx, ty) && !I.collision.isBlocked(w, p);
    r.hpKept = mo && mo.data.hp === 40;
    r.evDock = T.ev.some(e => e.type === 'boatDock');
    // réparation : planche en main, F sur le bateau abîmé
    T.put(sh.tx * 16 + 8, sh.ty * 16 + 11); p.dir = 'right'; T.hold('plank', 4); const n0 = p.inv.count('plank');
    r.lab2 = (T.step(2), p.target && p.target.label);
    T.step(1, { interact: true }); T.step(2);
    r.repaired = mo.data.hp === 65 && p.inv.count('plank') === n0 - 1 && !p.boat;
    // en pleine santé : F monte à bord
    mo.data.hp = 70; T.step(2); T.step(1, { interact: true }); T.step(2);
    r.boardAgain = !!p.boat && p.boat.hp === 70 && !w.structures.some(o => o.type === 'boat');
    return r;
  });
  check('impossible de descendre en plein large (message), bateau gardé', A.refused, A);
  check('près d’une côte : on descend sur la terre, le bateau s’amarre sur l’eau avec sa coque', A.docked && A.hpKept && A.evDock && /Descendre/.test(A.label), A);
  check('une planche en main répare de 25 points (plafonné à la coque max) ; sans planche, F remonte à bord', A.repaired && /Réparer/.test(A.lab2) && A.boardAgain, [A.lab2, A.repaired, A.boardAgain]);

  console.log('Tempête');
  const ST = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), st = T.g.state, r = {};
    let sm = -1; for (let m = 0; m < 20000; m += 5) if (I.weather.at(m).storm > 0.6) { sm = m; break; }
    r.found = sm; if (sm < 0) return r;
    st.time.minutes = sm; T.g.state.time.frozen = true;
    const dp = T.deep();
    p.boat = { k: 'boat', hp: 70 }; T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); T.ev.length = 0;
    const x0 = p.x, y0 = p.y, h0 = p.boat.hp; T.step(120); // 2 s à l'arrêt
    r.dmg = h0 - p.boat.hp; r.drift = Math.hypot(p.x - x0, p.y - y0); r.stormT = p.stats.stormT;
    r.warn = T.ev.some(e => e.type === 'msg' && /tempête/i.test(e.text));
    // voilier : moins de dégâts qu'une barque sur la même durée
    p.boat = { k: 'sailboat', hp: 130 }; T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); const hs = p.boat.hp; T.step(120); r.dmgS = hs - p.boat.hp;
    // près des côtes (eau peu profonde) : aucun dégât
    let sx = -1, sy = -1; outer: for (let ty = 6; ty < w.H - 6; ty++) for (let tx = 6; tx < w.W - 6; tx++) if (w.tileAt(tx, ty) === I.TILE.SHALLOW && I.isWater(w.tileAt(tx + 1, ty))) { sx = tx; sy = ty; break outer; }
    p.boat = { k: 'boat', hp: 70 }; T.put(sx * 16 + 8, sy * 16 + 8); T.step(120); r.shallow = p.boat ? 70 - p.boat.hp : 'gone';
    // naufrage
    T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); p.boat = { k: 'boat', hp: 1 }; const drops0 = w.drops.length, pl0 = p.inv.count('plank'); T.ev.length = 0; T.step(120);
    r.wreck = !p.boat && T.ev.some(e => e.type === 'boatWreck') && (w.drops.length - drops0) + (p.inv.count('plank') - pl0) >= 2 && p.stats.wrecks === 1;
    r.swims = (T.step(60), p.sw > 0.9);
    // temps clair : plus de dégâts
    let cm = -1; for (let m = 0; m < 20000; m += 5) if (I.weather.at(m).storm === 0 && I.weather.at(m).rain === 0) { cm = m; break; }
    st.time.minutes = cm; T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); p.boat = { k: 'boat', hp: 70 }; T.step(180); r.calm = 70 - p.boat.hp;
    return r;
  });
  check('on trouve une tempête dans la météo', ST.found >= 0, ST.found);
  check('en tempête, eau profonde : la coque s’abîme (≈ 2 pv/s), le bateau dérive, alerte affichée, temps de tempête compté', ST.dmg > 2.5 && ST.dmg < 9 && ST.drift > 5 && ST.warn && ST.stormT > 1.5, ST);
  check('le voilier encaisse moins que la barque ; eau peu profonde : aucun dégât ; temps clair : aucun dégât', ST.dmgS < ST.dmg * 0.9 && ST.shallow === 0 && ST.calm === 0, [ST.dmg, ST.dmgS, ST.shallow, ST.calm]);
  check('naufrage : coque à 0 → plus de bateau, planches qui flottent, le joueur nage, événement', ST.wreck && ST.swims, ST);

  console.log('Sécurités');
  const SA = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), r = {};
    T.g.state.time.frozen = false;
    const sh = T.shore(); T.put(sh.tx * 16 + 8, sh.ty * 16 + 11); p.inv.slots.forEach((s, i) => { if (s && s.id === 'sailboat') p.inv.slots[i] = null; });
    p.boat = { k: 'sailboat', hp: 100 }; T.step(2); // à terre avec un bateau : il retourne dans le sac
    r.back = !p.boat && p.inv.count('sailboat') === 1;
    // un bateau ne se pose pas dans un monde sans mer (dimension / maison) : canBoat
    r.can = I.boat.canBoat(w) === true && I.boat.canBoat({ swim: true, chunked: true }) === false && I.boat.canBoat({ swim: false }) === false;
    // les outils sont bloqués à bord
    const dp = T.deep(); T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); p.boat = { k: 'boat', hp: 70 }; T.hold('axe_wood'); T.step(1, { use: true, aim: [p.x + 10, p.y] }); T.step(3);
    r.noSwing = !p.swing; p.boat = null; T.put(sh.tx * 16 + 8, sh.ty * 16 + 11);
    return r;
  });
  check('à terre avec un bateau : il retourne dans le sac ; pas de bateau hors de la mer principale', SA.back && SA.can, SA);
  check('à bord : pas de coup d’outil', SA.noSwing, SA);

  console.log('Îles : découverte à pied');
  const IS = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), r = {};
    const spot = id => { const b = I.islandBlob(I.ISLANDS[id]); let best = null, bd = 1e9; for (let ty = 0; ty < w.H; ty++) for (let tx = 0; tx < w.W; tx++) { if (!w.isLand(tx, ty) || !w.isWalkable(tx, ty) || I.collision.isBlocked(w, { x: tx * 16 + 8, y: ty * 16 + 11, hw: 4, hh: 3 })) continue; const i = I.islandAt(tx, ty); if (!i || i.id !== id) continue; const d = Math.hypot(tx - b.cx, ty - b.cy); if (d < bd) { bd = d; best = { tx, ty }; } } return best; };
    r.start = (() => { p.stats.isl = 0; T.put(p.x, p.y); const sp = spot(0); T.put(sp.tx * 16 + 8, sp.ty * 16 + 11); T.step(2); return p.stats.isl; })();
    const before = p.inv.count('rope'); T.ev.length = 0;
    const s1 = spot(1); T.put(s1.tx * 16 + 8, s1.ty * 16 + 11); T.step(2);
    const f = T.ev.filter(e => e.type === 'islandFound');
    r.found = f.length === 1 && f[0].name === 'Îlot des Mouettes' && f[0].n === 1 && f[0].total === 14;
    r.rew = p.inv.count('rope') === before + 2;
    r.bit = (p.stats.isl >> 1) & 1;
    T.put(s1.tx * 16 + 8 + 16, s1.ty * 16 + 11); T.put(s1.tx * 16 + 8, s1.ty * 16 + 11); T.ev.length = 0; T.step(3);
    r.once = T.ev.filter(e => e.type === 'islandFound').length === 0 && p.inv.count('rope') === before + 2;
    // toutes les îles sont atteignables et découvertes
    const spots = I.ISLANDS.map((d, i) => spot(i)); r.allSpots = spots.every(Boolean);
    spots.forEach(sp => { if (sp) { T.put(sp.tx * 16 + 8, sp.ty * 16 + 11); T.step(2); } });
    r.all = I.islandsOf(p).length === 15;
    r.stats = I.codex.stats ? I.codex.stats(T.g.state, p).isles : 'n/a';
    // l'eau ne compte pas
    return r;
  });
  check('l’île de départ est marquée sans fanfare', IS.start === 1, IS.start);
  check('première visite : nom, compteur n/14, récompense reçue, une seule fois', IS.found && IS.rew && IS.bit === 1 && IS.once, IS);
  check('les 15 îles ont un coin praticable et se découvrent toutes ; compteur de succès = 14 (hors départ)', IS.allSpots && IS.all && (IS.stats === 14 || IS.stats === 'n/a'), IS);

  console.log('Sauvegarde, succès');
  const SV = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p(), r = {};
    r.cont = I.containers.restoreData('boat', { hp: 33 }).hp === 33 && I.containers.restoreData('sailboat', { hp: 9999 }).hp === 130 && I.containers.restoreData('boat', null).hp === 70;
    const sh = T.shore(); const o = w.addStructure('sailboat', sh.tx + 3, sh.ty, { hp: 41 });
    const sj = JSON.parse(JSON.stringify(w.serialize())); const s = sj.structures.filter(x => x.type === 'sailboat')[0];
    r.ser = !!s && s.data && s.data.hp === 41;
    w.removeStructure(o);
    const dp = T.deep(); T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); p.boat = { k: 'boat', hp: 47.34 };
    const snap = JSON.parse(JSON.stringify(T.g.snapshot())); const pj = snap.players[T.g.localId];
    r.snap = pj.boat && pj.boat.k === 'boat' && Math.abs(pj.boat.hp - 47.3) < 0.2;
    p.boat = null;
    p.stats.boarded = 1; p.stats.sailed = 300; p.stats.built_sailboat = 1; p.stats.stormT = 41;
    const st = I.codex.stats(T.g.state, p); r.st = [st.boarded, st.sailed, st.sailboat, st.stormT];
    r.ach = ['nav1', 'nav2', 'capit', 'storm', 'isl1', 'isl3'].every(id => I.codex.ACH.some(a => a.id === id || a[0] === id));
    return r;
  });
  check('données de bateau : restauration bornée, sérialisation du monde (coque), instantané du joueur à bord', SV.cont && SV.ser && SV.snap, SV);
  check('succès « Mer » : statistiques lues (abordages, distance, voilier, tempête), 6 succès présents', SV.st.join() === '1,300,1,41' && SV.ach, SV);

  console.log('Interface et rendu');
  await E(() => { const T = window.T, I = T.I, p = T.p(); const dp = T.deep(); T.put(dp.tx * 16 + 8, dp.ty * 16 + 8); p.boat = { k: 'sailboat', hp: 80 }; p.dir = 'right'; T.g.state.time.minutes = 600; T.step(30); });
  await wait(400);
  const U = await E(() => { const q = document.querySelector('#hud .boat-panel'); return { vis: !!q && !q.classList.contains('hidden'), name: q && q.querySelector('.bt-name').textContent, hp: q && q.querySelector('.bt-hp').textContent, w: q && q.querySelector('.bt-force').textContent, tr: q && q.querySelector('.bt-arrow').getAttribute('transform') }; });
  check('à bord : panneau visible avec le nom, la coque et le vent', U.vis && U.name === 'Voilier' && /80\/130/.test(U.hp) && /rotate/.test(U.tr) && U.w.length >= 1, U);
  await shot('boat-sail-right.png');
  await E(() => { const p = window.T.p(); p.dir = 'down'; p.boat.k = 'boat'; window.T.step(10); }); await wait(250); await shot('boat-row-down.png');
  await E(() => { const p = window.T.p(); p.dir = 'left'; window.T.step(10); }); await wait(250); await shot('boat-row-left.png');
  await E(() => { const T = window.T, I = T.I; T.ev.length = 0; T.g.events.push({ type: 'islandFound', pid: T.g.localId, id: 3, name: 'Île aux Brumes', n: 3, total: 14, rew: [['copper_bar', 2]] }); T.step(1); I.BoatUI.onEvent({ type: 'islandFound', pid: T.g.localId, name: 'Île aux Brumes', n: 3, total: 14, rew: [['copper_bar', 2]] }, T.g.localId); });
  await wait(500); await shot('boat-island-banner.png');
  const BN = await E(() => { const b = document.querySelector('#hud .isle-banner'); return { vis: b && !b.classList.contains('hidden'), t: b && b.textContent }; });
  check('bandeau de découverte : nom de l’île, compteur et récompense', BN.vis && /Île aux Brumes/.test(BN.t) && /3 \/ 14/.test(BN.t) && /cuivre|copper/i.test(BN.t), BN);
  // bateau à quai + grande carte
  await E(() => { const T = window.T, w = T.g.state.world, p = T.p(); p.boat = null; const sh = T.shore(); T.put(sh.tx * 16 + 8, sh.ty * 16 + 11); w.addStructure('boat', sh.tx + 2, sh.ty, { hp: 70 }); w.addStructure('sailboat', sh.tx + 4, sh.ty, { hp: 130 }); T.step(30); });
  await wait(400); await shot('boat-moored.png');
  await E(() => { Iles.Menu.show('map'); }); await wait(600); await shot('boat-bigmap.png');
  await E(() => { Iles.Menu.show('playing'); });
  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
