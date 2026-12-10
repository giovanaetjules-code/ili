/*
 * Encyclopédie — « Guide du jeu » et page Poissons. Mêmes écran et onglets que le Codex (ui/codex-ui.js, touche K) : tout est au même endroit,
 * le carnet du joueur (succès, collection, bestiaire…) et les pages d'explication. Lecture seule ; chaque page est GÉNÉRÉE depuis les données du jeu
 * (matériaux de la forge, armures, pierres d'enchantement, recettes, cuisine, maisons, poissons) : ajouter un matériau l'ajoute ici tout seul.
 * Les objets rares ou secrets restent « ??? » tant que le joueur ne les a pas vus (p.stats.seen).
 */
(function (I) {
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const CX = I.CodexUI;
  const PART = { handle: 'poignée', mid: 'milieu', blade: 'lame', head: 'tête' };
  const CATS = [['wood', 'Bois'], ['binding', 'Liens'], ['mineral', 'Pierres'], ['gem', 'Cristaux'], ['metal', 'Métaux (lingots)'], ['ore', 'Minerais bruts']];
  const STATION = { hand: 'À la main (touche C)', bench: 'À l’établi', house: 'À la Table de maison' };

  const ic = function (S, id, cls) { const u = S.iconURL[id]; return u ? '<img class="' + (cls || 'cx-ic') + '" src="' + u + '" alt="">' : ''; };
  const bar = function (v, max, col) { return '<div class="cx-b2"><i style="width:' + Math.round(100 * Math.max(0, Math.min(1, v / max))) + '%' + (col ? ';background:' + col : '') + '"></i></div>'; };
  const sec = function (t, body) { return '<div class="cx-cat">' + t + '</div>' + body; };
  const para = function (t) { return '<p class="cx-p">' + t + '</p>'; };

  Object.assign(CX, {
    // ---------- Quête en cours (histoire) ----------
    r_qst: function (st, p) {
      const sg = !!(I.saga && I.saga.on(st)), v = I.quest.view(st, p), Q = sg ? { ORDER: I.SAGA.STEPS, CHAPTERS: I.SAGA.CHAPTERS, Q: I.SAGA.Q } : I.QUEST, k = function (t) { return I.questKeys(t, false); };
      if (sg && (!v || v.done)) { this.body.innerHTML = para(v && v.step === 'create' ? 'Ton aventure commence : crée ton héros.' : 'Ton frère te parle, tu reprends tes esprits… Ta première quête arrive dans un instant.'); return; }
      if (!sg && (!st.progress.flags.story || !st.progress.flags.story.on)) { this.body.innerHTML = para('Pas d’histoire en cours : ce monde est en mode libre. Les quêtes n’existent que dans une partie en <b>mode histoire</b>.'); return; }
      if (!v || v.done) { this.body.innerHTML = para('L’histoire est terminée. Le monde est à toi.'); return; }
      let h = '<div class="cx-cat">' + esc(v.chapter) + ' · quête ' + v.n + ' / ' + v.total + '</div><p class="cx-p"><b>' + esc(v.title) + '</b></p>' + para(k(esc(v.what)));
      h += sec('À faire', '<ul class="cx-ul">' + v.tasks.map(function (x) { return '<li>' + (x.done ? '✓ ' : '') + esc(x.t) + (x.of && !x.done ? ' (' + x.n + '/' + x.of + ')' : '') + '</li>'; }).join('') + '</ul>');
      if (v.target) h += sec('Où aller', para('<b>' + esc(v.target.label) + '</b> — ' + v.target.arrow + ' ' + (v.target.dist <= 2 ? 'tout près' : v.target.dist + ' cases') + '. La flèche de la carte de quête (en haut à gauche) te l’indique en direct.'));
      h += sec('Comment faire', '<ul class="cx-ul">' + v.how.map(function (t) { return '<li>' + k(t) + '</li>'; }).join('') + '</ul>');
      h += sec('Pourquoi', para(esc(v.why))) + sec('Astuce', para(k(esc(v.hint))));
      const cur = Q.ORDER.indexOf(v.step);
      h += sec('Le fil de l’histoire', Q.CHAPTERS.filter(function (c) { return Q.ORDER.indexOf(c.steps[0]) <= cur; }).map(function (c) {
        return '<div class="cx-r"><b>' + esc(c.name) + '</b><br>' + c.steps.map(function (id) { const i = Q.ORDER.indexOf(id); return (i < cur ? '✓ ' : i === cur ? '➜ ' : '· ') + (i <= cur ? esc((Q.Q[id] && Q.Q[id].title) || (id === 'create' ? 'Créer ton héros' : 'Le réveil')) : '???'); }).join('<br>') + '</div>';
      }).join(''));
      this.body.innerHTML = h;
    },

    // ---------- Premiers pas ----------
    r_gstart: function () {
      this.body.innerHTML = para('Bienvenue sur ton île ! Ici tout est expliqué ; les pages « Guide du jeu » sont toujours complètes, celles de « Mon carnet » se remplissent au fil de ta partie.') +
        sec('Commandes', '<ul class="cx-ul"><li><b>ZQSD / flèches</b> : bouger · <b>Espace</b> : dash · <b>clic gauche</b> : utiliser l’outil, poser, lancer la canne · <b>clic droit</b> : retirer, manger</li>' +
          '<li><b>F</b> : interagir (récolter, parler, ouvrir) · <b>E</b> : inventaire · <b>C</b> : artisanat à la main · <b>M</b> : carte · <b>K</b> : cette encyclopédie · <b>Échap</b> : pause</li>' +
          '<li><b>1 à 8</b> ou molette : barre rapide · <b>R / F / V</b> : capacités de l’arme forgée</li></ul>') +
        sec('Pour bien commencer', '<ol class="cx-ul"><li>Abats des arbres et casse des rochers avec ta hache et ta pioche ; fabrique des planches, de la corde, puis un <b>établi</b>.</li>' +
          '<li>À l’établi : coffre, four, <b>Table du Forgeron</b>, <b>Table de maison</b>, tables de cuisine… (voir « Fabrication »).</li>' +
          '<li>Cuis, plante, pêche : la faim baisse avec le temps.</li><li>Va voir <b>La Ville</b> (la grande île) : les habitants, les marchands, les demandes.</li><li>Le portail mène à des dimensions infinies : minerais rares, créatures, donjons.</li></ol>') +
        sec('Les pages du guide', '<ul class="cx-ul"><li><b>Fabrication</b> : toutes les recettes, avec la table qu’il faut · <b>Forge et matériaux</b> : ce que chaque matériau apporte à une arme · <b>Armures</b> · <b>Enchantements</b> · <b>Cuisine</b> · <b>Maisons</b> · <b>Pêche</b></li></ul>');
    },

    // ---------- Fabrication (recettes) ----------
    r_gcraft: function (st, p) {
      this.q = this.q || '';
      this.body.innerHTML = para('Toutes les recettes du jeu. Celles que tu n’as pas encore apprises sont cachées (« ??? ») : un indice dit comment les débloquer.') +
        '<input id="cx-search" class="cx-search" type="search" placeholder="Chercher un objet…" value="' + esc(this.q) + '"><div id="cx-dyn"></div>';
      const inp = document.getElementById('cx-search');
      inp.addEventListener('input', () => { this.q = inp.value; this.fillCraft(); });
      this.fillCraft();
    },
    fillCraft: function () {
      const st = this.game.state, p = this.game.local, S = this.S, C = I.crafting, q = (this.q || '').trim().toLowerCase(), by = {};
      for (const r of C.RECIPES) {
        if (!r.out || !I.ITEMS[r.out.id]) continue;
        const known = C.isKnown(st, r), nm = C.nameOf(r);
        if (q && !(known && nm.toLowerCase().indexOf(q) >= 0)) continue;
        (by[r.station] = by[r.station] || []).push({ r: r, known: known, nm: nm });
      }
      let h = '';
      Object.keys(by).sort(function (a, b) { return ['hand', 'bench', 'house'].indexOf(a) - ['hand', 'bench', 'house'].indexOf(b); }).forEach(function (stn) {
        h += '<div class="cx-cat">' + (STATION[stn] || esc(stn)) + '</div><div class="cx-rec">';
        by[stn].forEach(function (e) {
          const r = e.r;
          if (!e.known) { h += '<div class="cx-r unk" data-d="<b>???</b> — ' + esc((r.learn && r.learn.hint) || 'Recette à découvrir.') + '"><span class="cx-rq">?</span><b>???</b><small>' + esc((r.learn && r.learn.hint) || '') + '</small></div>'; return; }
          h += '<div class="cx-r" data-d="' + esc('<b>' + e.nm + '</b> — ' + C.descOf(r)) + '">' + ic(S, C.iconOf(r)) + '<div class="cx-rn"><b>' + esc(e.nm) + (r.out.qty > 1 ? ' ×' + r.out.qty : '') + '</b><span>' +
            r.ins.map(function (g) { return ic(S, g[0], 'cx-ic s') + '×' + g[1]; }).join(' ') + '</span></div></div>';
        });
        h += '</div>';
      });
      document.getElementById('cx-dyn').innerHTML = h || '<div class="cx-empty">Aucune recette ne correspond.</div>';
    },

    // ---------- Forge et matériaux ----------
    r_gforge: function (st, p) {
      const F = I.FORGE, S = this.S, seen = p.stats.seen || {}, M = F.MAT;
      let h = para('À la <b>Table du Forgeron</b>, tu choisis un modèle d’arme puis trois matériaux : un pour chaque partie. Chaque matériau a des qualités ; l’arme en fait la moyenne, partie par partie. ' +
        '<b>Puissance</b> : fait les dégâts (la lame ou la tête comptent le plus). <b>Dureté</b> et <b>solidité</b> : donnent la durabilité. <b>Poids</b> : alourdit et ralentit. <b>Rareté</b> : fixe la rareté de l’arme. Les matériaux gardent leur couleur : « fer bleu » reste du fer.');
      h += sec('Modèles d’armes', '<div class="cx-rec">' + F.MODEL_ORDER.map(function (k) {
        const m = F.MODELS[k], t = F.TYPES[m.type];
        return '<div class="cx-r wide">' + ic(S, 'wp:' + k + ':' + (k === 'spear' || k === 'axe' || k === 'mace' ? 'wood,wood,iron_bar' : 'wood,iron_bar,iron_bar'), 'cx-ic') + '<div class="cx-rn"><b>' + esc(m.name) + '</b><span>' + esc(m.desc) + ' Vitesse de base ' + t.spd + '/s · dégâts ×' + t.dmg + '</span><span>' +
          m.slots.map(function (s, i) { return (i + 1) + '. ' + esc(s.label); }).join(' · ') + '</span></div></div>';
      }).join('') + '</div>');
      CATS.forEach(function (c) {
        const ids = Object.keys(M).filter(function (id) { return M[id] && M[id].cat === c[0] && F.CATEGORIES[c[0]] && M[id].atk !== undefined && I.ITEMS[id]; });
        if (!ids.length) return;
        h += '<div class="cx-cat">' + c[1] + '</div><table class="cx-tbl"><tr><th></th><th>Matériau</th><th>Puissance</th><th>Dureté</th><th>Solidité</th><th>Poids</th><th>Rareté</th><th>Utilisable pour</th><th>Particularité</th></tr>';
        ids.forEach(function (id) {
          const m = M[id], known = !!seen[id] || m.rar < 2.5;
          if (!known) { h += '<tr class="unk"><td>' + ic(S, id) + '</td><td>???</td><td colspan="7">Pas encore découvert.</td></tr>'; return; }
          const fx = m.fx ? Object.keys(m.fx).map(function (k) { return '+' + Math.round(m.fx[k] * 100) + ' % ' + ({ dmg: 'dégâts', dur: 'durabilité', spd: 'vitesse' }[k] || k); }).join(', ') : '';
          h += '<tr><td>' + ic(S, id) + '</td><td><b>' + esc(I.ITEMS[id].name) + '</b></td><td>' + bar(m.atk, 9, '#e8574a') + '<small>' + m.atk + '</small></td><td>' + bar(m.res, 9, '#6fb5ff') + '<small>' + m.res + '</small></td><td>' + bar(m.sol, 9, '#8fd18f') + '<small>' + m.sol + '</small></td><td><small>' + m.wt + '</small></td>' +
            '<td><small>' + m.rar + '</small></td><td><small>' + (F.PARTS[m.kind] || []).map(function (k) { return PART[k]; }).join(', ') + '</small></td><td><small>' + esc([m.tag, fx].filter(Boolean).join(' · ')) + '</small></td></tr>';
        });
        h += '</table>';
      });
      h += sec('Rareté des armes', '<div class="cx-rec">' + F.RARITY.map(function (r, i) { return '<div class="cx-r"><span class="cx-dot" style="background:' + r[2] + '"></span><b>' + r[1] + '</b><small>' + (i ? 'à partir de ' + F.RARITY[i - 1][0] : 'moins de ' + r[0]) + '</small></div>'; }).join('') + '</div>' +
        para('Plantes, nourriture, combustibles et divers sont refusés par la forge. Les minerais bruts sont trop friables pour une lame : fonds-les au four d’abord.'));
      this.body.innerHTML = h;
    },

    // ---------- Armures ----------
    r_garm: function (st, p) {
      const A = I.ARMOR, S = this.S, seen = p.stats.seen || {};
      let h = para('Quatre pièces : casque, plastron, jambières, bottes, à l’établi. Chaque matériau donne des <b>points de protection</b> pour un ensemble complet, répartis entre les pièces. Protection totale = somme des pièces portées, convertie en réduction des dégâts : <b>total / (total + 15)</b>, 75 % au maximum. Les pièces en métal demandent des lingots et une corde.');
      h += sec('Pièces', '<div class="cx-rec">' + A.PIECE_ORDER.map(function (k) { const pc = A.PIECES[k]; return '<div class="cx-r"><div class="cx-rn"><b>' + pc.name + '</b><span>' + Math.round(pc.share * 100) + ' % des points · ' + pc.bars + ' lingots · ' + pc.rope + ' corde</span></div></div>'; }).join('') + '</div>');
      h += sec('Matériaux', '<table class="cx-tbl"><tr><th></th><th>Matériau</th><th>Points (ensemble)</th><th>Réduction des dégâts</th><th>Pièces</th></tr>' + A.MAT_ORDER.map(function (k) {
        const m = A.MATS[k], known = !m.hid || !!seen[m.bar];
        if (!known) return '<tr class="unk"><td>' + ic(S, 'iron_bar') + '</td><td>???</td><td colspan="3">Pas encore découvert.</td></tr>';
        const red = Math.min(75, Math.round(100 * m.ap / (m.ap + 15)));
        return '<tr><td>' + (m.bar ? ic(S, m.bar) : ic(S, 'rope')) + '</td><td><b>' + esc(m.name) + '</b></td><td>' + bar(m.ap, 14, '#6fb5ff') + '<small>' + m.ap + '</small></td><td><small>' + red + ' %</small></td><td><small>' + A.PIECE_ORDER.map(function (pk) { return Math.max(1, Math.round(m.ap * A.PIECES[pk].share)); }).join(' / ') + '</small></td></tr>';
      }).join('') + '</table>');
      this.body.innerHTML = h;
    },

    // ---------- Enchantements ----------
    r_gench: function (st, p) {
      const E = I.ENCH, S = this.S;
      let h = para('À la <b>Table d’enchantement</b>, pose jusqu’à <b>' + E.MAX_SLOTS + ' pierres</b> sur une arme forgée : elle gagne des dégâts (+12 % par pierre simple, +35 % par pierre double) et se colore. La <b>Table de désenchantement</b> rend l’arme de base et les pierres. Les pierres simples tombent, rarement, sur les élites de l’élément correspondant ; les doubles sont réservées aux gardiens de donjon.');
      h += sec('Éléments', '<div class="cx-rec">' + E.ELEM_ORDER.map(function (k) { const e = E.ELEM[k]; return '<div class="cx-r wide"><span class="cx-dot" style="background:' + e.col + '"></span><div class="cx-rn"><b style="color:' + e.col + '">' + e.name + '</b><span>' + esc(e.note) + '</span></div></div>'; }).join('') + '</div>');
      h += sec('Pierres', '<div class="cx-rec">' + E.STONE_IDS.map(function (id) { const s = E.STONES[id]; return '<div class="cx-r wide">' + ic(S, id) + '<div class="cx-rn"><b>' + esc(s.name) + (s.double ? ' <em>(double)</em>' : '') + '</b><span>' + (s.power ? esc(s.power) : esc(s.els.map(function (k) { return E.ELEM[k].name; }).join(' + '))) + '</span></div></div>'; }).join('') + '</div>');
      this.body.innerHTML = h;
    },

    // ---------- Cuisine ----------
    r_gcook: function (st, p) {
      const K = I.cooking, S = this.S, seen = p.stats.seen || {};
      let h = para('Mange pour ne pas avoir faim (clic droit sur un aliment en main). À la cuisine, les ingrédients se mélangent : <b>la couleur et les effets</b> du plat dépendent des proportions. Un <b>livre de recettes</b> garde ce que tu as cuisiné pour le refaire.');
      h += sec('Les onglets de la cuisine', '<div class="cx-rec">' + Object.keys(K.STATIONS).map(function (k) { const s = K.STATIONS[k]; return '<div class="cx-r wide"><div class="cx-rn"><b>' + esc(s.name) + '</b><span>' + esc(s.desc) + '</span></div></div>'; }).join('') + '</div>');
      const ids = Object.keys(I.FOOD).filter(function (id) { return !I.FOOD[id].noEat && I.ITEMS[id] && S.iconURL[id]; });
      h += sec('Aliments (' + ids.filter(function (id) { return seen[id]; }).length + ' / ' + ids.length + ' découverts)', '<div class="cx-grid">' + ids.map(function (id) {
        const f = I.FOOD[id], ok = !!seen[id];
        return '<div class="slot cx-item' + (ok ? '' : ' unk') + '" data-d="' + (ok ? esc('<b>' + I.ITEMS[id].name + '</b> — faim +' + f.hun + (f.hp ? ', vie +' + f.hp : '') + (f.regen ? ', régénération' : '') + (f.speed ? ', vitesse' : '')) : '<b>???</b> — pas encore découvert') + '"><img src="' + S.iconURL[id] + '" alt=""></div>';
      }).join('') + '</div>' + para('Les poissons se mangent crus : la faim restaurée dépend de leur poids.'));
      this.body.innerHTML = h;
    },

    // ---------- Maisons ----------
    r_ghouse: function (st, p) {
      const H = I.HOUSE, S = this.S;
      let h = para('La <b>Table de maison</b> dessine un plan : modèle d’époque, matériaux (leur couleur devient celle de la maison) et forme de l’intérieur, case par case. Le plan se pose en <b>chantier</b> sur le terrain ; apporte les matériaux demandés et la maison apparaît. On entre par la porte : l’intérieur est une pièce vide où tu poses sols, meubles, cloisons… et <b>cadres</b> pour tes poissons.');
      h += sec('Modèles', '<div class="cx-rec">' + H.MODEL_ORDER.map(function (k) { const m = H.MODELS[k]; return '<div class="cx-r wide"><div class="cx-rn"><b>' + esc(m.name) + '</b><span>' + esc(m.desc) + '</span></div></div>'; }).join('') + '</div>');
      h += sec('Matériaux du chantier', '<div class="cx-rec">' + H.SLOTS.map(function (s) {
        return '<div class="cx-r wide"><div class="cx-rn"><b>' + s.label + '</b><span>' + H.NEED[s.k] + ' unités · ' + H.ALLOW[s.k].map(function (id) { return ic(S, id, 'cx-ic s') + esc(I.ITEMS[id].name); }).join(' · ') + '</span></div></div>';
      }).join('') + '</div>' + para('L’intérieur demande aussi 1 matériau par case choisie. Une maison terminée ne se démonte pas.'));
      this.body.innerHTML = h;
    },

    // ---------- Pêche (guide) ----------
    r_gfish: function (st, p) {
      const F = I.FISH, S = this.S;
      let h = para('Fabrique une <b>canne à pêche</b> (3 bâtons + 2 cordes, à la main). Tiens-la, vise l’eau (6 cases au plus) et clique : le bouchon part. Quand il plonge et qu’un <b>« ! »</b> apparaît, reclique vite pour ferrer. Ensuite <b>maintiens le clic</b> pour faire monter la zone verte, relâche pour qu’elle redescende : garde-la sur le poisson jusqu’à ce que la jauge soit pleine. Un clic pendant l’attente ramène la ligne.');
      h += sec('Où pêche-t-on quoi ?', '<ul class="cx-ul"><li><b>Eau peu profonde</b> de l’île : 20 espèces d’étang.</li><li><b>Eau profonde</b> : 20 espèces de mer.</li><li><b>Dimensions</b> : 10 espèces propres à chaque dimension, jamais les mêmes ailleurs.</li></ul>');
      h += sec('Quand ça mord', '<ul class="cx-ul"><li>Chaque espèce préfère une heure : ' + Object.keys(F.TIMES).map(function (k) { return F.TIMES[k]; }).join(', ') + '. Elle mord alors trois fois plus.</li><li>Certaines espèces ne sortent que <b>sous la pluie</b> (la pluie fait aussi mordre plus vite).</li><li>Plus un poisson est rare, plus il est difficile à ramener.</li></ul>');
      h += sec('Raretés', '<div class="cx-rec">' + F.RARITY.map(function (r) { return '<div class="cx-r"><span class="cx-dot" style="background:' + r.col + '"></span><b>' + r.name + '</b></div>'; }).join('') + '</div>');
      h += sec('Le cadre', para('Le <b>cadre</b> (3 planches + 1 corde, à l’établi) se pose à l’intérieur d’une maison, juste sous un mur du haut. Poisson en main + <b>F</b> : il est accroché. <b>F</b> sur le cadre : le poisson chante (la musique du jeu baisse ; un 2e appui l’arrête). Retire le cadre au clic droit pour récupérer le poisson.'));
      h += para('Tes prises sont notées dans « Mon carnet → Poissons ».');
      this.body.innerHTML = h;
    },

    r_gsea: function (st, p) {
      const B = I.BOAT, K = B.KINDS, D = (I.DECOR_RECIPES || []).filter(function (d) { return K[d.id]; }), isl = I.islandsOf(p), got = {}; isl.forEach(function (d) { got[d.id] = 1; });
      const nm = function (id) { return I.ITEMS[id] ? I.ITEMS[id].name : id; };
      let h = para('Les 15 îles de l’archipel sont toutes accessibles à la nage, mais un <b>bateau</b> va bien plus vite. Pose-le sur l’eau depuis une plage (clic gauche, 6 cases au plus), appuie sur <b>F</b> près de lui pour monter à bord, et sur <b>F</b> près d’une côte (moins de 3 cases) pour descendre : il s’amarre alors sur l’eau, prêt à repartir.');
      h += sec('Les bateaux', '<ul class="cx-ul">' + D.map(function (d) { const k = K[d.id]; return '<li><b>' + k.name + '</b> (établi : ' + d.ins.map(function (x) { return x[1] + ' ' + nm(x[0]).toLowerCase(); }).join(', ') + ') — coque ' + k.hp + ' pv, ' + (k.sail ? 'à voile : plus rapide dos au vent, plus lent face au vent.' : 'à la rame : vitesse constante.') + '</li>'; }).join('') + '</ul>');
      h += sec('Vent et tempêtes', '<ul class="cx-ul"><li>Le <b>vent</b> change au fil des heures : la flèche à côté de la coque montre où il souffle, les points sa force.</li><li>Pendant une <b>tempête</b>, en eau profonde, les vagues abîment la coque (' + B.STORM_DMG + ' pv/s au plus) et poussent le bateau. Longe la côte : en eau peu profonde, rien à craindre.</li><li>Coque à zéro : le bateau se brise, tu nages et quelques planches flottent.</li><li>Une <b>planche</b> en main, <b>F</b> sur un bateau amarré : +' + B.REPAIR + ' pv.</li><li>À bord, tu peux pêcher à la canne mais pas utiliser d’outil.</li></ul>');
      h += sec('Les îles (' + isl.filter(function (d) { return !d.start; }).length + ' / ' + (I.ISLANDS.length - 1) + ' découvertes)', '<div class="cx-rec">' + I.ISLANDS.map(function (d) { const ok = got[d.id]; return '<div class="cx-r"><b>' + (ok ? esc(d.name) : '???') + '</b>' + (d.start ? ' <span>(départ)</span>' : ok ? '' : '') + (d.rew && ok ? ' <span>' + d.rew.map(function (r) { return r[1] + ' ' + esc(nm(r[0])); }).join(', ') + '</span>' : '') + '</div>'; }).join('') + '</div>');
      h += para('Poser le pied pour la première fois sur une île donne une récompense, et son nom s’inscrit sur la grande carte (M).');
      this.body.innerHTML = h;
    },

    r_gcosmos: function (st, p) {
      const S = this.S, K = I.cosmic.KINDS;
      let h = para('Dans les <b>dimensions</b> (jamais sur l’île, ni dans les donjons), le ciel réserve parfois des surprises. Elles sont <b>rares</b> : à peu près une tranche de cinq minutes sur six en contient une, et elle dure une à trois minutes. Tous les joueurs de la dimension la voient en même temps.');
      h += sec('Événements cosmiques', '<ul class="cx-ul"><li><b>' + K.meteor.name + '</b> : des météorites tombent près de toi. Ramasse la ' + ic(S, 'stardust', 'cx-ic s') + ' <b>poussière d’étoile</b> et, parfois, du minerai de la dimension.</li><li><b>' + K.eclipse.name + '</b> : la nuit tombe en plein jour. Les monstres tués laissent un butin en plus.</li><li><b>' + K.aurora.name + '</b> : des rubans de lumière aux couleurs de la dimension ; ta vie se régénère doucement.</li></ul>');
      h += sec('Dimensions aux couleurs naturelles', '<ul class="cx-ul"><li>Environ environ 7 % des dimensions n’est pas teintée : herbe, arbres, roches et minerais gardent leurs <b>textures de base</b>, comme sur l’île principale. Son nom l’indique : « (couleurs naturelles) ».</li></ul>');
      this.body.innerHTML = h;
    },
    r_gfarm: function (st, p) {
      const F = I.FARM, S = this.S, nm = function (id) { return I.ITEMS[id].name; };
      let h = para('Une <b>ferme</b> : cultive, élève des compagnons apprivoisés dans une <b>étable</b>, récolte œufs, lait et laine, et fais mûrir tes cultures plus vite avec leur fumier.');
      h += sec('L’étable', '<ul class="cx-ul"><li>À l’établi : ' + I.DECOR_RECIPES.filter(function (d) { return d.id === 'barn'; }).map(function (d) { return d.ins.map(function (x) { return ic(S, x[0], 'cx-ic s') + '×' + x[1]; }).join(' '); }).join('') + ' — pose-la, puis <b>F</b> dessus pour l’ouvrir.</li><li>Elle accueille jusqu’à <b>' + F.MAX_ANIMALS + '</b> compagnons : « Installer » dans l’écran, « Reprendre » pour les récupérer (tu gardes ' + I.pets.MAX + ' compagnons avec toi au plus).</li><li>Les animaux flânent devant l’étable, même quand tu es loin.</li></ul>');
      h += sec('Nourrir', '<ul class="cx-ul"><li>Remplis l’<b>auge</b> (' + F.FEED_CAP + ' rations) : <b>' + ic(S, 'hay') + nm('hay') + '</b> (à l’établi, ou chez l’éleveur de la ville) vaut ' + F.HAY_RATIONS + ' rations ; fibre, légume, fruit, céréale ou herbe : 1 ration.</li><li>Chaque matin, chaque animal mange une ration. Sans ration, il perd du bonheur et ne produit rien.</li></ul>');
      h += sec('Produire', '<ul class="cx-ul"><li>Selon l’espèce : <b>' + ic(S, 'egg') + nm('egg') + '</b> (bipèdes, serpents), <b>' + ic(S, 'milk') + nm('milk') + '</b> (blobs, certains quadrupèdes) ou <b>' + ic(S, 'wool') + nm('wool') + '</b> (insectes, certains quadrupèdes) — et souvent du <b>' + ic(S, 'manure') + nm('manure') + '</b>.</li><li>Bonheur ♥ : bien nourri jour après jour, l’animal donne 1, puis 2, puis 3 produits par jour.</li><li>Les produits s’accumulent (' + F.STOCK_CAP + ' de chaque au plus) : « Tout récupérer » dans l’écran.</li></ul>');
      h += sec('Fumier et cuisine', '<ul class="cx-ul"><li><b>Fumier</b> en main, clic gauche sur une culture plantée : elle mûrit ' + Math.round(F.FERT_BOOST * 100) + ' % plus vite et donne une récolte en plus (une fois par plante).</li><li><b>Œuf</b> : se cuit à la poêle de la Table de cuisine ; <b>lait</b> : se mixe ou se cuit. Les deux se mangent aussi tels quels.</li></ul>');
      this.body.innerHTML = h;
    },

    // ---------- Poissons (carnet) ----------
    r_fsh: function (st, p) {
      const F = I.FISH, book = p.stats.fsh || {}, seeds = Object.keys(book).map(Number), S = this.S;
      const card = function (seed) {
        const t = F.gen(seed), row = book[seed], ok = !!row;
        return '<div class="cx-be fish' + (ok ? '' : ' unk') + '" data-d="' + (ok ? esc('<b>' + t.name + '</b> — ' + t.rarity.name + ' · mord ' + F.TIMES[t.active] + (t.rain ? ' et sous la pluie' : '') + ' · ' + F.SHAPE_NAME[t.shape].toLowerCase()) : '<b>???</b> — pas encore pêché') + '">' +
          '<img src="' + I.fishArt.url(seed, 40, 26) + '" alt=""><div><b>' + (ok ? esc(t.name) : '???') + '</b><span' + (ok ? ' style="color:' + t.rarity.col + '"' : '') + '>' + (ok ? t.rarity.name : 'inconnu') + '</span>' + (ok ? '<span>×' + row[0] + ' · record ' + F.kgOf(t, row[1]) + ' kg</span>' : '') + '</div></div>';
      };
      const have = function (arr) { return arr.filter(function (s) { return book[s]; }).length; };
      const pond = F.pool('pond'), sea = F.pool('sea'), dim = seeds.filter(function (s) { return s >= 100000; }).sort(function (a, b) { return a - b; });
      let h = '<div class="cx-sum"><b>' + seeds.length + ' espèce' + (seeds.length > 1 ? 's' : '') + ' pêchée' + (seeds.length > 1 ? 's' : '') + '</b> · total ' + (p.stats.fished | 0) + ' prise' + ((p.stats.fished | 0) > 1 ? 's' : '') + this.bar(have(pond) + have(sea), 40) + '</div>';
      h += '<div class="cx-cat">Étang — ' + have(pond) + ' / 20</div><div class="cx-beast">' + pond.map(card).join('') + '</div>';
      h += '<div class="cx-cat">Mer — ' + have(sea) + ' / 20</div><div class="cx-beast">' + sea.map(card).join('') + '</div>';
      h += '<div class="cx-cat">Dimensions — ' + dim.length + ' espèce' + (dim.length > 1 ? 's' : '') + '</div>' + (dim.length ? '<div class="cx-beast">' + dim.map(card).join('') + '</div>' : '<div class="cx-empty">Pêche dans l’eau d’une dimension pour remplir cette page.</div>');
      this.body.innerHTML = h;
    },
  });
})((window.Iles = window.Iles || {}));
