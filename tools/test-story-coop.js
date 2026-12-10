/*
 * Histoire en coop : un invité rejoint une partie « histoire » en cours, choisit un personnage libre ; les PNJ, les scènes et les répliques
 * se répartissent correctement entre l'hôte et l'invité (deux navigateurs, échange réel des codes).
 *   node tools/test-story-coop.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-3d-apis'] });
  const errors = [];
  async function open(ctx, tag) {
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|stun|ICE|peerjs|tunnel via proxy|audio\/voix/i.test(m.text())) errors.push(tag + ' ' + m.text()); });
    await page.goto(URL); await page.waitForTimeout(400);
    return page;
  }
  const A = await open(await browser.newContext({ viewport: { width: 1000, height: 640 } }), 'A');
  const B = await open(await browser.newContext({ viewport: { width: 1000, height: 640 } }), 'B');
  const wait = ms => A.waitForTimeout(ms);
  const until = (page, fn, arg, t) => page.waitForFunction(fn, arg, { timeout: t || 15000 }).then(() => true).catch(() => false);

  console.log('Hôte : partie histoire, Mara');
  await A.click('#btn-new'); await wait(200); if (await A.isVisible('#btn-confirm-yes')) { await A.click('#btn-confirm-yes'); await wait(200); }
  await A.click('#btn-mode-story'); await wait(300); await A.click('.char-card:nth-child(1)'); await wait(600);
  for (let k = 0; k < 8 && await A.evaluate(() => Iles.StoryUI.blocking() || Iles.StoryUI.queue.length); k++) { await A.keyboard.press('Escape'); await wait(250); }
  await A.keyboard.press('Escape'); await wait(200);
  await A.click('#btn-coop'); await A.evaluate(() => { document.getElementById('coop-manual-h').open = true; }); await A.click('#coop-gen');
  await until(A, () => document.getElementById('coop-offer').value.startsWith('IL1'), null);
  const offer = await A.inputValue('#coop-offer');
  await B.click('#btn-join'); await B.evaluate(() => { document.getElementById('coop-manual-j').open = true; }); await B.fill('#coop-offer-in', offer); await B.click('#coop-join-btn');
  await until(B, () => document.getElementById('coop-answer-out').value.startsWith('IL1'), null);
  await A.fill('#coop-answer', await B.inputValue('#coop-answer-out')); await A.click('#coop-accept');

  console.log('Invité : choix du personnage');
  check('l’invité arrive sur l’écran de choix du personnage', await until(B, () => Iles.Menu.screen === 'char', null, 25000), await B.evaluate(() => Iles.Menu.screen));
  const cards = await B.evaluate(() => [...document.querySelectorAll('.char-card')].map(c => [c.querySelector('b').textContent, c.disabled]));
  check('Mara (déjà prise par l’hôte) est grisée, les trois autres sont libres', cards.length === 4 && cards[0][0] === 'Mara' && cards[0][1] === true && cards.slice(1).every(c => !c[1]), cards);
  await B.click('.char-card:nth-child(4)'); // Naïa
  check('l’invité entre en jeu avec Naïa', await until(B, () => Iles.Menu.screen === 'playing' && Iles.debug.game.local.stats.char === 'naia' || Iles.debug.game.local.av && Iles.story.takenSet(Iles.debug.game.state).naia, null, 8000), await B.evaluate(() => [Iles.Menu.screen, JSON.stringify(Iles.story.st(Iles.debug.game.state).taken)]));
  await wait(800);
  const T = await Promise.all([A, B].map(p => p.evaluate(() => { const g = Iles.debug.game, s = Iles.story.st(g.state); return { taken: s.taken, step: s.step, npcs: g.state.world.objects.filter(o => /^npc_/.test(o.type)).map(o => o.type).sort().join(), me: g.localId }; })));
  check('hôte et invité voient le même état (Mara = p1, Naïa = p2)', JSON.stringify(T[0].taken) === JSON.stringify(T[1].taken) && T[0].taken.mara === 'p1' && T[0].taken.naia === 'p2', T);
  check('les PNJ de l’île sont les personnages non choisis (Éli et Célestin), identiques chez les deux', T[0].npcs === 'npc_celestin,npc_eli' && T[1].npcs === 'npc_celestin,npc_eli', T);
  const av = await B.evaluate(() => JSON.stringify(Iles.debug.game.local.av) === JSON.stringify(Iles.avatar.sanitize(Iles.STORY.CH.naia.av)));
  check('l’invité a bien l’apparence de Naïa (et l’éditeur d’avatar ne l’écrase pas)', av);
  check('l’hôte voit l’avatar de Naïa chez l’invité', await A.evaluate(() => JSON.stringify(Iles.debug.game.state.players.p2.av) === JSON.stringify(Iles.avatar.sanitize(Iles.STORY.CH.naia.av))));

  console.log('Répliques et scènes ciblées');
  await A.keyboard.press('Escape'); await wait(200); await A.keyboard.press('Escape'); await wait(200);
  await A.evaluate(() => { const g = Iles.debug.game, o = g.state.world.objects.find(x => x.type === 'npc_eli'), p = g.state.players.p2; p.x = o.x; p.y = o.y + 14; });
  await wait(400);
  await B.keyboard.press('KeyF'); await wait(700);
  const bk = await Promise.all([A, B].map(p => p.evaluate(() => !document.getElementById('bark').classList.contains('hidden') && document.getElementById('bark-name').textContent)));
  check('Éli répond à l’invité seulement (réplique visible chez B, pas chez A)', /^[EÉ]li$/.test(bk[1]) && bk[0] === false, bk);
  await A.evaluate(() => { const g = Iles.debug.game, s = Iles.story.st(g.state); g.state.players.p1.book.push({ o: 'x', st: 'dough', it: [], fm: null, nm: 'x' }); });
  const sc = await until(B, () => !!(Iles.StoryUI.cur && Iles.StoryUI.cur.id === 'tarte') || !!Iles.story.st(Iles.debug.game.state).seen.tarte, null, 6000);
  await wait(500);
  const sc2 = await Promise.all([A, B].map(p => p.evaluate(() => ({ cur: Iles.StoryUI.cur && Iles.StoryUI.cur.id, q: Iles.StoryUI.queue.slice(), seen: !!Iles.story.st(Iles.debug.game.state).seen.tarte, step: Iles.story.st(Iles.debug.game.state).step }))));
  check('une scène commune (« tarte ») est jouée chez l’hôte et chez l’invité', sc && sc2[0].seen && sc2[1].seen && (sc2[0].cur === 'tarte' || sc2[0].q.length === 0) && sc2[1].step === 'drawing', sc2);
  console.log('Erreurs JavaScript :', errors.length ? errors : 'aucune');
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail || errors.length ? 1 : 0);
})();
