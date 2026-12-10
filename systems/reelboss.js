/* Le combat contre l'Homme, dans l'arène « realboss » : la même île que le Réel, mais vide et en noir et blanc.
 *
 * Déroulé (tout est calculé par l'hôte ; le client ne fait que dessiner world.rb, world.mobs et les événements) :
 *   wait → intro (dialogue « intro », fin = commande rbStart)
 *   p1  : l'Homme est protégé ; il fait apparaître 3 vagues d'ombres (corps à corps + tireuses) → talk p2
 *   p2  : il est intouchable mais lance des attaques ; il faut aller appuyer (E) sur les 4 pierres, chacune le frappe → talk p3
 *   p3  : duel : il est enfin vulnérable ; élans, chutes, pluies, spirales ; fureur sous 30 %
 *   dying (dernières paroles) → dying2 (mort épique : les couleurs reviennent) → done (butin + portail de sortie)
 * Mourir ici renvoie le joueur sur l'île principale (événement rbDream : « Ce n'était qu'un mauvais rêve… »).
 * Les pauses de dialogue (talk) gèlent le combat jusqu'à la commande rbNext (ou 45 s). */
(function (I) {
  'use strict';
  const TS = I.config.TILE;
  const B = function () { return I.REAL.BOSS; };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const R = Math.random;

  function fresh() { return { st: 'wait', t: 0, wave: 0, cd: 1.5, pressed: 0, fx: [], proj: [], buttons: [], man: null, bwK: 1, exit: null, spin: null, pat: 0, nid: 1, wait: 0, win: 0 }; }

  function players(state) { const a = []; for (const id in state.players) { const p = state.players[id]; if (I.here(state, p) && !p.away && p.hp > 0) a.push(p); } return a; }
  function nearest(list, x, y) { let b = null, bd = 1e9; for (const p of list) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } } return b; }
  function arena(world) { return world.arena || { x: 8 * TS, y: 8 * TS, r: 12 * TS }; }

  function setup(world) {
    const rb = world.rb, A = arena(world);
    world.mobs = world.mobs || []; world.mproj = world.mproj || [];
    const H = B().HP;
    rb.man = { id: 'rbman', mob: 1, rb: 'man', sp: 0, x: A.x, y: A.y - 34, hw: 7, hh: 3, left: false, moving: false, frame: 0, hp: H, mhp: H, hpp: 100, inv: true, stagger: 0, aggro: 9, kx: 0, ky: 0, st: 'idle', t: 0, wt: 0, stun: 0, tier: 0, dash: null, ph: 1 };
    world.mobs.push(rb.man);
  }

  function say(state, key, ev) { for (const p of players(state)) ev.push({ type: 'realTalk', pid: p.id, who: 'man', seq: key }); }
  function toTalk(state, key, ev) {
    const rb = state.world.rb;
    rb.after = rb.st; rb.st = 'talk'; rb.talk = key; rb.t = 0; rb.fx.length = 0; rb.proj.length = 0; rb.spin = null;
    const w = state.world; w.mobs = w.mobs.filter(function (m) { return m.rb === 'man'; });
    say(state, key, ev);
  }

  // ---------- attaques ----------
  function circle(rb, x, y, r, T, dmg) { rb.fx.push({ k: 'circle', x: x, y: y, r: r, t: 0, T: T, dmg: dmg }); }
  function line(rb, x, y, a, len, w, T, dmg, dash) { rb.fx.push({ k: 'line', x: x, y: y, a: a, len: len, w: w, t: 0, T: T, dmg: dmg, dash: !!dash }); }
  function shoot(rb, x, y, a, sp, dmg, life) { rb.proj.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: life || 4, dmg: dmg }); }
  function inArena(world, x, y) { const A = arena(world); return Math.hypot(x - A.x, (y - A.y) * 1.1) < A.r - 10; }

  function rain(state, n, dmg, T) {
    const world = state.world, rb = world.rb, ps = players(state), A = arena(world);
    for (let i = 0; i < n; i++) {
      const p = ps.length ? ps[Math.floor(R() * ps.length)] : null, spread = i === 0 && p ? 0 : 70;
      let x = (p ? p.x : A.x) + (R() - 0.5) * 2 * spread, y = (p ? p.y : A.y) + (R() - 0.5) * 2 * spread * 0.7;
      if (!inArena(world, x, y)) { x = A.x + (R() - 0.5) * 120; y = A.y + (R() - 0.5) * 90; }
      circle(rb, x, y, 26, T, dmg);
    }
  }
  function burst(state, n, rot, dmg) { const m = state.world.rb.man; for (let i = 0; i < n; i++) shoot(state.world.rb, m.x, m.y - 10, rot + i / n * 6.2832, 68, dmg, 4.5); }

  /** Choix d'une attaque en phase 2 (douce : le joueur doit surtout courir jusqu'aux pierres). */
  function pickP2(state, ev) {
    const rb = state.world.rb, m = rb.man; rb.pat = (rb.pat + 1) % 4;
    if (rb.pat === 0) { rain(state, 5, 20, 1.1); rb.cd = 2.6; }
    else if (rb.pat === 1) { burst(state, 14, R() * 6.28, 11); ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 26, c: '#ffffff', life: 0.4 }); rb.cd = 2.4; }
    else if (rb.pat === 2) { rain(state, 7, 20, 0.95); rb.cd = 2.2; }
    else { rb.spin = { t: 2.6, a: R() * 6.28, n: 0 }; rb.cd = 3.4; }
  }
  /** Choix d'une attaque en phase 3 (duel). */
  function pickP3(state, ev) {
    const world = state.world, rb = world.rb, m = rb.man, ps = players(state), tgt = nearest(ps, m.x, m.y), mad = m.hp < m.mhp * 0.3;
    if (!tgt) { rb.cd = 1; return; }
    rb.pat = (rb.pat + 1) % 5; const k = rb.pat, f = mad ? 0.7 : 1;
    if (k === 0 || k === 3) { // élan : trait rouge puis il traverse le joueur
      const a = Math.atan2(tgt.y - 6 - m.y, tgt.x - m.x);
      line(rb, m.x, m.y, a, 230, 15, 0.75 * f, 26, true); m.aim = a; rb.cd = 1.9 * f;
    } else if (k === 1) { // chute : cercle sous le joueur, puis onde de projectiles
      circle(rb, tgt.x, tgt.y, 44, 0.95 * f, 30); rb.fx[rb.fx.length - 1].ring = true; rb.cd = 2.0 * f;
    } else if (k === 2) { rain(state, mad ? 8 : 5, 22, 0.9 * f); rb.cd = 1.8 * f; }
    else { rb.spin = { t: mad ? 3.2 : 2.2, a: R() * 6.28, n: 0 }; rb.cd = 2.8 * f; burst(state, mad ? 12 : 8, R() * 6.28, 11); }
    ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 22, c: '#ffffff', life: 0.3 });
  }

  function hurt(state, p, dmg, x, y, kb, ev) { return I.mobs.hurtPlayer(state, p, dmg, x, y, kb, 'none', ev); }
  function inCapsule(px, py, l, r) {
    const ex = Math.cos(l.a), ey = Math.sin(l.a), dx = px - l.x, dy = py - l.y, u = clamp(dx * ex + dy * ey, 0, l.len);
    return Math.hypot(dx - ex * u, dy - ey * u) <= r;
  }

  function stepFx(state, dt, ev) {
    const world = state.world, rb = world.rb, ps = players(state), m = rb.man;
    for (let i = rb.fx.length - 1; i >= 0; i--) {
      const f = rb.fx[i]; f.t += dt;
      if (f.t < f.T) continue;
      rb.fx.splice(i, 1);
      if (f.k === 'circle') {
        ev.push({ type: 'cfx', k: 'crack', x: f.x, y: f.y, r: f.r, c: '#ffffff', life: 0.45 }); ev.push({ type: 'cfx', k: 'ring', x: f.x, y: f.y, r: f.r, c: '#ffffff', life: 0.35 }); ev.push({ type: 'shake', a: 3 });
        for (const p of ps) if (Math.hypot(p.x - f.x, (p.y - f.y) * 1.2) <= f.r) hurt(state, p, f.dmg, f.x, f.y, 90, ev);
        if (f.ring) for (let k = 0; k < 10; k++) shoot(rb, f.x, f.y, k / 10 * 6.2832, 80, 10, 2.2);
      } else if (f.k === 'line') {
        ev.push({ type: 'cfx', k: 'trail', x: f.x, y: f.y, x2: f.x + Math.cos(f.a) * f.len, y2: f.y + Math.sin(f.a) * f.len, c: '#ffffff', life: 0.3 });
        for (const p of ps) if (inCapsule(p.x, p.y - 6, f, f.w)) hurt(state, p, f.dmg, f.x, f.y, 110, ev);
        if (f.dash && m) { m.dash = { t: 0.22, vx: Math.cos(f.a) * f.len / 0.22, vy: Math.sin(f.a) * f.len / 0.22 }; ev.push({ type: 'shake', a: 2 }); }
      }
    }
    for (let i = rb.proj.length - 1; i >= 0; i--) {
      const q = rb.proj[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      let dead = q.life <= 0;
      if (!dead) for (const p of ps) if (Math.abs(p.x - q.x) < 7 && Math.abs(p.y - 6 - q.y) < 9) { hurt(state, p, q.dmg, q.x - q.vx * 0.05, q.y - q.vy * 0.05, 40, ev); dead = true; break; }
      if (dead) rb.proj.splice(i, 1);
    }
    if (rb.spin) { // spirale : un projectile tous les 0.09 s
      rb.spin.t -= dt; rb.spin.n += dt;
      while (rb.spin.n >= 0.09) { rb.spin.n -= 0.09; rb.spin.a += 0.55; shoot(rb, m.x, m.y - 10, rb.spin.a, 72, 10, 4); shoot(rb, m.x, m.y - 10, rb.spin.a + 3.1416, 72, 10, 4); }
      if (rb.spin.t <= 0) rb.spin = null;
    }
  }

  // ---------- ombres (phase 1) ----------
  const WAVES = [[['clone', 3]], [['clone', 3], ['shade', 2]], [['clone', 4], ['shade', 3]]];
  function spawnWave(state, ev) {
    const world = state.world, rb = world.rb, A = arena(world), m = rb.man, spec = WAVES[rb.wave] || WAVES[2];
    let n = 0, total = 0; spec.forEach(function (s) { total += s[1]; });
    spec.forEach(function (s) {
      for (let i = 0; i < s[1]; i++, n++) {
        const a = n / total * 6.2832 + R() * 0.4, d = 70 + R() * 50, x = A.x + Math.cos(a) * d, y = A.y + Math.sin(a) * d * 0.8, shade = s[0] === 'shade';
        const e = { id: 'rbm' + (rb.nid++), mob: 1, rb: s[0], sp: 0, x: x, y: y, hw: 5, hh: 3, left: x < A.x, moving: false, frame: 0, hp: shade ? 45 : 80, mhp: shade ? 45 : 80, hpp: 100, aggro: 9, kx: 0, ky: 0, st: 'idle', t: 0, wt: 0, stun: 0, tier: 0, spawnT: 0.9 + n * 0.12, cd: 1 + R(), at: 0 };
        world.mobs.push(e);
        ev.push({ type: 'cfx', k: 'ring', x: x, y: y, r: 14, c: '#ffffff', life: 0.5 });
      }
    });
    ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 34, c: '#ffffff', life: 0.5 }); ev.push({ type: 'shake', a: 2.5 });
  }

  function walkOk(world, x, y) { return world.isWalkable(Math.floor(x / TS), Math.floor((y - 1) / TS)); }
  function stepMinion(state, m, dt, ev) {
    const world = state.world, ps = players(state);
    if (m.spawnT > 0) { m.spawnT -= dt; return; }
    // recul des coups
    if (Math.abs(m.kx) + Math.abs(m.ky) > 1) { const nx = m.x + m.kx * dt, ny = m.y + m.ky * dt; if (walkOk(world, nx, ny)) { m.x = nx; m.y = ny; } m.kx *= 0.86; m.ky *= 0.86; }
    const tgt = nearest(ps, m.x, m.y); if (!tgt) { m.moving = false; return; }
    const dx = tgt.x - m.x, dy = tgt.y - m.y, d = Math.hypot(dx, dy) || 1; m.left = dx < 0; m.cd -= dt;
    const move = function (vx, vy) { const nx = m.x + vx * dt, ny = m.y + vy * dt; if (walkOk(world, nx, m.y)) m.x = nx; if (walkOk(world, m.x, ny)) m.y = ny; m.moving = true; m.at += dt; m.frame = 1 + (Math.floor(m.at / 0.2) % 2); };
    if (m.rb === 'clone') {
      if (m.st === 'wind') { m.moving = false; m.t -= dt; if (m.t <= 0) { m.st = 'idle'; m.cd = 1.1; ev.push({ type: 'cfx', k: 'burst', x: m.x + Math.sign(dx) * 8, y: m.y - 8, c: '#ffffff', life: 0.25 }); if (d < 26) hurt(state, tgt, 10, m.x, m.y, 70, ev); } return; }
      if (d > 14) move(dx / d * 46, dy / d * 46); else { m.moving = false; m.frame = 0; }
      if (d < 20 && m.cd <= 0) { m.st = 'wind'; m.t = 0.55; }
    } else { // tireuse : garde ses distances
      if (m.st === 'wind') { m.moving = false; m.t -= dt; if (m.t <= 0) { m.st = 'idle'; m.cd = 2.3; shoot(world.rb, m.x, m.y - 6, Math.atan2(tgt.y - 6 - m.y, tgt.x - m.x), 95, 9, 3); } return; }
      if (d < 70) move(-dx / d * 40, -dy / d * 40); else if (d > 120) move(dx / d * 36, dy / d * 36); else { move(-dy / d * 24, dx / d * 24); }
      if (m.cd <= 0 && d < 190) { m.st = 'wind'; m.t = 0.6; }
    }
  }

  // ---------- étape principale ----------
  function step(state, dt, ev) {
    const world = state.world, rb = world.rb; if (!rb) return;
    if (!rb.made) { rb.made = true; setup(world); }
    rb.t += dt;
    if (rb.st === 'done') return; // l'Homme n'est plus : il ne reste que le butin et la sortie
    const m = rb.man, A = arena(world), ps = players(state);
    if (m.stagger > 0) m.stagger -= dt;
    m.left = ps.length ? nearest(ps, m.x, m.y).x < m.x : m.left;

    if (rb.st === 'wait') { m.inv = true; if (ps.length && rb.t > 1.8) { rb.st = 'intro'; rb.t = 0; say(state, 'intro', ev); } return; }
    if (rb.st === 'intro') { if (rb.t > 90) start(state, ev); return; }
    if (rb.st === 'talk') { if (rb.t > 45) resume(state, ev); return; }
    if (!ps.length && rb.st !== 'dying2') return;

    if (rb.st === 'dying') { if (!rb.said) { rb.said = true; say(state, 'dying', ev); } if (rb.t > 120) resume(state, ev); return; }
    if (rb.st === 'dying2') { dying(state, dt, ev); return; }

    stepFx(state, dt, ev);
    for (const e of world.mobs) if (e.rb === 'clone' || e.rb === 'shade') stepMinion(state, e, dt, ev);
    // la position de l'Homme
    const hover = function (tx, ty, sp) { const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy); if (d > 1) { const s = Math.min(d, sp * dt); m.x += dx / d * s; m.y += dy / d * s; } };

    if (rb.st === 'p1') {
      m.inv = true; hover(A.x, A.y - 34, 40);
      const left = world.mobs.filter(function (e) { return e.rb === 'clone' || e.rb === 'shade'; }).length;
      if (rb.wave === 0 && rb.t < 1.2) return;
      if (left === 0 && !rb.wait) { // vague vaincue
        if (rb.wave >= 3) { m.hp = Math.round(B().HP * 0.9); m.hpp = 90; ev.push({ type: 'bossPhase', x: m.x, y: m.y - 10, c: '#ffffff', phase: 2 }); toTalk(state, 'p2', ev); return; }
        rb.wait = 1.8;
      }
      if (rb.wait) { rb.wait -= dt; if (rb.wait <= 0) { rb.wait = 0; spawnWave(state, ev); rb.wave++; } }
    } else if (rb.st === 'p2') {
      m.inv = true;
      if (m.stagger > 0) { hover(A.x, A.y - 20, 60); } else { hover(A.x, A.y - 34, 40); rb.cd -= dt; if (rb.cd <= 0) pickP2(state, ev); }
      if (rb.pressed >= 4) { rb.win += dt; if (rb.win > 2) { rb.win = 0; m.hp = Math.round(B().HP * 0.6); m.hpp = 60; ev.push({ type: 'bossPhase', x: m.x, y: m.y - 10, c: '#ffffff', phase: 3 }); toTalk(state, 'p3', ev); } }
    } else if (rb.st === 'p3') {
      m.inv = false;
      if (m.dash) { m.dash.t -= dt; m.x += m.dash.vx * dt; m.y += m.dash.vy * dt; if (m.dash.t <= 0) m.dash = null; if (!inArena(world, m.x, m.y)) { m.x = clamp(m.x, A.x - A.r, A.x + A.r); m.y = clamp(m.y, A.y - A.r * 0.8, A.y + A.r * 0.8); } }
      else if (m.stagger <= 0) { const t = nearest(ps, m.x, m.y); if (t) { const dx = t.x - m.x, dy = t.y - m.y, d = Math.hypot(dx, dy); if (d > 60) hover(t.x - dx / d * 40, t.y - dy / d * 40, m.hp < m.mhp * 0.3 ? 46 : 34); } }
      if (!m.dash && m.stagger <= 0) { rb.cd -= dt; if (rb.cd <= 0) pickP3(state, ev); }
      m.ph = m.hp < m.mhp * 0.3 ? 3 : 2;
    }
  }

  // ---------- transitions déclenchées par les commandes ----------
  function start(state, ev) {
    const rb = state.world.rb; if (!rb || rb.st !== 'intro') return false;
    rb.st = 'p1'; rb.t = 0; rb.wave = 0; rb.wait = 0.01; ev.push({ type: 'shake', a: 3 }); return true;
  }
  function resume(state, ev) {
    const rb = state.world.rb, m = rb.man; if (!rb) return false;
    if (rb.st === 'talk') {
      const key = rb.talk; rb.talk = null; rb.t = 0;
      if (key === 'p2') { rb.st = 'p2'; rb.cd = 1.5; rb.pat = 0; rb.pressed = 0; rb.win = 0; spawnButtons(state, ev); }
      else if (key === 'p3') { rb.st = 'p3'; rb.cd = 1.4; rb.pat = 0; rb.buttons.length = 0; m.inv = false; }
      else rb.st = rb.after || 'p1';
      return true;
    }
    if (rb.st === 'dying') { rb.st = 'dying2'; rb.t = 0; rb.cd = 0; return true; }
    return false;
  }
  function spawnButtons(state, ev) {
    const world = state.world, rb = world.rb, A = arena(world), R2 = 112;
    rb.buttons = [[0, -0.8], [1, 0], [0, 0.8], [-1, 0]].map(function (d, i) { return { id: i, x: A.x + d[0] * R2, y: A.y + d[1] * R2, used: false }; });
    for (const b of rb.buttons) ev.push({ type: 'cfx', k: 'ring', x: b.x, y: b.y, r: 18, c: '#ffffff', life: 0.6 });
  }

  /** Touche E : une pierre allumée, ou la sortie une fois le combat gagné. Renvoie true si c'est utilisé. */
  function press(state, p, ev) {
    const world = state.world, rb = world.rb; if (!rb) return false;
    if (rb.st === 'p2') {
      const b = nearestButton(rb, p); if (!b) return false;
      b.used = true; rb.pressed++; const m = rb.man;
      m.hp = Math.max(1, m.hp - B().HP * 0.075); m.hpp = Math.round(100 * m.hp / m.mhp); m.stagger = 1.8; m.rb2 = 1;
      ev.push({ type: 'cfx', k: 'trail', x: b.x, y: b.y - 6, x2: m.x, y2: m.y - 14, c: '#ffffff', life: 0.5 });
      ev.push({ type: 'cfx', k: 'ring', x: b.x, y: b.y, r: 22, c: '#ffffff', life: 0.5 });
      ev.push({ type: 'cfx', k: 'eboom', x: m.x, y: m.y - 14, c: '#ffffff', c2: '#bfe6ff', life: 0.7 });
      ev.push({ type: 'cHit', id: m.id, x: m.x, y: m.y - 24, dmg: Math.round(B().HP * 0.075), crit: true, pid: p.id, c: '#ffffff' });
      ev.push({ type: 'shake', a: 5 }); ev.push({ type: 'msg', pid: p.id, text: rb.pressed < 4 ? 'La pierre s’embrase : l’Homme vacille (' + rb.pressed + '/4).' : 'Les quatre pierres sont allumées !' });
      return true;
    }
    if (rb.st === 'done' && rb.exit && Math.hypot(p.x - rb.exit.x, p.y - rb.exit.y) < 26) { I.dimension.go(state, p, 'home', ev); return true; }
    return false;
  }
  function nearestButton(rb, p) { let b = null, bd = 26; for (const q of rb.buttons) if (!q.used) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; b = q; } } return b; }
  /** Texte de l'invite (interface) quand le joueur est près d'une pierre ou de la sortie. */
  function prompt(state, p) {
    const rb = state.world.rb; if (!rb) return null;
    if (rb.st === 'p2' && nearestButton(rb, p)) return 'Allumer la pierre';
    if (rb.st === 'done' && rb.exit && Math.hypot(p.x - rb.exit.x, p.y - rb.exit.y) < 26) return 'Quitter le Réel';
    return null;
  }

  // ---------- dégâts reçus par l'Homme et ses ombres (appelé depuis mobs.damage) ----------
  function hit(world, m, amount, crit, from, kb, stun, ev, pid) {
    const rb = world.rb; if (!rb) return false;
    if (m.rb === 'man') {
      if (m.inv || rb.st !== 'p3') { ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y - 14, r: 12, c: '#ffffff', life: 0.2 }); return false; } // protégé : le coup est dévié
      amount = clamp(Math.round(amount), 8, 140);
      m.hp -= amount; m.hpp = Math.max(0, Math.round(100 * m.hp / m.mhp));
      ev.push({ type: 'cHit', id: m.id, x: m.x, y: m.y - 22, dmg: amount, crit: !!crit, pid: pid, c: '#ffffff' });
      if (m.hp <= 0) { // dernier coup : il parle, puis meurt en beauté
        m.hp = 1; m.hpp = 0; m.inv = true; m.dash = null; rb.fx.length = 0; rb.proj.length = 0; rb.spin = null;
        ev.push({ type: 'bossPhase', x: m.x, y: m.y - 10, c: '#ffffff', phase: 4 });
        rb.st = 'dying'; rb.t = 0; world.mobs = world.mobs.filter(function (e) { return e.rb === 'man'; });
        rb.said = false; // la réplique est envoyée au prochain pas (hit n'a pas accès à l'état)
      }
      return false;
    }
    amount = clamp(Math.round(amount), 1, 400);
    m.hp -= amount; m.hpp = Math.max(0, Math.round(100 * m.hp / m.mhp));
    const a = Math.atan2(m.y - from.y, m.x - from.x); m.kx = Math.cos(a) * (kb || 0) * 0.9; m.ky = Math.sin(a) * (kb || 0) * 0.7;
    ev.push({ type: 'cHit', id: m.id, x: m.x, y: m.y - 8, dmg: amount, crit: !!crit, pid: pid, c: '#ffffff' });
    if (m.hp <= 0) {
      const i = world.mobs.indexOf(m); if (i >= 0) world.mobs.splice(i, 1);
      ev.push({ type: 'cDie', id: m.id, x: m.x, y: m.y - 4, size: 1, c: '#ffffff', pid: pid });
      return true;
    }
    return false;
  }

  // ---------- mort épique ----------
  function dying(state, dt, ev) {
    const world = state.world, rb = world.rb, m = rb.man, T = 4.6;
    rb.bwK = clamp(1 - rb.t / (T - 0.6), 0, 1); // les couleurs reviennent
    rb.cd -= dt;
    if (rb.t < T && rb.cd <= 0) {
      rb.cd = 0.22 - rb.t * 0.03;
      const ox = (R() - 0.5) * 40, oy = (R() - 0.5) * 50 - 14;
      ev.push({ type: 'cfx', k: 'ring', x: m.x + ox, y: m.y + oy, r: 16 + R() * 20, c: R() < 0.5 ? '#ffffff' : '#ffd04a', life: 0.45 });
      ev.push({ type: 'cfx', k: 'eboom', x: m.x + ox, y: m.y + oy, c: '#ffffff', c2: '#ffd04a', life: 0.6 });
      ev.push({ type: 'shake', a: 2 + rb.t * 1.5 });
    }
    if (rb.t >= T) { // explosion finale, butin
      const x = m.x, y = m.y;
      ev.push({ type: 'bossDie', x: x, y: y - 10, c: '#ffffff' }); ev.push({ type: 'rbBoom' }); ev.push({ type: 'shake', a: 10 });
      for (let k = 0; k < 4; k++) ev.push({ type: 'cfx', k: 'ring', x: x, y: y, r: 40 + k * 28, c: k % 2 ? '#ffd04a' : '#ffffff', life: 0.6 + k * 0.15 });
      world.mobs = world.mobs.filter(function (e) { return e.rb !== 'man'; }); rb.man = null; rb.bwK = 0;
      const drop = function (id, n) { for (let i = 0; i < n; i++) { const d = world.spawnDrop(id, 1, x + (R() - 0.5) * 30, y + (R() - 0.5) * 12 - 4, true); d.z = 8 + R() * 8; } };
      world.spawnDrop(B().BLADE, 1, x, y - 4, true).z = 14;
      drop(B().MASK, 1); drop('real_shard', 2); drop('obscurium_bar', 4); drop('titane_bar', 4); drop('gold_bar', 6);
      for (const p of players(state)) { p.stats.rbWon = (p.stats.rbWon || 0) + 1; ev.push({ type: 'msg', pid: p.id, text: 'L’Homme s’efface. Quelque chose tombe sur l’herbe…' }); }
      const A = arena(world); rb.exit = { x: A.x, y: A.y + 54 };
      rb.st = 'done'; rb.t = 0; ev.push({ type: 'rbDone', x: rb.exit.x, y: rb.exit.y });
    }
  }

  // ---------- le joueur tombe ----------
  function onFaint(state, p, ev) {
    const w = state.world; if (!w.rb) return false;
    p.hp = I.vitals.maxOf(p); p.invul = 6; p.hun = Math.max(15, p.hun - 10); p.st = { poison: 0, burn: 0, slow: 0, stun: 0 };
    p.swing = null; p.dashT = 0; p.lunge = null; p.target = null; p.stats.rbDied = (p.stats.rbDied || 0) + 1;
    ev.push({ type: 'faint', pid: p.id, x: p.x, y: p.y }); ev.push({ type: 'rbDream', pid: p.id });
    p.travelTo = 'home'; p.travelT = 2.4; p.travelAt = null; // le rideau noir est tombé : retour sur l'île principale
    return true;
  }

  /** Commande rbGo : le piège se referme, tout le monde (de la même salle) est emmené dans l'arène. */
  function enter(state, p, ev) {
    if (!state.world.real || state.world.rb || p.travelTo) return false;
    const inBoss = Object.keys(state.players).some(function (id) { return state.players[id].dim === 'realboss' && !state.players[id].away; });
    if (!inBoss) delete state.worlds.realboss; // nouvelle arène, nouveau combat
    ev.push({ type: 'rbVanish', pid: p.id });
    p.travelTo = 'realboss'; p.travelT = 3.2; p.travelAt = null; p.invul = 6;
    return true;
  }

  I.reelboss = { fresh: fresh, step: step, hit: hit, press: press, prompt: prompt, onFaint: onFaint, enter: enter, start: start, resume: resume };
})((window.Iles = window.Iles || {}));
