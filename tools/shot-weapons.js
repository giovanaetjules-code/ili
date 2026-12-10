/* Planche des 5 modèles d'armes (rendu réel de forge-art) : node tools/shot-weapons.js [sortie.png]. Matériaux : bâton, bâton, lingot (fer). */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const b = await chromium.launch({ args: ['--disable-3d-apis'] }); const page = await (await b.newContext({ viewport: { width: 1000, height: 520 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await page.waitForTimeout(400);
  const sets = [['stick', 'stick', 'iron_bar'], ['wood', 'wood', 'copper_bar'], ['stick', 'stick', 'gold_bar']];
  const urls = await page.evaluate((sets) => { const I = Iles, out = []; sets.forEach(s => { const row = []; ['sword', 'dagger', 'spear', 'axe', 'mace'].forEach(m => { const a = I.forge.analyze(m, s); row.push(a.ok ? I.forgeArt.weaponCanvas(a).toDataURL() : null); }); out.push(row); }); return out; }, sets);
  await page.setContent('<body style="margin:0;background:#101018;display:grid;gap:8px;padding:8px">' + urls.map(r => '<div style="display:flex;gap:16px;justify-content:center">' + r.map(u => '<img src="' + u + '" style="width:160px;height:160px;image-rendering:pixelated">').join('') + '</div>').join('') + '</body>');
  await page.screenshot({ path: process.argv[2] || path.join(__dirname, 'shots', 'armes-planche.png') });
  await b.close();
})();
