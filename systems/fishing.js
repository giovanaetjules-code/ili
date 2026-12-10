/*
 * Pêche (hôte seulement) : canne à pêche, mini-jeu, et Cadre mural.
 *
 *   Lancer    : canne en main, clic (ou X / RT) en visant l'eau à moins de F.REACH pixels.   p.fish = { s:'wait', x, y, t, sp, sz, hab }
 *   Attente   : le bouchon flotte ; au bout d'un temps (plus court sous la pluie, à l'aube et au crépuscule) le poisson mord.   s:'bite', t = fenêtre
 *   Ferrage   : un nouveau clic pendant la fenêtre ferre le poisson, sinon il s'échappe.                                       s:'fight'
 *   Combat    : clic MAINTENU = la zone verte monte, relâché = elle retombe. Garde-la sur le poisson : la jauge se remplit, sinon elle se vide.
 *   Prise     : le poisson (« fs:<espèce>:<taille> ») entre dans le sac ; compteurs dans p.stats (fsh, fished, fishsp, fishleg).
 *   Cadre     : objet mural (intérieur de maison) : on y accroche un poisson, on appuie dessus et il chante (événement 'frameSong').
 * L'espèce est tirée au lancer (zone de l'eau visée, heure, pluie) : I.FISH.pick. `I.fishing.rand` est remplaçable (tests).
 */
