/*
 * Commandes tactiles (téléphone / tablette). S'active tout seul sur un écran tactile (ou avec ?touch=1 dans l'adresse pour tester sur ordinateur).
 * Ne touche à rien d'autre : il fabrique de FAUSSES touches dans `Input` (ZQSD pour le joystick ; E, J, Espace, R, F, V, C, M, T, K, Échap pour les
 * boutons), donc toutes les règles du jeu restent les mêmes.
 *
 *   Joystick      flottant (par défaut : il apparaît sous le pouce, dans la moitié gauche de l'écran) ou fixe (Options) ; un tap rapide dans cette zone
 *                 vise / utilise à cet endroit, comme un tap sur la scène.
 *   Boutons       F (action), ⚔ (maintenu : frapper), » (dash), R G V (capacités) ; en haut : sac, artisanat, carte, pause, et « ⋯ » qui ouvre
 *                 talents, encyclopédie et plein écran.
 *   Appui long    (0,5 s sans bouger, n'importe où hors boutons) = clic droit : retirer un objet posé, manger, couper une pile en deux…
 *   Réglages      Options > « Manette et tactile » : joystick flottant / fixe, taille des boutons, mode gaucher, vibrations, aide à la visée.
 * Sur mobile, la mini-carte et l'aide clavier sont masquées (classe `touch` sur <body>, voir styles.css) ; en portrait, un message invite à tourner l'appareil.
 */
