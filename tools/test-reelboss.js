/*
 * Test du combat contre l'Homme : dialogue-piège (noir et blanc, désagrégation), arène vide, 3 phases (ombres, pierres, duel), mort épique,
 * butin (Lame du Réel unique et non enchantable), sortie, mort du joueur (« mauvais rêve »), captures.
 *   node tools/test-reelboss.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/voix|audio\/musique/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  const wait = ms => page.waitForTimeout(ms);
  const shot = async n => { await E(() => { const f = document.getElementById('fx-flash'); if (f) { f.style.transition = 'none'; f.style.opacity = '0'; } }); await page.screenshot({ path: path.join(OUT, n) }); };
  await page.goto(URL); await wait(400);
  await page.click('#btn-new'); await wait(200); await page.click('#btn-mode-free'); await wait(400);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [],
      step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      cmd(c) { return Iles.commands.run(g.state, g.localId, c, this.ev); },
      has(t, f) { return this.ev.some(e => e.type === t && (!f || f(e))); } };
  });

  console.log('L’épée unique');
  const S = await E(() => {
    const I = Iles, B = I.REAL.BOSS, a = I.forge.weapon(B.BLADE), sw = I.forge.weapon('wp:sword:' + ['obscurium_bar', 'obscurium_bar', 'obscurium_bar'].join(',')), it = I.ITEMS[B.BLADE];
    const p = window.T.g.local; p.inv.slots.fill(null); p.inv.add(B.BLADE, 1);
    const r = I.enchant.run(window.T.g.state, p, { t: 'enchant', w: 0, st: [] }, []);
    return { ok: !!a, noEnch: a && a.noEnch, dmg: a && a.stats.dmg, ref: sw && sw.stats.dmg, name: a && a.name, item: !!it, enchOk: r && r.ok, mask: !!I.ITEMS.real_mask, icon: !!I.debug.renderer.S.icons[B.BLADE] && !!I.debug.renderer.S.icons.real_mask };
  });
  check('la Lame du Réel existe, a une icône, un nom, des dégâts supérieurs à une épée en obscurium', S.ok && S.item && S.icon && S.name === 'Lame du Réel' && S.dmg > (S.ref || 0), S);
  check('elle est marquée non enchantable et la table refuse', S.noEnch === true && !S.enchOk, S);
  check('le Masque de l’Homme existe', S.mask, S);

  console.log('Le piège');
  const T1 = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local;
    p.inv.slots.fill(null); p.inv.add('real_shard', 1); p.sel = 0; I.dimension.go(g.state, p, 'real', T.ev); for (let i = 0; i < 70; i++) T.step(1);
    const w = g.state.world, man = w.objects.find(o => o.type === 'real_man'), flowers = w.objects.filter(o => /^flower/.test(o.type)).length;
    p.x = man.x; p.y = man.y + 8; T.ev.length = 0; T.step(1, { interact: true });
    const ev = T.ev.find(e => e.type === 'realTalk');
    return { dim: p.dim, seq: ev && ev.seq, flowers, sprNull: I.RealArt.sprite({ type: 'flower_red', x: 3, y: 4 }) };
  });
  check('première rencontre : la séquence « trap » est lancée', T1.dim === 'real' && T1.seq === 'trap', T1);
  check('les fleurs (dahlias) ne sont plus dessinées dans le Réel', T1.sprNull === null, T1);
  await E(() => { const T = window.T, RT = Iles.RealTalk, e = T.ev.find(e => e.type === 'realTalk'); RT.onEvent(e); });
  await wait(300);
  // on avance jusqu'à la réplique « Regarde bien » (effet noir et blanc)
  const T2 = await E(() => { const RT = Iles.RealTalk; let n = 0; while (RT.open && !(RT.line && RT.line.fx === 'bw') && n++ < 40) { RT.next(); RT.next(); } return { fx: RT.line && RT.line.fx, bwT: Iles.RealArt.fx.bwT, lock: RT.def && RT.def.lock }; });
  check('à la réplique « on ne peut pas partir… » l’île commence à devenir noir et blanc', T2.fx === 'bw' && T2.bwT === 1 && T2.lock, T2);
  await wait(2500); await shot('boss-1-noir-blanc.png');
  const T3 = await E(() => { const RT = Iles.RealTalk; const bw = Iles.RealArt.fx.bw; let n = 0; while (RT.open && !(RT.line && RT.line.fx === 'vanish') && n++ < 40) { RT.next(); RT.next(); } return { bw, fx: RT.line && RT.line.fx, van: Iles.RealArt.fx.van }; });
  check('l’île est passée au noir et blanc (progressivement) puis la désagrégation démarre', T3.bw > 0.9 && T3.fx === 'vanish' && T3.van >= 0, T3);
  await wait(1100); await shot('boss-2-disparition-1.png'); await wait(900); await shot('boss-3-disparition-2.png');
  const T4 = await E(() => { // Échap ne saute pas une séquence verrouillée ; la fin envoie rbGo
    const T = window.T, RT = Iles.RealTalk, g = T.g, p = g.local; RT.handleInput({ pressed: k => k === 'Escape' }); const still = RT.open;
    let n = 0; while (RT.open && n++ < 10) { RT.next(); RT.next(); }
    T.ev.length = 0; T.step(1); const ev = T.ev.some(e => e.type === 'rbVanish'), tt = p.travelTo;
    for (let i = 0; i < 230; i++) T.step(1);
    const w = g.state.world;
    return { still, closed: !RT.open, ev, tt, dim: p.dim, boss: !!w.rb, bw: w.bw, objs: w.objects.length, st: w.rb && w.rb.st };
  });
  check('Échap n’abrège pas la scène ; à la fin le piège se referme (rbGo) et on arrive dans l’arène vide', T4.still && T4.closed && T4.tt === 'realboss' && T4.dim === 'realboss' && T4.boss && T4.bw === true && T4.objs === 0, T4);

  console.log('Phase 1 : les ombres');
  const P1 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb;
    p.invul = 9999; const A = w.arena; p.x = A.x; p.y = A.y + 70;
    T.ev.length = 0; for (let i = 0; i < 130; i++) T.step(1);
    const talk = T.ev.find(e => e.type === 'realTalk');
    return { st: rb.st, talk: talk && talk.seq, man: w.mobs.some(m => m.rb === 'man'), inv: rb.man.inv, pos: Math.hypot(p.x - A.x, p.y - A.y) };
  });
  check('l’Homme parle en arrivant (séquence « intro »), le combat attend la fin du discours', P1.st === 'intro' && P1.talk === 'intro' && P1.man && P1.inv, P1);
  await E(() => { const RT = Iles.RealTalk; RT.onEvent({ type: 'realTalk', pid: window.T.g.localId, seq: 'intro' }); let n = 0; while (RT.open && n++ < 20) { RT.next(); RT.next(); } });
  await E(() => { window.T.step(3); });
  await wait(1800); await shot('boss-4-arene-intro.png');
  const P1b = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb;
    p.invul = 9999; T.step(2);
    const out = { st: rb.st, waves: [] };
    for (let wv = 0; wv < 3; wv++) {
      let n = 0; while (!w.mobs.some(m => m.rb === 'clone' || m.rb === 'shade') && n++ < 400) T.step(1);
      const mins = w.mobs.filter(m => m.rb === 'clone' || m.rb === 'shade'); out.waves.push(mins.length);
      for (let i = 0; i < 90; i++) T.step(1); // elles s'approchent (et attaquent : on est invulnérable)
      if (wv === 0) out.moved = mins.some(m => m.moving);
      // un coup d'épée fait des dégâts à une ombre
      if (wv === 0) { const m = mins[0], h0 = m.hp; T.I.mobs.damage(w, m, 30, false, { x: p.x, y: p.y }, 40, 0, T.ev, p.id); out.dmg = h0 - m.hp; }
      for (const m of mins.slice()) { if (w.mobs.includes(m)) T.I.mobs.damage(w, m, 999, false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); }
    }
    let k = 0; while (rb.st === 'p1' && k++ < 700) T.step(1);
    return Object.assign(out, { after: rb.st, talk: rb.talk, inv: rb.man.inv, hpp: rb.man.hpp, nProj: rb.proj.length });
  });
  check('trois vagues d’ombres (3, puis 5, puis 7) qui avancent sur le joueur et qu’on peut frapper', P1b.waves.join() === '3,5,7' && P1b.moved && P1b.dmg === 30, P1b);
  check('vagues vaincues : l’Homme (toujours protégé) parle et passe à la phase 2', P1b.after === 'talk' && P1b.talk === 'p2' && P1b.inv && P1b.hpp === 90, P1b);

  console.log('Phase 2 : les pierres');
  const P2 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb, I = T.I;
    T.cmd({ t: 'rbNext' }); T.step(2);
    const st = rb.st, nb = rb.buttons.length;
    // l'Homme est intouchable
    const m = rb.man, h0 = m.hp; I.mobs.damage(w, m, 100, false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); const immune = m.hp === h0;
    // il attaque : des alertes et des projectiles apparaissent
    let tele = 0, proj = 0; for (let i = 0; i < 400; i++) { T.step(1); tele = Math.max(tele, rb.fx.length); proj = Math.max(proj, rb.proj.length); }
    // trop loin d'une pierre : E ne fait rien
    const b0 = rb.buttons[0]; p.x = b0.x + 60; p.y = b0.y; T.ev.length = 0; T.step(1, { interact: true }); const far = rb.pressed;
    const prompts = []; const hp0 = m.hp;
    for (const b of rb.buttons) { p.x = b.x; p.y = b.y + 8; p.invul = 9999; T.step(1); prompts.push(p.target && p.target.label); T.step(1, { interact: true }); T.step(3); }
    return { st, nb, immune, tele, proj, far, pressed: rb.pressed, prompts, dmg: hp0 - m.hp, mhp: m.hp };
  });
  check('quatre pierres apparaissent ; l’Homme est intouchable aux armes', P2.st === 'p2' && P2.nb === 4 && P2.immune, P2);
  check('il lance des alertes rouges et des projectiles', P2.tele > 0 && P2.proj > 0, P2);
  check('E loin d’une pierre ne fait rien ; près d’une pierre l’invite s’affiche', P2.far === 0 && P2.prompts.every(x => /pierre/i.test(x || '')), P2);
  await E(() => { const T = window.T, w = T.g.state.world, p = T.g.local; const b = w.rb.buttons.find(b => b.used) || w.rb.buttons[0]; });
  await wait(300); await shot('boss-5-phase2.png');
  check('chaque pierre allumée frappe l’Homme (4 × 7,5 %)', P2.pressed === 4 && Math.abs(P2.dmg - 450) < 2, P2);
  const P2b = await E(() => { const T = window.T, g = T.g, rb = g.state.world.rb; T.ev.length = 0; let k = 0; while (rb.st === 'p2' && k++ < 400) T.step(1); return { st: rb.st, talk: rb.talk, hpp: rb.man.hpp }; });
  check('les quatre pierres allumées : dialogue de la phase 3, l’Homme à 60 %', P2b.st === 'talk' && P2b.talk === 'p3' && P2b.hpp === 60, P2b);

  console.log('Phase 3 : le duel');
  const P3 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb, I = T.I;
    T.cmd({ t: 'rbNext' }); T.step(2); const m = rb.man, A = w.arena; p.x = A.x - 40; p.y = A.y + 30; p.invul = 0; p.hp = I.vitals.MAXHP;
    const out = { st: rb.st, inv: m.inv, hurt: 0, kinds: {} };
    const h0 = m.hp; I.mobs.damage(w, m, 60, false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id); out.dmg = h0 - m.hp;
    T.ev.length = 0; const m0 = { x: m.x, y: m.y }; let far = 0; for (let i = 0; i < 900; i++) { T.step(1); far = Math.max(far, Math.hypot(m.x - m0.x, m.y - m0.y)); for (const f of rb.fx) out.kinds[f.k + (f.dash ? 'D' : '') + (f.ring ? 'R' : '')] = 1; if (rb.spin) out.kinds.spin = 1; if (p.hp < I.vitals.MAXHP) { out.hurt++; p.hp = I.vitals.MAXHP; } if (m.dash) out.kinds.dashing = 1; }
    out.hurtEv = T.has('hurt'); out.moved = far > 20; out.k = Object.keys(out.kinds).sort().join();
    return out;
  });
  check('en phase 3 l’Homme est vulnérable (un coup de 60 retire 60)', P3.st === 'p3' && P3.inv === false && P3.dmg === 60, P3);
  check('il attaque : élan, chute, pluie de cercles, spirale — et ça blesse', P3.kinds.dashing && P3.kinds.circle && P3.kinds.spin && P3.kinds.lineD && P3.hurt > 0 && P3.moved, P3);
  await E(() => { const T = window.T, p = T.g.local; p.invul = 9999; });
  await wait(900); await shot('boss-6-phase3.png');

  console.log('Mort épique et butin');
  const D1 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb, I = T.I, m = rb.man; p.invul = 9999;
    let n = 0; T.ev.length = 0; while (rb.st === 'p3' && n++ < 80) I.mobs.damage(w, m, 140, false, { x: p.x, y: p.y }, 0, 0, T.ev, p.id);
    T.step(2); const talk = T.ev.find(e => e.type === 'realTalk');
    return { hits: n, st: rb.st, talk: talk && talk.seq, hp: m.hp, tooHard: n };
  });
  check('à 0 point de vie : il prononce ses dernières paroles (« dying ») au lieu de mourir sur le coup', D1.st === 'dying' && D1.talk === 'dying' && D1.hp === 1, D1);
  const D2 = await E(() => {
    const T = window.T, g = T.g, w = g.state.world, rb = w.rb; T.cmd({ t: 'rbNext' }); T.ev.length = 0; const bw0 = rb.bwK; const seen = {};
    for (let i = 0; i < 150; i++) { T.step(1); if (i === 60) seen.bwMid = rb.bwK; }
    return { st: rb.st, bw0, bwMid: seen.bwMid, rings: T.ev.filter(e => e.type === 'cfx' && e.k === 'ring').length, shake: T.ev.filter(e => e.type === 'shake').length };
  });
  check('mort épique : explosions en chaîne, les couleurs reviennent peu à peu', D2.st === 'dying2' && D2.bw0 === 1 && D2.bwMid < 0.9 && D2.rings > 10 && D2.shake > 10, D2);
  await wait(250); await shot('boss-7-mort.png');
  const D3 = await E(() => {
    const T = window.T, g = T.g, w = g.state.world, rb = w.rb, p = g.local; T.ev.length = 0; let n = 0; while (rb.st === 'dying2' && n++ < 700) T.step(1);
    T.step(30); const items = w.drops.map(d => d.item); const manBack = w.mobs.some(m => m.rb === 'man');
    return { st: rb.st, boss: T.has('bossDie'), done: T.has('rbDone'), man: manBack, blade: items.includes(Iles.REAL.BOSS.BLADE), mask: items.includes('real_mask'), shards: items.filter(i => i === 'real_shard').length, other: items.filter(i => /_bar$/.test(i)).length, won: p.stats.rbWon, exit: !!rb.exit, bwK: rb.bwK };
  });
  check('l’Homme disparaît dans un flash : la Lame du Réel, le Masque, 2 éclats et des lingots tombent', D3.st === 'done' && D3.boss && D3.done && !D3.man && D3.blade && D3.mask && D3.shards === 2 && D3.other >= 8 && D3.won === 1 && D3.bwK === 0, D3);
  await wait(500); await shot('boss-8-butin.png');
  const D4 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, I = T.I, B = I.REAL.BOSS;
    p.inv.slots.fill(null); const d = w.drops.find(d => d.item === B.BLADE); p.x = d.x; p.y = d.y + 2; for (const q of w.drops) q.age = 1; for (let i = 0; i < 120; i++) T.step(1);
    const has = p.inv.slots.some(s => s && s.id === B.BLADE), wi = p.inv.slots.findIndex(s => s && s.id === B.BLADE);
    return { has, name: has && I.ITEMS[B.BLADE].name };
  });
  check('on ramasse la Lame du Réel', D4.has && D4.name === 'Lame du Réel', D4);
  const D5 = await E(() => {
    const T = window.T, g = T.g, p = g.local, w = g.state.world, rb = w.rb; const A = w.arena;
    p.x = rb.exit.x; p.y = rb.exit.y + 8; T.step(1); const prompt = p.target && p.target.label; T.step(1, { interact: true }); for (let i = 0; i < 80; i++) T.step(1);
    const home = p.dim === 'home'; // on parle à l'homme : il n'est plus là
    const por = g.state.world.objects.find(o => o.type === 'portal'); p.inv.add('real_shard', 1); p.sel = p.inv.slots.findIndex(s => s && s.id === 'real_shard');
    p.x = por.x; p.y = por.y + 14; T.step(1, { interact: true }); for (let i = 0; i < 80; i++) T.step(1);
    const w2 = g.state.world, man = w2.objects.find(o => o.type === 'real_man'); p.x = man.x; p.y = man.y + 8; T.ev.length = 0; T.step(1, { interact: true });
    return { prompt, home, inReal: p.dim === 'real', talk: T.has('realTalk'), msg: T.has('msg', e => /couleurs qui reviennent/.test(e.text)) };
  });
  check('la sortie propose « Quitter le Réel » et ramène sur l’île principale', /Quitter/.test(D5.prompt || '') && D5.home, D5);
  check('une fois vaincu, l’Homme n’a plus que le vent à dire (pas de nouveau piège)', D5.inReal && !D5.talk && D5.msg, D5);

  console.log('Mourir : « un mauvais rêve »');
  const M1 = await E(() => {
    const T = window.T, g = T.g, p = g.local, I = T.I; p.stats.rbWon = 0; p.hp = I.vitals.MAXHP;
    const w = g.state.world, man = w.objects.find(o => o.type === 'real_man'); p.x = man.x; p.y = man.y + 8; T.ev.length = 0; T.step(1, { interact: true });
    const seq = (T.ev.find(e => e.type === 'realTalk') || {}).seq;
    T.cmd({ t: 'rbGo' }); for (let i = 0; i < 230; i++) T.step(1);
    const w2 = g.state.world; const out = { seq, dim: p.dim, fresh: !!w2.rb && w2.rb.st !== 'done' };
    p.invul = 0; p.hp = 3; T.ev.length = 0; I.mobs.hurtPlayer(g.state, p, 50, p.x + 5, p.y, 0, 'none', T.ev);
    out.dream = T.has('rbDream'); out.hp = p.hp; out.tt = p.travelTo;
    for (let i = 0; i < 200; i++) T.step(1);
    return Object.assign(out, { back: p.dim, home: g.state.world === g.state.worlds.home, died: p.stats.rbDied, near: !!g.state.worlds.home });
  });
  check('retour dans le Réel après une victoire effacée : séquence « again », nouvelle arène', M1.seq === 'again' && M1.dim === 'realboss' && M1.fresh, M1);
  check('mourir : événement « mauvais rêve », vie rendue, retour sur l’île principale', M1.dream && M1.hp > 3 && M1.tt === 'home' && M1.back === 'home' && M1.home && M1.died === 1, M1);
  await E(() => { const el = document.getElementById('rb-dream'); window.__d = el.firstChild.textContent; });
  const DR = await E(() => { const I = Iles; return I.REAL.BOSS.DREAM; });
  check('le texte du rêve est « Ce n’était qu’un mauvais rêve… ou peut-être pas. »', /mauvais rêve/.test(DR) && /peut-être pas/.test(DR), DR);

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5));
  console.log('\n' + pass + ' ok, ' + fail + ' échec(s)');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
