/*
 * DORMIR dans un lit (hôte). Dès 19 h (jusqu'à 5 h) : le joueur est figé et invulnérable, un voile noir tombe (événement 'sleepStart'), le temps passe
 * pendant qu'il est noir, un peu de vie revient (un tiers), puis le voile se lève (événement 'sleepEnd'). L'état est dans state.sleepers (non sauvegardé).
 * Histoire : à l'étape « dream » (chapitre 2), la première nuit dans un lit fait faire LE RÊVE : le voile reste noir pendant que le joueur dessine la femme
 * et que la scène du rêve se joue ; on se réveille en pleine nuit (la scène « Le réveil » parle d'une lueur bleue), et le voile se lève à ce moment-là.
 */
(function (I) {
  const REGEN = 0.35, FALL = 1.1, HOLD = 1.6;
  const table = function (s) { return s.sleepers || (s.sleepers = {}); };
  const isNight = function (state) { const h = I.timeutil.hour(state.time.minutes); return h >= 19 || h < 5; };
  function heal(p) { const max = I.vitals.maxOf(p); p.hp = Math.min(max, p.hp + max * REGEN); }

  /** F sur un lit. */
  function press(state, p, ev) {
    if (!isNight(state)) { ev.push({ type: 'msg', pid: p.id, text: 'Je n’ai pas sommeil… (on peut dormir dès 19 h)' }); return; }
    const T = table(state); if (T[p.id]) return;
    const dream = !!(I.saga && I.saga.wantsDream && I.saga.wantsDream(state));
    T[p.id] = { t: 0, ph: 0, dream: dream }; p.invul = Math.max(p.invul || 0, 3);
    ev.push({ type: 'sleepStart', pid: p.id, dream: dream });
  }
  /** Le joueur s'endort ? (ses commandes sont ignorées pendant ce temps) */
  const sleeping = function (state, id) { return !!(state.sleepers && state.sleepers[id]); };
  /** Fin du sommeil (le voile se lève). */
  function end(state, pid, ev) { if (state.sleepers && state.sleepers[pid]) { delete state.sleepers[pid]; ev.push({ type: 'sleepEnd', pid: pid }); } }

  function step(state, dt, ev) {
    const T = state.sleepers; if (!T) return;
    for (const id in T) {
      const e = T[id], p = state.players[id];
      if (!p || p.away) { delete T[id]; continue; }
      e.t += dt; p.invul = Math.max(p.invul || 0, 1.5);
      if (e.ph === 0 && e.t >= FALL) {
        e.ph = 1;
        const m = state.time.minutes, h = I.timeutil.hour(m), day = Math.floor(m / I.config.DAY_MINUTES);
        heal(p);
        if (e.dream && I.saga && I.saga.beginDream) { // le rêve : on reste en pleine nuit
          const target = (h >= 19 ? day + 1 : day) * I.config.DAY_MINUTES + 3 * 60; if (target > m) state.time.minutes = target;
          I.saga.beginDream(state, p, ev); ev.push({ type: 'saveRequest', pid: id, reason: 'sleep' });
        } else {
          state.time.minutes = (h >= 19 ? day + 1 : day) * I.config.DAY_MINUTES + 6 * 60;
          ev.push({ type: 'sleep', pid: id }); ev.push({ type: 'saveRequest', pid: id, reason: 'sleep' });
        }
      } else if (e.ph === 1 && !e.dream && e.t >= FALL + HOLD) end(state, id, ev);
      else if (e.dream && e.t > 900) end(state, id, ev); // sécurité : jamais d'écran noir pour toujours
    }
  }
  I.sleep = { press: press, step: step, end: end, sleeping: sleeping, night: isNight, REGEN: REGEN };
})((window.Iles = window.Iles || {}));
