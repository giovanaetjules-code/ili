/* Écran de commerce (marchands de La Ville) : une vitrine de 6 échanges par jour, tirée au hasard. Les échanges sont exécutés par l'hôte (commande shopBuy). */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const nm = function (id) { return I.ITEMS[id] ? I.ITEMS[id].name : id; };

  const ShopUI = {
    who: null, rev: -1,
    init: function (game, S) { this.game = game; this.S = S; $('shop-list').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b && !b.disabled) { I.Net.command({ t: 'shopBuy', v: this.who, i: +b.dataset.i }); this.rev = -1; } }); },
    /** Ouverture : e = événement 'shop' { who, title, text, voices }. */
    open: function (e) {
      if (e) { this.who = e.who; this.title = e.title; this.say(e.text, e.voices); }
      const v = I.town.BY[this.who]; if (!v) return;
      $('shop-title').textContent = this.title || v.name;
      try { const cv = $('shop-portrait'), g = cv.getContext('2d'), s = this.S.avatarSet(v.av).down[0]; g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(s.c, 0, 0, s.c.width, s.c.height, 0, 0, s.c.width * 3, s.c.height * 3); } catch (x) { /* facultatif */ }
      this.rev = -1; this.render(true);
    },
    say: function (text, voices) { $('shop-say').textContent = text || ''; I.HUD.playVoices(voices); },
    /** Réaction du marchand après un échange. */
    said: function (e) { if (e.text) this.say(e.text, e.voice ? [e.voice] : []); this.rev = -1; },
    render: function (force) {
      const st = this.game.state, p = this.game.local, v = I.town.BY[this.who]; if (!st || !p || !v) return;
      if (!force && p.inv.rev === this.rev) return;
      this.rev = p.inv.rev;
      const d = I.timeutil.day(st.time.minutes), rep = p.stats.rep | 0, ic = this.S.iconURL, idx = I.town.stock(v, d);
      $('shop-rep').textContent = 'Réputation : ' + rep + ' · ' + I.town.rank(rep) + ' — vitrine du jour (change chaque matin)';
      $('shop-list').innerHTML = idx.map(function (i) {
        const o = v.pool[i], have = p.inv.count(o[0]), lock = o[4] && rep < o[4], need = have < o[1];
        return '<div class="shop-row' + (lock ? ' lock' : '') + '"><span class="shop-it"><img src="' + ic[o[0]] + '" alt=""><b>×' + o[1] + '</b></span><span class="shop-ar">→</span><span class="shop-it"><img src="' + ic[o[2]] + '" alt=""><b>×' + o[3] + '</b></span>' +
          '<span class="shop-tx">' + esc(nm(o[2])) + ' <i>contre ' + esc(nm(o[0]).toLowerCase()) + ' (tu en as ' + have + ')</i></span>' +
          '<button class="btn small" data-i="' + i + '"' + (lock || need ? ' disabled' : '') + '>' + (lock ? 'Réputation ' + o[4] : need ? 'Il manque' : 'Échanger') + '</button></div>';
      }).join('');
    },
  };
  I.ShopUI = ShopUI;
})((window.Iles = window.Iles || {}));
