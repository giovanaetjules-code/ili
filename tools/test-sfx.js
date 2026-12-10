/*
 * Tests des bruitages : rendu hors ligne de chaque son (crête, énergie, durée), événements -> sons, distance, volume et réglage, interface.
 *   node tools/test-sfx.js     (variables : PLAYWRIGHT_PATH, CHROMIUM)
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
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g/.test(m.text())) errors.push('console: ' + m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);

  console.log('Sons rendus hors ligne');
  const names = await E(() => Object.keys(Iles.Sfx.SOUNDS));
  check('une quarantaine de sons', names.length >= 40, names.length);
  const bad = [];
  for (const n of names) {
    const r = await E(n => Iles.Sfx.render(n, 2.5), n);
    if (r.nan || !(r.rms > 0.002) || r.peak > 1.6 || r.dur > 2.2) bad.push([n, r]);
  }
  check('chaque son : audible, sans valeur invalide, crête raisonnable, moins de 2,2 s', bad.length === 0, bad);

  console.log('Jeu : événements, distance, volume');
  await page.click('#btn-new'); await page.click('#btn-mode-free'); await wait(600);
  await page.mouse.click(600, 400); await wait(100); // premier geste : le son se déverrouille
  check('le son se déverrouille au premier geste', await E(() => Iles.Sfx.unlocked && Iles.Sfx.ctx && Iles.Sfx.ctx.state === 'running'));
  const ev = await E(() => {
    const S = Iles.Sfx, g = Iles.debug.game, p = g.local, out = {};
    const t = (e) => { const a = S.played; S.last = {}; S.voices = 0; S.onEvent(Object.assign({ pid: g.localId, x: p.x, y: p.y }, e)); return S.played > a; };
    const evs = [{ type: 'hit', otype: 'tree_birch' }, { type: 'hit', otype: 'rock_gray' }, { type: 'hit', otype: 'plot' }, { type: 'destroy' }, { type: 'clank' }, { type: 'harvest' }, { type: 'pickup' },
      { type: 'craft', recipe: 'x' }, { type: 'craft', recipe: 'forge' }, { type: 'learn' }, { type: 'place' }, { type: 'remove' }, { type: 'plant' }, { type: 'eat' }, { type: 'cook' },
      { type: 'enchant', els: [], dis: false }, { type: 'enchant', els: [], dis: true }, { type: 'cHit', dmg: 3 }, { type: 'cHit', dmg: 9, crit: true }, { type: 'cDie' }, { type: 'hurt' }, { type: 'faint' },
      { type: 'dash' }, { type: 'splash' }, { type: 'cast' }, { type: 'noTool' }, { type: 'invFull' }, { type: 'openForge' }, { type: 'travelStart' }, { type: 'travel' }, { type: 'sleep' }, { type: 'dgLock' }, { type: 'bossPhase' }, { type: 'bossDie' }, { type: 'bossSlam' }, { type: 'dgClear' }, { type: 'dgChest' }, { type: 'dgFountain' }, { type: 'openAstro' },
      { type: 'cfx', k: 'ebolt' }, { type: 'cfx', k: 'eboom' }, { type: 'cfx', k: 'esteam' }, { type: 'cfx', k: 'eice' }, { type: 'cfx', k: 'esky' }, { type: 'cfx', k: 'crack' }, { type: 'cfx', k: 'slash', life: 0.18 }];
    const silent = evs.filter(e => !t(e)).map(e => e.type + (e.k ? ':' + e.k : '') + (e.otype ? ':' + e.otype : ''));
    out.silent = silent;
    S.last = {}; S.voices = 0; const a = S.played; S.onEvent({ type: 'cfx', k: 'slash', life: 0.3, x: p.x, y: p.y }); out.bigSlashSilent = S.played === a; // coups des joueurs : déjà joués par l'élan
    S.last = {}; S.voices = 0; const b = S.played; S.onEvent({ type: 'hit', otype: 'tree_birch', x: p.x + 2000, y: p.y }); out.far = S.played === b;
    S.last = {}; S.voices = 0; const c = S.played; S.onEvent({ type: 'hit', otype: 'tree_birch', x: p.x + 40, y: p.y }); out.near = S.played > c;
    S.last = {}; S.voices = 0; const d = S.played; S.onEvent({ type: 'pickup', pid: 'autre', x: p.x, y: p.y }); out.otherPickup = S.played === d; // objets ramassés par un autre : pas de bruit
    S.last = {}; S.voices = 0; S.setVolume(0); const e = S.played; S.onEvent({ type: 'destroy', x: p.x, y: p.y }); out.mute = S.played === e; S.setVolume(0.7);
    S.last = {}; S.voices = 0; const f = S.played; S.play('hit'); S.play('hit'); out.gap = S.played === f + 1; // deux fois le même son à la suite : un seul
    return out;
  });
  check('chaque événement joue un son (' + 46 + ' types testés)', ev.silent.length === 0, ev.silent);
  const H = await E(() => {
    const S = Iles.Sfx, g = Iles.debug.game, p = g.local, out = {};
    const t = (e) => { const a = S.played; S.last = {}; S.voices = 0; S.onEvent(Object.assign({ pid: g.localId, x: p.x, y: p.y }, e)); return S.played > a; };
    out.silent = [{ type: 'openHouse' }, { type: 'houseDeposit' }, { type: 'houseDone' }, { type: 'travelStart', house: true }].filter(e => !t(e)).map(e => e.type);
    out.arriveHouseQuiet = !t({ type: 'travel', house: true }); // on entre / sort d'une maison : la porte suffit, pas de petit air d'arrivée
    // tous les bruitages cités par les tableaux de l'histoire existent
    const src = Iles.StoryAnim; out.cues = src.cueNames ? src.cueNames() : null;
    out.missing = (out.cues || []).filter(n => !Iles.Sfx.SOUNDS[n]);
    return out;
  });
  check('maisons : ouverture de la Table, dépôt, maison terminée et porte font un son ; pas de petit air à l’arrivée', H.silent.length === 0 && H.arriveHouseQuiet, H);
  check('tous les bruitages des tableaux de l’histoire existent (' + (H.cues ? H.cues.length : 0) + ' sons cités)', H.cues && H.cues.length > 20 && H.missing.length === 0, H.missing);
  check('coups de grande arme : pas de doublon avec l’élan', ev.bigSlashSilent);
  check('un son très lointain est étouffé', ev.far);
  check('un son proche s’entend', ev.near);
  check('le ramassage d’un autre joueur reste silencieux', ev.otherPickup);
  check('volume à 0 : silence', ev.mute);
  check('même son répété dans le même instant : une seule fois', ev.gap);

  console.log('Élan des coups, pas, réglages');
  const sw = await E(async () => {
    const S = Iles.Sfx, g = Iles.debug.game, p = g.local; S.last = {}; S.voices = 0; p.swing = null; S.update(0.016);
    const a = S.played; p.swing = { t: 0, dur: 0.3, tool: 'weapon' }; S.update(0.016); const first = S.played > a;
    const b = S.played; S.last = {}; S.voices = 0; S.update(0.016); const again = S.played > b; p.swing = null; S.update(0.016);
    S.last = {}; S.voices = 0; p.swing = { t: 0, dur: 0.3, tool: 'axe' }; const c = S.played; S.update(0.016); const second = S.played > c; p.swing = null; S.update(0.016);
    return { first: first, again: again, second: second };
  });
  const n0 = await E(() => { Iles.Sfx.last = {}; return Iles.Sfx.played; });
  await page.keyboard.down('KeyD'); await wait(1600); await page.keyboard.up('KeyD');
  sw.steps = (await E(() => Iles.Sfx.played)) - n0;
  check('un coup donné fait « vouch » une seule fois', sw.first && !sw.again);
  check('un nouveau coup refait du bruit', sw.second);
  check('en marchant, des pas se font entendre à un rythme régulier', sw.steps >= 2 && sw.steps <= 6, sw.steps);
  const set = await E(() => { const s = Iles.debug.app ? Iles.debug.app.settings : null; return s ? s.sfx : 'noapp'; });
  console.log('   (réglage lu :', set + ')');
  const st = await E(() => Iles.SaveManager.loadSettings().sfx);
  check('réglage par défaut 0,7', st === 0.7, st);
  await E(() => { const s = { zoom: 0, autosave: true, help: true, map: true, shader: 'high', music: 0.5, sfx: 0.25, avatar: Iles.avatar.def() }; Iles.SaveManager.saveSettings(s); });
  check('le réglage est conservé', (await E(() => Iles.SaveManager.loadSettings().sfx)) === 0.25);
  await E(() => Iles.SaveManager.saveSettings({ sfx: 5 }));
  check('un réglage invalide revient à 0,7', (await E(() => Iles.SaveManager.loadSettings().sfx)) === 0.7);

  console.log('Interface');
  await page.keyboard.press('Escape'); await wait(200);
  const opt = await E(() => { const b = document.getElementById('btn-options') || document.querySelector('[id*=options]'); return !!document.getElementById('opt-sfx'); });
  check('le curseur « Volume des bruitages » existe', opt);
  await E(() => Iles.Menu.show('options')); await wait(100);
  await E(() => { const el = document.getElementById('opt-sfx'); el.value = '30'; el.dispatchEvent(new Event('input')); });
  check('le curseur règle le volume', await E(() => Math.abs(Iles.Sfx.volume - 0.3) < 0.001 && Math.abs(Iles.Sfx.master.gain.value - 0.3) < 0.001));
  const ui = await E(() => { const S = Iles.Sfx, a = S.played; S.last = {}; S.voices = 0; document.getElementById('btn-options-close').click(); return S.played > a; });
  check('un clic sur un bouton fait un « tic »', ui);

  console.log('\nErreurs JavaScript : ' + (errors.length ? '\n' + errors.join('\n') : 'aucune'));
  check('aucune erreur JavaScript', errors.length === 0, errors);
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
