/*
 * Quêtes de l'histoire, vue pour le joueur (LECTURE SEULE : ne change jamais l'état, ne rien envoyer par le réseau).
 *   I.quest.view(state, p) -> { step, n, total, chapter, title, what, why, how[], hint, tasks[{t, done, n?, of?}], target, sig, done }
 *   target : { label, dist (cases), arrow (flèche), x, y, far } ; null quand il n'y a rien à montrer (étape sans lieu, scène en cours…).
 * Le texte est dans content/quest-data.js ; la logique des étapes reste dans systems/story.js (hôte). Ici on ne fait que LIRE la progression
 * (state.progress.flags.story) et l'inventaire du joueur, pour dire où il en est, ce qu'il manque et où aller.
 */
(function (I) {
  const TS = I.config.TILE, ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  const st = function (state) { const f = state && state.progress && state.progress.flags.story; return f && f.on ? f : null; };
  const worldOf = function (state, p) { return (state.worlds && state.worlds[p.dim]) || ((p.dim || state.dim) === state.dim ? state.world : null); };
  const count = function (p, id) { return p && p.inv ? p.inv.count(id) : 0; };
  const hasLike = function (p, prefix) { for (const sl of p.inv.slots) if (sl && sl.id.indexOf(prefix) === 0) return true; return false; };
  const hasDish = function (p, kind) { for (const sl of p.inv.slots) { const d = sl && I.cooking.dish(sl.id); if (d && (!kind || d.k === kind)) return true; } return false; };
  const arrow = function (dx, dy) { return ARROWS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]; };

  /** Où est-on : 'home' | 'lobby' | 'dim' (une dimension d'histoire ou au hasard) | 'other' (donjon, maison, Réel…). */
  function kindOf(dim) { return dim === 'home' ? 'home' : dim === 'lobby' ? 'lobby' : /^d:/.test(dim || '') ? 'dim' : 'other'; }

  function tasks(state, s, p) {
    const S = I.story, D = I.STORY, T = [], st0 = s.step;
    const yes = function (t, done, n, of) { T.push({ t: t, done: !!done, n: n, of: of }); };
    switch (st0) {
      case 'cook': yes('Un Livre de recettes dans ton sac', count(p, 'recipe_book') > 0 || (p.book && p.book.length > 0)); yes('Un plat préparé à la table de cuisine', p.book && p.book.length > 0); break;
      case 'drawing': yes('Examiner le dessin d’enfant', false); break;
      case 'portal':
        yes('Lire l’indice du portail (agir dessus)', s.seen && s.seen.portail_indice);
        for (const o of S.OFFER) { const given = s.keys.indexOf(o.k) >= 0; yes(o.label + ' : ' + o.txt + (given ? ' — donné' : ''), given, given ? o.n : Math.min(o.n, count(p, o.item)), o.n); }
        break;
      case 'hall': yes('Traverser le portail ancien', false); break;
      case 'forge': yes('Forger un objet à la Table du Forgeron', (p.stats.forged | 0) > 0); break;
      case 'press1': yes('Appuyer sur le bouton rouge', false); break;
      case 'verdanse': yes('Créatures battues', (s.vk | 0) >= S.KILLS, Math.min(S.KILLS, s.vk | 0), S.KILLS); break;
      case 'return1': case 'finale': yes('Revenir au Hall par le portail du monde', false); break;
      case 'routes': for (const g of S.FOUR) yes(D.DIMS[D.GUARD[g].seed].name + ' : ' + D.CH[g].full, s.relics.indexOf(g) >= 0); break;
      case 'obscurium': {
        const done = hasLike(p, 'obscurium_');
        for (const m of ['cobalt', 'mithril', 'adamantite']) yes('Minerai de ' + m, done || count(p, m + '_ore') >= 2, done ? 2 : Math.min(2, count(p, m + '_ore')), 2);
        yes('Mélanger à l’établi : minerai d’obscurium', done); break;
      }
      case 'thane': yes('Vaincre Thane, le Loup-Roi', s.relics.indexOf('thane') >= 0); break;
      case 'ardane': yes('Vaincre Ardane, la Cendrière', s.relics.indexOf('ardane') >= 0); break;
      case 'festin': yes('Une tarte dans ton sac', hasDish(p, 'tart')); yes('L’offrir au portail ultime', false); break;
    }
    return T;
  }

  /** Lieu à atteindre pour cette étape : { kind: 'home'|'lobby'|'dim', st: id de construction | ob: type d'objet | gate: true, label } ou null. */
  function goal(state, s, p) {
    const dimNow = p.dim || state.dim, here = kindOf(dimNow);
    switch (s.step) {
      case 'cook': return { kind: 'home', st: 'st_cook', label: 'Table de cuisine' };
      case 'drawing': return { kind: 'home', st: 'st_drawing', label: 'Dessin d’enfant' };
      case 'portal': case 'hall': return { kind: 'home', ob: 'portal', label: s.step === 'hall' ? 'Portail ancien (ouvert)' : 'Vieux portail' };
      case 'forge': return { kind: 'lobby', st: 'st_forge', label: 'Table du Forgeron' };
      case 'press1': return { kind: 'lobby', ob: 'red_button', label: 'Bouton rouge' };
      case 'verdanse': return dimNow === 'd:7101' ? null : { kind: 'lobby', ob: 'red_button', label: 'Bouton rouge' };
      case 'return1': case 'finale': return { kind: 'lobby', none: true };
      case 'routes': case 'thane': case 'ardane': {
        const want = I.story.destOptions(state).map(function (o) { return o.v; }), seed = /^d:/.test(dimNow) ? parseInt(dimNow.slice(2), 10) : 0;
        if (here === 'dim' && want.indexOf(seed) >= 0) return { kind: 'dim', gate: true, label: 'Entrée du donjon' };
        return { kind: 'lobby', ob: 'red_button', label: 'Bouton rouge (choisis un monde)' };
      }
      case 'festin': return { kind: 'lobby', ob: 'portal_ultimate', label: 'Portail ultime' };
    }
    return null;
  }

  function locate(state, p, g) {
    const w = worldOf(state, p); if (!w) return null;
    const dimNow = p.dim || state.dim, here = kindOf(dimNow);
    let o = null, label = g.label;
    const find = function (type) { return (w.objects || []).filter(function (x) { return x.type === type; })[0] || null; };
    if (here === g.kind || (g.kind === 'dim' && here === 'dim')) {
      if (g.gate) { if (!w.chunked || !w.D || !w.D.story) return null; const t = I.dimgen.storyGate(w.D); return { x: (t.x + 0.5) * TS, y: (t.y + 0.5) * TS, label: label }; }
      if (g.none) o = w.portalObj || find('dim_portal');
      o = o || (g.st ? w.byId.get(g.st) : g.ob ? find(g.ob) : null);
    } else if (here === 'home') { o = find('portal'); label = 'Vieux portail (vers le Hall)'; }
    else if (here === 'lobby') { o = find('return_pad'); label = 'Pad de retour (vers l’île)'; }
    else if (here === 'dim') { o = w.portalObj || w.byId.get('dimportal') || find('dim_portal'); label = 'Portail du monde (vers le Hall)'; }
    else return null;
    if (g.none && here === 'lobby') return null;
    return o ? { x: o.x, y: o.y, label: label } : null;
  }

  function view(state, p) {
    if (I.saga && I.saga.on(state)) return I.saga.view(state, p); // nouvelle histoire
    const s = st(state); if (!s || !p) return null;
    const Q = I.QUEST.Q[s.step], n = I.QUEST.ORDER.indexOf(s.step), ch = I.QUEST.CHAPTERS.filter(function (c) { return c.steps.indexOf(s.step) >= 0; })[0];
    if (!Q) return { step: s.step, done: s.step === 'free' || s.step === 'end', sig: s.step };
    const T = tasks(state, s, p), g = goal(state, s, p);
    let target = null;
    if (g) { const t = locate(state, p, g); if (t) { const dx = t.x - p.x, dy = t.y - p.y; target = { label: t.label, x: t.x, y: t.y, dist: Math.round(Math.hypot(dx, dy) / TS), arrow: arrow(dx, dy) }; } }
    return {
      step: s.step, n: n + 1, total: I.QUEST.ORDER.length, chapter: ch ? ch.name : '', title: Q.title, what: Q.what, why: Q.why, how: Q.how, hint: Q.hint,
      tasks: T, target: target, done: false, sig: s.step + '|' + T.map(function (x) { return (x.done ? 1 : 0) + ':' + (x.n | 0); }).join(','),
    };
  }
  I.quest = { view: view, arrow: arrow, kindOf: kindOf };
})((window.Iles = window.Iles || {}));
