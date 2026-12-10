/*
 * LA MAIN DE DIEU (hôte) : elle remplace le bouton rouge du lobby. Elle ouvre un écran où l'on CHOISIT la prochaine dimension :
 * type(s) de monde, couleurs (1 à 3, ou naturelles), minerais (1 à 3) et nombre de donjons ; ou bien « au hasard » (l'ancien bouton),
 * ou le Monde de l'ombre (histoire). Un monde choisi reçoit une graine réservée (≥ 1,5 milliard) dont les réglages sont gardés dans
 * progress.flags.hand = { graine: { a, b, pal, nat, ores, dg } } : la graine suffit à le recréer (même monde au retour, via l'Astrolabe).
 * Commande : { t:'hand', mode:'custom'|'random'|'shadow', a, b, pal:[], nat, ores:[], dg:0..3 }.
 */
(function (I) {
  const flags = function (state) { return state.progress && state.progress.flags; };
  const has = function (state) { const f = flags(state), s = f && f.saga; return !!(f && f.godHand) || !!(s && s.on && s.god); };
  const ORES = function () { return I.calc ? I.calc.ORES : []; };

  /** Enregistre (chez l'hôte comme chez les invités) les mondes choisis déjà créés : appelé à chaque image. */
  let lastState = null;
  function sync(state) {
    if (state !== lastState) { // autre sauvegarde (ou nouvelle partie) : on oublie les mondes choisis de la précédente, ils ne doivent pas se mélanger
      for (const k in I.HAND) { delete I.HAND[k]; if (I.dimgen.forget) I.dimgen.forget(+k); }
      lastState = state; if (I.HandUI && I.HandUI.reset) I.HandUI.reset();
    }
    const f = flags(state), h = f && f.hand; if (!h) return;
    for (const k in h) if (!I.HAND[k]) { I.HAND[k] = h[k]; if (I.dimgen.forget) I.dimgen.forget(+k); }
  }
  function clean(cmd) {
    const A = I.dimgen.ARCH, spec = {}, pick = function (k) { return typeof k === 'string' && A[k] ? k : null; };
    spec.a = pick(cmd.a); spec.b = spec.a && pick(cmd.b) !== spec.a ? pick(cmd.b) : null;
    if (cmd.nat) spec.nat = true;
    else { const pal = []; for (const c of Array.isArray(cmd.pal) ? cmd.pal : []) { const v = c | 0; if (v >= 1 && v <= I.COLORS.length && pal.indexOf(v) < 0 && pal.length < 3) pal.push(v); } spec.pal = pal; }
    const ok = ORES(), ores = []; for (const o of Array.isArray(cmd.ores) ? cmd.ores : []) if (ok.indexOf(o) >= 0 && ores.indexOf(o) < 0 && ores.length < 3) ores.push(o);
    spec.ores = ores; spec.dg = Math.max(0, Math.min(3, cmd.dg === undefined ? 1 : cmd.dg | 0));
    return spec;
  }
  function run(state, p, cmd, ev) {
    if (p.dim !== 'lobby') return { ok: false, reason: 'lobby' };
    if (!has(state)) return { ok: false, reason: 'nohand' };
    if (state.act) { ev.push({ type: 'msg', pid: p.id, text: 'Le portail s’éveille déjà…' }); return { ok: true }; }
    const mode = String(cmd.mode || 'custom');
    if (mode === 'random') { I.dimension.press(state, p, ev); return { ok: true }; }
    if (mode === 'cyber') { ev.push({ type: 'msg', pid: p.id, text: I.CYBER.ENTER }); I.dimension.go(state, p, 'cyber', ev); return { ok: true }; } // la Cybercité (an 3000), fixe
    if (mode === 'shadow') return I.saga && I.saga.st(state) ? I.saga.pick(state, p, { id: 'sg_god', v: 2 }, ev) : { ok: false, reason: 'state' };
    const f = flags(state), spec = clean(cmd), h = f.hand || (f.hand = {});
    let seed; do { seed = 1500000000 + Math.floor(Math.random() * 600000000); } while (h[seed] || I.HAND[seed]);
    h[seed] = spec; sync(state);
    I.dimension.press(state, p, ev, seed);
    return { ok: true, seed: seed };
  }
  I.hand = { has: has, sync: sync, run: run, clean: clean };
})((window.Iles = window.Iles || {}));
