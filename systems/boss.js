/*
 * Gardien de donjon (boss). Un monstre géant (sprite d'une espèce de la dimension, ×2) qui garde la salle du bout du donjon.
 * Trois phases selon sa vie (> 66 %, > 33 %, le reste) ; chaque attaque se PRÉPARE (état « wind », télégraphe au sol : on peut esquiver au dash) :
 *   slam   : frappe le sol, onde de choc autour de lui          charge : fonce en ligne droite (s'assomme contre un mur)
 *   volley : salve de projectiles en couronne (phase 2+)         summon : appelle des sbires de la dimension (phase 3)
 * Il ne peut pas être étourdi, mais souffle (vulnérable) après chaque attaque. Même machine d'états que les monstres (chase / wind / act / rec),
 * donc le réseau et le rendu des monstres le gèrent sans changement ; `m.atk` dit quelle attaque se prépare.
 */
(function (I) {
  const TS = I.config.TILE;
  const ATK = ['', 'slam', 'charge', 'volley', 'summon'];
  const WIND = { slam: 0.95, charge: 0.85, volley: 0.8, summon: 1.1 };
  const rgbCss = function (c) { return 'rgb(' + c.map(Math.round).join(',') + ')'; };
  const rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };

  /** Espèce du gardien : la plus costaude de la dimension (pas de nuée ni de kamikaze). */
  function pickSpecies(D) {
    if (D.story && I.STORY.GUARD_BY_SEED[D.seed]) return 90; // gardien de l'histoire (voir mob-gen)
    let best = 0, bs = -1;
    for (let i = 0; i < I.mobGen.count(D); i++) { const S = I.mobGen.species(D, i); if (S.arch === 'swarmer' || S.arch === 'bomber') continue; const sc = S.size * 10 + S.hp * 0.05 + (S.arch === 'brute' ? 5 : 0); if (sc > bs) { bs = sc; best = i; } }
    return best;
  }

  function make(world, room, tier) {
    const si = pickSpecies(world.D), S = I.mobGen.species(world.D, si), x = (room.x + room.w / 2) * TS, y = (room.y + room.h / 2) * TS;
    const m = I.mobs.make(world, si, x, y, { id: 'boss' + room.id, tier: tier, elite: false, room: room.id, k: 0 });
    const hp = Math.round(780 + 130 * room.dist * (0.8 + Math.random() * 0.4));
    Object.assign(m, { boss: true, hw: 14, hh: 5, hp: hp, mhp: hp, phase: 1, atk: '', last: '', cd: 2.2, aggro: 99, bd: 15 * I.mobGen.mult(tier), minions: 0, wait: 0 });
    m.name = S.name;
    return m;
  }

  const phaseOf = function (m) { const f = m.hp / m.mhp; return f > 0.66 ? 1 : f > 0.33 ? 2 : 3; };

  function hurtAll(state, pts, cx, cy, r, dmg, kb, elem, ev) {
    for (const p of pts) if (Math.hypot(p.x - cx, p.y - 6 - cy) <= r + 5) I.mobs.hurtPlayer(state, p, dmg, cx, cy, kb, elem, ev);
  }

  function choose(m, td) {
    const L = [];
    if (td < 80) L.push('slam', 'slam'); else L.push('charge', 'slam');
    if (m.phase >= 2) L.push('volley');
    if (m.phase >= 3 && m.minions < 2) L.push('summon', 'summon');
    const ok = L.filter(function (a) { return a !== m.last; });
    return (ok.length ? ok : L)[rnd(0, (ok.length ? ok : L).length - 1)];
  }

  function summon(state, world, m, S, ev) {
    const room = world.dg.rooms[m.room], n = m.phase >= 3 ? 3 : 2;
    let made = 0;
    for (let k = 0; k < n; k++) for (let tr = 0; tr < 20; tr++) {
      const a = Math.random() * 6.2832, r = 36 + Math.random() * 30, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r * 0.7;
      const e = { x: x, y: y, hw: 5, hh: 2 };
      if (!world.roomAt(x, y, 20) || I.collision.isBlocked(world, e) || !world.isWalkable(Math.floor(x / TS), Math.floor((y - 1) / TS))) continue;
      let si = 0; const nSp = I.mobGen.count(world.D); for (let t = 0; t < 8; t++) { const c = rnd(0, nSp - 1), A = I.mobGen.species(world.D, c).arch; if (A === 'stalker' || A === 'charger') { si = c; break; } }
      world.mobs.push(I.mobs.make(world, si, x, y, { id: 'bm' + room.id + '_' + (world.dg.rt.n = (world.dg.rt.n | 0) + 1), tier: Math.max(0, m.tier - 1), elite: false, room: m.room, k: k }));
      ev.push({ type: 'cfx', k: 'burst', x: x, y: y - 4, c: rgbCss(S.col.glow), r: 10 });
      made++; break;
    }
    return made;
  }

  /** Un pas d'IA du gardien (appelé par mobs.update à la place de stepOne). */
  function step(state, world, m, S, pts, dt, ev) {
    if (m.kx || m.ky) { const ox = m.x, oy = m.y; I.collision.moveEntity(world, m, m.kx * dt * 0.15, m.ky * dt * 0.15); const k = Math.exp(-dt * 6); m.kx *= k; m.ky *= k; if (Math.abs(m.kx) + Math.abs(m.ky) < 5) m.kx = m.ky = 0; if (!world.roomAt(m.x, m.y, 8)) { m.x = ox; m.y = oy; } }
    m.cd = Math.max(0, m.cd - dt); m.stun = 0; m.aggro = 99;
    if (m.intro > 0) { m.intro -= dt; m.moving = false; return; } // sa tirade d'entrée
    if (m.sparing > 0) { m.sparing -= dt; m.moving = false; if (m.sparing <= 0) { m.st = 'chase'; m.t = 0; } return; } // il vacille : offrande ou coup de grâce
    let tgt = null, td = 1e9; for (const p of pts) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < td) { td = d; tgt = p; } }
    if (!tgt) { m.moving = false; return; }
    const ang = Math.atan2(tgt.y - m.y, tgt.x - m.x), ux = Math.cos(ang), uy = Math.sin(ang), ph = phaseOf(m), spd = S.speed * 1.25 * (1 + 0.15 * (ph - 1)) * I.powers.speedMul(m);
    if (m.gid && !m.spareDone && ph >= 3 && m.hp / m.mhp < 0.15) { m.spareDone = true; I.story.sparePrompt(state, world, m, ev); return; }
    if (ph > m.phase) { // changement de phase : cri, onde de choc, bref répit
      m.phase = ph; m.st = 'rec'; m.t = m.wt = 1.1; m.cd = 0.6; m.atk = '';
      ev.push({ type: 'bossPhase', x: m.x, y: m.y - 8, phase: ph, c: rgbCss(S.col.glow) }, { type: 'shake', a: 5 }, { type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 70, c: rgbCss(S.col.glow), life: 0.5 });
      hurtAll(state, pts, m.x, m.y, 40, m.bd * 0.8, 160, S.elem, ev);
      return;
    }
    m.moving = false;
    const walk = function (vx, vy, s) {
      const ox = m.x, oy = m.y; I.collision.moveEntity(world, m, vx * s * dt, vy * s * dt);
      if (!world.roomAt(m.x, m.y, 10)) { m.x = ox; m.y = oy; }
      m.moving = Math.hypot(m.x - ox, m.y - oy) > 0.02; if (Math.abs(vx) > 0.2) m.left = vx < 0; return Math.hypot(m.x - ox, m.y - oy);
    };
    if (m.st === 'idle' || m.st === 'chase') {
      m.st = 'chase';
      if (m.cd <= 0) { const a = choose(m, td); m.atk = a; m.last = a; m.st = 'wind'; m.t = m.wt = WIND[a] * (1 - 0.1 * (ph - 1)); m.ang = ang; m.hit = false; m.moving = false; return; }
      if (td > 34) walk(ux, uy, spd * 0.8); else walk(-uy * 0.8, ux * 0.8, spd * 0.4);
    } else if (m.st === 'wind') {
      m.t -= dt;
      if (m.atk === 'charge' && m.t > 0.25) m.ang = ang;
      if (m.t > 0) return;
      const a = m.atk, glow = rgbCss(S.col.glow), ca = Math.cos(m.ang), sa = Math.sin(m.ang);
      if (a === 'slam') {
        const R = 52 + 10 * (ph - 1);
        ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: R, c: glow, life: 0.45 }, { type: 'cfx', k: 'crack', x: m.x, y: m.y, c: glow, life: 0.6 }, { type: 'shake', a: 4 }, { type: 'bossSlam', x: m.x, y: m.y });
        hurtAll(state, pts, m.x, m.y, R, m.bd * 1.7, 220, S.elem, ev);
        m.st = 'rec'; m.t = m.wt = 1.2 - 0.15 * (ph - 1); m.cd = 1.3 - 0.25 * (ph - 1);
      } else if (a === 'charge') { m.st = 'act'; m.t = 0.65; m.hit = false; }
      else if (a === 'volley') {
        const n = 8 + 4 * (ph - 2), off = Math.random() * 6.2832;
        for (let i = 0; i < n; i++) { const b = off + i * 6.2832 / n; (world.mproj || (world.mproj = [])).push({ x: m.x + Math.cos(b) * 8, y: m.y - 8 + Math.sin(b) * 4, vx: Math.cos(b) * 92, vy: Math.sin(b) * 92, life: 2.4, dmg: m.bd * 0.75, el: S.elem, c: glow }); }
        ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 24, c: glow, life: 0.3 }, { type: 'shake', a: 2 });
        m.st = 'rec'; m.t = m.wt = 1.0; m.cd = 1.1 - 0.2 * (ph - 2);
      } else if (a === 'summon') {
        summon(state, world, m, S, ev);
        ev.push({ type: 'shake', a: 2 });
        m.st = 'rec'; m.t = m.wt = 1.1; m.cd = 1.6;
      }
      m.minions = 0; for (const o of world.mobs) if (o.room === m.room && !o.boss) m.minions++;
      if (m.st === 'wind') m.st = 'rec';
    } else if (m.st === 'act') { // charge
      m.t -= dt;
      const ca = Math.cos(m.ang), sa = Math.sin(m.ang), step = 230 * dt, got = walk(ca, sa, 230);
      if (!m.hit) for (const p of pts) if (Math.hypot(p.x - m.x, p.y - m.y) < 16 + m.hw) { if (I.mobs.hurtPlayer(state, p, m.bd * 1.3, m.x - ca * 4, m.y - sa * 4, 200, S.elem, ev)) m.hit = true; }
      if (got < step * 0.35) { m.st = 'rec'; m.t = m.wt = 1.5; m.cd = 1.0; ev.push({ type: 'cfx', k: 'crack', x: m.x + ca * 10, y: m.y, c: '#c9c9d4', life: 0.5 }, { type: 'shake', a: 4 }); } // s'assomme contre le mur : vulnérable
      else if (m.t <= 0) { m.st = 'rec'; m.t = m.wt = 1.0; m.cd = 1.1; }
    } else if (m.st === 'rec') {
      m.t -= dt; if (m.t <= 0) { m.st = 'chase'; m.atk = ''; }
    }
    if (m.moving) { m.at += dt; m.frame = 1 + (Math.floor(m.at / 0.17) % 2); } else { m.at = 0; m.frame = 0; }
  }

  I.boss = { make: make, step: step, ATK: ATK, pickSpecies: pickSpecies, phaseOf: phaseOf };
})((window.Iles = window.Iles || {}));
