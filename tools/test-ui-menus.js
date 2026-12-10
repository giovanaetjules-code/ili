/*
 * Tests des écrans pause (carnet de bord), options (cartes, commandes repliables) et inventaire (barre rapide en bas).
 *   node tools/test-ui-menus.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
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
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await page.click('#btn-mode-free'); await wait(400);

  console.log('Inventaire : barre rapide en bas de l\'écran');
  await E(() => Iles.Menu.show('inventory')); await wait(150);
  const inv = await E(() => ({
    grid: document.querySelectorAll('#inv-grid .slot').length, hot: document.querySelectorAll('#inv-hot .slot').length,
    keys: document.querySelectorAll('#inv-hot .key').length, inside: !!document.querySelector('.inv-box #inv-hot'),
    hotY: document.getElementById('inv-hot').getBoundingClientRect().bottom, vh: innerHeight,
    boxBottom: document.querySelector('.inv-box').getBoundingClientRect().bottom, hotTop: document.getElementById('inv-hot').getBoundingClientRect().top,
    doll: !!document.getElementById('inv-doll'), armor: document.querySelectorAll('#inv-armor .aslot').length,
  }));
  check('grille : 16 cases ; barre rapide : 8 cases numérotées', inv.grid === 16 && inv.hot === 8 && inv.keys === 8, inv);
  check('la barre rapide est hors du panneau, en bas de l\'écran', !inv.inside && inv.hotY > inv.vh - 40 && inv.hotTop > inv.boxBottom - 2, inv);
  check('personnage et 4 emplacements d\'armure', inv.doll && inv.armor === 4, inv);

  console.log('Pause : carnet de bord');
  await E(() => Iles.Menu.show('pause')); await wait(150);
  const pa = await E(() => ({ rows: document.querySelectorAll('#pause-info .pi-row').length, txt: document.getElementById('pause-info').innerText, btns: document.querySelectorAll('#pause-side .btn').length }));
  check('carnet : jour, lieu, joueurs, recettes, dimensions', pa.rows >= 5 && /Jour/.test(pa.txt) && /Lieu/.test(pa.txt) && /Recettes/.test(pa.txt) && /Dimensions/.test(pa.txt), pa);
  check('8 boutons dans le menu latéral (dont « Mon avatar » et « Sauvegarder sous… »)', pa.btns === 8, pa);

  console.log('Options : cartes et commandes repliables');
  await E(() => Iles.Menu.show('options')); await wait(150);
  const o1 = await E(() => ({ cards: document.querySelectorAll('.opt-card').length, hidden: document.getElementById('controls-list').classList.contains('hidden') }));
  check('4 cartes (image, son, manette et tactile, jeu) ; commandes repliées au départ', o1.cards === 4 && o1.hidden, o1);
  await page.click('#btn-controls');
  const o2 = await E(() => ({ hidden: document.getElementById('controls-list').classList.contains('hidden'), t: document.getElementById('btn-controls').innerText }));
  check('clic : commandes dépliées', !o2.hidden, o2);
  await page.click('#btn-controls');
  check('second clic : repliées', await E(() => document.getElementById('controls-list').classList.contains('hidden')));

  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
