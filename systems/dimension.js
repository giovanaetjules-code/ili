/*
 * Voyage vers les dimensions aléatoires : le bouton rouge du lobby éveille le portail ultime (6 s), tire une graine et une couleur
 * (sa couleur dominante), puis envoie dans la dimension générée (world/dimgen.js) celui qui a appuyé et les joueurs debout tout près de lui ; les autres restent où ils sont.
 * Tout est calculé par l'hôte ; l'état `state.act` est recopié chez les invités du lobby pour l'animation.
 */
(function (I) {
  const DUR = 6, WITH = 90; // WITH : distance (px) à laquelle on est emmené avec celui qui appuie

  function press(state, p, ev, forceSeed) {
    if (state.act) { ev.push({ type: 'msg', pid: p.id, text: 'Le portail s’éveille déjà…' }); return; }
    const seed = I.dimgen.describe(forceSeed || I.calc.pick(state) || 1 + Math.floor(Math.random() * 2147483646)).seed, tint = I.dimgen.describe(seed).pal[0]; // la couleur dominante teinte le portail pendant l'éveil
    const who = []; for (const id in state.players) { const q = state.players[id]; if (q === p || (!q.away && Math.hypot(q.x - p.x, q.y - p.y) <= WITH)) who.push(id); }
    state.act = { t: 0, dur: DUR, seed: seed, tint: tint, who: who };
    ev.push({ type: 'dimStart', pid: p.id, seed: seed, tint: tint, who: who });
  }

  function step(state, dt, ev) {
    const a = state.act;
    if (!a) return;
    const before = a.t; a.t += dt;
    if (before < a.dur - 0.9 && a.t >= a.dur - 0.9) ev.push({ type: 'flash', kind: 'dim', who: a.who });
    if (a.t >= a.dur) {
      state.act = null;
      const f = state.progress.flags;
      f.dimCount = (f.dimCount | 0) + 1;
      ev.push({ type: 'dimReady', seed: a.seed, tint: a.tint, n: f.dimCount, who: a.who });
      for (const id of a.who || []) { const q = state.players[id]; if (q && !q.away) { q.travelTo = 'd:' + a.seed; q.travelT = 0.05; q.travelAt = null; } } // l'écran est déjà blanc (éclair) : on part tout de suite
    }
  }

  /** Nom d'une dimension, déduit de sa graine (types de monde + couleurs). */
  function name(seed) { return I.dimgen.describe(seed).name; }

  /** Voyage d'un seul joueur après le fondu : p.travelTo / travelT sont lus par Game.step. */
  function go(state, p, to, ev, at) {
    if (p.travelTo) return false;
    p.travelTo = to; p.travelT = 0.7; p.travelAt = at || null;
    ev.push({ type: 'travelStart', pid: p.id, to: to, house: /^[ht]:/.test(to) || !!(state.world && state.world.house) }); // porte de maison : un bruit de porte plutôt que le souffle des dimensions
    return true;
  }

  I.dimension = { DUR: DUR, press: press, step: step, name: name, go: go };
})((window.Iles = window.Iles || {}));
