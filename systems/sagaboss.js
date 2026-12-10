/*
 * L'OMBRE (boss final de la nouvelle histoire) : elle garde le Monde de l'ombre (dimension 7201) et tient Gabin. Combat en 3 phases (vie > 66 %, > 33 %, le reste),
 * toujours télégraphié (on peut esquiver au dash). Contrairement au gardien de donjon, elle n'est pas liée à des salles : l'arène est le terrain ouvert.
 *   slam   : onde de choc autour d'elle (phase 3 : nova, trois anneaux de lumière qui s'élargissent)
 *   charge : fonce en ligne droite
 *   volley : spirale de projectiles arc-en-ciel (phase 2+)
 *   summon : piliers de lumière sous les joueurs et autour (télégraphe au sol puis explosion)
 * Elle ne peut pas mourir : à 10 % de vie elle s'immobilise (m.fin = 1) et l'hôte (systems/saga.js) lance la scène de la possession.
 * Même machine d'états que les monstres (chase / wind / act / rec) : réseau et rendu des monstres inchangés ; m.atk dit quelle attaque se prépare.
 */
(function (I) {
  const TS = I.config.TILE, SEED = 7201;
  const WIND = { slam: 0.95, charge: 0.85, volley: 0.7, summon: 0.9 };
  const rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  const hue = function (h) { // teinte 0..360 → 'rgb(r,g,b)' vive
    h = ((h % 360) + 360) % 360 / 60; const x = 1 - Math.abs(h % 2 - 1), c = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h) % 6];
    return 'rgb(' + c.map(function (v) { return Math.round(70 + v * 185); }).join(',') + ')';
  };

  /** Crée l'Ombre sur un terrain libre près de l'arrivée (x, y en pixels). */
  function make(world, x, y) {
    const m = I.mobs.make(world, 90, x, y, { id: 'sagaboss', tier: 2, elite: false, room: 'sg', k: 0 }), hp = 2600;
    Object.assign(m, { boss: true, sagab: 1, hw: 14, hh: 5, hp: hp, mhp: hp, hpp: 100, phase: 1, atk: '', last: '', cd: 2.2, aggro: 99, bd: 32, wait: 0, fin: 0, pil: [], waves: [], spiral: null, novaQ: [], hc: 0 });
    m.name = 'L’Ombre'; m.intro = 7;
    return m;
  }
  const phaseOf = function (m) { const f = m.hp / m.mhp; return f > 0.66 ? 1 : f > 0.33 ? 2 : 3; };
  const hurtAll = function (state, pts, cx, cy, r, dmg, kb, ev) { for (const p of pts) if (Math.hypot(p.x - cx, p.y - 6 - cy) <= r + 5) I.mobs.hurtPlayer(state, p, dmg, cx, cy, kb, 'none', ev); };

  function choose(m, td) {
    const L = [];
    if (td < 80) L.push('slam', 'slam'); else L.push('charge', 'summon');
    L.push('summon');
    if (m.phase >= 2) L.push('volley', 'volley');
    const ok = L.filter(function (a) { return a !== m.last; });
    return (ok.length ? ok : L)[rnd(0, (ok.length ? ok : L).length - 1)];
  }

  /** Effets qui continuent après l'attaque : piliers, spirale, anneaux de la nova. */
  function ongoing(state, world, m, pts, dt, ev) {
    for (let i = m.pil.length - 1; i >= 0; i--) {
      const q = m.pil[i]; q.t -= dt; if (q.t > 0) continue;
      m.pil.splice(i, 1);
      ev.push({ type: 'cfx', k: 'burst', x: q.x, y: q.y - 4, c: q.c, r: 16 }, { type: 'cfx', k: 'ring', x: q.x, y: q.y, r: 24, c: q.c, life: 0.35 });
      hurtAll(state, pts, q.x, q.y, 16, m.bd * 1.5, 150, ev);
    }
    if (m.spiral) {
      const s = m.spiral; s.t -= dt; s.acc += dt;
      while (s.acc >= 0.07 && s.t > 0) {
        s.acc -= 0.07; s.a += 0.34; s.h += 11;
        for (let k = 0; k < 3; k++) { const b = s.a + k * 2.0944; (world.mproj || (world.mproj = [])).push({ x: m.x + Math.cos(b) * 8, y: m.y - 8 + Math.sin(b) * 4, vx: Math.cos(b) * 72, vy: Math.sin(b) * 72, life: 2.6, dmg: m.bd * 0.6, el: 'none', c: hue(s.h + k * 40) }); }
      }
      if (s.t <= 0) m.spiral = null;
    }
    for (let i = m.novaQ.length - 1; i >= 0; i--) { m.novaQ[i] -= dt; if (m.novaQ[i] <= 0) { m.novaQ.splice(i, 1); m.waves.push({ r: 8, c: hue(m.hc += 70), hit: {} }); ev.push({ type: 'shake', a: 3 }); } }
    for (let i = m.waves.length - 1; i >= 0; i--) {
      const w = m.waves[i]; w.r += 92 * dt; w.n = (w.n || 0) + dt;
      if (w.n >= 0.1) { w.n = 0; ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: w.r, c: w.c, life: 0.22 }); }
      for (const p of pts) if (!w.hit[p.id] && Math.abs(Math.hypot(p.x - m.x, p.y - 6 - m.y) - w.r) < 7) { if (I.mobs.hurtPlayer(state, p, m.bd * 1.1, m.x, m.y, 130, 'none', ev)) w.hit[p.id] = 1; }
      if (w.r > 190) m.waves.splice(i, 1);
    }
  }

  /** Un pas d'IA (appelé par mobs.update à la place de stepOne). */
  function step(state, world, m, S, pts, dt, ev) {
    if (m.kx || m.ky) { I.collision.moveEntity(world, m, m.kx * dt * 0.15, m.ky * dt * 0.15); const k = Math.exp(-dt * 6); m.kx *= k; m.ky *= k; if (Math.abs(m.kx) + Math.abs(m.ky) < 5) m.kx = m.ky = 0; }
    m.cd = Math.max(0, m.cd - dt); m.stun = 0; m.aggro = 99;
    if (m.fin) { m.moving = false; return; }
    ongoing(state, world, m, pts, dt, ev);
    if (m.intro > 0) { m.intro -= dt; m.moving = false; return; }
    let tgt = null, td = 1e9; for (const p of pts) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < td) { td = d; tgt = p; } }
    if (!tgt) { m.moving = false; return; }
    if (m.hp <= m.mhp * 0.1 + 1) { // « vaincue » : en vérité elle se retire dans le corps de Gabin (la scène est jouée par l'hôte)
      m.fin = 1; m.st = 'rec'; m.atk = ''; m.pil.length = 0; m.waves.length = 0; m.spiral = null; if (world.mproj) world.mproj.length = 0;
      ev.push({ type: 'bossPhase', x: m.x, y: m.y - 8, phase: 3, c: 'rgb(255,255,255)' }, { type: 'shake', a: 7 }, { type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 120, c: 'rgb(255,255,255)', life: 0.8 });
      return;
    }
    const ang = Math.atan2(tgt.y - m.y, tgt.x - m.x), ux = Math.cos(ang), uy = Math.sin(ang), ph = phaseOf(m), spd = S.speed * 1.2 * (1 + 0.15 * (ph - 1)) * I.powers.speedMul(m);
    if (ph > m.phase) { // changement de phase : cri, onde de lumière, bref répit
      m.phase = ph; m.st = 'rec'; m.t = m.wt = 1.2; m.cd = 0.6; m.atk = '';
      ev.push({ type: 'bossPhase', x: m.x, y: m.y - 8, phase: ph, c: hue(m.hc += 120) }, { type: 'shake', a: 6 }, { type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 80, c: hue(m.hc), life: 0.5 });
      hurtAll(state, pts, m.x, m.y, 42, m.bd * 0.8, 170, ev);
      return;
    }
    m.moving = false;
    const walk = function (vx, vy, s) { const ox = m.x, oy = m.y; I.collision.moveEntity(world, m, vx * s * dt, vy * s * dt); if (!I.WALKABLE[world.tileAt(Math.floor(m.x / TS), Math.floor((m.y - 1) / TS))]) { m.x = ox; m.y = oy; } m.moving = Math.hypot(m.x - ox, m.y - oy) > 0.02; if (Math.abs(vx) > 0.2) m.left = vx < 0; return Math.hypot(m.x - ox, m.y - oy); };
    if (m.st === 'idle' || m.st === 'chase') {
      m.st = 'chase';
      if (m.cd <= 0) { const a = choose(m, td); m.atk = a; m.last = a; m.st = 'wind'; m.t = m.wt = WIND[a] * (1 - 0.1 * (ph - 1)); m.ang = ang; m.hit = false; return; }
      if (td > 36) walk(ux, uy, spd * 0.8); else walk(-uy * 0.8, ux * 0.8, spd * 0.4);
    } else if (m.st === 'wind') {
      m.t -= dt;
      if (m.atk === 'charge' && m.t > 0.25) m.ang = ang;
      if (m.t > 0) return;
      const a = m.atk, c0 = hue(m.hc += 55);
      if (a === 'slam') {
        if (ph >= 3 && Math.random() < 0.6) { m.novaQ.push(0, 0.55, 1.1); ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 30, c: c0, life: 0.4 }); m.st = 'rec'; m.t = m.wt = 1.8; m.cd = 1.2; }
        else {
          const R = 52 + 10 * (ph - 1);
          ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: R, c: c0, life: 0.45 }, { type: 'cfx', k: 'crack', x: m.x, y: m.y, c: c0, life: 0.6 }, { type: 'shake', a: 4 }, { type: 'bossSlam', x: m.x, y: m.y });
          hurtAll(state, pts, m.x, m.y, R, m.bd * 1.7, 220, ev);
          m.st = 'rec'; m.t = m.wt = 1.2 - 0.15 * (ph - 1); m.cd = 1.2 - 0.2 * (ph - 1);
        }
      } else if (a === 'charge') { m.st = 'act'; m.t = 0.65; m.hit = false; }
      else if (a === 'volley') { m.spiral = { t: 2.3, acc: 0, a: Math.random() * 6.28, h: Math.random() * 360 }; ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 26, c: c0, life: 0.3 }); m.st = 'rec'; m.t = m.wt = 2.5; m.cd = 1.0; }
      else if (a === 'summon') {
        const n = 3 + ph * 2, T = pts.map(function (p) { return { x: p.x, y: p.y }; });
        for (let i = 0; i < n; i++) { const b = Math.random() * 6.28, r = 20 + Math.random() * 70, base = T[i % T.length]; T.push({ x: base.x + Math.cos(b) * r, y: base.y + Math.sin(b) * r * 0.7 }); }
        for (const q of T) { const c = hue(m.hc += 47); m.pil.push({ x: q.x, y: q.y, t: 0.95, c: c }); ev.push({ type: 'cfx', k: 'ring', x: q.x, y: q.y, r: 17, c: c, life: 0.95 }); }
        ev.push({ type: 'shake', a: 2 }); m.st = 'rec'; m.t = m.wt = 1.4; m.cd = 1.5;
      }
      if (m.st === 'wind') m.st = 'rec';
    } else if (m.st === 'act') { // charge
      m.t -= dt;
      const ca = Math.cos(m.ang), sa = Math.sin(m.ang), stp = 230 * dt, got = walk(ca, sa, 230);
      if (!m.hit) for (const p of pts) if (Math.hypot(p.x - m.x, p.y - m.y) < 16 + m.hw) { if (I.mobs.hurtPlayer(state, p, m.bd * 1.3, m.x - ca * 4, m.y - sa * 4, 200, 'none', ev)) m.hit = true; }
      if (got < stp * 0.35 || m.t <= 0) { m.st = 'rec'; m.t = m.wt = got < stp * 0.35 ? 1.5 : 1.0; m.cd = 1.0; if (got < stp * 0.35) ev.push({ type: 'cfx', k: 'crack', x: m.x + ca * 10, y: m.y, c: '#c9c9d4', life: 0.5 }, { type: 'shake', a: 4 }); }
    } else if (m.st === 'rec') {
      m.t -= dt; if (m.t <= 0) { m.st = 'chase'; m.atk = ''; }
    }
    if (m.moving) { m.at += dt; m.frame = 1 + (Math.floor(m.at / 0.17) % 2); } else { m.at = 0; m.frame = 0; }
  }

  I.sagaboss = { make: make, step: step, SEED: SEED };
})((window.Iles = window.Iles || {}));
