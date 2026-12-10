/* Écran de coffre / four. Un clic sur un objet le fait passer de l'autre côté ; la logique est dans systems/containers.js. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const MSG = {
    far: 'Tu es trop loin.', full: 'C’est plein.', invFull: 'Ton sac est plein.', empty: '',
    badItem: 'Le four n’accepte que du minerai (cuivre, fer, argent, or) ou du combustible (bois, branche, planche, charbon, bambou).',
    packed: 'Un coffre chargé ne se range pas dans un autre coffre : pose-le d’abord.',
    occupied: 'Cette case contient déjà autre chose.', maxLinks: 'Ce relais est déjà relié au maximum de coffres.',
  };

  /*
   * L'écran ne reconstruit JAMAIS ses cases : on les crée une fois à l'ouverture, puis on ne touche qu'à celles qui changent
   * (image, quantité), à la barre de cuisson et à la flamme. Avant, tout était refait dix fois par seconde pendant la cuisson :
   * la flamme repartait de zéro (clignotement), les images se rechargeaient et un clic pouvait se perdre entre l'appui et le relâchement.
   */
  const ContainerUI = {
    id: null, kind: null,
    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app;
      this.body = $('cont-body'); this.inv = $('cont-inv'); this.noteEl = $('cont-note'); this.infoEl = $('cont-info'); this.invCells = [];
      this.body.addEventListener('click', (e) => {
        const lk = e.target.closest('[data-link]');
        if (lk) { I.Net.command({ t: 'link', id: this.id, chest: lk.dataset.link }, (r) => { this.feedback(r); this.render(true); }); return; }
        const s = e.target.closest('[data-w]');
        if (s) this.app.containerAction('take', isNaN(+s.dataset.w) ? s.dataset.w : +s.dataset.w);
      });
      $('btn-cont-putall').addEventListener('click', () => this.all('put'));
      $('btn-cont-takeall').addEventListener('click', () => this.all('take'));
      this.inv.addEventListener('click', (e) => {
        const s = e.target.closest('[data-i]');
        if (s) this.app.containerAction('put', +s.dataset.i);
      });
    },

    /** « Tout déposer » (sac hors barre rapide) ou « Tout prendre » (contenu du coffre) : une commande par pile, l'une après l'autre. */
    all: function (kind) {
      const o = this.obj(), p = this.game.local; const relay = o && o.type === 'moon_relay';
      if (!o || !p || !(I.containers.chestLike(o.type) || (relay && kind === 'put')) || this.busy) return;
      const idx = [];
      if (kind === 'put') p.inv.slots.forEach((s, i) => { if (s && i >= I.config.HOTBAR_SIZE && (relay || I.containers.accepts(o, s.id))) idx.push(i); });
      else o.data.inv.slots.forEach((s, i) => { if (s) idx.push(i); });
      if (!idx.length) { this.noteEl.textContent = kind === 'put' ? (o.type === 'super_chest' ? 'Rien à déposer : ton sac n’a aucun objet de la couleur de ce coffre (la barre rapide reste dans ton sac).' : 'Rien à déposer (la barre rapide reste dans ton sac).') : 'Le coffre est vide.'; this.noteEl.className = 'note'; return; }
      this.busy = true; let sent = 0, left = 0;
      const next = (k) => {
        if (k >= idx.length) { this.busy = false; this.noteEl.textContent = relay ? sent + ' pile(s) envoyée(s)' + (left ? ', ' + left + ' restent dans ton sac (aucun coffre relié ne les accepte, ou il est plein).' : '.') : ''; this.noteEl.className = 'note'; this.render(true); return; }
        // le super-coffre se retrie après chaque retrait : la pile suivante revient toujours en case 0
        I.Net.command(kind === 'put' ? { t: 'put', id: o.id, i: idx[k] } : { t: 'take', id: o.id, where: kind === 'take' && o.type === 'super_chest' ? 0 : idx[k] }, (r) => {
          if (relay && r) { if (r.ok) sent++; else if (r.reason === 'noTarget' || r.reason === 'full') left++; }
          if (r && r.ok === false && (r.reason === 'invFull' || r.reason === 'far' || (!relay && r.reason === 'full'))) { this.busy = false; this.feedback(r); this.render(true); return; }
          next(k + 1);
        });
      };
      next(0);
    },

    obj: function () { return this.game.state.world.byId.get(this.id) || null; },

    open: function (id) {
      this.id = id; this.noteEl.textContent = ''; this.noteEl.className = 'note';
      const o = this.obj(), p = this.game.local;
      this.busy = false; this.kind = null;
      if (!o || !o.data || !p) { this.body.innerHTML = ''; this.inv.innerHTML = ''; return; }
      const fn = o.type === 'furnace', sup = o.type === 'super_chest', rel = o.type === 'moon_relay';
      const name = fn ? 'Four' : sup ? 'Super-coffre' : rel ? 'Relais lunaire' : 'Coffre';
      $('cont-title').textContent = name; $('cont-pname').textContent = name; $('cont-cols').classList.toggle('is-furnace', fn);
      $('screen-container').firstElementChild.classList.toggle('is-super', sup);
      $('btn-cont-takeall').classList.toggle('hidden', rel);
      if (sup || rel) {
        const col = o.c ? I.COLORS[o.c - 1].name.toLowerCase() : null;
        this.infoEl.textContent = rel ? 'Dépose un objet : il part tout seul dans le super-coffre relié de sa couleur (n’importe où dans ce monde). Un objet sans couleur va dans un super-coffre sans couleur.'
          : (col ? 'Super-coffre ' + col + ' : n’accepte que les objets de couleur « ' + col + ' ».' : 'Super-coffre sans couleur : n’accepte que les objets sans couleur.') + ' Rangé par type : ' + I.containers.CATS.map(function (c) { return c[1]; }).join(', ') + '.';
        this.infoEl.classList.remove('hidden');
      } else { this.infoEl.textContent = ''; this.infoEl.classList.add('hidden'); }
      // squelette : une seule fois
      if (fn) {
        this.body.innerHTML = '<div class="furnace">' +
          '<div class="f-col"><div class="f-label">Minerai</div><div class="slot" data-w="input"></div></div>' +
          '<div class="f-col"><div class="f-label">Combustible</div><div class="slot" data-w="fuel"></div></div>' +
          '<div class="f-mid"><div class="f-flame"></div><div class="f-bar"><div class="f-fill"></div></div></div>' +
          '<div class="f-col"><div class="f-label">Lingot</div><div class="slot" data-w="output"></div></div></div>' +
          '<div class="note f-note"></div>';
        this.cells = { input: this.body.querySelector('[data-w=input]'), fuel: this.body.querySelector('[data-w=fuel]'), output: this.body.querySelector('[data-w=output]') };
        this.flame = this.body.querySelector('.f-flame'); this.fill = this.body.querySelector('.f-fill'); this.fnote = this.body.querySelector('.f-note');
      } else if (rel) {
        const W = this.game.state.world, chests = W.structures.filter(function (x) { return x.type === 'super_chest' && x.data; });
        this.body.innerHTML = '<div class="relay">' + (chests.length ? chests.map(function (c) {
          const cn = c.c ? I.COLORS[c.c - 1].name : 'Sans couleur', hex = c.c ? 'rgb(' + I.COLORS[c.c - 1].rgb.join(',') + ')' : '#d8d0c0';
          return '<div class="rl-row" data-row="' + c.id + '"><span class="rl-sw" style="background:' + (hex || '#888') + '"></span><span class="rl-nm">' + cn + '<small> · ' + c.tx + ', ' + c.ty + '</small></span><span class="rl-fill"></span><button class="rl-btn" data-link="' + c.id + '">Relier</button></div>';
        }).join('') : '<div class="note">Aucun super-coffre dans ce monde. Pose-en un, puis reviens le relier ici.</div>') + '</div>';
        this.cells = [];
      } else {
        const n = o.data.inv.slots.length; let h = '';
        for (let i = 0; i < n; i++) h += '<div class="slot" data-w="' + i + '"></div>';
        this.body.innerHTML = '<div class="chest-grid' + (sup ? ' big' : '') + '">' + h + '</div>';
        this.cells = Array.prototype.slice.call(this.body.querySelectorAll('[data-w]'));
      }
      let hi = ''; for (let i = 0; i < p.inv.slots.length; i++) hi += '<div class="slot' + (i < I.config.HOTBAR_SIZE ? ' hot' : '') + '" data-i="' + i + '"></div>';
      this.inv.innerHTML = hi; this.invCells = Array.prototype.slice.call(this.inv.children);
      this.inv.classList.toggle('big', sup);
      this.kind = fn ? 'furnace' : rel ? 'relay' : 'chest'; this.fsig = null; this.pc = this.ic = this.cnote = null;
      this.render(true);
    },

    feedback: function (r) {
      if (r.ok) { this.noteEl.textContent = ''; return; }
      this.noteEl.textContent = r.reason === 'color' ? (r.color ? 'Ce super-coffre n’accepte que les objets de sa couleur (' + r.color + ').' : 'Ce super-coffre sans couleur n’accepte que les objets sans couleur.') : r.reason === 'noTarget' ? 'Aucun super-coffre relié n’accepte cet objet (' + (r.color || '') + ') : relie-en un de cette couleur.' : (MSG[r.reason] || '');
      this.noteEl.className = 'note err';
    },

    /** Met à jour une case seulement si son contenu a changé. */
    setCell: function (el, s) {
      const sig = s ? s.id + ':' + s.qty + (s.k ? 'k' : '') : '';
      if (el._sig === sig) return;
      el._sig = sig;
      const id = s && s.id;
      if (!s) { el.textContent = ''; el.removeAttribute('title'); el.classList.remove('packed'); return; }
      if (el._id !== id) { el.innerHTML = '<img alt=""><span class="qty"></span>'; el._id = id; el._img = el.firstChild; el._q = el.lastChild; el._img.src = this.S.iconURL[id]; el._img.alt = el._img.title = I.ITEMS[id].name; }
      el._q.textContent = s.qty > 1 ? s.qty : ''; el.classList.toggle('packed', !!s.k);
    },

    render: function (force) {
      const p = this.game.local, o = this.obj();
      if (!p || !o || !o.data || !this.kind) return;
      const d = o.data;
      if (this.kind === 'relay') {
        const L = d.links, W = this.game.state.world;
        for (const row of this.body.querySelectorAll('[data-row]')) {
          const c = W.byId.get(row.dataset.row), on = L.indexOf(row.dataset.row) >= 0, n = c && c.data ? c.data.inv.slots.filter(Boolean).length + ' / ' + c.data.inv.slots.length : '',
            sg = (on ? 1 : 0) + '|' + n;
          if (row._sg === sg) continue; row._sg = sg;
          row.classList.toggle('on', on); row.querySelector('.rl-btn').textContent = on ? 'Délier' : 'Relier'; row.querySelector('.rl-fill').textContent = n;
        }
        const pc = L.length + ' relié(s)';
        if (pc !== this.pc) { this.pc = pc; $('cont-pcount').textContent = pc; }
      } else if (this.kind === 'chest') {
        for (let i = 0; i < this.cells.length; i++) this.setCell(this.cells[i], d.inv.slots[i]);
        const pc = d.inv.slots.filter(Boolean).length + ' / ' + d.inv.slots.length;
        if (pc !== this.pc) { this.pc = pc; $('cont-pcount').textContent = pc; }
      } else {
        for (const k of ['input', 'fuel', 'output']) this.setCell(this.cells[k], d[k]);
        const sm = (d.input && I.containers.smeltOf(d.input.id)) || I.containers.smeltOf('copper_ore'), pct = d.input ? Math.min(100, Math.round(d.progress / sm.time * 100)) : 0;
        const fs = pct + '|' + (d.lit ? 1 : 0) + '|' + sm.need + '|' + sm.time;
        if (fs !== this.fsig) {
          this.fsig = fs;
          this.fill.style.width = pct + '%'; this.flame.classList.toggle('on', !!d.lit);
          this.fnote.textContent = sm.need + ' minerais + du combustible → 1 lingot (' + sm.time + ' s). Cuivre, fer, argent ou or ; un minerai coloré donne un lingot de la même couleur. Il continue de chauffer même si tu t’éloignes. Il cuit aussi le pain de la table de cuisine, si elle est à côté.';
        }
        if (this.pc !== '') { this.pc = ''; $('cont-pcount').textContent = ''; }
      }
      for (let i = 0; i < this.invCells.length; i++) this.setCell(this.invCells[i], p.inv.slots[i]);
      const ic = p.inv.slots.filter(Boolean).length + ' / ' + p.inv.slots.length;
      if (ic !== this.ic) { this.ic = ic; $('cont-icount').textContent = ic; }
    },
  };
  I.ContainerUI = ContainerUI;
})((window.Iles = window.Iles || {}));
