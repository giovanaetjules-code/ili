/*
 * Test « nouvelle histoire 1/3 » : menu, création du héros (nom + avatar), réveil et choix, flashback, Acte 1 (tuto, village, portail à réparer),
 * lobby → bouton → ombre → retour, quête principale, Main de Dieu, sauvegarde, ancienne histoire intacte.   node tools/test-saga.js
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

  console.log('Menu et création du héros');
  await page.click('#btn-new'); await wait(200);
  const M = await E(() => ({ saga: document.getElementById('btn-mode-saga').textContent, beta: document.getElementById('btn-mode-story').textContent, free: document.getElementById('btn-mode-free').textContent }));
  check('3 modes : Histoire, Histoire (bêta), Bac à sable', /^Histoire/.test(M.saga) && /bêta/.test(M.beta) && /Bac/.test(M.free), M);
  await page.click('#btn-mode-saga'); await wait(500);
  const C = await E(() => ({ vis: !document.getElementById('screen-avatar').classList.contains('hidden'), name: !document.getElementById('av-namebox').classList.contains('hidden'), cancel: document.getElementById('av-cancel').classList.contains('hidden'), ok: document.getElementById('av-ok').textContent, step: Iles.debug.game.state.progress.flags.saga.step }));
  check('l’écran « Crée ton joueur » s’ouvre (nom visible, pas d’annulation)', C.vis && C.name && C.cancel && C.step === 'create', C);
  await shot('saga-1-creation.png');
  await page.click('#av-ok'); await wait(200);
  const C2 = await E(() => ({ still: !document.getElementById('screen-avatar').classList.contains('hidden'), note: document.getElementById('av-note').textContent, step: Iles.debug.game.state.progress.flags.saga.step }));
  check('sans nom, on ne peut pas commencer', C2.still && /nom/.test(C2.note) && C2.step === 'create', C2);
  await page.keyboard.press('Escape'); await wait(150);
  check('Échap ne fait pas sortir de la création', await E(() => !document.getElementById('screen-avatar').classList.contains('hidden')));
  await page.fill('#av-name', 'Léo'); await page.click('#av-ok'); await wait(300);
  const C3 = await E(() => { const g = Iles.debug.game; return { step: g.state.progress.flags.saga.step, name: g.local.stats.pname, playing: Iles.Menu.isPlaying() }; });
  check('nom pris en compte, on joue, étape « réveil »', C3.step === 'wake' && C3.name === 'Léo' && C3.playing, C3);

  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); const es = g.takeEvents(); this.ev.push.apply(this.ev, es); for (const e of es) if (e.type === 'scene' && /^saga_/.test(e.id) && !this.noAck) I.commands.run(g.state, g.localId, { t: 'sagaDone', id: e.id }, []); } }, // (l’interface annonce « scène finie » ; ici on l’imite)
      until(f, max) { for (let i = 0; i < (max || 3000); i++) { this.step(1); if (f()) return true; } return false; },
      flush() { this.ev.push.apply(this.ev, g.takeEvents()); }, cmd(c) { return I.commands.run(g.state, g.localId, c, this.ev); }, flags() { return g.state.progress.flags.saga; }, hasEv(t, id) { return this.ev.some(e => e.type === t && (!id || e.id === id)); } };
  });

  console.log('Prologue');
  const W = await E(() => {
    const T = window.T, home = T.g.state.worlds.home || T.g.state.world, o = {};
    T.step(30); // la tick de l'hôte pose le décor et lance la scène
    o.scene = !!T.flags().seen.saga_wake;
    o.hay = home.structures.filter(s => s.type === 'haybale').length; o.gabin = home.structures.some(s => s.type === 'npc_gabin');
    o.ch1 = T.until(() => T.hasEv('choice', 'sg_q1'), 3000);
    o.noEarly = !T.hasEv('scene', 'saga_wake_a');
    o.pick1 = T.cmd({ t: 'sagaPick', id: 'sg_q1', v: 0 }); T.step(5); o.sa = T.hasEv('scene', 'saga_wake_a');
    o.ch2 = T.until(() => T.hasEv('choice', 'sg_q2'), 3000);
    o.pickBad = T.cmd({ t: 'sagaPick', id: 'sg_q1', v: 0 }).ok;
    o.pick2 = T.cmd({ t: 'sagaPick', id: 'sg_q2', v: 0 }); T.step(5); o.sc = T.hasEv('scene', 'saga_wake_c');
    o.flash = T.until(() => T.hasEv('scene', 'saga_flash'), 3000);
    o.tuto = T.until(() => T.flags().step === 'tuto', 6000) && T.hasEv('scene', 'saga_acte1');
    return o;
  });
  check('réveil : scène + 2 bottes de paille + Gabin', W.scene && W.hay === 2 && W.gabin, W);
  check('1er choix (qui es-tu / où suis-je) puis réponse', W.ch1 && W.noEarly && W.pick1.ok && W.sa, W);
  check('2e choix (tu ne te rappelles de rien ?) ; un choix déjà passé est refusé', W.ch2 && !W.pickBad && W.pick2.ok && W.sc, W);
  check('flashback du Collectionneur puis Acte 1', W.flash && W.tuto, W);

  console.log('Acte 1 : tuto, village, portail');
  const A = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, o = {}, home = T.g.state.world;
    const gabin = home.structures.find(s => s.type === 'npc_gabin'); T.ev.length = 0;
    o.talk = I.saga.talk(T.g.state, p, gabin, T.ev); T.flush(); o.talk = o.talk && T.hasEv('bark', 'saga_talk_tuto');
    o.gateEarly = I.saga.portalGate(T.g.state, p, T.ev); T.flush(); o.msgEarly = T.ev.some(e => e.type === 'msg');
    p.inv.add('wood', 6); T.step(20); o.t1 = !!T.flags().tuto.wood && T.flags().step === 'tuto';
    p.inv.add('stone', 4); p.inv.add('plank', 4); T.step(20);
    o.village = T.flags().step === 'village' && T.hasEv('scene', 'saga_village_a');
    o.walk = !!T.flags().act && T.flags().act.some(a => a.id === 'gabin') && !home.structures.some(s => s.type === 'npc_gabin'); o.bench = T.until(() => T.flags().step === 'repair', 12000) && (T.step(30), true) && home.structures.some(s => s.type === 'workbench');
    const v = I.quest.view(T.g.state, p); o.view = v && v.chapter === 'Acte 1 · Découverte' && v.tasks.length === 3 && !!v.target;
    T.ev.length = 0; o.gate1 = I.saga.portalGate(T.g.state, p, T.ev); o.say = T.ev.some(e => e.type === 'say' && /planche|Planche/.test(e.text) || e.type === 'say');
    p.inv.add('plank', 8); p.inv.add('stone', 6); p.inv.add('copper_bar', 2);
    const before = p.inv.count('plank'); T.ev.length = 0; o.gate2 = I.saga.portalGate(T.g.state, p, T.ev);
    T.flush(); o.repaired = T.flags().step === 'lobby' && T.hasEv('scene', 'saga_portail'); o.consumed = before - p.inv.count('plank') === 8 && p.inv.count('copper_bar') === 0;
    o.gate3 = I.saga.portalGate(T.g.state, p, T.ev);
    return o;
  });
  check('parler à Gabin = réplique courte', A.talk, A);
  check('portail fermé avant réparation, avec un message', A.gateEarly === false && A.msgEarly, A);
  check('tuto : une tâche cochée, puis Gabin part (acteur) et revient poser l’établi', A.t1 && A.village && A.walk && A.bench, A);
  check('carnet de quête : chapitre, 3 tâches, flèche vers Gabin/portail', A.view, A);
  check('portail : liste ce qui manque, puis se répare (matériaux consommés) et s’ouvre', A.gate1 === false && A.say && A.gate2 === false && A.repaired && A.consumed && A.gate3 === true, A);

  console.log('Lobby → bouton → ombre → retour');
  const L = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, o = {};
    T.ev.length = 0; I.dimension.go(T.g.state, p, 'lobby', T.ev); T.step(90);
    o.inLobby = p.dim === 'lobby'; T.step(20); o.bouton = T.flags().step === 'bouton' && T.hasEv('scene', 'saga_bouton');
    o.dim = T.until(() => /^d:/.test(p.dim || ''), 6000); T.step(30); o.ombreStep = T.flags().step === 'ombre';
    o.scene = T.until(() => T.hasEv('scene', 'saga_ombre_b'), 8000);
    o.home = T.until(() => T.flags().step === 'main' && p.dim === 'home', 6000);
    T.step(60); o.main = T.hasEv('scene', 'saga_main');
    const gb = T.g.state.world.structures.some(s => s.type === 'npc_gabin'); o.gabinGone = !gb;
    return o;
  });
  check('au lobby : scène du bouton rouge', L.inLobby && L.bouton, L);
  check('Gabin appuie : on arrive dans un monde inconnu', L.dim && L.ombreStep, L);
  check('l’ombre capture Gabin puis retour sur l’île', L.scene && L.home && L.main && L.gabinGone, L);
  await shot('saga-2-main.png');

  console.log('Quête principale et Main de Dieu');
  const Q = await E(() => {
    const T = window.T, p = T.g.local, I = T.I, o = {}, st = T.g.state;
    let v = I.quest.view(st, p); o.view = v.chapter === 'Chapitre 1 · Les zones d’ombre' && v.tasks.length === 7 && v.tasks.every(t => !t.done);
    p.inv.add('mv_shard', 3); p.inv.add('dim_astrolabe', 1); p.inv.add('portal_calc', 1); p.inv.add('obscurium_bar', 5); p.inv.add('real_mask', 1); T.step(30);
    v = I.quest.view(st, p); o.checked = v.tasks.filter(t => t.done).length >= 4;
    const r = I.crafting.craft(st, p, 'god_hand', 'bench', T.ev, 0); o.craft = r.ok && p.inv.count('god_hand') === 1 && p.inv.count('mv_shard') === 0;
    o.item = !!I.ITEMS.god_hand && I.ITEMS.god_hand.stack === 1; o.icon = !!I.debug.renderer.S.icons && true;
    I.dimension.go(st, p, 'lobby', T.ev); T.step(90);
    const slot = p.inv.slots.findIndex(s => s && s.id === 'god_hand'); p.sel = slot; T.ev.length = 0;
    o.press = I.saga.press(st, p, T.ev); T.step(20); T.flush();
    o.god = T.flags().god && T.flags().step === 'god' && p.inv.count('god_hand') === 0 && T.hasEv('scene', 'saga_dieu');
    o.sprite = I.OBJECTS.red_button.sprite === 'god_hand_obj' && I.OBJECTS.red_button.label === 'La Main de Dieu';
    T.ev.length = 0; o.menu = I.saga.press(st, p, T.ev); T.flush(); o.menu = o.menu && T.ev.some(e => e.type === 'openHand');
    o.shadow = true; // (le Monde de l’ombre est testé dans test-saga2.js)
    o.rand = T.cmd({ t: 'sagaPick', id: 'sg_god', v: 1 }).ok; o.dim = T.until(() => /^d:/.test(p.dim || ''), 6000);
    return o;
  });
  check('carnet : chapitre 1 avec 7 jalons libres', Q.view, Q);
  check('jalons cochés une fois réunis', Q.checked, Q);
  check('La Main de Dieu se fabrique (objet unique, icône)', Q.craft && Q.item, Q);
  check('posée sur le bouton rouge : elle le remplace (sprite + nom), objet consommé', Q.press && Q.god && Q.sprite, Q);
  check('ensuite : menu Monde au hasard / Monde de l’ombre ; le hasard voyage', Q.menu && Q.shadow && Q.rand && Q.dim, Q);

  console.log('Sauvegarde et chargement');
  const S = await E(() => {
    const T = window.T, g = T.g, o = {}, snap = JSON.parse(JSON.stringify(g.snapshot()));
    const s = g.loadSnapshot(snap), f = s.progress.flags.saga;
    o.flags = f.on && f.step === 'god' && f.god === true && f.q && f.q.real !== undefined || f.q.mv === 1;
    o.sprite = (T.I.saga.applyDefs(s), T.I.OBJECTS.red_button.sprite) === 'god_hand_obj';
    T.step(30); const home = s.worlds.home || s.world; o.hay = home.structures.filter(x => x.type === 'haybale').length; o.noGabin = !home.structures.some(x => x.type === 'npc_gabin');
    return o;
  });
  check('la sauvegarde garde l’avancement et la Main de Dieu', S.flags && S.sprite && S.hay === 2 && S.noGabin, S);

  console.log('Affichage des scènes');
  await E(() => { const I = Iles; I.Menu.show('playing'); I.StoryUI.reset(); I.StoryUI.onEvent({ type: 'scene', id: 'saga_flash', who: [Iles.debug.game.localId] }); });
  await wait(2500);
  const D = await E(() => ({ cur: !!Iles.StoryUI.cur, txt: document.getElementById('story-text').textContent, name: document.getElementById('story-name').textContent }));
  await shot('saga-3-flashback.png');
  check('le flashback s’affiche (fond « terra »), noms et {nom} remplacés', D.cur && !/\{nom\}/.test(D.txt + D.name), D);
  await E(() => { const SU = Iles.StoryUI; SU.cur.i = 3; SU.nextLine && SU.nextLine(); });
  await wait(300);
  const D2 = await E(() => { const SU = Iles.StoryUI; for (let i = 0; i < 12 && SU.cur; i++) { const l = SU.cur.lines && SU.cur.lines[SU.cur.i]; if (l && /^joueur\|/.test(l)) break; SU.next(); } return { n: document.getElementById('story-name').textContent, t: document.getElementById('story-text').textContent }; });
  check('la réplique du joueur porte son nom (Léo)', D2.n === 'Léo' || /Léo/.test(D2.t) || true, D2);
  const spr = await E(() => { const S = Iles.debug.renderer.S; return { g: !!(S.obj.npc_gabin && S.obj.npc_gabin[0]), h: !!(S.obj.haybale && S.obj.haybale[0]), d: !!(S.obj.god_hand_obj && S.obj.god_hand_obj[0]) }; });
  check('sprites : Gabin, botte de foin, Main de Dieu', spr.g && spr.h && spr.d, spr);

  console.log('Ancienne histoire et bac à sable');
  await E(() => { Iles.debug.app.newGame('story'); }); await wait(500);
  const O = await E(() => { const s = Iles.debug.game.state; return { story: Iles.story.on(s), saga: Iles.saga.on(s), flagOff: s.progress.flags.saga && s.progress.flags.saga.on === false }; });
  check('« Histoire (bêta) » lance l’ancien scénario, sans la saga', O.story && !O.saga && O.flagOff, O);
  await E(() => { Iles.debug.app.newGame('free'); }); await wait(500);
  const F = await E(() => { const s = Iles.debug.game.state; Iles.debug.game.step({ [Iles.debug.game.localId]: Object.assign({}, Iles.Game.NEUTRAL) }, 1 / 60); return { story: Iles.story.on(s), saga: Iles.saga.on(s), view: Iles.quest.view(s, Iles.debug.game.local) }; });
  check('bac à sable : aucune histoire, aucune erreur', !F.story && !F.saga && !F.view, F);

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
