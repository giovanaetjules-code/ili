/*
 * Encyclopédie (écran du Codex, touche K) : onglets « Mon carnet » + « Guide du jeu », pages générées depuis les données, objets secrets cachés,
 * recherche, poissons. Les anciens onglets du Codex doivent rester intacts.   node tools/test-encyclopedia.js
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(500);

  console.log('Ouverture');
  await page.keyboard.press('KeyK'); await wait(300);
  const T0 = await E(() => ({ title: document.querySelector('#codex-box h2').textContent, tabs: [...document.querySelectorAll('.cx-tab')].map(b => b.dataset.t), grp: [...document.querySelectorAll('.cx-grp')].map(g => g.textContent), vis: !document.getElementById('screen-codex').classList.contains('hidden') }));
  check('K ouvre l\'Encyclopédie', T0.vis && T0.title === 'Encyclopédie', T0);
  check('« Mon carnet » garde tous les anciens onglets + Poissons', ['ach', 'col', 'bes', 'fsh', 'mon', 'hab', 'pet'].every(t => T0.tabs.includes(t)) && T0.grp[0] === 'Mon carnet', T0);
  check('« Guide du jeu » : 8 pages', T0.grp[1] === 'Guide du jeu' && ['gstart', 'gcraft', 'gforge', 'garm', 'gench', 'gcook', 'ghouse', 'gfish'].every(t => T0.tabs.includes(t)), T0.tabs);
  check('bouton du menu renommé', (await E(() => document.getElementById('btn-codex').textContent)).indexOf('Encyclopédie') >= 0);

  console.log('Chaque onglet s\'affiche');
  const tabs = T0.tabs, R = {};
  for (const t of tabs) {
    await page.click('.cx-tab[data-t="' + t + '"]'); await wait(120);
    R[t] = await E(() => ({ len: document.getElementById('codex-body').innerHTML.length, text: document.getElementById('codex-body').textContent.slice(0, 80), on: document.querySelector('.cx-tab.on').dataset.t }));
  }
  check('tous les onglets ont du contenu et s\'activent', tabs.every(t => R[t].len > 80 && R[t].on === t), Object.entries(R).filter(([k, v]) => v.len <= 80).map(([k]) => k));

  console.log('Forge et matériaux');
  await page.click('.cx-tab[data-t="gforge"]'); await wait(200);
  const F = await E(() => {
    const I = Iles, rows = [...document.querySelectorAll('#codex-body .cx-tbl tr')].filter(r => r.querySelector('td'));
    const names = rows.map(r => r.children[1] && r.children[1].textContent);
    const iron = rows.find(r => /Lingot de fer|Fer/i.test(r.children[1].textContent));
    return { n: rows.length, models: document.querySelectorAll('#codex-body .cx-r.wide').length, names: names.slice(0, 40), unk: rows.filter(r => r.classList.contains('unk')).length, ironPow: iron && iron.children[2].textContent, hasSword: /Épée/.test(document.getElementById('codex-body').textContent) };
  });
  check('tableau des matériaux (puissance, dureté, poids…) + 5 modèles', F.n >= 14 && F.models >= 5 && F.hasSword, F);
  check('les matériaux rares non découverts sont « ??? »', F.unk >= 3, F.unk);
  const F2 = await E(() => { const I = Iles, p = I.debug.game.local; p.stats.seen = p.stats.seen || {}; for (const k of Object.keys(I.FORGE.MAT)) p.stats.seen[k] = 1; I.CodexUI.render(); return [...document.querySelectorAll('#codex-body .cx-tbl tr.unk')].length; });
  check('une fois découverts, ils s\'affichent', F2 === 0, F2);
  await shot('encyclopedie-forge.png');

  console.log('Armures, enchantements, cuisine, maisons, pêche');
  const pages = {};
  for (const t of ['garm', 'gench', 'gcook', 'ghouse', 'gfish']) { await page.click('.cx-tab[data-t="' + t + '"]'); await wait(120); pages[t] = await E(() => document.getElementById('codex-body').textContent); }
  check('armures : formule et matériaux', /total \/ \(total \+ 15\)/.test(pages.garm) && /fer/i.test(pages.garm) && /Casque/.test(pages.garm), pages.garm.slice(0, 120));
  check('enchantements : éléments et pierres', /Flamme/.test(pages.gench) && /Givre/.test(pages.gench) && /Pierre de foudre/.test(pages.gench), pages.gench.slice(0, 80));
  check('cuisine : onglets (poudre, soupe…) + aliments', /Poudre/.test(pages.gcook) && /Soupe/.test(pages.gcook) && /découverts/.test(pages.gcook), pages.gcook.slice(0, 80));
  check('maisons : modèles et matériaux', /Chaumière/.test(pages.ghouse) && /Murs/.test(pages.ghouse) && /Toit/.test(pages.ghouse), pages.ghouse.slice(0, 80));
  check('pêche : explication, raretés, cadre', /canne/i.test(pages.gfish) && /Légendaire/.test(pages.gfish) && /cadre/i.test(pages.gfish));

  console.log('Fabrication : recettes + recherche');
  await page.click('.cx-tab[data-t="gcraft"]'); await wait(200);
  const C = await E(() => ({ n: document.querySelectorAll('#cx-dyn .cx-r').length, unk: document.querySelectorAll('#cx-dyn .cx-r.unk').length, groups: [...document.querySelectorAll('#cx-dyn .cx-cat')].map(g => g.textContent), rod: /Canne à pêche/.test(document.getElementById('cx-dyn').textContent), frame: /Cadre/.test(document.getElementById('cx-dyn').textContent) }));
  check('recettes classées par table (main, établi…), canne et cadre présents', C.n > 40 && C.groups.length >= 2 && C.rod && C.frame, C);
  check('recettes non apprises cachées', C.unk > 0, C.unk);
  await page.fill('#cx-search', 'forgeron'); await wait(150);
  const C2 = await E(() => ({ n: document.querySelectorAll('#cx-dyn .cx-r').length, t: document.getElementById('cx-dyn').textContent.slice(0, 60) }));
  check('la recherche filtre (Table du Forgeron)', C2.n >= 1 && C2.n < 5 && /Forgeron/.test(C2.t), C2);
  await page.fill('#cx-search', 'zzzz'); await wait(150);
  check('recherche sans résultat : message', (await E(() => document.getElementById('cx-dyn').textContent)).indexOf('Aucune recette') >= 0);
  await page.fill('#cx-search', ''); await wait(100); await shot('encyclopedie-craft.png');

  console.log('Poissons (carnet)');
  await page.click('.cx-tab[data-t="fsh"]'); await wait(200);
  const P0 = await E(() => ({ cards: document.querySelectorAll('#codex-body .cx-be.fish').length, unk: document.querySelectorAll('#codex-body .cx-be.fish.unk').length }));
  check('40 cartes (étang + mer), toutes cachées au début', P0.cards === 40 && P0.unk === 40, P0);
  await E(() => { const I = Iles, p = I.debug.game.local; p.stats.fsh = { 1003: [3, 6], 2007: [1, 9], ['' + (100000 + 20 * 5 + 3)]: [2, 4] }; p.stats.fished = 6; I.CodexUI.render(); });
  await wait(150);
  const P1 = await E(() => ({ unk: document.querySelectorAll('#codex-body .cx-be.fish.unk').length, total: document.querySelectorAll('#codex-body .cx-be.fish').length, txt: document.getElementById('codex-body').textContent }));
  check('espèces pêchées révélées (nom, record), dimensions listées', P1.unk === 38 && P1.total === 41 && /record/.test(P1.txt) && /×3/.test(P1.txt), [P1.unk, P1.total]);
  await shot('encyclopedie-poissons.png');
  // anciens onglets toujours fonctionnels
  await page.click('.cx-tab[data-t="ach"]'); await wait(150);
  const A = await E(() => ({ ach: document.querySelectorAll('#codex-body .cx-ach').length, cats: [...document.querySelectorAll('#codex-body .cx-cat')].map(c => c.textContent) }));
  check('succès intacts (avec la catégorie Pêche)', A.ach > 50 && A.cats.includes('Pêche'), A.cats);
  await page.click('.cx-tab[data-t="col"]'); await wait(150);
  check('collection intacte (poissons non comptés)', await E(() => { const t = document.querySelector('#codex-body .cx-sum').textContent; const p = Iles.debug.game.local; return /objets découverts/.test(t) && !Object.keys(p.stats.seen || {}).some(k => /^fs:/.test(k)); }));
  await page.click('.cx-tab[data-t="gstart"]'); await wait(150); await shot('encyclopedie-start.png');
  await page.keyboard.press('Escape'); await wait(200);
  check('Échap ferme', await E(() => document.getElementById('screen-codex').classList.contains('hidden')));
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
