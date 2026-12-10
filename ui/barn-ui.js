/* Écran de l'étable : animaux installés (bonheur, production), compagnons à installer, auge, produits. La logique est dans systems/barn.js. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const MSG = { far: 'Tu es trop loin de l’étable.', full: 'L’étable est pleine (' + I.FARM.MAX_ANIMALS + ' animaux).', pets: 'Tu as déjà ' + I.pets.MAX + ' compagnons avec toi.', food: 'Ils ne mangent que du foin, des fibres, des légumes, des fruits, des céréales et des herbes.', trough: 'L’auge est pleine.', invFull: 'Ton sac est plein.', empty: 'Rien à récupérer.', bad: '' };
  const NAMES = { egg: 'œufs', milk: 'lait', wool: 'laine', manure: 'fumier' };
  const el = function (tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

  const BarnUI = {
    id: null, sig: '',
    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app;
      this.A = $('barn-animals'); this.P = $('barn-pets'); this.T = $('barn-trough'); this.K = $('barn-stock'); this.V = $('barn-inv'); this.note = $('barn-note');
      const cmd = (c) => { if (this.busy) return; this.busy = true; I.Net.command(Object.assign({ t: 'barn', id: this.id }, c), (r) => { this.busy = false; this.feedback(r); this.render(true); }); };
      this.cmd = cmd;
      this.A.addEventListener('click', (e) => { const b = e.target.closest('[data-take]'); if (b) cmd({ a: 'take', i: +b.dataset.take }); });
      this.P.addEventListener('click', (e) => { const b = e.target.closest('[data-put]'); if (b) cmd({ a: 'put', i: +b.dataset.put }); });
      this.V.addEventListener('click', (e) => { const b = e.target.closest('[data-feed]'); if (b) cmd({ a: 'feed', i: +b.dataset.feed, n: 99 }); });
      this.K.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) cmd({ a: 'collect', k: b.dataset.k }); });
      $('btn-barn-all').addEventListener('click', () => cmd({ a: 'collect' }));
      setInterval(() => { if (this.id && this.game.state && this.app.hasPlayer() && I.Menu.screen === 'barn') this.render(false); }, 500);
    },
    obj: function () { return this.game.state.world.byId.get(this.id) || null; },
    open: function (id) { this.id = id; this.note.textContent = ''; this.note.className = 'note'; this.busy = false; this.sig = ''; this.render(true); },
    feedback: function (r) { if (!r) return; this.note.textContent = r.ok ? '' : (MSG[r.reason] || ''); this.note.className = r.ok ? 'note' : 'note err'; },

    /** Sprite d'une créature dans un petit canevas (identique à celui qu'on voit dans le monde). */
    face: function (seed, sp, v) {
      const cv = el('canvas', 'barn-face'); cv.width = 28; cv.height = 24;
      try { const D = I.dimgen.describe(seed), e = I.creatureArt.sprite(D, sp, v, 0, false), g = cv.getContext('2d'); g.imageSmoothingEnabled = false; const k = Math.min(1, 26 / e.c.width, 22 / e.c.height); g.drawImage(e.c, Math.round(14 - e.c.width * k / 2), Math.round(23 - e.c.height * k), Math.round(e.c.width * k), Math.round(e.c.height * k)); } catch (err) { /* pas de dessin */ }
      return cv;
    },
    icon: function (id, qty) { const s = el('div', 'slot'); const im = el('img'); im.src = this.S.iconURL[id]; im.alt = im.title = I.ITEMS[id].name; s.appendChild(im); if (qty > 1) s.appendChild(el('span', 'qty', qty)); return s; },

    render: function (force) {
      const o = this.obj(), p = this.game.local; if (!o || !o.data || !p) return;
      const d = o.data, F = I.FARM, pets = I.pets.list(p);
      const feedable = []; p.inv.slots.forEach(function (s, i) { if (s && I.barn.rationOf(s.id)) feedable.push([i, s]); });
      const sig = JSON.stringify([d.animals, d.feed, d.stock, pets, feedable.map(function (x) { return [x[0], x[1].id, x[1].qty]; })]);
      if (!force && sig === this.sig) return; this.sig = sig;
      $('barn-info').textContent = 'Chaque matin, chaque animal mange une ration de l’auge et produit : œufs, lait ou laine, parfois du fumier. Bien nourri plusieurs jours de suite, il produit davantage.';
      $('barn-acount').textContent = d.animals.length + ' / ' + F.MAX_ANIMALS;
      $('barn-feed').textContent = d.feed + ' / ' + F.FEED_CAP + ' rations';
      this.A.textContent = '';
      if (!d.animals.length) this.A.appendChild(el('div', 'note', 'Aucun animal. Apprivoise une créature (friandise, touche F), puis installe-la ici.'));
      d.animals.forEach((a, i) => {
        const k = I.barn.productOf(a.seed, a.sp), row = el('div', 'barn-row');
        row.appendChild(this.face(a.seed, a.sp, a.v));
        const mid = el('div', 'barn-mid'); mid.appendChild(el('b', '', I.pets.nameOf(a.seed, a.sp)));
        const hearts = Math.round(a.hap / 2); mid.appendChild(el('div', 'barn-hearts', '♥'.repeat(hearts) + '♡'.repeat(5 - hearts)));
        mid.appendChild(el('small', '', I.ITEMS[k].name + ' ×' + I.barn.yieldOf(a.hap) + ' par jour' + (d.feed < 1 ? ' — a faim !' : '')));
        row.appendChild(mid);
        const b = el('button', 'btn small', 'Reprendre'); b.dataset.take = i; row.appendChild(b);
        this.A.appendChild(row);
      });
      this.P.textContent = '';
      if (!pets.length) this.P.appendChild(el('div', 'note', 'Aucun compagnon avec toi.'));
      pets.forEach((q, i) => {
        const row = el('div', 'barn-row'); row.appendChild(this.face(q.seed, q.sp, q.v));
        const mid = el('div', 'barn-mid'); mid.appendChild(el('b', '', I.pets.nameOf(q.seed, q.sp))); mid.appendChild(el('small', '', 'Donne : ' + I.ITEMS[I.barn.productOf(q.seed, q.sp)].name.toLowerCase()));
        row.appendChild(mid);
        const b = el('button', 'btn small', 'Installer'); b.dataset.put = i; if (d.animals.length >= F.MAX_ANIMALS) b.disabled = true; row.appendChild(b);
        this.P.appendChild(row);
      });
      this.T.textContent = '';
      const bar = el('div', 'f-bar barn-bar'), fill = el('div', 'f-fill'); fill.style.width = Math.round(100 * d.feed / F.FEED_CAP) + '%'; bar.appendChild(fill); this.T.appendChild(bar);
      this.T.appendChild(el('div', 'note', 'Botte de foin = ' + I.FARM.HAY_RATIONS + ' rations, le reste (fibre, légume, fruit, céréale, herbe) = 1. Les animaux affamés perdent du bonheur.'));
      this.V.textContent = '';
      if (!feedable.length) this.V.appendChild(el('div', 'note', 'Rien à donner : fabrique une botte de foin (établi) ou récolte des légumes.'));
      const g = el('div', 'barn-grid'); feedable.forEach((x) => { const s = this.icon(x[1].id, x[1].qty); s.dataset.feed = x[0]; g.appendChild(s); }); this.V.appendChild(g);
      this.K.textContent = '';
      const g2 = el('div', 'barn-grid'); let any = false;
      Object.keys(d.stock).forEach((k) => { if (d.stock[k] > 0) { any = true; const s = this.icon(k, d.stock[k]); s.dataset.k = k; s.title = NAMES[k]; g2.appendChild(s); } });
      this.K.appendChild(any ? g2 : el('div', 'note', 'Rien pour l’instant : reviens demain matin.'));
    },
  };
  I.BarnUI = BarnUI;
})((window.Iles = window.Iles || {}));
