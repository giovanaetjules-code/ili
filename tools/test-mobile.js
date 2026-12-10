/*
 * Mobile et manette « à fond » : navigation à la croix dans les menus (saut de bouton en bouton, cadre, LB/RB onglets), vibrations (manette,
 * téléphone, réglage), auto-visée, L3 = talents, aide manette ; tactile : joystick flottant / fixe, tap rapide sur la scène, gaucher, taille,
 * appui long = clic droit (scène et menus), boutons ⋯ / talents / plein écran, menus qui masquent les commandes, portrait = invitation à tourner,
 * carte (glisser, pincer), options, manifest.
 *   node tools/test-mobile.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|fonts\.g|Failed to load resource|audio\//.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms);
  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // une vraie pression du doigt (événements de confiance) : appui, attente, relâchement
  const hold = async (x, y, ms, dx, dy) => { await touch('touchStart', [{ x, y, id: 1 }]); if (dx || dy) { await wait(40); await touch('touchMove', [{ x: x + dx, y: y + dy, id: 1 }]); } await wait(ms); await touch('touchEnd', []); };

  // manette simulée
  await page.addInitScript(() => {
    window.__rumble = []; window.__vib = []; window.__pads = [];
    navigator.getGamepads = () => window.__pads;
    navigator.vibrate = (p) => { window.__vib.push(p); return true; };
    window.__pad = (o) => { const b = []; for (let k = 0; k < 17; k++) b[k] = { pressed: !!(o.b && o.b.indexOf(k) >= 0), value: o.b && o.b.indexOf(k) >= 0 ? 1 : 0 }; window.__pads[0] = { index: 0, id: 'Fake Pad (Vendor: 1)', connected: true, buttons: b, axes: o.ax || [0, 0, 0, 0], vibrationActuator: { playEffect: (t, p) => { window.__rumble.push(p); return Promise.resolve(); } } }; };
    window.__nopad = () => { window.__pads = []; };
  });
  await page.goto(URL); await wait(500);
  await E(() => document.getElementById('btn-new').click()); await wait(300);
  await E(() => document.getElementById('btn-mode-free').click()); await wait(2200);

  console.log('Tactile : joystick et boutons');
  await E(() => Iles.Touch.apply({ joy: 'float', tsize: 1, lefty: false }));
  const pos = () => E(() => { const p = Iles.debug.game.local; return [p.x, p.y]; });
  await E(() => { Iles.debug.game.local.target = null; });
  const J0 = await E(() => ({ show: document.getElementById('joy').classList.contains('show'), op: getComputedStyle(document.getElementById('joy')).opacity, zone: getComputedStyle(document.getElementById('joyzone')).display }));
  check('joystick flottant : caché au repos, zone tactile à gauche', J0.op === '0' && !J0.show && J0.zone !== 'none', J0);
  const a = await pos();
  await touch('touchStart', [{ x: 110, y: 250, id: 1 }]); await wait(80);
  const J1 = await E(() => { const r = document.getElementById('joy').getBoundingClientRect(); return { show: document.getElementById('joy').classList.contains('show'), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
  await touch('touchMove', [{ x: 170, y: 250, id: 1 }]); await wait(700);
  const b = await pos();
  await touch('touchEnd', []); await wait(200);
  const J2 = await E(() => document.getElementById('joy').classList.contains('show'));
  check('le joystick apparaît sous le doigt', J1.show && Math.abs(J1.cx - 110) < 3 && Math.abs(J1.cy - 250) < 3, J1);
  check('glisser à droite : le joueur avance à droite ; relâché : le joystick disparaît', b[0] - a[0] > 8 && Math.abs(b[1] - a[1]) < 6 && !J2, [a, b, J2]);
  // tap rapide dans la zone : « tap sur la scène » (clic envoyé au canvas)
  await E(() => { window.__md = []; document.getElementById('game').addEventListener('mousedown', e => window.__md.push([e.button, Math.round(e.clientX), Math.round(e.clientY), e.isTrusted])); });
  await touch('touchStart', [{ x: 90, y: 200, id: 1 }]); await wait(60); await touch('touchEnd', []); await wait(250);
  const tap = await E(() => window.__md.filter(m => !m[3]));
  check('tap rapide dans la zone du joystick : vise / utilise à cet endroit (clic gauche sur la scène)', tap.length >= 1 && tap[0][0] === 0 && Math.abs(tap[0][1] - 90) < 2 && Math.abs(tap[0][2] - 200) < 2, tap);
  // fixe
  await E(() => Iles.Touch.apply({ joy: 'fixed', tsize: 1, lefty: false })); await wait(300);
  const Fx = await E(() => ({ zone: getComputedStyle(document.getElementById('joyzone')).display, op: getComputedStyle(document.getElementById('joy')).opacity }));
  check('joystick fixe : rond toujours visible, zone flottante désactivée', Fx.zone === 'none' && Fx.op === '1', Fx);
  // gaucher + taille
  await E(() => Iles.Touch.apply({ joy: 'fixed', tsize: 1.2, lefty: true })); await wait(100);
  const L = await E(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); return { joy: q('#joy').left, act: q('.tb.act').left, W: innerWidth, tb: q('#tbtns').width, ts: getComputedStyle(document.getElementById('touch')).getPropertyValue('--ts') }; });
  check('mode gaucher : joystick à droite, boutons à gauche ; taille ×1,2 appliquée', L.joy > L.W / 2 && L.act < L.W / 2 && L.ts.trim() === '1.2', L);
  await page.screenshot({ path: path.join(OUT, '91-mobile-gaucher.png') });
  await E(() => Iles.Touch.apply({ joy: 'float', tsize: 1, lefty: false }));

  console.log('Tactile : boutons du haut, plein écran, menus, portrait');
  const T0 = await E(() => ({ more: [...document.querySelectorAll('#ttop .tt.more')].map(e => getComputedStyle(e).display), n: document.querySelectorAll('#ttop .tt').length }));
  check('rangée du haut : 4 boutons + 3 cachés derrière « ⋯ » (talents, encyclopédie, plein écran)', T0.n === 8 && T0.more.every(d => d === 'none'), T0);
  await page.tap('#tmore'); await wait(150);
  const T1 = await E(() => [...document.querySelectorAll('#ttop .tt.more')].map(e => getComputedStyle(e).display));
  check('« ⋯ » ouvre les boutons cachés', T1.every(d => d !== 'none'), T1);
  await page.tap('#ttop .tt[title="Talents"]'); await wait(300);
  const T2 = await E(() => ({ screen: Iles.Menu.screen, tab: Iles.CodexUI.tab, touchHidden: getComputedStyle(document.getElementById('touch')).display }));
  check('bouton ★ : ouvre les talents ; en menu, les commandes tactiles disparaissent', T2.screen === 'talents' && T2.touchHidden === 'none', T2);
  const box = await E(() => { const r = document.querySelector('#tl-foot').getBoundingClientRect(); const h = document.getElementById('hotbar').getBoundingClientRect(); return { bottom: r.bottom, hotTop: h.top }; });
  check('menu sur téléphone : l’écran des talents est plein (barre rapide masquée), le bas du menu reste dans l’écran', box.bottom <= 390 + 1 && (box.hotTop === 0 || box.bottom <= box.hotTop + 1), box);
  await page.screenshot({ path: path.join(OUT, '92-mobile-talents.png') });
  await E(() => Iles.Menu.show('playing')); await wait(150);
  const fsBtn = await E(() => !!document.querySelector('#ttop .tt[title="Plein écran"]'));
  await E(() => { window.__fs = 0; document.documentElement.requestFullscreen = () => { window.__fs++; return Promise.resolve(); }; });
  await page.tap('#tmore'); await page.tap('#ttop .tt[title="Plein écran"]'); await wait(200);
  check('bouton plein écran : demande le plein écran', fsBtn && (await E(() => window.__fs)) === 1);
  await page.setViewportSize({ width: 390, height: 844 }); await wait(250);
  const Pt = await E(() => getComputedStyle(document.getElementById('rotate')).display);
  await page.tap('#rotate'); await wait(150);
  const Pt2 = await E(() => getComputedStyle(document.getElementById('rotate')).display);
  await page.setViewportSize({ width: 844, height: 390 }); await wait(250);
  const Pt3 = await E(() => getComputedStyle(document.getElementById('rotate')).display);
  check('portrait : invitation à tourner le téléphone (fermable) ; paysage : rien', Pt === 'flex' && Pt2 === 'none' && Pt3 === 'none', [Pt, Pt2, Pt3]);

  console.log('Tactile : appui long = clic droit');
  await E(() => { Iles.Menu.show('playing'); window.__md.length = 0; window.__ctx = 0; document.addEventListener('contextmenu', () => window.__ctx++, true); });
  await hold(520, 120, 650); await wait(250);
  const LP = await E(() => window.__md.filter(m => m[0] === 2));
  const LPl = await E(() => window.__md.filter(m => m[0] === 0 && m[3]));
  check('appui long sur la scène : clic droit envoyé (retirer / manger), sans clic gauche en plus', LP.length >= 1 && Math.abs(LP[0][1] - 520) < 2 && LPl.length === 0, [LP, LPl]);
  await E(() => { window.__md.length = 0; });
  await hold(520, 120, 150); await wait(500);
  const TP = await E(() => window.__md.filter(m => m[0] === 0 && m[3]));
  check('tap court sur la scène : clic gauche normal (pas de clic droit)', TP.length >= 1 && (await E(() => window.__md.filter(m => m[0] === 2).length)) === 0, TP);
  await E(() => { window.__md.length = 0; });
  await hold(520, 120, 650, 40, 0); await wait(250);
  check('doigt qui bouge pendant l’appui : pas de clic droit', (await E(() => window.__md.filter(m => m[0] === 2).length)) === 0);
  // menu : contextmenu sur une case
  await E(() => { Iles.Menu.show('inventory'); window.__ctx = 0; window.__cm = []; document.addEventListener('contextmenu', e => window.__cm.push(e.target.className || e.target.tagName), true); }); await wait(300);
  const slot = await E(() => { const e = document.querySelector('#screen-inventory .slot, #screen-inventory [class*=slot]'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await hold(slot.x, slot.y, 650); await wait(250);
  check('appui long dans un menu : événement « contextmenu » sur la case', (await E(() => window.__cm.length)) >= 1, await E(() => window.__cm));
  await E(() => Iles.Menu.show('playing'));

  console.log('Carte : glisser et pincer');
  await E(() => Iles.Menu.show('map')); await wait(400);
  const M0 = await E(() => ({ zi: Iles.BigMap.zi, cx: Iles.BigMap.cx, cy: Iles.BigMap.cy }));
  await E(() => {
    const cv = document.getElementById('map-cv'), P = (t, id, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    P('pointerdown', 1, 400, 200); P('pointermove', 1, 360, 170); P('pointerup', 1, 360, 170);
    window.__P = P;
  }); await wait(200);
  const M1 = await E(() => ({ zi: Iles.BigMap.zi, cx: Iles.BigMap.cx, cy: Iles.BigMap.cy }));
  await E(() => { const P = window.__P; P('pointerdown', 1, 400, 200); P('pointerdown', 2, 440, 200); P('pointermove', 2, 560, 200); P('pointermove', 1, 280, 200); P('pointerup', 1, 280, 200); P('pointerup', 2, 560, 200); }); await wait(200);
  const M2 = await E(() => ({ zi: Iles.BigMap.zi }));
  await E(() => { const P = window.__P; P('pointerdown', 1, 280, 200); P('pointerdown', 2, 560, 200); P('pointermove', 2, 440, 200); P('pointermove', 1, 400, 200); P('pointerup', 1, 400, 200); P('pointerup', 2, 440, 200); }); await wait(200);
  const M3 = await E(() => ({ zi: Iles.BigMap.zi }));
  check('carte : un doigt la fait glisser', M1.cx !== M0.cx || M1.cy !== M0.cy, [M0, M1]);
  check('carte : pincer à l’écartement zoome, resserrer dézoome', M2.zi > M1.zi && M3.zi < M2.zi, [M1.zi, M2.zi, M3.zi]);
  await E(() => Iles.Menu.show('playing'));

  console.log('Manette : vibrations');
  await E(() => { Iles.debug.app.settings.haptic = true; Iles.debug.app.applySettings(); window.__pad({}); }); await wait(120);
  await E(() => { window.__rumble.length = 0; Iles.Haptic.play('hurt'); });
  const R1 = await E(() => window.__rumble.slice());
  check('rumble de la manette quand on est touché (fort, 240 ms)', R1.length === 1 && R1[0].strongMagnitude >= 0.7 && R1[0].duration === 240, R1);
  await E(() => { window.__rumble.length = 0; Iles.debug.app.settings.haptic = false; Iles.debug.app.applySettings(); Iles.Haptic.play('hurt'); });
  check('réglage « Vibrations » désactivé : aucune vibration', (await E(() => window.__rumble.length)) === 0);
  await E(() => { Iles.debug.app.settings.haptic = true; Iles.debug.app.applySettings(); window.__nopad(); window.__vib.length = 0; Iles.Pad.on = false; Iles.Haptic.play('hurt'); });
  check('sans manette, sur téléphone : le téléphone vibre', JSON.stringify(await E(() => window.__vib)) === '[[45,30,45]]', await E(() => window.__vib));
  // événements du jeu → vibrations
  await E(() => { window.__pad({}); window.__vib.length = 0; window.__rumble.length = 0; });
  await wait(100);
  const EV = await E(() => {
    const g = Iles.debug.game, p = g.local; window.__rumble.length = 0;
    // un événement « hurt » passe par le même chemin que dans le jeu
    const before = window.__rumble.length; p.hp = 100; p.invul = 0; const ev = []; Iles.mobs.hurtPlayer(g.state, p, 5, p.x - 4, p.y, 0, 'none', ev);
    return { evHurt: ev.some(e => e.type === 'hurt' && e.pid === p.id), n: before };
  });
  check('l’événement « hurt » existe pour le joueur local (source de la vibration)', EV.evHurt === true, EV);

  console.log('Manette : en jeu');
  await E(() => { window.__nopad(); });
  await E(() => { window.__pad({ b: [11] }); }); await wait(120); await E(() => window.__pad({})); await wait(80); // R3
  await E(() => Iles.Menu.show('playing')); await wait(100);
  await E(() => window.__pad({ b: [10] })); await wait(120); await E(() => window.__pad({})); await wait(150); // L3
  const L3 = await E(() => ({ screen: Iles.Menu.screen, tab: Iles.CodexUI.tab }));
  check('clic du stick gauche (L3) : ouvre les talents', L3.screen === 'talents', L3);
  await E(() => Iles.Menu.show('playing')); await wait(100);
  const PM = await E(() => ({ on: document.body.classList.contains('padmode'), help: getComputedStyle(document.querySelector('#help .pad-only')).display }));
  await page.keyboard.press('KeyZ'); await wait(100);
  const PM2 = await E(() => document.body.classList.contains('padmode'));
  check('l’aide en jeu passe en « boutons de manette » quand on s’en sert, et revient au clavier à la première touche', PM.on && PM.help !== 'none' && !PM2, [PM, PM2]);
  const AA = await E(() => {
    const g = Iles.debug.game, p = g.local, w = g.state.world; w.mobs = w.mobs || []; const keep = w.mobs.slice(); w.mobs.length = 0;
    const r = { none: Iles.assistAim(p) };
    const near = { x: p.x + 30, y: p.y + 4, hp: 10, hw: 5, hh: 3 }, far = { x: p.x + 200, y: p.y, hp: 10 }, dead = { x: p.x + 10, y: p.y, hp: 0 };
    w.mobs.push(far, dead); r.far = Iles.assistAim(p);
    w.mobs.push(near); r.near = Iles.assistAim(p); r.nearOk = !!r.near && Math.abs(r.near.x - near.x) < 1;
    w.mobs.length = 0; keep.forEach(m => w.mobs.push(m)); return { none: r.none, far: r.far, nearOk: r.nearOk };
  });
  check('auto-visée : le monstre proche est ciblé ; rien si aucun, trop loin ou mort', AA.none === null && AA.far === null && AA.nearOk, AA);

  console.log('Manette : menus à la croix');
  await E(() => { Iles.Menu.openCrafting('hand'); }); await wait(500);
  await E(() => window.__pad({ ax: [0.4, 0, 0, 0] })); await wait(150); await E(() => window.__pad({})); await wait(100); // le curseur apparaît (stick)
  const N0 = await E(() => ({ x: Iles.Pad.cur.x, y: Iles.Pad.cur.y, on: Iles.Pad.cur.on }));
  await E(() => window.__pad({ b: [15] })); await wait(130); await E(() => window.__pad({})); await wait(100); // croix droite
  const N1 = await E(() => { const f = document.getElementById('pad-focus'); const t = document.elementFromPoint(Iles.Pad.cur.x, Iles.Pad.cur.y); return { x: Iles.Pad.cur.x, y: Iles.Pad.cur.y, ring: !!f && f.style.display === 'block', tag: t && (t.className || t.tagName) }; });
  check('croix : le curseur saute sur un bouton / une case et un cadre doré l’entoure', N0.on && N1.ring && (N1.x !== N0.x || N1.y !== N0.y), [N0, N1]);
  const seq = [];
  for (const k of [15, 13, 13, 14, 12]) { await E((k) => window.__pad({ b: [k] }), k); await wait(110); await E(() => window.__pad({})); await wait(90); seq.push(await E(() => [Math.round(Iles.Pad.cur.x), Math.round(Iles.Pad.cur.y)])); }
  check('croix : chaque appui déplace le curseur vers le voisin dans la bonne direction (droite, bas, bas, gauche, haut)', seq[1][1] > seq[0][1] && seq[2][1] > seq[1][1] && seq[3][0] < seq[2][0] && seq[4][1] < seq[3][1] && seq[0][0] > N1.x - 1, [N1, seq]);
  const sel0 = await E(() => Iles.CraftingUI.sel);
  await E(() => window.__pad({ b: [0] })); await wait(110); await E(() => window.__pad({})); await wait(250);
  const sel1 = await E(() => Iles.CraftingUI.sel);
  check('A : clique l’élément sous le cadre (une recette est sélectionnée)', sel1 !== sel0 || sel1, [sel0, sel1]);
  const tab0 = await E(() => Iles.CraftingUI.tab);
  await E(() => window.__pad({ b: [5] })); await wait(110); await E(() => window.__pad({})); await wait(250);
  const tab1 = await E(() => Iles.CraftingUI.tab);
  await E(() => window.__pad({ b: [4] })); await wait(110); await E(() => window.__pad({})); await wait(250);
  const tab2 = await E(() => Iles.CraftingUI.tab);
  check('RB / LB : onglet suivant / précédent de l’artisanat', tab1 !== tab0 && tab2 === tab0, [tab0, tab1, tab2]);
  await E(() => { Iles.Menu.show('playing'); Iles.CodexUI.tab = 'qst'; Iles.Menu.show('codex'); }); await wait(300);
  await E(() => window.__pad({ b: [5] })); await wait(110); await E(() => window.__pad({})); await wait(250);
  const cx1 = await E(() => Iles.CodexUI.tab);
  check('RB dans l’encyclopédie : onglet suivant', cx1 !== 'qst', cx1);
  await page.screenshot({ path: path.join(OUT, '93-manette-menu.png') });
  // tenir la croix : le saut se répète
  await E(() => window.__pad({ b: [13] })); const r0 = await E(() => Math.round(Iles.Pad.cur.y)); await wait(1100); const r1 = await E(() => Math.round(Iles.Pad.cur.y)); await E(() => window.__pad({}));
  check('croix maintenue : le saut se répète (le curseur bouge, même en fin de liste)', r1 !== r0, [r0, r1]);
  await E(() => { Iles.Menu.show('playing'); window.__nopad(); });

  console.log('Options, sauvegarde des réglages, installation');
  await E(() => Iles.Menu.show('options')); await wait(250);
  const O = await E(() => ({ haptic: document.getElementById('opt-haptic').checked, joy: document.getElementById('opt-joy').value, ts: document.getElementById('opt-tsize').value, rowVis: getComputedStyle(document.getElementById('opt-lefty').parentElement).display !== 'none' }));
  check('Options : carte « Manette et tactile » avec les réglages (visibles sur téléphone)', O.haptic === true && O.joy === 'float' && O.ts === '1' && O.rowVis, O);
  await E(() => { const l = document.getElementById('opt-lefty'); l.checked = true; l.dispatchEvent(new Event('change')); const t = document.getElementById('opt-tsize'); t.value = '0.85'; t.dispatchEvent(new Event('change')); const j = document.getElementById('opt-joy'); j.value = 'fixed'; j.dispatchEvent(new Event('change')); }); await wait(150);
  const O2 = await E(() => ({ lefty: document.getElementById('touch').classList.contains('lefty'), fixed: document.getElementById('touch').classList.contains('fixedjoy'), ts: getComputedStyle(document.getElementById('touch')).getPropertyValue('--ts').trim(), saved: JSON.parse(localStorage.getItem(Iles.config.SETTINGS_KEY) || '{}') }));
  check('changer les réglages : appliqués tout de suite et sauvegardés', O2.lefty && O2.fixed && O2.ts === '0.85' && O2.saved.lefty === true && O2.saved.joy === 'fixed' && O2.saved.tsize === 0.85, O2);
  await page.screenshot({ path: path.join(OUT, '94-mobile-options.png') });
  await E(() => { const l = document.getElementById('opt-lefty'); l.checked = false; l.dispatchEvent(new Event('change')); const t = document.getElementById('opt-tsize'); t.value = '1'; t.dispatchEvent(new Event('change')); const j = document.getElementById('opt-joy'); j.value = 'float'; j.dispatchEvent(new Event('change')); Iles.Menu.show('playing'); });
  const San = await E(() => { const S = Iles.SaveManager; const st = JSON.parse(localStorage.getItem(Iles.config.SETTINGS_KEY)); st.tsize = 7; st.joy = 'x'; st.lefty = 'oui'; localStorage.setItem(Iles.config.SETTINGS_KEY, JSON.stringify(st)); const s = S.loadSettings(); return { ts: s.tsize, joy: s.joy, lefty: s.lefty, haptic: s.haptic, assist: s.assist }; });
  check('réglages abîmés nettoyés (valeurs par défaut)', San.ts === 1 && San.joy === 'float' && San.lefty === false && San.haptic === true && San.assist === true, San);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  check('installable : manifest (plein écran, paysage), icônes présentes, balises du <head>', /rel="manifest"/.test(html) && /viewport-fit=cover/.test(html) && man.display === 'fullscreen' && man.orientation === 'landscape' && man.icons.length >= 2 && man.icons.every(i => fs.existsSync(path.join(ROOT, i.src))), man);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 3));
  console.log('\n' + pass + ' ok, ' + fail + ' échecs');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