(function (I) {
  const forced = /[?&]touch=1/.test(location.search);
  const enabled = forced || (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  // boutons : code de touche, libellé, mode ('tap' = un appui, 'hold' = maintenu), classe
  const BTNS = [
    { k: 'KeyF', t: 'F', m: 'tap', c: 'big act', title: 'Action : interagir, cueillir, ouvrir' },
    { k: 'KeyJ', t: '⚔', m: 'hold', c: 'big use', title: 'Utiliser l’outil / frapper' },
    { k: 'Space', t: '»', m: 'tap', c: 'mid dash', title: 'Dash' },
    { k: 'KeyR', t: 'R', m: 'tap', c: 'sm ab1', title: 'Capacité 1' },
    { k: 'KeyG', t: 'G', m: 'tap', c: 'sm ab2', title: 'Capacité 2' },
    { k: 'KeyV', t: 'V', m: 'tap', c: 'sm ab3', title: 'Capacité 3' },
  ];
  // boutons du haut ; `more` = rangée cachée derrière « ⋯ » ; fs = plein écran
  const TOP = [
    { k: 'KeyE', t: '🎒', title: 'Sac (inventaire)' }, { k: 'KeyC', t: '⚒', title: 'Artisanat' }, { k: 'KeyM', t: '🗺', title: 'Carte' }, { k: 'Escape', t: '☰', title: 'Pause' },
    { k: 'KeyT', t: '★', title: 'Talents', more: true }, { k: 'KeyK', t: '📖', title: 'Encyclopédie', more: true }, { fs: true, t: '⛶', title: 'Plein écran', more: true },
  ];
  const LONG_MS = 480, TAP_MS = 220, MOVE_PX = 12;

  const Touch = {
    enabled: enabled, cfg: { joy: 'float', tsize: 1, lefty: false }, root: null,

    /** Applique les réglages (Options) : mode du joystick, taille des boutons, gaucher. Appelé aussi quand ils changent. */
    apply: function (s) {
      if (!enabled || !this.root || !s) return;
      this.cfg = { joy: s.joy === 'fixed' ? 'fixed' : 'float', tsize: s.tsize || 1, lefty: !!s.lefty };
      const r = this.root; r.classList.toggle('lefty', this.cfg.lefty); r.classList.toggle('fixedjoy', this.cfg.joy === 'fixed'); r.style.setProperty('--ts', String(this.cfg.tsize));
      if (this.joyEl) { this.joyEl.classList.toggle('show', this.cfg.joy === 'fixed'); if (this.cfg.joy === 'fixed') { const st = this.joyEl.style; st.left = st.top = st.right = st.bottom = ''; } }
    },

    init: function (input) {
      if (!enabled) return;
      document.body.classList.add('touch');
      const hud = document.getElementById('hud'), root = document.createElement('div'), self = this;
      root.id = 'touch'; this.root = root;
      root.innerHTML = '<div id="joyzone"></div><div id="joy"><i id="joy-knob"></i></div><div id="tbtns">' + BTNS.map(function (b, i) { return '<button class="tb ' + b.c + '" data-i="' + i + '" title="' + b.title + '">' + b.t + '</button>'; }).join('') + '</div>' +
        '<div id="ttop">' + TOP.map(function (b, i) { return '<button class="tt' + (b.more ? ' more' : '') + '" data-t="' + i + '" title="' + b.title + '">' + b.t + '</button>'; }).join('') + '<button class="tt" id="tmore" title="Plus de boutons">⋯</button></div>';
      hud.appendChild(root);
      const joy = root.querySelector('#joy'), knob = root.querySelector('#joy-knob'), zone = root.querySelector('#joyzone'); this.joyEl = joy;
      const canvas = document.getElementById('game') || document.querySelector('canvas');
      const DIRS = { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'] };
      let jid = null, held = {}, origin = null, tapT = 0, tapAt = null;
      const setDir = function (name, on) { if (!!held[name] === on) return; held[name] = on; DIRS[name].forEach(function (c) { if (on) input.down.add(c); else input.down.delete(c); }); };
      const stick = function (e) {
        const R = joy.getBoundingClientRect().width / 2, cx = origin ? origin.x : joy.getBoundingClientRect().left + R, cy = origin ? origin.y : joy.getBoundingClientRect().top + R;
        const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R);
        knob.style.transform = 'translate(' + (dx / d * k * R * 0.6) + 'px,' + (dy / d * k * R * 0.6) + 'px)';
        const nx = dx / d * k, ny = dy / d * k, T = 0.32; // zone morte : 32 % du rayon ; diagonales automatiques
        setDir('l', nx < -T); setDir('r', nx > T); setDir('u', ny < -T); setDir('d', ny > T);
      };
      const release = function () { jid = null; origin = null; knob.style.transform = ''; ['l', 'r', 'u', 'd'].forEach(function (n) { setDir(n, false); }); if (self.cfg.joy === 'float') joy.classList.remove('show'); };
      const sceneTap = function (x, y) { // un tap rapide dans la zone du joystick : on vise / utilise là, comme un tap sur la scène
        if (!canvas) return; const ev = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window };
        canvas.dispatchEvent(new MouseEvent('mousedown', ev)); setTimeout(function () { window.dispatchEvent(new MouseEvent('mouseup', ev)); }, 70);
      };
      // joystick fixe : on touche le rond
      joy.addEventListener('pointerdown', function (e) { if (self.cfg.joy !== 'fixed' || jid !== null) return; jid = e.pointerId; origin = null; try { joy.setPointerCapture(e.pointerId); } catch (_) { /* le doigt reste suivi */ } stick(e); e.preventDefault(); });
      // joystick flottant : on touche n'importe où dans la moitié gauche
      zone.addEventListener('pointerdown', function (e) {
        if (self.cfg.joy !== 'float' || jid !== null) return;
        jid = e.pointerId; tapT = performance.now(); tapAt = { x: e.clientX, y: e.clientY, moved: false };
        const R = joy.getBoundingClientRect().width / 2, W = window.innerWidth, H = window.innerHeight;
        const ox = Math.max(R + 6, Math.min(W - R - 6, e.clientX)), oy = Math.max(R + 6, Math.min(H - R - 6, e.clientY)); origin = { x: ox, y: oy };
        joy.style.left = (ox - R) + 'px'; joy.style.top = (oy - R) + 'px'; joy.style.right = 'auto'; joy.style.bottom = 'auto'; joy.classList.add('show');
        try { zone.setPointerCapture(e.pointerId); } catch (_) { /* idem */ } stick(e); e.preventDefault();
      });
      const move = function (e) { if (e.pointerId !== jid) return; if (tapAt && Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) > MOVE_PX) tapAt.moved = true; stick(e); e.preventDefault(); };
      const up = function (e) {
        if (e.pointerId !== jid) return;
        if (self.cfg.joy === 'float' && tapAt && !tapAt.moved && performance.now() - tapT < TAP_MS && e.type === 'pointerup') sceneTap(tapAt.x, tapAt.y);
        tapAt = null; release();
      };
      [joy, zone].forEach(function (el) { el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });

      const buzz = function (k) { if (I.Haptic) I.Haptic.play(k || 'tick'); };
      const pressBtn = function (b, on) { if (b.m === 'hold') { if (on) input.down.add(b.k); else input.down.delete(b.k); } else if (on) input.edge.add(b.k); };
      root.querySelector('#tbtns').addEventListener('pointerdown', function (e) {
        const el = e.target.closest('button[data-i]'); if (!el) return;
        const b = BTNS[+el.dataset.i]; try { el.setPointerCapture(e.pointerId); } catch (_) { /* idem */ } el.classList.add('on'); pressBtn(b, true); buzz('tick'); e.preventDefault();
        const done = function () { el.classList.remove('on'); pressBtn(b, false); el.removeEventListener('pointerup', done); el.removeEventListener('pointercancel', done); };
        el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
      });
      const ttop = root.querySelector('#ttop');
      ttop.addEventListener('pointerdown', function (e) {
        const el = e.target.closest('button'); if (!el) return; e.preventDefault(); buzz('tick');
        if (el.id === 'tmore') { ttop.classList.toggle('open'); return; }
        const b = TOP[+el.dataset.t]; if (!b) return;
        if (b.fs) { self.fullscreen(); ttop.classList.remove('open'); return; }
        input.edge.add(b.k); if (b.more) ttop.classList.remove('open');
      });
      root.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      this.longPress(canvas);
      this.rotateHint();
    },

    /** Plein écran (+ verrouillage en paysage quand le navigateur le permet). */
    fullscreen: function () {
      const d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!req) { if (I.HUD && I.HUD.message) I.HUD.message('Plein écran : ajoute le jeu à l’écran d’accueil (menu du navigateur)', 'info'); return; }
        const p = req.call(el); const lock = function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { /* refusé : tant pis */ }); } catch (_) { /* idem */ } };
        if (p && p.then) p.then(lock, function () { /* refusé */ }); else lock();
      } catch (_) { /* pas de plein écran sur cet appareil */ }
    },

    /**
     * Appui long (0,5 s sans bouger) = clic droit. Sur la scène : un vrai « clic droit » est envoyé au canvas (retirer, manger…) ; dans les menus :
     * un événement « contextmenu » (couper une pile…). Le tap qui suit le relâchement est avalé pour ne pas faire un clic gauche en plus.
     */
    longPress: function (canvas) {
      let cur = null, swallow = 0;
      const inCtl = function (t) { return t && t.closest && t.closest('#tbtns, #ttop, #joy, #joyzone'); };
      window.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'touch' || !e.isTrusted) return;
        swallow = 0; // un nouveau doigt : on ne bloque plus les clics
        if (inCtl(e.target)) return;
        if (cur) clearTimeout(cur.timer);
        cur = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target, fired: false };
        cur.timer = setTimeout(function () {
          if (!cur) return; cur.fired = true; swallow = performance.now() + 1e9;
          const t = document.elementFromPoint(cur.x, cur.y) || cur.target, base = { bubbles: true, cancelable: true, clientX: cur.x, clientY: cur.y, view: window };
          if (t === canvas) { canvas.dispatchEvent(new MouseEvent('mousedown', Object.assign({ button: 2 }, base))); setTimeout(function () { window.dispatchEvent(new MouseEvent('mouseup', Object.assign({ button: 2 }, base))); }, 80); }
          else { t.dispatchEvent(new MouseEvent('mousedown', Object.assign({ button: 2 }, base))); t.dispatchEvent(new MouseEvent('mouseup', Object.assign({ button: 2 }, base))); t.dispatchEvent(new MouseEvent('contextmenu', Object.assign({ button: 2 }, base))); }
          if (I.Haptic) I.Haptic.play('ok');
        }, LONG_MS);
      }, true);
      window.addEventListener('pointermove', function (e) { if (cur && e.pointerId === cur.id && !cur.fired && Math.hypot(e.clientX - cur.x, e.clientY - cur.y) > MOVE_PX) { clearTimeout(cur.timer); cur = null; } }, true);
      const end = function (e) { if (cur && e.pointerId === cur.id) { clearTimeout(cur.timer); if (cur.fired) swallow = performance.now() + 500; cur = null; } };
      window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
      ['mousedown', 'mouseup', 'click'].forEach(function (n) { window.addEventListener(n, function (e) { if (e.isTrusted && performance.now() < swallow) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); });
    },

    /** En portrait : un message invite à tourner le téléphone (touche le message pour le fermer). */
    rotateHint: function () {
      const el = document.createElement('div'); el.id = 'rotate'; el.innerHTML = '<div><b>↻</b><span>Tourne ton téléphone en paysage pour mieux jouer</span><small>(touche pour continuer)</small></div>';
      let off = false; try { off = sessionStorage.getItem('iles.rot') === '1'; } catch (_) { /* pas de stockage */ }
      if (off) el.classList.add('off');
      el.addEventListener('pointerdown', function () { el.classList.add('off'); try { sessionStorage.setItem('iles.rot', '1'); } catch (_) { /* idem */ } });
      document.body.appendChild(el);
    },
  };
  I.Touch = Touch;
})((window.Iles = window.Iles || {}));
