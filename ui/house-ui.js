/*
 * Écran de la Table de maison : modèle d'époque, trois emplacements de matériaux (murs, toit, murs intérieurs : la couleur vient du
 * matériau), forme de l'intérieur sur un damier (clic / glisser pour allumer ou éteindre les cases), aperçu de la maison, « Dessiner le plan ».
 * L'écran ne consomme rien : les matériaux ne sont que des échantillons de couleur (app.house -> commande 'house').
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const MSG = {
    full: 'Ton sac est plein : fais de la place d’abord.', ingredients: 'Il te faut un exemplaire de chaque matériau choisi dans ton sac.', far: 'Tu es trop loin de la table.', bad: 'Impossible.',
    few: 'Il faut au moins ' + I.HOUSE.MIN_CELLS + ' cases d’intérieur.', split: 'L’intérieur doit être d’un seul tenant : toutes les cases se touchent par un côté.', incomplete: 'Choisis un matériau pour chaque emplacement.',
  };
  const H = I.HOUSE;
  const STEPS = ['Modèle', 'Matériaux', 'Intérieur', 'Plan'];

  const HouseUI = {
    id: null, model: 'cottage', mats: [null, null, null], target: null, cells: null, step: 0,
    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app;
      this.models = $('house-models'); this.slotsEl = $('house-slots'); this.prev = $('house-prev'); this.info = $('house-info'); this.inv = $('house-inv'); this.noteEl = $('house-note'); this.grid = $('house-grid');
      this.sig = ''; this.busy = false; this.cells = this.rect(6, 4);
      let h = '';
      for (let k = 0; k < H.GW * H.GH; k++) h += '<div class="hc ' + (((k % H.GW) + Math.floor(k / H.GW)) % 2 ? 'b' : 'a') + '" data-k="' + k + '"></div>';
      this.grid.innerHTML = h; this.cellEls = this.grid.children;
      let paint = -1;
      const apply = (k) => { if (paint < 0 || this.cells[k] === paint) return; this.cells[k] = paint; this.note(''); this.render(true); };
      this.grid.addEventListener('pointerdown', (e) => { const c = e.target.closest('[data-k]'); if (!c) return; e.preventDefault(); const k = +c.dataset.k; paint = this.cells[k] ? 0 : 1; apply(k); });
      this.grid.addEventListener('pointerover', (e) => { if (paint < 0) return; const c = e.target.closest('[data-k]'); if (c) apply(+c.dataset.k); });
      window.addEventListener('pointerup', () => { paint = -1; });
      this.models.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { this.model = b.dataset.m; this.note(''); this.render(true); } });
      this.slotsEl.addEventListener('click', (e) => {
        const c = e.target.closest('[data-s]'); if (!c) return;
        const i = +c.dataset.s;
        if (this.mats[i]) { this.mats[i] = null; this.target = i; } else this.target = this.target === i ? null : i;
        this.note(''); this.render(true);
      });
      this.inv.addEventListener('click', (e) => { const c = e.target.closest('[data-i]'); if (c) this.place(+c.dataset.i); });
      $('btn-house-clear').addEventListener('click', () => { this.cells = new Uint8Array(H.GW * H.GH); this.note(''); this.render(true); });
      $('btn-house-make').addEventListener('click', () => this.make());
      $('btn-house-walls').addEventListener('click', () => I.Menu.openCrafting('house'));
      $('btn-house-prev').addEventListener('click', () => this.go(this.step - 1));
      $('btn-house-next').addEventListener('click', () => this.go(this.step + 1));
      $('hw-steps').addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (b) this.go(+b.dataset.st); });
    },

    rect: function (w, h) { const c = new Uint8Array(H.GW * H.GH), x0 = (H.GW - w) >> 1, y0 = (H.GH - h) >> 1; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) c[y * H.GW + x] = 1; return c; },
    note: function (t, err) { this.noteEl.textContent = t || ''; this.noteEl.className = 'note' + (err ? ' err' : ''); },
    open: function (id) { this.id = id; this.target = null; this.step = 0; this.sig = ''; this.note(''); this.render(true); },
    go: function (k) { this.step = Math.max(0, Math.min(STEPS.length - 1, k)); this.note(''); this.render(true); },

    /** Pose un matériau du sac (échantillon) dans l'emplacement visé, ou dans le premier emplacement vide qui l'accepte. */
    place: function (i) {
      const p = this.game.local, s = p && p.inv.slots[i];
      if (!s) return;
      const fits = (k) => I.houses.matOk(H.SLOTS[k].k, s.id);
      if (![0, 1, 2].some(fits)) { this.note('Ce matériau ne peut pas servir à construire une maison. Essaie du bois, de la pierre, du fer… (couleurs au choix).', true); return; }
      let t = this.target;
      if (t === null) { const empty = [0, 1, 2].filter((k) => !this.mats[k]); t = empty.find(fits); if (t === undefined) { this.note('Les trois emplacements sont pleins : clique sur un matériau pour le retirer.', true); return; } }
      if (!fits(t)) { this.note('Ce matériau ne convient pas pour « ' + H.SLOTS[t].label.toLowerCase() + ' » (' + H.ALLOW[H.SLOTS[t].k].map((b) => H.MAT[b].noun).join(', ') + ').', true); return; }
      this.mats[t] = s.id; this.target = null; this.note(''); this.render(true);
    },

    make: function () {
      const a = I.houses.analyze(this.model, this.mats, this.cells);
      if (!a.ok || this.busy) return;
      this.busy = true;
      this.app.house(this.id, this.model, this.mats.slice(), I.houses.pack(this.cells), (r) => {
        this.busy = false;
        this.note(r.ok ? 'Plan dessiné : « ' + r.name + ' » est dans ton sac. Pose-le sur un terrain dégagé.' : (MSG[r.reason] || MSG.bad), !r.ok);
        this.render(true);
      });
    },

    render: function (force) {
      const p = this.game.local;
      if (!p) return;
      this.mats = this.mats.map(function (id) { return id && p.inv.count(id) > 0 ? id : null; }); // un échantillon que le sac ne contient plus est retiré
      const hex = I.houses.pack(this.cells);
      const sig = p.inv.rev + '|' + this.model + '|' + this.mats.join(',') + '|' + this.target + '|' + hex;
      if (!force && sig === this.sig) return;
      this.sig = sig;
      const S = this.S, a = I.houses.analyze(this.model, this.mats, this.cells), M = H.MODELS[this.model];

      this.models.innerHTML = H.MODEL_ORDER.map((m) => {
        const img = I.houseArt.exterior(m, a.mats[0] && I.houses.matOk('wall', a.mats[0]) ? I.houses.rgbOf(a.mats[0]) : null, a.mats[1] && I.houses.matOk('roof', a.mats[1]) ? I.houses.rgbOf(a.mats[1]) : null).toDataURL();
        return '<button class="fmodel' + (m === this.model ? ' on' : '') + '" data-m="' + m + '" title="' + H.MODELS[m].desc + '"><img class="himg" src="' + img + '" alt=""><span>' + H.MODELS[m].name + '</span></button>';
      }).join('');
      this.slotsEl.innerHTML = this.mats.map((id, i) =>
        '<div class="fcol"><div class="fslot' + (this.target === i ? ' target' : '') + '" data-s="' + i + '"><div class="slot">' + (id ? '<img src="' + S.iconURL[id] + '" alt="" title="' + I.ITEMS[id].name + '">' : '') + '</div><span class="fnum">' + (i + 1) + '</span></div><div class="flabel">' + H.SLOTS[i].label + '</div></div>').join('');
      // assistant : pastilles d'étapes, une étape visible, boutons précédent / suivant
      const stepOk = [true, a.reason !== 'incomplete', a.reason !== 'few' && a.reason !== 'split', a.ok];
      $('hw-steps').innerHTML = STEPS.map((nm, k) => '<button class="hw-chip' + (k === this.step ? ' on' : k < this.step && stepOk[k] ? ' done' : '') + '" data-st="' + k + '">' + (k + 1) + '. ' + nm + (k < this.step && stepOk[k] ? ' ✓' : '') + '</button>').join('<span class="hw-line"></span>');
      Array.prototype.forEach.call(document.querySelectorAll('#screen-house .hw-step'), (el) => el.classList.toggle('on', +el.dataset.step === this.step));
      $('btn-house-prev').disabled = this.step === 0; $('btn-house-next').disabled = this.step === STEPS.length - 1;
      this.prev.innerHTML = '<img src="' + I.houseArt.ofPlan(a).toDataURL() + '" alt="">';
      for (let k = 0; k < this.cellEls.length; k++) this.cellEls[k].classList.toggle('on', !!this.cells[k]);

      let why = '';
      if (a.ok) {
        const cost = a.need.map(function (nd, i) { return '<div class="fpart"><span class="sw" style="background:rgb(' + I.houses.rgbOf(nd.id).join(',') + ')"></span>' + H.SLOTS[i].label + ' : ' + nd.qty + ' × ' + I.ITEMS[nd.id].name + '</div>'; }).join('');
        this.info.innerHTML = '<div class="fname">' + a.name + '</div><div class="fsub">' + a.n + ' cases d’intérieur · matériaux du chantier :</div>' + cost;
      } else {
        why = a.reason === 'incomplete' ? MSG.incomplete : a.reason === 'few' || a.reason === 'split' ? MSG[a.reason] : '';
        this.info.innerHTML = '<div class="fname">' + M.name + '</div><div class="fsub">' + M.desc + '</div><div class="fsub">' + a.n + ' case' + (a.n > 1 ? 's' : '') + ' d’intérieur. ' + why + '</div>';
      }
      $('btn-house-make').disabled = !a.ok;
      this.inv.innerHTML = p.inv.slots.map((s, i) => {
        if (!s) return '<div class="slot" data-i="' + i + '"></div>';
        const ok = [0, 1, 2].some((k) => I.houses.matOk(H.SLOTS[k].k, s.id));
        return '<div class="slot' + (ok ? '' : ' bad') + '" data-i="' + i + '"><img src="' + S.iconURL[s.id] + '" alt="" title="' + I.ITEMS[s.id].name + '">' + (s.qty > 1 ? '<span class="qty">' + s.qty + '</span>' : '') + '</div>';
      }).join('');
    },
  };
  I.HouseUI = HouseUI;
})((window.Iles = window.Iles || {}));
