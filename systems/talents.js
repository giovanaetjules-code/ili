/*
 * Arbre de talents (façon Skyrim : quatre constellations, tout ouvert) : expérience, niveaux, points, effets. Tout est dans p.stats.tl = { x: XP, r: { idTalent: rang } }
 * (donc sauvegardé et envoyé aux invités avec le reste des stats). L'hôte calcule tout ; les invités agissent par commande (« tl »).
 * Les effets passent par les points d'entrée existants : artifacts.js (dégâts, vitesse, esquive…), vitals.js (vie max, faim, soin),
 * combat.js (critiques, recharges), harvest.js (récolte), mobs.js (XP et butin à la mort d'un monstre).
 */
(function (I) {
  const T = I.TALENT;

  const lvOfXp = function (xp) { let lv = 1, left = Math.max(0, xp | 0); while (lv < T.MAX_LV) { const n = T.XP_BASE + T.XP_STEP * (lv - 1); if (left < n) break; left -= n; lv++; } return { lv: lv, into: left, need: lv >= T.MAX_LV ? 0 : T.XP_BASE + T.XP_STEP * (lv - 1) }; };
  const spentIn = function (t, cls) { let n = 0; for (const id in t.r) if (T.BY[id] && T.BY[id].cls === cls) n += t.r[id]; return n; };
  const spentAll = function (t) { let n = 0; for (const id in t.r) n += t.r[id]; return n; };

  /** Données de talents du joueur (créées si besoin, nettoyées : rangs connus, plafonds, pas plus de points dépensés que gagnés). */
  function sanitize(p) {
    if (!p) return null;
    const s = p.stats || (p.stats = {}), o = s.tl && typeof s.tl === 'object' ? s.tl : {};
    const t = { x: Math.max(0, Math.min(1e7, o.x | 0)), r: {} };
    if (o.r && typeof o.r === 'object') for (const id in o.r) { const d = T.BY[id], v = o.r[id] | 0; if (d && v > 0) t.r[id] = Math.min(d.max, v); } // (anciennes parties : les rangs d'une seule voie restent valides)
    if (spentAll(t) > lvOfXp(t.x).lv - 1) t.r = {};
    s.tl = t; p.tfx = null;
    return t;
  }
  function get(p) { const s = p && p.stats; if (!s) return null; const t = s.tl; return t && t.r && typeof t.x === 'number' ? t : sanitize(p); }

  function info(p) {
    const t = get(p) || { x: 0, r: {} }, L = lvOfXp(t.x), spent = spentAll(t);
    return { xp: t.x, lv: L.lv, into: L.into, need: L.need, pts: L.lv - 1, spent: spent, free: L.lv - 1 - spent, max: L.lv >= T.MAX_LV };
  }

  /** Effets cumulés (par type d'effet), mis en cache dans p.tfx tant que les rangs ne changent pas. */
  function fx(p) {
    const t = get(p); if (!t) return ZERO;
    if (p.tfx && p.tfxT === t) return p.tfx;
    const f = {}; for (const id in t.r) { const d = T.BY[id]; if (d) f[d.k] = (f[d.k] || 0) + d.per * t.r[id]; }
    p.tfx = f; p.tfxT = t; return f;
  }
  const ZERO = {};
  const lowHp = function (p) { return p.hp > 0 && p.hp < maxOf(p) * 0.4; };

  function maxOf(p) { return I.vitals.MAXHP + (fx(p).maxhp || 0); }

  const F = {
    maxOf: maxOf,
    dmgMul: function (p) { const f = fx(p); return (1 + (f.dmg || 0)) * (f.berserk && lowHp(p) ? 1 + f.berserk : 1); },
    weaponMul: function (p, a) { const e = fx(p).ench; return e && a && a.ench ? 1 + e : 1; },
    takenMul: function (p) { return Math.max(0.3, 1 - (fx(p).taken || 0)); },
    speedMul: function (p) { const f = fx(p); return 1 + (f.speed || 0) + (f.berserk && lowHp(p) ? 0.15 : 0); },
    dashMul: function (p) { return 1 + (fx(p).dash || 0); },
    dashCdMul: function (p) { return Math.max(0.3, 1 - (fx(p).dashcd || 0)); },
    abCdMul: function (p) { return Math.max(0.4, 1 - (fx(p).abcd || 0)); },
    crit: function (p) { return fx(p).crit || 0; },
    critMul: function (p) { return 1.8 + (fx(p).critmul || 0); },
    regen: function (p) { return fx(p).regen || 0; },
    hungerMul: function (p) { return Math.max(0.3, 1 - (fx(p).hunger || 0)); },
    foodMul: function (p) { return 1 + (fx(p).food || 0); },
    igniteRoll: function (p) { const c = fx(p).ignite; return !!c && Math.random() < c; },
    doubleRoll: function (p) { const c = fx(p).double; return !!c && Math.random() < c; },
    lootRoll: function (p) { const c = fx(p).loot; return !!c && Math.random() < c; },
    /** Après une esquive : le prochain coup est critique un instant (Ombre vive). */
    onDash: function (p) { if (fx(p).shadow) I.combat.cb(p).back = 1.5; },
  };

  // ---------- expérience ----------
  /** Donne de l'XP au joueur p (bonus « Apprenti doué » inclus) ; annonce chaque niveau gagné. */
  function give(p, n, ev) {
    const t = get(p); if (!t || !(n > 0) || p.away) return 0;
    n = Math.max(1, Math.round(n * (1 + (fx(p).xp || 0))));
    const before = lvOfXp(t.x).lv; t.x = Math.min(1e7, t.x + n);
    const after = lvOfXp(t.x).lv;
    if (after > before && ev) { ev.push({ type: 'lvl', pid: p.id, lv: after, x: p.x, y: p.y - 14 }); }
    return n;
  }
  function giveAll(state, n, ev) { for (const id in state.players) give(state.players[id], n, ev); }

  /** Un monstre vient de mourir (appelé par mobs.kill, côté hôte) : XP, soin de Résurgence, butin en plus. Renvoie le nombre de butins à ajouter. */
  function onKill(m, S, ev, pid) {
    const st = F.S; if (!st) return 0;
    if (m.boss) { // gardien : toute l'équipe présente en profite
      const xp = m.mirror ? 420 : 220 + 25 * (m.tier | 0);
      for (const id in st.players) give(st.players[id], xp, ev);
      return 0;
    }
    if (m.mini) return 0;
    const p = pid && st.players[pid]; if (!p) return 0;
    give(p, 4 + 3 * (S ? S.size : 1) + (m.elite ? 14 : 0) + 2 * (m.tier | 0), ev);
    const f = fx(p);
    if (f.heal && p.hp > 0 && p.hp < maxOf(p)) p.hp = Math.min(maxOf(p), p.hp + f.heal);
    return F.lootRoll(p) ? 1 : 0;
  }

  // ---------- commandes (solo, hôte, invités) ----------
  const tierOpen = function (t, d) { return spentIn(t, d.cls) >= T.TIER_NEED[d.tier - 1]; };
  /** Talents à posséder avant celui-ci (au moins 1 rang chacun). */
  const reqOk = function (t, d) { return !d.req || d.req.every(function (id) { return (t.r[id] | 0) > 0; }); };
  /** { a:'up', id } améliorer un talent d'un rang ; { a:'reset' } rendre tous les points. ({ a:'cls' } n'existe plus : il n'y a plus de classe.) */
  function run(state, p, cmd, ev) {
    const t = get(p); if (!t) return { ok: false, reason: 'bad' };
    if (cmd.a === 'reset') { t.r = {}; p.tfx = null; ev.push({ type: 'msg', pid: p.id, text: 'Talents réinitialisés : tous tes points sont rendus.' }); return { ok: true }; }
    if (cmd.a === 'up') {
      const d = T.BY[String(cmd.id)]; if (!d) return { ok: false, reason: 'bad' };
      const i = info(p), r = t.r[d.id] | 0;
      if (i.free < 1) return { ok: false, reason: 'pts' };
      if (r >= d.max) return { ok: false, reason: 'max' };
      if (!reqOk(t, d)) return { ok: false, reason: 'req' };
      if (!tierOpen(t, d)) return { ok: false, reason: 'tier' };
      t.r[d.id] = r + 1; p.tfx = null;
      if (d.k === 'maxhp') p.hp = Math.min(maxOf(p), p.hp + d.per); // la vie gagnée est offerte
      ev.push({ type: 'tlUp', pid: p.id, id: d.id, x: p.x, y: p.y - 12 });
      return { ok: true };
    }
    return { ok: false, reason: 'bad' };
  }

  /** Raison pour laquelle un rang ne peut pas être acheté (ou '' s'il le peut). */
  function whyNot(p, d) {
    const t = get(p); if (!t || !d) return 'bad';
    if ((t.r[d.id] | 0) >= d.max) return 'max';
    if (info(p).free < 1) return 'pts';
    if (!reqOk(t, d)) return 'req';
    if (!tierOpen(t, d)) return 'tier';
    return '';
  }
  const canUp = function (p, d) { return whyNot(p, d) === ''; };

  I.talents = Object.assign(F, { S: null, get: get, info: info, fx: fx, sanitize: sanitize, give: give, giveAll: giveAll, onKill: onKill, run: run, lvOfXp: lvOfXp, spentIn: spentIn, tierOpen: tierOpen, reqOk: reqOk, whyNot: whyNot, canUp: canUp, rank: function (p, id) { const t = get(p); return t ? t.r[id] | 0 : 0; } });
})((window.Iles = window.Iles || {}));
