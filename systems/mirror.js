/*
 * « Ton reflet » : le gardien du donjon du Multivers. C'est TOI, en plus fort : il porte ton apparence, ton armure et ton arme (celle de la main,
 * sinon la meilleure du sac). Sa force se calcule d'après ce que tu portes (voir make) — mais il reste battable : chaque attaque se prépare
 * (télégraphe au sol, on peut esquiver au dash) et il souffle après chacune.
 *   slash  : ton combo d'épée (1 coup, puis 2 en phase 2, 3 en phase 3 dont le dernier est plus large)
 *   dash   : une fente en ligne droite (on voit la ligne)       echo   : éventail de lames d'énergie (phase 2+)
 *   clones : appelle deux « reflets » (copies faibles, tombent en quelques coups) (phase 3)
 * Même machine d'états que les autres gardiens (chase / wind / act / rec) : le réseau et le rendu des monstres la gèrent ; `m.atk` dit quelle attaque.
 * Le dessin est dans rendering/mirror-art.js (il réutilise le rendu des joueurs).
 */
(function (I) {
  const TS = I.config.TILE, C = I.COMBAT;
  I.boss.ATK.push('slash', 'dash', 'echo', 'clones'); // indices ajoutés à la suite (le réseau envoie l'indice)
  const WIND = { slash: 0.55, dash: 0.5, echo: 0.7, clones: 1.0 };
  const rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /** L'arme que le reflet copie : celle de la main, sinon la plus forte du sac. */
  function pickWeapon(p) {
    let best = null, bd = -1;
    const slots = p.inv.slots, cand = [slots[p.sel]].concat(slots);
    for (let i = 0; i < cand.length; i++) {
      const s = cand[i]; if (!s || typeof s.id !== 'string' || s.id.indexOf('wp:') !== 0) continue;
      const a = I.forge.weapon(s.id); if (!a) continue;
      if (i === 0) return { id: s.id, a: a }; // celle de la main
      if (a.stats.dmg > bd) { bd = a.stats.dmg; best = { id: s.id, a: a }; }
    }
    return best;
  }
  /** Couleur des lames d'énergie : celle de la pièce principale de l'arme. */
  function colorOf(a) {
    try {
      const pc = a.pieces[2];
      const rgb = pc.c ? I.COLORS[pc.c - 1].rgb : [parseInt(pc.m.hex.slice(1, 3), 16), parseInt(pc.m.hex.slice(3, 5), 16), parseInt(pc.m.hex.slice(5, 7), 16)];
      return 'rgb(' + rgb.map(function (v) { return Math.round(v + (255 - v) * 0.25); }).join(',') + ')';
    } catch (e) { return 'rgb(190,150,255)'; }
  }

  /** Crée le reflet au centre de la salle, d'après le joueur le plus proche du centre. */
  function make(world, room, pts) {
    const x = (room.x + room.w / 2) * TS, y = (room.y + room.h / 2) * TS;
    let tg = pts[0], bd = 1e9; for (const p of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; tg = p; } }
    const wp = tg ? pickWeapon(tg) : null;
    const hit = C.HIT_BASE + (wp ? wp.a.stats.dmg : 6) * C.HIT_SCALE;           // un coup de base de ton arme
    const red = clamp((tg ? I.armor.reduction(tg) : 0) * 1.15 + 0.08, 0.08, 0.6); // son armure : un peu meilleure que la tienne
    const hp = clamp(Math.round(hit * (1 - red) * 46), 480, 2600);               // ≈ 46 coups pour le vaincre
    const m = I.mobs.make(world, 0, x, y, { id: 'boss' + room.id, tier: 2, elite: false, room: room.id, k: 0 });
    Object.assign(m, { boss: true, mirror: true, hw: 6, hh: 3, hp: hp, mhp: hp, phase: 1, atk: '', last: '', cd: 1.6, aggro: 99, minions: 0, wait: 0, red: red,
      bd: clamp(hit * 1.3, 11, 34), pid: tg ? tg.id : '', wid: wp ? wp.id : '', wcol: wp ? colorOf(wp.a) : 'rgb(190,150,255)', intro: 2.6, said: false, chain: 0, name: 'Ton reflet' });
    return m;
  }

  const hurtCone = function (state, pts, m, ang, r, arc, dmg, kb, ev) {
    for (const p of pts) {
      const dx = p.x - m.x, dy = (p.y - 6) - (m.y - 4), d = Math.hypot(dx, dy); if (d > r + 5) continue;
      let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d < 9 || Math.abs(da) <= arc / 2) I.mobs.hurtPlayer(state, p, dmg, m.x, m.y, kb, 'none', ev);
    }
  };
  const slashFx = function (ev, m, ang, r, arc, life) { ev.push({ type: 'cfx', k: 'slash', x: m.x, y: m.y - 6, a: ang, r: r, arc: arc, c: m.wcol || 'rgb(190,150,255)', life: life || 0.2 }); };

  function choose(m, td) {
    if (m.opener) { const a = m.opener; m.opener = ''; return a; } // l'entrée en phase 3 appelle toujours les reflets
    const L = [];
    if (td < 46) L.push('slash', 'slash', 'dash'); else L.push('dash', 'slash');
    if (m.phase >= 2) L.push('echo');
    if (m.phase >= 3 && m.minions < 2) L.push('clones', 'clones');
    const ok = L.filter(function (a) { return a !== m.last; });
    const pool = ok.length ? ok : L; return pool[rnd(0, pool.length - 1)];
  }

  function spawnClones(state, world, m, ev) {
    let made = 0;
    for (let k = 0; k < 2; k++) for (let tr = 0; tr < 20; tr++) {
      const a = Math.random() * 6.2832, r = 34 + Math.random() * 28, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r * 0.7, e = { x: x, y: y, hw: 5, hh: 2 };
      if (!world.roomAt(x, y, 20) || I.collision.isBlocked(world, e) || !world.isWalkable(Math.floor(x / TS), Math.floor((y - 1) / TS))) continue;
      const c = I.mobs.make(world, 0, x, y, { id: 'rf' + m.room + '_' + (world.dg.rt.n = (world.dg.rt.n | 0) + 1), tier: 1, elite: false, room: m.room, k: 0 }), hp = Math.max(36, Math.round(m.mhp * 0.045));
      Object.assign(c, { mirror: true, mini: true, hw: 5, hh: 2, hp: hp, mhp: hp, red: 0, bd: m.bd * 0.45, pid: m.pid, wid: m.wid, wcol: m.wcol, aggro: 99, cd: 0.8 + k * 0.5, st: 'chase' });
      world.mobs.push(c); ev.push({ type: 'cfx', k: 'burst', x: x, y: y - 6, c: '#c9a4ff', r: 10 }); made++; break;
    }
    return made;
  }

  /** Un pas d'IA (appelé par mobs.update à la place de stepOne / boss.step). */
  function step(state, world, m, S, pts, dt, ev) {
    if (m.kx || m.ky) { const ox = m.x, oy = m.y; I.collision.moveEntity(world, m, m.kx * dt * (m.mini ? 0.5 : 0.15), m.ky * dt * (m.mini ? 0.5 : 0.15)); const k = Math.exp(-dt * 6); m.kx *= k; m.ky *= k; if (Math.abs(m.kx) + Math.abs(m.ky) < 5) m.kx = m.ky = 0; if (!world.roomAt(m.x, m.y, 8)) { m.x = ox; m.y = oy; } }
    m.cd = Math.max(0, m.cd - dt); m.stun = 0; m.aggro = 99;
    if (!m.mini && m.intro > 0) {
      if (!m.said) { m.said = true; for (const p of pts) ev.push({ type: 'msg', pid: p.id, text: 'Ton reflet se détache du miroir : « Je suis toi, en mieux. »' }); ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 60, c: '#c9a4ff', life: 0.6 }, { type: 'shake', a: 3 }); }
      m.intro -= dt; m.moving = false;
      let t0 = null, d0 = 1e9; for (const p of pts) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < d0) { d0 = d; t0 = p; } }
      if (t0) m.ang = Math.atan2(t0.y - m.y, t0.x - m.x);
      return;
    }
    let tgt = null, td = 1e9; for (const p of pts) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < td) { td = d; tgt = p; } }
    if (!tgt) { m.moving = false; return; }
    const ang = Math.atan2(tgt.y - m.y, tgt.x - m.x), ux = Math.cos(ang), uy = Math.sin(ang), ph = m.mini ? 1 : I.boss.phaseOf(m);
    const spd = (m.mini ? 66 : 72 * (1 + 0.1 * (ph - 1))) * I.powers.speedMul(m);
    if (!m.mini && ph > m.phase) { // changement de phase : il crie, un anneau repousse, bref répit
      m.phase = ph; m.st = 'rec'; m.t = m.wt = 1.1; m.cd = 0.6; m.atk = ''; m.chain = 0; if (ph >= 3) m.opener = 'clones';
      ev.push({ type: 'bossPhase', x: m.x, y: m.y - 8, phase: ph, c: '#c9a4ff' }, { type: 'shake', a: 4 }, { type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 64, c: '#c9a4ff', life: 0.5 });
      for (const p of pts) if (Math.hypot(p.x - m.x, p.y - 6 - m.y) <= 45) I.mobs.hurtPlayer(state, p, m.bd * 0.6, m.x, m.y, 170, 'none', ev);
      for (const p of pts) ev.push({ type: 'msg', pid: p.id, text: ph === 2 ? '« Je connais chacun de tes gestes. »' : '« Tu te bats comme moi. C’est ça, le problème. »' });
      return;
    }
    m.moving = false;
    const walk = function (vx, vy, s) {
      const ox = m.x, oy = m.y; I.collision.moveEntity(world, m, vx * s * dt, vy * s * dt);
      if (!world.roomAt(m.x, m.y, 8)) { m.x = ox; m.y = oy; }
      const got = Math.hypot(m.x - ox, m.y - oy); m.moving = got > 0.02; return got;
    };
    if (m.st === 'idle' || m.st === 'chase') {
      m.st = 'chase'; m.ang = ang;
      if (m.mini) {
        if (td < 24 && m.cd <= 0) { m.atk = 'slash'; m.st = 'wind'; m.t = m.wt = 0.5; m.ang = ang; return; }
        if (td > 20) walk(ux, uy, spd); else walk(-uy * 0.6, ux * 0.6, spd * 0.5);
      } else {
        if (m.cd <= 0) { const a = choose(m, td); m.atk = a; m.last = a; m.st = 'wind'; m.t = m.wt = WIND[a] * (1 - 0.1 * (ph - 1)); m.ang = ang; m.hit = false; m.chain = a === 'slash' ? ph - 1 : 0; m.n = 0; return; }
        if (td > 36) walk(ux, uy, spd); else if (td < 20) walk(-ux * 0.7, -uy * 0.7, spd * 0.6); else walk(-uy * 0.8, ux * 0.8, spd * 0.5); // il tourne autour de toi en attendant
      }
    } else if (m.st === 'wind') {
      m.t -= dt;
      if (m.t > 0.18 && (m.atk === 'slash' || m.atk === 'echo' || (m.atk === 'dash' && m.t > 0.25))) m.ang = ang; // il suit, puis verrouille la direction : on peut l'esquiver
      if (m.t > 0) return;
      const a = m.atk, ca = Math.cos(m.ang), sa = Math.sin(m.ang);
      if (a === 'slash') {
        const last = !m.mini && m.chain === 0 && ph >= 3, R = m.mini ? 26 : last ? 38 : 31, arc = last ? 2.8 : 2.0;
        slashFx(ev, m, m.ang, R, arc, 0.2);
        hurtCone(state, pts, m, m.ang, R, arc, m.bd * (last ? 1.3 : 1), last ? 210 : 140, ev);
        I.collision.moveEntity(world, m, ca * 5, sa * 3); if (!world.roomAt(m.x, m.y, 8)) { m.x -= ca * 5; m.y -= sa * 3; }
        if (m.chain > 0 && !m.mini) { m.chain--; m.st = 'wind'; m.t = m.wt = 0.3; m.ang = ang; m.n++; return; } // le coup suivant du combo
        m.st = 'act'; m.t = 0.25; m.act = 'slash'; m.next = 'rec';
      } else if (a === 'dash') { m.st = 'act'; m.t = 0.22; m.hit = false; m.act = 'dash'; ev.push({ type: 'dash', x: m.x, y: m.y }); }
      else if (a === 'echo') {
        const n = ph >= 3 ? 5 : 3, sp = 0.24; ev.push({ type: 'cfx', k: 'ring', x: m.x, y: m.y, r: 20, c: m.wcol, life: 0.3 });
        for (let i = 0; i < n; i++) { const b = m.ang + (i - (n - 1) / 2) * sp; (world.mproj || (world.mproj = [])).push({ x: m.x + Math.cos(b) * 8, y: m.y - 8 + Math.sin(b) * 4, vx: Math.cos(b) * 118, vy: Math.sin(b) * 118, life: 2.2, dmg: m.bd * 0.8, el: 'none', c: m.wcol }); }
        m.st = 'rec'; m.t = m.wt = 0.95; m.cd = 0.9;
      } else if (a === 'clones') {
        spawnClones(state, world, m, ev); ev.push({ type: 'shake', a: 2 });
        m.st = 'rec'; m.t = m.wt = 1.1; m.cd = 1.4;
      }
      if (!m.mini) { m.minions = 0; for (const o of world.mobs) if (o.room === m.room && o.mini) m.minions++; }
      if (m.st === 'wind') m.st = 'rec';
    } else if (m.st === 'act') {
      m.t -= dt;
      if (m.act === 'dash') {
        const ca = Math.cos(m.ang), sa = Math.sin(m.ang), step = 260 * dt, got = walk(ca, sa, 260);
        ev.push({ type: 'cfx', k: 'burst', x: m.x, y: m.y - 6, c: '#c9a4ff', r: 5 });
        if (!m.hit) for (const p of pts) if (Math.hypot(p.x - m.x, p.y - m.y) < 13 + m.hw) { if (I.mobs.hurtPlayer(state, p, m.bd * 1.1, m.x - ca * 4, m.y - sa * 4, 170, 'none', ev)) m.hit = true; }
        if (got < step * 0.35) { m.st = 'rec'; m.t = m.wt = 1.3; m.cd = 0.9; m.act = ''; ev.push({ type: 'cfx', k: 'crack', x: m.x + ca * 8, y: m.y, c: '#c9c9d4', life: 0.4 }); } // buté contre un mur : il souffle
        else if (m.t <= 0) { m.st = 'rec'; m.t = m.wt = 0.9; m.cd = 0.8; m.act = ''; }
      } else if (m.t <= 0) { m.st = 'rec'; m.t = m.wt = m.mini ? 0.7 : 0.8; m.cd = m.mini ? 1.2 : 0.7; m.act = ''; }
    } else if (m.st === 'rec') {
      m.t -= dt; if (m.t <= 0) { m.st = 'chase'; m.atk = ''; }
    }
    if (m.moving) { m.at += dt; m.frame = 1 + (Math.floor(m.at / 0.14) % 2); } else { m.at = 0; m.frame = 0; }
  }

  I.mirror = { make: make, step: step, pickWeapon: pickWeapon };
})((window.Iles = window.Iles || {}));
