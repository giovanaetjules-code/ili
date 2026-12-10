/*
 * Le Réel (côté jeu) : entrer avec l'Éclat du Réel tenu en main devant le vieux portail de l'île, en ressortir par le même portail,
 * parler à l'homme, et l'indice de Naïa quand l'histoire est finie.
 */
(function (I) {
  const R = () => I.REAL;

  /** Touche E sur le portail de l'île de départ ou du Réel. Renvoie true si l'action est prise en charge. */
  function portal(state, p, ev) {
    const w = state.world;
    if (w.real) {
      ev.push({ type: 'msg', pid: p.id, text: 'Tu reviens dans le dessin… les couleurs sont presque plates.' });
      I.dimension.go(state, p, 'home', ev);
      return true;
    }
    if ((p.dim || state.dim) !== 'home') return false;
    const sl = p.inv.slots[p.sel];
    if (!sl || sl.id !== R().ITEM) return false;
    p.stats.realVisits = (p.stats.realVisits | 0) + 1;
    ev.push({ type: 'say', pid: p.id, title: 'Éclat du Réel', text: R().ENTER });
    ev.push({ type: 'realEnter', pid: p.id });
    I.dimension.go(state, p, 'real', ev);
    return true;
  }

  /** E sur l'homme : la première fois, sa rencontre complète ; ensuite une réplique au hasard. L'affichage (portraits, bip) est dans ui/real-talk.js. */
  /** L'Homme : tant qu'il n'est pas vaincu, lui parler déclenche le piège puis le combat (« trap » la première fois, « again » ensuite). */
  function man(state, p, ev) {
    const n = p.stats.realMan = (p.stats.realMan | 0) + 1;
    if (p.stats.rbWon) { ev.push({ type: 'msg', pid: p.id, text: R().MAN.AFTER }); return; }
    ev.push({ type: 'realTalk', pid: p.id, who: 'man', seq: p.stats.rbSeen ? 'again' : 'trap', n: n });
    p.stats.rbSeen = 1;
  }

  /** Naïa, une fois l'histoire finie : elle parle du Réel (une seule fois par joueur). Renvoie true si elle a parlé. */
  function hint(state, p, ev, title) {
    if (p.stats.realHint || p.stats.realVisits) return false;
    p.stats.realHint = 1;
    ev.push({ type: 'say', pid: p.id, title: title || R().HINT_TITLE, text: R().HINT.join('\n\n') });
    return true;
  }

  I.real = { portal: portal, man: man, hint: hint };
})((window.Iles = window.Iles || {}));
