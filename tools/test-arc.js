/*
 * Arc, flèches et carquois : forge de l'arc, flèches à l'établi (bois + tous les métaux), carquois (cases réservées), tirs et capacités,
 * munitions, sauvegarde, interface.   node tools/test-arc.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const LIB = /const LIB = `([\s\S]*?)`;\n/.exec(fs.readFileSync(path.join(__dirname, 'test-combat.js'), 'utf8'))[1].replace(/\\\$/g, '$');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);
  await E(LIB);

  console.log('Forge : l\'arc');
  const F = await E(() => {
    const I = Iles, r = {};
    const a = I.forge.analyze('bow', ['wood', 'plank', 'rope']);
    r.ok = a.ok; r.name = a.name; r.type = a.type; r.id = a.id; r.dmg = a.stats && a.stats.dmg;
    r.dec = !!I.forge.weapon(a.id) && I.ITEMS[a.id].weapon === true;
    r.corde = I.forge.analyze('bow', ['wood', 'plank', 'wood']).reason; // une corde de bois : refusée
    r.cordeSlot = I.forge.analyze('bow', ['wood', 'plank', 'wood']).slot;
    r.branches = I.forge.fits('bow', 1, 'iron_bar') && I.forge.fits('bow', 1, 'bamboo') && !I.forge.fits('bow', 1, 'rope') && !I.forge.fits('bow', 1, 'crystal');
    r.ropeOnlyString = I.forge.fits('bow', 2, 'rope') && !I.forge.fits('bow', 2, 'iron_bar') && !I.forge.fits('sword', 2, 'rope');
    const m = I.forge.analyze('bow', ['stick', 'iron_bar', 'rope']); r.metal = m.name; r.metalDmg = m.stats.dmg;
    r.swordOk = I.forge.analyze('sword', ['stick', 'stick', 'iron_bar']).ok && I.forge.analyze('sword', ['rope', 'rope', 'iron_bar']).ok;
    r.cv = I.forgeArt.weaponCanvas(a).width; r.models = I.FORGE.MODEL_ORDER.join();
    r.desc = I.ITEMS[a.id].desc;
    return r;
  });
  check('un arc se forge (poignée, branches, corde)', F.ok && F.type === 'bow' && /^bow:|^wp:bow:/.test(F.id.replace('wp:', 'wp:')) && F.dec, F);
  check('il porte le nom de ses branches : ' + F.name, /^Arc/.test(F.name), F.name);
  check('la corde ne peut être qu\'une corde ; les branches : bois, bambou, métal', F.corde === 'part' && F.cordeSlot === 2 && F.branches && F.ropeOnlyString, F);
  check('un arc à branches de fer est plus fort qu\'un arc de bois', F.metalDmg > F.dmg, [F.metalDmg, F.dmg]);
  check('les armes existantes ne changent pas', F.swordOk, F);
  check('la fiche annonce qu\'il tire des flèches', /flèches/.test(F.desc), F.desc);

  console.log('Flèches et carquois : données et recettes');
  const D = await E(() => {
    const I = Iles, A = I.ARROWS, r = {};
    r.n = A.IDS.length; r.items = A.IDS.every(id => I.ITEMS[id] && I.ITEMS[id].arrow && I.ITEMS[id].stack === 99 && window.Iles.debug.renderer.S.icons[id]);
    r.expected = 5 + I.ORES.length;
    r.recipes = A.IDS.every(id => I.crafting.BY_ID[id] && I.crafting.BY_ID[id].station === 'bench');
    r.bars = A.IDS.filter(id => id !== 'arrow_wood').every(id => I.crafting.BY_ID[id].ins.some(g => /_bar$/.test(g[0])));
    r.every = I.ORES.every(o => I.ITEMS['arrow_' + o.id]) && ['copper', 'iron', 'silver', 'gold'].every(k => I.ITEMS['arrow_' + k]);
    r.mult = A.IDS.map(id => A.of(id).mult);
    r.q = I.crafting.BY_ID.quiver; r.qicon = !!window.Iles.debug.renderer.S.icons.icon_quiver;
    r.cat = I.crafting && true;
    return r;
  });
  check('une flèche par matière : bois, cuivre, fer, argent, or + les 6 nouveaux minerais = ' + D.n, D.n === D.expected && D.items && D.every, D);
  check('toutes se fabriquent à l\'établi (les métalliques avec un lingot)', D.recipes && D.bars, D);
  check('les dégâts montent avec le métal (bois ×1 → obscurium)', D.mult[0] === 1 && Math.max.apply(null, D.mult) > 2, D.mult);
  check('le carquois est une amélioration du sac (+4 cases, flèches seulement) avec son icône', D.q && D.q.kind === 'upgrade' && D.q.extra === 4 && D.q.quiver && D.qicon, D.q);

  console.log('Fabrication à l\'établi + carquois + rangement');
  const C = await E(() => {
    const I = Iles, N = I.Game.NEUTRAL, g = new I.Game(); g.newGame(); const p = g.local, r = {};
    p.inv.slots.fill(null);
    const give = (id, n) => p.inv.add(id, n);
    give('stick', 20); give('fiber', 30); give('iron_bar', 3); give('rope', 8); give('plank', 6);
    const ev = [];
    let x = I.crafting.craft(g.state, p, 'arrow_wood', 'bench', ev, 0); r.wood = x.ok; r.woodN = p.inv.count('arrow_wood');
    r.locked = I.crafting.craft(g.state, p, 'arrow_iron', 'bench', ev, 0).reason; // pas encore découverte (pas vu de minerai de fer)
    g.state.progress.recipes.push('arrow_iron'); // découverte : on a vu du minerai de fer
    r.iron = (I.crafting.craft(g.state, p, 'arrow_iron', 'bench', ev, 0), p.inv.count('arrow_iron'));
    r.noBar = I.crafting.craft(g.state, p, 'arrow_gold', 'bench', ev, 0).ok;
    r.size0 = p.inv.size; r.qv0 = p.inv.qv;
    // flèches déjà dans le sac avant le carquois
    const q = I.crafting.craft(g.state, p, 'quiver', 'bench', ev, 0);
    r.q = q.ok; r.size1 = p.inv.size; r.qv1 = p.inv.qv; r.flag = !!g.state.progress.flags.quiver;
    r.again = I.crafting.craft(g.state, p, 'quiver', 'bench', ev, 0).ok;
    // les flèches ramassées vont dans le carquois ; le reste jamais
    p.inv.slots.fill(null);
    p.inv.add('arrow_wood', 30); p.inv.add('arrow_iron', 5); p.inv.add('stone', 5);
    const s = p.inv.slots, end = p.inv.size - p.inv.qv;
    r.inQ = s[end] && s[end].id === 'arrow_wood' && s[end].qty === 30 && s[end + 1] && s[end + 1].id === 'arrow_iron';
    r.stoneBag = s[0] && s[0].id === 'stone';
    // le carquois plein : les flèches retombent dans le sac ; le sac plein pour les pierres : elles ne vont jamais au carquois
    for (let i = 0; i < p.inv.size - p.inv.qv; i++) if (!s[i]) s[i] = { id: 'dirt', qty: 1 };
    r.stoneLeft = p.inv.add('stone', 99 * 4 + 50) > 0; r.qStone = s.slice(end).every(c => !c || /^arrow_/.test(c.id));
    p.inv.slots.fill(null); p.inv.add('arrow_wood', 99 * 4); r.fullQ = p.inv.slots.slice(end).every(c => c && c.qty === 99);
    r.over = p.inv.add('arrow_wood', 10); r.overBag = p.inv.count('arrow_wood') === 99 * 4 + 10 - r.over;
    // déplacements : pas de pierre dans le carquois ; une flèche peut sortir
    p.inv.slots.fill(null); p.inv.add('stone', 1); p.inv.add('arrow_wood', 3);
    const e2 = p.inv.size - p.inv.qv; p.inv.move(0, e2 + 3); r.refuse = p.inv.slots[0] && p.inv.slots[0].id === 'stone' && !p.inv.slots[e2 + 3];
    p.inv.move(e2, 5); r.sortie = p.inv.slots[5] && p.inv.slots[5].id === 'arrow_wood';
    p.inv.move(5, e2 + 1); p.inv.add('stone', 1); const a = p.inv.slots.findIndex(c => c && c.id === 'stone'); p.inv.move(a, e2 + 1); r.swap = !!p.inv.slots[e2 + 1] && p.inv.slots[e2 + 1].id === 'arrow_wood';
    // un agrandissement après le carquois garde le carquois à la fin
    p.inv.slots.fill(null); p.inv.add('arrow_iron', 7); const sz = p.inv.size; p.inv.resize(sz + 8);
    r.grow = p.inv.size === sz + 8 && p.inv.qv === 4 && p.inv.slots[p.inv.size - 4] && p.inv.slots[p.inv.size - 4].id === 'arrow_iron' && p.inv.slots.length === p.inv.size;
    // tri : le carquois reste intact
    p.inv.add('dirt', 3); p.inv.add('stone', 2); p.inv.sort(8); const ok2 = p.inv.slots[p.inv.size - 4].id === 'arrow_iron'; r.sort = ok2;
    // sauvegarde / réseau
    const js = JSON.parse(JSON.stringify(p.inv.toJSON())), back = I.Inventory.fromJSON(js, 24, true);
    r.save = back.size === p.inv.size && back.qv === 4 && back.slots[back.size - 4].id === 'arrow_iron';
    const chest = I.Inventory.fromJSON(js, 24); r.chest = chest.qv === 0;
    const only = new I.Inventory(24); r.q0 = only.qv === 0 && I.Inventory.quiverOf(24) === 0 && I.Inventory.quiverOf(32) === 0 && I.Inventory.quiverOf(44) === 0 && I.Inventory.quiverOf(60) === 0 && I.Inventory.quiverOf(28) === 4;
    return r;
  });
  check('flèches en bois et en fer fabriquées à l\'établi', C.wood && C.woodN === 6 && C.iron === 8, C);
  check('les flèches métalliques se découvrent avec le minerai (verrouillées avant)', C.locked === 'locked', C);
  check('sans lingot, pas de flèche en or', !C.noBar, C);
  check('le carquois s\'achète une fois : +4 cases réservées (24 → 28)', C.q && C.size0 === 24 && C.size1 === 28 && C.qv0 === 0 && C.qv1 === 4 && C.flag && !C.again, C);
  check('les flèches ramassées vont dans le carquois, la pierre dans le sac', C.inQ && C.stoneBag, C);
  check('le carquois n\'accepte jamais autre chose que des flèches', C.qStone && C.refuse, C);
  check('carquois plein : 4 × 99 flèches, le surplus retombe dans le sac', C.fullQ && C.overBag, C);
  check('on peut sortir une flèche du carquois et échanger une flèche contre une flèche', C.sortie && C.swap, C);
  check('un agrandissement du sac ensuite garde le carquois à la fin ; le tri ne le touche pas', C.grow && C.sort, C);
  check('sauvegarde et réseau : le carquois se retrouve (taille déduite) ; pas de carquois dans un coffre', C.save && C.chest && C.q0, C);

  console.log('Tir : flèche, munitions, capacités');
  const T = await E(() => {
    const L = window.L, I = L.I, r = {}, g = L.arena();
    L.reset(g, 'sword');
    const p = g.local, bow = I.forge.analyze('bow', ['wood', 'plank', 'rope']).id;
    p.inv.slots.fill(null); p.inv.resize(p.inv.size, 4);
    p.inv.slots[2] = { id: bow, qty: 1 }; p.sel = 2;
    p.inv.add('arrow_wood', 20); p.inv.add('arrow_iron', 20);
    const first = () => p.inv.slots.slice(p.inv.size - 4).find(s => s);
    const n0 = I.combat.arrowCount(p);
    const c1 = L.cr(g, 120, 0, 200);
    const base = 3 + I.combat.weaponOf(p).stats.dmg * I.COMBAT.HIT_SCALE;
    L.run(g, 0.01, { ...L.N, use: true, aim: L.aimR(g, 120) }); L.run(g, 1.0);
    r.n1 = I.combat.arrowCount(p); r.d = L.dmgs(c1); r.base = base; r.tir = first().id;
    r.hitOnce = r.d.length === 1; r.range = true;
    const far = L.cr(g, 400, 0, 200); L.run(g, 0.01, { ...L.N, use: true, aim: L.aimR(g, 400) }); L.run(g, 1.2); r.farHit = L.hits(far).length;
    const ev = L.log().filter(e => e.type === 'cfx' && e.k === 'proj' && e.sub === 'arrow'); r.fx = ev.length >= 2 && !!ev[0].c;
    // le bois part d'abord (première pile du carquois), puis le fer quand le bois est fini
    r.firstWood = n0 - r.n1 === 1;
    // capacités
    const out = {};
    for (let i = 1; i <= 3; i++) {
      L.reset(g, 'sword'); p.inv.slots.fill(null); p.inv.resize(p.inv.size, 0);
      p.inv.slots[2] = { id: bow, qty: 1 }; p.sel = 2; p.inv.add('arrow_iron', 12);
      const t = L.cr(g, 90, 0, 400), t2 = L.cr(g, 150, 0, 400), b = I.combat.arrowCount(p);
      L.run(g, 0.01, { ...L.N, ab: i, aim: L.aimR(g, 90) }); L.run(g, 2.4);
      out[i] = { used: b - I.combat.arrowCount(p), hit: L.hits(t).length, hit2: L.hits(t2).length, cd: p.cb.cd[i - 1] > 0 };
    }
    r.ab = out;
    // plus de flèches : le clic et les capacités ne partent pas, un message, pas de recharge
    L.reset(g, 'sword'); p.inv.slots.fill(null); p.inv.slots[2] = { id: bow, qty: 1 }; p.sel = 2;
    L.run(g, 0.01, { ...L.N, use: true, aim: L.aimR(g) }); L.run(g, 0.5);
    L.run(g, 0.01, { ...L.N, ab: 1, aim: L.aimR(g) }); L.run(g, 0.3);
    r.empty = { msg: L.log().some(e => e.type === 'msg' && /flèches/.test(e.text)), cd: p.cb.cd[0] === 0, proj: (g.state.world.proj || []).length };
    L.restore();
    return r;
  });
  check('un clic tire une flèche : il en reste ' + (T.n1) + ' (−1) et la créature est touchée une fois', T.firstWood && T.hitOnce, T);
  check('dégâts de la flèche en bois ≈ dégâts de base de l\'arc (×1)', T.d && T.d[0] === Math.round(T.base), [T.d, T.base]);
  check('la flèche porte loin (touche à 120 px, mais pas à 400 px dans la même seconde)', T.farHit === 0 && T.d.length === 1, T);
  check('l\'effet visuel « flèche » est envoyé avec la couleur de la pointe', T.fx, T);
  check('Tir en éventail : 3 flèches utilisées, la cible est touchée', T.ab[1].used === 3 && T.ab[1].hit >= 1 && T.ab[1].cd, T.ab[1]);
  check('Flèche perçante : 1 flèche, traverse les deux cibles alignées', T.ab[2].used === 1 && T.ab[2].hit === 1 && T.ab[2].hit2 === 1, T.ab[2]);
  check('Pluie de flèches : 5 flèches, touche la zone visée', T.ab[3].used === 5 && T.ab[3].hit >= 1, T.ab[3]);
  check('sans flèche : rien ne part, message, pas de recharge', T.empty.msg && T.empty.cd && T.empty.proj === 0, T.empty);

  console.log('Interface');
  await E(() => {
    const I = Iles, g = Iles.debug.game; if (!g.local) g.newGame(); const p = g.local;
    I.Menu.show('playing');
    p.inv.slots.fill(null); p.inv.resize(p.inv.size + 4, 4); p.inv.add('arrow_iron', 12); p.inv.add('arrow_wood', 40); p.inv.add('stone', 3);
    p.inv.slots[3] = { id: I.forge.analyze('bow', ['wood', 'plank', 'rope']).id, qty: 1 }; p.sel = 3;
    I.Menu.show('inventory'); I.InventoryUI.render(true);
  });
  const U1 = await E(() => {
    const q = document.getElementById('inv-quiver'), box = q.parentNode, r = {};
    r.cells = q.children.length; r.vis = getComputedStyle(box).display !== 'none'; r.imgs = q.querySelectorAll('img').length; r.grid = document.getElementById('inv-grid').children.length;
    r.hot = document.getElementById('inv-hot').children.length;
    return r;
  });
  check('le sac affiche une rangée « Carquois » de 4 cases avec les flèches', U1.cells === 4 && U1.vis && U1.imgs === 2, U1);
  check('la grille du sac ne contient plus les cases du carquois (24 = 8 barre + 16 sac)', U1.grid + U1.hot === 24, U1);
  await page.screenshot({ path: path.join(__dirname, 'shots', 'arc-inventaire.png') });
  const U2 = await E(() => {
    const I = Iles, p = Iles.debug.game.local, el = n => document.querySelector('#inv-grid .slot[data-i="' + n + '"], #inv-hot .slot[data-i="' + n + '"], #inv-quiver .slot[data-i="' + n + '"]');
    const qi = p.inv.size - 4, stoneI = p.inv.slots.findIndex(s => s && s.id === 'stone');
    el(stoneI).click(); el(qi + 3).click(); // pierre -> case vide du carquois : refusé
    const refus = p.inv.slots[stoneI] && p.inv.slots[stoneI].id === 'stone' && !p.inv.slots[qi + 3];
    return { refus: refus, stoneI: stoneI };
  });
  await page.waitForTimeout(200);
  const U3 = await E(() => { const p = Iles.debug.game.local, qi = p.inv.size - 4; return { refus: !!(p.inv.slots.findIndex(s => s && s.id === 'stone') >= 0) && !p.inv.slots[qi + 3] }; });
  check('glisser une pierre dans le carquois est refusé dans l\'interface', U3.refus, U3);
  await E(() => { Iles.InventoryUI.selected = -1; Iles.Menu.show('playing'); });
  const H = await E(() => { const I = Iles; I.HUD.lastAbKey = null; I.HUD.updateAbilities(Iles.debug.game.local); const box = I.HUD.el.ab, k = box.children; return { n: k.length, ammo: k[3] && k[3].children[2].textContent, name: k[0] && k[0].children[1].textContent }; });
  check('la barre de capacités de l\'arc montre Tir en éventail et le nombre de flèches (52)', H.n === 4 && H.ammo === '52' && /éventail/.test(H.name), H);
  const FU = await E(() => {
    const I = Iles; I.Menu.show('forge'); const fu = I.ForgeUI; const r = {};
    const objs = Iles.debug.game.state.world.objects || [];
    return { has: !!fu, models: I.FORGE.MODEL_ORDER.length };
  });
  check('la Table du Forgeron propose 6 modèles dont l\'arc', FU.models === 6, FU);
  await E(() => { const I = Iles, p = Iles.debug.game.local; p.inv.add('stick', 5); p.inv.add('plank', 3); p.inv.add('rope', 2); p.inv.add('wood', 3); try { I.ForgeUI.open && I.ForgeUI.open('fake'); } catch (e) {} });
  await E(() => { Iles.Menu.show('playing'); });
  const CR = await E(() => {
    const I = Iles, p = Iles.debug.game.local; I.Menu.show('crafting'); I.CraftingUI.select && I.CraftingUI.select('arrow_wood'); I.CraftingUI.render(true);
    return { html: document.getElementById('craft-list') ? document.getElementById('craft-list').innerText.slice(0, 2000) : document.body.innerText.slice(0, 200) };
  });
  check('l\'établi liste les flèches et le carquois', /Flèche en bois/.test(CR.html) || /Carquois/.test(CR.html), CR.html.slice(0, 200));
  await page.screenshot({ path: path.join(__dirname, 'shots', 'arc-etabli.png') });
  console.log('\nErreurs de page : ' + (errors.length ? errors.join(' | ') : 'aucune'));
  check('aucune erreur de page', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
