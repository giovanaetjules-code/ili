/*
 * Test « caméra de cinéma + tableaux animés de la nouvelle histoire » : chaque scène jouée sur le monde a sa caméra (zoom CSS, cible, remise à zéro à la fin),
 * chaque scène à fond plein a son tableau animé et son zoom de décor ; aucune erreur JS.   node tools/test-cine.js   (captures dans tools/shots/cine-*.png)
 */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const OUT = process.env.OUT || path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-3d-apis'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 600 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join('|')));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\//.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms), shot = n => page.screenshot({ path: path.join(OUT, 'cine-' + n + '.png') });
  await page.goto(URL); await wait(400);
  await E(() => { Iles.debug.app.newGame('saga'); }); await wait(600);
  await E(() => {
    const I = Iles, g = I.debug.game;
    window.T = { I, g };
    I.commands.run(g.state, g.localId, { t: 'sagaStart', name: 'Léo', av: g.local.av }, []);
    for (let i = 0; i < 20; i++) g.step({ [g.localId]: Object.assign({}, I.Game.NEUTRAL) }, 1 / 60);
    I.Menu.show('playing'); I.StoryUI.reset();
  });
  await wait(300);

  console.log('Tables');
  const R0 = await E(() => {
    const I = Iles, S = I.STORY.SCENES, r = { liveMissing: [], bgMissing: [], opaque: [], opaqueNoAnim: [], opaqueNoCam: [], liveNoCam: [], cues: [] };
    for (const id in I.Cine.LIVE) if (!S[id]) r.liveMissing.push(id);
    for (const id in I.Cine.BG) if (!S[id]) r.bgMissing.push(id);
    for (const id in S) if (/^saga_/.test(id)) {
      const sc = S[id];
      if (sc.bg) { r.opaque.push(id); if (!I.StoryAnim.has(id)) r.opaqueNoAnim.push(id); if (!I.Cine.BG[id]) r.opaqueNoCam.push(id); }
      else if (!/^saga_(talk|bark|gab_|dormir|fatigue)/.test(id) && !I.Cine.LIVE[id]) r.liveNoCam.push(id);
    }
    r.cues = I.StoryAnim.cueNames().filter(n => !(I.Sfx && I.Sfx.has ? I.Sfx.has(n) : true));
    return r;
  });
  check('toutes les scènes citées existent', !R0.liveMissing.length && !R0.bgMissing.length, R0);
  check('chaque scène à fond plein a son tableau animé et son zoom', R0.opaque.length >= 8 && !R0.opaqueNoAnim.length && !R0.opaqueNoCam.length, R0);
  console.log('   scènes sans caméra (barks et répliques libres exclus) : ' + JSON.stringify(R0.liveNoCam));

  const play = async (id, want) => {
    await E(id => { const I = Iles; I.StoryUI.queue.length = 0; I.StoryUI.cur = null; I.StoryUI.waiting = null; if (I.StoryUI.choice) I.StoryUI.closeChoice(); I.StoryUI.onEvent({ type: 'scene', id, who: [I.debug.game.localId] }); }, id);
    await wait(400);
    const out = { id, lines: [], started: false };
    for (let k = 0; k < 40; k++) {
      const s = await E(() => { const I = Iles, c = I.StoryUI.cur; if (!c) return null; const cv = document.querySelector('#app > canvas'); return { i: c.i, n: c.sc.lines.length, bg: !!c.bg, z: I.Cine.z, w: I.Cine.w, gz: I.Cine.gz, tf: cv ? cv.style.transform : '', btf: document.getElementById('story-bg').style.transform, at: I.Cine.dbg.at }; });
      if (!s) { if (out.started) break; await wait(150); continue; }
      out.started = true; out.lines.push(s);
      if (want && want.includes(s.i)) await shot(id + '-' + s.i);
      await wait(1500);
      await E(() => { const I = Iles; I.StoryUI.next(); I.StoryUI.next(); });
      await wait(120);
    }
    await wait(900);
    if (!out.started) out.diag = await E(() => ({ screen: Iles.Menu.screen, choice: Iles.StoryUI.choice && Iles.StoryUI.choice.id, q: Iles.StoryUI.queue.slice(), waiting: !!Iles.StoryUI.waiting }));
    out.end = await E(() => { const cv = document.querySelector('#app > canvas'); return { tf: cv.style.transform, btf: document.getElementById('story-bg').style.transform, cur: !!Iles.StoryUI.cur }; });
    return out;
  };

  console.log('Scènes jouées sur le monde');
  for (const id of ['saga_wake', 'saga_village_b', 'saga_ombre_a', 'saga_reveil']) {
    const o = await play(id, id === 'saga_wake' ? [0, 2] : [1]);
    const maxz = Math.max(...o.lines.map(l => l.z)), zoomed = o.lines.some(l => /scale\(/.test(l.tf));
    check(id + ' : la caméra zoome (z ' + maxz.toFixed(2) + ') et le canvas est transformé', o.started && maxz > 1.15 && zoomed, o.diag || o.lines.map(l => [l.i, +l.z.toFixed(2), l.tf, l.at]));
    check(id + ' : le zoom est remis à zéro à la fin', !o.end.cur && o.end.tf === '' , o.end);
  }
  console.log('Scènes à fond plein');
  for (const id of ['saga_flash', 'saga_dieu', 'saga_possede', 'saga_destruction', 'saga_ch2', 'saga_amis', 'saga_reve', 'saga_cyber', 'saga_fin']) {
    const o = await play(id, [1, 3, 5]);
    const zoomed = o.lines.some(l => l.bg && /scale\(/.test(l.btf));
    check(id + ' : tableau animé + zoom du décor (' + o.lines.length + ' répliques)', o.started && o.lines.every(l => l.bg) && zoomed, o.lines.map(l => [l.i, +l.gz.toFixed(2), l.btf]));
    check(id + ' : décor remis à zéro à la fin', !o.end.cur && o.end.btf === '', o.end);
  }
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 4));
  console.log(pass + ' ok, ' + fail + ' échec(s)'); await browser.close(); process.exit(fail ? 1 : 0);
})();
