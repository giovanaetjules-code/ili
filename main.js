/* Point d'entrée : assemble les modules, traduit les entrées en intentions, lance la boucle. */
(function (I) {
  'use strict';
  const C = I.config;
  const canvas = document.getElementById('game');

  const game = new I.Game();
  const input = new I.Input(canvas);
  I.Touch.init(input); // commandes tactiles (seulement sur écran tactile)
  const cam = new I.Camera();
  const fx = new I.Effects(); I.fx = fx;
  let renderer = null, renderer2 = null;
  const cam2 = new I.Camera();
  const P2 = 'p2';
  const split = { on: false, mode: 'off', d1: null, d2: null }; // écran partagé : 'v' (côte à côte) | 'h' (l'un au-dessus de l'autre)
  let autoT = 0;
  let lastWorld = 0;

  const app = {
    settings: I.SaveManager.loadSettings(),
    lastSave: null,
    slot: 1, // emplacement de sauvegarde de la partie en cours (1 à 5)

    /** Change d'emplacement et le retient pour le bouton « Continuer ». */
    useSlot: function (n) { this.slot = n >= 1 && n <= I.SaveManager.SLOTS ? n | 0 : 1; this.settings.slot = this.slot; I.SaveManager.saveSettings(this.settings); },

    applySettings: function () {
      I.SaveManager.saveSettings(this.settings);
      I.Net.avatar = this.settings.avatar;
      I.HUD.setHelp(this.settings.help);
      if (renderer) renderer.setShader(split.on ? 'off' : effShader()); // en écran partagé : pas de shaders (un seul contexte WebGL)
      I.Music.setVolume(this.settings.music);
      I.Sfx.setVolume(this.settings.sfx);
      I.Voice.setVolume(this.settings.voice);
      I.Haptic.enabled = this.settings.haptic; I.Touch.apply(this.settings);
      layout();
    },

    game: game,
    hasPlayer: function () { return !!game.local; },

    onScreenChange: function (name) {
      input.capture = name === 'playing';
      if (name === 'title') { I.StoryUI.reset(); I.RealTalk.reset(); game.demo(); cam.snapTo(600, 520, game.state.world.W * C.TILE, game.state.world.H * C.TILE); }
    },

    startPlaying: function () {
      const p = game.local, w = game.state.world;
      if (!I.Net.isGuest() && !I.story.on(game.state)) p.av = I.avatar.sanitize(this.settings.avatar); // chacun garde son propre avatar (en histoire : celui du personnage)
      cam.snapTo(p.x, p.y - 8, w.W * C.TILE, w.H * C.TILE);
      autoT = 0;
      I.Menu.show('playing');
      I.HUD.setHelp(this.settings.help);
      I.HUD.renderHotbar(p);
      if (I.StoryUI.needsChar()) I.Menu.show('char'); // histoire : on choisit son personnage
      else if (I.AvatarUI.creating()) { I.Menu.avatarFrom = 'playing'; I.Menu.show('avatar'); } // nouvelle histoire : nom et avatar
    },

    /** slot : l'emplacement à charger ; sans argument, le dernier utilisé (sinon le plus récent). */
    continueGame: function (slot) {
      const n = slot || I.SaveManager.resume(this.settings.slot);
      if (!n) { I.Menu.refreshTitle(); return; }
      this.useSlot(n);
      const r = I.SaveManager.load(n);
      if (!r.ok) { I.Menu.refreshTitle(); return; }
      try { game.loadSnapshot(r.data); } catch (e) {
        document.getElementById('title-note').textContent = 'Chargement impossible : ' + e.message;
        document.getElementById('title-note').className = 'note err';
        return;
      }
      this.startPlaying();
      if (r.usedBackup) I.HUD.message('Copie de secours chargée (la sauvegarde principale était illisible).', 'warn');
    },

    /** Nouvelle partie : on choisit d'abord l'emplacement (vide, ou à remplacer après confirmation), puis le mode. */
    requestNewGame: function () {
      if (I.SaveManager.list().every(function (e) { return e.empty; })) { this.useSlot(1); I.Menu.show('mode'); } // rien de sauvegardé : pas la peine de choisir
      else I.Menu.openSlots('new');
    },

    newGame: function (mode) {
      game.newGame(undefined, mode);
      this.startPlaying();
      this.saveNow('new');
    },

    saveNow: function (reason) {
      if (!game.state || !game.local || I.Net.isGuest()) return; // l'invité ne sauvegarde pas : la partie est celle de l'hôte
      const r = I.SaveManager.save(game.snapshot(), this.slot);
      this.lastSave = { ok: r.ok, error: r.error, at: Date.now() };
      if (r.ok) I.HUD.saving('ok', reason === 'auto' ? 'Sauvegarde auto…' : 'Partie sauvegardée');
      else {
        I.HUD.saving('err', 'Sauvegarde impossible : ' + r.error);
        I.HUD.message('Sauvegarde impossible : ' + r.error, 'warn');
      }
      return r;
    },

    /** Vérifie les déblocages de recettes (utile à l'ouverture de l'écran, la simulation étant alors en pause). */
    refreshUnlocks: function () { I.Net.command({ t: 'unlock' }); },

    /** Demande de fabrication (la logique vit dans systems/crafting.js, exécutée par l'hôte en coop). */
    craft: function (id, c, n) {
      let made = 0, left = Math.max(1, Math.min(99, n | 0 || 1));
      const step = function () {
        I.Net.command({ t: 'craft', id: id, station: I.CraftingUI.station, c: c | 0 }, function (r) {
          if (r.ok) made++;
          if (r.ok && --left > 0) { step(); return; } // quantité demandée : une fabrication après l'autre (chacune est validée par l'hôte)
          I.CraftingUI.feedback(r, id, made);
          I.CraftingUI.render(true);
          if (made) app.saveNow('auto');
        });
      };
      step();
    },

    /** Fabrication à la Table du Forgeron (validée par l'hôte en coop : il vérifie la distance, les matériaux et la place dans le sac). */
    forge: function (id, model, slots, done) {
      I.Net.command({ t: 'forge', id: id, model: model, slots: slots }, function (r) {
        done(r);
        if (r.ok) app.saveNow('auto');
      });
    },

    /** Plan de maison à la Table de maison (validé par l'hôte : distance, échantillons de matériaux, place dans le sac). */
    house: function (id, model, mats, cells, done) {
      I.Net.command({ t: 'house', id: id, model: model, mats: mats, cells: cells }, function (r) {
        done(r);
        if (r.ok) app.saveNow('auto');
      });
    },

    /** Dépôt / retrait dans le coffre ou le four ouvert. */
    containerAction: function (kind, arg) {
      const o = I.ContainerUI.obj();
      if (!o) return;
      I.Net.command(kind === 'put' ? { t: 'put', id: o.id, i: arg } : { t: 'take', id: o.id, where: arg }, function (r) {
        I.ContainerUI.feedback(r);
        I.ContainerUI.render(true);
      });
    },

    quitToTitle: function () {
      this.saveNow('quit');
      I.Net.close();
      I.Menu.show('title');
    },

    eraseSave: function () {
      I.SaveManager.remove(this.slot);
      this.lastSave = null;
      I.Menu.show(I.Menu.optionsFrom === 'pause' ? 'title' : I.Menu.optionsFrom);
      if (I.Menu.screen === 'title') I.Menu.refreshTitle();
    },
  };

  // ---------- affichage ----------
  function $id(id) { return document.getElementById(id); }
  function layout() {
    const dpr = window.devicePixelRatio || 1, W = window.innerWidth, H = window.innerHeight, v2 = $id('view2'), hud = $id('hud'), line = $id('split-line');
    let w1 = W, h1 = H;
    if (split.on) { if (split.mode === 'v') w1 = Math.floor(W / 2); else h1 = Math.floor(H / 2); }
    renderer.layout(w1, h1, app.settings.zoom, dpr);
    cam.resize(renderer.w, renderer.h);
    if (split.on && renderer2) {
      renderer2.layout(split.mode === 'v' ? W - w1 : W, split.mode === 'v' ? H : H - h1, app.settings.zoom, dpr);
      cam2.resize(renderer2.w, renderer2.h);
      v2.style.left = (split.mode === 'v' ? w1 : 0) + 'px'; v2.style.top = (split.mode === 'v' ? 0 : h1) + 'px'; v2.style.right = '0'; v2.style.bottom = '0';
      hud.style.right = (W - w1) + 'px'; hud.style.bottom = (H - h1) + 'px';
      line.style.cssText = split.mode === 'v' ? 'left:' + (w1 - 2) + 'px;top:0;bottom:0;width:4px' : 'top:' + (h1 - 2) + 'px;left:0;right:0;height:4px';
    } else { hud.style.right = hud.style.bottom = ''; }
    // --u (taille de l'interface) : celle d'un écran entier partout (cinématiques, dialogues, menus : comme en solo) ; seuls les HUD des deux moitiés sont à la taille de leur moitié
    const uOf = function (h) { return Math.max(1.5, Math.min(4, Math.round(h / 360 * 2) / 2)) + 'px'; };
    document.documentElement.style.setProperty('--u', uOf(H));
    if (split.on) { hud.style.setProperty('--u', uOf(h1)); v2.style.setProperty('--u', uOf(H - (split.mode === 'v' ? 0 : h1))); } else { hud.style.removeProperty('--u'); v2.style.removeProperty('--u'); }
  }


  // ---------- écran partagé ----------
  /** Qui « possède » les menus ouverts (inventaire, établi…) : p1, ou p2 quand c'est lui qui les a ouverts. Les écrans lisent game.local. */
  function setOwner(id) {
    if (!split.on || game.localId === id) return; // (hors écran partagé, le joueur local est fixe : p1, ou p2 pour un invité de la coop)
    const s = game.state, p = s && s.players[id]; if (!p) return;
    game.localId = id; renderer.localId = id;
    if (p.dim && p.dim !== s.dim) { s.dim = p.dim; s.world = game._worldOf(s, p.dim); }
    I.HUD.lastRev = -1; I.HUD.lastSel = -1;
  }
  function wantSplit() {
    const m = app.settings.split, scr = I.Menu.screen;
    if ((m !== 'v' && m !== 'h') || !game.local || scr === 'title' || scr === 'mode' || scr === 'char' || I.Net.isGuest() || I.Net.hosting()) return 'off';
    return m;
  }
  /** Passe en / sort de l'écran partagé (ou change d'orientation) quand l'option ou la situation change. */
  function syncSplit() {
    const m = wantSplit();
    if (m === split.mode) return;
    if (m === 'off') stopSplit();
    else if (split.on) { split.mode = m; document.body.classList.toggle('split-v', m === 'v'); document.body.classList.toggle('split-h', m === 'h'); layout(); cam2Snap(); cam1Snap(); }
    else startSplit(m);
  }
  function startSplit(m) {
    const s = game.state, p1 = s.players.p1; if (!p1) return;
    if (!renderer2) { renderer2 = new I.Renderer($id('game2'), renderer.S); renderer2.rid = 'real2'; renderer2.setShader('off'); I.HUD2.init(game, renderer.S); }
    let p2 = s.players[P2];
    if (!p2) {
      p2 = I.Player.create(P2, p1.x, p1.y); I.Player.giveStarterKit(p2);
      const a = Object.assign({}, I.avatar.def(), p1.av), M = I.avatar.MAXN; a.tn = (a.tn + 4) % M.tn; a.hc = (a.hc + 3) % M.hc; p2.av = I.avatar.sanitize(a); // un autre look que le joueur 1
      s.players[P2] = p2;
    } else { p2.x = p1.x; p2.y = p1.y; }
    p2.dim = p1.dim || 'home'; p2.away = false; p2.travelTo = null; p2.swing = null;
    split.on = true; split.mode = m;
    document.body.classList.add('split'); document.body.classList.toggle('split-v', m === 'v'); document.body.classList.toggle('split-h', m === 'h');
    $id('view2').classList.remove('hidden'); $id('split-line').classList.remove('hidden');
    renderer.setShader('off');
    layout(); cam1Snap(); cam2Snap(); I.HUD2.lastRev = -1; I.HUD2.lastSel = -1;
    I.HUD.message('Écran partagé : joueur 2 = flèches, Entrée, Maj droite, / (voir Options)', 'info');
  }
  function stopSplit() {
    const s = game.state, p2 = s && s.players[P2];
    if (p2) { p2.away = true; p2.swing = null; } // le joueur 2 reste dans la sauvegarde (son sac aussi) mais ne joue plus
    if (game.localId !== 'p1' && s && s.players.p1) setOwner('p1');
    split.on = false; split.mode = 'off'; split.d1 = split.d2 = null;
    document.body.classList.remove('split', 'split-v', 'split-h');
    $id('view2').classList.add('hidden'); $id('split-line').classList.add('hidden');
    if (renderer2) renderer2.realHide();
    renderer.setShader(effShader());
    layout(); if (game.local) cam1Snap();
  }
  function camSnap(cm, p) { const w = game._worldOf(game.state, p.dim || 'home'); cm.snapTo(p.x, p.y - 8, w.W * C.TILE, w.H * C.TILE); }
  function cam1Snap() { const p = game.state && game.state.players.p1; if (p) camSnap(cam, p); }
  function cam2Snap() { const p = game.state && game.state.players[P2]; if (p) camSnap(cam2, p); }

  /** Dessine la vue d'un joueur : on montre momentanément SON lieu (monde + dimension) au moteur de rendu. */
  function drawView(rd, cm, p, dt, follow) {
    const s = game.state, kw = s.world, kd = s.dim, d = p.dim || 'home';
    if (d !== kd) { s.world = game._worldOf(s, d); s.dim = d; }
    const w = s.world, key = rd === renderer ? 'd1' : 'd2';
    if (split[key] !== d) { split[key] = d; cm.snapTo(p.x, p.y - 8, w.W * C.TILE, w.H * C.TILE); } // changement de lieu : la caméra saute
    else if (follow) cm.follow(p.x, p.y - 8 - I.collector.look(w, p), dt, w.W * C.TILE, w.H * C.TILE);
    rd.localId = p.id;
    try { rd.draw(s, cm, fx, dt); } finally { s.world = kw; s.dim = kd; }
  }

  // ---------- intentions ----------
  // Joueur 1 : ZQSD / WASD (+ flèches hors écran partagé), souris, J, Espace, E, C, 1-8, R F V.   Joueur 2 (écran partagé) : flèches, Entrée, Maj droite, /, ., 9 0, U I O.   Manettes : voir engine/gamepad.js
  const MOVE = {
    left: ['KeyA', 'KeyQ', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'KeyZ', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  };
  const MOVE1S = { left: ['KeyA', 'KeyQ'], right: ['KeyD'], up: ['KeyW', 'KeyZ'], down: ['KeyS'] }; // joueur 1 en écran partagé : les flèches sont au joueur 2
  const MOVE2 = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'] };
  function anyDown(codes) { for (const c of codes) if (input.isDown(c)) return true; return false; }

  function hotbarKey() {
    for (let i = 0; i < C.HOTBAR_SIZE; i++) if (input.pressed('Digit' + (i + 1)) || (!split.on && input.pressed('Numpad' + (i + 1)))) return i;
    return null;
  }
  function hotbarKey2() {
    for (let i = 0; i < C.HOTBAR_SIZE; i++) if (input.pressed('Numpad' + (i + 1))) return i;
    return null;
  }

  /** Aide à la visée (manette, tactile) : le monstre hostile le plus proche (≤ 52 px, devant de préférence) ; null s'il n'y en a pas. */
  function assistAim(p) {
    const w = game.state.world, L = w && w.mobs; if (!L || !L.length) return null;
    const f = I.harvest.DIRVEC[p.dir] || [0, 1], fx = f[0], fy = f[1];
    let best = null, bs = 1e9;
    for (const m of L) {
      if (m.hp <= 0 || m.boss && m.intro > 0) continue;
      const dx = m.x - p.x, dy = m.y - 6 - p.y, d = Math.hypot(dx, dy); if (d > 52 || d < 1) continue;
      const sc = d - (fx * dx + fy * dy) / d * 8; // devant : un peu favorisé
      if (sc < bs) { bs = sc; best = m; }
    }
    return best ? { x: best.x, y: best.y - 6 } : null;
  }
  I.assistAim = assistAim;

  /** Intention du joueur « pid » (p1 ou, en écran partagé, p2) : clavier + souris + sa manette. */
  function readIntent(pid) {
    pid = pid || game.localId; // (un invité de la coop s'appelle aussi p2 : sa manette / son clavier restent ceux d'un joueur seul)
    const p = game.state.players[pid], two = split.on, isP2 = two && pid === P2, P = I.Pad;
    const pad = P.intent(P.of(isP2 ? 1 : 0, two));
    const mv = isP2 ? MOVE2 : two ? MOVE1S : MOVE;
    let mx = (anyDown(mv.right) ? 1 : 0) - (anyDown(mv.left) ? 1 : 0), my = (anyDown(mv.down) ? 1 : 0) - (anyDown(mv.up) ? 1 : 0);
    let hot, interact, dash, use, remove, ab, aim = null;
    if (isP2) {
      hot = hotbarKey2();
      if (hot === null && input.pressed('Digit9')) hot = (p.sel - 1 + C.HOTBAR_SIZE) % C.HOTBAR_SIZE;
      if (hot === null && input.pressed('Digit0')) hot = (p.sel + 1) % C.HOTBAR_SIZE;
      interact = input.pressed('Slash') && !!p.target;
      dash = input.pressed('ShiftRight');
      use = input.isDown('Enter') || input.isDown('NumpadEnter'); remove = input.isDown('Backspace');
      ab = input.pressed('KeyU') ? 1 : input.pressed('KeyI') ? 2 : input.pressed('KeyO') ? 3 : 0;
    } else {
      hot = hotbarKey();
      if (hot === null && input.wheel !== 0) hot = (p.sel + (input.wheel > 0 ? 1 : -1) + C.HOTBAR_SIZE) % C.HOTBAR_SIZE;
      interact = input.pressed('KeyF') && !!(p.target || I.HUD.dialogOpen); // F : cueillir, ouvrir, parler… (E = inventaire, voir update)
      if (interact && I.HUD.dialogOpen) { I.HUD.closeDialog(); interact = false; }
      dash = input.pressed('Space');
      const mouse = input.mouse;
      // visée : souris si elle a bougé récemment ou si un bouton est enfoncé ; J seul vise devant soi
      const mouseAim = mouse.left || mouse.right || mouse.leftEdge || mouse.rightEdge || (performance.now() - mouse.t < 2500);
      const keyAim = input.isDown('KeyJ') && !mouse.left && !mouse.right;
      if (mouseAim && !keyAim && !(pad && P.lastUse > mouse.t && !mouse.left && !mouse.right)) aim = { x: cam.rx + mouse.x / renderer.scale, y: cam.ry + mouse.y / renderer.scale };
      use = mouse.left || mouse.leftEdge || input.isDown('KeyJ'); // Edge : un clic très bref n'est pas perdu
      remove = mouse.right || mouse.rightEdge;
      ab = input.pressed('KeyR') ? 1 : input.pressed('KeyG') ? 2 : input.pressed('KeyV') ? 3 : 0; // capacités de l'arme (R, G, V)
    }
    if (pad) { // la manette s'ajoute au clavier
      if (Math.hypot(pad.mx, pad.my) > Math.hypot(mx, my)) { mx = pad.mx; my = pad.my; }
      use = use || pad.use; remove = remove || pad.remove; dash = dash || pad.dash;
      if (!ab) ab = pad.ab;
      if (hot === null && pad.hot) hot = (p.sel + pad.hot + C.HOTBAR_SIZE) % C.HOTBAR_SIZE;
      if (pad.aim) aim = { x: p.x + pad.aim.dx * 90, y: p.y - 8 + pad.aim.dy * 90 }; // stick droit : on vise dans cette direction
      else if (use && app.settings.assist) aim = assistAim(p) || aim; // sans stick droit : l'arme se tourne vers le monstre proche
    }
    return { mx: mx, my: my, dash: dash, use: use, remove: remove, aim: aim, interact: interact, hotbar: hot, ab: ab };
  }

  /** Touches « virtuelles » produites par les manettes (A = E, Y = C, Retour = M, Start = Échap) : le reste du jeu ne voit que des touches. */
  function padKeys(blocked) {
    const P = I.Pad, B = P.BTN, n = split.on ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const st = P.of(k, split.on); if (!st) continue;
      if (st.e[B.A]) input.edge.add(k === 0 ? 'KeyF' : 'Slash');
      if (!blocked && k === 0 && st.e[B.R3]) input.edge.add('KeyE'); // clic du stick droit = sac (inventaire)
      if (!blocked && k === 0 && st.e[B.L3]) input.edge.add('KeyT'); // clic du stick gauche = talents
      if (!blocked && st.e[B.Y]) input.edge.add(k === 0 ? 'KeyC' : 'Period');
      if (!blocked && k === 0 && st.e[B.BACK]) input.edge.add('KeyM');
      if (st.e[B.START] || (blocked && st.e[B.B])) input.edge.add('Escape');
    }
  }

  /** Fondu blanc plein écran (voyage, éveil du portail) : opacité cible et durée en ms. */
  /** Bord de l'écran qui rougit un instant quand le joueur local est touché. */
  function hurtFlash() {
    const el = document.getElementById('fx-hurt');
    if (!el) return;
    el.style.transition = 'none'; el.style.opacity = '0.9';
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.style.transition = 'opacity 450ms ease-out'; el.style.opacity = '0'; }); });
  }
  /** Voile noir du sommeil : tombe doucement, se lève doucement ; sécurité : jamais plus de 20 min (le rêve peut durer). */
  let veilTimer = 0;
  function veil(op, ms) {
    const el = document.getElementById('sleep-veil'); if (!el) return;
    el.style.transition = 'opacity ' + ms + 'ms ease-in-out'; el.style.opacity = String(op);
    clearTimeout(veilTimer); if (op) veilTimer = setTimeout(function () { el.style.transition = 'opacity 1500ms ease-in-out'; el.style.opacity = '0'; }, 20 * 60 * 1000);
  }
  function flash(op, ms) {
    const el = document.getElementById('fx-flash');
    if (!el) return;
    el.style.transition = 'opacity ' + ms + 'ms ease-in-out'; el.style.opacity = String(op);
  }

  /** Mort face à l'Homme : rideau noir, puis la phrase, puis on se réveille sur l'île principale. */
  function rbDream() {
    const el = document.getElementById('rb-dream'); if (!el) return;
    el.firstChild.textContent = I.REAL.BOSS.DREAM; el.classList.remove('txt'); el.classList.add('on');
    setTimeout(function () { el.classList.add('txt'); }, 1500);
    setTimeout(function () { el.classList.remove('txt'); }, 6200);
    setTimeout(function () { el.classList.remove('on'); }, 7000);
  }

  /** En plein combat ? (touché / frappé il y a peu, monstre qui poursuit ou attaque à proximité, combat contre l'Homme). K, T et C ne s'ouvrent pas alors. */
  function fighting() {
    const lp = game.local, w = game.state && game.state.world; if (!lp || !w) return false;
    if (performance.now() < I.Music.combatUntil) return true;
    if (w.real && w.rb && /^(p1|p2|p3)$/.test(w.rb.st)) return true;
    const L = w.mobs || []; for (let i = 0; i < L.length; i++) { const m = L[i]; if (m.hp > 0 && m.st !== 'idle' && Math.abs(m.x - lp.x) < 230 && Math.abs(m.y - lp.y) < 230) return true; }
    return false;
  }
  let noFightT = 0;
  function noFight() { const now = performance.now(); if (now - noFightT > 1500) { noFightT = now; I.HUD.onEvent({ type: 'msg', pid: game.localId, text: 'Pas en plein combat !' }, now); } }

  function handleEvents(events) {
    const now = performance.now();
    for (const e of events) {
      if (split.on && (e.type === 'scene' || e.type === 'choice') && e.who && e.who.indexOf('p1') < 0 && e.who.indexOf(P2) >= 0) setOwner(P2); // scène ou choix pour le joueur 2 seul : elle s'affiche en grand à son nom
      if (split.on && e.pid === P2) { // le joueur 2 ouvre un établi, un coffre, une conversation… : le menu s'ouvre à son nom
        if (/^(open[A-Z]|shop$|shopDone$|saveRequest$|realTalk$)/.test(e.type)) setOwner(P2);
        else { I.HUD2.onEvent(e); if (e.type === 'travel') cam2Snap(); }
      }
      if (e.type === 'actors') { I.actorView = { list: e.list, t: performance.now() }; continue; } // mise en scène de l'histoire (Gabin, l'Ombre)
      if (e.dim && game.state && e.dim !== game.state.dim) continue; // ce qui se passe dans un autre lieu (coop) ne se voit ni ne s'entend ici
      fx.onEvent(e);
      I.Sfx.onEvent(e);
      I.HUD.onEvent(e, now);
      I.FishUI.onEvent(e);
      I.BoatUI.onEvent(e, game.localId, split.on);
      I.StoryUI.onEvent(e);
      I.RealTalk.onEvent(e);
      if (e.type === 'saveRequest' && e.pid === game.localId) app.saveNow('house');
      if (e.type === 'openCraft' && e.pid === game.localId) I.Menu.openCrafting(e.station);
      if (e.type === 'openContainer' && e.pid === game.localId) I.Menu.openContainer(e.id);
      if (e.type === 'openBarn' && e.pid === game.localId) I.Menu.openBarn(e.id);
      if (e.type === 'openCalc' && e.pid === game.localId) I.Menu.openCalc();
      if (e.type === 'openHand' && e.pid === game.localId) I.Menu.openHand();
      if (e.type === 'meteor' && e.pid === game.localId) I.cosmicFx.impact(e.x, e.y);
      if (e.type === 'openForge' && e.pid === game.localId) I.Menu.openForge(e.id);
      if (e.type === 'openHouse' && e.pid === game.localId) I.Menu.openHouse(e.id);
      if (e.type === 'openEnchant' && e.pid === game.localId) I.Menu.openEnchant(e.mode);
      if (e.type === 'openAstro' && e.pid === game.localId) I.Menu.openAstro();
      if (e.type === 'shop' && e.pid === game.localId) I.Menu.openShop(e);
      if (e.type === 'shopDone' && e.pid === game.localId) I.ShopUI.said(e);
      if (e.type === 'dgLock') I.HUD.message(e.mv && e.boss ? 'Ton reflet se dresse devant toi !' : e.pz ? 'La salle se verrouille : résous l’énigme !' : e.boss ? 'Le gardien du donjon se dresse devant toi !' : e.vault ? 'Les gardiens du caveau s’éveillent !' : 'Les portes se verrouillent !', 'warn');
      if (e.type === 'dgClear') I.HUD.message(e.mv && e.boss ? 'Le miroir vole en éclats. Tu es toujours toi. Les coffres s’ouvrent.' : e.pz ? 'Énigme résolue : les portes s’ouvrent.' : e.boss ? 'Le gardien est vaincu ! Les coffres s’ouvrent.' : e.vault ? 'Le caveau est à toi : les coffres s’ouvrent.' : 'Salle vaincue : les portes s’ouvrent.', 'info');
      if (e.type === 'dgClear' && e.art) I.HUD.message('Un artefact tombe : ' + I.ITEMS[e.art].name + ' !', 'info');
      if (e.type === 'bossPhase') I.HUD.message(e.phase === 3 ? 'Le gardien entre en fureur !' : 'Le gardien s’énerve !', 'warn');
      if (e.type === 'dgChest' && e.pid === game.localId) I.HUD.message('Le coffre s’ouvre.', 'info');
      if (e.type === 'enchant') {
        (I.tableGlow = I.tableGlow || {})[e.oid] = { cols: (e.els.length ? e.els : []).map(function (k) { return I.ENCH.ELEM[k].rgb; }).concat(e.els.length ? [] : [[183, 156, 255]]), t0: performance.now() / 1000, dur: 20 };
        if (e.pid === game.localId) I.HUD.message(e.dis ? 'Enchantement défait : ' + e.name : 'Arme enchantée : ' + e.name, 'info');
      }
      if (e.type === 'openCook' && e.pid === game.localId) I.Menu.openCook(e.station);
      if (e.type === 'rbVanish' && e.pid === game.localId) setTimeout(function () { flash(1, 800); }, 2300); // le piège se referme : tout blanchit juste avant le voyage
      if (e.type === 'rbBoom') { flash(1, 120); setTimeout(function () { flash(0, 1600); }, 260); } // explosion finale du boss : éclair blanc qui retombe
      if (e.type === 'rbDream' && e.pid === game.localId) rbDream();
      if (e.type === 'travelStart' && e.pid === game.localId) { flash(1, 650); I.Music.combatUntil = 0; }
      if (e.type === 'travel' && e.pid === game.localId) {
        if (I.RealArt) { I.RealArt.fx.bw = 0; I.RealArt.fx.bwT = 0; I.RealArt.fx.van = -1; } // les effets du piège ne suivent pas d'un lieu à l'autre
        const p = game.local, w = game.state.world; if (p) cam.snapTo(p.x, p.y - 8, w.W * C.TILE, w.H * C.TILE); flash(0, 1100);
        if (e.name) I.HUD.message(e.name, 'info');
      }
      if ((e.type === 'cHit' || e.type === 'cDie') && e.pid === game.localId) I.Music.combat();
      if (e.pid === game.localId || e.type === 'bossSlam' || e.type === 'bossPhase') { // retour haptique (manette / téléphone)
        const H = I.Haptic;
        if (e.type === 'hurt') H.play('hurt'); else if (e.type === 'cDie') H.play('kill'); else if (e.type === 'cHit') H.play('hit');
        else if (e.type === 'lvl') H.play('lvl'); else if (e.type === 'dash' && now - (H.dashAt || 0) > 350) { H.dashAt = now; H.play('dash'); }
        else if (e.type === 'bossSlam' || e.type === 'bossPhase') H.play('boss');
      }
      if (e.type === 'hurt' && e.pid === game.localId) { I.Music.combat(); hurtFlash(); }
      if (e.type === 'faint' && e.pid === game.localId) { flash(1, 100); setTimeout(function () { flash(0, 1200); }, 250); }
      if (e.type === 'flash' && (!e.who || e.who.indexOf(game.localId) >= 0)) flash(1, 700);
      if (e.type === 'dimStart' && e.pid === game.localId) I.HUD.message('Le portail ultime s’éveille…', 'info');
      if (e.type === 'dimReady' && (!e.who || e.who.indexOf(game.localId) >= 0)) flash(1, 100); // l'écran reste blanc jusqu'à l'arrivée (voir « travel »)
      if (e.type === 'sleepStart' && e.pid === game.localId) veil(1, 1000);
      if (e.type === 'sleepEnd' && e.pid === game.localId) veil(0, 1500);
      if (e.type === 'sleep' && e.pid === game.localId) I.HUD.message('Tu as bien dormi : un nouveau jour commence, et un peu de vie est revenue.', 'info');
    }
  }

  // ---------- boucle ----------
  function update(dt) {
    const menu = I.Menu;
    // touches de menu (valables partout)
    const SU = I.StoryUI, RT = I.RealTalk, net = I.Net, blocked = SU.blocking() || RT.blocking();
    I.Pad.poll(); syncSplit();
    if (split.on && menu.screen === 'playing' && !blocked && game.localId !== 'p1') setOwner('p1'); // le menu du joueur 2 est fermé : la vue revient au joueur 1
    const padMenu = I.Pad.menu(dt, menu.screen !== 'playing' || !!SU.choice, input); // manette dans les menus : curseur, A = clic, B = retour
    if (!padMenu) padKeys(blocked);
    SU.update(dt); RT.update(dt);
    if (blocked) { if (RT.blocking()) RT.handleInput(input); else SU.handleInput(input); } // scène de dialogue ou choix : E / Espace / clic = suite, Échap = passer
    else if (input.pressed('Escape')) menu.onEscape();
    else if (input.pressed('KeyE') || (split.on && input.pressed('Slash'))) {
      const who = split.on && !input.pressed('KeyE') ? P2 : 'p1';
      if (menu.screen === 'playing') {
        setOwner(who);
        const lp = game.local, busy = lp && (who === 'p1' ? I.HUD.dialogOpen : lp.target); // E : toujours le sac (joueur 1) ; Slash (joueur 2) : interagit s'il y a une cible
        if (!busy) menu.show('inventory'); else setOwner('p1');
      } else if (menu.screen === 'inventory') menu.show('playing');
    } else if (input.pressed('KeyC') || (split.on && input.pressed('Period'))) {
      if (menu.screen === 'playing') { if (fighting()) noFight(); else { setOwner(split.on && !input.pressed('KeyC') ? P2 : 'p1'); menu.openCrafting('hand'); } } else if (menu.screen === 'crafting') menu.show('playing');
    } else if (menu.screen === 'inventory') {
      const h = hotbarKey(); if (h !== null) I.InventoryUI.equip(h);
    }
    if (!blocked && input.pressed('KeyL')) { if (menu.screen === 'playing') { I.CodexUI.tab = 'qst'; menu.show('codex'); } else if (menu.screen === 'codex') menu.show('playing'); }
    if (!blocked && input.pressed('KeyT')) { if (menu.screen === 'playing') { if (fighting()) noFight(); else menu.show('talents'); } else if (menu.screen === 'talents') menu.show('playing'); }
    if (!blocked && input.pressed('KeyK')) { if (menu.screen === 'playing') { if (fighting()) noFight(); else menu.show('codex'); } else if (menu.screen === 'codex') menu.show('playing'); }
    if (!blocked && input.pressed('KeyM')) { if (menu.screen === 'playing') menu.show('map'); else if (menu.screen === 'map') menu.show('playing'); }
    if (menu.screen === 'map') I.BigMap.update(dt, input);
    if (!blocked && input.pressed('KeyH') && menu.screen === 'playing') { app.settings.help = I.HUD.toggleHelp(); I.SaveManager.saveSettings(app.settings); }

    const playing = menu.isPlaying(), hold = blocked && !net.isGuest() && !net.hosting(); // seul : le jeu attend la fin de la scène
    if (net.isGuest()) {
      if (game.local) { net.guestTick(dt, playing && !blocked ? readIntent() : I.Game.NEUTRAL); fx.update(dt, game.state, cam); }
    } else if ((playing && !hold) || net.hosting()) { // l'hôte ne met jamais la partie en pause : les invités continuent de jouer
      const mine = playing && !blocked ? readIntent('p1') : I.Game.NEUTRAL;
      const intents = net.takeIntents(); intents.p1 = mine;
      if (split.on) intents[P2] = playing && !blocked ? readIntent(P2) : I.Game.NEUTRAL;
      game.step(intents, dt);
      const ev = game.takeEvents();
      handleEvents(ev); net.pushEvents(ev); net.hostTick(dt);
      fx.update(dt, game.state, cam);
      autoT += dt;
      if (autoT >= C.AUTOSAVE_SECONDS) { autoT = 0; if (app.settings.autosave) app.saveNow('auto'); }
    } else if (menu.screen === 'title') {
      fx.update(dt, game.state, cam);
    } else if (menu.screen === 'container') {
      game.tickMachines(dt); // le four continue de chauffer pendant qu'on le regarde
    }
    input.endFrame();
  }

  // qualité automatique : si l'appareil rame (images lentes en continu), on baisse les shaders d'un cran — sans toucher au réglage du joueur
  let shaderCap = 2, slowT = 0, slowN = 0;
  function effShader() { const m = app.settings.shader; return m === 'off' ? 'off' : (shaderCap <= 0 ? 'off' : (shaderCap === 1 && m === 'high' ? 'low' : m)); }
  function autoQuality(dt) {
    if (!renderer || split.on || I.Menu.screen === 'title' || shaderCap <= 0 || app.settings.shader === 'off' || !renderer.useGLNow) return;
    if (dt > 0.034) slowN++; else slowN = Math.max(0, slowN - 1);
    slowT += dt;
    if (slowN > 90) { slowN = 0; slowT = 0; shaderCap--; renderer.setShader(effShader()); I.HUD.message('Appareil lent : effets de lumière réduits', 'info'); }
  }
  function render(dt) {
    const s = game.state;
    if (!s) return;
    autoQuality(dt);
    const w = s.world;
    if (I.Menu.screen === 'title') {
      s.time.minutes += C.MINUTES_PER_SECOND * dt * 0.25;
      const t = performance.now() / 1000;
      cam.x = 600 + Math.cos(t * 0.045) * 300 - cam.w / 2;
      cam.y = 520 + Math.sin(t * 0.06) * 170 - cam.h / 2;
      cam.clamp(w.W * C.TILE, w.H * C.TILE);
    } else if (split.on && s.players.p1 && s.players[P2]) {
      const fo = I.Menu.isPlaying();
      drawView(renderer, cam, s.players.p1, dt, fo);
      drawView(renderer2, cam2, s.players[P2], dt, fo);
    } else if (game.local) {
      const p = game.local;
      if (I.Menu.isPlaying()) { cam.follow(p.x, p.y - 8 - I.collector.look(w, p), dt, w.W * C.TILE, w.H * C.TILE); I.Cine.update(dt, game, cam, fx); }
    }
    if (!(split.on && I.Menu.screen !== 'title')) renderer.draw(s, cam, fx, dt);
    I.StoryUI.frame(dt); if (game.state) I.hand.sync(game.state);
    I.Music.update(dt);
    I.Sfx.update(dt);
    announceWeather(s);
    I.FishUI.update(s, game.localId, split.on && !!s.players[P2]);
    I.BoatUI.update(s, game.localId, split.on && !!s.players[P2] ? P2 : null);
    I.QuestUI.update(dt, s, s.players[split.on ? 'p1' : game.localId], split.on ? s.players[P2] : null);
    if (split.on && s.players[P2]) I.HUD2.update(dt, s.players[P2]);
    if (game.local && (!split.on || game.localId === 'p1')) { I.HUD.update(dt); I.Minimap.update(dt); if (I.Menu.screen === 'inventory') I.InventoryUI.render(false); if (I.Menu.screen === 'crafting') I.CraftingUI.render(false); if (I.Menu.screen === 'container') I.ContainerUI.render(false); if (I.Menu.screen === 'forge') I.ForgeUI.render(false); if (I.Menu.screen === 'house') I.HouseUI.render(false); if (I.Menu.screen === 'enchant') I.EnchantUI.render(false); if (I.Menu.screen === 'cook') I.CookUI.render(false); if (I.Menu.screen === 'shop') I.ShopUI.render(false); I.HUD.townUpdate(dt, cam, renderer); }
  }

  // annonce des changements de météo (avec hystérésis pour ne pas clignoter)
  let wxState = null;
  function announceWeather(s) {
    if (s.world.lobby || s.world.chunked || s.world.dungeon || s.world.house || s.world.collector || s.world.cyber || !game.local) { wxState = null; return; }
    const w = I.weather.at(s.time.minutes);
    const cur = w.rain > 0.3 ? (w.storm > 0.2 ? 'storm' : 'rain') : (wxState === 'rain' || wxState === 'storm') && w.rain > 0.04 ? wxState : w.fog > 0.55 ? 'fog' : w.cloud > 0.62 ? 'cloudy' : 'clear';
    if (wxState !== null && cur !== wxState) {
      const T = { storm: 'Un orage éclate ! Les cultures poussent plus vite.', rain: 'Il se met à pleuvoir : les cultures poussent plus vite !', fog: 'Une épaisse brume se lève.', cloudy: 'Le ciel se couvre.', clear: 'Le ciel se dégage.' };
      I.HUD.message(T[cur], 'info');
    }
    wxState = cur;
  }

  // ---------- démarrage ----------
  function boot() {
    try {
      renderer = new I.Renderer(canvas);
    } catch (e) {
      document.getElementById('app').innerHTML = '<div class="screen"><div class="panel box"><h2>Erreur</h2><p>Impossible d’initialiser l’affichage : ' + e.message + '</p></div></div>';
      throw e;
    }
    renderer.localId = game.localId;
    renderer.setShader(effShader());
    layout();
    window.addEventListener('resize', layout);
    I.HUD.init(game, renderer.S);
    I.Haptic.enabled = app.settings.haptic; I.Touch.apply(app.settings);
    I.Minimap.init(game, renderer.S, app); I.BigMap.init(game, renderer.S, app);
    I.InventoryUI.init(game, renderer.S);
    I.CraftingUI.init(game, renderer.S, app);
    I.ContainerUI.init(game, renderer.S, app);
    I.BarnUI.init(game, renderer.S, app);
    I.CalcUI.init(game, renderer.S, app); I.HandUI.init(game, renderer.S, app);
    I.ForgeUI.init(game, renderer.S, app);
    I.HouseUI.init(game, renderer.S, app);
    I.EnchantUI.init(game, renderer.S, app);
    I.AstroUI.init(game, renderer.S, app);
    I.TalentsUI.init(game, renderer.S, app);
    I.CodexUI.init(game, renderer.S); I.ShopUI.init(game, renderer.S);
    I.CookUI.init(game, renderer.S, app);
    I.StoryUI.init(game, renderer.S, app); I.RealTalk.init(game);
    I.Net.game = game; I.Net.avatar = app.settings.avatar;
    I.Net.hooks = {
      events: function (ev) { handleEvents(ev); },
      welcome: function () { app.startPlaying(); },
      joined: function () { I.HUD.message('Un joueur a rejoint la partie.', 'info'); },
      left: function () { I.HUD.message('Un joueur a quitté la partie.', 'info'); },
      closed: function (why) { I.Menu.show('title'); const n = document.getElementById('title-note'); n.textContent = why; n.className = 'note warn'; },
    };
    I.Menu.init(app);
    I.Music.init(game, I.Menu, app.settings.music);
    I.Sfx.init(game, app.settings.sfx);
    I.Voice.setVolume(app.settings.voice);
    app.slot = app.settings.slot || 1;
    game.demo();
    I.Menu.show('title');

    window.addEventListener('blur', function () { if (I.Menu.isPlaying() && !I.Net.hosting()) I.Menu.show('pause'); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && I.Menu.isPlaying()) { app.saveNow('hidden'); if (!I.Net.hosting()) I.Menu.show('pause'); } });
    window.addEventListener('pagehide', function () { if (game.local && I.Menu.screen !== 'title' && !I.Net.isGuest()) I.SaveManager.save(game.snapshot(), app.slot); });

    new I.Loop(update, render).start();
  }

  I.debug = { veil: veil, game: game, cam: cam, fx: fx, input: input, app: app, handleEvents: handleEvents, fighting: fighting, get renderer() { return renderer; } };
  boot();
})((window.Iles = window.Iles || {}));
