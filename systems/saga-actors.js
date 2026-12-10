/*
 * MISE EN SCÈNE de la nouvelle histoire : des « acteurs » (Gabin, l'Ombre) qui marchent, portent l'établi, se font enlever… sous les yeux du joueur.
 * Hôte : la liste est dans state.progress.flags.saga.act (sauvegardée). Chaque ~0,1 s, l'hôte émet { type:'actors', list } : l'écran (hôte ou invité) garde la
 * dernière liste (I.actorView) et le moteur de rendu les dessine (renderer.js : actorsView / drawActor). Aucun acteur n'a de collision : c'est visuel seulement.
 * Un acteur : { id, dim, x, y (pixels), dir, mv, vis, mode: idle|follow|path|goto, path[x,y,x,y…], pi, gx, gy, sp, done, an, ta, carry }.
 */
(function (I) {
  const TS = I.config.TILE, SPEED = { gabin: 84, ombre: 50 };
  const list = function (s) { return s.act || (s.act = []); };
  const get = function (s, id) { const L = s.act || []; for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; };
  function remove(s, id) { const L = s.act || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].id === id) L.splice(i, 1); }
  function clear(s) { if (s.act) s.act.length = 0; }
  function add(s, o) { remove(s, o.id); const a = Object.assign({ dir: 'down', mv: 0, vis: 1, mode: 'idle', an: '', ta: 0, done: 0 }, o); list(s).push(a); return a; }

  /** Avance vers (tx, ty) ; vrai à l'arrivée. */
  function moveTo(a, tx, ty, sp, dt) {
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d <= Math.max(1.2, sp * dt)) { a.x = tx; a.y = ty; a.mv = 0; return true; }
    a.x += dx / d * sp * dt; a.y += dy / d * sp * dt; a.mv = 1;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) a.dir = dx < 0 ? 'left' : 'right'; else a.dir = dy < 0 ? 'up' : 'down';
    return false;
  }
  function face(a, tx, ty) { const dx = tx - a.x, dy = ty - a.y; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }

  /** Un pas pour tous les acteurs (hôte). `me` = le joueur que Gabin accompagne. */
  function step(s, dt, me) {
    for (const a of list(s)) {
      a.ta = (a.ta || 0) + dt;
      if (a.mode === 'follow' && me) {
        const tx = me.x + 14, ty = me.y + 4;
        if (a.dim !== (me.dim || 'home') || Math.hypot(tx - a.x, ty - a.y) > 420) { a.dim = me.dim || 'home'; a.x = tx; a.y = ty; a.mv = 0; }
        else { const d = Math.hypot(tx - a.x, ty - a.y); if (d > 26) moveTo(a, tx, ty, d > 120 ? 150 : SPEED[a.id] || 80, dt); else { a.mv = 0; if (d < 22) face(a, me.x, me.y); } }
      } else if (a.mode === 'path' && a.path && !a.done) {
        const i = a.pi | 0;
        if (i * 2 >= a.path.length) { a.done = 1; a.mv = 0; a.mode = 'idle'; }
        else if (moveTo(a, a.path[i * 2], a.path[i * 2 + 1], a.sp || SPEED[a.id] || 80, dt)) a.pi = i + 1;
      } else if (a.mode === 'goto' && !a.done) {
        if (moveTo(a, a.gx, a.gy, a.sp || SPEED[a.id] || 80, dt)) { a.done = 1; a.mode = 'idle'; a.mv = 0; }
      }
    }
  }

  /** Événement d'affichage (toutes les ~0,1 s) : la liste est vide une dernière fois quand le dernier acteur s'en va. */
  function emit(s, ev, dt) {
    s.actAcc = (s.actAcc || 0) + dt; if (s.actAcc < 0.1) return; s.actAcc = 0;
    const L = list(s);
    if (!L.length) { if (s.actSent) { s.actSent = 0; ev.push({ type: 'actors', list: [] }); } return; }
    s.actSent = 1;
    ev.push({ type: 'actors', list: L.map(function (a) { return { id: a.id, dim: a.dim, x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10, dir: a.dir, mv: a.mv ? 1 : 0, vis: a.vis ? 1 : 0, an: a.an || '', ta: Math.round((a.ta || 0) * 100) / 100, carry: a.carry || '' }; }) });
  }

  /** Chemin de marche entre deux cases (parcours en largeur sur les cases praticables), en points pixels, un point sur trois ; null si introuvable. */
  function route(world, ax, ay, bx, by) {
    const W = world.W, H = world.H, key = function (x, y) { return y * W + x; }, prev = new Int32Array(W * H).fill(-2), q = [key(ax, ay)];
    prev[q[0]] = -1; let goal = -1;
    const near = function (x, y) { return Math.abs(x - bx) <= 1 && Math.abs(y - by) <= 1; };
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % W, y = (c - x) / W;
      if (near(x, y)) { goal = c; break; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
        const k = key(nx, ny); if (prev[k] !== -2 || !world.isWalkable(nx, ny)) continue;
        if (dx && dy && (!world.isWalkable(x + dx, y) || !world.isWalkable(x, y + dy))) continue; // pas de coupe dans les coins
        prev[k] = c; q.push(k);
      }
    }
    if (goal < 0) return null;
    const cells = []; for (let c = goal; c >= 0; c = prev[c]) cells.push(c); cells.reverse();
    const out = []; for (let i = 0; i < cells.length; i += 3) out.push((cells[i] % W + 0.5) * TS, (Math.floor(cells[i] / W) + 0.5) * TS);
    const last = cells[cells.length - 1]; out.push((last % W + 0.5) * TS, (Math.floor(last / W) + 0.5) * TS);
    return out;
  }
  const reverse = function (p) { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };

  I.sagaActors = { get: get, add: add, remove: remove, clear: clear, step: step, emit: emit, route: route, reverse: reverse, moveTo: moveTo, face: face, list: list };
  I.actorView = { list: [], t: 0 };
})((window.Iles = window.Iles || {}));
