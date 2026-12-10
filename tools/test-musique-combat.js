/*
 * Test de la musique de combat (logique de choix de scène, sans mp3 : les fichiers sont simulés présents).
 *   - paroles (scène 'boss') : seulement face au gardien d'un donjon ; instrumentale ('combat') partout ailleurs ;
 *   - donjon : la musique de combat reste tant qu'on est dans une salle (hors départ), sans avoir besoin d'être attaqué ;
 *   - sans fichier de paroles : instrumentale ; sans aucun fichier de combat : on ne change rien.
 *   node tools/test-musique-combat.js
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 900, height: 540 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|Failed to load resource|audio\//.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);
  const R = await E(() => {
    const I = Iles, M = I.Music, r = {}, g = new I.Game(); g.newGame();
    M.update = function () {}; // on ne joue rien : seul le choix de scène est testé
    M.game = g; M.menu = { screen: 'playing' };
    const files = { combat: true, boss: true };
    M.list = function (s) { return s === 'combat' ? (files.combat ? ['Combat_Instrumental.mp3'] : []) : s === 'boss' ? (files.boss ? ['Combat_Paroles.mp3'] : []) : ['x.mp3']; };
    // île : calme = jour ; combat contre des monstres = instrumentale (jamais de paroles)
    M.combatUntil = 0; r.islandCalm = M.wanted(); M.combat(); r.islandFight = M.wanted(); M.combatUntil = 0;
    // donjon
    const id = 'g:977:10:20', w = new I.DungeonWorld(id); g.state.world = w; const rooms = w.dg.rooms, TS = I.config.TILE;
    const at = rm => { g.local.x = rm.mx * TS; g.local.y = rm.my * TS; };
    const start = rooms.find(x => x.type === 'start'), fight = rooms.find(x => x.type === 'fight'), boss = rooms.find(x => x.type === 'boss');
    at(start); r.start = M.wanted();
    at(fight); r.fightRoom = M.wanted(); r.fightHoldsNoHit = M.combatUntil === 0;
    at(boss); r.bossRoom = M.wanted();
    // le gardien tombé : le marqueur de la salle est « épuisé » → plus de paroles
    const mk = w.markerOf(boss); if (mk) w.state[mk.id] = { hp: 0, until: Infinity }; r.bossCleared = w.isCleared(boss); r.afterBoss = M.wanted();
    // hors de toute salle (couloir de donjon) : la musique de combat continue
    g.local.x = -50; g.local.y = -50; r.corridor = M.wanted(); M.combat(); r.corridorHit = M.wanted(); M.combatUntil = 0;
    // fichiers manquants
    files.boss = false; at(fight); const wb = rooms.find(x => x.type === 'boss'); if (mk) w.state[mk.id] = undefined; at(wb); r.noLyrics = M.wanted();
    files.combat = false; at(fight); r.noFiles = M.wanted();
    files.combat = true; files.boss = true;
    // résolution : 'boss' est une vraie scène jouable
    r.resolve = M.resolve('boss') + '/' + M.resolve('combat');
    r.tracks = JSON.stringify(M.TRACKS.combat) + JSON.stringify(M.TRACKS.boss);
    return r;
  });
  check('île : calme = musique du jour', R.islandCalm === 'jour', R);
  check('île : combat contre des monstres = instrumentale (pas de paroles)', R.islandFight === 'combat', R);
  check('donjon, salle de départ : pas de musique de combat', R.start !== 'combat' && R.start !== 'boss', R);
  check('donjon, salle de combat : instrumentale sans avoir été attaqué (elle reste)', R.fightRoom === 'combat' && R.fightHoldsNoHit, R);
  check('donjon, salle du gardien : paroles', R.bossRoom === 'boss', R);
  check('gardien vaincu : retour à l\'instrumentale', R.bossCleared && R.afterBoss === 'combat', R);
  check('couloir : la musique de combat continue (pas seulement dans les salles)', R.corridor === 'combat' && R.corridorHit === 'combat', R);
  check('sans fichier de paroles : le gardien joue l\'instrumentale', R.noLyrics === 'combat', R);
  check('sans aucun fichier de combat : on ne change rien (pas de scène de combat)', R.noFiles !== 'combat' && R.noFiles !== 'boss', R);
  check('pistes : instrumentale = Combat_Instrumental / Combat ; paroles = Combat_Paroles', /Combat_Instrumental.*Combat\.mp3/.test(R.tracks) && /\["Combat_Paroles.mp3"\]/.test(R.tracks) && !/Paroles.*Combat\.mp3/.test(R.tracks.split('][')[0]), R.tracks);
  check('aucune erreur JS', errors.length === 0, errors.slice(0, 3));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
