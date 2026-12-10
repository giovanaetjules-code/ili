/*
 * Test « Avatar » : listes étendues, anciens avatars, tous les réglages dessinent quelque chose de différent, boutons du menu titre et de la pause, validation.
 *   node tools/test-avatar.js
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(500);

  console.log('Données');
  const A = await E(() => {
    const I = Iles, av = I.avatar, out = {};
    out.keys = av.KEYS.length; out.n = JSON.stringify(av.MAXN);
    out.old = JSON.stringify(av.sanitize([2, 4, 3, 11, 2, 0, 3]));            // un ancien avatar (7 valeurs)
    out.bad = JSON.stringify(av.sanitize([99, -1, 'x', 1.5, 0, 0, 0, 99, 99, 99, 99, 99, 99, 99]));
    const r = av.random(); out.rt = JSON.stringify(av.sanitize(av.pack(r))) === JSON.stringify(r);
    out.pal = Object.keys(av.PAL).every(k => av.PAL[k].every(c => /^#[0-9a-f]{6}$/i.test(c)));
    out.palette = !!av.palette(av.def()).hatD;
    return out;
  });
  check('14 réglages, listes plus grandes (≥ 12 coiffures, 12 couvre-chefs, 14+ couleurs de peau)', A.keys === 14 && JSON.parse(A.n).hs >= 12 && JSON.parse(A.n).hh >= 12 && JSON.parse(A.n).sk >= 14, A);
  check('un ancien avatar à 7 valeurs reste valide (nouveaux réglages à 0)', JSON.parse(A.old).hs === 3 && JSON.parse(A.old).hh === 0 && JSON.parse(A.old).tt === 0, A);
  check('valeurs hors limites ramenées à 0 ; aller-retour réseau fidèle ; couleurs valides', JSON.parse(A.bad).sk === 0 && JSON.parse(A.bad).hh === 0 && A.rt && A.pal && A.palette, A);

  console.log('Dessin');
  const B = await E(() => {
    const I = Iles, S = I.debug.renderer.S, av = I.avatar, out = { bad: [], same: [] };
    const sig = a => ['down', 'up', 'left'].map(d => { const e = S.avatarSet(a)[d][0].c, g = e.getContext('2d'), px = g.getImageData(0, 0, e.width, e.height).data; let h = 0, n = 0; for (let i = 0; i < px.length; i += 4) { if (px[i + 3]) { n++; h = (h * 31 + px[i] * 3 + px[i + 1] * 5 + px[i + 2] * 7 + i) | 0; } } return h + ':' + n; });
    const base = sig(av.def());
    // chaque valeur non nulle d'un réglage de forme change l'image (au moins dans une direction)
    ['hs', 'hh', 'fc', 'bk', 'tt'].forEach(k => { for (let v = 1; v < av.MAXN[k]; v++) { if (k === 'hs' && v === 4) { /* rasé : change aussi */ } const a = av.def(); a[k] = v; if (k === 'hh') a.hk = 2; const s = sig(a); if (s.join() === base.join()) out.same.push(k + v); } });
    // ... et chaque réglage de couleur aussi
    ['sk', 'hc', 'tn', 'pn', 'ac', 'ey', 'bt'].forEach(k => { for (let v = 1; v < av.MAXN[k]; v++) { const a = av.def(); a[k] = v; if (['ac'].indexOf(k) >= 0) a.at = 0; if (sig(a).join() === base.join()) out.same.push(k + v); } });
    // la couleur du couvre-chef ne se voit que s'il y en a un
    const a1 = av.def(); a1.hh = 3; a1.hk = 0; const a2 = av.def(); a2.hh = 3; a2.hk = 5; out.hk = sig(a1).join() !== sig(a2).join();
    // aucune erreur, aucun dessin vide, même combiné et avec armure
    for (let i = 0; i < 300; i++) { const r = av.random(); const s = S.avatarSet(r); ['down', 'up', 'left', 'right'].forEach(d => s[d].forEach(e => { if (!e || !e.c || e.c.width < 16 || e.c.height < 24) out.bad.push(i); })); }
    out.sigs = new Set(Array.from({ length: 60 }, () => sig(av.random()).join('|'))).size;
    return out;
  });
  check('chaque coiffure, couvre-chef, visage, dos et haut change le dessin', B.same.filter(x => /^(hs|hh|fc|bk|tt)/.test(x)).length === 0, B.same);
  check('chaque couleur de peau, cheveux, haut, pantalon, accessoire, yeux et bottes change le dessin', B.same.filter(x => /^(sk|hc|tn|pn|ac|ey|bt)/.test(x)).length === 0, B.same);
  check('la couleur du couvre-chef se voit ; 300 avatars aléatoires dessinés sans erreur ; looks très variés', B.hk && B.bad.length === 0 && B.sigs >= 55, { hk: B.hk, bad: B.bad.length, sigs: B.sigs });

  console.log('Menus');
  await wait(300);
  const C = await E(() => ({ vis: !document.getElementById('btn-avatar-title').classList.contains('hidden'), screen: Iles.Menu.screen }));
  check('bouton « Mon avatar » dans le menu titre', C.vis && C.screen === 'title', C);
  await page.click('#btn-avatar-title'); await wait(300);
  const D = await E(() => ({ s: Iles.Menu.screen, tabs: document.querySelectorAll('#av-tabs .av-tab').length, vis: Array.from(document.querySelectorAll('#av-rows .av-row')).filter(r => !r.classList.contains('hidden')).length }));
  check('il ouvre le créateur : 5 onglets, 3 réglages visibles dans « Corps »', D.s === 'avatar' && D.tabs === 5 && D.vis === 3, D);
  await page.click('#av-tabs .av-tab[data-t="hair"]'); await page.click('#av-rows .av-row[data-k="hs"] [data-d="1"]'); await page.click('#av-tabs .av-tab[data-t="head"]');
  await page.click('#av-rows .av-row[data-k="hh"] [data-d="1"]'); await page.click('#av-rows .av-row[data-k="hh"] [data-d="1"]'); await page.click('#av-rows .av-row[data-k="hk"] .av-sw button:nth-child(5)');
  await page.click('#av-tabs .av-tab[data-t="acc"]'); await page.click('#av-rows .av-row[data-k="bk"] [data-d="1"]');
  await wait(250); await page.screenshot({ path: path.join(OUT, 'avatar-editeur.png') });
  await page.keyboard.press('Escape'); await wait(150);
  check('Échap annule et revient au menu titre (rien d’enregistré)', await E(() => Iles.Menu.screen === 'title' && Iles.avatar.sanitize(Iles.debug.app ? Iles.debug.app.settings.avatar : null).hh === 0));
  await page.click('#btn-avatar-title'); await wait(200);
  await page.click('#av-tabs .av-tab[data-t="head"]'); await page.click('#av-rows .av-row[data-k="hh"] [data-d="1"]'); await page.click('#av-rows .av-row[data-k="hh"] [data-d="1"]');
  await page.click('#av-ok'); await wait(200);
  const F = await E(() => { const raw = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /settings|reglages|opts/i.test(k)) || '') || 'null'); return { s: Iles.Menu.screen, hh: raw && raw.avatar && (Array.isArray(raw.avatar) ? raw.avatar[8] : raw.avatar.hh) }; });
  check('Valider enregistre dans les réglages et revient au titre', F.s === 'title' && F.hh === 2, F);

  await page.click('#btn-new'); await wait(250); await page.click('#btn-mode-free'); await wait(500);
  const G = await E(() => { const g = Iles.debug.game; return { hh: g.local.av.hh, ok: g.local.av.hh === 2 }; });
  check('une nouvelle partie démarre avec l’avatar choisi au menu', G.ok, G);
  await page.keyboard.press('Escape'); await wait(250);
  const H = await E(() => { const b = document.getElementById('btn-avatar-pause'); return { s: Iles.Menu.screen, dis: b.disabled, txt: b.textContent }; });
  check('bouton « Mon avatar » dans le menu pause', H.s === 'pause' && !H.dis && /avatar/i.test(H.txt), H);
  await page.click('#btn-avatar-pause'); await wait(250);
  await page.click('#av-tabs .av-tab[data-t="cloth"]'); await page.click('#av-rows .av-row[data-k="tt"] [data-d="1"]'); await page.click('#av-rows .av-row[data-k="tt"] [data-d="1"]');
  await page.click('#av-tabs .av-tab[data-t="body"]'); await page.click('#av-rows .av-row[data-k="fc"] [data-d="1"]');
  await page.click('#av-ok'); await wait(300);
  const J = await E(() => { const g = Iles.debug.game; for (let i = 0; i < 5; i++) { g.step({ [g.localId]: Object.assign({}, Iles.Game.NEUTRAL) }, 1 / 60); g.takeEvents(); } return { s: Iles.Menu.screen, tt: g.local.av.tt, fc: g.local.av.fc, hh: g.local.av.hh }; });
  check('valider depuis la pause change l’avatar du joueur tout de suite (robe, lunettes) et revient à la pause', J.s === 'pause' && J.tt === 2 && J.fc === 1 && J.hh === 2, J);
  await page.keyboard.press('Escape'); await wait(150);
  await E(() => { const g = Iles.debug.game, p = g.local; const a = Iles.avatar.sanitize(p.av); a.hs = 5; a.hh = 9; a.bk = 3; a.fc = 4; a.tt = 3; p.av = a; p.dir = 'down'; });
  await wait(300); await page.screenshot({ path: path.join(OUT, 'avatar-en-jeu.png') });

  // planche de looks
  await E(() => {
    const I = Iles, S = I.debug.renderer.S, av = I.avatar, cv = document.createElement('canvas'); cv.width = 16 * 12 * 3; cv.height = 24 * 6 * 3; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#9ac07a'; g.fillRect(0, 0, cv.width, cv.height);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; const old = Math.random; Math.random = rnd;
    for (let i = 0; i < 72; i++) { const a = av.random(), d = ['down', 'left', 'up', 'down'][i % 4], e = S.avatarSet(a)[d][0].c; g.drawImage(e, (i % 12) * 48, ((i / 12) | 0) * 72, 48, 72); }
    Math.random = old; window.__sheet = cv.toDataURL();
  });
  const data = await E(() => window.__sheet); fs.writeFileSync(path.join(OUT, 'avatar-planche.png'), Buffer.from(data.split(',')[1], 'base64'));
  check('aucune erreur de console', errors.length === 0, errors.slice(0, 4));
  console.log('\n' + pass + ' réussis, ' + fail + ' échoués');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
