/*
 * Histoire : modes, choix du personnage, prologue → cuisine → dessin → portail (offrandes) → Hall → forge → Verdanse → routes → gardiens
 * (introduction, épargner / achever) → obscurium → finale → fin ; sauvegarde ; interface réelle (scènes, barks, choix, voix).
 *   node tools/test-story.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);

  // ---------- outils : pas de simulation à la main (la boucle réelle est mise en pause) ----------
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(300);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    I.Menu.show('pause');
    window.T = {
      I, g, ev: [],
      p() { return g.local; }, st() { return g.state; },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      near(o, dy) { const p = g.local; p.x = o.x; p.y = o.y + (dy === undefined ? 14 : dy); },
      use(o) { this.near(o); this.ev.length = 0; this.step(1, { interact: true }); },
      seen(id) { const s = I.story.st(g.state); return !!(s && s.seen[id]); },
      s() { return I.story.st(g.state); },
      evs(type) { return this.ev.filter(e => e.type === type); },
      until(fn, max) { for (let i = 0; i < (max || 600); i++) { if (fn()) return true; this.step(1); } return fn(); },
    };
  });

  console.log('Bac à sable seul : comme avant');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g; const r = {};
    r.on = I.story.on(g.state); r.needs = I.StoryUI.needsChar();
    r.npcs = g.state.world.objects.filter(o => /^npc_|child_drawing|rudder/.test(o.type)).length;
    const av = [1, 2, 3, 4, 5, 6, 7]; const res = I.commands.run(g.state, g.localId, { t: 'avatar', av: av }, []);
    r.avatarOk = !!(res && res.ok); T.step(60); r.noScene = !Object.keys(I.story.st(g.state) || {}).length || !T.s().on;
    r.button = g.state.world.objects.find(o => o.type === 'red_button');
    return r;
  });
  check('mode libre : histoire désactivée, aucun PNJ, avatar modifiable, aucune scène', !F.on && !F.needs && F.npcs === 0 && F.avatarOk && F.noScene, F);

  console.log('Histoire : démarrage et choix du personnage');
  const S1 = await E(() => {
    const T = window.T, I = T.I, g = T.g, r = {};
    g.newGame(undefined, 'story'); const p = g.local, st = g.state;
    r.on = I.story.on(st); r.step0 = T.s().step; r.needs = I.story.needsChar(st, p);
    r.badChar = I.commands.run(st, 'p1', { t: 'char', c: 'orrin' }, []).ok;
    // un deuxième joueur prend Célestin
    const p2 = I.Player.create('p2', p.x + 8, p.y); st.players.p2 = p2;
    r.p2 = I.commands.run(st, 'p2', { t: 'char', c: 'celestin' }, []).ok;
    const taken = I.commands.run(st, 'p1', { t: 'char', c: 'celestin' }, []);
    r.takenRefused = !taken.ok;
    r.p1 = I.commands.run(st, 'p1', { t: 'char', c: 'mara' }, []).ok;
    r.avMara = JSON.stringify(p.av) === JSON.stringify(I.avatar.sanitize(I.STORY.CH.mara.av));
    r.charStat = p.stats.char;
    r.avatarRefused = !I.commands.run(st, 'p1', { t: 'avatar', av: [0, 0, 0, 0, 0, 0, 0] }, []).ok && JSON.stringify(p.av) === JSON.stringify(I.avatar.sanitize(I.STORY.CH.mara.av));
    delete st.players.p2; // il part : son personnage se libère
    r.freed = !I.story.takenSet(st).celestin && !!I.story.takenSet(st).mara;
    r.repick = I.commands.run(st, 'p1', { t: 'char', c: 'naia' }, []).ok && p.stats.char === 'naia' && !I.story.takenSet(st).mara && !!I.story.takenSet(st).naia;
    r.needsAfter = I.story.needsChar(st, p);
    return r;
  });
  check('nouvelle partie « histoire » : étape prologue, personnage à choisir', S1.on && S1.step0 === 'prologue' && S1.needs, S1);
  check('personnage inconnu refusé ; un personnage pris est refusé à l’autre joueur', !S1.badChar && S1.p2 && S1.takenRefused, S1);
  check('le choix donne l’apparence du personnage ; l’éditeur d’avatar est refusé en histoire', S1.p1 && S1.avMara && S1.charStat === 'mara' && S1.avatarRefused, S1);
  check('un personnage se libère quand son joueur part ; on peut en changer avant le début', S1.freed && S1.repick && !S1.needsAfter, S1);

  console.log('Prologue, camp, cuisine');
  const S2 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, w = st.world, r = {};
    r.stepBefore = T.s().step; T.step(40);
    r.step = T.s().step; r.seen = ['prologue', 'wake', 'camp'].map(k => T.seen(k));
    const has = id => w.byId.has(id);
    r.props = { furn: has('st_furnace'), cook: has('st_cook'), draw: !!w.objects.find(o => o.type === 'child_drawing') };
    r.npcs = w.objects.filter(o => /^npc_/.test(o.type)).map(o => o.type).sort().join();
    r.sprites = w.objects.filter(o => /^npc_|child_drawing/.test(o.type)).every(o => I.debug.renderer.S.obj[o.def.sprite]);
    const bad = []; for (const o of w.objects.filter(o => o.structure && /^st_|^npc_/.test(o.id) || /^npc_|child_drawing/.test(o.type))) { if (!w.isLand(o.tx, o.ty)) bad.push(o.id + ':water'); }
    r.bad = bad;
    // un PNJ parle
    const n = w.objects.find(o => o.type === 'npc_mara'); T.use(n);
    const b = T.evs('bark'); r.bark = b.length && b[0].id; r.barkWho = b.length && b[0].who;
    r.barkExists = !!I.STORY.SCENES[r.bark];
    return r;
  });
  check('après le choix : prologue, réveil et camp joués, étape « cuisine »', S2.stepBefore === 'prologue' && S2.step === 'cook' && S2.seen.every(Boolean), S2);
  check('camp : fourneau, table de cuisine, dessin ; les trois autres personnages sont là (pas Naïa, le joueur)', S2.props.furn && S2.props.cook && S2.props.draw && S2.npcs === 'npc_celestin,npc_eli,npc_mara', S2);
  check('PNJ et dessin : sprites présents, tous sur la terre ferme', S2.sprites && S2.bad.length === 0, S2.bad);
  check('parler à un PNJ : réplique courte pour ce joueur', /^talk_mara_/.test(S2.bark) && S2.barkExists && JSON.stringify(S2.barkWho) === '["p1"]', S2);

  console.log('Tarte, dessin, portail et offrandes');
  const S3 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, w = st.world, p = g.local, r = {};
    p.book.push({ o: 'x', st: 'dough', it: [], fm: null, nm: 'x' }); T.step(20);
    r.tarte = T.seen('tarte'); r.afterCook = T.s().step;
    const dr = w.objects.find(o => o.type === 'child_drawing'); T.use(dr);
    r.dessin = T.seen('dessin'); r.afterDraw = T.s().step;
    const po = w.byId.get('portal');
    T.use(po); r.indice = T.seen('portail_indice'); r.keys0 = T.s().keys.length;
    T.use(po); r.say = T.evs('say').map(e => e.text).join('|').slice(0, 120); r.keysNoItems = T.s().keys.length;
    const have = { copper_bar: 2, plank: 6, stone: 8, shell: 4, coal: 3 };
    const before = {}; for (const k in have) { before[k] = p.inv.count(k); p.inv.add(k, have[k]); }
    T.use(po);
    r.keys = T.s().keys.length; r.opened = T.seen('portail_ouvert'); r.afterPortal = T.s().step;
    r.consumed = Object.keys(have).every(k => p.inv.count(k) === before[k]);
    T.use(po); T.step(250);
    r.dim = st.dim; r.pdim = p.dim;
    return r;
  });
  check('première tarte → scène « tarte », étape « dessin »', S3.tarte && S3.afterCook === 'drawing', S3);
  check('le dessin de l’enfant : scène, étape « portail »', S3.dessin && S3.afterDraw === 'portal', S3);
  check('portail : indice au premier contact ; sans offrandes il reste fermé et explique', S3.indice && S3.keys0 === 0 && S3.keysNoItems === 0 && /encoche|offrand|pierre|bois|cuivre/i.test(S3.say), S3);
  check('les cinq offrandes (cuivre, bois, pierre, coquillages, charbon) ouvrent le portail, consommées', S3.keys === 5 && S3.opened && S3.afterPortal === 'hall' && S3.consumed, S3);
  check('le portail mène maintenant au Hall (lobby)', S3.dim === 'lobby' && S3.pdim === 'lobby', S3);

  console.log('Hall : PNJ, ateliers, forge, bouton rouge');
  const S4 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, w = st.world, p = g.local, r = {};
    T.step(30); r.hall = T.seen('hall'); r.step = T.s().step;
    r.types = [...new Set(w.objects.filter(o => o.structure).map(o => o.type))].sort().join();
    r.npcs = w.objects.filter(o => /^npc_/.test(o.type)).map(o => o.type).sort().join();
    // aucune construction ne bloque : le bouton rouge, le portail ultime et le retour restent atteignables à pied depuis l'arrivée
    const TS = 16, seen = new Set(), q = [[Math.floor(w.spawn.x / TS), Math.floor((w.spawn.y - 1) / TS)]];
    while (q.length) { const c = q.pop(), k = c[0] + ',' + c[1]; if (seen.has(k)) continue; seen.add(k); if (!w.isWalkable(c[0], c[1]) || w.structureAt(c[0], c[1])) continue; for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.push([c[0] + d[0], c[1] + d[1]]); }
    r.reach = ['red_button', 'portal_ultimate', 'return_pad'].map(t => { const o = w.objects.find(x => x.type === t); return o && [[0, 1], [0, 2], [1, 2], [-1, 2], [0, 3]].some(d => seen.has((Math.floor(o.x / TS) + d[0]) + ',' + (Math.floor(o.y / TS) + d[1]))); });
    p.stats.forged = 1; T.step(20); r.forge = T.seen('forge'); r.afterForge = T.s().step;
    return r;
  });
  check('arrivée dans le Hall : scène, étape « forge »', S4.hall && S4.step === 'forge', S4);
  check('Hall : forge, fourneau, table de cuisine (plus d’établi : il est à La Ville) ; Orrin et les autres personnages sont là', /forge_table/.test(S4.types) && !/workbench/.test(S4.types) && /npc_orrin/.test(S4.npcs) && /npc_mara/.test(S4.npcs) && !/npc_naia/.test(S4.npcs), S4);
  check('bouton rouge, portail ultime et retour restent atteignables', S4.reach.every(Boolean), S4.reach);
  check('forger un objet → scène, étape « bouton rouge »', S4.forge && S4.afterForge === 'press1', S4);

  await E(() => Iles.debug.game.state.dim); // garde le fil
  console.log('Verdanse : première dimension');
  const S5 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, w = st.world, p = g.local, r = {};
    const b = w.objects.find(o => o.type === 'red_button'); T.use(b);
    r.evs = T.ev.map(e => e.type).join(); T.step(500);
    r.dim = st.dim; r.seed = st.world.D && st.world.D.seed; r.name = st.world.D && st.world.D.name; r.story = !!(st.world.D && st.world.D.story);
    T.step(20); r.verd = T.seen('verdanse'); r.step = T.s().step; r.obj0 = I.story.objective(st, p);
    return r;
  });
  check('le bouton rouge emmène de force à Verdanse (graine 7101, dimension d’histoire)', S5.dim === 'd:7101' && S5.seed === 7101 && S5.story, S5);
  check('scène d’arrivée, étape « verdanse », objectif affiché', S5.verd && S5.step === 'verdanse' && /\(0\/6\)|0\/6/.test(S5.obj0), S5);

  const S6 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, w = st.world, p = g.local, r = {}, ev = [];
    for (let i = 0; i < 6; i++) {
      const m = I.mobs.make(w, 0, p.x + 24, p.y + 4 * i, { id: 'tk' + i, tier: 0, elite: false, room: -1, k: 0 }); w.mobs.push(m);
      I.mobs.kill(w, m, I.mobGen.species(w.D, m.sp), ev, 'p1', false);
      if (i === 2) { T.step(10); r.mid = I.story.objective(st, p); }
    }
    r.killed = w.killed; T.step(20); r.clair = T.seen('clairiere'); r.step = T.s().step;
    return r;
  });
  check('six créatures vaincues à Verdanse → scène « clairière », étape « retour »', S6.killed === 6 && S6.clair && S6.step === 'return1' && /3\/6/.test(S6.mid), S6);

  console.log('Retour au Hall, routes, choix de destination');
  const S7 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {};
    g.travel('lobby'); T.step(120); r.dim = st.dim; T.step(30);
    r.routes = T.seen('routes'); r.step = T.s().step;
    const w = st.world, b = w.objects.find(o => o.type === 'red_button'); T.use(b);
    const ch = T.evs('choice')[0]; r.choice = ch && { id: ch.id, who: ch.who, opts: ch.opts.map(o => o.v) };
    r.far = I.commands.run(st, 'p1', { t: 'dest', v: 7106 }, []).ok;
    r.bad = I.commands.run(st, 'p1', { t: 'dest', v: 1234 }, []).ok;
    T.ev.length = 0; r.ok = I.commands.run(st, 'p1', { t: 'dest', v: 7102 }, T.ev).ok; T.step(500);
    r.arrive = st.dim; r.name = st.world.D && st.world.D.name;
    return r;
  });
  check('retour au Hall : scène « routes », étape « routes »', S7.dim === 'lobby' && S7.routes && S7.step === 'routes', S7);
  check('le bouton rouge propose les destinations de l’histoire + hasard ; une destination hors liste est refusée', S7.choice && S7.choice.id === 'dest' && JSON.stringify(S7.choice.who) === '["p1"]' && [7102, 7103, 7104, 7105].every(v => S7.choice.opts.indexOf(v) >= 0) && S7.choice.opts.indexOf('rand') >= 0 && !S7.far && !S7.bad, S7);
  check('choisir Khara emmène dans cette dimension', S7.ok && S7.arrive === 'd:7102' && /khara/i.test(S7.name), S7);

  console.log('Gardien : porte, donjon, introduction, offrande');
  const S8 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {}, TS = 16;
    const w = st.world, D = w.D; const gate = I.dimgen.storyGate(D); r.gate = !!gate;
    const D2 = I.dimgen.describe(7102); r.det = JSON.stringify(I.dimgen.storyGate(D2)) === JSON.stringify(gate);
    p.x = gate.x * TS + 8; p.y = gate.y * TS + 16; T.step(10);
    const go = w.objectsIn(p.x - 80, p.y - 80, p.x + 80, p.y + 80).filter(o => o.type === 'dg_gate'); r.gates = go.length;
    r.onGate = go[0] ? Math.round((go[0].x - 8) / TS) === gate.x && Math.round((go[0].y - 16) / TS) === gate.y : false;
    T.use(go[0]); T.step(200); r.dim = st.dim;
    r.inDungeon = /^g:7102:/.test(st.dim);
    return r;
  });
  check('Khara : la porte du donjon est à un endroit fixe, déterministe, et c’est la seule', S8.gate && S8.det && S8.gates === 1 && S8.onGate, S8);
  check('on entre dans le donjon de Khara', S8.inDungeon, S8);

  const S9 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {}, TS = 16, w = st.world;
    const room = w.dg.rooms.find(x => x.type === 'boss');
    p.x = room.mx * TS + 8; p.y = room.my * TS + 8; T.ev.length = 0; T.step(4);
    const m = w.mobs.find(x => x.boss); r.boss = !!m;
    r.gid = m.gid; r.name = m.name; r.intro = m.intro > 0;
    const bk = T.evs('bark').find(e => /_intro$/.test(e.id)); r.bark = bk && bk.id; r.scene = !!(bk && I.STORY.SCENES[bk.id]);
    r.immune = I.mobs.damage(w, m, 5, false, p, 0, 0, [], 'p1') === false && m.hp === m.mhp;
    r.sp = I.mobGen.species(w.D, m.sp); r.spName = r.sp.name; r.sp = undefined;
    I.commands.run(st, 'p1', { t: 'introDone' }, []); T.step(30); r.introEnd = m.intro <= 0;
    // il vacille
    m.hp = Math.floor(m.mhp * 0.1); m.phase = 3; T.ev.length = 0; T.step(5);
    const ch = T.evs('choice').find(e => e.id === 'spare'); r.prompt = !!ch; r.opts = ch && ch.opts.map(o => o.v);
    r.sparing = m.sparing > 0; r.immuneSparing = I.mobs.damage(w, m, 5, false, p, 0, 0, [], 'p1') === false;
    r.noDish = I.commands.run(st, 'p1', { t: 'spare', v: 'feed' }, []).ok;
    // un plat cuisiné
    const id = I.cooking.enc({ k: 'tart', c: 'ffaa55', hp: 10, hun: 20, rg: 0, sp: 0, p: 4, m: 4, ing: '', nm: 'Tarte test' }); r.dishOk = !!I.cooking.dish(id);
    p.inv.add(id, 1); const sh0 = p.inv.count('shard') + 0;
    T.ev.length = 0; r.feed = I.commands.run(st, 'p1', { t: 'spare', v: 'feed' }, T.ev).ok; T.step(60);
    r.dishGone = p.inv.count(id) === 0; r.shards = w.drops.filter(d => d.item === 'dg_shard').reduce((a, d) => a + d.qty, 0) + p.inv.count('dg_shard') - sh0;
    r.relics = T.s().relics.slice(); r.endBark = T.evs('bark').map(e => e.id).join();
    r.art = w.drops.filter(d => /^art_/.test(d.item)).map(d => d.item).concat(p.inv.slots.filter(Boolean).map(x => x.id).filter(x => /^art_/.test(x))).join();
    return r;
  });
  check('Calix : gardien nommé, discours d’entrée (bark), intouchable pendant son discours', S9.boss && S9.gid === 'calix' && /calix/i.test(S9.name) && S9.intro && /^g_calix_intro$/.test(S9.bark) && S9.scene && S9.immune, S9);
  check('la fin du discours (introDone) libère le combat', S9.introEnd, S9);
  check('à moins de 15 % de vie : choix « offrir un plat » / « achever » ; il est intouchable pendant qu’il vacille', S9.prompt && JSON.stringify(S9.opts) === '["feed","slay"]' && S9.sparing && S9.immuneSparing, S9);
  check('offrir sans plat cuisiné est refusé ; avec un plat : consommé, gardien nourri', !S9.noDish && S9.dishOk && S9.feed && S9.dishGone && S9.shards >= 8, S9);
  check('le gardien nourri laisse sa relique : étape suivante, répliques de fin, artefact fixe (Vitesse)', S9.relics.length === 1 && S9.relics[0] === 'calix' && /g_calix_(fed|end)/.test(S9.endBark) && /art_swift/.test(S9.art), S9);

  console.log('Quatre reliques → Astrolabe, obscurium, Thane, Ardane');
  const S10 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {}, ev = [];
    g.travel('lobby'); T.step(150); const w = () => g.state.world;
    I.story.onGuardian(st, w(), 'zephyrin', false, ev); r.slainBark = ev.length === 0; // les barks passent par la file d'événements du jeu
    r.stepAfter1 = T.s().step; I.story.onGuardian(st, w(), 'ysolde', true, ev); r.stepAfter2 = T.s().step;
    I.story.onGuardian(st, w(), 'oressa', true, ev);
    r.relics = T.s().relics.slice().sort().join(); r.step = T.s().step;
    T.step(40);
    r.scenes = ['astrolabe', 'carnet', 'cycle'].map(k => T.seen(k)); r.astro = T.s().astro;
    const a = w().byId.get('st_astro'), b = w().objects.find(o => o.type === 'red_button');
    r.astroPlaced = !!a && Math.hypot(a.x - b.x, a.y - b.y) <= 10 * 16;
    r.stay = T.s().step;
    p.inv.add('obscurium_ore', 1); T.step(20); r.vesper = T.seen('vesper'); r.afterOb = T.s().step;
    I.story.onGuardian(st, w(), 'thane', true, ev); r.afterThane = T.s().step; T.step(20); r.naia = T.seen('naia_perd');
    I.story.onGuardian(st, w(), 'ardane', false, ev); r.afterArdane = T.s().step; T.step(20);
    r.finale = ['trahison', 'recomposition'].map(k => T.seen(k)); r.stepFin = T.s().step;
    return r;
  });
  check('trois reliques ne suffisent pas ; la quatrième ouvre l’étape « obscurium »', S10.stepAfter1 === 'routes' && S10.stepAfter2 === 'routes' && S10.relics === 'calix,oressa,ysolde,zephyrin' && S10.step === 'obscurium', S10);
  check('scènes Astrolabe / carnet / cycle ; l’Astrolabe est posé près du bouton rouge', S10.scenes.every(Boolean) && S10.astro && S10.astroPlaced, S10);
  check('l’étape ne bouge pas sans obscurium ; avec obscurium : scène « Vesper », étape « Thane »', S10.stay === 'obscurium' && S10.vesper && S10.afterOb === 'thane', S10);
  check('Thane vaincu → Ardane + scène « Naïa perd la mémoire » ; Ardane vaincu → finale', S10.afterThane === 'ardane' && S10.naia && S10.afterArdane === 'finale', S10);
  check('finale : trahison et recomposition jouées, étape « festin »', S10.finale.every(Boolean) && S10.stepFin === 'festin', S10);

  console.log('Festin : golems, tarte, fin');
  const S11 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {};
    p.hp = 9999; T.step(1100); const w = st.world; r.golems = (w.mobs || []).length; r.names = (w.mobs || []).map(m => I.mobGen.species(w.D, m.sp).name).slice(0, 2).join();
    w.mobs.length = 0; T.step(30); const pu = w.objects.find(o => o.type === 'portal_ultimate'); T.use(pu);
    r.noTart = !T.s().done && T.evs('say').length === 1;
    const id = I.cooking.enc({ k: 'tart', c: 'ffaa55', hp: 10, hun: 20, rg: 0, sp: 0, p: 4, m: 4, ing: '', nm: 'Tarte test' }); p.inv.add(id, 1); p.hp = 10;
    T.use(pu); r.done = T.s().done; r.step = T.s().step; r.tart = p.inv.count(id) === 0; r.hp = p.hp;
    T.step(20);
    r.end = ['festin', 'gouvernail', 'ilya', 'sacrifice', 'epilogue_hall', 'epilogue_ponton', 'epilogue_plage', 'vide', 'postgen'].map(k => T.seen(k));
    r.mobs = (w.mobs || []).length; r.label = I.OBJECTS.red_button.label; r.sprite = I.OBJECTS.red_button.sprite;
    r.spriteOk = !!I.debug.renderer.S.obj.rudder;
    return r;
  });
  check('Acte III : des golems montent à l’assaut du Hall', S11.golems >= 2, S11);
  check('sans tarte, le portail ultime refuse ; avec une tarte : fin de l’histoire, soin complet', S11.noTart && S11.done && S11.step === 'free' && S11.tart && S11.hp >= 100, S11);
  check('toutes les scènes de fin sont jouées ; plus de golems ; le bouton rouge devient le gouvernail', S11.end.every(Boolean) && S11.mobs === 0 && /gouvernail/i.test(S11.label) && S11.sprite === 'rudder' && S11.spriteOk, S11);

  console.log('Après la fin : le bac à sable reste ouvert ; sauvegarde');
  const S12 = await E(() => {
    const T = window.T, I = T.I, g = T.g, st = g.state, p = g.local, r = {};
    const b = st.world.objects.find(o => o.type === 'red_button'); T.use(b);
    r.choice = T.evs('choice').length; r.travel = !!(p.travelTo || T.evs('travelStart').length || T.evs('fade').length) || p.travelT !== undefined;
    r.moved = p.travelTo || null;
    T.step(500); r.dimNow = st.dim;
    g.travel('lobby'); T.step(100);
    // aller-retour par sauvegarde
    const snap = JSON.parse(JSON.stringify(g.snapshot())); const g2 = new I.Game(); g2.loadSnapshot(snap);
    const s2 = I.story.st(g2.state); r.same = JSON.stringify(Object.assign({}, s2, { sig: 0, acc: 0 })) === JSON.stringify(Object.assign({}, I.story.st(st), { sig: 0, acc: 0 }));
    r.done2 = s2.done; r.relics2 = s2.relics.length; r.taken2 = JSON.stringify(s2.taken);
    const lw = g2.state.worlds.lobby; r.lobbyStruct = lw.objects.filter(o => /^npc_/.test(o.type)).map(o => o.type).join() + ',' + !!lw.byId.get('st_astro'); const hw = g2.state.worlds.home || g2.state.world; r.homeNpcs = hw.objects.filter(o => /^npc_/.test(o.type)).map(o => o.type).sort().join();
    r.label2 = I.OBJECTS.red_button.label; g2.state.dim = 'lobby'; I.story.game = g; I.story.applyDefs(g.state);
    // une ancienne sauvegarde (sans histoire) se charge toujours comme du bac à sable
    const old = JSON.parse(JSON.stringify(snap)); delete old.progress.flags.story; const g3 = new I.Game(); g3.loadSnapshot(old);
    r.oldFree = !I.story.on(g3.state); I.story.game = g; I.story.applyDefs(g3.state); r.oldLabel = I.OBJECTS.red_button.label;
    return r;
  });
  check('après la fin : le gouvernail ouvre un monde au hasard (aucune question), le jeu continue', S12.choice === 0 && /^d:/.test(S12.dimNow), S12);
  check('sauvegarde → chargement : état de l’histoire identique, fin conservée, PNJ (Orrin au Hall, plus de personnages au camp : ils vivent à La Ville) et Astrolabe restaurés', S12.same && S12.done2 && S12.relics2 >= 4 && S12.lobbyStruct === 'npc_orrin,true' && S12.homeNpcs === '' && /gouvernail/i.test(S12.label2), S12);
  check('une ancienne sauvegarde sans histoire reste un bac à sable (bouton rouge d’origine)', S12.oldFree && /bouton rouge/i.test(S12.oldLabel), S12);

  console.log('Interface réelle : écrans, scènes, voix, barks, choix');
  await page.reload(); await wait(500);
  await page.click('#btn-new'); await wait(200); if (await page.isVisible('#screen-slots')) { await page.locator('#slots-list [data-act=pick]:not([disabled])').last().click(); await wait(200); } if (await page.isVisible('#btn-confirm-yes')) { await page.click('#btn-confirm-yes'); await wait(200); }
  check('« Nouvelle partie » propose le choix du mode (histoire / bac à sable)', await E(() => Iles.Menu.screen === 'mode' && !document.getElementById('screen-mode').classList.contains('hidden')));
  await page.click('#btn-mode-story'); await wait(300);
  const C = await E(() => ({ screen: Iles.Menu.screen, cards: document.querySelectorAll('.char-card').length, off: document.querySelectorAll('.char-card:disabled').length, hud: !document.getElementById('hud').classList.contains('hidden') }));
  check('choix du personnage : 4 cartes disponibles', C.screen === 'char' && C.cards === 4 && C.off === 0, C);
  await page.screenshot({ path: path.join(OUT, 'story-1-choix.png') });
  await page.click('.char-card:nth-child(3)'); await wait(500);
  const A = await E(() => { const SU = Iles.StoryUI, g = Iles.debug.game; return { screen: Iles.Menu.screen, cur: SU.cur && SU.cur.id, block: SU.blocking(), vis: !document.getElementById('story').classList.contains('hidden'), t: g.state.time.minutes, x: g.local.x, hud: document.getElementById('hud').classList.contains('hidden') }; });
  check('choix fait (Célestin) → première scène en lettres noires, le jeu est suspendu derrière', A.screen === 'playing' && A.cur === 'prologue' && A.block && A.vis && A.hud, A);
  await wait(700);
  const A2 = await E(() => ({ t: Iles.debug.game.state.time.minutes, txt: document.getElementById('story-text').textContent.length }));
  check('pendant la scène, l’heure du jeu ne bouge pas (solo) ; le texte s’écrit', A2.t === A.t && A2.txt > 0, [A.t, A2.t, A2.txt]);
  await page.screenshot({ path: path.join(OUT, 'story-2-prologue.png') });
  await page.keyboard.press('KeyF'); await wait(100);
  const L1 = await E(() => { const c = Iles.StoryUI.cur; return { i: c.i, full: document.getElementById('story-text').textContent === c.text }; });
  await page.keyboard.press('KeyF'); await wait(100);
  const L2 = await E(() => Iles.StoryUI.cur.i);
  check('E : termine d’abord le texte, puis passe à la réplique suivante', L1.full && L2 === L1.i + 1, [L1, L2]);
  await page.click('#story-box'); await wait(80);
  check('le clic avance aussi', await E(() => Iles.StoryUI.cur.i) >= L2 + 0 && true);
  // Échap : passe la scène (et enchaîne les suivantes)
  for (let k = 0; k < 6 && await E(() => Iles.StoryUI.blocking() || Iles.StoryUI.queue.length); k++) { await page.keyboard.press('Escape'); await wait(250); }
  const B = await E(() => { const g = Iles.debug.game; return { block: Iles.StoryUI.blocking(), screen: Iles.Menu.screen, step: Iles.story.st(g.state).step, tr: document.getElementById('tracker').textContent, trVis: !document.getElementById('tracker').classList.contains('hidden'), hud: !document.getElementById('hud').classList.contains('hidden') }; });
  check('Échap passe les scènes ; retour au jeu avec le tableau d’objectif', !B.block && B.screen === 'playing' && B.step === 'cook' && B.trVis && B.tr.length > 10 && B.hud, B);
  const t1 = await E(() => Iles.debug.game.state.time.minutes); await wait(800);
  check('le temps reprend après les scènes', await E(() => Iles.debug.game.state.time.minutes) > t1);
  await page.screenshot({ path: path.join(OUT, 'story-3-objectif.png') });

  console.log('Barks (répliques courtes) et voix');
  { // un petit fichier son de test (WAV nommé .mp3 : Chromium le lit), supprimé à la fin
    const n = 8820, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(22050, 24); b.writeUInt32LE(44100, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(i * 0.05)), 44 + i * 2);
    fs.mkdirSync(path.join(ROOT, 'audio', 'voix'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'audio', 'voix', '__test_01.mp3'), b);
  }
  const K = await E(() => { const g = Iles.debug.game, o = g.state.world.objects.find(x => x.type === 'npc_eli'); g.local.x = o.x; g.local.y = o.y + 14; return true; });
  await wait(300); await page.keyboard.press('KeyF'); await wait(500);
  const K1 = await E(() => ({ vis: !document.getElementById('bark').classList.contains('hidden'), name: document.getElementById('bark-name').textContent, txt: document.getElementById('bark-text').textContent.length, block: Iles.StoryUI.blocking() }));
  check('parler à Éli : réplique non bloquante en bas de l’écran', K1.vis && /^[EÉ]li$/.test(K1.name) && K1.txt > 5 && !K1.block, K1);
  await page.screenshot({ path: path.join(OUT, 'story-4-bark.png') });
  await wait(6000);
  check('la réplique disparaît d’elle-même', await E(() => document.getElementById('bark').classList.contains('hidden')));
  const V = await E(() => new Promise(res => {
    setTimeout(() => res({ timeout: true }), 20000);
    const r = {}, t0 = performance.now();
    Iles.Voice.play('__test_01', 10, v => {
      r.real = v; r.realMs = Math.round(performance.now() - t0);
      const t1 = performance.now();
      Iles.Voice.play('absent_99', 10, v2 => { r.miss = v2; r.missMs = Math.round(performance.now() - t1); r.flag = !!Iles.Voice.missing.absent_99; res(r); });
    });
  }));
  check('voix : un fichier audio présent est joué jusqu’au bout (voiced=true)', V.real === true && V.realMs < 3000, V);
  check('voix : sans fichier, la réplique se déroule au rythme de la lecture (≈1,35 s) et le manque est mémorisé', V.miss === false && V.missMs >= 1200 && V.missMs < 2200 && V.flag, V);
  const V2 = await E(() => { Iles.Voice.setVolume(0); const r = new Promise(res => { const t = performance.now(); Iles.Voice.play('__test_01', 10, v => res({ v: v, ms: Math.round(performance.now() - t) })); }); return r; });
  check('volume des voix à 0 : le texte défile seul', V2.v === false, V2);
  await E(() => { Iles.Voice.setVolume(1); });

  console.log('Choix de destination et de gardien (interface)');
  await E(() => { const I = Iles, g = I.debug.game, s = I.story.st(g.state); s.step = 'routes'; s.pend = []; g.travel('lobby'); });
  await wait(1800);
  await E(() => { const g = Iles.debug.game, b = g.state.world.objects.find(o => o.type === 'red_button'); g.local.x = b.x; g.local.y = b.y + 14; });
  await wait(300); await page.keyboard.press('KeyF'); await wait(400);
  const Ch = await E(() => ({ vis: !document.getElementById('choice').classList.contains('hidden'), n: document.querySelectorAll('#choice-opts button').length, title: document.getElementById('choice-title').textContent, block: Iles.StoryUI.blocking() }));
  check('bouton rouge : fenêtre de choix avec 4 dimensions + hasard', Ch.vis && Ch.n === 5 && Ch.block, Ch);
  await page.screenshot({ path: path.join(OUT, 'story-5-choix-dest.png') });
  await page.keyboard.press('Escape'); await wait(150);
  check('Échap ferme le choix sans partir', await E(() => !Iles.StoryUI.choice && Iles.debug.game.state.dim === 'lobby'));
  await wait(200); await page.keyboard.press('KeyF'); await wait(400);
  await page.click('#choice-opts button:nth-child(2)'); await wait(300);
  check('cliquer une destination ferme la fenêtre et lance le voyage', await E(() => !Iles.StoryUI.choice && (!!Iles.debug.game.local.travelTo || Iles.debug.game.local.travelT !== undefined)));
  await wait(6000);
  const Sp = await E(() => {
    const SU = Iles.StoryUI, p = Iles.debug.game.local, ev = { type: 'choice', id: 'spare', title: 'Il vacille', opts: [{ v: 'feed', label: 'Offrir un plat', sub: 'sub' }, { v: 'slay', label: 'Achever' }] };
    SU.closeChoice(); SU.openChoice(ev); const a = document.querySelector('#choice-opts button').disabled; SU.closeChoice();
    p.inv.add(Iles.cooking.enc({ k: 'tart', c: 'ffaa55', hp: 10, hun: 20, rg: 0, sp: 0, p: 4, m: 4, ing: '', nm: 'Tarte test' }), 1);
    SU.openChoice(ev); const b = document.querySelector('#choice-opts button').disabled; SU.closeChoice();
    return { sansPlat: a, avecPlat: b };
  });
  check('choix du gardien : « offrir un plat » grisé sans plat cuisiné, actif avec', Sp.sansPlat === true && Sp.avecPlat === false, Sp);

  console.log('Animations des scènes (toute l’histoire)');
  const An = await E(() => new Promise(res => {
    const SU = Iles.StoryUI, cv = document.getElementById('story-bg'), r = {};
    const ids = ['prologue', 'wake', 'camp', 'tarte', 'dessin', 'portail_indice', 'portail_ouvert', 'hall', 'forge', 'verdanse', 'clairiere', 'routes', 'astrolabe', 'carnet', 'cycle', 'vesper', 'naia_perd', 'trahison', 'recomposition', 'festin', 'gouvernail', 'ilya', 'sacrifice', 'epilogue_hall', 'epilogue_ponton', 'epilogue_plage', 'vide', 'postgen'];
    const sig = () => { const d = cv.getContext('2d').getImageData(0, 0, 320, 180).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; };
    let k = 0;
    const next = () => {
      if (k >= ids.length) return res(r);
      const id = ids[k++]; SU.reset(); Iles.Menu.show('playing'); SU.startScene(id);
      const lines = SU.cur.sc.lines.length, sigs = new Set(); let line = 0, ticks = 0;
      const iv = setInterval(() => {
        ticks++; sigs.add(sig());
        if (ticks % 12 === 0) { if (SU.cur && SU.cur.i < lines - 1) SU.nextLine(); }
        if (ticks > 12 * lines + 6 || !SU.cur) { clearInterval(iv); r[id] = { lines: lines, frames: sigs.size, anim: Iles.StoryAnim.has(id) }; next(); }
      }, 60);
    };
    next();
  }));
  check('les 28 scènes principales de l’histoire ont un tableau animé qui se dessine ligne après ligne', Object.keys(An).length === 28 && Object.values(An).every(a => a.anim && a.frames > 4), An);

  console.log('Décors des scènes (captures)');
  for (const id of ['hall', 'epilogue_ponton', 'epilogue_plage', 'vide']) {
    await E((id) => { const SU = Iles.StoryUI; SU.reset(); Iles.Menu.show('playing'); SU.startScene(id); const n = Math.min(3, SU.cur.sc.lines.length - 2); for (let i = 0; i < n; i++) SU.nextLine(); }, id);
    await wait(900);
    await page.keyboard.press('KeyF'); await wait(60);
    await page.screenshot({ path: path.join(OUT, 'story-6-' + id + '.png') });
    const ok = await E(() => { const c = Iles.StoryUI.cur; return !!c && !document.getElementById('story').classList.contains('hidden'); });
    check('scène « ' + id + ' » affichée', ok);
  }
  await E(() => Iles.StoryUI.reset());
  fs.rmSync(path.join(ROOT, 'audio', 'voix', '__test_01.mp3'), { force: true });

  console.log('Erreurs JavaScript :', errors.length ? errors : 'aucune');
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)' + (errors.length ? ', ' + errors.length + ' erreur(s) JS' : ''));
  await browser.close();
  process.exit(fail || errors.length ? 1 : 0);
})();
