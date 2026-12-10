/*
 * Emplacements de sauvegarde : 5 slots, l'ancien reste le n°1, « Charger », « Nouvelle partie » (choix + confirmation), « Sauvegarder sous… », suppression.
 *   node tools/test-saves.js
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  console.log('Premier lancement');
  check('rien de sauvegardé : « Continuer » et « Charger » grisés', await E(() => document.getElementById('btn-continue').disabled && document.getElementById('btn-load').disabled));
  await page.click('#btn-new'); await wait(150);
  check('aucune sauvegarde : on passe directement au choix du mode', await E(() => Iles.Menu.screen === 'mode'));
  await page.click('#btn-mode-free'); await wait(300);
  const A = await E(() => { const g = Iles.debug.game; g.local.inv.add('plank', 7); Iles.debug.app.saveNow('manual'); return { slot: Iles.debug.app.slot, ls: Object.keys(localStorage).filter(k => k.indexOf('iles-derivantes:save') === 0) }; });
  check('première partie : emplacement 1, clé historique', A.slot === 1 && A.ls.indexOf('iles-derivantes:save') >= 0 && A.ls.every(k => !/:s\d/.test(k)), A);
  await E(() => Iles.debug.app.quitToTitle()); await wait(200);

  console.log('Nouvelle partie dans l’emplacement 3');
  await page.click('#btn-new'); await wait(150);
  check('une sauvegarde existe : écran des emplacements (5 cartes)', await E(() => Iles.Menu.screen === 'slots' && document.querySelectorAll('.slot-card').length === 5));
  const B = await E(() => [...document.querySelectorAll('.slot-card')].map(c => c.textContent.replace(/\s+/g, ' ').slice(0, 60)));
  check('emplacement 1 occupé, les autres vides', /Bac à sable/.test(B[0]) && /Vide/.test(B[1]) && /Vide/.test(B[4]), B);
  await page.click('.slot-card:nth-child(3) [data-act=pick]'); await wait(150);
  check('emplacement vide : pas de confirmation, choix du mode', await E(() => Iles.Menu.screen === 'mode'));
  await page.click('#btn-mode-free'); await wait(300);
  const C = await E(() => { const g = Iles.debug.game; g.local.inv.add('stone', 9); Iles.debug.app.saveNow('manual'); return { slot: Iles.debug.app.slot, keys: Object.keys(localStorage).filter(k => k.indexOf('iles-derivantes:save') === 0 && !/:bak/.test(k)).sort(), settings: JSON.parse(localStorage.getItem('iles-derivantes:settings')).slot }; });
  check('sauvegardé dans la clé « :s3 », l’ancienne partie intacte', C.slot === 3 && C.keys.join() === 'iles-derivantes:save,iles-derivantes:save:s3' && C.settings === 3, C);
  console.log('Sauvegarder sous… (copie vers l’emplacement 5)');
  await E(() => Iles.Menu.show('pause')); await page.click('#btn-saveas'); await wait(150);
  check('écran « Sauvegarder sous… », partie en cours marquée', await E(() => /Sauvegarder sous/.test(document.getElementById('slots-title').textContent) && !!document.querySelector('.slot-card.cur')));
  await page.click('.slot-card:nth-child(5) [data-act=pick]'); await wait(200);
  const D = await E(() => ({ slot: Iles.debug.app.slot, scr: Iles.Menu.screen, has: !!localStorage.getItem('iles-derivantes:save:s5') }));
  check('copie créée et on joue maintenant dans l’emplacement 5', D.slot === 5 && D.has && D.scr === 'pause', D);
  await E(() => Iles.debug.app.quitToTitle()); await wait(200);

  console.log('Continuer / Charger / Supprimer');
  const F = await E(() => document.getElementById('btn-continue').textContent);
  check('« Continuer » reprend le dernier emplacement (5)', /Emplacement 5/.test(F), F);
  await page.click('#btn-load'); await wait(150);
  await page.click('.slot-card:nth-child(1) [data-act=play]'); await wait(400);
  const G = await E(() => ({ slot: Iles.debug.app.slot, plank: Iles.debug.game.local.inv.count('plank'), stone: Iles.debug.game.local.inv.count('stone'), scr: Iles.Menu.screen }));
  check('on charge l’emplacement 1 : ses planches, pas la pierre de l’emplacement 3', G.slot === 1 && G.plank === 7 && G.stone === 0 && G.scr === 'playing', G);
  await E(() => Iles.debug.app.quitToTitle()); await wait(200);
  await page.click('#btn-load'); await wait(150);
  await page.click('.slot-card:nth-child(3) [data-act=del]'); await wait(150);
  check('suppression : confirmation demandée', await E(() => Iles.Menu.screen === 'confirm'));
  await page.click('#btn-confirm-yes'); await wait(200);
  const H = await E(() => ({ scr: Iles.Menu.screen, s3: !!localStorage.getItem('iles-derivantes:save:s3'), s1: !!localStorage.getItem('iles-derivantes:save'), card: document.querySelectorAll('.slot-card')[2].textContent.indexOf('Vide') >= 0 }));
  check('emplacement 3 supprimé, 1 et 5 intacts, retour à la liste', H.scr === 'slots' && !H.s3 && H.s1 && H.card, H);
  await page.click('#btn-slots-back'); await wait(100);
  console.log('Remplacer un emplacement occupé');
  await page.click('#btn-new'); await wait(150);
  await page.click('.slot-card:nth-child(1) [data-act=pick]'); await wait(150);
  check('emplacement occupé : confirmation avant de remplacer', await E(() => Iles.Menu.screen === 'confirm'));
  await page.click('#btn-confirm-no'); await wait(150);
  check('« non » : retour à la liste, rien perdu', await E(() => Iles.Menu.screen === 'slots' && !!localStorage.getItem('iles-derivantes:save')));
  console.log('Compatibilité');
  const I2 = await E(() => { const SM = Iles.SaveManager; return { n: SM.SLOTS, list: SM.list().map(e => e.ok ? 'ok' : e.empty ? 'vide' : 'err').join(), resume: SM.resume(2), free: SM.firstFree() }; });
  check('5 emplacements ; 1 et 5 pleins ; reprise = emplacement le plus récent', I2.n === 5 && I2.list === 'ok,vide,vide,vide,ok' && (I2.resume === 5 || I2.resume === 1) && I2.free === 2, I2);
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 3));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
