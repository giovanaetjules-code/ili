/*
 * Écran des talents (touche T), à part du carnet : un ciel étoilé, quatre constellations (Guerrier, Rôdeur, Mystique, Aventurier) que l'on parcourt
 * avec ◀ ▶ ; chaque talent est une étoile reliée à celle qu'il faut posséder avant (comme Skyrim). On choisit une étoile (clic / toucher), on lit son
 * effet, puis « Améliorer » (ou Entrée) dépense un point. Données : content/talent-data.js ; règles : systems/talents.js (commande 'tl').
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const hex = function (c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
  const REASON = { pts: 'Aucun point à dépenser.', max: 'Rang maximum.', req: 'Possède d’abord le talent relié.', tier: 'Dépense plus de points dans cette constellation.', bad: 'Impossible.' };

  const TalentsUI = {
    cons: 0, sel: null, raf: 0, last: 0, t: 0, stars: [], note: '',
    init: function (game, S, app) {
      this.game = game; this.S = S; this.cv = $('tl-sky'); this.ctx = this.cv.getContext('2d');
      for (let i = 0; i < 130; i++) this.stars.push({ x: Math.random(), y: Math.random(), r: Math.random() < 0.15 ? 2 : 1, p: Math.random() * 6.28, s: 0.6 + Math.random() * 2 });
      $('tl-prev').addEventListener('click', () => this.go(-1));
      $('tl-next').addEventListener('click', () => this.go(1));
      $('btn-tl-close').addEventListener('click', () => I.Menu.show('playing'));
      $('btn-tl-reset').addEventListener('click', () => { if (!confirm('Rendre tous tes points de talent ?')) return; I.Net.command({ t: 'tl', a: 'reset' }); setTimeout(() => this.render(), 200); });
      $('tl-nodes').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { this.sel = b.dataset.id; this.note = ''; this.render(); } });
      $('tl-nodes').addEventListener('dblclick', (e) => { const b = e.target.closest('[data-id]'); if (b) { this.sel = b.dataset.id; this.upgrade(); } });
      $('tl-dots').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { this.cons = +b.dataset.c; this.sel = null; this.note = ''; this.render(); } });
      $('tl-info').addEventListener('click', (e) => { if (e.target.closest('#tl-up')) this.upgrade(); });
      document.addEventListener('keydown', (e) => {
        if (I.Menu.screen !== 'talents' || e.repeat) return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') this.go(-1);
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.go(1);
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') this.upgrade();
      });
    },
    open: function () {
      const p = this.game.local; if (!p) return;
      const i = I.talents.info(p);
      if (this.sel == null && i.free > 0) { const T = I.TALENT, t = I.talents.get(p), d = T.LIST.filter(function (x) { return I.talents.canUp(p, x); })[0]; if (d) { this.cons = T.ORDER.indexOf(d.cls); this.sel = d.id; } } // on ouvre sur une étoile qu'on peut améliorer
      this.note = ''; this.render();
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((n) => this.loop(n)); }
    },
    go: function (d) { const n = I.TALENT.ORDER.length; this.cons = (this.cons + d + n) % n; this.sel = null; this.note = ''; this.render(); },
    upgrade: function () {
      const p = this.game.local, d = I.TALENT.BY[this.sel]; if (!p || !d) return;
      if (!I.talents.canUp(p, d)) { this.note = REASON[I.talents.whyNot(p, d)] || ''; this.render(); return; }
      I.Net.command({ t: 'tl', a: 'up', id: d.id }, (r) => { if (r && !r.ok) this.note = REASON[r.reason] || ''; this.pulse = d.id; setTimeout(() => { this.render(); }, 30); });
      setTimeout(() => this.render(), 220);
    },

    render: function () {
      const st = this.game.state, p = this.game.local; if (!st || !p) return;
      const T = I.TALENT, TL = I.talents, i = TL.info(p), t = TL.get(p), cid = T.ORDER[this.cons], C = T.CLASSES[cid], col = C.col;
      this.col = hex(col);
      const root = $('screen-talents'); root.style.setProperty('--tc', col);
      $('tl-lv').innerHTML = 'Niveau <b>' + i.lv + '</b>' + (i.max ? ' (max)' : '');
      $('tl-xpbar').firstElementChild.style.width = Math.round(100 * (i.max ? 1 : i.into / Math.max(1, i.need))) + '%';
      $('tl-xptxt').textContent = i.max ? i.xp + ' XP' : i.into + ' / ' + i.need + ' XP';
      $('tl-pts').innerHTML = i.free > 0 ? '<b>' + i.free + '</b> point' + (i.free > 1 ? 's' : '') + ' de talent' : 'Aucun point · le prochain niveau en donne un';
      $('tl-pts').classList.toggle('has', i.free > 0);
      $('tl-cname').textContent = C.name; $('tl-csub').textContent = C.sky + ' · ' + TL.spentIn(t, cid) + ' point' + (TL.spentIn(t, cid) > 1 ? 's' : '') + ' dépensé' + (TL.spentIn(t, cid) > 1 ? 's' : '');
      $('tl-dots').innerHTML = T.ORDER.map(function (c, n) { const sp = TL.spentIn(t, c); return '<button data-c="' + n + '" class="' + (n === TalentsUI.cons ? 'on' : '') + '" style="--c:' + T.CLASSES[c].col + '"><b>' + T.CLASSES[c].name + '</b><i>' + sp + '</i></button>'; }).join('');
      const L = T.LIST.filter(function (d) { return d.cls === cid; });
      if (!this.sel || !T.BY[this.sel] || T.BY[this.sel].cls !== cid) this.sel = L[0].id;
      // lignes
      let svg = '';
      L.forEach(function (d) { (d.req || []).forEach(function (r) { const q = T.BY[r], lit = TL.rank(p, r) > 0 && TL.rank(p, d.id) > 0, half = TL.rank(p, r) > 0; svg += '<line x1="' + q.x + '" y1="' + q.y + '" x2="' + d.x + '" y2="' + d.y + '" class="' + (lit ? 'lit' : half ? 'half' : '') + '"/>'; }); });
      $('tl-lines').innerHTML = svg;
      // étoiles
      $('tl-nodes').innerHTML = L.map(function (d) {
        const r = TL.rank(p, d.id), can = TL.canUp(p, d), open = TL.reqOk(t, d) && TL.tierOpen(t, d);
        return '<button class="tl-n' + (r ? ' has' : '') + (r >= d.max ? ' full' : '') + (open ? '' : ' lock') + (can ? ' can' : '') + (d.id === TalentsUI.sel ? ' sel' : '') + (d.tier === 3 ? ' big' : '') + (TalentsUI.pulse === d.id ? ' pulse' : '') + '" data-id="' + d.id + '" style="left:' + d.x + '%;top:' + d.y + '%"><span class="tl-star">✦</span><em>' + esc(d.name) + '</em><i>' + '●'.repeat(r) + '○'.repeat(d.max - r) + '</i></button>';
      }).join('');
      this.pulse = null;
      // infos
      const d = T.BY[this.sel], r = TL.rank(p, d.id), can = TL.canUp(p, d), why = TL.whyNot(p, d);
      let need = '';
      if (d.req && !TL.reqOk(t, d)) need = 'Demande : ' + d.req.map(function (id) { return T.BY[id].name; }).join(' + ') + '. ';
      if (!TL.tierOpen(t, d)) need += 'Palier ' + d.tier + ' : ' + T.TIER_NEED[d.tier - 1] + ' points dans cette constellation (' + TL.spentIn(t, d.cls) + '/' + T.TIER_NEED[d.tier - 1] + ').';
      $('tl-info').innerHTML = '<div class="tl-in-h"><b>' + esc(d.name) + '</b><span>Rang ' + r + ' / ' + d.max + '</span></div><p>' + esc(d.desc) + '</p>' +
        (need ? '<p class="tl-need">' + esc(need) + '</p>' : '') + (this.note ? '<p class="tl-need">' + esc(this.note) + '</p>' : '') +
        '<button id="tl-up" class="btn small"' + (can ? '' : ' disabled') + '>' + (r >= d.max ? 'Rang maximum' : can ? 'Améliorer (1 point)' : why === 'pts' ? 'Il faut un point de talent' : 'Pas encore possible') + '</button>';
    },

    /** Ciel étoilé animé, teinté de la couleur de la constellation. */
    loop: function (now) {
      if (I.Menu.screen !== 'talents') { this.raf = 0; return; }
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.t += dt;
      const cv = this.cv, W = cv.clientWidth || 800, H = cv.clientHeight || 500;
      if (cv.width !== Math.round(W / 2) || cv.height !== Math.round(H / 2)) { cv.width = Math.round(W / 2); cv.height = Math.round(H / 2); }
      const g = this.ctx, w = cv.width, h = cv.height, c = this.col || [200, 200, 255];
      const gr = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, Math.max(w, h) * 0.75);
      gr.addColorStop(0, 'rgba(' + (c[0] * 0.28 | 0) + ',' + (c[1] * 0.28 | 0) + ',' + (c[2] * 0.28 | 0) + ',1)'); gr.addColorStop(0.55, '#0b0820'); gr.addColorStop(1, '#03020a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (const s of this.stars) { const a = 0.35 + 0.65 * Math.abs(Math.sin(this.t * s.s + s.p)); g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; g.fillRect((s.x * w) | 0, (s.y * h) | 0, s.r, s.r); }
      this.raf = requestAnimationFrame((n) => this.loop(n));
    },
  };
  I.TalentsUI = TalentsUI;
})((window.Iles = window.Iles || {}));
