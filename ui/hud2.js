/* Petit HUD du joueur 2 (écran partagé) : vie, faim, barre rapide, objet à côté, messages. Ne modifie jamais l'état du jeu. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const C = I.config;

  const HUD2 = {
    init: function (game, S) {
      this.game = game; this.S = S; this.lastRev = -1; this.lastSel = -1; this.lastVit = ''; this.lastPrompt = null;
      const box = $('hud2'); if (!box) return;
      box.innerHTML =
        '<div id="h2-vitals" class="panel small"><div class="bar hp"><i id="h2-hp"></i><span id="h2-hpt"></span></div><div class="bar hun"><i id="h2-hun"></i><span id="h2-hunt"></span></div></div>' +
        '<div id="h2-tag" class="panel small">Joueur 2<span id="h2-buffs"></span></div>' +
        '<div id="h2-toasts"></div>' +
        '<div id="h2-prompt" class="panel small hidden"><kbd>/</kbd><span id="h2-prompt-text"></span></div>' +
        '<div id="h2-hotbar" class="panel small"></div>';
      this.el = { hp: $('h2-hp'), hun: $('h2-hun'), hpt: $('h2-hpt'), hunt: $('h2-hunt'), hot: $('h2-hotbar'), toasts: $('h2-toasts'), buffs: $('h2-buffs'), prompt: $('h2-prompt'), promptText: $('h2-prompt-text') };
      this.el.hot.addEventListener('click', (e) => {
        const s = e.target.closest('.slot'), p = this.game.state && this.game.state.players[I.SPLIT_ID];
        if (s && p) { p.sel = +s.dataset.i; this.lastSel = -1; }
      });
    },
    /** Les textes du jeu parlent des touches du joueur 1 : on les traduit pour le joueur 2 (flèches, /, Entrée, point). */
    keys: function (t) {
      return String(t).replace(/ZQSD/g, 'les flèches').replace(/touche C/g, 'touche .').replace(/\bF\b/g, '/').replace(/Clique !/g, 'Appuie sur Entrée !')
        .replace(/Maintiens le clic/g, 'Maintiens Entrée').replace(/\(clic : ramener la ligne\)/g, '(Entrée : ramener la ligne)').replace(/\bclic\b/g, 'Entrée');
    },
    toast: function (text) {
      if (!this.el) return;
      text = this.keys(text);
      const t = this.el.toasts;
      for (const k of Array.from(t.children)) if (k.textContent === text) t.removeChild(k);
      const el = document.createElement('div'); el.className = 'toast panel small info'; el.textContent = text; el.dataset.life = '3';
      t.appendChild(el); while (t.children.length > 4) t.removeChild(t.firstChild);
    },
    onEvent: function (e) {
      if (e.pid !== I.SPLIT_ID) return;
      if (e.type === 'pickup') this.toast('+' + e.qty + ' ' + I.ITEMS[e.item].name);
      else if (e.type === 'msg') this.toast(e.text);
      else if (e.type === 'craft') this.toast('Fabriqué : ' + e.name + (e.qty > 1 ? ' ×' + e.qty : ''));
      else if (e.type === 'say') this.toast(e.title + ' : ' + e.text);
      else if (e.type === 'learn') this.toast('Nouvelle recette : ' + e.name + ' (touche . ou établi)');
      else if (e.type === 'ach') { const a = I.codex && I.codex.BY[e.id]; if (a) this.toast('Succès : ' + a.name + ' — ' + a.reward.map(function (r) { return r[1] + ' × ' + I.ITEMS[r[0]].name.toLowerCase(); }).join(', ') + (a.title ? ' · titre « ' + a.title + ' »' : '')); }
      else if (e.type === 'lvl') this.toast('Niveau ' + e.lv + ' ! +1 point de talent');
      else if (e.type === 'invFull') this.toast('Ton sac est plein !');
      else if (e.type === 'noTool') this.toast('Choisis un outil dans ta barre rapide (9 / 0).');
    },
    update: function (dt, p) {
      if (!this.el || !p) return;
      const hp = Math.round(p.hp), hun = Math.round(p.hun), M = I.vitals, k = hp + '|' + hun + '|' + M.maxOf(p);
      if (k !== this.lastVit) {
        this.lastVit = k;
        this.el.hp.style.width = (100 * hp / M.maxOf(p)) + '%'; this.el.hun.style.width = (100 * hun / M.MAXHUN) + '%';
        this.el.hpt.textContent = 'Vie ' + hp; this.el.hunt.textContent = 'Faim ' + hun;
        this.el.hp.parentNode.classList.toggle('low', hp < 25); this.el.hun.parentNode.classList.toggle('low', hun < 15);
      }
      const bf = p.buff ? (p.buff.regen > 0 ? 'R' : '') + (p.buff.speed > 0 ? 'V' : '') : '';
      if (bf !== this.lastBuf) { this.lastBuf = bf; this.el.buffs.textContent = (bf.indexOf('R') >= 0 ? ' · Régénération' : '') + (bf.indexOf('V') >= 0 ? ' · Vitesse' : ''); }
      if (p.inv.rev !== this.lastRev || p.sel !== this.lastSel) this.renderHotbar(p);
      const label = p.target ? p.target.label : null;
      if (label !== this.lastPrompt) { this.lastPrompt = label; this.el.prompt.classList.toggle('hidden', !label); if (label) this.el.promptText.textContent = label; }
      for (const el of Array.from(this.el.toasts.children)) {
        const life = +el.dataset.life - dt; el.dataset.life = life;
        if (life < 0.4) el.classList.add('fade');
        if (life <= 0) el.parentNode.removeChild(el);
      }
    },
    renderHotbar: function (p) {
      this.lastRev = p.inv.rev; this.lastSel = p.sel;
      const h = this.el.hot; h.innerHTML = '';
      for (let i = 0; i < C.HOTBAR_SIZE; i++) {
        const s = p.inv.slots[i], d = document.createElement('div');
        d.className = 'slot' + (i === p.sel ? ' sel' : ''); d.dataset.i = i;
        d.innerHTML = s ? '<img src="' + this.S.iconURL[s.id] + '" alt="' + I.ITEMS[s.id].name + '">' + (s.qty > 1 ? '<span class="qty">' + s.qty + '</span>' : '') : '';
        if (s) d.title = I.ITEMS[s.id].name;
        h.appendChild(d);
      }
    },
  };
  I.SPLIT_ID = 'p2';
  I.HUD2 = HUD2;
})((window.Iles = window.Iles || {}));
