/*
 * Test « Table de maison » (interface en 4 étapes) : navigation, choix du modèle, matériaux, dessin de l'intérieur, plan dessiné.
 *   node tools/test-house-ui.js     (variables : PLAYWRIGHT_PATH, CHROMIUM)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const errors = [];
  const A = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage();
  A.on('pageerror', e => errors.push('pageerror: ' + e.message));
  A.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g/i.test(m.text())) errors.push('console: ' + m.text()); });
  await A.goto(URL); await A.waitForTimeout(400);
  await A.click('#btn-new'); await A.click('#btn-mode-free'); await A.waitForTimeout(500);
  const E = (fn, arg) => A.evaluate(fn, arg), wait = ms => A.waitForTimeout(ms);
  const shot = n => A.screenshot({ path: path.join(__dirname, 'shots', n) });

  await E(() => { const p = Iles.debug.game.local; p.inv.add('plank', 40); p.inv.add('stone', 20); p.inv.add('wood', 5); const o = Iles.debug.game.state.world.addStructure('house_table', 20, 20, null); p.x = o.x; p.y = o.y + 9; window.__ht = o.id; Iles.Menu.openHouse(o.id); });
  await wait(300);
  const vis = () => E(() => [...document.querySelectorAll('#screen-house .hw-step')].filter(e => e.classList.contains('on')).map(e => e.dataset.step).join());
  check('l’écran s’ouvre sur l’étape 1 (modèle), « Précédent » désactivé', await E(() => Iles.Menu.screen === 'house' && document.getElementById('btn-house-prev').disabled && document.querySelectorAll('#hw-steps .hw-chip').length === 4 && document.querySelectorAll('#house-models .fmodel').length === 3) && await vis() === '0');
  await shot('62-maison-etape1.png');
  await A.click('#house-models .fmodel[data-m="manor"]'); await wait(100);
  check('choisir un modèle le sélectionne', await E(() => Iles.HouseUI.model === 'manor'));
  await A.click('#btn-house-next'); await wait(100);
  check('étape 2 : emplacements et sac visibles', await vis() === '1' && await E(() => document.querySelectorAll('#house-slots .fslot').length === 3));
  const bag = async id => E(id => Iles.debug.game.local.inv.slots.findIndex(s => s && s.id === id), id);
  await A.click('#house-inv .slot[data-i="' + await bag('plank') + '"]'); await wait(60);
  await A.click('#house-inv .slot[data-i="' + await bag('stone') + '"]'); await wait(60);
  await A.click('#house-inv .slot[data-i="' + await bag('wood') + '"]'); await wait(60);
  check('trois matériaux posés, l’étape 2 est cochée à l’étape suivante', await E(() => Iles.HouseUI.mats.every(Boolean)));
  await shot('63-maison-etape2.png');
  await A.click('#btn-house-next'); await wait(100);
  check('étape 3 : damier d’intérieur', await vis() === '2' && await E(() => document.querySelectorAll('#house-grid .hc').length === Iles.HOUSE.GW * Iles.HOUSE.GH));
  const n0 = await E(() => Iles.HouseUI.cells.reduce((a, b) => a + b, 0));
  await A.click('#house-grid .hc[data-k="0"]'); await wait(60);
  check('un clic sur une case l’allume', await E(() => Iles.HouseUI.cells[0] === 1));
  await A.click('#btn-house-clear'); await wait(60);
  check('« Effacer l’intérieur » vide le damier ; le plan n’est alors pas valide', await E(() => Iles.HouseUI.cells.every(c => !c)));
  await A.click('#btn-house-next'); await wait(100);
  check('étape 4 : « Dessiner le plan » désactivé tant que l’intérieur est trop petit', await vis() === '3' && await E(() => document.getElementById('btn-house-make').disabled));
  await A.click('#hw-steps .hw-chip[data-st="2"]'); await wait(80);
  for (const k of [11, 12, 13, 21, 22, 23]) await A.click('#house-grid .hc[data-k="' + k + '"]');
  await A.click('#hw-steps .hw-chip[data-st="3"]'); await wait(100);
  check('intérieur valide : le bouton s’active et le récapitulatif liste les matériaux', await E(() => !document.getElementById('btn-house-make').disabled && /Plan|Manoir|Maison|Villa|Demeure/i.test(document.getElementById('house-info').textContent) && document.querySelectorAll('#house-info .fpart').length === 3), await E(() => document.getElementById('house-info').textContent));
  await shot('64-maison-etape4.png');
  const before = await E(() => Iles.debug.game.local.inv.slots.filter(s => s && s.id.startsWith('hp:')).length);
  await A.click('#btn-house-make'); await wait(400);
  const after = await E(() => Iles.debug.game.local.inv.slots.filter(s => s && s.id.startsWith('hp:')).length);
  check('le plan est dessiné et arrive dans le sac', after === before + 1, [before, after, await E(() => document.getElementById('house-note').textContent)]);
  await A.keyboard.press('Escape'); await wait(150);
  check('Échap ferme l’écran', await E(() => Iles.Menu.screen === 'playing'));
  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
