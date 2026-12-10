/*
 * Quêtes de l'histoire (carte de quête, flèche, compteurs, bannière, écran partagé, page « Quête en cours »).
 *   node tools/test-quest.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(300);
  await E(() => {
    const I = Iles, g = I.debug.game;
    I.Menu.show('pause');
    window.T = { I, g, p() { return g.local; }, st() { return g.state; }, s() { return I.story.st(g.state); },
      setStep(id) { const s = I.story.st(g.state); s.step = id; I.story.ensure && I.story.ensure(g.state); },
      ui(p2) { I.Menu.show('playing'); I.QuestUI.update(0.1, g.state, g.local, p2 || null); } };
  });

  console.log('Bac à sable : pas de carte de quête');
  const A = await E(() => { const T = window.T; T.ui(); return { v: T.I.quest.view(T.st(), T.p()), hid: document.getElementById('tracker').classList.contains('hidden') }; });
  check('mode libre : aucune quête, carte cachée', A.v === null && A.hid, A);

  console.log('Histoire : étape « cuisine »');
  const B = await E(() => {
    const T = window.T, I = T.I, g = T.g, r = {};
    g.newGame(undefined, 'story'); const p = g.local;
    I.commands.run(g.state, 'p1', { t: 'char', c: 'mara' }, []);
    T.setStep('cook'); T.ui();
    let v = I.quest.view(g.state, p);
    r.title = v.title; r.n = v.n; r.total = v.total; r.chapter = v.chapter; r.tasks = v.tasks.map(t => t.done);
    r.target = v.target && { label: v.target.label, dist: v.target.dist, arrow: v.target.arrow };
    r.card = document.getElementById('tracker').textContent; r.visible = !document.getElementById('tracker').classList.contains('hidden');
    p.inv.add('recipe_book', 1); p.book = [{ o: 'x' }];
    v = I.quest.view(g.state, p); r.tasksAfter = v.tasks.map(t => t.done);
    return r;
  });
  check('étape cuisine : titre, chapitre, 2 tâches non faites', B.title === 'Prépare ton premier plat' && B.chapter.indexOf('Acte I') === 0 && B.tasks.length === 2 && !B.tasks[0] && !B.tasks[1], B);
  check('flèche et distance vers la table de cuisine', B.target && B.target.label === 'Table de cuisine' && B.target.dist > 0 && /[→↘↓↙←↖↑↗]/.test(B.target.arrow), B.target);
  check('la carte est visible et contient le titre', B.visible && B.card.indexOf('Prépare ton premier plat') >= 0 && B.card.indexOf('cases') >= 0, B.card);
  check('livre + plat noté : les deux tâches passent à ✓', B.tasksAfter[0] && B.tasksAfter[1], B.tasksAfter);

  console.log('Étape « portail » : offrandes avec compteurs');
  const C = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = T.p(), r = {};
    T.setStep('portal'); const s = T.s(); s.keys = s.keys || [];
    let v = I.quest.view(g.state, p); r.n0 = v.tasks.length; r.counts0 = v.tasks.slice(1).map(t => t.n);
    const o = I.story.OFFER[0]; p.inv.add(o.item, 2);
    v = I.quest.view(g.state, p); r.c1 = v.tasks[1].n; r.of = v.tasks[1].of;
    s.keys.push(o.k); v = I.quest.view(g.state, p); r.given = v.tasks[1].done && v.tasks[1].n === o.n;
    r.label = v.target && v.target.label;
    return r;
  });
  check('portail : indice + 5 offrandes, compteurs à 0', C.n0 === 6 && C.counts0.every(n => n === 0), C);
  check('un objet en sac fait monter le compteur ; une offrande donnée est cochée', C.c1 > 0 && C.given, C);
  check('cible : vieux portail', C.label === 'Vieux portail', C.label);

  console.log('Changement d’étape : annonce');
  const D = await E(() => {
    const T = window.T, r = {};
    T.setStep('drawing'); T.ui();
    const b = document.querySelector('#hud .quest-banner');
    r.banner = b && !b.classList.contains('hidden') && b.textContent;
    return r;
  });
  check('annonce « Quête terminée ✓ … Nouvelle quête : … »', /Quête terminée/.test(D.banner || '') && /Nouvelle quête : Le dessin de l’enfant/.test(D.banner || ''), D);

  console.log('Ailleurs : itinéraire entre les mondes');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = T.p(), r = {}, st = g.state;
    T.setStep('forge');
    // depuis l'île : il faut d'abord le portail
    const v1 = I.quest.view(st, p); r.home = v1.target && v1.target.label;
    // dans le Hall : la table du forgeron
    g._worldOf(st, 'lobby'); const old = p.dim; p.dim = 'lobby';
    const v2 = I.quest.view(st, p); r.lobby = v2.target && v2.target.label; p.dim = old;
    // vues sans lieu
    T.setStep('obscurium'); const v3 = I.quest.view(st, p); r.obsTasks = v3.tasks.length; r.obsTarget = v3.target;
    T.setStep('routes'); const v4 = I.quest.view(st, p); r.routes = v4.tasks.length;
    T.setStep('festin'); const v5 = I.quest.view(st, p); r.festin = v5.tasks.length;
    T.setStep('free'); r.free = I.quest.view(st, p).done;
    return r;
  });
  check('forge depuis l’île : on est envoyé au vieux portail', F.home === 'Vieux portail (vers le Hall)', F);
  check('forge dans le Hall : la Table du Forgeron', F.lobby === 'Table du Forgeron', F);
  check('obscurium : 3 minerais + mélange, pas de lieu', F.obsTasks === 4 && F.obsTarget === null, F);
  check('routes : 4 gardiens ; festin : 2 tâches ; fin : done', F.routes === 4 && F.festin === 2 && F.free === true, F);

  console.log('Écran partagé : carte du joueur 2');
  const G = await E(() => {
    const T = window.T, I = T.I, g = T.g, r = {};
    T.setStep('cook'); I.debug.app.settings.split = 'v'; I.debug.app.applySettings();
    return true;
  });
  await wait(500);
  for (let i = 0; i < 6 && await E(() => !!(Iles.StoryUI.cur || Iles.StoryUI.choice)); i++) { await page.keyboard.press('Escape'); await wait(300); }
  const H = await E(() => {
    const T = window.T, I = T.I, g = T.g, r = {}, p2 = g.state.players.p2;
    r.hasP2 = !!p2; T.ui(p2); I.QuestUI.update(0.1, g.state, g.state.players.p1, p2);
    const t1 = document.getElementById('tracker'), t2 = document.getElementById('h2-quest');
    r.t1 = !t1.classList.contains('hidden') && getComputedStyle(t1).display !== 'none'; r.t2 = !!t2 && !t2.classList.contains('hidden') && getComputedStyle(t2).display !== 'none';
    r.keys2 = I.questKeys('{F} / {C}', true); r.keys1 = I.questKeys('{F} / {C}', false);
    r.noFoot2 = t2 && t2.textContent.indexOf('L :') < 0; r.foot1 = t1.textContent.indexOf('L :') >= 0;
    return r;
  });
  check('split : les deux cartes sont visibles', H.hasP2 && H.t1 && H.t2, H);
  check('touches du joueur 2 : / et . ; joueur 1 : F et C', H.keys2 === '/ / .' && H.keys1 === 'F / C', H);
  check('pied de carte « L » seulement pour le joueur 1', H.noFoot2 && H.foot1, H);
  await page.screenshot({ path: path.join(OUT, 'quest-split.png') });
  await E(() => { Iles.debug.app.settings.split = 'off'; Iles.debug.app.applySettings(); });
  await wait(300);

  console.log('Page « Quête en cours » du carnet');
  for (let i = 0; i < 6 && await E(() => !!(Iles.StoryUI.cur || Iles.StoryUI.choice)); i++) { await page.keyboard.press('Escape'); await wait(300); }
  const K = await E(() => {
    const T = window.T, I = T.I, g = T.g, r = {};
    T.setStep('portal'); I.Menu.show('codex'); I.CodexUI.open('qst');
    const b = document.getElementById('codex-body').textContent;
    r.title = b.indexOf('Cinq offrandes pour le portail') >= 0; r.how = b.indexOf('Comment faire') >= 0 && b.indexOf('Pourquoi') >= 0;
    r.spoil = b.indexOf('Le dernier festin') < 0 && b.indexOf('???') >= 0;
    r.tab = [...document.querySelectorAll('#codex-tabs .cx-tab')].some(x => x.textContent === 'Quête en cours');
    I.Menu.show('playing'); return r;
  });
  check('page : titre, comment/pourquoi, étapes futures masquées, onglet présent', K.title && K.how && K.spoil && K.tab, K);
  await page.keyboard.press('KeyL'); await wait(200);
  const L = await E(() => ({ scr: Iles.Menu.screen, tab: Iles.CodexUI.tab }));
  check('touche L ouvre le carnet sur la quête', L.scr === 'codex' && L.tab === 'qst', L);
  await page.screenshot({ path: path.join(OUT, 'quest-codex.png') });
  await page.keyboard.press('KeyL'); await wait(150);

  check('aucune erreur JS', errors.length === 0, errors.slice(0, 4));
  console.log(pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
