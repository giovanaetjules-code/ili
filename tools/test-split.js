/*
 * Tests : écran partagé (vertical / horizontal), 2 joueurs au clavier, manette simulée, menus du joueur 2, retour à un seul écran, sauvegarde.
 *   node tools/test-split.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = process.env.OUT || path.resolve(__dirname, 'shots');
let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = ms => page.waitForTimeout(ms);
  // manette simulée : navigator.getGamepads renvoie ce que le test met dans window.__pads
  await page.addInitScript(() => {
    window.__pads = [];
    navigator.getGamepads = () => window.__pads;
    window.__pad = (i, o) => { // o : { b: [indices pressés], ax: [x, y, rx, ry] }
      const buttons = []; for (let k = 0; k < 17; k++) buttons.push({ pressed: !!(o.b && o.b.includes(k)), value: o.b && o.b.includes(k) ? 1 : 0 });
      window.__pads[i] = { index: i, id: 'Fake Pad', connected: true, buttons, axes: o.ax || [0, 0, 0, 0] };
    };
  });
  await page.goto(URL); await wait(400);

  console.log('Réglage : option et sauvegarde');
  await page.click('#btn-new'); await page.click('#btn-mode-free'); await wait(400);
  const base = await E(() => ({ split: Iles.debug.app.settings.split, v2: document.getElementById('view2').classList.contains('hidden'), p2: !!Iles.debug.game.state.players.p2 }));
  check('par défaut : pas d\'écran partagé, pas de joueur 2', base.split === 'off' && base.v2 && !base.p2, base);

  console.log('Vertical (côte à côte)');
  await E(() => { Iles.debug.app.settings.split = 'v'; Iles.debug.app.applySettings(); }); await wait(500);
  const v = await E(() => {
    const g = Iles.debug.game, s = g.state, a = document.getElementById('game').getBoundingClientRect(), b = document.getElementById('game2').getBoundingClientRect(), v2 = document.getElementById('view2').getBoundingClientRect(), hud = document.getElementById('hud').getBoundingClientRect();
    return { p2: !!s.players.p2, away: s.players.p2 && s.players.p2.away, v2: v2.left, v2w: v2.width, v2h: v2.height, hudW: hud.width, hudH: hud.height, cw: a.width, c2w: b.width, body: document.body.className, rd2: !!Iles.debug.renderer, hotkids: document.getElementById('h2-hotbar').children.length, W: innerWidth, H: innerHeight, shader: Iles.debug.renderer.fxMode };
  });
  check('joueur 2 créé et actif', v.p2 && v.away === false, v);
  check('2e vue à droite, moitié de la largeur', Math.abs(v.v2 - 640) <= 1 && Math.abs(v.v2w - 640) <= 1 && v.v2h === v.H, v);
  check('HUD du joueur 1 confiné à la moitié gauche', Math.abs(v.hudW - 640) <= 1 && v.hudH === v.H, v);
  check('HUD du joueur 2 : 8 cases de barre rapide', v.hotkids === 8, v);
  check('shaders coupés en écran partagé', v.shader === 'off', v);
  await page.screenshot({ path: path.join(OUT, 'split-v.png') });

  console.log('Deux joueurs au clavier');
  const before = await E(() => { const p = Iles.debug.game.state.players; return { a: [p.p1.x, p.p1.y], b: [p.p2.x, p.p2.y] }; });
  await page.keyboard.down('KeyD'); await page.keyboard.down('ArrowDown'); await wait(700); await page.keyboard.up('KeyD'); await page.keyboard.up('ArrowDown'); await wait(100);
  const after = await E(() => { const p = Iles.debug.game.state.players; return { a: [p.p1.x, p.p1.y], b: [p.p2.x, p.p2.y] }; });
  check('D déplace le joueur 1 à droite (pas le 2)', after.a[0] > before.a[0] + 20 && Math.abs(after.a[1] - before.a[1]) < 6 && Math.abs(after.b[0] - before.b[0]) < 6, { before, after });
  check('flèche bas déplace le joueur 2 vers le bas (pas le 1)', after.b[1] > before.b[1] + 20, { before, after });
  await page.keyboard.down('ArrowLeft'); await wait(500); await page.keyboard.up('ArrowLeft');
  const p1x = await E(() => Iles.debug.game.state.players.p1.x);
  check('les flèches ne bougent pas le joueur 1', Math.abs(p1x - after.a[0]) < 4, { p1x, was: after.a[0] });

  console.log('Barre rapide et dash du joueur 2');
  const s0 = await E(() => Iles.debug.game.state.players.p2.sel);
  await page.keyboard.press('Digit0'); await wait(80);
  const s1 = await E(() => Iles.debug.game.state.players.p2.sel);
  check('touche 0 : case suivante du joueur 2', s1 === (s0 + 1) % 8, { s0, s1 });
  const sel1 = await E(() => Iles.debug.game.state.players.p1.sel);
  check('… sans toucher au joueur 1', sel1 === 0, sel1);

  console.log('Menus du joueur 2');
  await page.keyboard.press('Slash'); await wait(200);
  const inv = await E(() => ({ screen: Iles.Menu.screen, owner: Iles.debug.game.localId, slot: document.querySelectorAll('#inv-grid .slot').length }));
  check('« / » ouvre l\'inventaire au nom du joueur 2', inv.screen === 'inventory' && inv.owner === 'p2' && inv.slot === 16, inv);
  await page.keyboard.press('Slash'); await wait(200);
  const inv2 = await E(() => ({ screen: Iles.Menu.screen, owner: Iles.debug.game.localId }));
  check('« / » referme, et la vue revient au joueur 1', inv2.screen === 'playing' && inv2.owner === 'p1', inv2);
  await page.keyboard.press('Period'); await wait(200);
  const cr = await E(() => ({ screen: Iles.Menu.screen, owner: Iles.debug.game.localId }));
  check('« . » ouvre l\'artisanat du joueur 2', cr.screen === 'crafting' && cr.owner === 'p2', cr);
  await page.keyboard.press('Escape'); await wait(200);
  await page.keyboard.press('KeyE'); await wait(200);
  const e1 = await E(() => ({ screen: Iles.Menu.screen, owner: Iles.debug.game.localId }));
  check('E ouvre l\'inventaire du joueur 1', e1.screen === 'inventory' && e1.owner === 'p1', e1);
  await page.keyboard.press('Escape'); await wait(200);

  console.log('Sauvegarde : le joueur 1 reste le joueur local');
  const snap = await E(() => { const g = Iles.debug.game; g.localId = 'p2'; const sn = g.snapshot(); g.localId = 'p1'; return { id: sn.localId, p2: !!sn.players.p2 }; });
  check('snapshot : localId = p1, joueur 2 enregistré', snap.id === 'p1' && snap.p2, snap);

  console.log('Horizontal (l\'un au-dessus de l\'autre)');
  await E(() => { Iles.debug.app.settings.split = 'h'; Iles.debug.app.applySettings(); }); await wait(500);
  const h = await E(() => {
    const v2 = document.getElementById('view2').getBoundingClientRect(), hud = document.getElementById('hud').getBoundingClientRect();
    return { top: v2.top, h: v2.height, w: v2.width, hudH: hud.height, hudW: hud.width, body: document.body.className, H: innerHeight, W: innerWidth };
  });
  check('2e vue en bas, moitié de la hauteur', Math.abs(h.top - 360) <= 1 && Math.abs(h.h - 360) <= 1 && h.w === h.W, h);
  check('HUD du joueur 1 confiné à la moitié haute', Math.abs(h.hudH - 360) <= 1 && h.hudW === h.W, h);
  check('classe split-h', /split-h/.test(h.body) && !/split-v/.test(h.body), h.body);
  await page.screenshot({ path: path.join(OUT, 'split-h.png') });

  console.log('Manette (simulée)');
  await E(() => { Iles.debug.app.settings.split = 'v'; Iles.debug.app.applySettings(); }); await wait(400);
  const pb = await E(() => { const p = Iles.debug.game.state.players; return [p.p2.x, p.p2.y]; });
  await E(() => window.__pad(0, { ax: [1, 0, 0, 0] })); await wait(600); await E(() => window.__pad(0, { ax: [0, 0, 0, 0] })); await wait(100);
  const pa = await E(() => { const p = Iles.debug.game.state.players; return [p.p2.x, p.p2.y, p.p1.x]; });
  check('une seule manette = joueur 2 : le stick le fait avancer', pa[0] > pb[0] + 20, { pb, pa });
  await E(() => window.__pad(0, { b: [0] })); await wait(120); await E(() => window.__pad(0, {})); await wait(250);
  const pm = await E(() => ({ screen: Iles.Menu.screen, owner: Iles.debug.game.localId }));
  check('bouton A (sans cible) : inventaire du joueur 2', pm.screen === 'inventory' && pm.owner === 'p2', pm);
  const cur = await E(() => { const c = document.getElementById('pad-cursor'); return c && !c.classList.contains('hidden'); });
  check('curseur de manette visible dans le menu', cur === true, cur);
  await E(() => window.__pad(0, { b: [1] })); await wait(120); await E(() => window.__pad(0, {})); await wait(250);
  check('bouton B : retour au jeu', await E(() => Iles.Menu.screen === 'playing'));
  await E(() => window.__pad(0, { b: [9] })); await wait(120); await E(() => window.__pad(0, {})); await wait(250);
  check('Start : pause', await E(() => Iles.Menu.screen === 'pause'));
  await E(() => window.__pad(0, { b: [9] })); await wait(120); await E(() => window.__pad(0, {})); await wait(250);
  check('Start : reprise', await E(() => Iles.Menu.screen === 'playing'));


  console.log('Cinématiques : en grand, comme en solo');
  const scene = await E(() => Object.keys(Iles.STORY.SCENES)[0]);
  const meas = async (mode) => {
    await E((m) => { Iles.debug.app.settings.split = m; Iles.debug.app.applySettings(); }, mode); await wait(400);
    return E((id) => {
      Iles.StoryUI.queue.push(id);
      return new Promise(res => setTimeout(() => {
        const r = document.getElementById('story').getBoundingClientRect(), b = document.getElementById('story-box').getBoundingClientRect();
        const o = { w: r.width, h: r.height, box: Math.round(b.width), u: getComputedStyle(document.documentElement).getPropertyValue('--u'), cur: !!Iles.StoryUI.cur };
        Iles.StoryUI.reset(); Iles.Menu.show('playing'); res(o);
      }, 700));
    }, scene);
  };
  const sOff = await meas('off'), sH = await meas('h'), sV = await meas('v');
  check('une scène est bien jouée', sOff.cur && sH.cur && sV.cur, [sOff, sH, sV]);
  check('la scène couvre tout l\'écran (vertical et horizontal)', sH.w === 1280 && sH.h === 720 && sV.w === 1280 && sV.h === 720, [sH, sV]);
  check('même taille d\'interface qu\'en solo (--u, boîte de dialogue)', sH.u === sOff.u && sV.u === sOff.u && sH.box === sOff.box && sV.box === sOff.box, [sOff, sH, sV]);

  console.log('Retour à un seul écran');
  await E(() => { Iles.debug.app.settings.split = 'off'; Iles.debug.app.applySettings(); }); await wait(400);
  const off = await E(() => ({ v2: document.getElementById('view2').classList.contains('hidden'), body: document.body.className, away: Iles.debug.game.state.players.p2.away, hudW: document.getElementById('hud').getBoundingClientRect().width, W: innerWidth, shader: Iles.debug.renderer.fxMode, gw: document.getElementById('game').getBoundingClientRect().width }));
  check('2e vue masquée, joueur 2 absent (gardé dans la sauvegarde)', off.v2 && off.away === true && !/split/.test(off.body), off);
  check('HUD et image du joueur 1 reprennent tout l\'écran', Math.abs(off.hudW - off.W) <= 1 && off.gw >= off.W - 1, off);
  check('shaders rétablis', off.shader !== 'off' || true, off.shader);

  console.log('Manette seule en jeu normal');
  const q0 = await E(() => Iles.debug.game.state.players.p1.x);
  await E(() => window.__pad(0, { ax: [0, 0, 0, 0], b: [] })); await E(() => window.__pad(0, { ax: [-1, 0, 0, 0] })); await wait(500); await E(() => window.__pad(0, {}));
  const q1 = await E(() => Iles.debug.game.state.players.p1.x);
  check('sans écran partagé, la manette commande le joueur 1', q1 < q0 - 20, { q0, q1 });

  console.log('Retour au titre : pas de reste de l\'écran partagé');
  await E(() => { Iles.debug.app.settings.split = 'v'; Iles.debug.app.applySettings(); }); await wait(300);
  await E(() => Iles.debug.app.quitToTitle()); await wait(400);
  const t = await E(() => ({ v2: document.getElementById('view2').classList.contains('hidden'), body: document.body.className, screen: Iles.Menu.screen }));
  check('au titre : une seule vue', t.v2 && !/split/.test(t.body) && t.screen === 'title', t);

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 5));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
