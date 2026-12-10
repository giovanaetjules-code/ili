/*
 * Calculateur de portail (hôte) : mémorise la couleur et le minerai voulus (progress.flags.calc = { c: 0..16, ore: 'gold' | '' }) et biaise le tirage de la
 * prochaine dimension (appelé par dimension.press). On tire TRIES graines et on garde la première qui coche le plus de souhaits : plus de chances, pas de certitude.
 */
(function (I) {
  const ORES = ['copper', 'coal', 'iron', 'silver', 'gold'].concat(I.ORE_POOL.map(function (o) { return o.id; }));
  const flags = function (state) { return state.progress && state.progress.flags; };
  const have = function (state) { const w = state.worlds && state.worlds.lobby; return !!(w && w.structures && w.structures.some(function (o) { return o.type === 'portal_calc' || o.type === 'portal_white'; })); };
  const white = function (state) { const w = state.worlds && state.worlds.lobby; return !!(w && w.structures && w.structures.some(function (o) { return o.type === 'portal_white'; })); }; // portail blanc (fin de l'histoire) : choix garanti

  /** Commande { t:'calc', c, ore } : règle le calculateur (depuis le lobby, s'il y en a un). */
  function run(state, p, cmd, ev) {
    if (p.dim !== 'lobby' || !have(state)) return { ok: false, reason: 'lobby' };
    const c = cmd.c | 0, ore = typeof cmd.ore === 'string' ? cmd.ore : '';
    if (c < 0 || c > I.COLORS.length || (ore && ORES.indexOf(ore) < 0)) return { ok: false, reason: 'bad' };
    flags(state).calc = { c: c, ore: ore };
    return { ok: true };
  }
  /** Graine de la prochaine dimension (0 = tirage normal). */
  function pick(state) {
    const f = flags(state), s = f && f.calc;
    if (!s || !(s.c || s.ore) || !have(state)) return 0;
    const want = (s.c ? 1 : 0) + (s.ore ? 1 : 0); let best = 0, bs = -1;
    for (let i = 0, N = white(state) ? 600 : I.CALC.TRIES; i < N; i++) {
      const seed = 1 + Math.floor(Math.random() * 2147483646), D = I.dimgen.describe(seed);
      const sc = (s.c && !D.nat && D.pal.indexOf(s.c) >= 0 ? 1 : 0) + (s.ore && D.ores.some(function (q) { return q.type === 'ore_' + s.ore; }) ? 1 : 0);
      if (sc > bs) { bs = sc; best = seed; }
      if (sc >= want) break;
    }
    return best;
  }
  I.calc = { run: run, pick: pick, ORES: ORES, have: have };
})((window.Iles = window.Iles || {}));