(function (I) {
  const F = I.FISH;
  const WAIT = [3, 8.5], BITE_WIN = 1.1, ZH = 0.3, FIGHT_MAX = 45, LEASH = 140;

  const API = {
    rand: function () { return Math.random(); },
    ZH: ZH,
    songs: {}, // cadre -> fin du chant (secondes de performance.now()/1000), rempli côté client par la musique
  };

  function canFish(world) { return !(world.house || world.real || world.collector || world.cyber || world.lobby || world.dungeon || world.town !== undefined || world.rb); }

  /** Point d'eau visé : sur le rayon joueur -> visée, le plus loin possible (jusqu'à REACH) ; null si pas d'eau. */
  function waterTarget(world, p, aim) {
    let dx, dy;
    if (aim) { dx = aim.x - p.x; dy = aim.y - (p.y - 6); } else { const f = I.harvest.DIRVEC[p.dir]; dx = f[0]; dy = f[1]; }
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, far = aim ? Math.min(len, F.REACH) : F.REACH;
    const water = function (d) { const x = p.x + ux * d, y = p.y - 6 + uy * d, tx = Math.floor(x / 16), ty = Math.floor(y / 16); return tx >= 0 && ty >= 0 && tx < world.W && ty < world.H && I.isWater(world.tileAt(tx, ty)) ? { x: x, y: y, tx: tx, ty: ty } : null; };
    for (let d = far; d >= 22; d -= 4) { const w = water(d); if (w) return w; }
    return null;
  }

  function msg(ev, p, text) { ev.push({ type: 'msg', pid: p.id, text: text }); }
  function clear(p) { p.fish = null; }

  function start(state, p, w, ev) {
    const world = state.world, t = world.tileAt(w.tx, w.ty);
    const hab = world.chunked ? 'dim' : t === I.TILE.DEEP ? 'sea' : 'pond';
    const hour = I.timeutil.hour(state.time.minutes), wx = I.weather && I.weather.at ? I.weather.at(state.time.minutes) : null, rain = !!(wx && wx.rain > 0.35);
    const sp = F.pick(hab, world.chunked && world.D ? world.D.seed : 0, hour, rain, API.rand), sz = F.pickSize(API.rand);
    let wait = WAIT[0] + (WAIT[1] - WAIT[0]) * API.rand();
    if (rain) wait *= 0.7; const per = F.period(hour); if (per === 'dawn' || per === 'dusk') wait *= 0.85;
    p.fish = { s: 'wait', x: w.x, y: w.y, t: Math.max(1.8, wait), sp: sp, sz: sz, hab: hab, age: 0 };
    p.dir = Math.abs(w.x - p.x) > Math.abs(w.y - p.y) ? (w.x > p.x ? 'right' : 'left') : (w.y > p.y ? 'down' : 'up');
    ev.push({ type: 'fishCast', pid: p.id, x: w.x, y: w.y });
  }

  function bite(p, ev) {
    const f = p.fish, t = F.gen(f.sp);
    f.s = 'bite'; f.t = Math.max(0.55, BITE_WIN - 0.1 * t.rar);
    ev.push({ type: 'fishBite', pid: p.id, x: f.x, y: f.y });
  }

  function hook(p, ev) {
    const f = p.fish, t = F.gen(f.sp);
    f.s = 'fight'; f.age = 0; f.pos = 0.5; f.zone = 0.5; f.zv = 0; f.prog = 0.3; f.ft = 0.5; f.nt = 0.6; f.d = t.diff;
    ev.push({ type: 'fishHook', pid: p.id, x: f.x, y: f.y });
  }

  function fight(state, p, held, dt, ev) {
    const f = p.fish, t = F.gen(f.sp), d = t.diff;
    f.age += dt;
    // le poisson : il file vers une cible qui change de temps en temps (plus vite et plus souvent quand il est rare)
    f.nt -= dt;
    if (f.nt <= 0 || Math.abs(f.ft - f.pos) < 0.02) {
      f.nt = 0.5 + API.rand() * (1.5 - d);
      const jump = (0.25 + 0.6 * d) * (API.rand() < 0.5 ? -1 : 1) * (0.4 + API.rand() * 0.8);
      f.ft = Math.max(0.06, Math.min(0.94, f.pos + jump));
    }
    const spd = 0.22 + 0.7 * d;
    f.pos += Math.max(-spd * dt, Math.min(spd * dt, f.ft - f.pos));
    // la zone : le clic maintenu la fait monter, sinon elle retombe
    f.zv += (held ? -2.7 : 2.1) * dt; f.zv = Math.max(-1.15, Math.min(1.15, f.zv));
    f.zone += f.zv * dt;
    const zh = ZH - 0.08 * d, lo = zh / 2, hi = 1 - zh / 2;
    if (f.zone < lo) { f.zone = lo; f.zv = Math.max(0, -f.zv * 0.3); } else if (f.zone > hi) { f.zone = hi; f.zv = Math.min(0, -f.zv * 0.3); }
    f.on = Math.abs(f.pos - f.zone) <= zh / 2 + 0.015;
    f.prog += (f.on ? 0.24 + 0.08 * (1 - d) : -(0.13 + 0.1 * d)) * dt;
    if (f.prog >= 1) return caught(state, p, ev);
    if (f.prog <= 0 || f.age > FIGHT_MAX) { msg(ev, p, 'Il s’est échappé… la ligne a cédé.'); ev.push({ type: 'fishLost', pid: p.id, x: f.x, y: f.y }); clear(p); }
  }

  function caught(state, p, ev) {
    const f = p.fish, id = F.id(f.sp, f.sz), t = F.gen(f.sp), world = state.world;
    const left = p.inv.add(id, 1);
    if (left > 0) world.spawnDrop(id, left, p.x, p.y - 4, true);
    const st = p.stats, book = st.fsh && typeof st.fsh === 'object' ? st.fsh : (st.fsh = {}), k = String(f.sp), isNew = !book[k];
    const row = book[k] || (book[k] = [0, 0]); row[0]++; row[1] = Math.max(row[1], f.sz);
    st.fished = (st.fished | 0) + 1; if (isNew) st.fishsp = (st.fishsp | 0) + 1; if (t.rar === 3) st.fishleg = (st.fishleg | 0) + 1;
    ev.push({ type: 'fishCaught', pid: p.id, id: id, sp: f.sp, sz: f.sz, isNew: isNew, rar: t.rar, x: f.x, y: f.y });
    clear(p);
  }

  /**
   * Appelé par Player.update avant tout le reste. Renvoie 0 : la canne ne fait rien ; 1 : elle utilise le clic (pas d'attaque ni d'outil) ;
   * 2 : combat en cours (le joueur ne bouge pas).
   */
  function update(state, p, it, dt, ev) {
    const world = state.world, held = p.inv.slots[p.sel], rod = !!(held && held.id === 'fishing_rod');
    const down = !!it.use, edge = down && !p.fu; p.fu = down;
    const f = p.fish;
    if (f) {
      if (!rod || !canFish(world) || p.sw > 0.5 || (p.st && p.st.stun > 0)) { clear(p); return rod ? 1 : 0; }
      if (f.s !== 'fight' && Math.hypot(f.x - p.x, f.y - p.y) > LEASH) { msg(ev, p, 'Le fil est trop tendu : tu as ramené la ligne.'); clear(p); return 1; }
      if (f.s === 'wait') {
        f.t -= dt;
        if (edge) { clear(p); ev.push({ type: 'fishReel', pid: p.id }); return 1; }
        if (f.t <= 0) bite(p, ev);
        return 1;
      }
      if (f.s === 'bite') {
        f.t -= dt;
        if (edge) { hook(p, ev); return 2; }
        if (f.t <= 0) { msg(ev, p, 'Trop tard : il s’est échappé.'); ev.push({ type: 'fishLost', pid: p.id, x: f.x, y: f.y }); clear(p); }
        return 1;
      }
      fight(state, p, down, dt, ev);
      return p.fish ? 2 : 1;
    }
    if (rod && down) {
      if (edge && p.sw < 0.5 && !p.swing && p.dashT <= 0) {
        if (!canFish(world)) { msg(ev, p, 'On ne pêche pas ici.'); return 1; }
        const w = waterTarget(world, p, it.aim);
        if (w) start(state, p, w, ev); else if (p.msgCd <= 0) { p.msgCd = 0.8; msg(ev, p, 'Vise l’eau (à moins de six cases).'); }
      }
      return 1;
    }
    return 0;
  }

  // ---------- réseau : état de pêche compact ----------
  const CODE = { wait: 1, bite: 2, fight: 3 }, NAME = [null, 'wait', 'bite', 'fight'];
  const r2 = function (v) { return Math.round(v * 100) / 100; };
  function pack(f) { return f ? [CODE[f.s], Math.round(f.x * 10) / 10, Math.round(f.y * 10) / 10, r2(f.t || 0), r2(f.pos || 0), r2(f.zone || 0), r2(f.prog || 0), f.sp, f.sz, f.on ? 1 : 0] : 0; }
  function unpack(a) {
    if (!Array.isArray(a) || !NAME[a[0]]) return null;
    return { s: NAME[a[0]], x: +a[1] || 0, y: +a[2] || 0, t: +a[3] || 0, pos: +a[4] || 0, zone: +a[5] || 0, prog: +a[6] || 0, sp: a[7] | 0, sz: a[8] | 0, on: !!a[9] };
  }

  // ---------- le Cadre ----------
  function frameLabel(o, p) {
    const held = p.inv.slots[p.sel], hf = held && F.parse(held.id), cur = o.data && o.data.fish;
    if (hf) return cur ? 'Remplacer le poisson du cadre' : 'Accrocher le poisson au cadre';
    return cur ? 'Écouter ' + (F.parse(cur) ? F.parse(cur).t.name : 'le poisson') + ' chanter' : 'Cadre vide (tiens un poisson)';
  }
  function frame(state, p, o, ev) {
    const world = state.world, d = o.data || (o.data = { fish: null }), held = p.inv.slots[p.sel];
    if (held && F.parse(held.id)) {
      const old = d.fish; d.fish = held.id; p.inv.take(p.sel, 1);
      if (old) { const left = p.inv.add(old, 1); if (left > 0) world.spawnDrop(old, left, o.x, o.y - 4, true); }
      world.bver++; ev.push({ type: 'frameSet', pid: p.id, x: o.x, y: o.y - 22 }); msg(ev, p, 'Poisson accroché. Appuie sur le cadre pour l’entendre.');
    } else if (d.fish) ev.push({ type: 'frameSong', pid: p.id, fid: o.id, fish: d.fish, x: o.x, y: o.y - 22 });
    else msg(ev, p, 'Le cadre est vide : tiens un poisson en main et appuie dessus.');
  }

  Object.assign(API, { update: update, pack: pack, unpack: unpack, waterTarget: waterTarget, canFish: canFish, frame: frame, frameLabel: frameLabel, WAIT: WAIT, BITE_WIN: BITE_WIN });
  I.fishing = API;
  I.OBJECTS.frame.labelOf = frameLabel;
})((window.Iles = window.Iles || {}));
