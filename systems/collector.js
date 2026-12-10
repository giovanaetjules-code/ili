/*
 * La Galerie du Collectionneur (côté jeu) : entrer avec la clé en main devant le vieux portail, en sortir par le Terrier, examiner un socle,
 * parler au Collectionneur. Le suivi (objets « présentés ») est l'onglet Collection : p.stats.seen. Tout se passe côté hôte (événements 'say' / 'msg').
 */
(function (I) {
  const K = function () { return I.COLLECTOR; };
  const say = function (ev, p, title, text) { ev.push({ type: 'say', pid: p.id, title: title, text: text }); };

  /** Combien d'objets de la galerie le joueur possède-t-il (présents dans sa Collection) ? { n, total, missing: [ids] } */
  function progress(p) {
    const seen = (p.stats && p.stats.seen) || {}, all = I.collectorgen.catalog().all, missing = [];
    for (const id of all) if (!seen[id]) missing.push(id);
    return { n: all.length - missing.length, total: all.length, missing: missing };
  }
  /** Les 17 super-coffres (sans couleur + 16 couleurs) sont-ils dans la Collection ? Renvoie le nombre vu (0 à 17). */
  function chestCount(p) {
    const seen = (p.stats && p.stats.seen) || {}; let n = seen.super_chest ? 1 : 0;
    for (const c of I.COLORS) if (seen['super_chest~' + c.id]) n++;
    return n;
  }

  /** E sur le vieux portail, clé en main : on part pour la Galerie (depuis l'île de départ). Renvoie true si l'action est prise en charge. */
  function portal(state, p, ev) {
    if ((p.dim || state.dim) !== 'home') return false;
    const sl = p.inv.slots[p.sel];
    if (!sl || sl.id !== K().ITEM) return false;
    p.stats.collVisits = (p.stats.collVisits | 0) + 1;
    say(ev, p, 'Clé du collectionneur', K().ENTER);
    I.dimension.go(state, p, 'collector', ev);
    return true;
  }
  /** E sur le Terrier : retour sur l'île. */
  function exit(state, p, ev) {
    ev.push({ type: 'msg', pid: p.id, text: K().BACK });
    I.dimension.go(state, p, 'home', ev);
  }
  /** E sur un socle. */
  function exhibit(state, p, o, ev) {
    const id = o.item, it = I.ITEMS[id]; if (!it) return;
    if (p.stats.seen && p.stats.seen[id]) say(ev, p, it.name, it.desc);
    else say(ev, p, '▒▒▒ ???', K().MISSING);
  }
  /** E sur le Collectionneur. */
  function man(state, p, ev) {
    const pr = progress(p), t = K(), first = !p.stats.collMet;
    p.stats.collMet = (p.stats.collMet | 0) + 1;
    if (!pr.missing.length) { p.stats.collFull = 1; say(ev, p, 'Le Collectionneur', t.FULL); return; }
    const fill = function (s) { return s.replace('{n}', pr.missing.length).replace('{s}', pr.missing.length > 1 ? 's' : '').replace('{total}', pr.total).replace('{have}', pr.n).replace('{missing}', pr.missing.length); };
    let txt = first ? t.INTRO + '\n\n' : '';
    txt += fill(t.SOME[(p.stats.collMet | 0) % t.SOME.length]);
    if (!first) { const m = I.ITEMS[pr.missing[Math.floor(Math.random() * pr.missing.length)]]; txt += '\n\n' + t.HINT.replace('{name}', m.name); }
    say(ev, p, 'Le Collectionneur', txt);
  }

  /** Caméra : près de l'estrade, elle regarde plus haut pour qu'on voie le Collectionneur en entier (il fait quatre fois la taille du joueur). Renvoie des pixels vers le haut. */
  function look(world, p) {
    if (!world || !world.collector || !p) return 0;
    const m = world.byId.get('collector'); if (!m) return 0;
    return Math.round(70 * Math.max(0, Math.min(1, (m.y + 170 - p.y) / 110)));
  }

  I.collector = { look: look, portal: portal, exit: exit, exhibit: exhibit, man: man, progress: progress, chestCount: chestCount };
})((window.Iles = window.Iles || {}));
