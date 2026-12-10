/*
 * Arbre de talents : données, XP et niveaux, dépense des points (voies, paliers, plafonds, réinitialisation), effets réels
 * (vie max, dégâts, vitesse, esquive, faim, soin, critiques), XP à la mort des monstres / gardiens / salles, sauvegarde, réseau (stats), écran.
 *   node tools/test-talents.js     (variables : PLAYWRIGHT_PATH, CHROMIUM, OUT)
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
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|ERR_INTERNET|ERR_FILE_NOT_FOUND|fonts\.g|audio\/|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const E = (fn, a) => page.evaluate(fn, a);
  await page.goto(URL); await page.waitForTimeout(400);
  await page.click('#btn-new'); await page.waitForTimeout(200); await page.click('#btn-mode-free'); await page.waitForTimeout(500);
  await E(() => {
    const I = Iles, g = I.debug.game, N = I.Game.NEUTRAL;
    window.T = { I, g, ev: [], step(n, intent) { for (let i = 0; i < (n || 1); i++) { g.step({ [g.localId]: Object.assign({}, N, intent || {}) }, 1 / 60); this.ev.push.apply(this.ev, g.takeEvents()); } },
      cmd(c) { const ev = []; const r = I.commands.run(g.state, g.localId, c, ev); this.ev.push.apply(this.ev, ev); return r; } };
  });

  console.log('Données');
  const D = await E(() => {
    const I = Iles, T = I.TALENT, r = { bad: [] };
    r.n = T.LIST.length; r.ids = new Set(T.LIST.map(t => t.id)).size;
    for (const t of T.LIST) {
      if (!T.CLASSES[t.cls]) r.bad.push('cls ' + t.id);
      for (const q of (t.req || [])) if (!T.BY[q] || T.BY[q].cls !== t.cls) r.bad.push('req ' + t.id);
      if (!(t.x >= 0 && t.x <= 100 && t.y >= 0 && t.y <= 100)) r.bad.push('pos ' + t.id);
      if (!(t.tier >= 1 && t.tier <= 3) || !(t.max >= 1) || !(t.per > 0) || !t.name || !t.desc) r.bad.push('def ' + t.id);
    }
    r.cls = {}; for (const c of T.ORDER) r.cls[c] = T.LIST.filter(t => t.cls === c).reduce((a, t) => a + t.max, 0);
    r.xp = [I.talents.lvOfXp(0).lv, I.talents.lvOfXp(29).lv, I.talents.lvOfXp(30).lv, I.talents.lvOfXp(30 + 48 - 1).lv, I.talents.lvOfXp(30 + 48).lv, I.talents.lvOfXp(1e7).lv];
    return r;
  });
  check('23 talents en 4 constellations, identifiants uniques, prérequis dans la même constellation, positions valides', D.n === 23 && D.ids === 23 && D.bad.length === 0, D);
  check('plus de rangs (63) que de points (29) : il faut choisir', D.cls.adv === 15 && D.cls.war === 16 && D.cls.rng === 16 && D.cls.mys === 16, D.cls);
  check('niveaux : 0 XP = 1, 29 = 1, 30 = 2, 77 = 2, 78 = 3, énorme = 30', JSON.stringify(D.xp) === '[1,1,2,2,3,30]', D.xp);

  console.log('XP, niveaux et dépense de points');
  const A = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, r = {};
    r.start = I.talents.info(p); r.hp0 = I.vitals.maxOf(p);
    T.ev.length = 0; I.talents.give(p, 30, T.ev); r.lvl2 = I.talents.info(p).lv; r.evLvl = T.ev.filter(e => e.type === 'lvl' && e.lv === 2 && e.pid === p.id).length;
    r.badCls = T.cmd({ t: 'tl', a: 'cls', c: 'war' }); // le choix de classe n'existe plus
    r.up1 = T.cmd({ t: 'tl', a: 'up', id: 'w_lame' }); r.free1 = I.talents.info(p).free; r.cls = 'aucune';
    r.noPts = T.cmd({ t: 'tl', a: 'up', id: 'w_lame' });
    I.talents.give(p, 5000, T.ev); r.lvMany = I.talents.info(p).lv;
    r.reqLock = T.cmd({ t: 'tl', a: 'up', id: 'w_fatal' }); // il faut d'abord Œil du chasseur
    T.cmd({ t: 'tl', a: 'up', id: 'w_fer' });                // 2 points dans la constellation
    r.tierLock = T.cmd({ t: 'tl', a: 'up', id: 'w_rage' });  // prérequis ok (Peau de fer) mais palier 2 : 3 points
    T.cmd({ t: 'tl', a: 'up', id: 'w_lame' });
    r.tier2 = T.cmd({ t: 'tl', a: 'up', id: 'w_rage' });
    T.cmd({ t: 'tl', a: 'up', id: 'w_lame' });
    r.maxRank = T.cmd({ t: 'tl', a: 'up', id: 'w_lame' });
    r.otherCls = T.cmd({ t: 'tl', a: 'up', id: 'r_pied' }); // plus de classe : toutes les constellations sont ouvertes
    r.unknown = T.cmd({ t: 'tl', a: 'up', id: 'zzz' });
    r.tier3Lock = T.cmd({ t: 'tl', a: 'up', id: 'w_bers' });
    r.spent = I.talents.info(p).spent;
    T.cmd({ t: 'tl', a: 'reset' }); r.afterReset = I.talents.info(p).spent;
    return r;
  });
  check('départ : niveau 1, 0 point, vie max 100', A.start.lv === 1 && A.start.free === 0 && A.hp0 === 100, A.start);
  check('30 XP = niveau 2 + événement « lvl »', A.lvl2 === 2 && A.evLvl === 1, [A.lvl2, A.evLvl]);
  check('commandes refusées : ancien choix de classe, sans point', A.badCls.ok === false && A.noPts.ok === false, [A.badCls, A.noPts]);
  check('plus de classe à choisir : on dépense un point directement', A.up1.ok && A.free1 === 0);
  check('prérequis relié, palier 2 (3 points) puis ouvert ; rang max respecté', A.reqLock.reason === 'req' && A.tierLock.reason === 'tier' && A.maxRank.reason === 'max' && A.tier2.ok, [A.reqLock, A.tierLock, A.maxRank, A.tier2]);
  check('toutes les constellations sont ouvertes ; talent inconnu et capstone sans prérequis refusés', A.otherCls.ok === true && A.unknown.ok === false && A.tier3Lock.ok === false, [A.otherCls, A.unknown, A.tier3Lock]);
    check('réinitialiser rend tout', A.afterReset === 0, A.afterReset);

  console.log('Effets réels');
  const F = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, r = {};
    p.stats.tl = { x: 1e6, c: 'war', r: {} }; I.talents.sanitize(p); // niveau 30 : beaucoup de points
    const up = (id, n) => { for (let i = 0; i < (n || 1); i++) if (!T.cmd({ t: 'tl', a: 'up', id }).ok) return false; return true; };
    r.base = { dmg: I.artifacts.dmgMul(p), taken: I.artifacts.takenMul(p), speed: I.artifacts.speedMul(p), dash: I.artifacts.dashMul(p), dcd: I.artifacts.dashCdMul(p), crit: I.talents.crit(p), cm: I.talents.critMul(p), ab: I.talents.abCdMul(p), mx: I.vitals.maxOf(p) };
    r.ok = [up('w_lame', 3), up('w_fer', 3), up('w_oeil', 3), up('w_fatal', 3), up('w_rage', 3), up('w_bers'), up('c_vig', 3), up('c_leg', 3), up('c_est', 3)].every(Boolean);
    p.hp = 100;
    r.war = { dmg: I.artifacts.dmgMul(p), taken: I.artifacts.takenMul(p), speed: I.artifacts.speedMul(p), crit: I.talents.crit(p), cm: I.talents.critMul(p), ab: I.talents.abCdMul(p), mx: I.vitals.maxOf(p), hun: I.talents.hungerMul(p) };
    p.hp = 30; r.berserk = { dmg: I.artifacts.dmgMul(p), speed: I.artifacts.speedMul(p) }; p.hp = 100;
    // la vie max est réelle : la vie remonte au-delà de 100 et la barre suit
    p.hp = 100; p.hun = 100; T.step(60 * 30); r.hpUp = p.hp;
    // faim : baisse plus lentement
    p.hun = 80; T.step(60 * 20); r.hunLoss = 80 - p.hun;
    // armure de talents réellement appliquée aux dégâts subis
    p.hp = I.vitals.maxOf(p); p.invul = 0; const ev = []; I.mobs.hurtPlayer(g.state, p, 20, p.x - 5, p.y, 0, 'none', ev); r.hurt = Math.round(I.vitals.maxOf(p) - p.hp);
    // aliments : Festin (mystique)
    T.cmd({ t: 'tl', a: 'reset' });
    r.mys = [up('m_vie', 3), up('m_flam', 3), up('m_fest', 3), up('m_esp', 3), up('m_ench', 3), up('m_res')].every(Boolean);
    r.food = I.talents.foodMul(p); r.regen = I.artifacts.regen(p); r.abm = I.talents.abCdMul(p);
    r.ench = I.talents.weaponMul(p, { ench: 1 }) > 1.2 && I.talents.weaponMul(p, {}) === 1;
    let ig = 0; for (let i = 0; i < 2000; i++) if (I.talents.igniteRoll(p)) ig++; r.ig = ig / 2000;
    // rôdeur
    T.cmd({ t: 'tl', a: 'reset' });
    r.rng = [up('r_pied', 3), up('r_roul', 3), up('r_pill', 3), up('r_elan', 3), up('r_prime', 3), up('r_ombre')].every(Boolean);
    r.dashM = I.artifacts.dashMul(p); r.dashCd = I.artifacts.dashCdMul(p); r.spd = I.artifacts.speedMul(p);
    // Ombre vive : l'esquive arme un coup critique
    I.combat.cb(p).back = 0; I.talents.onDash(p); r.back = I.combat.cb(p).back;
    let dbl = 0, lt = 0; for (let i = 0; i < 2000; i++) { if (I.talents.doubleRoll(p)) dbl++; if (I.talents.lootRoll(p)) lt++; } r.dbl = dbl / 2000; r.lt = lt / 2000;
    // vraie esquive en jeu : distance plus longue avec le talent
    return r;
  });
  check('rien sans talents : ×1, critique 1,8, vie 100', F.base.dmg === 1 && F.base.taken === 1 && F.base.speed === 1 && F.base.dash === 1 && F.base.crit === 0 && Math.abs(F.base.cm - 1.8) < 1e-9 && F.base.mx === 100, F.base);
  check('achat des talents Guerrier + communs', F.ok === true && F.mys === true && F.rng === true, [F.ok, F.mys, F.rng]);
  check('Guerrier : dégâts ×1,18, subis ×0,88, crit +12 %, critique ×2,4, capacités −24 %, vie 124, vitesse +9 %, faim −36 %',
    Math.abs(F.war.dmg - 1.18) < 1e-9 && Math.abs(F.war.taken - 0.88) < 1e-9 && Math.abs(F.war.crit - 0.12) < 1e-9 && Math.abs(F.war.cm - 2.4) < 1e-9 && Math.abs(F.war.ab - 0.76) < 1e-9 && F.war.mx === 124 && Math.abs(F.war.speed - 1.09) < 1e-9 && Math.abs(F.war.hun - 0.64) < 1e-9, F.war);
  check('Berserk : sous 40 % de vie, dégâts ×1,35 et vitesse +15 %', Math.abs(F.berserk.dmg - 1.18 * 1.35) < 1e-9 && Math.abs(F.berserk.speed - 1.24) < 1e-9, F.berserk);
  check('la vie dépasse 100 (jusqu’à 124) et reste plafonnée', F.hpUp > 110 && F.hpUp <= 124.01, F.hpUp);
  check('la faim baisse moins vite (≈ 64 % du taux de base)', F.hunLoss > 0 && Math.abs(F.hunLoss - 0.06 * 20 * 0.64) < 0.05, F.hunLoss);
  check('dégâts subis réduits (20 → 18 avec −12 %)', F.hurt === 18 || F.hurt === 17, F.hurt);
  check('Mystique : Festin ×1,36, Souffle de vie +1,5 PV/s, capacités −30 %, Mage de guerre seulement avec arme enchantée, Flammèche ≈ 45 %',
    Math.abs(F.food - 1.36) < 1e-9 && Math.abs(F.regen - 1.5) < 1e-9 && Math.abs(F.abm - 0.7) < 1e-9 && F.ench && Math.abs(F.ig - 0.45) < 0.05, [F.food, F.regen, F.abm, F.ench, F.ig]);
  check('Rôdeur : esquive +30 % plus loin, −30 % de recharge, vitesse +15 % (Pied léger ×3), Ombre vive arme un critique, double ≈ 30 %, butin ≈ 36 %',
    Math.abs(F.dashM - 1.3) < 1e-9 && Math.abs(F.dashCd - 0.7) < 1e-9 && Math.abs(F.spd - 1.15) < 1e-9 && F.back === 1.5 && Math.abs(F.dbl - 0.3) < 0.04 && Math.abs(F.lt - 0.36) < 0.04, [F.dashM, F.dashCd, F.spd, F.back, F.dbl, F.lt]);

  console.log('XP en jeu (monstres, gardiens, salles) et butin');
  const K = await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, p = g.local, r = {};
    p.stats.tl = { x: 0, c: '', r: {} }; I.talents.sanitize(p); p.hp = 9999;
    // un donjon normal (non Multivers)
    let seed = 8000; while (I.MULTI.is(seed, 32771, 32771) || I.dimgen.describe(seed).story) seed++;
    g.travelPlayers([p], 'g:' + seed + ':32771:32771'); T.step(3);
    const w = g.state.world; r.dungeon = !!w.dungeon;
    const room = w.dg.rooms.find(q => q.type === 'fight'); p.x = room.mx * TS; p.y = room.my * TS + 24;
    const sp = 0, S = I.mobGen.species(w.D, sp);
    const mk = (id, o) => { const m = I.mobs.make(w, sp, p.x + 20, p.y - 10, Object.assign({ id: id, tier: 0, elite: false, room: room.id, k: 0 }, o)); w.mobs.push(m); return m; };
    const kill = (m) => { const ev = []; I.mobs.damage(w, m, 1e6, false, { x: p.x, y: p.y }, 0, 0, ev, p.id); T.ev.push.apply(T.ev, ev); return ev; };
    let x0 = I.talents.info(p).xp; kill(mk('t1')); r.normal = I.talents.info(p).xp - x0; r.expectN = 4 + 3 * S.size;
    x0 = I.talents.info(p).xp; kill(mk('t2', { elite: true })); r.elite = I.talents.info(p).xp - x0;
    x0 = I.talents.info(p).xp; const m3 = mk('t3'); m3.mini = true; kill(m3); r.mini = I.talents.info(p).xp - x0;
    x0 = I.talents.info(p).xp; kill(mk('t4')); // sans pid (autre cause) : rien
    const m5 = mk('t5'); const ev5 = []; I.mobs.damage(w, m5, 1e6, false, { x: p.x, y: p.y }, 0, 0, ev5, undefined); r.noPid = I.talents.info(p).xp - x0 - r.normal;
    // gardien : XP pour tous les joueurs présents
    const bm = I.boss.make(w, w.dg.rooms.find(q => q.type === 'boss'), 0); w.mobs.push(bm); bm.intro = 0; x0 = I.talents.info(p).xp; kill(bm); r.boss = I.talents.info(p).xp - x0;
    // Apprenti doué
    p.stats.tl = { x: 1e5, c: '', r: { c_app: 3 } }; I.talents.sanitize(p); x0 = I.talents.info(p).xp; kill(mk('t6')); r.bonus = I.talents.info(p).xp - x0;
    // Résurgence + Chasseur de primes
    p.stats.tl = { x: 1e6, c: 'mys', r: {} }; I.talents.sanitize(p); T.cmd({ t: 'tl', a: 'up', id: 'm_res' }); // palier 3 fermé : refus
    r.resLocked = I.talents.rank(p, 'm_res');
    for (const id of ['m_vie', 'm_vie', 'm_vie', 'm_res']) T.cmd({ t: 'tl', a: 'up', id }); // 3 points : palier 2 ouvert, palier 3 non (il en faut 7)
    r.resStill = I.talents.rank(p, 'm_res');
    p.stats.tl.r = { m_vie: 3, m_flam: 3, m_fest: 1, m_res: 1 }; I.talents.sanitize(p); r.resOk = I.talents.rank(p, 'm_res'); // 7 points dépensés
    p.hp = 50; kill(mk('t7')); r.heal = Math.round(p.hp - 50);
    // dégâts réels via une frappe : coup critique plus fort et XP côté combat
    return r;
  });
  check('monstre normal = 4 + 3 × taille XP ; élite plus ; mini et mort sans tueur : rien', K.dungeon && K.normal === K.expectN && K.elite > K.normal && K.mini === 0 && K.noPid === 0, K);
  check('gardien : 220 XP', K.boss === 220, K.boss);
  check('Apprenti doué ×3 : +30 % d’XP', K.bonus === Math.round(K.expectN * 1.3), [K.bonus, K.expectN]);
  check('Résurgence : fermée avec moins de 7 points ; soigne de 4 PV à chaque mort', K.resLocked === 0 && K.resStill === 0 && K.resOk === 1 && K.heal >= 4, [K.resLocked, K.resStill, K.resOk, K.heal]);
  const R = await E(() => {
    const T = window.T, I = T.I, g = T.g, TS = 16, p = g.local, w = g.state.world, r = {};
    p.stats.tl = { x: 0, c: '', r: {} }; I.talents.sanitize(p);
    const room = w.dg.rooms.find(q => q.type === 'fight' || q.type === 'treasure' || q.type === 'elite'); const x0 = I.talents.info(p).xp;
    I.dungeon.clear(g.state, room, T.ev); r.room = I.talents.info(p).xp - x0;
    // le butin en plus (Chasseur de primes ×3 = 36 %) : plus de drops en moyenne
    const sp = 0; const count = (rank) => { p.stats.tl = { x: 1e6, c: 'rng', r: rank ? { r_prime: rank } : {} }; I.talents.sanitize(p); let n = 0; for (let i = 0; i < 400; i++) { const m = I.mobs.make(w, sp, p.x, p.y, { id: 'l' + i, tier: 0, elite: false, room: 0, k: 0 }); w.mobs.push(m); const d0 = w.drops.length; I.mobs.damage(w, m, 1e6, false, { x: p.x, y: p.y }, 0, 0, [], p.id); n += w.drops.length - d0; w.drops.length = 0; } return n; };
    r.l0 = count(0); r.l3 = count(3);
    return r;
  });
  check('salle libérée : de l’XP pour l’équipe (≥ 15)', R.room >= 15, R.room);
  check('Chasseur de primes ×3 : nettement plus de butin (≈ +36 %)', R.l3 > R.l0 * 1.15 && R.l3 < R.l0 * 1.7, [R.l0, R.l3]);

  console.log('Sauvegarde, rechargement, réseau');
  const S = await E(() => {
    const T = window.T, I = T.I, g = T.g, p = g.local, r = {};
    p.stats.tl = { x: 400, c: 'war', r: { w_lame: 2, c_vig: 1 } }; I.talents.sanitize(p);
    const snap = JSON.parse(JSON.stringify(g.snapshot())); const q = snap.players[g.localId]; r.saved = JSON.stringify(q.stats.tl);
    // une sauvegarde abîmée : rangs inconnus, trop de points, voie inconnue
    p.stats.tl = { x: 30, c: 'zzz', r: { w_lame: 9, nope: 3 } }; I.talents.sanitize(p); r.bad = JSON.stringify(p.stats.tl);
    p.stats.tl = { x: 30, c: 'war', r: { w_lame: 3 } }; I.talents.sanitize(p); r.over = JSON.stringify(p.stats.tl);
    p.stats.tl = { x: 400, c: 'war', r: { w_lame: 3, r_pied: 2 } }; I.talents.sanitize(p); r.cross = JSON.stringify(p.stats.tl);
    // côté invité : me.tl reçu → info cohérente
    const fake = { stats: { tl: { x: 400, c: 'war', r: { w_lame: 2 } } }, hp: 100 }; I.talents.sanitize(fake); r.guest = I.talents.info(fake);
    return r;
  });
  check('sauvegardé tel quel dans les stats du joueur', S.saved === '{"x":400,"r":{"w_lame":2,"c_vig":1}}', S.saved);
  check('sauvegarde abîmée nettoyée : rangs inconnus, trop de points ; talents de plusieurs constellations gardés', S.bad === '{"x":30,"r":{}}' && S.over === '{"x":30,"r":{}}' && S.cross === '{"x":400,"r":{"w_lame":3,"r_pied":2}}', [S.bad, S.over, S.cross]);
  check('vue invité : niveau et points corrects', S.guest.lv === 6 && S.guest.spent === 2 && S.guest.free === 3, S.guest);

  console.log('Écran et barre d’XP');
  await E(() => { const T = window.T, I = T.I, p = T.g.local; p.stats.tl = { x: 500, c: '', r: {} }; I.talents.sanitize(p); T.g.travelPlayers([p], 'home'); I.Music.combatUntil = 0; T.step(3); }); // (hors du donjon : T ne marche pas en plein combat)
  await page.keyboard.press('KeyT'); await page.waitForTimeout(300);
  const U = await E(() => {
    const I = Iles, r = {}; r.screen = I.Menu.screen;
    r.nodes = document.querySelectorAll('#tl-nodes .tl-n').length; r.dots = document.querySelectorAll('#tl-dots button').length; r.cname = document.getElementById('tl-cname').textContent;
    r.free = document.getElementById('tl-pts').textContent; r.txt = (document.getElementById('txt-xp') || {}).textContent; r.can = document.querySelectorAll('#tl-nodes .tl-n.can').length;
    r.codexTab = !!document.querySelector('#codex-tabs [data-t="tal"]');
    return r;
  });
  check('touche T : écran Talents à part (4 constellations, 6 étoiles, points à dépenser), plus d’onglet dans l’encyclopédie', U.screen === 'talents' && U.dots === 4 && U.nodes === 6 && U.can >= 1 && /point/.test(U.free) && /Niv\./.test(U.txt) && !U.codexTab, U);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
  const U2 = await E(() => ({ cname: document.getElementById('tl-cname').textContent, nodes: document.querySelectorAll('#tl-nodes .tl-n').length, can: document.querySelectorAll('#tl-nodes .tl-n.can').length }));
  check('→ : constellation suivante (Rôdeur), ses étoiles achetables en vert', U2.cname === 'Rôdeur' && U2.nodes === 6 && U2.can >= 1, U2);
  await page.click('#tl-nodes .tl-n[data-id="r_pied"]'); await page.waitForTimeout(200);
  const Ui = await E(() => document.getElementById('tl-info').textContent);
  check('clic sur une étoile : nom, rang et effet affichés', /Pied léger/.test(Ui) && /Rang 0 \/ 3/.test(Ui) && /vitesse/.test(Ui), Ui);
  await page.click('#tl-up'); await page.waitForTimeout(450);
  const U3 = await E(() => ({ rank: Iles.talents.rank(window.T.g.local, 'r_pied'), spd: Iles.artifacts.speedMul(window.T.g.local) }));
  check('« Améliorer » : rang acheté et effet appliqué', U3.rank === 1 && Math.abs(U3.spd - 1.05) < 1e-9, U3);
  await page.click('#tl-nodes .tl-n[data-id="r_ombre"]'); await page.waitForTimeout(150);
  const Ur = await E(() => ({ off: document.getElementById('tl-up').disabled, txt: document.getElementById('tl-info').textContent }));
  check('étoile verrouillée : bouton désactivé et prérequis expliqués', Ur.off && /Demande/.test(Ur.txt), Ur);
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('Entrée sur une étoile verrouillée : rien n’est acheté', (await E(() => Iles.talents.rank(window.T.g.local, 'r_ombre'))) === 0);
  await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, '64-talents.png') });
  await page.keyboard.press('KeyT'); await page.waitForTimeout(200);
  const U4 = await E(() => Iles.Menu.screen); check('T referme l’écran', U4 === 'playing', U4);
  await E(() => { const T = window.T, p = T.g.local; T.ev.length = 0; Iles.talents.give(p, 5000, T.ev); T.step(3); });
  await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, '65-talents-hud.png') });

  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 3));
  console.log('\n' + pass + ' ok, ' + fail + ' échecs');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
