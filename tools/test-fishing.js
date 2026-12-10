/*
 * Pêche procédurale + Cadre : génération des espèces, objets / icônes / sauvegarde, lancer, touche, combat, prise, échecs, habitats, succès,
 * Cadre mural (pose, accrochage, chant, sauvegarde, retrait), réseau (pack / unpack), sons, interface.
 *   node tools/test-fishing.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
      empty() { const p = g.local; let i = p.inv.slots.findIndex((s, k) => k < 9 && !s); if (i < 0) { i = 8; p.inv.slots[8] = null; } p.sel = i; return i; },
      slotOf(id) { return g.local.inv.slots.findIndex(s => s && s.id === id); },
      hold(id) { const p = g.local; if (p.inv.count(id) < 1) p.inv.add(id, 1); p.sel = this.slotOf(id); return p.sel; },
      // un bord d'eau : une case de terre dont la case 3 plus loin vers la droite est de l'eau (profonde ou non)
      shore(wantDeep) { const w = g.state.world; for (let ty = 10; ty < w.H - 10; ty++) for (let tx = 10; tx < w.W - 10; tx++) { if (!w.isLand(tx, ty) || !w.isWalkable(tx, ty)) continue; const t = w.tileAt(tx + 4, ty); if (I.isWater(t) && (wantDeep ? t === I.TILE.DEEP : t === I.TILE.SHALLOW) && w.isWalkable(tx - 1, ty)) return { tx, ty }; } return null; } };
  });
  await E(() => { const h = Iles.Net.hooks.events; });

  console.log('Génération des espèces');
  const G = await E(() => {
    const I = Iles, F = I.FISH, r = { bad: 0, names: new Set(), shapes: {}, rar: [0, 0, 0, 0], long: 0, dimNames: new Set() };
    const seeds = [].concat(F.pool('pond'), F.pool('sea'), F.pool('dim', 7), F.pool('dim', 8));
    for (const s of seeds) { const t = F.gen(s); if (!t || !t.name || !(t.diff > 0 && t.diff < 1) || !(t.kg > 0)) { r.bad++; continue; } r.names.add(t.name); r.shapes[t.shape] = 1; r.rar[t.rar]++; if (t.name.length > 40) r.long++; if (s >= 100000) r.dimNames.add(t.name); }
    r.n = seeds.length; r.nn = r.names.size; r.shapeN = Object.keys(r.shapes).length;
    r.det = JSON.stringify(F.gen(1003)) === JSON.stringify((() => { const c = F.gen(1003); return c; })());
    r.invalid = F.gen(5) === null && F.parse('fs:5:3') === null && F.parse('fs:1003:12') === null && F.parse('fs:abc:3') === null && F.parse('wp:xyz') === null;
    r.names = null; r.dimNames = r.dimNames.size;
    return r;
  });
  check('toutes les espèces valides (étang 20, mer 20, 2 dimensions de 10)', G.bad === 0 && G.n === 60, G);
  check('noms variés (≥ 45 noms différents sur 60), formes variées (≥ 5)', G.nn >= 45 && G.shapeN >= 5, [G.nn, G.shapeN]);
  check('raretés : communs, peu communs, rares et légendaires présents', G.rar.every(n => n > 0) && G.rar[0] > G.rar[3], G.rar);
  check('graines invalides refusées', G.invalid);

  console.log('Objets, icônes, sauvegarde');
  const O = await E(() => {
    const I = Iles, F = I.FISH, p = I.debug.game.local, r = {};
    const id = F.id(1003, 5), it = I.ITEMS[id];
    r.item = !!it && !!it.fish && it.stack > 1 && /kg/.test(it.desc) && it.name === F.gen(1003).name;
    r.icon = I.debug.renderer && I.debug.renderer.S ? !!I.debug.renderer.S.icons[id] && String(I.debug.renderer.S.iconURL[id]).indexOf('data:image') === 0 : 'no-renderer';
    p.inv.add(id, 3); p.inv.add(F.id(2004, 9), 1); p.inv.add('fishing_rod', 1);
    const json = JSON.stringify(p.inv.toJSON()), back = I.Inventory.fromJSON(JSON.parse(json), I.config.INVENTORY_SIZE);
    r.save = back.count(id) === 3 && back.count(F.id(2004, 9)) === 1;
    p.inv.sort(I.config.HOTBAR_SIZE); r.sort = p.inv.count(id) === 3;
    r.food = !!I.vitals.foodOf(id) && I.vitals.foodOf(id).hun >= 4;
    const hun0 = (p.hun = 40), s0 = p.inv.count(id); I.vitals.eat(I.debug.game.state, p, p.inv.slots.findIndex(s => s && s.id === id), []); r.eat = p.hun > 40 && p.inv.count(id) === s0 - 1;
    r.rod = !!I.ITEMS.fishing_rod && I.ITEMS.fishing_rod.rod === true;
    r.recipes = !!I.crafting.BY_ID.fishing_rod && !!I.crafting.BY_ID.frame && I.crafting.BY_ID.fishing_rod.station === 'hand';
    return r;
  });
  check('poisson = objet dynamique (nom, description avec poids, empilable)', O.item, O);
  check('icône du poisson dessinée à la demande', O.icon === true || O.icon === 'no-renderer', O.icon);
  check('sac : sauvegarde / rechargement / tri gardent les poissons', O.save && O.sort, O);
  check('un poisson se mange cru (faim)', O.food && O.eat, O);
  check('canne et cadre : objets + recettes (canne à la main, cadre à l\'établi)', O.rod && O.recipes, O);

  console.log('Lancer, touche, combat, prise');
  const sh = await E(() => { const s = T.shore(false); return s; });
  check('une rive de l\'île avec eau peu profonde trouvée', !!sh, sh);
  const C1 = await E((s) => {
    const I = Iles, g = T.g, p = g.local, w = g.state.world; T.hold('fishing_rod');
    p.x = s.tx * 16 + 8; p.y = s.ty * 16 + 14; p.dir = 'right'; T.ev.length = 0; I.fishing.rand = () => 0.5;
    const aim = { x: p.x + 64, y: p.y - 6 };
    T.step(1, { use: true, aim }); T.step(1, {});
    const r = { cast: !!p.fish && p.fish.s === 'wait', hab: p.fish && p.fish.hab, sp: p.fish && p.fish.sp, castEv: T.ev.some(e => e.type === 'fishCast') };
    // pendant l'attente : pas d'attaque, la canne prend le clic
    r.wait = p.fish && p.fish.t;
    let n = 0; while (p.fish && p.fish.s === 'wait' && n++ < 1500) T.step(1, {});
    r.bite = p.fish && p.fish.s === 'bite'; r.biteEv = T.ev.some(e => e.type === 'fishBite'); r.waited = n / 60;
    T.step(1, { use: true, aim }); // ferrage
    r.fight = p.fish && p.fish.s === 'fight';
    // le joueur ne bouge pas pendant le combat
    const x0 = p.x; T.step(10, { mx: 1, use: true, aim }); r.still = Math.abs(p.x - x0) < 0.01;
    // un joueur raisonnable : maintient le clic quand la zone est plus bas que le poisson
    let k = 0, on = 0; while (p.fish && k++ < 3000) { const f = p.fish; T.step(1, { use: f.zone > f.pos, aim }); if (f.on) on++; }
    r.time = k / 60; r.caught = !p.fish && T.ev.some(e => e.type === 'fishCaught');
    const ce = T.ev.find(e => e.type === 'fishCaught'); r.ce = ce && { id: ce.id, hab: I.FISH.habOf(ce.sp), isNew: ce.isNew };
    r.inv = ce && p.inv.count(ce.id) >= 1; r.stats = p.stats.fished === 1 && p.stats.fishsp === 1 && !!p.stats.fsh[String(ce.sp)];
    return r;
  }, sh);
  check('clic canne en main vers l\'eau : le bouchon est lancé', C1.cast && C1.castEv, C1);
  check('eau peu profonde = poissons d\'étang (graine 1000-1999)', C1.hab === 'pond' && C1.sp >= 1000 && C1.sp < 2000, [C1.hab, C1.sp]);
  check('ça mord après 1,8 à 9 s', C1.bite && C1.biteEv && C1.waited >= 1.7 && C1.waited <= 9, C1.waited);
  check('ferrer dans la fenêtre lance le combat ; le joueur reste immobile', C1.fight && C1.still, C1);
  check('combat gagnable en tenant la zone : poisson dans le sac', C1.caught && C1.inv && C1.time < 40, [C1.caught, C1.inv, C1.time]);
  check('statistiques de pêche enregistrées (total, espèces, carnet)', C1.stats, C1);
  const A1 = await E(() => { const I = Iles; I.codex.tick(T.g.state, 2, T.ev); const got = T.g.local.stats.ach || {}; return { peche1: !!got.peche1, stats: I.codex.stats(T.g.state, T.g.local).fished }; });
  check('succès « Première prise » obtenu', A1.peche1 && A1.stats === 1, A1);

  console.log('Échecs : trop tard, jauge vide, fil trop tendu, hors de l\'eau');
  const C2 = await E((s) => {
    const I = Iles, g = T.g, p = g.local, r = {}; T.hold('fishing_rod'); I.fishing.rand = () => 0.1; // poisson qui file vers le haut : la zone (en bas) ne le rattrape pas
    p.x = s.tx * 16 + 8; p.y = s.ty * 16 + 14; const aim = { x: p.x + 64, y: p.y - 6 };
    // trop tard
    T.step(1, { use: true, aim }); T.step(1, {}); let n = 0; while (p.fish && n++ < 1500) T.step(1, {});
    r.late = !p.fish && T.ev.some(e => e.type === 'msg' && /Trop tard/.test(e.text)) && p.stats.fished === 1;
    // jauge vide : on ferre puis on ne touche à rien
    T.ev.length = 0; T.step(1, { use: true, aim }); T.step(1, {}); n = 0; while (p.fish && p.fish.s === 'wait' && n++ < 1500) T.step(1, {});
    T.step(1, { use: true, aim }); T.step(1, {}); n = 0; while (p.fish && n++ < 3000) T.step(1, {});
    r.lost = !p.fish && T.ev.some(e => e.type === 'fishLost') && p.stats.fished === 1;
    // fil trop tendu
    T.step(1, {}); T.step(1, { use: true, aim }); T.step(1, {}); p.x -= 200; T.step(1, {}); r.leash = !p.fish;
    // ramener la ligne : un 2e clic pendant l'attente
    p.x = s.tx * 16 + 8; T.step(1, {}); T.step(1, { use: true, aim }); T.step(1, {}); const had = !!p.fish; T.step(1, { use: true, aim }); r.reel = had && !p.fish;
    // changer d'objet annule
    T.step(1, {}); T.step(1, { use: true, aim }); T.step(1, {}); const had2 = !!p.fish; p.sel = (T.slotOf('fishing_rod') + 1) % 9; T.step(1, {}); r.swap = had2 && !p.fish;
    // pas d'eau devant (vers l'ouest : de la terre)
    T.hold('fishing_rod'); T.ev.length = 0; p.dir = 'left'; T.step(1, { use: true, aim: { x: p.x - 30, y: p.y - 6 } }); T.step(1, {}); r.noWater = !p.fish && T.ev.some(e => e.type === 'msg' && /eau/.test(e.text));
    // trop loin (visée à 300 px)
    T.step(1, {}); T.step(1, { use: true, aim: { x: p.x + 300, y: p.y - 6 } }); r.far = true; T.step(1, {}); r.farCast = !!p.fish; if (p.fish) p.fish = null;
    return r;
  }, sh);
  check('ne pas réagir à la touche : « Trop tard »', C2.late, C2);
  check('laisser la jauge se vider : le poisson s\'échappe', C2.lost, C2);
  check('s\'éloigner casse le lancer', C2.leash, C2);
  check('un clic pendant l\'attente ramène la ligne', C2.reel, C2);
  check('changer d\'objet range la canne', C2.swap, C2);
  check('viser la terre : message « vise l\'eau », pas de lancer', C2.noWater, C2);

  console.log('Habitats : mer, heure, pluie');
  const H = await E(() => {
    const I = Iles, F = I.FISH, r = {}, N = 4000;
    const count = (hab, hour, rain, dim) => { const c = {}; for (let i = 0; i < N; i++) { const s = F.pick(hab, dim || 0, hour, rain, Math.random); c[s] = (c[s] || 0) + 1; } return c; };
    const sea = count('sea', 12, false); r.sea = Object.keys(sea).every(s => s >= 2000 && s < 3000);
    const dim = count('dim', 12, false, 9); r.dim = Object.keys(dim).every(s => s >= 100000) && Object.keys(dim).length > 3;
    // une espèce nocturne mord plus la nuit ; une espèce de pluie, sous la pluie
    const pool = F.pool('pond'), noct = pool.find(s => F.gen(s).active === 'night' && !F.gen(s).rain), rainy = pool.find(s => F.gen(s).rain && F.gen(s).active === 'any' || F.gen(s).rain);
    const day = count('pond', 12, false), night = count('pond', 23, false); r.night = noct ? (night[noct] || 0) > (day[noct] || 0) : 'none';
    const dry = count('pond', 12, false), wet = count('pond', 12, true); r.rain = rainy ? (wet[rainy] || 0) > (dry[rainy] || 0) : 'none';
    // les légendaires sont rares
    const leg = Object.keys(dry).filter(s => F.gen(+s).rar === 3).reduce((a, s) => a + dry[s], 0); r.leg = leg / N;
    r.sizes = (() => { const c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 4000; i++) c[F.pickSize()]++; return c; })();
    return r;
  });
  check('mer : seulement des poissons de mer ; dimension : espèces à elle', H.sea && H.dim, H);
  check('une espèce de nuit mord plus la nuit, une espèce de pluie plus sous la pluie', H.night === true && H.rain === true, H);
  check('légendaires < 6 % des prises ; tailles : moyennes courantes, extrêmes rares', H.leg < 0.06 && H.sizes[4] > H.sizes[0] && H.sizes[4] > H.sizes[9], [H.leg, H.sizes]);
  const deep = await E(() => T.shore(true));
  if (deep) {
    const D = await E((s) => { const g = T.g, p = g.local; T.hold('fishing_rod'); p.x = s.tx * 16 + 8; p.y = s.ty * 16 + 14; p.dir = 'right'; T.step(1, { use: true, aim: { x: p.x + 64, y: p.y - 6 } }); T.step(1, {}); const r = p.fish && { hab: p.fish.hab, sp: p.fish.sp }; p.fish = null; return r; }, deep);
    check('eau profonde = poissons de mer', D && D.hab === 'sea' && D.sp >= 2000 && D.sp < 3000, D);
  } else console.log('  (pas de rive profonde trouvée : test sauté)');

  console.log('Réseau : état compact');
  const R = await E(() => { const I = Iles, f = { s: 'fight', x: 123.456, y: 99.9, t: 0, pos: 0.4321, zone: 0.6, prog: 0.5, sp: 2004, sz: 7, on: true }; const b = I.fishing.unpack(JSON.parse(JSON.stringify(I.fishing.pack(f)))); return { ok: b.s === 'fight' && b.sp === 2004 && b.sz === 7 && Math.abs(b.pos - 0.43) < 0.01 && b.on === true, none: I.fishing.unpack(0) === null && I.fishing.pack(null) === 0, junk: I.fishing.unpack([9, 1, 2]) === null }; });
  check('pack / unpack de l\'état de pêche', R.ok && R.none && R.junk, R);

  console.log('Cadre mural');
  const FR = await E(() => {
    const I = Iles, g = T.g, p = g.local, r = {};
    // sur l'île : refusé
    p.inv.add('frame', 3); const c0 = I.building.check(g.state, p, 'frame', Math.floor(p.x / 16) + 1, Math.floor(p.y / 16), 0, 'frame'); r.islandNo = !c0.ok && c0.reason === "frameWhere"; r.c0 = c0;
    // une maison : plan par défaut, on y entre
    const plan = I.houses.defaultPlan(); g.state.progress.flags.houses = g.state.progress.flags.houses || {}; g.state.progress.flags.houses[1] = plan;
    g.travelPlayers([p], 'h:1'); T.step(2, {});
    const w = g.state.world; r.inHouse = !!w.house;
    // cases du sol sans mur au-dessus / avec mur au-dessus
    let good = null, bad = null;
    for (let ty = 0; ty < w.H; ty++) for (let tx = 0; tx < w.W; tx++) { if (!w.isLand(tx, ty) || w.structureAt(tx, ty)) continue; if (w.hwallAt(tx, ty - 1)) { if (!good) good = { tx, ty }; } else if (!bad) bad = { tx, ty }; }
    r.good = good; p.x = good.tx * 16 + 8; p.y = good.ty * 16 + 10;
    const cb = I.building.check(g.state, p, 'frame', bad.tx, bad.ty, 0, 'frame'); r.midNo = !cb.ok && cb.reason === 'frameWhere';
    const cg = I.building.check(g.state, p, 'frame', good.tx, good.ty, 0, 'frame'); r.wallOk = cg.ok;
    T.hold('frame'); const res = I.building.place(g.state, p, p.sel, good.tx, good.ty, T.ev); r.placed = res.ok;
    const o = w.structureAt(good.tx, good.ty); r.obj = !!o && o.type === 'frame' && o.data && o.data.fish === null; r.oid = o && o.id; r.good = good;
    window.FR = { good, oid: o.id };
    return r;
  });
  check('cadre refusé sur l\'île et au milieu d\'une pièce', FR.islandNo && FR.midNo, FR);
  check('cadre posé sous un mur à l\'intérieur d\'une maison', FR.inHouse && FR.wallOk && FR.placed && FR.obj, FR);
  const FR2 = await E(() => {
    const I = Iles, g = T.g, p = g.local, w = g.state.world, o = w.byId.get(FR.oid), r = {}, F = I.FISH, fid = F.id(1003, 6);
    p.x = o.x; p.y = o.y - 4; // sous le cadre
    T.step(1, {}); r.label0 = p.target && p.target.label;
    // vide, rien en main : message
    T.empty(); T.ev.length = 0; T.step(1, { interact: true }); r.empty = T.ev.some(e => e.type === 'msg' && /vide/.test(e.text)) && !T.ev.some(e => e.type === 'frameSong');
    // accrocher
    p.inv.add(fid, 2); p.sel = T.slotOf(fid); T.ev.length = 0; const n0 = p.inv.count(fid); T.step(1, { interact: true });
    r.hung = o.data.fish === fid && p.inv.count(fid) === n0 - 1 && T.ev.some(e => e.type === 'frameSet');
    // chanter
    T.empty(); T.step(1, {}); r.label1 = p.target && p.target.label; T.ev.length = 0; T.step(1, { interact: true });
    const se = T.ev.find(e => e.type === 'frameSong'); r.song = !!se && se.fish === fid && se.fid === o.id;
    // remplacer par un autre poisson : l'ancien revient dans le sac
    const fid2 = F.id(1005, 3); p.inv.add(fid2, 1); p.sel = T.slotOf(fid2); const c1 = p.inv.count(fid); T.step(1, { interact: true });
    r.swap = o.data.fish === fid2 && p.inv.count(fid) === c1 + 1;
    // sauvegarde -> rechargement
    const snap = JSON.parse(JSON.stringify(g.snapshot())); g.loadSnapshot(snap);
    const w2 = g.state.world, o2 = [...w2.structures].find(s => s.type === 'frame');
    r.saved = !!o2 && o2.data && o2.data.fish === fid2;
    // retrait : le poisson revient
    const p2 = g.local; p2.x = o2.x; p2.y = o2.y - 4; p2.sel = 8; p2.inv.slots[8] = null; const cnt = p2.inv.count(fid2);
    const rr = I.building.remove(g.state, p2, o2.tx, o2.ty, T.ev); r.removed = rr.ok && p2.inv.count(fid2) === cnt + 1 && p2.inv.count('frame') >= 1 && !w2.structureAt(o2.tx, o2.ty);
    return r;
  });
  check('étiquette dynamique du cadre', /vide/i.test(FR2.label0 || '') && /chanter/.test(FR2.label1 || ''), [FR2.label0, FR2.label1]);
  check('cadre vide : message ; avec poisson en main : accroché', FR2.empty && FR2.hung, FR2);
  check('appuyer sur le cadre déclenche le chant (événement frameSong)', FR2.song, FR2);
  check('remplacer le poisson rend l\'ancien', FR2.swap, FR2);
  check('le poisson accroché survit à la sauvegarde', FR2.saved, FR2);
  check('retirer le cadre rend le cadre et le poisson', FR2.removed, FR2);

  console.log('Chanson : fichier ou mélodie de secours, musique atténuée');
  const SG = await E(async () => {
    const I = Iles, M = I.Music, S = I.Sfx, r = {}; M.unlocked = true; S.unlocked = true; S.ensure(); if (S.ctx && S.ctx.resume) await S.ctx.resume();
    const p = I.debug.game.local; M.volume = 0.7;
    M.sing({ fid: 'zz', fish: 'fs:1003:5', x: p.x, y: p.y });
    r.started = !!M.song && M.song.fid === 'zz';
    await new Promise(res => setTimeout(res, 1500)); // les noms de fichiers absents échouent, puis la mélodie de secours démarre
    r.until = M.song ? M.song.until - performance.now() / 1000 : -1;
    r.songs = I.fishing.songs.zz > performance.now() / 1000;
    for (let i = 0; i < 40; i++) M.update(0.05); r.duck = M.duck;
    M.sing({ fid: 'zz', fish: 'fs:1003:5', x: p.x, y: p.y }); r.toggled = !M.song && !(I.fishing.songs.zz > performance.now() / 1000);
    M.sing({ fid: 'far', fish: 'fs:1003:5', x: p.x + 5000, y: p.y }); r.far = !M.song;
    for (let i = 0; i < 80; i++) M.update(0.05); r.duck2 = M.duck;
    const snd = {}; for (const n of ['fishCast', 'fishBite', 'fishHook', 'fishReel', 'fishLost', 'fishCatch', 'fishLegend', 'frameSet']) snd[n] = await S.render(n, 2);
    r.snd = Object.entries(snd).filter(([k, v]) => v.nan || !(v.peak > 0.02 && v.peak <= 1.6)).map(([k]) => k);
    return r;
  });
  check('Music.sing démarre, bascule sur la mélodie de secours (aucun mp3 fourni)', SG.started && SG.songs && SG.until > 2, SG);
  check('la musique du jeu baisse pendant le chant puis remonte', SG.duck < 0.5 && SG.duck2 > 0.9, [SG.duck, SG.duck2]);
  check('2e appui = le poisson se tait ; cadre trop loin = silence', SG.toggled && SG.far, SG);
  check('nouveaux sons audibles et sans NaN', SG.snd.length === 0, SG.snd);

  console.log('Interface et rendu');
  await E((s) => { const g = T.g, p = g.local; g.travelPlayers([p], 'home'); T.step(2, {}); p.x = s.tx * 16 + 8; p.y = s.ty * 16 + 14; p.dir = 'right'; T.hold('fishing_rod'); Iles.fishing.rand = Math.random; }, sh);
  await E(() => { const p = T.g.local, aim = { x: p.x + 64, y: p.y - 6 }; T.step(1, { use: true, aim }); T.step(30, {}); }); await wait(300); await shot('fishing-wait.png');
  const U1 = await E(() => { const p = T.g.local; return { hint: document.querySelector('.fish-ui.p1 .fish-hint').textContent, vis: !document.querySelector('.fish-ui.p1').classList.contains('hidden') }; });
  check('indication « attends que ça morde » affichée', U1.vis && /Attends/.test(U1.hint), U1);
  await E(() => { const p = T.g.local; let n = 0; while (p.fish && p.fish.s === 'wait' && n++ < 1500) T.step(1, {}); });
  await wait(250); const U2 = await E(() => document.querySelector('.fish-ui.p1 .fish-hint').textContent); check('« ÇA MORD » affiché', /MORD/.test(U2), U2); await shot('fishing-bite.png');
  await E(() => { const p = T.g.local, aim = { x: p.x + 64, y: p.y - 6 }; T.step(1, { use: true, aim }); T.step(40, { use: true, aim }); }); await wait(300);
  const U3 = await E(() => { const g = document.querySelector('.fish-ui.p1 .fish-gauge'); return { shown: getComputedStyle(g).display !== 'none', zone: parseFloat(document.querySelector('.fg-zone').style.height), img: document.querySelector('.fg-fish').src.slice(0, 22) }; });
  check('jauge de combat visible avec la zone et le poisson', U3.shown && U3.zone > 15 && /data:image/.test(U3.img), U3); await shot('fishing-fight.png');
  await E(() => { const p = T.g.local, aim = { x: p.x + 64, y: p.y - 6 }; let k = 0; while (p.fish && k++ < 3000) { const f = p.fish; T.step(1, { use: f.zone > f.pos, aim }); } }); await wait(400);
  const U4 = await E(() => { const c = document.querySelector('.fish-ui.p1 .fish-card'); return { shown: !c.classList.contains('hidden'), name: document.querySelector('.fc-name').textContent, img: document.querySelector('.fc-img').src.slice(0, 22) }; });
  check('carte de prise : nom et portrait', U4.shown && U4.name.length > 3 && /data:image/.test(U4.img), U4); await shot('fishing-catch.png');
  // le cadre dans la maison, avec chant
  await E(() => { const I = Iles, g = T.g, p = g.local; g.travelPlayers([p], 'h:1'); T.step(2, {}); const w = g.state.world; let t = null; for (let ty = 0; ty < w.H && !t; ty++) for (let tx = 0; tx < w.W; tx++) if (w.isLand(tx, ty) && w.hwallAt(tx, ty - 1) && !w.structureAt(tx, ty) && w.isLand(tx + 2, ty)) { t = { tx, ty }; break; }
    const o = w.addStructure('frame', t.tx, t.ty, { fish: I.FISH.id(2007, 5) }); w.addStructure('frame', t.tx + 2, t.ty, { fish: I.FISH.id(1011, 2) }); p.x = o.x + 16; p.y = o.y + 18; I.fishing.songs[o.id] = performance.now() / 1000 + 30; });
  await E(() => { Iles.fishing.songs; document.querySelectorAll('.fish-card').forEach(c => c.classList.add('hidden')); document.querySelectorAll('.fish-ui').forEach(c => c.classList.add('hidden')); });
  await wait(700); await page.screenshot({ path: path.join(OUT, 'frame-house.png'), clip: { x: 380, y: 120, width: 560, height: 420 } });
  const vis = await E(() => document.querySelector('canvas#game') ? true : false); check('capture du cadre dans la maison', vis);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
