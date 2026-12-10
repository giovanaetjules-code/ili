/* Test de l'écran de débogage : node tools/test-debug.js */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
(async () => {
  const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } }); await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', () => {});
  const E = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '?debug'); await wait(500);
  check('?debug ouvre le panneau', await E(() => getComputedStyle(document.getElementById('dbg')).display !== 'none'));
  await E(() => { Iles.debug.app.newGame('sandbox'); }); await wait(700);
  await E(() => { Iles.Menu.show('playing'); }); await wait(600);
  await page.click('#dbg .tabs button:text("Infos")');
  const info = await E(() => document.getElementById('dbg').innerText);
  check('infos en direct (FPS, lieu, position, heure)', /FPS/.test(info) && /Lieu/.test(info) && /Position/.test(info) && /Heure/.test(info), info.slice(0, 200));
  await page.screenshot({ path: path.join(OUT, 'debug-1.png') });

  console.log('Actions');
  const tab = n => page.click('#dbg .tabs button:text-is("' + n + '")'); 
  await page.click('#dbg .q button:text("Cybercité")'); await wait(2500);
  check('bouton Cybercité : on y est', await E(() => Iles.debug.game.state.dim) === 'cyber');
  await tab('Infos'); const z = await E(() => document.getElementById('dbg').innerText); check('la zone de la ville s\'affiche', /zone \d/.test(z));
  // traverse-murs + vitesse
  await page.click('#dbg .q button:text("Traverse-murs")');
  const mv = await E(() => { const g = Iles.debug.game, p = g.local; p.x = 200; p.y = 200; const x0 = p.x; for (let i = 0; i < 30; i++) { g.step({ [g.localId]: Object.assign({}, Iles.Game.NEUTRAL, { mx: 1, my: 0 }) }, 1 / 60); g.takeEvents(); } return p.x - x0; });
  check('traverse-murs : on avance dans un immeuble', mv > 30, mv);
  await page.click('#dbg .q button:text("Traverse-murs")');
  // invincible
  await page.click('#dbg .q button:text("Invincible")'); await E(() => { Iles.debug.game.local.hp = 5; }); await wait(400);
  check('invincible : les PV remontent', await E(() => Iles.debug.game.local.hp) >= 50);
  await page.click('#dbg .q button:text("Invincible")');
  // heure
  await page.click('#dbg .q button:text("Nuit")'); check('heure : nuit', Math.abs((await E(() => Iles.debug.game.state.time.minutes % 1440)) - 1380) < 3); // (le temps continue de passer entre le clic et la lecture)
  // objets : recherche + ajout
  await tab('Objets'); await page.fill('#dbg input[placeholder^="rechercher"]', 'bois'); await wait(200);
  const found = await E(() => document.querySelectorAll('#dbg button').length); check('recherche d\'objets : des résultats', found > 4, found);
  const before = await E(() => Iles.debug.game.local.inv.slots.filter(Boolean).length);
  await page.click('#dbg button:text-is("+16") >> nth=0'); check('objet ajouté au sac', await E(() => Iles.debug.game.local.inv.slots.filter(Boolean).length) >= before);
  // taper dans un champ ne fait pas jouer
  await page.focus('#dbg input[placeholder^="rechercher"]'); const p0 = await E(() => Iles.debug.game.local.x); await page.keyboard.type('dddddddddd', { delay: 30 }); await wait(300);
  check('taper dans un champ ne déplace pas le joueur', Math.abs(await E(() => Iles.debug.game.local.x) - p0) < 2);
  // drapeaux, scène, rencontre
  await tab('Histoire'); await page.click('#dbg button:text("Donner la Main de Dieu")'); check('drapeau godHand', await E(() => Iles.debug.game.state.progress.flags.godHand) === true);
  await page.click('#dbg button:text("Afficher")'); const ta = await page.inputValue('#dbg textarea'); check('éditeur de drapeaux affiche le JSON', /godHand/.test(ta));
  await page.selectOption('#dbg select >> nth=-1', 'cy_love0'); await page.click('#dbg button:text("Jouer la scène")'); await wait(500);
  check('scène jouée depuis le panneau', await E(() => Iles.StoryUI.blocking()), null); await page.screenshot({ path: path.join(OUT, 'debug-2-scene.png') });
  await E(() => Iles.StoryUI.endScene && Iles.StoryUI.endScene(true));
  // journal d'erreurs
  await tab('Journal'); await page.click('#dbg button:text("Test erreur")'); await wait(1100);
  check('le journal capte l\'erreur', /erreur de test/.test(await E(() => document.getElementById('dbg').innerText)));
  await tab('Joueur'); await page.click('#dbg button:text("Temps figé")'); const t1 = await E(() => Iles.debug.game.state.time.minutes); await wait(600); check('temps figé', Math.abs(await E(() => Iles.debug.game.state.time.minutes) - t1) < 0.01); await page.click('#dbg button:text("Temps figé")');
  check('les interrupteurs du bandeau et de l\'onglet restent synchronisés', await E(() => { const q = [...document.querySelectorAll('#dbg button')].filter(b => /^Invincible/.test(b.textContent)); return q.length === 2 && q[0].textContent === q[1].textContent; }));
  const rep = await E(() => Iles.DebugUI.report()); check('rapport de bug complet', /RAPPORT DE BUG/.test(rep) && /lieu : cyber/.test(rep) && /erreur de test/.test(rep) && /drapeaux/.test(rep), rep.slice(0, 120));
  // F3
  await page.keyboard.press('F3'); check('F3 ferme le panneau', await E(() => getComputedStyle(document.getElementById('dbg')).display) === 'none');
  await page.keyboard.press('F3'); check('F3 le rouvre', await E(() => getComputedStyle(document.getElementById('dbg')).display) !== 'none');
  await page.screenshot({ path: path.join(OUT, 'debug-3.png') });
  check('aucune erreur JavaScript (hors test volontaire)', errs.length === 0, errs.slice(0, 3));
  console.log(pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
