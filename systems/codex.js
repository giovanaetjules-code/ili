/*
 * CODEX & SUCCÈS : suivi de ce que chaque joueur a vu et fait (dans p.stats, donc sauvegardé et synchronisé), et liste des succès.
 *   p.stats.seen  : objets découverts { id: 1 } (tout ce qui est passé par le sac)
 *   p.stats.cdx   : { k: kills, h: monstres, m: { 'graine:espèce:h|p': [graine, espèce, hostile, nombre] } }   (bestiaire)
 *   p.stats.ev    : compteurs d'événements { craft, enchant, houseDone, eat, sleep, faint, plant, bossDie, learn }
 *   p.stats.ach   : succès obtenus { id: jour }          p.stats.title : dernier titre gagné      p.stats.town : a visité La Ville
 * L'hôte fait tout (tick chaque seconde) ; l'événement { type:'ach', pid, id } affiche la bannière chez le joueur concerné.
 */
(function (I) {
  const COUNT = { craft: 1, enchant: 1, houseDone: 1, eat: 1, sleep: 1, faint: 1, plant: 1, bossDie: 1, learn: 1, tamed: 1 };
  const CATS = ['Survie', 'Artisanat', 'Combat', 'Exploration', 'Collection', 'La Ville', 'Compagnons', 'Pêche', 'Mer'];

  // [id, catégorie, nom, description (avec le nombre), statistique, objectif, récompense [[objet, nb]...], titre]
  const A = [
    ['bucheron', 0, 'Bûcheron', 'Abats des arbres', 'trees', 10, [['rope', 2]], 'Bûcheron'],
    ['forestier', 0, 'Forestier', 'Abats des arbres', 'trees', 100, [['iron_bar', 2]], 'Forestier'],
    ['cailloux', 0, 'Casseur de cailloux', 'Brise des rochers', 'rocks', 10, [['stone', 10]]],
    ['mineur', 0, 'Mineur', 'Extrais du minerai', 'ores', 15, [['gold_bar', 1]], 'Mineur'],
    ['eclats', 0, 'Chasseur d’éclats', 'Récolte des cristaux', 'crystals', 5, [['silver_bar', 2]]],
    ['fleuriste', 0, 'Fleuriste', 'Cueille des fleurs', 'flowers', 20, [['berries', 6]]],
    ['pouce', 0, 'Main verte', 'Plante des graines', 'plants', 10, [['fiber', 12]], 'Jardinier'],
    ['nuit', 0, 'Première nuit', 'Dors dans un lit', 'slept', 1, [['torch', 3]]],
    ['marmotte', 0, 'Marmotte', 'Dors dans un lit', 'slept', 10, [['silver_bar', 1]]],
    ['gourmand', 0, 'Gourmand', 'Mange des aliments', 'ate', 20, [['meat', 2]]],
    ['semaine', 0, 'Une semaine !', 'Atteins le jour', 'days', 7, [['rope', 2]]],
    ['mois', 0, 'Vieux loup des îles', 'Atteins le jour', 'days', 30, [['gold_bar', 2]], 'Vieux loup'],
    ['chef', 1, 'Cuistot', 'Cuisine des plats', 'cooked', 5, [['mushroom', 4]]],
    ['grandchef', 1, 'Grand chef', 'Cuisine des plats', 'cooked', 30, [['gold_bar', 1]], 'Grand chef'],
    ['artisan', 1, 'Artisan', 'Fabrique des objets', 'crafted', 10, [['plank', 10]]],
    ['maitreart', 1, 'Maître artisan', 'Fabrique des objets', 'crafted', 60, [['iron_bar', 2]], 'Maître artisan'],
    ['forgeron', 1, 'Apprenti forgeron', 'Forge des armes', 'forged', 1, [['copper_bar', 2]]],
    ['maitref', 1, 'Maître forgeron', 'Forge des armes', 'forged', 10, [['gold_bar', 2]], 'Maître forgeron'],
    ['enchanteur', 1, 'Enchanteur', 'Enchante des armes', 'enchants', 1, [['crystal', 2]], 'Enchanteur'],
    ['proprio', 1, 'Propriétaire', 'Termine une maison', 'houses', 1, [['plank', 12], ['rope', 2]], 'Propriétaire'],
    ['chasse', 2, 'Première chasse', 'Vaincs des créatures', 'kills', 1, [['berries', 4]]],
    ['chasseur', 2, 'Chasseur', 'Vaincs des créatures', 'kills', 50, [['iron_bar', 2]], 'Chasseur'],
    ['flau', 2, 'Fléau des dimensions', 'Vaincs des créatures', 'kills', 300, [['gold_bar', 3]], 'Fléau'],
    ['gardien', 2, 'Tueur de gardien', 'Vaincs des gardiens de donjon', 'bosses', 1, [['silver_bar', 2]], 'Tueur de gardien'],
    ['gardiens', 2, 'Chasseur de gardiens', 'Vaincs des gardiens de donjon', 'bosses', 5, [['gold_bar', 3]], 'Chasseur de gardiens'],
    ['k0', 2, 'Ça arrive à tout le monde', 'Perds connaissance', 'faints', 1, [['berries', 6]]],
    ['voyageur', 3, 'Voyageur', 'Visite des dimensions', 'dims', 1, [['torch', 4]]],
    ['globe', 3, 'Globe-trotter', 'Visite des dimensions', 'dims', 5, [['silver_bar', 2]], 'Globe-trotter'],
    ['carto', 3, 'Cartographe infini', 'Visite des dimensions', 'dims', 15, [['gold_bar', 3]], 'Cartographe'],
    ['natura', 3, 'Naturaliste', 'Croise des espèces différentes', 'species', 5, [['fiber', 10]]],
    ['zoo', 3, 'Zoologue', 'Croise des espèces différentes', 'species', 25, [['gold_bar', 2]], 'Zoologue'],
    ['peche1', 7, 'Première prise', 'Pêche des poissons', 'fished', 1, [['rope', 2]]],
    ['peche2', 7, 'Pêcheur du dimanche', 'Pêche des poissons', 'fished', 20, [['plank', 6]]],
    ['peche3', 7, 'Pêcheur', 'Pêche des poissons', 'fished', 100, [['silver_bar', 2]], 'Pêcheur'],
    ['ichtyo1', 7, 'Curieux des eaux', 'Pêche des espèces différentes', 'fishsp', 5, [['fiber', 8]]],
    ['ichtyo2', 7, 'Ichtyologue', 'Pêche des espèces différentes', 'fishsp', 20, [['gold_bar', 1]], 'Ichtyologue'],
    ['ichtyo3', 7, 'Maître des eaux', 'Pêche des espèces différentes', 'fishsp', 50, [['gold_bar', 3]], 'Maître des eaux'],
    ['nav1', 8, 'Pied marin', 'Monte à bord d’un bateau', 'boarded', 1, [['rope', 2]]],
    ['nav2', 8, 'Matelot', 'Navigue (en cases)', 'sailed', 300, [['fiber', 10]]],
    ['nav3', 8, 'Marin', 'Navigue (en cases)', 'sailed', 2000, [['gold_bar', 1]], 'Marin'],
    ['isl1', 8, 'Terre en vue !', 'Découvre des îles à pied', 'isles', 3, [['plank', 6]]],
    ['isl2', 8, 'Explorateur', 'Découvre des îles à pied', 'isles', 8, [['silver_bar', 2]], 'Explorateur'],
    ['isl3', 8, 'Cartographe des mers', 'Découvre les 14 îles de l’archipel', 'isles', 14, [['gold_bar', 3], ['crystal', 2]], 'Cartographe des mers'],
    ['capit', 8, 'Capitaine', 'Construis un voilier', 'sailboat', 1, [['gold_bar', 1]], 'Capitaine'],
    ['storm', 8, 'Loup de mer', 'Reste en pleine tempête (en secondes)', 'stormT', 40, [['gold_bar', 1]], 'Loup de mer'],
    ['pechleg', 7, 'Prise légendaire', 'Pêche des poissons légendaires', 'fishleg', 1, [['gold_bar', 2], ['crystal', 2]], 'Pêcheur de légendes'],
    ['coffres', 4, 'Collectionneur de coffres', 'Possède les super-coffres de chaque couleur (et celui sans couleur)', 'superc', 17, [['collector_key', 1]], 'Collectionneur de coffres'],
    ['collec1', 4, 'Collectionneur', 'Découvre des objets', 'seen', 25, [['stick', 10]]],
    ['collec2', 4, 'Grand collectionneur', 'Découvre des objets', 'seen', 60, [['silver_bar', 2]]],
    ['collec3', 4, 'Encyclopédiste', 'Découvre des objets', 'seen', 100, [['gold_bar', 3]], 'Encyclopédiste'],
    ['recettes1', 4, 'Curieux', 'Apprends des recettes', 'recipes', 10, [['fiber', 8]]],
    ['recettes2', 4, 'Rat de bibliothèque', 'Apprends des recettes', 'recipes', 30, [['silver_bar', 2]]],
    ['ami', 6, 'Meilleur ami', 'Apprivoise des créatures', 'tamed', 1, [['berries', 6]], 'Ami des bêtes'],
    ['trio', 6, 'Trio de choc', 'Aie en même temps des compagnons', 'pets', 3, [['silver_bar', 2]], 'Dresseur'],
    ['dresseur', 6, 'Maître des bêtes', 'Apprivoise des créatures', 'tamed', 8, [['gold_bar', 3]], 'Maître des bêtes'],
    ['eleveur', 6, 'Éleveur', 'Installe des compagnons à l’étable', 'barned', 1, [['hay', 6]], 'Éleveur'],
    ['ferme1', 6, 'Œufs du matin', 'Récupère des produits de l’étable', 'farmed', 20, [['silver_bar', 1]]],
    ['ferme2', 6, 'Grande ferme', 'Récupère des produits de l’étable', 'farmed', 100, [['gold_bar', 2]], 'Fermier'],
    ['engrais', 6, 'Main verte', 'Fertilise des cultures avec du fumier', 'fertilized', 10, [['silver_bar', 1]]],
    ['cosmos1', 3, 'Ciel en fête', 'Assiste à un événement cosmique dans une dimension', 'cosmic', 1, [['silver_bar', 1]]],
    ['cosmos2', 3, 'Observateur du cosmos', 'Assiste à 5 événements cosmiques', 'cosmic', 5, [['gold_bar', 1]], 'Astronome'],
    ['natdim', 3, 'Comme à la maison', 'Visite une dimension aux couleurs naturelles', 'natvisit', 1, [['silver_bar', 1]]],
    ['ville0', 5, 'Bienvenue en ville', 'Visite La Ville', 'town', 1, [['plank', 6]]],
    ['contact', 5, 'Bonjour !', 'Parle à des habitants', 'met', 1, [['berries', 4]]],
    ['tous', 5, 'Tout le monde', 'Rencontre les 16 habitants', 'met', 16, [['silver_bar', 2]], 'Ami de tous'],
    ['client', 5, 'Bon client', 'Fais des échanges chez les marchands', 'trades', 5, [['silver_bar', 1]]],
    ['negociant', 5, 'Négociant', 'Fais des échanges chez les marchands', 'trades', 25, [['gold_bar', 1]], 'Négociant'],
    ['voisin', 5, 'Bon voisin', 'Réponds à des demandes', 'helped', 1, [['rope', 1]]],
    ['hab', 5, 'Habitant', 'Atteins la réputation', 'rep', 4, [['silver_bar', 1]], 'Habitant'],
    ['notable', 5, 'Notable', 'Atteins la réputation', 'rep', 25, [['gold_bar', 2]], 'Notable'],
    ['legende', 5, 'Légende vivante', 'Atteins la réputation', 'rep', 70, [['gold_bar', 5], ['crystal', 5]], 'Légende vivante'],
  ].map(function (a) { return { id: a[0], cat: a[1], name: a[2], desc: a[3], key: a[4], goal: a[5], reward: a[6], title: a[7] || null }; });
  const BY = {}; A.forEach(function (a) { BY[a.id] = a; });

  const sum = function (st, re) { let n = 0; for (const k in st) if (re.test(k) && typeof st[k] === 'number') n += st[k]; return n; };

  /** Toutes les statistiques utilisées par les succès, calculées depuis p.stats et l'état du monde. */
  function stats(state, p) {
    const st = p.stats, ev = st.ev || {}, cdx = st.cdx || {};
    return {
      trees: sum(st, /^tree_/), rocks: (st.rock | 0) + sum(st, /^rock_|^boulder/), ores: sum(st, /^ore_/), crystals: st.crystal | 0, flowers: sum(st, /^flower_/),
      plants: ev.plant | 0, slept: ev.sleep | 0, ate: ev.eat | 0, faints: ev.faint | 0, days: I.timeutil.day(state.time.minutes), cooked: st.cooked | 0,
      crafted: ev.craft | 0, forged: st.forged | 0, enchants: ev.enchant | 0, houses: ev.houseDone | 0, kills: cdx.k | 0, bosses: ev.bossDie | 0,
      dims: ((state.progress && state.progress.flags && state.progress.flags.dimLog) || []).length, species: Object.keys(cdx.m || {}).length,
      seen: Object.keys(st.seen || {}).length, superc: I.collector ? I.collector.chestCount(p) : 0, recipes: (p.book || []).length, town: st.town ? 1 : 0, met: Object.keys(st.met || {}).filter(function (id) { const v = I.town && I.town.BY[id]; return !v || !v.hero; }).length, // les 16 habitants ; les héros de l'histoire sont en plus
      boarded: st.boarded | 0, sailed: st.sailed | 0, isles: I.islandsOf(p).filter(function (d) { return !d.start; }).length, sailboat: st.built_sailboat | 0, stormT: Math.floor(st.stormT || 0), fished: st.fished | 0, fishsp: st.fishsp | 0, fishleg: st.fishleg | 0, helped: st.vqn | 0, trades: st.trades | 0, rep: st.rep | 0, tamed: ev.tamed | 0, pets: I.pets.list(p).length, barned: st.barned | 0, cosmic: st.cosmic | 0, natvisit: st.natvisit | 0, farmed: st.farmed | 0, fertilized: st.fertilized | 0,
    };
  }

  function hasRoom(p, reward) { return reward.every(function (r) { return p.inv.canAdd(r[0]); }); }

  let acc = 0;
  /** Une fois par seconde, pour chaque joueur : découvertes, visite de la ville, succès. */
  function tick(state, dt, ev) {
    acc += dt; if (acc < 1) return; acc = 0;
    for (const id in state.players) {
      const p = state.players[id]; if (!p || p.away || !p.stats) continue;
      const st = p.stats, seen = st.seen && typeof st.seen === 'object' ? st.seen : (st.seen = {});
      for (const s of p.inv.slots) if (s && !seen[s.id] && !/^(wp|fs):/.test(s.id) && I.ITEMS[s.id]) seen[s.id] = 1;
      if (!st.town && (p.dim || 'home') === 'home' && Math.hypot(p.x / 16 - I.town.CX, p.y / 16 - I.town.CY) < 24) st.town = 1;
      const got = st.ach && typeof st.ach === 'object' ? st.ach : (st.ach = {}), S = stats(state, p);
      for (const a of A) {
        if (got[a.id] || S[a.key] < a.goal || !hasRoom(p, a.reward)) continue;
        got[a.id] = S.days;
        for (const r of a.reward) p.inv.add(r[0], r[1]);
        if (a.title) st.title = a.title;
        ev.push({ type: 'ach', pid: p.id, id: a.id });
      }
    }
  }

  /** Compte les événements du pas qui vient d'avoir lieu (à partir de l'indice n0) pour les joueurs concernés. */
  function events(state, evs, n0) {
    for (let i = n0; i < evs.length; i++) {
      const e = evs[i], p = e.pid && state.players[e.pid]; if (!p || !p.stats) continue;
      const st = p.stats;
      if (COUNT[e.type]) { const c = st.ev && typeof st.ev === 'object' ? st.ev : (st.ev = {}); c[e.type] = (c[e.type] | 0) + 1; }
      else if (e.type === 'cDie') {
        const c = st.cdx && typeof st.cdx === 'object' ? st.cdx : (st.cdx = { k: 0, h: 0, m: {} });
        c.k = (c.k | 0) + 1; if (e.hostile) c.h = (c.h | 0) + 1;
        if (e.seed !== undefined && e.sp !== undefined) { const k = e.seed + ':' + e.sp + ':' + (e.hostile ? 'h' : 'p'), m = c.m || (c.m = {}); (m[k] || (m[k] = [e.seed, e.sp, e.hostile ? 1 : 0, 0]))[3]++; }
      }
    }
  }

  I.codex = { ACH: A, BY: BY, CATS: CATS, stats: stats, tick: tick, events: events };
})((window.Iles = window.Iles || {}));
