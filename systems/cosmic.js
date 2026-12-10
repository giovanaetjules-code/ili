/*
 * Événements cosmiques RARES dans les dimensions (pas sur l'île, ni dans le lobby, ni dans les donjons).
 * Comme la météo, ils ne dépendent que de (graine de la dimension, heure du jeu) : hôte et invités les calculent pareil, rien n'est synchronisé.
 * Le temps est découpé en tranches de SEG minutes de jeu (5 min réelles) ; environ une sur SEG_P contient un événement.
 *   meteor  : Pluie d'étoiles   — des météorites tombent près des joueurs : poussière d'étoile et parfois du minerai de la dimension
 *   eclipse : Éclipse           — la nuit tombe en plein jour ; les monstres tués laissent un butin en plus
 *   aurora  : Aurore            — rubans de lumière aux couleurs de la dimension ; la vie se régénère doucement
 * Seul l'hôte fait tomber des objets / soigne (step) ; le dessin est dans rendering/cosmic-fx.js.
 */
(function (I) {
  const SEG = 600, SEG_P = 0.17, FADE = 14, SEED = 4242, hash = I.rng.hash2;
  const KINDS = {
    meteor: { name: 'Pluie d’étoiles', dur: 150, w: 0.4, say: 'Des étoiles filent dans le ciel : ramasse ce qui tombe !' },
    eclipse: { name: 'Éclipse', dur: 120, w: 0.3, say: 'Le jour s’éteint. Les monstres tués laissent plus de butin.' },
    aurora: { name: 'Aurore', dur: 210, w: 0.3, say: 'Des rubans de lumière dansent : tu te sens revivre.' },
  };
  const ORDER = ['meteor', 'eclipse', 'aurora'];
  const ss = function (a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  I.ITEMS.stardust = { name: 'Poussière d’étoile', desc: 'Tombée du ciel pendant une pluie d’étoiles. Elle brille doucement. Les collectionneurs l’adorent.', stack: 99 };
  I.NATURE_ICONS.stardust = ['chunk', '#fff6c0', '#f2c85a']; I.ITEM_ORDER.push('stardust');

  /** L'événement (éventuel) de la tranche qui contient l'instant m, pour la dimension de graine seed. */
  function plan(seed, m) {
    const i = Math.floor(m / SEG);
    if (!(hash(seed, i, SEED) < SEG_P)) return null;
    let u = hash(seed, i, SEED + 1) * 1, kind = ORDER[2];
    for (const k of ORDER) { if (u < KINDS[k].w) { kind = k; break; } u -= KINDS[k].w; }
    const dur = KINDS[kind].dur, a = i * SEG + 40 + hash(seed, i, SEED + 2) * (SEG - dur - 80);
    return { key: seed + ':' + i, kind: kind, a: a, b: a + dur };
  }
  /** { kind, k (0..1, fondu), key } si un événement est en cours à l'instant m, sinon null. */
  function level(seed, m) {
    const p = plan(seed, m); if (!p || m < p.a || m > p.b) return null;
    const k = ss(p.a, p.a + FADE, m) * (1 - ss(p.b - FADE, p.b, m));
    return k > 0.001 ? { kind: p.kind, k: k, key: p.key, a: p.a, b: p.b } : null;
  }
  const dimOf = function (world) { return world && world.chunked && !world.dungeon && !world.house && !world.lobby && world.D ? world.D : null; };
  /** Événement en cours dans ce monde (ou null). */
  function at(state, world) { const D = dimOf(world || state.world); return D ? level(D.seed, state.time.minutes) : null; }
  /** Genre de l'événement s'il est bien installé (éclipse : butin en plus, etc.). */
  function kindOf(state, world) { const e = state && at(state, world); return e && e.k > 0.3 ? e.kind : null; }

  const LAND = {};
  // ---------- hôte : annonces, chutes de météorites, régénération ----------
  function step(s, dt, ev) {
    const w = s.world, D = dimOf(w); if (!D) return;
    for (const id in s.players) { const p = s.players[id]; if (D.nat && !p.away) p.stats.natvisit = 1; } // « Comme à la maison » : une dimension aux couleurs naturelles
    const e = level(D.seed, s.time.minutes);
    if (!e) { w._cxKey = null; return; }
    if (w._cxKey !== e.key) { // début (ou premier regard) : annonce à chaque joueur présent
      w._cxKey = e.key; w._cxT = 3; w._cxH = 0;
      for (const id in s.players) { const p = s.players[id]; if (p.away) continue; p.stats.cosmic = (p.stats.cosmic | 0) + 1; ev.push({ type: 'cosmic', pid: id, kind: e.kind, name: KINDS[e.kind].name, text: KINDS[e.kind].say }); }
    }
    if (e.kind === 'meteor' && e.k > 0.5) {
      w._cxT -= dt;
      if (w._cxT <= 0) {
        w._cxT = 4 + Math.random() * 4;
        const ids = Object.keys(s.players).filter(function (id) { return !s.players[id].away; }), p = s.players[ids[(Math.random() * ids.length) | 0]];
        if (p) for (let tries = 0; tries < 12; tries++) {
          const a = Math.random() * 6.283, r = (3 + Math.random() * 5) * I.config.TILE, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
          const t = w.tileAt(Math.floor(x / I.config.TILE), Math.floor(y / I.config.TILE)); if (!(t === I.TILE.GRASS || t === I.TILE.GRASS_DARK || t === I.TILE.SAND || t === I.TILE.DIRT || t === I.TILE.STONE || t === I.TILE.GLOW)) continue;
          w.spawnDrop('stardust', 1 + ((Math.random() * 2) | 0), x, y, true);
          if (D.ores.length && Math.random() < 0.3) { const o = D.ores[(Math.random() * D.ores.length) | 0], item = o.type.replace(/^ore_/, '') + '_ore'; if (I.ITEMS[item]) w.spawnDrop(item, 1, x + 5, y + 3, true); }
          for (const id of ids) ev.push({ type: 'meteor', pid: id, x: x, y: y });
          break;
        }
      }
    }
    if (e.kind === 'aurora') {
      w._cxH = (w._cxH || 0) + dt;
      if (w._cxH >= 2) { w._cxH = 0; for (const id in s.players) { const p = s.players[id], mx = I.vitals.maxOf(p); if (!p.away && p.hp > 0 && p.hp < mx) p.hp = Math.min(mx, p.hp + 1); } }
    }
  }

  I.cosmic = { SEG: SEG, KINDS: KINDS, plan: plan, level: level, at: at, kindOf: kindOf, step: step };
})((window.Iles = window.Iles || {}));
