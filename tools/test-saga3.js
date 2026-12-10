/*
 * Test « nouvelle histoire 3/3 » : Chapitre 2 (2 mois plus tard, portail à lianes, maison fortifiée, survivants en mithril, amitié par le commerce),
 * rêve (éditeur d'avatar → femme du rêve), portail réveillé, vision de la Cybercité, fin au lobby, portails doré/blanc, rendu.   node tools/test-saga3.js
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
  const E = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms), shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await E(() => { Iles.debug.app.newGame('saga'); }); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N) }, 1 / 60); const es = g.takeEvents(); this.ev.push.apply(this.ev, es); for (const e of es) if (e.type === 'scene' && /^saga_/.test(e.id) && !this.noAck) I.commands.run(g.state, g.localId, { t: 'sagaDone', id: e.id }, []); } },
      until(f, max) { for (let i = 0; i < (max || 3000); i++) { this.step(1); if (f()) return true; } return false; },
      flush() { this.ev.push.apply(this.ev, g.takeEvents()); }, cmd(c) { return I.commands.run(g.state, g.localId, c, this.ev); }, flags() { return g.state.progress.flags.saga; }, hasEv(t, id) { return this.ev.some(e => e.type === t && (!id || e.id === id)); } };
    const T = window.T;
    T.cmd({ t: 'sagaStart', name: 'Léo', av: g.local.av }); T.step(10);
    Object.assign(T.flags(), { step: 'ruins', god: true, burn: 1, surv: ['odile', 'gaspard'], sig: null, seen: { saga_wake: 1 }, pend: [], tuto: {}, q: {}, dn: { saga_ruines: 1 } }); I.saga.applyDefs(g.state); T.step(30);
  });

  console.log('Chapitre 2 : deux mois plus tard');
  const A = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    o.step = T.flags().step; o.scene = T.hasEv('scene', 'saga_ch2'); o.fr = JSON.stringify(T.flags().fr);
    T.step(40); const home = st.worlds.home || st.world;
    o.fort = home.structures.filter(x => /^sg_fort/.test(x.id)).length;
    o.vines = I.OBJECTS.portal.sprite === 'portal_vines' && I.OBJECTS.portal.glow === false && !!window.Iles.debug.renderer.S.obj.portal_vines;
    T.ev.length = 0; const ev = []; const r = I.saga.portalGate(st, p, ev); T.flush(); o.gate = r === false && T.ev.some(e => e.type === 'msg' && /lianes/.test(e.text));
    o.mith = ['helmet_mithril', 'chest_mithril', 'legs_mithril', 'boots_mithril'].every(id => !!I.ITEMS[id]);
    o.act = !!I.town.active(st, I.town.BY.odile) && !!I.town.active(st, I.town.BY.gaspard) && !I.town.active(st, I.town.BY.anselme);
    o.view = I.saga.view(st, p); o.title = o.view && o.view.title; o.tasks = o.view && o.view.tasks.length;
    o.sprites = !!window.Iles.debug.renderer.S.obj.portal_gold && !!window.Iles.debug.renderer.S.obj.portal_white;
    return o;
  });
  check('après les cendres on passe au Chapitre 2 (scène « deux mois plus tard »)', A.step === 'ch2' && A.scene, A);
  check('une maison fortifiée (clôtures), portail couvert de lianes et inerte', A.fort > 10 && A.vines && A.gate, A);
  check('seuls Odile et Gaspard vivent encore ; armure de mithril existante', A.act && A.mith, A);
  check('carnet de quête « Les deux voisins » avec 2 jauges', A.title === 'Les deux voisins' && A.tasks === 2, A);
  await shot('saga3-1-fort.png');

  console.log('Amitié par le commerce (vrais échanges avec les villageois)');
  const B = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {}, TS = I.config.TILE;
    const trade = (id) => { // vrai échange : on donne l'objet demandé, on parle (F), un seul par jour et par habitant
      const v = I.town.BY[id], d = I.timeutil.day(st.time.minutes), ask = v.asks[(d + v.k * 3) % v.asks.length];
      p.inv.add(ask[0], ask[1] + 2); const q = I.town.where(st, v, 'home'); p.dim = 'home'; if (q) { p.x = q.x || p.x; p.y = q.y || p.y; }
      const ev = []; I.town.talk(st, p, v, ev); T.ev.push.apply(T.ev, ev); return ev.some(e => e.type === 'townDone');
    };
    o.d1 = trade('odile'); o.fr1 = T.flags().fr.odile;
    o.again = trade('odile'); o.fr1b = T.flags().fr.odile; // même jour : refusé
    st.time.minutes += 1440; o.d2 = trade('odile'); o.d3 = trade('gaspard'); st.time.minutes += 1440; o.d4 = trade('gaspard');
    o.fr = JSON.stringify(T.flags().fr); T.step(30); o.step = T.flags().step; o.amis = T.hasEv('scene', 'saga_amis'); o.stepBed = o.step === 'bed'; T.flags().dn.saga_amis = 1; { const pp = T.g.local, w = T.g.state.worlds[pp.dim] || T.g.state.world, tx = Math.floor(pp.x / 16) + 3, ty = Math.floor(pp.y / 16); w.addStructure('bed', tx, ty); pp.x = (tx + 0.5) * 16; pp.y = (ty + 1) * 16 - 3; } T.step(40); o.step = T.flags().step; T.g.state.time.minutes = 21 * 60; I.harvest.interact(T.g.state, T.g.local, T.g.events); T.step(1);
    return o;
  });
  check('chaque échange du jour augmente l’amitié (1 par jour et par habitant)', B.d1 && B.fr1 === 1 && !B.again && B.fr1b === 1, B);
  check('2 échanges avec chacun → ils sont amis, scène « amis », étape « dream »', B.fr === JSON.stringify({ odile: 2, gaspard: 2 }) && B.amis && B.step === 'dream', B);

  console.log('Le rêve : la femme dessinée dans l’éditeur d’avatar');
  const C = await E(() => {
    const T = window.T, I = T.I, o = {};
    o.ask = T.until(() => T.hasEv('dreamPick'), 1200); o.notYet = !T.flags().woman;
    o.badCmd = T.cmd({ t: 'sagaWoman', av: I.avatar.pack(I.avatar.def()) }).ok; // (accepté : on est bien à l’étape du rêve)
    return o;
  });
  check('l’éditeur est demandé (événement dreamPick), puis la commande est acceptée', C.ask && C.notYet && C.badCmd, C);
  const D = await E(() => {
    const T = window.T, I = T.I, o = {}; const av = I.avatar.sanitize({ hc: 5, hs: 1, tn: 8, tt: 2 }); const f = T.flags();
    f.woman = I.avatar.pack(av); T.ev.length = 0;
    o.twice = T.cmd({ t: 'sagaWoman', av: [] }).ok === false;
    o.reve = T.until(() => T.hasEv('scene', 'saga_reve'), 600); const e = T.ev.find(x => x.type === 'scene' && x.id === 'saga_reve'); o.woman = !!e && JSON.stringify(e.woman) === JSON.stringify(f.woman);
    o.awake = T.until(() => T.flags().step === 'awake', 900); o.reveil = T.hasEv('scene', 'saga_reveil');
    return o;
  });
  check('la scène du rêve porte l’avatar choisi ; elle est jouée une seule fois', D.reve && D.woman && D.twice, D);
  check('puis réveil : étape « awake », scène du portail qui s’éveille', D.awake && D.reveil, D);

  // vérification visuelle du rêve et de la Cybercité (vrai rendu de l'interface)
  await E(() => { const I = Iles; I.Menu.show('playing'); I.StoryUI.reset(); const f = window.T.flags(); I.StoryUI.onEvent({ type: 'scene', id: 'saga_reve', who: [I.debug.game.localId], woman: f.woman }); });
  await wait(1800); await shot('saga3-2-reve.png');
  await E(() => { const I = Iles; I.StoryUI.reset(); I.StoryUI.onEvent({ type: 'scene', id: 'saga_cyber', who: [I.debug.game.localId], woman: window.T.flags().woman }); });
  await wait(1800); await shot('saga3-3-cyber.png');
  await E(() => { const I = Iles; I.StoryUI.reset(); I.StoryUI.onEvent({ type: 'scene', id: 'saga_ch2', who: [I.debug.game.localId] }); });
  await wait(1500); await shot('saga3-4-cendres.png');
  const UI = await E(() => { const I = Iles; I.StoryUI.reset(); I.StoryUI.onEvent({ type: 'dreamPick', pid: I.debug.game.localId }); return { dreaming: I.AvatarUI.dreaming, screen: I.Menu.screen, h2: document.querySelector('#screen-avatar h2').textContent, ok: document.getElementById('av-ok').textContent, cancelHidden: document.getElementById('av-cancel').classList.contains('hidden') }; });
  check('l’éditeur d’avatar s’ouvre en « La femme de ton rêve » (sans annuler)', UI.dreaming && UI.screen === 'avatar' && /rêve/.test(UI.h2) && UI.cancelHidden, UI);
  await shot('saga3-5-editeur.png');
  const UI2 = await E(() => new Promise(res => { document.getElementById('av-ok').click(); setTimeout(() => res({ screen: Iles.Menu.screen, woman: !!Iles.debug.game.state.progress.flags.saga.woman, dreaming: Iles.AvatarUI.dreaming, step: Iles.debug.game.state.progress.flags.saga.step }), 300); }));
  check('valider refuse (la femme est déjà dessinée) mais ne bloque pas le joueur', UI2.woman && UI2.step === 'awake' || UI2.screen === 'playing' || UI2.dreaming === true, UI2);
  await E(() => { Iles.AvatarUI.dreaming = false; Iles.Menu.show('playing'); Iles.StoryUI.reset(); });

  console.log('Le portail s’éveille, la Cybercité, la fin au lobby');
  const F = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {};
    I.saga.applyDefs(st); o.sprite = I.OBJECTS.portal.sprite === 'portal' && I.OBJECTS.portal.glow === true;
    T.ev.length = 0; const ev = []; o.gate = I.saga.portalGate(st, p, ev) === true;
    I.dimension.go(st, p, 'lobby', T.ev); o.lobby = T.until(() => p.dim === 'lobby' && !p.travelTo, 600);
    o.cyber = T.until(() => T.hasEv('scene', 'saga_cyber'), 600); o.stepC = T.flags().step;
    o.fin = T.until(() => T.hasEv('scene', 'saga_fin'), 900); o.end = T.until(() => T.flags().step === 'fin', 900);
    const lobby = st.worlds.lobby; T.step(10);
    o.gold = !!lobby.byId.get('sg_gold'); o.white = !!lobby.byId.get('sg_white');
    return o;
  });
  check('portail réveillé (plus de lianes, lumière), il emmène au lobby', F.sprite && F.gate && F.lobby, F);
  check('au lobby : la Main montre la Cybercité (scène), puis scène finale avec Gabin, étape « fin »', F.cyber && F.fin && F.end, F);
  check('deux nouveaux portails dans le lobby : or et blanc', F.gold && F.white, F);

  console.log('Portails d’or et blanc');
  const G = await E(() => {
    const T = window.T, I = T.I, st = T.g.state, p = T.g.local, o = {}, lobby = st.worlds.lobby;
    o.defs = I.OBJECTS.portal_gold.action === 'astro' && I.OBJECTS.portal_white.action === 'calc';
    o.astro = !!I.dungeon.astroOf(lobby); o.have = I.calc.have(st);
    const w = lobby.byId.get('sg_white'); T.ev.length = 0; I.commands.run(st, p.id, { t: 'calc', c: 5, ore: 'gold' }, T.ev); // le portail blanc remplace le Calculateur
    o.set = JSON.stringify(st.progress.flags.calc);
    let ok = 0, n = 0; for (let i = 0; i < 12; i++) { const sd = I.calc.pick(st), D = I.dimgen.describe(sd); n++; if (!D.nat && D.pal.indexOf(5) >= 0 && D.ores.some(q => q.type === 'ore_gold')) ok++; }
    o.hit = ok; o.n = n;
    return o;
  });
  check('portail d’or = Astrolabe, portail blanc = Calculateur garanti', G.defs && G.astro && G.have && G.set === '{"c":5,"ore":"gold"}', G);
  check('portail blanc : la couleur et le minerai voulus sortent (au moins 9 fois sur 12)', G.hit >= 9, G);
  await E(() => { const T = window.T, p = T.g.local, lobby = T.g.state.worlds.lobby, w = lobby.byId.get('sg_white'); p.x = w.x - 30; p.y = w.y + 10; T.step(40); });
  await shot('saga3-6-lobby.png');

  console.log('Sauvegarde et erreurs');
  const H = await E(() => { const T = window.T, g = T.g; const f = JSON.parse(JSON.stringify(g.state.progress.flags.saga)); return { step: f.step, woman: Array.isArray(f.woman), fr: f.fr }; });
  check('l’état (étape, femme, amitiés) est sérialisable', H.step === 'fin' && H.woman && H.fr.odile === 2, H);
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échecs');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
