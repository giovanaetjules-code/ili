/* Créateur d'avatar (menu titre, pause ou Options) : aperçu en direct des quatre directions, onglets (corps, cheveux, tête, vêtements, accessoires), validation = sauvegarde + envoi à l'hôte. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  // [clé, libellé, type (c = couleurs, s = choix dans une liste), onglet]
  const TABS = [['body', 'Corps'], ['hair', 'Cheveux'], ['head', 'Tête'], ['cloth', 'Vêtements'], ['acc', 'Accessoires']];
  const ROWS = [
    ['sk', 'Peau', 'c', 'body'], ['ey', 'Yeux', 'c', 'body'], ['fc', 'Visage', 's', 'body'],
    ['hs', 'Coiffure', 's', 'hair'], ['hc', 'Couleur des cheveux', 'c', 'hair'],
    ['hh', 'Couvre-chef', 's', 'head'], ['hk', 'Couleur du couvre-chef', 'c', 'head'],
    ['tt', 'Haut', 's', 'cloth'], ['tn', 'Couleur du haut', 'c', 'cloth'], ['pn', 'Pantalon', 'c', 'cloth'], ['bt', 'Bottes', 'c', 'cloth'],
    ['at', 'Cou / front', 's', 'acc'], ['bk', 'Dos', 's', 'acc'], ['ac', 'Couleur (écharpe, cape, ailes…)', 'c', 'acc'],
  ];
  const AvatarUI = {
    av: null, tab: 'body',
    init: function (app) {
      this.app = app;
      const tabs = $('av-tabs'), rows = $('av-rows');
      TABS.forEach((t) => { const b = document.createElement('button'); b.className = 'btn small av-tab'; b.dataset.t = t[0]; b.textContent = t[1]; b.addEventListener('click', () => { this.tab = t[0]; this.refresh(); }); tabs.appendChild(b); });
      ROWS.forEach((r) => {
        const k = r[0], d = document.createElement('div');
        d.className = 'av-row' + (r[2] === 'c' ? ' col' : ''); d.dataset.k = k; d.dataset.tab = r[3];
        d.innerHTML = '<span>' + r[1] + '</span>';
        if (r[2] === 'c') {
          const box = document.createElement('div'); box.className = 'av-sw';
          I.avatar.PAL[k].forEach(function (col, i) { const b = document.createElement('button'); b.style.background = col; b.dataset.i = i; b.title = col; box.appendChild(b); });
          box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.set(k, +b.dataset.i); });
          d.appendChild(box);
        } else {
          const box = document.createElement('div'); box.className = 'av-pick';
          box.innerHTML = '<button class="btn small" data-d="-1">◀</button><b></b><button class="btn small" data-d="1">▶</button>';
          box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { const n = I.avatar.MAXN[k]; this.set(k, (this.av[k] + +b.dataset.d + n) % n); } });
          d.appendChild(box);
        }
        rows.appendChild(d);
      });
      $('av-random').addEventListener('click', () => { this.av = I.avatar.random(); this.refresh(); });
      $('av-reset').addEventListener('click', () => { this.av = I.avatar.def(); this.refresh(); });
      $('av-cancel').addEventListener('click', () => I.Menu.show(I.Menu.avatarFrom || 'options'));
      $('av-ok').addEventListener('click', () => this.ok());
    },
    /** Nouvelle histoire, tout début : le même écran sert à choisir son nom (obligatoire) et son avatar. */
    creating: function () { const g = this.app.game, s = g && g.state, f = s && s.progress.flags.saga; return !!(f && f.on && f.step === 'create'); },
    open: function () {
      const dr = !!this.dreaming; this.av = dr ? I.avatar.random() : I.avatar.sanitize(this.app.settings.avatar); // (le rêve : la femme que le joueur dessine)
      const cr = this.creating(); $('av-namebox').classList.toggle('hidden', !cr); $('av-cancel').classList.toggle('hidden', cr || dr);
      $('av-ok').textContent = dr ? 'Elle apparaît' : cr ? 'Commencer l’aventure' : 'Valider'; $('screen-avatar').querySelector('h2').textContent = dr ? 'La femme de ton rêve' : cr ? 'Crée ton joueur' : 'Mon avatar';
      $('av-note').textContent = '';
      this.refresh();
      clearInterval(this.iv);
      this.iv = setInterval(() => { if (I.Menu.screen !== 'avatar') { clearInterval(this.iv); return; } this.t = (this.t || 0) + 1; this.draw(); }, 160);
    },
    set: function (k, v) { this.av[k] = v; this.refresh(); },
    refresh: function () {
      Array.from(document.querySelectorAll('#av-tabs .av-tab')).forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
      ROWS.forEach((r) => {
        const row = document.querySelector('#av-rows .av-row[data-k="' + r[0] + '"]'), v = this.av[r[0]];
        row.classList.toggle('hidden', r[3] !== this.tab);
        if (r[2] === 'c') Array.from(row.querySelectorAll('.av-sw button')).forEach(function (b) { b.classList.toggle('on', +b.dataset.i === v); });
        else row.querySelector('b').textContent = I.avatar.NAMES[r[0]][v];
      });
      this.draw();
    },
    /** Aperçu : les quatre directions, en train de marcher. */
    draw: function () {
      const S = I.debug.renderer && I.debug.renderer.S, cv = $('av-preview'), g = cv.getContext('2d');
      if (!S) return;
      const set = S.avatarSet(this.av), f = (this.t || 0) % 4;
      g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
      ['down', 'left', 'up', 'right'].forEach(function (dir, i) {
        const e = set[dir][f];
        g.drawImage(e.c, 0, 0, e.c.width, e.c.height, 8 + i * 62, 4, e.c.width * 4, e.c.height * 4);
      });
    },
    ok: function () {
      const app = this.app, av = I.avatar.sanitize(this.av);
      if (this.dreaming) { // pas de sauvegarde dans les réglages : c'est la femme du rêve, pas le joueur
        const me = this; I.Net.command({ t: 'sagaWoman', av: I.avatar.pack(av) }, function (r) { if (r && r.ok) { me.dreaming = false; I.Menu.show('playing'); } else $('av-note').textContent = 'Le rêve se dérobe… réessaie.'; });
        return;
      }
      if (this.creating()) {
        const name = $('av-name').value.trim();
        if (!name) { $('av-note').textContent = 'Il faut choisir un nom.'; return; }
        app.settings.avatar = av; app.applySettings();
        I.Net.command({ t: 'sagaStart', name: name, av: I.avatar.pack(av) }, function (r) { if (r && r.ok) I.Menu.show('playing'); else $('av-note').textContent = 'Impossible pour l’instant.'; });
        return;
      }
      app.settings.avatar = av; app.applySettings();
      if (app.hasPlayer && app.hasPlayer() && app.game.local && !I.story.on(app.game.state)) I.Net.command({ t: 'avatar', av: I.avatar.pack(av) });
      I.Menu.show(I.Menu.avatarFrom || 'options');
    },
  };
  I.AvatarUI = AvatarUI;
})((window.Iles = window.Iles || {}));
