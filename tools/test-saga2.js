/*
 * Test « nouvelle histoire 2/3 » : Monde de l'ombre (graine 7201), L'Ombre (3 phases, attaques, ne meurt pas), possession, destruction de l'île
 * (champs, arbres, deux survivants, pluie), étape « ruins », sauvegarde, rendu.   node tools/test-saga2.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 660 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await E(() => { Iles.debug.app.newGame('saga'); }); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); const es = g.takeEvents(); this.ev.push.apply(this.ev, es); for (const e of es) if (e.type === 'scene' && /^saga_/.test(e.id) && !this.noAck) I.commands.run(g.state, g.localId, { t: 'sagaDone', id: e.id }, []); } }, // (l’interface annonce « scène finie » ; ici on l’imite)
      until(f, max) { for (let i = 0; i < (max || 3000); i++) { this.step(1); if (f()) return true; } return false; },
      flush() { this.ev.push.apply(this.ev, g.takeEvents()); }, cmd(c) { return I.commands.run(g.state, g.localId, c, this.ev); }, flags() { return g.state.progress.flags.saga; }, hasEv(t, id) { return this.ev.some(e => e.type === t && (!id || e.id === id)); } };
    T.cmd({ t: 'sagaStart', name: 'Léo', av: g.local.av }); T.step(10);
    Object.assign(T.flags(), { step: 'god', god: true, sig: null, seen: { saga_wake: 1 }, pend: [], tuto: {}, q: {} }); T.I.saga.applyDefs(g.state); T.step(30);
  });

  console.log('Ouverture du Monde de l’ombre');
  const A = await E(() => {
    const T = window.T, I = T.I, p = T.g.local, st = T.g.state, o = {};
    o.data = !!I.STORY.DIMS[7201] && I.STORY.GUARD_BY_SEED[7201] === 'ombre' && !!I.CH_OK || (!!I.STORY.DIMS[7201] && I.STORY.GUARD_BY_SEED[7201] === 'ombre');
    I.dimension.go(st, p, 'lobby', T.ev); T.step(90);
    o.menu = (T.ev.length = 0, I.saga.press(st, p, T.ev), T.flush(), T.ev.some(e => e.type === 'choice' && e.id === 'sg_god'));
    o.bad = T.cmd({ t: 'sagaPick', id: 'sg_god', v: 2 }).ok; o.arrive = T.until(() => p.dim === 'd:7201' && !p.travelTo, 6000);
    o.step = T.flags().step; o.name = st.world.D && st.world.D.name; o.story = !!(st.world.D && st.world.D.story); o.chunked = !!st.world.chunked;
    T.step(60); o.noBossYet = !(st.world.mobs || []).some(m => m.sagab);
    o.spawn = T.until(() => (st.world.mobs || []).some(m => m.sagab), 600); T.step(5);
    const b = st.world.mobs.find(m => m.sagab); o.boss = !!b && b.boss && b.hp === b.mhp && b.mhp >= 2400; o.introBark = T.ev.some(e => e.type === 'bark' && e.id === 'saga_boss_in');
    o.invulIntro = b && b.intro > 0 && I.mobs.damage(st.world, b, 500, false, { x: b.x - 10, y: b.y }, 0, 0, T.ev, p.id) === false && b.hp === b.mhp;
    o.dist = Math.round(Math.hypot(b.x - p.x, b.y - p.y));
    return o;
  });
  check('données : monde 7201 « Le Monde de l’ombre » + gardien Ombre', A.data, A);
  check('menu de la Main : « Monde de l’ombre » ouvre le monde (étape « shadow »), monde de l’histoire chunké', A.menu && A.bad && A.arrive && A.step === 'shadow' && /ombre/.test(A.name) && A.story && A.chunked, A);
  check('L’Ombre apparaît quelques secondes après l’arrivée (pas avant), grosse barre de vie', A.noBossYet && A.spawn && A.boss, A);
  check('sa tirade : intro invulnérable + réplique (bark)', A.introBark && A.invulIntro, A);
  await shot('saga2-1-boss.png');

  console.log('Le combat');
  const B = await E(() => {
    const T = window.T, I = T.I, p = T.g.local, st = T.g.state, o = {}, w = () => st.world, boss = () => w().mobs.find(m => m.sagab);
    let hits = 0, seen = {}, minHp = 1e9, proj = 0, pil = 0, wav = 0, errs = 0;
    const fight = (n) => { for (let i = 0; i < n; i++) { p.hp = I.vitals.maxOf(p); T.step(1); const b = boss(); if (!b) continue; if (b.atk) seen[b.atk] = (seen[b.atk] | 0) + 1; if (w().mproj && w().mproj.length) proj++; if (b.pil && b.pil.length) pil++; if (b.waves && b.waves.length) wav++; } };
    boss().intro = 0; T.ev.length = 0; fight(900);
    o.hits1 = T.ev.filter(e => e.type === 'hurt').length; o.atk1 = Object.keys(seen).join(',');
    o.moved = Math.hypot(boss().x - p.x, boss().y - p.y) < 400;
    // phase 2
    boss().hp = Math.round(boss().mhp * 0.6); T.ev.length = 0; seen = {}; fight(1500);
    o.phase2 = boss().phase === 2; o.atk2 = Object.keys(seen).join(','); o.volley = (seen.volley | 0) > 0 && proj > 0; o.bossBars = T.ev.some(e => e.type === 'bossPhase');
    // phase 3
    boss().hp = Math.round(boss().mhp * 0.3); T.ev.length = 0; seen = {}; fight(1800);
    for (let k = 0; k < 12 && !wav; k++) { const b = boss(); b.st = 'wind'; b.atk = 'slam'; b.t = 0.01; b.wt = 1; fight(200); } // (la nova : 60 % des ondes de choc en phase 3)
    o.phase3 = boss().phase === 3; o.atk3 = Object.keys(seen).join(','); o.pil = pil > 0; o.wav = wav > 0; o.hits3 = T.ev.filter(e => e.type === 'hurt').length;
    o.hurtMax = Math.max.apply(null, T.ev.filter(e => e.type === 'hurt').map(e => e.dmg));
    o.dash = (() => { const b = boss(); p.dashT = 0.3; const before = p.invul; return true; })();
    return o;
  });
  check('phase 1 : elle poursuit et blesse (attaques télégraphiées)', B.hits1 > 0 && B.moved && /slam|charge|summon/.test(B.atk1), B);
  check('phase 2 à 66 % : colère + spirale arc-en-ciel (volley)', B.phase2 && B.volley && B.bossBars, B);
  check('phase 3 à 33 % : piliers de lumière et anneaux de nova', B.phase3 && B.pil && B.wav && B.hits3 > 0, B);
  check('elle fait très mal (coups ≥ 20)', B.hurtMax >= 20, B);

  console.log('Elle ne meurt pas : possession');
  const C = await E(() => {
    const T = window.T, I = T.I, p = T.g.local, st = T.g.state, o = {}, w = st.world, b = w.mobs.find(m => m.sagab);
    T.ev.length = 0;
    T.noAck = true; // (la scène de la possession reste « en cours de lecture » jusqu'à ce que le test la termine)
    const r = I.mobs.damage(w, b, 999999, true, { x: b.x - 10, y: b.y }, 0, 0, T.ev, p.id);
    o.noDeath = r === false && w.mobs.indexOf(b) >= 0 && b.hp >= b.mhp * 0.1 - 1;
    for (let i = 0; i < 40; i++) { p.hp = I.vitals.maxOf(p); T.step(1); }
    o.fin = b.fin === 1; o.sc = T.hasEv('scene', 'saga_possede'); o.step = T.flags().step;
    o.immune = I.mobs.damage(w, b, 50, false, { x: b.x - 10, y: b.y }, 0, 0, T.ev, p.id) === false;
    const hurt0 = T.ev.filter(e => e.type === 'hurt').length; for (let i = 0; i < 300; i++) { T.step(1); } o.calm = T.ev.filter(e => e.type === 'hurt').length === hurt0;
    return o;
  });
  check('un coup énorme ne la tue pas : elle se fige à 10 %', C.noDeath && C.fin, C);
  check('scène de la possession (« Vas-y, tue-moi ! ») → étape finale ; plus de dégâts', C.sc && C.step === 'finale' && C.immune && C.calm, C);

  console.log('Destruction de l’île');
  const D = await E(() => {
    const T = window.T, I = T.I, p = T.g.local, st = T.g.state, o = {}, home = st.worlds.home;
    const crops = Object.keys(I.CROPS); const sp = home.spawn ? [Math.floor(home.spawn.x / 16), Math.floor(home.spawn.y / 16)] : [38, 30];
    let n = 0; for (let k = 0; k < 4; k++) { const pl = home.addStructure('plot', sp[0] + 4 + k, sp[1] + 6, null, 'tp' + k); if (pl) { pl.data = { crop: crops[0], t0: 0 }; n++; } }
    o.plots = n; o.trees0 = (home.objects || []).filter(x => /^tree_/.test(x.type) && !home.isGone(x)).length;
    o.houseSurv0 = I.town.active(st, I.town.BY.brunhild);
    o.rain0 = I.weather.at(st.time.minutes).rain;
    T.ev.length = 0; T.noAck = false; T.cmd({ t: 'sagaDone', id: 'saga_possede' });
    o.destroyed = T.until(() => T.hasEv('scene', 'saga_destruction'), 9000);
    o.home = T.until(() => p.dim === 'home', 600); o.boss = !(st.worlds['d:7201'].mobs || []).some(m => m.sagab);
    o.step1 = T.flags().step; o.burn = T.flags().burn === 1;
    o.ruins = T.until(() => T.flags().step === 'ruins', 9000); T.step(10); o.ruinsScene = T.hasEv('scene', 'saga_ruines');
    o.crops = home.structures.filter(x => x.type === 'plot' && x.data && x.data.crop).length;
    o.trees1 = (home.objects || []).filter(x => /^tree_/.test(x.type) && !home.isGone(x)).length;
    o.survivors = I.town.ALL.filter(v => I.town.active(st, v)).map(v => v.id).sort().join(',');
    o.rain = I.weather.at(st.time.minutes + 30).rain; o.surv = T.flags().surv;
    o.view = I.quest.view(st, p); o.title = o.view && o.view.title;
    return o;
  });
  check('la scène de destruction est jouée, tout le monde rentre sur l’île', D.destroyed && D.home && D.boss && D.burn, D);
  check('champs brûlés (plus de cultures), un tiers des arbres en moins', D.plots === 4 && D.crops === 0 && D.trees1 < D.trees0, D);
  check('village : seuls Odile et Gaspard restent, les autres (et les héros) ont disparu', D.survivors === 'gaspard,odile' && D.houseSurv0 === true, D);
  check('la pluie tombe sur l’île (météo imposée)', D.rain0 < 0.5 && D.rain > 0.5, D);
  check('étape « ruins » : « Je peux pas y arriver tout seul » ; carnet à jour', D.ruins && D.ruinsScene && (D.title === 'Les cendres' || D.title === 'Les deux voisins'), D);
  await E(() => { const T = window.T, p = T.g.local, h = T.g.state.world; T.step(120); }); await wait(400);
  await shot('saga2-2-ile-brulee.png');

  console.log('Après coup');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g, o = {}, snap = JSON.parse(JSON.stringify(g.snapshot()));
    const s = g.loadSnapshot(snap), f = s.progress.flags.saga;
    I.weather.over = null; I.saga.applyDefs(s);
    o.flags = (f.step === 'ruins' || f.step === 'ch2') && f.burn === 1 && f.surv.length === 2 && !!f.rain; o.rain = I.weather.over && I.weather.over.until === f.rain.until;
    o.town = I.town.ALL.filter(v => I.town.active(s, v)).length === 2;
    const p = g.local; o.again = I.saga.pick(s, p, { id: 'sg_god', v: 2 }, []); // dans l'île : refus (il faut être au lobby)
    return o;
  });
  check('la sauvegarde garde l’île brûlée, les survivants, la pluie', F.flags && F.rain && F.town, F);
  const G = await E(() => {
    const T = window.T, I = T.I, p = T.g.local, st = T.g.state, o = {}; I.dimension.go(st, p, 'lobby', T.ev); T.step(90);
    T.ev.length = 0; o.msg = (T.cmd({ t: 'sagaPick', id: 'sg_god', v: 2 }).ok, T.flush(), T.ev.some(e => e.type === 'msg' && /vide/.test(e.text))); o.stay = p.dim === 'lobby';
    return o;
  });
  check('plus d’Ombre : retourner dans son monde est refusé gentiment', G.msg && G.stay, G);
  // rendu de la scène « burn »
  await E(() => { const I = Iles; I.Menu.show('playing'); I.StoryUI.reset(); I.StoryUI.onEvent({ type: 'scene', id: 'saga_destruction', who: [Iles.debug.game.localId] }); }); await wait(1800);
  await shot('saga2-3-scene-burn.png');
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
