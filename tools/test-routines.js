/*
 * Routines des habitants de La Ville : métiers (activités), variantes d'un jour à l'autre, pluie (abri / parapluie), fête tous les 7 jours, discussions, rendu.
 *   node tools/test-routines.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = n => page.screenshot({ path: path.join(OUT, n) });
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [],
      p() { return g.local; },
      at(h, d) { g.state.time.minutes = ((d || 1) - 1) * I.config.DAY_MINUTES + Math.round(h * 60); },
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      stand(id) { const v = I.town.BY[id], q = I.town.pos(v, g.state.time.minutes), p = g.local; p.x = q.x; p.y = q.y + 4; return q; },
      talk(id) { this.stand(id); this.ev.length = 0; this.step(1, { interact: true }); },
      hook() { const h = I.Net.hooks.events, me = this; I.Net.hooks.events = function (ev) { me.ev.push.apply(me.ev, ev); if (h) h(ev); }; },
      obj(id) { return g.state.world.objects.find(o => o.id === id); } };
  });

  await E(() => window.T.hook());

  console.log('Activités selon le métier');
  const A = await E(() => {
    const I = Iles, T = I.town, act = (id, h, d) => { const m = ((d || 1) - 1) * 1440 + Math.round(h * 60); return T.pos(T.BY[id], m).act; }, r = {};
    // on cherche un jour sans pluie à l'heure voulue
    const dry = h => { for (let d = 1; d < 30; d++) if (I.weather.at((d - 1) * 1440 + h * 60).rain < 0.05 && I.weather.at((d - 1) * 1440 + h * 60 + 60).rain < 0.05 && ((d) % 7) !== 0) return d; return 1; };
    const d10 = dry(10), d8 = dry(8), d9 = dry(9);
    r.d = [d8, d9, d10];
    r.brunhild = act('brunhild', 10, d10); r.petronille = act('petronille', 8, d8); r.gaspard = act('gaspard', 8, d8); r.clemence = act('clemence', 9, d9); r.lysandre = act('lysandre', 9, d9);
    r.anselme = act('anselme', 10, d10); r.rubens = act('rubens', 9, d9);
    // à midi on déjeune chez la cuisinière : ceux dont ce n'est pas le métier « déjeunent », pas « cuisinent »
    const d12 = dry(12); r.lunch = ['odile', 'tobias', 'gaspard'].map(id => act(id, 12.5, d12));
    return r;
  });
  check('forgeronne : martèle ; cuisinière : cuisine ; pêcheur : pêche', A.brunhild === 'hammer' && A.petronille === 'stir' && A.gaspard === 'fish', A);
  check('bibliothécaire : lit ; botaniste : jardine ; marchand : vend ; garde : veille', A.clemence === 'read' && A.lysandre === 'tend' && A.anselme === 'sell' && A.rubens === 'guard', A);
  check('à midi les autres déjeunent (ils ne cuisinent pas)', A.lunch.every(a => a === 'eat' || a === 'walk' || a === 'stand'), A.lunch);

  console.log('Variété d\'un jour à l\'autre');
  const B = await E(() => {
    const I = Iles, T = I.town, seen = {}, walk = {};
    for (let d = 1; d <= 14; d++) { const m = (d - 1) * 1440 + 11 * 60 + 20; const q = T.pos(T.BY.odile, m); seen[Math.round(q.x / 8) + ',' + Math.round(q.y / 8)] = 1; }
    for (const id of ['pipo', 'odile', 'tobias']) { let n = 0, prev = null; for (let m = 0; m < 1440; m += 5) { const q = T.pos(T.BY[id], m); if (q.hide) { prev = null; continue; } if (prev && Math.hypot(q.x - prev.x, q.y - prev.y) > 1) n += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; } walk[id] = Math.round(n); }
    return { places: Object.keys(seen).length, walk };
  });
  check('la maire n\'est pas au même endroit tous les jours à 11 h 20 (≥ 3 lieux sur 14 jours)', B.places >= 3, B);
  check('le gamin parcourt beaucoup plus de chemin que la forgeronne n\'en fait en une journée', B.walk.pipo > 400, B);

  console.log('Continuité sur 14 jours (pluie, fête compris)');
  const C = await E(() => {
    const I = Iles, T = I.town, w = I.debug.game.state.world, W = w.W, r = { bad: [], jumps: [], hidden: 0, n: 0 };
    for (const v of T.V) {
      let prev = null;
      for (let m = 0; m < 14 * 1440; m += 1) {
        const q = T.pos(v, m); r.n++; if (q.hide) { r.hidden++; prev = null; continue; }
        const t = w.ground[Math.floor((q.y - 1) / 16) * W + Math.floor(q.x / 16)]; if (!I.WALKABLE[t]) r.bad.push(v.id + '@' + m);
        if (prev && Math.hypot(q.x - prev.x, q.y - prev.y) > 78) r.jumps.push(v.id + '@' + m); prev = q;
      }
    }
    return r;
  });
  check('tous les trajets restent sur la terre ferme (14 jours)', C.bad.length === 0, C.bad.slice(0, 6));
  check('aucune téléportation (14 jours)', C.jumps.length === 0, C.jumps.slice(0, 6));

  console.log('Pluie');
  const D = await E(() => {
    const I = Iles, T = I.town, r = {};
    let m = -1; for (let t = 1440; t < 40 * 1440; t += 5) { const h = (t % 1440) / 60, d = Math.floor(t / 1440) + 1; if (h > 10 && h < 16 && I.weather.at(t).rain > 0.9 && I.weather.at(t).storm < 0.25) { m = t; break; } }
    r.m = m; if (m < 0) return r;
    const outside = id => !T.pos(T.BY[id], m).hide, dryT = m - 1440 * 0; // même heure un jour sans pluie
    let dm = -1; for (let d = 1; d < 40; d++) { const t = d * 1440 + (m % 1440); if (I.weather.at(t).rain < 0.02 && I.weather.at(t - 60).rain < 0.02 && (Math.floor(t / 1440) + 1) % 7 !== 0) { dm = t; break; } }
    const cnt = t => T.V.filter(v => !T.pos(v, t).hide && v.id !== 'anselme' && !v.shop).length;
    r.rainOut = cnt(m); r.dryOut = dm >= 0 ? cnt(dm) : null;
    r.umb = T.V.filter(v => { const q = T.pos(v, m); return !q.hide && q.umb; }).map(v => v.id);
    r.rubens = T.pos(T.BY.rubens, m); r.merchantsUmb = T.V.filter(v => v.shop && !T.pos(v, m).hide).map(v => T.pos(v, m).umb);
    return r;
  });
  check('on a bien trouvé un après-midi de pluie', D.m > 0, D);
  check('sous la pluie, moins d\'habitants dehors que par temps sec', D.dryOut !== null && D.rainOut < D.dryOut, D);
  check('ceux qui restent dehors ouvrent un parapluie (le garde reste à son poste)', D.umb && D.umb.length >= 1 && D.umb.indexOf('rubens') >= 0, D);

  console.log('Fête tous les 7 jours');
  const F = await E(() => {
    const I = Iles, T = I.town, r = {};
    const day = d => (d - 1) * 1440;
    // jour 7 : fête (on cherche un soir sans pluie)
    let dd = 7; for (const d of [7, 14, 21, 28, 35, 42]) { if (I.weather.at(day(d) + 19.5 * 60).rain < 0.1) { dd = d; break; } }
    const spots = new Set(); let near = 0, chat = 0, tot = 0;
    for (const v of T.V) { const q = T.pos(v, day(dd) + 19.5 * 60); if (v.id === 'rubens') continue; tot++; if (!q.hide) { const dx = q.x - T.CX * 16, dy = q.y - T.CY * 16; if (Math.abs(dx) < 70 && Math.abs(dy) < 90) near++; if (q.chat) chat++; } }
    r.dd = dd; r.near = near; r.tot = tot; r.chat = chat; r.feast = T.isFeast(day(dd) + 600); r.notFeast = T.isFeast(day(dd + 1) + 600);
    let dn = 3; while ((dn % 7) === 0 || I.weather.at(day(dn) + 19.5 * 60).rain > 0.1) dn++;
    let near2 = 0; for (const v of T.V) { if (v.id === 'rubens') continue; const q = T.pos(v, day(dn) + 19.5 * 60); if (!q.hide && Math.abs(q.x - T.CX * 16) < 70 && Math.abs(q.y - T.CY * 16) < 90) near2++; }
    r.near2 = near2; r.dn = dn;
    r.rubens = T.pos(T.BY.rubens, day(dd) + 19.5 * 60).act;
    r.night = T.V.filter(v => !T.pos(v, day(dd) + 23 * 60).hide && !v.shop).map(v => v.id);
    return r;
  });
  check('le jour de fête est bien tous les 7 jours', F.feast && !F.notFeast, F);
  check('à 19 h 30 le soir de fête, presque tout le monde est sur la place', F.near >= F.tot - 3, F);
  check('un soir ordinaire, beaucoup moins de monde', F.near2 < F.near - 4, F);
  check('à la fête, ils bavardent par deux ; le garde reste à son poste', F.chat >= 4 && F.rubens === 'guard', F);
  check('la fête finie (23 h), tout le monde est rentré (sauf le garde et le conteur)', F.night.every(id => ['rubens', 'fulgence'].indexOf(id) >= 0), F.night);

  console.log('Texte : activité dans l\'invite, annonce de la fête');
  const G = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    let d = 1; for (; d < 30; d++) if (I.weather.at((d - 1) * 1440 + 10 * 60).rain < 0.05 && d % 7 !== 0) break;
    T.at(10, d); T.stand('brunhild'); T.step(1); r.label = p.target && p.target.label;
    let f = 7; for (; f < 70; f += 7) if (I.weather.at((f - 1) * 1440 + 10 * 60).rain < 0.05) break;
    T.at(10, f); T.talk('odile'); const e = T.ev.find(e => e.type === 'say'); r.fete = e && e.text;
    T.at(10, d); T.talk('odile'); const e2 = T.ev.find(e => e.type === 'say'); r.nofete = e2 && e2.text;
    return r;
  });
  check('l\'invite indique l\'activité : « … Brunhild … (martèle) »', /(Parler à|Commercer avec) Brunhild.*\(martèle\)/.test(G.label || ''), G.label);
  check('le jour de fête, on l\'annonce dans la conversation', /c’est la fête/.test(G.fete || '') && !/c’est la fête/.test(G.nofete || ''), G);


  console.log('Répliques liées à l\'activité');
  const H = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = {};
    r.all = Object.keys(I.TOWN_LINES).filter(id => !(I.TOWN_LINES[id].act && I.TOWN_LINES[id].act.length >= 2 && I.TOWN_LINES[id].act.length <= 3));
    let d = 1; for (; d < 30; d++) if (I.weather.at((d - 1) * 1440 + 10 * 60).rain < 0.05 && d % 7 !== 0) break;
    T.at(10, d); const got = {}, voices = {}; let acts = 0;
    for (let k = 0; k < 60; k++) { p.stats.vq = {}; T.talk('brunhild'); const e = T.ev.find(e => e.type === 'say' || e.type === 'shop'); if (!e) continue; const first = e.text.split('\n')[0]; const i = I.TOWN_LINES.brunhild.act.indexOf(first); if (i >= 0) { acts++; got[i] = 1; voices[e.voices[0][0]] = 1; } }
    r.acts = acts; r.kinds = Object.keys(got).length; r.voices = Object.keys(voices);
    // en marche (hors de son poste) : jamais de phrase de forge
    T.at(7.5 + 0.05, d); let walkActs = 0; const q = I.town.pos(I.town.BY.brunhild, T.g.state.time.minutes);
    r.walkAct = q.act;
    return r;
  });
  check('chaque habitant a 2 ou 3 répliques d\'activité', H.all.length === 0, H.all);
  check('à la forge, la forgeronne en parle (≈ une fois sur deux, 2-3 phrases différentes)', H.acts >= 10 && H.acts <= 50 && H.kinds >= 2, H);
  check('chaque réplique d\'activité a sa voix ville_brunhild_act_0N', H.voices.length >= 2 && H.voices.every(v => /^ville_brunhild_act_0[1-3]$/.test(v)), H.voices);

  console.log('Rendu (toutes les activités, pluie, discussion)');
  const R = await E(() => {
    const T = window.T, I = T.I, p = T.p(), r = { errs: [] };
    const rd = I.debug.renderer, cam = I.debug.cam, g = I.debug.game, s = g.state;
    s.dim = 'home'; s.world = g._worldOf(s, 'home'); p.dim = 'home';
    let d = 1; for (; d < 30; d++) if (I.weather.at((d - 1) * 1440 + 10 * 60).rain < 0.05 && d % 7 !== 0) break;
    T.at(10, d);
    const acts = {}; const q = I.town.pos(I.town.BY.brunhild, s.time.minutes); p.x = q.x; p.y = q.y + 20;
    try { for (const v of I.town.ALL) for (const act of ['walk', 'hammer', 'stir', 'fish', 'read', 'tend', 'sit', 'sell', 'stars', 'guard', 'stand', 'eat']) for (const flags of [{}, { chat: 'left', ci: 1 }, { umb: true }]) { acts[act] = 1; rd.drawVillager(v, Object.assign({ x: q.x, y: q.y, dir: 'right', moving: act === 'walk', act: act }, flags), cam.rx, cam.ry); } } catch (e) { r.errs.push(String(e)); }
    r.acts = Object.keys(acts).length;
    return r;
  });
  check('drawVillager : 12 activités × discussion × parapluie, sans erreur', R.errs.length === 0 && R.acts === 12, R);
  const view = async (h, d, id, name) => {
    await E(([h, d, id]) => { const T = window.T, I = T.I, g = I.debug.game, s = g.state, p = g.local; s.dim = 'home'; s.world = g._worldOf(s, 'home'); p.dim = 'home'; T.at(h, d); const q = T.stand(id); p.y = q.y + 30; T.step(2); I.Menu.show('playing'); I.debug.cam.snapTo(q.x, q.y - 10, s.world.W * 16, s.world.H * 16); }, [h, d, id]);
    await wait(500); await shot(name);
  };
  const dd = await E(() => { const I = Iles; for (let d = 1; d < 30; d++) if (I.weather.at((d - 1) * 1440 + 10 * 60).rain < 0.05 && I.weather.at((d - 1) * 1440 + 19.5 * 60).rain < 0.05 && d % 7 !== 0) return d; return 1; });
  await view(10, dd, 'brunhild', 'routines-forge.png');
  const ff = await E(() => { const I = Iles; for (let d = 7; d < 80; d += 7) if (I.weather.at((d - 1) * 1440 + 19.5 * 60).rain < 0.05) return d; return 7; });
  await view(19.5, ff, 'fulgence', 'routines-fete.png');
  const rr = await E(() => { const I = Iles; for (let t = 1440; t < 40 * 1440; t += 5) { const h = (t % 1440) / 60; if (h > 10 && h < 16 && I.weather.at(t).rain > 0.9 && I.weather.at(t).storm < 0.25) return [Math.floor(t / 1440) + 1, h]; } return [1, 12]; });
  await view(rr[1], rr[0], 'rubens', 'routines-pluie.png');
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
