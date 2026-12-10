/*
 * Test de la musique de la Cybercité (logique de choix de scène, sans mp3 : fichiers simulés).
 *   node tools/test-musique-cyber.js
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 900, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL); await page.waitForTimeout(400);
  const R = await page.evaluate(() => {
    const I = Iles, M = I.Music, r = {}, g = new I.Game(); g.newGame();
    M.game = g; M.menu = { screen: 'playing' }; const w = g.state.world;
    r.tracks = M.TRACKS.cyber.join(',');
    w.cyber = true; M.combatUntil = 0; r.wanted = M.wanted();
    r.resolveOk = (M.missing = {}, M.resolve('cyber'));
    M.missing = { 'Cyber1.mp3': true, 'Cyber2.mp3': true }; r.fallback = M.resolve('cyber'); // sans fichiers : musique des dimensions
    M.missing = { 'Cyber1.mp3': true }; r.listOne = M.list('cyber').join(','); // un seul fichier : il joue en boucle
    M.missing = {}; w.cyber = false; r.island = M.wanted();
    return r;
  });
  check('deux pistes : Cyber1.mp3 puis Cyber2.mp3', R.tracks === 'Cyber1.mp3,Cyber2.mp3', R);
  check('dans la Cybercité la scène voulue est « cyber »', R.wanted === 'cyber' && R.resolveOk === 'cyber', R);
  check('sans fichiers : repli sur la musique des dimensions', R.fallback === 'dimension', R);
  check('un seul fichier présent : il est seul dans la liste (boucle)', R.listOne === 'Cyber2.mp3', R);
  check('hors Cybercité : retour à la musique de jour', R.island === 'jour', R);
  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log(pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
