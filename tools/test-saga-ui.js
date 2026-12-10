/*
 * Test « histoire : interface réelle » : boucle de jeu normale (pas de pas manuels). Prologue → choix à droite avec la barre du locuteur, aucune attente fixe,
 * bulle de Gabin fermable (X / clic), annonce et tableau de quête, portail brisé, Main de Dieu en bac à sable.   node tools/test-saga-ui.js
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
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  const until = async (fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await E(fn, arg)) return Date.now() - t0; await wait(120); } return -1; };
  await page.goto(URL); await wait(400);
  await E(() => { Iles.debug.app.newGame('saga'); }); await wait(400);
  await page.fill('#av-name', 'Léo'); await page.click('#av-ok'); await wait(300);

  console.log('Prologue : le choix arrive dès la scène finie, à droite, avec la barre du locuteur');
  check('la scène du réveil démarre', await until(() => !!Iles.StoryUI.cur && Iles.StoryUI.cur.id === 'saga_wake', 4000) >= 0);
  await E(() => Iles.StoryUI.skip());
  const t1 = await until(() => !!Iles.StoryUI.choice, 8000);
  check('choix « Qui es-tu ? / Où suis-je ? » en moins de 3 s après la scène', t1 >= 0 && t1 < 3000, t1);
  const C1 = await E(() => { const c = document.getElementById('choice'), b = document.getElementById('bark'), r = document.querySelector('#choice .choice-box').getBoundingClientRect(); return { side: c.classList.contains('side'), cx: Math.round(r.left + r.width / 2), W: innerWidth, bark: !b.classList.contains('hidden'), name: document.getElementById('bark-name').textContent, txt: document.getElementById('bark-text').textContent, n: document.querySelectorAll('#choice-opts button').length }; });
  check('choix sur la moitié droite de l’écran, 2 réponses', C1.side && C1.cx > C1.W * 0.6 && C1.n === 2, C1);
  check('la barre de Gabin reste visible avec sa phrase', C1.bark && /\?\?\?/.test(C1.name) && /réveilles/.test(C1.txt), C1);
  await shot('saga-ui-1-choix.png');
  await page.click('#choice-opts button:nth-child(1)');
  check('le choix se ferme (et la barre aussi)', await until(() => !Iles.StoryUI.choice && document.getElementById('bark').classList.contains('hidden') && !!Iles.StoryUI.cur, 3000) >= 0);
  await E(() => Iles.StoryUI.skip());
  check('2e choix, de même, juste après la scène', await until(() => !!Iles.StoryUI.choice && Iles.StoryUI.choice.id === 'sg_q2', 4000) >= 0);
  await page.click('#choice-opts button:nth-child(1)');
  for (let i = 0; i < 6; i++) { await until(() => !!Iles.StoryUI.cur, 4000); await E(() => Iles.StoryUI.skip()); await wait(300); }
  check('on arrive à la première quête (étape « tuto ») sans rester coincé', await until(() => Iles.debug.game.state.progress.flags.saga.step === 'tuto', 6000) >= 0, await E(() => Iles.debug.game.state.progress.flags.saga));
  await E(() => { const SU = Iles.StoryUI; if (SU.cur) SU.skip(); });
  const bn = await until(() => { const b = document.querySelector('#hud .quest-banner'); return b && /Nouvelle quête : Les bases/.test(b.textContent); }, 3000); // (le bandeau reste 6 s : on lit son texte, il a pu se refermer pendant les scènes passées)
  check('annonce « Quête : Les bases » dès la fin de l’introduction', bn >= 0, await E(() => document.querySelector('#hud .quest-banner').textContent));
  await shot('saga-ui-1b-annonce.png'); await wait(1500);

  console.log('Quête annoncée');
  const Q = await E(() => { const t = document.getElementById('tracker'); return { cls: t.className, txt: t.textContent, vis: t.offsetParent !== null || getComputedStyle(t).display !== 'none', msg: document.getElementById('hud') ? (document.getElementById('hud').textContent || '').slice(0, 200) : '' }; });
  check('tableau de quête affiché (objectif + tâches)', /./.test(Q.txt) && Q.vis && !/hidden/.test(Q.cls), Q);
  await shot('saga-ui-2-quete.png');

  console.log('Bulle de Gabin');
  const B = await E(() => {
    const I = Iles, g = I.debug.game, SU = I.StoryUI, o = {}; const gab = g.state.world.objects.find(x => x.type === 'npc_gabin'); o.gab = !!gab;
    I.debug.game.local.x = gab.x; I.debug.game.local.y = gab.y + 14; return o;
  });
  await wait(200);
  await E(() => { Iles.debug.game.state.progress.flags.saga.step; Iles.saga.talk(Iles.debug.game.state, Iles.debug.game.local, Iles.debug.game.state.world.objects.find(x => x.type === 'npc_gabin'), []); });
  await E(() => { const e = { type: 'bark', id: 'saga_talk_tuto', who: ['p1'] }; Iles.StoryUI.onEvent(e); Iles.StoryUI.onEvent(e); Iles.StoryUI.onEvent(e); });
  await wait(700);
  const B1 = await E(() => ({ vis: !document.getElementById('bark').classList.contains('hidden'), hint: document.getElementById('bark-hint').textContent, q: Iles.StoryUI.barks.length }));
  check('la bulle s’affiche avec « X / toucher : fermer » ; la même réplique n’est pas empilée', B1.vis && /X/.test(B1.hint) && B1.q === 0, B1);
  await page.keyboard.press('KeyX'); await wait(150);
  check('X ferme la bulle', await E(() => document.getElementById('bark').classList.contains('hidden') && !Iles.StoryUI.bark));
  await E(() => Iles.StoryUI.onEvent({ type: 'bark', id: 'saga_talk_tuto', who: ['p1'] })); await wait(500);
  await page.click('#bark'); await wait(150);
  check('un clic (ou un toucher) ferme aussi la bulle', await E(() => document.getElementById('bark').classList.contains('hidden') && !Iles.StoryUI.bark));

  console.log('Portail brisé');
  const P = await E(() => { const I = Iles, d = I.OBJECTS.portal; I.saga.applyDefs(I.debug.game.state); const a = d.sprite, ga = d.glow; const fl = I.debug.game.state.progress.flags.saga; const st = fl.step; fl.step = 'lobby'; I.saga.applyDefs(I.debug.game.state); const b = d.sprite, gb = d.glow; fl.step = st; I.saga.applyDefs(I.debug.game.state); return { a, ga, b, gb, has: !!I.debug.renderer.S.obj.portal_broken }; });
  check('portail : sprite « brisé » avant la réparation, normal après', P.a === 'portal_broken' && P.ga === false && P.b === 'portal' && P.gb === true && P.has, P);
  await E(() => { const g = Iles.debug.game, p = g.local, po = g.state.world.objects.find(x => x.type === 'portal'); Iles.debug.cam && 0; p.x = po.x; p.y = po.y + 40; }); await wait(900);
  await shot('saga-ui-3-portail-brise.png');

  console.log('Main de Dieu en bac à sable');
  await E(() => { Iles.debug.app.newGame('free'); }); await wait(500);
  const S = await E(() => {
    const I = Iles, g = I.debug.game, st = g.state, p = g.local, o = {}, ev = [];
    st.world.objects.length; const sp = st.worlds.lobby || null;
    I.dimension.go(st, p, 'lobby', ev); for (let i = 0; i < 90; i++) g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL) }, 1 / 60);
    p.inv.add('god_hand', 1); const slot = p.inv.slots.findIndex(s => s && s.id === 'god_hand'); p.sel = slot;
    const btn = st.world.objects.find(x => x.type === 'red_button'); o.btn = !!btn;
    o.sprite0 = I.OBJECTS.red_button.sprite;
    const ev2 = []; o.pressed = I.saga.press(st, p, ev2); g.takeEvents();
    o.flag = st.progress.flags.godHand === true; o.consumed = !p.inv.slots.some(s => s && s.id === 'god_hand'); o.sprite1 = I.OBJECTS.red_button.sprite; o.label = I.OBJECTS.red_button.label;
    const ev3 = []; o.again = I.saga.press(st, p, ev3); o.openHand = ev3.some(e => e.type === 'openHand'); // ensuite : la Main ouvre son écran de choix
    return o;
  });
  check('bac à sable : la Main de Dieu se pose, remplace le bouton et est consommée', S.btn && S.pressed && S.flag && S.consumed && S.sprite1 === 'god_hand_obj' && /Main/.test(S.label) && S.again === true && S.openHand, S);
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
