/* Écran du Codex (touche K) : Succès, Collection, Bestiaire, Mondes, Habitants. Lecture seule : tout vient de p.stats (voir systems/codex.js). */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  // Encyclopédie : « Mon carnet » (ce que le joueur a fait / découvert) et « Guide du jeu » (tout est expliqué, avec les dessins) ; les pages du guide sont dans ui/encyclopedia.js
  const GROUPS = [
    ['Mon carnet', [['qst', 'Quête en cours'], ['ach', 'Succès'], ['col', 'Collection'], ['bes', 'Bestiaire'], ['fsh', 'Poissons'], ['mon', 'Mondes'], ['hab', 'Habitants'], ['pet', 'Compagnons']]],
    ['Guide du jeu', [['gstart', 'Premiers pas'], ['gcraft', 'Fabrication'], ['gforge', 'Forge et matériaux'], ['garm', 'Armures'], ['gench', 'Enchantements'], ['gcook', 'Cuisine'], ['ghouse', 'Maisons'], ['gfish', 'Pêche'], ['gsea', 'Mer et bateaux'], ['gfarm', 'Ferme et élevage'], ['gcosmos', 'Cosmos et dimensions']]],
  ];
  const PLAN = { blob: 'Blob', bug: 'Insecte', quad: 'Quadrupède', bird: 'Oiseau', snake: 'Serpent', fish: 'Poisson', spider: 'Araignée', golem: 'Golem', wraith: 'Spectre', beast: 'Bête', eye: 'Œil', imp: 'Lutin', scorpion: 'Scorpion' };
  const SYL = ['pi', 'mu', 'lo', 'fa', 'ti', 'bo', 'ru', 'ne', 'ka', 'su', 'wi', 'do', 'mi', 'zo', 'la', 'ke'];

  const CodexUI = {
    tab: 'ach',
    init: function (game, S) {
      this.game = game; this.S = S; this.body = $('codex-body'); this.tabs = $('codex-tabs'); this.det = $('codex-detail');
      this.tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { this.tab = b.dataset.t; this.render(); } });
      this.body.addEventListener('mouseover', (e) => { const el = e.target.closest('[data-d]'); this.det.innerHTML = el ? el.dataset.d : ''; });
      this.body.addEventListener('mouseleave', () => { this.det.innerHTML = ''; });
      this.body.addEventListener('click', (e) => { const b = e.target.closest('[data-rel]'); if (b && confirm('Relâcher ce compagnon dans la nature ?')) { I.Net.command({ t: 'petRelease', i: +b.dataset.rel }); setTimeout(() => this.render(), 250); } });
    },
    open: function (tab) { if (tab) this.tab = tab; this.render(); },
    animalName: function (seed, sp) { return I.pets.nameOf(seed, sp); },
    render: function () {
      const st = this.game.state, p = this.game.local; if (!st || !p) return;
      this.tabs.innerHTML = GROUPS.map((g) => '<div class="cx-grp">' + g[0] + '</div>' + g[1].map((t) => '<button class="cx-tab' + (t[0] === this.tab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>').join('')).join('');
      this.body.scrollTop = 0;
      this.det.innerHTML = '';
      this['r_' + this.tab](st, p);
    },
    bar: function (v, max) { return '<div class="cx-bar"><i style="width:' + Math.round(100 * Math.min(1, v / Math.max(1, max))) + '%"></i></div>'; },
    r_ach: function (st, p) {
      const C = I.codex, S = C.stats(st, p), got = (p.stats.ach || {}), done = C.ACH.filter(function (a) { return got[a.id]; }).length, ic = this.S.iconURL;
      let h = '<div class="cx-sum"><b>' + done + ' / ' + C.ACH.length + ' succès</b>' + (p.stats.title ? ' · titre : <em>' + esc(p.stats.title) + '</em>' : '') + this.bar(done, C.ACH.length) + '</div>';
      C.CATS.forEach(function (cn, ci) {
        h += '<div class="cx-cat">' + cn + '</div><div class="cx-list">';
        C.ACH.filter(function (a) { return a.cat === ci; }).forEach(function (a) {
          const v = Math.min(S[a.key] | 0, a.goal), ok = !!got[a.id];
          h += '<div class="cx-ach' + (ok ? ' ok' : '') + '"><div class="cx-an"><b>' + (ok ? '✓ ' : '') + esc(a.name) + '</b>' + (a.title ? '<span class="cx-ti">titre</span>' : '') + '</div><div class="cx-ad">' + esc(a.desc) + ' : ' + a.goal + '</div>' + CodexUI.bar(v, a.goal) +
            '<div class="cx-ar"><span>' + v + ' / ' + a.goal + '</span><span class="cx-rw">' + a.reward.map(function (r) { return '<img src="' + ic[r[0]] + '" alt="" title="' + esc(I.ITEMS[r[0]].name) + '">×' + r[1]; }).join(' ') + '</span></div></div>';
        });
        h += '</div>';
      });
      this.body.innerHTML = h;
    },
    r_col: function (st, p) {
      const seen = p.stats.seen || {}, ids = I.ITEM_ORDER.filter(function (id) { return I.ITEMS[id] && CodexUI.S.iconURL[id]; }), n = ids.filter(function (id) { return seen[id]; }).length;
      let h = '<div class="cx-sum"><b>' + n + ' / ' + ids.length + ' objets découverts</b>' + this.bar(n, ids.length) + '</div><div class="cx-grid">';
      for (const id of ids) {
        const it = I.ITEMS[id], ok = !!seen[id];
        h += '<div class="slot cx-item' + (ok ? '' : ' unk') + '" data-d="' + (ok ? '<b>' + esc(it.name) + '</b> — ' + esc(it.desc) : '<b>???</b> — pas encore découvert') + '"><img src="' + this.S.iconURL[id] + '" alt=""></div>';
      }
      this.body.innerHTML = h + '</div>'; 
    },
    r_bes: function (st, p) {
      const m = (p.stats.cdx && p.stats.cdx.m) || {}, L = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b[3] - a[3]; });
      if (!L.length) { this.body.innerHTML = '<div class="cx-empty">Aucune créature rencontrée. Vaincs des animaux et des monstres dans les dimensions : ils s’inscrivent ici.</div>'; return; }
      let h = '<div class="cx-sum"><b>' + L.length + ' espèce' + (L.length > 1 ? 's' : '') + ' notée' + (L.length > 1 ? 's' : '') + '</b> · ' + L.filter(function (e) { return e[2]; }).length + ' monstres, ' + L.filter(function (e) { return !e[2]; }).length + ' animaux</div><div class="cx-beast">';
      L.forEach(function (e, i) {
        let nm = '', pl = '';
        try { const D = I.dimgen.describe(e[0]), S = e[2] ? I.mobGen.species(D, e[1]) : I.creatureGen.species(D, e[1]); nm = e[2] ? S.name : CodexUI.animalName(e[0], e[1]); pl = PLAN[S.plan] || S.plan; } catch (x) { nm = '?'; }
        h += '<div class="cx-be' + (e[2] ? ' mon' : '') + '"><canvas data-i="' + i + '" width="40" height="40"></canvas><div><b>' + esc(nm) + '</b><span>' + esc(pl) + ' · ' + (e[2] ? 'monstre' : 'animal') + '</span><span>Vaincu ×' + e[3] + '</span></div></div>';
      });
      this.body.innerHTML = h + '</div>';
      Array.prototype.forEach.call(this.body.querySelectorAll('canvas[data-i]'), function (cv) {
        const e = L[+cv.dataset.i];
        try { const D = I.dimgen.describe(e[0]), s = (e[2] ? I.mobArt : I.creatureArt).sprite(D, e[1], 0, 0, false), g = cv.getContext('2d'), k = Math.max(1, Math.floor(Math.min(40 / s.c.width, 40 / s.c.height))); g.imageSmoothingEnabled = false; g.drawImage(s.c, Math.round((40 - s.c.width * k) / 2), Math.round((40 - s.c.height * k) / 2), s.c.width * k, s.c.height * k); } catch (x) { /* aperçu facultatif */ }
      });
    },
    r_mon: function (st) {
      const L = I.dungeon.destinations(st);
      if (!L.length) { this.body.innerHTML = '<div class="cx-empty">Aucune dimension visitée. Le bouton rouge du lobby spatial t’en ouvre une nouvelle à chaque fois.</div>'; return; }
      this.body.innerHTML = '<div class="cx-sum"><b>' + L.length + ' dimension' + (L.length > 1 ? 's' : '') + ' visitée' + (L.length > 1 ? 's' : '') + '</b></div><div class="cx-beast">' + L.map(function (d, i) {
        return '<div class="cx-be"><canvas data-i="' + i + '" width="24" height="24"></canvas><div><b>' + esc(d.name) + '</b><span>' + d.pal.map(function (c) { return I.COLORS[c - 1].name.toLowerCase(); }).join(', ') + '</span></div></div>';
      }).join('') + '</div>';
      Array.prototype.forEach.call(this.body.querySelectorAll('canvas[data-i]'), function (cv) { try { I.AstroUI.planet(cv, L[+cv.dataset.i], 24); } catch (x) { /* facultatif */ } });
    },
    r_pet: function (st, p) {
      const L = I.pets.list(p);
      let h = '<div class="cx-sum"><b>' + L.length + ' / ' + I.pets.MAX + ' compagnons</b> <span class="cx-ad">· donne 3 fois sa friandise à un animal (en main, touche F près de lui) pour l’apprivoiser</span></div>';
      if (!L.length) h += '<div class="cx-empty">Aucun compagnon. Les friandises : baies, champignons ou fibres selon l’espèce (l’animal te le dira). Hortense, à La Ville, en sait plus.</div>';
      h += '<div class="cx-beast">';
      L.forEach(function (q, i) {
        const pk = I.pets.perkOf(q.seed, q.sp);
        h += '<div class="cx-be"><canvas data-i="' + i + '" width="40" height="40"></canvas><div><b>' + esc(I.pets.nameOf(q.seed, q.sp)) + '</b><span>' + esc(pk.name) + ' : ' + esc(pk.desc) + '</span><span>Aime : ' + esc(I.ITEMS[I.pets.foodOf(q.seed, q.sp)].name.toLowerCase()) + '</span><button class="btn small" data-rel="' + i + '">Relâcher</button></div></div>';
      });
      this.body.innerHTML = h + '</div>';
      Array.prototype.forEach.call(this.body.querySelectorAll('canvas[data-i]'), function (cv) {
        const q = L[+cv.dataset.i];
        try { const D = I.dimgen.describe(q.seed), s = I.creatureArt.sprite(D, q.sp, q.v, 0, false), g = cv.getContext('2d'), k = Math.max(1, Math.floor(Math.min(40 / s.c.width, 40 / s.c.height))); g.imageSmoothingEnabled = false; g.drawImage(s.c, Math.round((40 - s.c.width * k) / 2), Math.round((40 - s.c.height * k) / 2), s.c.width * k, s.c.height * k); } catch (x) { /* facultatif */ }
      });
    },
    r_hab: function (st, p) {
      const T = I.town, rep = p.stats.rep | 0, nr = T.nextRank(rep), met = p.stats.met || {}, vq = p.stats.vq || {}, d = I.timeutil.day(st.time.minutes), S = this.S;
      let h = '<div class="cx-sum"><b>Réputation : ' + rep + ' · ' + T.rank(rep) + '</b>' + (nr ? ' <span class="cx-ad">(prochain rang « ' + nr[1] + ' » à ' + nr[0] + ')</span>' : '') + this.bar(rep, nr ? nr[0] : rep || 1) + '</div><div class="cx-beast">';
      const list = T.ALL.filter(function (v) { return !v.hero || met[v.id]; }); // les héros de l'histoire n'apparaissent qu'une fois rencontrés
      this._hab = list;
      list.forEach(function (v, i) {
        const m = !!met[v.id];
        h += '<div class="cx-be' + (m ? '' : ' unk') + '"><canvas data-i="' + i + '" width="32" height="48"></canvas><div><b>' + (m ? esc(v.name) : '???') + '</b><span>' + (m ? esc(v.role) : 'Pas encore rencontré') + '</span><span>' + (m ? (vq[v.id] === d ? '✓ aidé aujourd’hui' : 'a une demande pour toi') : 'à La Ville') + '</span></div></div>';
      });
      this.body.innerHTML = h + '</div>';
      Array.prototype.forEach.call(this.body.querySelectorAll('canvas[data-i]'), function (cv) {
        try { const v = list[+cv.dataset.i], e = S.avatarSet(v.av).down[0], g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(e.c, 0, 0, e.c.width, e.c.height, 0, 0, e.c.width * 2, e.c.height * 2); } catch (x) { /* facultatif */ }
      });
    },
  };
  I.CodexUI = CodexUI;
})((window.Iles = window.Iles || {}));
