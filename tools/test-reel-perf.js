/*
 * Test « Réel : performances » : cuisson du sol, caches de sprites, résolution adaptative, rendu non vide, aucune erreur.
 *   node tools/test-reel-perf.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);
  await page.click('#btn-new'); await page.waitForTimeout(200); await page.click('#btn-mode-free'); await page.waitForTimeout(400);
  await E(() => { const I = Iles, g = I.debug.game; window.stp = n => { for (let i = 0; i < n; i++) { g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL) }, 1 / 60); g.takeEvents(); } }; I.dimension.go(g.state, g.local, 'real', []); window.stp(70); });
  await page.waitForTimeout(5000);

  console.log('Cuisson et caches');
  const A = await E(() => {
    const I = Iles, g = I.debug.game, w = g.state.world, t0 = performance.now(), B = I.RealArt.bake(w), tb = performance.now() - t0;
    const ready = I.RealArt.ready(), r2 = I.RealArt.ready();
    const o = w.objects.find(o => /^tree/.test(o.type)), s1 = I.RealArt.sprite(o), s2 = I.RealArt.sprite(o);
    return { tb: Math.round(tb), w: B.c.width, ready, r2, same: s1 === s2 && !!s1, json: JSON.stringify(w.objects.slice(0, 50)).indexOf('canvas') < 0 };
  });
  check('cuisson du sol < 1,5 s', A.tb < 1500, A.tb);
  check('Art.ready() mémorisé, sprite mis en cache', A.ready && A.r2 && A.same, A);
  check('les objets du monde restent sérialisables (aucun cache posé dessus)', A.json, A);

  console.log('Rendu et résolution adaptative');
  const B = await E(() => {
    const I = Iles, g = I.debug.game, R = I.debug.renderer, cam = I.debug.cam, st = g.state; cam.follow(g.local.x, g.local.y, 1, 1e5, 1e5);
    const out = {};
    R.rqL = undefined; R.draw(st, cam, I.debug.fx, 1 / 60); out.l0 = R.rqL; out.w0 = R.realCv.width; out.sd = R.sd; out.vis = R.realCv.style.display;
    // simule des images lentes (40 ms) : doit descendre d'un cran
    const real = performance.now, base = real.call(performance); let fake = base; performance.now = () => fake;
    for (let i = 0; i < 120; i++) { fake += 40; R.draw(st, cam, I.debug.fx, 1 / 60); }
    out.l1 = R.rqL; out.w1 = R.realCv.width; out.rsd = R.rsd;
    // puis des images rapides (16,7 ms) pendant longtemps : peut remonter jusqu'au plafond, jamais en dessous
    for (let i = 0; i < 1200; i++) { fake += 16.7; R.draw(st, cam, I.debug.fx, 1 / 60); }
    out.l2 = R.rqL; out.floor = R.rqFloor;
    performance.now = real;
    return out;
  });
  check('le Réel s’affiche (canvas visible, résolution de départ)', B.vis === 'block' && B.w0 > 100 && B.l0 >= 0, B);
  check('images lentes → résolution réduite', B.l1 > B.l0 && B.w1 < B.w0, B);
  check('images rapides → remonte, sans dépasser le plafond', B.l2 <= B.l1 && B.l2 >= B.floor, B);

  console.log('Image non vide');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'reel-perf.png') });
  const C = await E(() => new Promise(res => { const cv = Iles.debug.renderer.realCv, c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); try { g.drawImage(cv, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let s = 0, mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; s += v; mn = Math.min(mn, v); mx = Math.max(mx, v); } res({ mn, mx, a: s / 2304 }); } catch (e) { res({ taint: true }); } }));
  check('rendu non uniforme (ou lecture bloquée par file://)', C.taint || (C.mx - C.mn > 60), C);

  console.log('Débit réel');
  const F = await E(() => new Promise(res => { const t0 = performance.now(); let n = 0; const f = () => { n++; if (n < 120) requestAnimationFrame(f); else res({ fps: n / ((performance.now() - t0) / 1000) }); }; requestAnimationFrame(f); }));
  console.log('       (' + Math.round(F.fps) + ' i/s en navigateur sans GPU)');
  check('au moins 25 i/s même sans GPU', F.fps >= 25, F);

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 3));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
