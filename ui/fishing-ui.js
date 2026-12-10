/*
 * Interface de la pêche (un exemplaire par joueur : joueur 1 dans #hud, joueur 2 de l'écran partagé dans #hud2).
 *   - indication selon l'étape (attente, ça mord, combat) ;
 *   - jauge de combat : le poisson (icône) et la zone verte ; la jauge de côté se remplit quand la zone est sur le poisson ;
 *   - carte de prise : portrait du poisson, nom, rareté, poids, « Nouvelle espèce ! ».
 * Ne modifie jamais l'état du jeu : elle lit p.fish (voir systems/fishing.js) et les événements 'fishCaught'.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };

  class FishUI {
    constructor(rootId, tag) { this.rootId = rootId; this.tag = tag; this.p2 = tag === 'p2'; this.pid = null; this.el = null; this.cardUntil = 0; this.key = ''; }
    build() {
      const root = $(this.rootId); if (!root) return false;
      const d = document.createElement('div'); d.className = 'fish-ui ' + this.tag + ' hidden';
      d.innerHTML = '<div class="fish-hint panel small"></div><div class="fish-gauge"><div class="fg-bar"><div class="fg-zone"></div><img class="fg-fish" alt=""></div><div class="fg-prog"><i></i></div></div>' +
        '<div class="fish-card panel hidden"><img class="fc-img" alt=""><div class="fc-info"><b class="fc-name"></b><span class="fc-rar"></span><span class="fc-kg"></span><em class="fc-new">Nouvelle espèce !</em></div></div>';
      root.appendChild(d); this.el = d;
      this.q = { hint: d.querySelector('.fish-hint'), gauge: d.querySelector('.fish-gauge'), zone: d.querySelector('.fg-zone'), fish: d.querySelector('.fg-fish'), prog: d.querySelector('.fg-prog i'),
        card: d.querySelector('.fish-card'), img: d.querySelector('.fc-img'), name: d.querySelector('.fc-name'), rar: d.querySelector('.fc-rar'), kg: d.querySelector('.fc-kg'), nw: d.querySelector('.fc-new') };
      return true;
    }
    onEvent(e) {
      if (e.type !== 'fishCaught' || e.pid !== this.pid) return;
      if (!this.el && !this.build()) return;
      const t = I.FISH.gen(e.sp), q = this.q; if (!t) return;
      q.img.src = I.fishArt.url(e.sp, 40, 26); q.name.textContent = t.name + (e.sz >= 8 ? ' (géant)' : e.sz <= 1 ? ' (petit)' : '');
      q.rar.textContent = t.rarity.name; q.rar.style.color = t.rarity.col; q.kg.textContent = I.FISH.kgOf(t, e.sz) + ' kg'; q.nw.style.display = e.isNew ? '' : 'none';
      q.card.classList.remove('hidden'); this.cardUntil = performance.now() + 3600;
    }
    update(state, pid) {
      this.pid = pid;
      if (!this.el && !this.build()) return;
      const p = state && pid ? state.players[pid] : null, f = p && p.fish && I.here(state, p) ? p.fish : null, q = this.q, now = performance.now();
      if (q.card && !q.card.classList.contains('hidden') && now > this.cardUntil) q.card.classList.add('hidden');
      const cardOn = !q.card.classList.contains('hidden');
      this.el.classList.toggle('hidden', !f && !cardOn);
      if (!f) { q.hint.style.display = 'none'; q.gauge.style.display = 'none'; this.key = ''; return; }
      q.hint.style.display = '';
      const txt = f.s === 'wait' ? 'Attends que ça morde… (clic : ramener la ligne)' : f.s === 'bite' ? 'ÇA MORD ! Clique !' : 'Maintiens le clic : garde la zone verte sur le poisson';
      if (this.key !== f.s) { this.key = f.s; q.hint.textContent = this.p2 && I.HUD2 ? I.HUD2.keys(txt) : txt; q.hint.classList.toggle('alert', f.s === 'bite'); }
      if (f.s === 'fight') {
        q.gauge.style.display = '';
        const t = I.FISH.gen(f.sp), zh = I.fishing.ZH - 0.08 * t.diff;
        if (!q.fish.dataset.sp || q.fish.dataset.sp !== String(f.sp)) { q.fish.dataset.sp = String(f.sp); q.fish.src = I.fishArt.url(f.sp, 28, 18); }
        q.zone.style.top = ((f.zone - zh / 2) * 100) + '%'; q.zone.style.height = (zh * 100) + '%'; q.zone.classList.toggle('on', !!f.on);
        q.fish.style.top = (f.pos * 100) + '%'; q.prog.style.height = Math.max(0, Math.min(1, f.prog)) * 100 + '%';
      } else q.gauge.style.display = 'none';
    }
  }

  const ui1 = new FishUI('hud', 'p1'), ui2 = new FishUI('hud2', 'p2');
  I.FishUI = {
    ui1: ui1, ui2: ui2,
    update: function (state, localId, split) { ui1.update(state, split ? 'p1' : localId); if (split) ui2.update(state, 'p2'); else if (ui2.el) ui2.el.classList.add('hidden'); },
    onEvent: function (e) { ui1.onEvent(e); ui2.onEvent(e); },
  };
})((window.Iles = window.Iles || {}));
