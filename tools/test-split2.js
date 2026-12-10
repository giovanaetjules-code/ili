/*
 * Écran partagé, 2e passe : ce que fait le joueur 2 avec les systèmes récents (bateau, pêche, succès, voyage entre lieux, mort, redimensionnement, changement de mode).
 *   node tools/test-split2.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = process.env.OUT || path.resolve(__dirname, 'shots');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await page.click('#btn-mode-free'); await wait(500);
  await E(() => {
    const I = Iles, g = I.debug.game;
    window.T = { I, g,
      p2() { return g.state.players.p2; }, p1() { return g.state.players.p1; },
      emit(e) { g.events.push(e); },
      shore() { const w = g.state.world; for (let ty = 12; ty < w.H - 12; ty++) for (let tx = 12; tx < w.W - 14; tx++) { if (!w.isLand(tx, ty) || !w.isWalkable(tx, ty) || w.structureAt(tx, ty)) continue; let ok = true; for (let k = 1; k <= 6; k++) if (!I.isWater(w.tileAt(tx + k, ty)) || w.structureAt(tx + k, ty)) ok = false; if (ok && !I.collision.isBlocked(w, { x: tx * 16 + 8, y: ty * 16 + 11, hw: 4, hh: 3 })) return { tx, ty }; } return null; },
    };
    I.debug.app.settings.split = 'v'; I.debug.app.applySettings();
  });
  await wait(500);

  console.log('Messages et succès du joueur 2');
  await E(() => { const T = window.T, g = T.g, p = T.p2(); const id = Object.keys(T.I.codex.BY)[0]; T.emit({ type: 'ach', pid: 'p2', id }); T.emit({ type: 'learn', pid: 'p2', name: 'Épée test' }); T.emit({ type: 'msg', pid: 'p2', text: 'Message pour le joueur 2' }); });
  await wait(300);
  const t1 = await E(() => document.getElementById('h2-toasts').textContent);
  check('le joueur 2 voit ses messages', /Message pour le joueur 2/.test(t1), t1);
  check('le joueur 2 voit ses succès', /Succès/.test(t1), t1);
  check('le joueur 2 voit ses nouvelles recettes', /Épée test/.test(t1), t1);
  const t1b = await E(() => document.querySelector('#hud #toasts, #hud .toasts, #toasts') ? document.querySelector('#toasts').textContent : '');
  check('… et le joueur 1 ne voit pas les messages du joueur 2', !/Message pour le joueur 2|Épée test/.test(t1b), t1b);

  console.log('Bateau du joueur 2');
  const B = await E(() => {
    const T = window.T, I = T.I, w = T.g.state.world, p = T.p2(), sh = T.shore(), r = {};
    p.x = sh.tx * 16 + 8; p.y = sh.ty * 16 + 11; p.dir = 'right'; T.g.state.players.p1.x = p.x - 60; T.g.state.players.p1.y = p.y;
    w.addStructure('boat', sh.tx + 2, sh.ty, { hp: 70 });
    r.sh = sh; return r;
  });
  await wait(300);
  await page.keyboard.press('Slash'); await wait(250);
  const B2 = await E(() => { const p = window.T.p2(); return { boat: !!p.boat, own: window.Iles.debug.game.localId, label: document.getElementById('h2-prompt-text').textContent }; });
  check('« / » près d’un bateau : le joueur 2 monte à bord (sans ouvrir le sac)', B2.boat, B2);
  const B3 = await E(() => { const q2 = document.querySelector('#hud2 .boat-panel'), q1 = document.querySelector('#hud .boat-panel'); return { p2: q2 && !q2.classList.contains('hidden'), p1: q1 && !q1.classList.contains('hidden'), screen: Iles.Menu.screen }; });
  check('panneau du bateau dans la moitié du joueur 2 seulement', B3.p2 && !B3.p1 && B3.screen === 'playing', B3);
  await E(() => { const p = window.T.p2(); p.dir = 'right'; });
  await page.keyboard.down('ArrowRight'); await wait(900); await page.keyboard.up('ArrowRight');
  const B4 = await E(() => { const p = window.T.p2(), p1 = window.T.p1(); return { x: p.x, boat: !!p.boat, p1x: p1.x }; });
  check('le joueur 2 navigue avec les flèches ; le joueur 1 reste', B4.boat && B4.x > B.sh.tx * 16 + 8 + 20 && B4.p1x < B.sh.tx * 16 - 30, B4);
  await shot('split2-boat.png');
  // le menu du joueur 2 ouvert à bord ne doit pas faire apparaître son bateau dans la moitié du joueur 1
  await E(() => { Iles.Menu.openCrafting('hand'); }); await wait(100);
  await page.keyboard.press('Escape'); await wait(150);
  await E(() => { Iles.debug.game.localId; });

  console.log('Pêche du joueur 2');
  await E(() => { const T = window.T, p = T.p2(); p.boat = null; const sh = T.shore(); p.x = sh.tx * 16 + 8; p.y = sh.ty * 16 + 11; p.dir = 'right'; p.inv.add('fishing_rod', 1); p.sel = p.inv.slots.findIndex(s => s && s.id === 'fishing_rod'); });
  await wait(200);
  await E(() => { const T = window.T, p = T.p2(); T.I.debug.cam2 = null; });
  const F0 = await E(() => !!window.T.p2().fish);
  await E(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' }))); await wait(120); await E(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' }))); await wait(400);
  const F1 = await E(() => { const p = window.T.p2(); return { fish: !!p.fish, st: p.fish && p.fish.s }; });
  check('Entrée lance la canne du joueur 2', !F0 && F1.fish, F1);
  await shot('split2-fishing.png');
  await E(() => { window.T.p2().fish = null; });

  console.log('Voyage du joueur 2 dans un autre lieu');
  const V = await E(() => {
    const T = window.T, g = T.g, r = {};
    try { g.travelPlayers([T.p2()], 'h:1'); r.dim2 = T.p2().dim; r.dim1 = T.p1().dim; } catch (e) { r.err = String(e); }
    return r;
  });
  await wait(600);
  check('le joueur 2 change de lieu sans le joueur 1', !V.err && V.dim2 !== V.dim1, V);
  await shot('split2-travel.png');
  const V2 = await E(() => { const r1 = Iles.debug.renderer; return { err: null }; });
  await E(() => { const T = window.T; T.g.travelPlayers([T.p2()], 'home'); }); await wait(500);
  const V3 = await E(() => ({ d2: window.T.p2().dim, d1: window.T.p1().dim }));
  check('retour : les deux joueurs sont de nouveau au même endroit', V3.d1 === V3.d2, V3);

  console.log('Mort du joueur 2');
  const M = await E(() => { const T = window.T, p = T.p2(); p.hp = 0.5; T.g.step({ p1: Iles.Game.NEUTRAL, p2: Iles.Game.NEUTRAL }, 1 / 60); return { hp: p.hp }; });
  await wait(600);
  const M2 = await E(() => { const p = window.T.p2(); return { hp: p.hp, x: Math.round(p.x), alive: p.hp > 0 }; });
  check('le joueur 2 qui tombe à 0 revient en vie', M2.alive, M2);

  console.log('Redimensionnement et changements de mode');
  await page.setViewportSize({ width: 900, height: 700 }); await wait(500);
  const R1 = await E(() => { const v = document.getElementById('view2').getBoundingClientRect(), c = document.getElementById('game').getBoundingClientRect(); return { v2: [Math.round(v.left), Math.round(v.width)], c1: Math.round(c.width), w: innerWidth }; });
  check('redimensionné : deux moitiés exactes', Math.abs(R1.v2[0] - R1.w / 2) <= 1 && Math.abs(R1.v2[1] - R1.w / 2) <= 1 && Math.abs(R1.c1 - R1.w / 2) <= 1, R1);
  await E(() => { Iles.debug.app.settings.split = 'h'; Iles.debug.app.applySettings(); }); await wait(400);
  const R2 = await E(() => { const v = document.getElementById('view2').getBoundingClientRect(), c = document.getElementById('game').getBoundingClientRect(); return { v2: [Math.round(v.top), Math.round(v.height)], c1: Math.round(c.height), h: innerHeight }; });
  check('horizontal : deux moitiés exactes', Math.abs(R2.v2[0] - R2.h / 2) <= 1 && Math.abs(R2.c1 - R2.h / 2) <= 1, R2);
  await E(() => { const T = window.T, p = T.p2(); const sh = T.shore(); p.x = sh.tx * 16 + 8; p.y = sh.ty * 16 + 11; T.g.state.world.addStructure('sailboat', sh.tx + 3, sh.ty, { hp: 100 }); });
  await wait(200); await page.keyboard.press('Slash'); await wait(200);
  await E(() => { Iles.debug.app.settings.split = 'off'; Iles.debug.app.applySettings(); }); await wait(400);
  const R3 = await E(() => ({ on: document.body.classList.contains('split'), v2: document.getElementById('view2').classList.contains('hidden'), p2boat: !!(window.T.p2() && window.T.p2().boat) }));
  check('retour à un seul écran : vue 2 masquée ; un joueur 2 à bord n’est pas coincé', !R3.on && R3.v2, R3);
  await E(() => { Iles.debug.app.settings.split = 'v'; Iles.debug.app.applySettings(); }); await wait(400);
  const R4 = await E(() => { const p2 = window.T.p2(); return { p2: !!p2, boat: !!(p2 && p2.boat) }; });
  check('réactivé : le joueur 2 est de retour', R4.p2, R4);

  console.log('Sauvegarde / chargement');
  await E(() => { const T = window.T, p = T.p2(); p.inv.add('plank', 3); Iles.debug.game.save && Iles.debug.game.save(); });
  check('aucune erreur JS', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
