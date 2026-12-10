/*
 * Écrans : titre, pause, inventaire, options, confirmation.
 * Menu.screen vaut 'title' | 'playing' | 'pause' | 'inventory' | 'options' | 'confirm'.
 * La simulation ne tourne que si screen === 'playing'.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const IDS = { title: 'screen-title', pause: 'screen-pause', inventory: 'screen-inventory', crafting: 'screen-crafting', container: 'screen-container', barn: 'screen-barn', calc: 'screen-calc', hand: 'screen-hand', forge: 'screen-forge', house: 'screen-house', enchant: 'screen-enchant', astro: 'screen-astro', talents: 'screen-talents', codex: 'screen-codex', shop: 'screen-shop', cook: 'screen-cook', map: 'screen-map', coop: 'screen-coop', mode: 'screen-mode', slots: 'screen-slots', char: 'screen-char', avatar: 'screen-avatar', options: 'screen-options', confirm: 'screen-confirm' };

  const Menu = {
    screen: 'title',
    optionsFrom: 'title',
    confirmFrom: 'title',
    confirmYes: null,

    init: function (app) {
      this.app = app;
      const on = function (id, fn) { $(id).addEventListener('click', fn); };
      on('btn-continue', function () { app.continueGame(); });
      on('btn-new', function () { app.requestNewGame(); });
      on('btn-load', function () { Menu.openSlots('load'); });
      on('btn-saveas', function () { Menu.openSlots('saveas'); });
      on('btn-slots-back', function () { Menu.show(Menu.slotsFrom); });
      $('slots-list').addEventListener('click', function (e) {
        const b = e.target.closest('[data-act]'); if (!b) return;
        Menu.slotAction(b.dataset.act, +b.dataset.slot);
      });
      on('btn-options', function () { Menu.openOptions('title'); });
      on('btn-resume', function () { Menu.show('playing'); });
      on('btn-save', function () { app.saveNow('manual'); Menu.refreshPauseNote(); });
      on('btn-pause-options', function () { Menu.openOptions('pause'); });
      on('btn-quit', function () { app.quitToTitle(); });
      on('btn-inv-close', function () { Menu.show('playing'); });
      on('btn-craft-close', function () { Menu.show('playing'); });
      on('btn-cont-close', function () { Menu.show('playing'); });
      on('btn-barn-close', function () { Menu.show('playing'); });
      on('btn-calc-close', function () { Menu.show('playing'); });
      on('btn-hand-close', function () { Menu.show('playing'); });
      on('btn-forge-close', function () { Menu.show('playing'); });
      on('btn-house-close', function () { Menu.show('playing'); });
      on('btn-ench-close', function () { Menu.show('playing'); });
      on('btn-astro-close', function () { Menu.show('playing'); });
      on('btn-codex-close', function () { Menu.show('playing'); });
      on('btn-shop-close', function () { Menu.show('playing'); });
      on('btn-codex', function () { Menu.show('codex'); });
      on('btn-cook-close', function () { Menu.show('playing'); });
      on('btn-coop', function () { Menu.openCoop('host', 'pause'); });
      on('btn-join', function () { Menu.openCoop('join', 'title'); });
      on('btn-coop-close', function () { I.Net.cancelJoin(); Menu.show(Menu.coopFrom); });
      I.CoopUI.init(app);
      on('btn-avatar', function () { Menu.avatarFrom = 'options'; Menu.show('avatar'); });
      on('btn-avatar-title', function () { Menu.avatarFrom = 'title'; Menu.show('avatar'); });
      on('btn-avatar-pause', function () { Menu.avatarFrom = 'pause'; Menu.show('avatar'); });
      I.AvatarUI.init(app);
      on('btn-options-close', function () { Menu.show(Menu.optionsFrom); });
      on('btn-controls', function () { const l = $('controls-list'), h = l.classList.toggle('hidden'); $('btn-controls').textContent = h ? 'Voir les commandes ▾' : 'Masquer les commandes ▴'; });
      on('btn-erase', function () {
        Menu.confirm('Effacer la sauvegarde ?', 'Ta progression sera définitivement perdue. Cette action est irréversible.', function () {
          app.eraseSave();
        }, 'options');
      });
      on('btn-confirm-no', function () { Menu.show(Menu.confirmFrom); });
      on('btn-confirm-yes', function () { const f = Menu.confirmYes; Menu.show(Menu.confirmFrom); if (f) f(); });

      const zoom = $('opt-zoom'), auto = $('opt-autosave'), help = $('opt-help'), shader = $('opt-shader'), music = $('opt-music'), sfx = $('opt-sfx'), voice = $('opt-voice');
      voice.addEventListener('input', function () { app.settings.voice = +voice.value / 100; app.applySettings(); });
      sfx.addEventListener('input', function () { app.settings.sfx = +sfx.value / 100; app.applySettings(); });
      music.addEventListener('input', function () { app.settings.music = +music.value / 100; app.applySettings(); });
      $('opt-split').addEventListener('change', function () { app.settings.split = $('opt-split').value; app.applySettings(); });
      shader.addEventListener('change', function () { app.settings.shader = shader.value; app.applySettings(); });
      zoom.addEventListener('change', function () { app.settings.zoom = +zoom.value; app.applySettings(); });
      auto.addEventListener('change', function () { app.settings.autosave = auto.checked; app.applySettings(); });
      help.addEventListener('change', function () { app.settings.help = help.checked; app.applySettings(); });
      $('opt-haptic').addEventListener('change', function () { app.settings.haptic = $('opt-haptic').checked; app.applySettings(); if (app.settings.haptic) I.Haptic.play('ok'); });
      $('opt-assist').addEventListener('change', function () { app.settings.assist = $('opt-assist').checked; app.applySettings(); });
      $('opt-joy').addEventListener('change', function () { app.settings.joy = $('opt-joy').value; app.applySettings(); });
      $('opt-tsize').addEventListener('change', function () { app.settings.tsize = +$('opt-tsize').value; app.applySettings(); });
      $('opt-lefty').addEventListener('change', function () { app.settings.lefty = $('opt-lefty').checked; app.applySettings(); });
    },

    show: function (name) {
      if (this.screen === 'shop' && name !== 'shop') I.Voice.stop();
      this.screen = name; document.body.classList.toggle('in-menu', name !== 'playing');
      for (const k in IDS) $(IDS[k]).classList.toggle('hidden', k !== name);
      I.HUD.show(name !== 'title' && name !== 'mode' && name !== 'char' && name !== 'talents' && this.app.hasPlayer()); // (les talents sont un écran plein : pas de barre rapide par-dessus)
      if (name === 'title') this.refreshTitle();
      if (name === 'slots') this.renderSlots();
      if (name === 'pause') { this.refreshPauseNote(); this.refreshPauseInfo(); const gg = this.app.game, lk = !!(gg.state && gg.local && I.story.on(gg.state)); $('btn-avatar-pause').disabled = lk; $('btn-avatar-pause').textContent = lk ? '🎭 Avatar imposé par l’histoire' : '🎭 Mon avatar'; }
      if (name === 'inventory') I.InventoryUI.open();
      if (name === 'crafting') I.CraftingUI.open(this.craftStation);
      if (name === 'map') I.BigMap.open();
      if (name === 'container') I.ContainerUI.open(this.containerId);
      if (name === 'barn') I.BarnUI.open(this.barnId);
      if (name === 'calc') I.CalcUI.open();
      if (name === 'hand') I.HandUI.open();
      if (name === 'forge') I.ForgeUI.open(this.forgeId);
      if (name === 'house') I.HouseUI.open(this.houseId);
      if (name === 'enchant') I.EnchantUI.open(this.enchantMode);
      if (name === 'astro') I.AstroUI.open();
      if (name === 'talents') I.TalentsUI.open();
      if (name === 'codex') I.CodexUI.open();
      if (name === 'shop') I.ShopUI.open();
      if (name === 'cook') I.CookUI.open(this.cookStation);
      if (name === 'options') this.syncOptions();
      if (name === 'coop') I.CoopUI.open(this.coopMode);
      if (name === 'avatar') I.AvatarUI.open();
      if (name === 'char') I.StoryUI.openCharPick();
      this.app.onScreenChange(name);
    },

    isPlaying: function () { return this.screen === 'playing'; },

    // ---------- emplacements de sauvegarde ----------
    /** mode : 'load' (reprendre ou supprimer), 'new' (choisir où commencer), 'saveas' (copier la partie en cours ailleurs). */
    openSlots: function (mode) { this.slotsMode = mode; this.slotsFrom = this.screen === 'pause' ? 'pause' : 'title'; this.show('slots'); },

    renderSlots: function () {
      const mode = this.slotsMode, L = I.SaveManager.list(), cur = this.app.game.state ? this.app.slot : 0;
      $('slots-title').textContent = mode === 'new' ? 'Nouvelle partie : choisis un emplacement' : mode === 'saveas' ? 'Sauvegarder sous…' : 'Charger une partie';
      $('slots-note').textContent = I.SaveManager.available() ? '' : 'Le stockage du navigateur est bloqué : impossible de sauvegarder (navigation privée ?).';
      $('slots-list').innerHTML = L.map(function (e) {
        const here = mode === 'saveas' && e.slot === cur;
        let info, btns = '';
        if (e.ok) {
          info = '<b>Emplacement ' + e.slot + '</b><span>' + (e.saga ? 'Histoire' : e.story ? 'Histoire (bêta)' : 'Bac à sable') + ' · jour ' + e.day + ' · ' + e.clock + '</span><small>' + (e.savedAt ? new Date(e.savedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + (e.usedBackup ? ' · copie de secours' : '') + '</small>';
          btns = mode === 'load' ? '<button class="btn small" data-act="play" data-slot="' + e.slot + '">Jouer</button><button class="btn small danger" data-act="del" data-slot="' + e.slot + '">Supprimer</button>'
            : '<button class="btn small" data-act="pick" data-slot="' + e.slot + '"' + (here ? ' disabled' : '') + '>' + (here ? 'Partie en cours' : 'Remplacer') + '</button>';
        } else if (e.empty) {
          info = '<b>Emplacement ' + e.slot + '</b><span class="dim">Vide</span>';
          btns = mode === 'load' ? '' : '<button class="btn small" data-act="pick" data-slot="' + e.slot + '">Choisir</button>';
        } else {
          info = '<b>Emplacement ' + e.slot + '</b><span class="err">Illisible : ' + (e.error || '') + '</span>';
          btns = '<button class="btn small danger" data-act="del" data-slot="' + e.slot + '">Supprimer</button>' + (mode !== 'load' ? '<button class="btn small" data-act="pick" data-slot="' + e.slot + '">Remplacer</button>' : '');
        }
        return '<div class="slot-card' + (e.ok ? '' : ' empty') + (here ? ' cur' : '') + '"><div class="slot-info">' + info + '</div><div class="slot-btns">' + btns + '</div></div>';
      }).join('');
    },

    slotAction: function (act, n) {
      const app = this.app, mode = this.slotsMode, info = I.SaveManager.peek(n);
      if (act === 'play') { app.continueGame(n); return; }
      if (act === 'del') {
        this.confirm('Supprimer l’emplacement ' + n + ' ?', 'Cette partie sera définitivement perdue.', function () { I.SaveManager.remove(n); if (app.slot === n) app.lastSave = null; Menu.renderSlots(); Menu.refreshTitle(); }, 'slots');
        return;
      }
      const go = function () {
        app.useSlot(n);
        if (mode === 'saveas') { app.saveNow('manual'); Menu.show(Menu.slotsFrom); Menu.refreshPauseNote(); } else Menu.show('mode');
      };
      if (info.ok || !info.empty) this.confirm('Remplacer l’emplacement ' + n + ' ?', mode === 'saveas' ? 'La partie qui s’y trouve sera écrasée par celle en cours.' : 'La partie qui s’y trouve sera écrasée par la nouvelle.', go, 'slots');
      else go();
    },

    openCook: function (station) { this.cookStation = station; this.show('cook'); },

    openForge: function (id) { this.forgeId = id; this.show('forge'); },

    openHouse: function (id) { this.houseId = id; this.show('house'); },

    openAstro: function () { this.show('astro'); },
    openShop: function (e) { I.ShopUI.who = e.who; I.ShopUI.title = e.title; I.ShopUI.say(e.text, e.voices); this.show('shop'); },
    openEnchant: function (mode) { this.enchantMode = mode; this.show('enchant'); },

    openContainer: function (id) { this.containerId = id; this.show('container'); },
    openBarn: function (id) { this.barnId = id; this.show('barn'); },
    openCalc: function () { this.show('calc'); },
    openHand: function () { this.show('hand'); },

    openCrafting: function (station) { this.app.refreshUnlocks(); this.craftStation = station; this.show('crafting'); },

    openCoop: function (mode, from) { this.coopFrom = from; this.coopMode = mode; this.show('coop'); },

    openOptions: function (from) { this.optionsFrom = from; this.show('options'); },

    confirm: function (title, text, yes, from) {
      this.confirmFrom = from || this.screen; this.confirmYes = yes;
      $('confirm-title').textContent = title; $('confirm-text').textContent = text;
      this.show('confirm');
    },

    syncOptions: function () {
      const s = this.app.settings;
      $('btn-erase').classList.toggle('hidden', this.optionsFrom !== 'pause'); $('btn-erase').textContent = 'Effacer l’emplacement ' + this.app.slot;
      $('opt-zoom').value = String(s.zoom); $('opt-autosave').checked = s.autosave; $('opt-help').checked = s.help; $('opt-shader').value = s.shader; $('opt-music').value = String(Math.round(s.music * 100)); $('opt-sfx').value = String(Math.round(s.sfx * 100)); $('opt-voice').value = String(Math.round(s.voice * 100)); $('opt-split').value = s.split;
      $('opt-haptic').checked = s.haptic; $('opt-assist').checked = s.assist; $('opt-joy').value = s.joy; $('opt-tsize').value = String(s.tsize); $('opt-lefty').checked = s.lefty;
      const g = this.app.game, locked = !!(g.state && g.local && I.story.on(g.state)); // histoire : le personnage est imposé
      $('btn-avatar').disabled = locked; $('btn-avatar').textContent = locked ? 'Imposé par l’histoire' : 'Créer mon avatar';
    },

    refreshTitle: function () {
      const slot = I.SaveManager.resume(this.app.settings.slot), info = slot ? I.SaveManager.peek(slot) : I.SaveManager.peek(1), btn = $('btn-continue'), note = $('title-note');
      $('btn-load').disabled = !I.SaveManager.list().some(function (e) { return !e.empty; });
      if (!I.SaveManager.available()) {
        btn.disabled = true; btn.textContent = 'Continuer';
        note.textContent = 'Le stockage du navigateur est bloqué : impossible de sauvegarder (navigation privée ?).';
        note.className = 'note err';
      } else if (info.ok) {
        btn.disabled = false;
        btn.innerHTML = 'Continuer<small>Emplacement ' + slot + ' · jour ' + info.day + ' · ' + info.clock + (info.savedAt ? ' · ' + new Date(info.savedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '</small>';
        note.textContent = info.usedBackup ? 'La sauvegarde principale était illisible : une copie de secours sera chargée.' : '';
        note.className = 'note' + (info.usedBackup ? ' warn' : '');
      } else {
        btn.disabled = true; btn.textContent = 'Continuer';
        note.textContent = info.empty ? '' : 'Erreur de lecture : ' + info.error;
        note.className = 'note' + (info.empty ? '' : ' err');
      }
    },

    /** Carnet de bord du menu pause : jour, lieu, joueurs, recettes, dimensions, histoire. */
    refreshPauseInfo: function () {
      const el = $('pause-info'), g = this.app.game, st = g && g.state, me = g && g.local;
      if (!st || !me) { el.innerHTML = ''; return; }
      const esc = function (t) { return String(t).replace(/[<>&]/g, ''); }, row = function (k, v) { return '<div class="pi-row"><span>' + k + '</span><b>' + v + '</b></div>'; };
      const w = st.world, place = w.cyber ? 'Cybercité (an 3000)' : w.collector ? 'Galerie du Collectionneur' : w.house ? 'Maison' : w.dungeon ? 'Donjon' : w.chunked ? w.D.name : w.lobby ? 'Lobby spatial' : 'L’île';
      const names = Object.keys(st.players).map(function (k) { return st.players[k]; }).filter(function (p) { return !p.away; }).map(function (p) { return esc(p.name || 'Joueur'); });
      const R = I.crafting.RECIPES, known = R.filter(function (r) { return I.crafting.isKnown(st, r); }).length;
      let h = '<div class="pi-cap">Carnet de bord</div>' + row('Jour', I.timeutil.day(st.time.minutes) + ' · ' + I.timeutil.clock(st.time.minutes)) + row('Lieu', esc(place)) + row('Joueurs', names.length + (names.length > 1 ? ' (' + names.join(', ') + ')' : '')) + row('Recettes connues', known + ' / ' + R.length) + row('Dimensions visitées', I.dungeon.destinations(st).length) + row('Succès', Object.keys((me.stats && me.stats.ach) || {}).length + ' / ' + I.codex.ACH.length) + ((me.stats && me.stats.title) ? row('Titre', esc(me.stats.title)) : '');
      const f = st.progress.flags.story;
      if (f && f.on && I.STORY) { const n = I.STORY.STEPS.length, k = Math.max(0, I.STORY.STEPS.findIndex(function (s) { return s.id === f.step; })); h += '<div class="pi-cap" style="margin-top:12px">Histoire</div><div class="pi-bar"><i style="width:' + Math.round(100 * (f.done ? n : k) / n) + '%"></i></div><div>' + (f.done ? 'Terminée' : 'Étape ' + (k + 1) + ' sur ' + n) + '</div>'; }
      el.innerHTML = h;
    },

    refreshPauseNote: function () {
      const n = $('pause-note'), r = this.app.lastSave, at = 'Emplacement ' + this.app.slot + ' · ';
      if (!r) { n.textContent = at.slice(0, -3); n.className = 'note'; return; }
      n.textContent = r.ok ? at + 'dernière sauvegarde : ' + new Date(r.at).toLocaleTimeString('fr-FR') : 'Sauvegarde impossible : ' + r.error;
      n.className = 'note' + (r.ok ? '' : ' err');
    },

    /** Touche Échap : remonte d'un cran dans les menus. */
    onEscape: function () {
      switch (this.screen) {
        case 'playing': if (I.HUD.dialogOpen) I.HUD.closeDialog(); else this.show('pause'); break;
        case 'pause': case 'inventory': case 'crafting': case 'container': case 'barn': case 'calc': case 'hand': case 'forge': case 'house': case 'enchant': case 'astro': case 'talents': case 'codex': case 'shop': case 'cook': case 'map': this.show('playing'); break;
        case 'coop': this.show(this.coopFrom); break;
        case 'options': this.show(this.optionsFrom); break;
        case 'avatar': if (I.AvatarUI.creating() || I.AvatarUI.dreaming) break; this.show(this.avatarFrom || 'options'); break; // création du héros (nouvelle histoire) : on ne s'échappe pas
        case 'mode': this.show('title'); break;
        case 'confirm': this.show(this.confirmFrom); break;
      }
    },
  };
  I.Menu = Menu;
})((window.Iles = window.Iles || {}));
