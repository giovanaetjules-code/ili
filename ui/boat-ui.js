/*
 * Interface de la navigation (un exemplaire par joueur : joueur 1 dans #hud, joueur 2 de l'écran partagé dans #hud2).
 *   - à bord : nom du bateau, barre de coque, flèche du vent (force en points), alerte de tempête ;
 *   - bandeau « Nouvelle île : … » quand on pose le pied pour la première fois sur une île.
 * Ne modifie jamais l'état du jeu : elle lit p.boat, p.stats.isl et les événements 'islandFound'.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };

  class BoatUI {
    constructor(rootId, tag) { this.rootId = rootId; this.tag = tag; this.pid = null; this.el = null; this.bannerUntil = 0; }
    build() {
      const root = $(this.rootId); if (!root) return false;
      const d = document.createElement('div'); d.className = 'boat-ui ' + this.tag;
      d.innerHTML = '<div class="boat-panel panel small hidden"><b class="bt-name"></b><span class="bt-hull"><i></i></span><span class="bt-hp"></span>' +
        '<span class="bt-wind" title="Vent"><svg viewBox="-10 -10 20 20" width="18" height="18"><g class="bt-arrow"><path d="M-7 0H5M1 -4L6 0L1 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g></svg><em class="bt-force"></em></span>' +
        '<span class="bt-storm hidden">⛈ Tempête !</span></div>' +
        '<div class="isle-banner hidden"><small>Nouvelle île</small><b></b><span></span></div>';
      root.appendChild(d); this.el = d;
      this.q = { panel: d.querySelector('.boat-panel'), name: d.querySelector('.bt-name'), hull: d.querySelector('.bt-hull i'), hp: d.querySelector('.bt-hp'), arrow: d.querySelector('.bt-arrow'),
        force: d.querySelector('.bt-force'), storm: d.querySelector('.bt-storm'), banner: d.querySelector('.isle-banner'), bn: d.querySelector('.isle-banner b'), bs: d.querySelector('.isle-banner span') };
      return true;
    }
    onEvent(e) {
      if (e.type !== 'islandFound' || e.pid !== this.pid) return;
      if (!this.el && !this.build()) return;
      const q = this.q;
      q.bn.textContent = e.name;
      q.bs.textContent = e.n + ' / ' + e.total + ' îles' + (e.rew && e.rew.length ? ' · ' + e.rew.map(function (r) { return '+' + r[1] + ' ' + (I.ITEMS[r[0]] ? I.ITEMS[r[0]].name : r[0]); }).join(', ') : '');
      q.banner.classList.remove('hidden'); this.bannerUntil = performance.now() + 4200;
    }
    update(state, pid) {
      this.pid = pid;
      if (!this.el && !this.build()) return;
      const p = state && pid ? state.players[pid] : null, q = this.q, now = performance.now();
      if (!q.banner.classList.contains('hidden') && now > this.bannerUntil) q.banner.classList.add('hidden');
      const b = p && p.boat && I.here(state, p) ? p.boat : null;
      q.panel.classList.toggle('hidden', !b);
      if (!b) return;
      const K = I.BOAT.KINDS[b.k], w = I.boat.wind(state.time.minutes), st = I.weather.at(state.time.minutes).storm;
      q.name.textContent = K.name;
      q.hull.style.width = Math.max(0, Math.min(100, b.hp / K.hp * 100)) + '%'; q.hull.style.background = b.hp < K.hp * 0.35 ? '#e8554a' : b.hp < K.hp * 0.65 ? '#e8b64a' : '#7fd36a';
      q.hp.textContent = Math.max(0, Math.round(b.hp)) + '/' + K.hp;
      q.arrow.setAttribute('transform', 'rotate(' + Math.round(w.a * 180 / Math.PI) + ')');
      q.force.textContent = '●'.repeat(1 + Math.round(w.f * 3)) + (K.sail ? '' : ' (rames)');
      q.storm.classList.toggle('hidden', !(st > 0 && I.boat.stormAt(state, p) > 0));
    }
  }

  const ui1 = new BoatUI('hud', 'p1'), ui2 = new BoatUI('hud2', 'p2');
  I.BoatUI = {
    onEvent: function (e, localId, splitOn) { ui1.pid = splitOn ? 'p1' : localId; ui1.onEvent(e); ui2.onEvent(e); },
    update: function (state, localId, p2id) { ui1.update(state, p2id ? 'p1' : localId); if (p2id) ui2.update(state, p2id); else { ui2.pid = null; if (ui2.el) ui2.q.panel.classList.add('hidden'); } },
  };
})((window.Iles = window.Iles || {}));
