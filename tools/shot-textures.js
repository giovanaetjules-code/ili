/* Aperçu des textures refaites : planche agrandie (x6) dans tools/shots/textures-v2.png.   node tools/shot-textures.js */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const ROOT = path.resolve(__dirname, '..');
const ICONS = ['flower_red', 'shell', 'crystal', 'pumpkin', 'cactus_fruit', 'cabbage', 'tomato', 'strawberry', 'grape', 'melon', 'sage', 'bone', 'slime', 'scale', 'chitin', 'flour', 'egg', 'milk', 'wool', 'manure', 'stardust', 'god_hand', 'art_ember', 'chest_iron', 'chest_gold', 'chest_titane', 'seed_carrot', 'seed_cabbage', 'seed_tomato', 'seed_strawberry', 'seed_grape', 'seed_melon', 'seed_wheat', 'seed_pumpkin', 'seed_sage', 'seed_sunflower', 'seed_lavender'];
const OBJ = process.env.ONLYOBJ ? process.env.ONLYOBJ.split(',') : ['barrel', 'portal_broken', 'portal_vines', 'moon_relay', 'ore_titane', 'ore_gold', 'rock_mossy', 'god_hand_obj', 'rudder', 'p_sacks', 'portal'];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForTimeout(800);
  await p.evaluate(({ ICONS, OBJ }) => {
    const I = Iles, S = I.debug.renderer.S, k = 6;
    const cv = document.createElement('canvas'); cv.width = 1500; cv.height = 1000; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#58a845;image-rendering:pixelated';
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#58a845'; g.fillRect(0, 0, 1500, 1000);
    let x = 4, y = 4;
    ICONS.forEach(id => { const c = S.icons[id] || (id.startsWith('chest_') ? S.icons[id] : null); if (!c) return; if (x + 16 * k > 1496) { x = 4; y += 16 * k + 4; } g.drawImage(c, x, y, 16 * k, 16 * k); x += 16 * k + 4; });
    y += 16 * k + 8; x = 4; let rowH = 0;
    OBJ.forEach(id => { const e = (S.obj[id] || [])[0]; if (!e) { console.log('manque ' + id); return; } const w = e.c.width * 3, h = e.c.height * 3; if (x + w > 1496) { x = 4; y += rowH + 6; rowH = 0; } g.drawImage(e.c, x, y, w, h); x += w + 8; rowH = Math.max(rowH, h); });
    const av = S.avatarSet(I.STORY.CH.collec.av); y += rowH + 8; x = 4;
    ['down', 'up', 'left'].forEach(d => { [0, 1].forEach(f => { g.drawImage(av[d][f].c, x, y, 16 * 6, 24 * 6); x += 16 * 6 + 6; }); });
    const hv = S.avatarSet([0, 0, 7, 0, 0, 0, 0]); ['down', 'up', 'left'].forEach(d => { g.drawImage(hv[d][0].c, x, y, 16 * 6, 24 * 6); x += 16 * 6 + 6; });
    document.body.appendChild(cv);
  }, { ICONS, OBJ });
  await p.screenshot({ path: path.join(__dirname, 'shots', 'textures-v2.png') });
  console.log('erreurs page:', errs.length ? errs.join(' | ') : 'aucune'); await b.close();
})();
