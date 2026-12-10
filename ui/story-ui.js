/*
 * HISTOIRE (affichage) : scènes de dialogue (lettres noires, portrait, texte qui s'écrit, voix), répliques courtes non bloquantes (« barks »),
 * fenêtre de choix (destination du portail, épargner un gardien), tableau d'objectif, choix du mode et du personnage.
 * La logique est dans systems/story.js ; ici on ne fait que lire les événements { scene | bark | choice } envoyés par l'hôte.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const D = I.STORY, CH = D.CH, SPOKEN = function (w) { return w !== 'n' && w !== 't' && w !== 'fx'; };
  const BGMAP = { epilogue_ponton: 'ponton', epilogue_plage: 'plage' };
  const CPS = 52; // lettres par seconde

  /** {nom} = le nom que le joueur local a choisi (nouvelle histoire). */
  function pname() { const g = SU.game, p = g && g.local; return (p && p.stats && p.stats.pname) || 'toi'; }
  function parse(l) { const k = l.indexOf('|'); return { who: l.slice(0, k), text: l.slice(k + 1).replace(/\{nom\}/g, pname()) }; }
  const nameOf = function (who) { const c = CH[who]; return c ? c.name.replace('{nom}', pname()) : who; };
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  const SU = {
    game: null, S: null, app: null,
    queue: [], cur: null, barks: [], bark: null, choice: null, waiting: null, _obj: null, _t: 0, _bg: null,

    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app;
      $('story').addEventListener('click', function (e) { if (e.target.closest('#story-skip')) return; SU.next(); });
      $('story-skip').addEventListener('click', function () { SU.skip(); });
      $('bark').addEventListener('click', function () { SU.closeBark(); });
      document.addEventListener('keydown', function (e) { if (e.code === 'KeyX' && !e.repeat && SU.bark && !/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) SU.closeBark(); });
      $('btn-mode-saga').addEventListener('click', function () { app.newGame('saga'); });
      $('btn-mode-story').addEventListener('click', function () { app.newGame('story'); });
      $('btn-mode-free').addEventListener('click', function () { app.newGame('free'); });
      $('btn-mode-back').addEventListener('click', function () { I.Menu.show('title'); });
      $('btn-char-back').addEventListener('click', function () { app.quitToTitle(); });
      const bg = $('story-bg'); bg.width = 320; bg.height = 180;
    },

    reset: function () {
      this.queue.length = 0; this.barks.length = 0; this.bark = null; this.choice = null; this.waiting = null; this._obj = null;
      this.endScene(true); I.Voice.stop();
      $('bark').classList.add('hidden'); $('choice').classList.add('hidden'); $('tracker').classList.add('hidden');
    },

    // ---------- événements de l'hôte ----------
    onEvent: function (e) {
      const me = this.game.localId;
      if (e.type === 'dreamPick') { if (e.pid === me) { I.AvatarUI.dreaming = true; I.Menu.show('avatar'); } return; } // le rêve : le joueur dessine la femme (éditeur d'avatar)
      if (e.type !== 'scene' && e.type !== 'bark' && e.type !== 'choice') return;
      if (e.type === 'scene' && e.woman && CH.femme) CH.femme.av = e.woman;
      if (e.who && e.who.indexOf(me) < 0) return;
      if (e.type === 'scene') { if (D.SCENES[e.id] && !this.queue.some(function (q) { return q === e.id; }) && !(this.cur && this.cur.id === e.id)) this.queue.push(e.id); }
      else if (e.type === 'bark') { if (D.SCENES[e.id] && this.barks.length < 8 && this.barks.indexOf(e.id) < 0 && !(this.bark && this.bark.id === e.id)) this.barks.push(e.id); } // (pas deux fois la même réplique d'affilée)
      else if (/^sg_/.test(e.id) && (this.cur || this.queue.length)) this.waiting = e; // un choix de l'histoire attend la fin de la scène en cours (il ne la recouvre jamais)
      else this.openChoice(e);
    },

    blocking: function () { return !!this.cur || !!this.choice; },

    /** Touches pendant une scène / un choix (appelé par main.js quand blocking() est vrai). */
    handleInput: function (input) {
      const esc = input.pressed('Escape'), adv = input.pressed('KeyE') || input.pressed('KeyF') || input.pressed('Space') || input.pressed('Enter') || input.pressed('NumpadEnter');
      if (this.cur) { if (esc) this.skip(); else if (adv) this.next(); }
      else if (this.choice && esc && (this.choice.id === 'dest' || this.choice.id === 'sg_god')) this.closeChoice();
    },

    // ---------- scènes ----------
    startScene: function (id) {
      const sc = D.SCENES[id], vn = []; let n = 0;
      sc.lines.forEach(function (l) { vn.push(SPOKEN(parse(l).who) ? ++n : 0); });
      I.StoryAnim.reset();
      this.cur = { id: id, sc: sc, vn: vn, i: -1, mode: 'none', shown: 0, text: '', typed: false, vdone: false, voiced: false, auto: 0.6, t: 0, dur: 0, bg: sc.bg || BGMAP[id] || I.StoryAnim.bg(id) || null, lt0: 0, speaker: null };
      $('story').classList.remove('hidden');
      $('story').classList.toggle('opaque', !!this.cur.bg);
      I.HUD.show(false);
      this.nextLine();
    },
    nextLine: function () {
      const c = this.cur; if (!c) return;
      I.Voice.stop();
      c.i++;
      if (c.i >= c.sc.lines.length) { this.endScene(); return; }
      const l = parse(c.sc.lines[c.i]); c.lt0 = c.t; c.speaker = SPOKEN(l.who) ? l.who : null;
      $('story-title').classList.add('hidden');
      if (l.who === 'fx' || l.who === 't') $('story').classList.remove('turn');
      if (l.who === 'fx') {
        c.mode = 'fx'; c.t = 0; c.dur = l.text === 'shake' ? 0.8 : l.text === 'black' ? 1.2 : 0.7; c.fx = l.text;
        $('story-box').classList.add('hidden');
        if (l.text === 'white' || l.text === 'black') { const f = $('story-fade'); f.style.background = l.text === 'white' ? '#f4f8ff' : '#000'; f.style.opacity = '1'; this._fade = l.text; }
        if (l.text === 'shake') { const s = $('story'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); if (I.Cine) I.Cine.kick(I.fx, 3.5); }
        return;
      }
      if (l.who === 't') {
        c.mode = 'title'; c.t = 0; c.dur = 4;
        const t = $('story-title'); t.textContent = l.text; t.classList.remove('hidden'); t.classList.toggle('dark', this._fade === 'white');
        $('story-box').classList.add('hidden');
        return;
      }
      if (this._fade) { $('story-fade').style.opacity = '0'; this._fade = null; }
      $('story').classList.toggle('turn', l.who === 'joueur'); // c'est ton tour de parler : les barres noires s'écartent
      c.mode = 'line'; c.text = l.text; c.shown = 0; c.typed = false; c.vdone = false; c.voiced = false; c.auto = 0.6;
      const box = $('story-box'); box.classList.remove('hidden'); box.classList.toggle('narr', l.who === 'n');
      $('story-name').textContent = l.who === 'n' ? '' : nameOf(l.who);
      $('story-name').style.color = l.who !== 'n' && CH[l.who] ? CH[l.who].col : '';
      $('story-text').textContent = '';
      const pc = $('story-portrait');
      pc.classList.toggle('hidden', l.who === 'n');
      if (l.who !== 'n') this.portrait(pc, l.who);
      if (c.vn[c.i]) {
        const me = c, idx = c.i;
        I.Voice.play(c.id + '_' + pad(c.vn[c.i]), l.text.length, function (voiced) { if (SU.cur === me && me.i === idx) { me.vdone = true; me.voiced = voiced; } });
      } else c.vdone = true;
    },
    /** Touche / clic : termine l'écriture du texte, puis passe à la réplique suivante. */
    next: function () {
      const c = this.cur; if (!c) return;
      if (c.mode === 'line') { if (!c.typed) { c.shown = c.text.length; c.typed = true; $('story-text').textContent = c.text; } else this.nextLine(); }
      else if (c.mode === 'title' && c.t > 0.8) this.nextLine();
    },
    skip: function () { this.endScene(); },
    endScene: function (quiet) {
      if (!this.cur && !quiet) return;
      I.Voice.stop();
      if (this.cur && !quiet && /^saga_/.test(this.cur.id)) I.Net.command({ t: 'sagaDone', id: this.cur.id }); // l'hôte attend qu'on ait fini de lire pour enchaîner
      this.cur = null; if (I.Cine) I.Cine.reset();
      const f = $('story-fade'); if (f) { f.style.opacity = '0'; } this._fade = null;
      $('story').classList.add('hidden'); $('story').classList.remove('shake'); $('story').classList.remove('turn');
      if (!quiet && this.game.local) I.HUD.show(I.Menu.screen !== 'title');
    },

    // ---------- répliques courtes (non bloquantes) ----------
    startBark: function (id) {
      const sc = D.SCENES[id], lines = sc.lines.map(parse), vn = []; let n = 0;
      lines.forEach(function (l) { vn.push(SPOKEN(l.who) ? ++n : 0); });
      this.bark = { id: id, lines: lines, vn: vn, i: -1, wait: 0, done: true };
      this.nextBark();
    },
    /** Affiche une réplique dans la barre du bas. */
    showBark: function (l) {
      $('bark').classList.remove('hidden'); $('bark').classList.toggle('narr', l.who === 'n');
      $('bark-name').textContent = l.who === 'n' ? '' : nameOf(l.who);
      $('bark-name').style.color = CH[l.who] ? CH[l.who].col : '';
      $('bark-text').textContent = l.text;
      const pc = $('bark-portrait'); pc.classList.toggle('hidden', l.who === 'n'); if (l.who !== 'n') this.portrait(pc, l.who);
    },
    /** « Toucher pour quitter » : ferme la bulle (touche X, clic ou toucher) et les répliques qui suivaient. */
    closeBark: function () {
      const b = this.bark; if (!b || b.id === 'choice') return;
      this.barks.length = 0; this.bark = null; $('bark').classList.add('hidden'); I.Voice.stop();
      if (/^g_.*_intro$/.test(b.id)) I.Net.command({ t: 'introDone' });
    },
    nextBark: function () {
      const b = this.bark; if (!b) return;
      b.i++;
      if (b.i >= b.lines.length) {
        this.bark = null; $('bark').classList.add('hidden');
        if (/^g_.*_intro$/.test(b.id)) I.Net.command({ t: 'introDone' }); // le gardien commence à se battre quand il a fini de parler
        return;
      }
      const l = b.lines[b.i];
      this.showBark(l);
      b.done = false; b.wait = 0;
      const me = b, idx = b.i;
      if (b.vn[b.i]) I.Voice.play(b.id + '_' + pad(b.vn[b.i]), l.text.length, function () { if (SU.bark === me && me.i === idx) { me.done = true; me.wait = 0.5; } });
      else { b.done = true; b.wait = 0.9 + 0.045 * l.text.length; }
    },

    // ---------- choix ----------
    openChoice: function (e) {
      this.choice = { id: e.id, t: 0 };
      const side = /^sg_/.test(e.id); $('choice').classList.toggle('side', side); // choix de l'histoire : à droite, la barre de celui qui parle reste visible
      if (side && e.line) { if (this.bark && this.bark.id !== 'choice') this.closeBark(); const l = parse(e.line); this.bark = { id: 'choice', lines: [l], vn: [0], i: 0, wait: 1e9, done: false }; this.showBark(l); $('bark').classList.add('choice'); }
      const box = $('choice-opts'); box.innerHTML = '';
      $('choice-title').textContent = e.title || '';
      $('choice-note').textContent = '';
      const hasDish = this.hasDish();
      e.opts.forEach(function (o) {
        const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = '<b></b><small></small>';
        b.firstChild.textContent = o.label; b.lastChild.textContent = o.sub || '';
        if (e.id === 'spare' && o.v === 'feed' && !hasDish) { b.disabled = true; b.lastChild.textContent = 'Il te faudrait un plat cuisiné dans ton sac.'; }
        b.addEventListener('click', function () { SU.pick(e.id, o.v); });
        box.appendChild(b);
      });
      $('choice').classList.remove('hidden');
      if (!side) I.HUD.show(false); // un choix de l’histoire garde la barre du locuteur (elle est dans le HUD)
    },
    /** Un choix de l'histoire retenu pendant une scène s'ouvre dès qu'elle est finie. */
    flushChoice: function () { const e = this.waiting; if (e) { this.waiting = null; this.openChoice(e); } },
    hasDish: function () {
      const p = this.game.local; if (!p) return false;
      for (const sl of p.inv.slots) if (sl && I.cooking.dish(sl.id)) return true;
      return false;
    },
    pick: function (id, v) {
      I.Net.command(/^sg_/.test(id) ? { t: 'sagaPick', id: id, v: v } : id === 'dest' ? { t: 'dest', v: v } : { t: 'spare', v: v }, function (r) {
        if (r && r.ok) SU.closeChoice();
        else $('choice-note').textContent = r && r.reason === 'far' ? 'Il faut être près du bouton rouge.' : r && r.reason === 'dish' ? 'Aucun plat cuisiné dans ton sac.' : 'Ce choix n’est plus possible.';
      });
    },
    closeChoice: function () { this.choice = null; $('choice').classList.add('hidden'); if (this.bark && this.bark.id === 'choice') { this.bark = null; $('bark').classList.add('hidden'); } $('bark').classList.remove('choice'); if (this.game.local && I.Menu.screen !== 'title') I.HUD.show(true); },

    // ---------- choix du personnage ----------
    openCharPick: function () {
      const list = $('char-list'); list.innerHTML = '';
      const taken = I.story.takenSet(this.game.state), me = this.game.localId;
      const s = I.story.st(this.game.state);
      D.PLAYABLE.forEach((k) => {
        const c = CH[k], b = document.createElement('button'), mine = s && s.taken[k] === me, gone = taken[k] && !mine;
        b.className = 'char-card' + (gone ? ' off' : ''); b.disabled = !!gone;
        b.innerHTML = '<canvas width="72" height="64"></canvas><b></b><i></i><small></small>';
        b.querySelector('b').textContent = c.name; b.querySelector('b').style.color = c.col;
        b.querySelector('i').textContent = gone ? 'Déjà pris' : c.role;
        b.querySelector('small').textContent = c.blurb;
        this.portrait(b.querySelector('canvas'), k);
        b.addEventListener('click', function () {
          I.Net.command({ t: 'char', c: k }, function (r) {
            if (r && r.ok) { I.Menu.show('playing'); I.HUD.renderHotbar(SU.game.local); }
            else { $('char-note').textContent = r && r.reason === 'taken' ? 'Ce personnage vient d’être pris.' : 'Choix impossible.'; SU.openCharPick(); }
          });
        });
        list.appendChild(b);
      });
    },
    needsChar: function () { const g = this.game; return !!(g.state && g.local && I.story.on(g.state) && I.story.needsChar(g.state, g.local)); },

    // ---------- portraits ----------
    _pc: {},
    portrait: function (cv, who) {
      const g = cv.getContext('2d'), c = CH[who]; if (!c) return;
      g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
      g.fillStyle = 'rgba(40,30,60,.35)'; g.fillRect(0, 0, cv.width, cv.height);
      const av = c.player ? (this.game.local && this.game.local.av) : c.av;
      if (av) {
        const e = this.S.avatarSet(av).down[0];
        g.drawImage(e.c, 0, 0, e.c.width, 16, Math.round((cv.width - e.c.width * 4) / 2), 0, e.c.width * 4, 64);
      } else if (D.GUARD[who]) {
        const e = I.mobArt.sprite(I.dimgen.describe(D.GUARD[who].seed), 90, 0, 0, false), k = Math.max(1, Math.min(Math.floor(cv.width / e.c.width), Math.floor(cv.height / e.c.height)));
        g.drawImage(e.c, Math.round((cv.width - e.c.width * k) / 2), Math.round((cv.height - e.c.height * k) / 2), e.c.width * k, e.c.height * k);
      }
    },

    // ---------- à chaque image ----------
    update: function (dt) {
      const g = this.game, menu = I.Menu;
      if (menu.screen === 'title') { if (this.cur || this.queue.length || this.choice || this.bark || this.barks.length) this.reset(); return; }
      if (!g.local) return;
      if (this.choice) {
        this.choice.t += dt;
        if ((this.choice.id === 'spare' && this.choice.t > 30) || (this.choice.id === 'dest' && g.local.dim !== 'lobby')) this.closeChoice();
      }
      if (!this.cur && this.queue.length && menu.isPlaying() && !this.choice) this.startScene(this.queue.shift());
      if (!this.cur && !this.queue.length && this.waiting && menu.isPlaying() && !this.choice) this.flushChoice();
      const c = this.cur;
      if (c) {
        c.t += dt;
        if (c.mode === 'line') {
          if (!c.typed) { c.shown += dt * CPS; const n = Math.min(c.text.length, Math.floor(c.shown)); $('story-text').textContent = c.text.slice(0, n); if (n >= c.text.length) c.typed = true; }
          else if (c.vdone && c.voiced) { c.auto -= dt; if (c.auto <= 0) this.nextLine(); }
        } else if (c.mode === 'fx') { if (c.t >= c.dur) this.nextLine(); }
        else if (c.mode === 'title') { if (c.t >= c.dur) this.nextLine(); }
      } else if (menu.isPlaying()) {
        if (!this.bark && this.barks.length) this.startBark(this.barks.shift());
        const b = this.bark;
        if (b && b.done) { b.wait -= dt; if (b.wait <= 0) this.nextBark(); }
      }
    },

    /** Dessin (rendu par main.js) : fonds, tableau d'objectif. */
    frame: function (dt) {
      this._t += dt;
      const g = this.game, s = g.state; if (!s) return;
      I.story.applyDefs(s); // le bouton rouge devient le gouvernail à la fin (même chez les invités)
      if (this.cur && this.cur.bg) { this.drawBg(this.cur.bg, this._t); if (I.StoryAnim.has(this.cur.id)) I.StoryAnim.draw($('story-bg').getContext('2d'), this.cur, dt, this.S); }
    },

    drawBg: function (name, t) {
      const cv = $('story-bg'), g = cv.getContext('2d'), W = 320, H = 180;
      const grad = function (a, b) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
      const stars = function (n, speed) { for (let i = 0; i < n; i++) { const x = (rnd(i) * W + t * speed * (0.3 + rnd(i + 99))) % W, y = rnd(i + 7) * H * 0.8, a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i)); g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; g.fillRect(x | 0, y | 0, 1, 1); } };
      const ell = function (x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
      if (name === 'hall') {
        grad('#04050d', '#171b40'); stars(80, 0.5);
        for (let i = 0; i < 9; i++) { const x = rnd(i + 30) * W, y = 20 + rnd(i + 40) * 90, w = 14 + rnd(i + 50) * 30; g.fillStyle = '#1b1f3a'; g.fillRect(x | 0, y | 0, w | 0, 3); g.fillStyle = '#10132a'; g.fillRect((x + 3) | 0, (y + 3) | 0, (w * 0.6) | 0, 4); } // continents brisés
        ell(160, 118, 126, 22, '#6a82ae'); ell(160, 115, 126, 20, '#d6e4f6'); ell(160, 113, 112, 16, '#f4f9ff');
        g.fillStyle = '#a9c0de'; g.fillRect(199, 92, 22, 16); g.fillStyle = '#d6e4f6'; g.fillRect(199, 92, 22, 3); // pupitre
        g.fillStyle = (Math.sin(t * 3) > 0 ? '#ff4050' : '#c01828'); g.fillRect(207, 87, 6, 5);
      } else if (name === 'galerie') { // le souvenir : la vraie Galerie du Collectionneur (même sol, même estrade, même Collectionneur), avec Gabin et le joueur devant
        const gl = this._gal || (this._gal = { world: new I.CollectorWorld(), r: { ctx: g, w: W, h: H, t: 0, S: this.S, state_players: {}, localId: 'p1', _cc: { t: 1e9, n: 0, total: I.collectorgen.catalog().all.length, wing: [] } } }), r = gl.r;
        r.ctx = g; r.t = t; r.S = this.S; I.collectorgen.catalog();
        const cx = 48 * 16 + 8, camX = cx - W / 2, camY = 9 * 16 + 16 - 112;
        I.CollectorArt.ground(r, gl.world, camX, camY);
        const feet = 112 + 30, me = this.game.local;
        // le Collectionneur = le personnage aux cheveux blancs (son avatar), debout sur l'estrade, de face ; Gabin et le joueur devant, de dos
        const who = [[I.STORY.CH.collec.av, 0, 112, 3, 'down'], [I.STORY.CH.gabin.av, -30, feet, 2, 'up'], [me && me.av, 30, feet, 2, 'up']];
        for (const w of who) { if (!w[0] || (this.cur && I.StoryAnim.has(this.cur.id))) continue; /* le tableau animé de la scène dessine lui-même les personnages */ const set = this.S.avatarSet(w[0]), e = (set[w[4]] || set.down)[0], k = w[3], x = Math.round(W / 2 + w[1] - e.c.width * k / 2); g.fillStyle = 'rgba(0,0,0,.35)'; ell(W / 2 + w[1], w[2], 7 * k, 2 * k, g.fillStyle); g.imageSmoothingEnabled = false; g.drawImage(e.c, x, w[2] - e.c.height * k, e.c.width * k, e.c.height * k); }
        g.fillStyle = 'rgba(30,10,50,.18)'; g.fillRect(0, 0, W, H);
      } else if (name === 'terra') { // le souvenir : volière-bibliothèque, lumière d'ambre, cages ouvertes
        grad('#2a1c10', '#8a5a2c');
        for (let i = 0; i < 6; i++) { g.fillStyle = '#3a2412'; g.fillRect(14 + i * 52, 20, 6, 110); g.fillStyle = '#c89a5a'; for (let j = 0; j < 4; j++) g.fillRect(14 + i * 52, 34 + j * 24, 46, 2); }
        for (let i = 0; i < 14; i++) { const x = 20 + (i * 23) % 290, y = 40 + ((i * 37) % 80); g.fillStyle = 'hsl(' + ((i * 47) % 360) + ',60%,62%)'; g.fillRect(x, y, 5, 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, 5, 1); }
        for (let i = 0; i < 12; i++) { const x = (rnd(i + 3) * W + t * (6 + rnd(i) * 10)) % W, y = 14 + rnd(i + 5) * 70 + Math.sin(t * 2 + i) * 3; g.fillStyle = '#fff2c8'; g.fillRect(x | 0, y | 0, 3, 1); g.fillRect((x - 1) | 0, (y + 1) | 0, 5, 1); } // des oiseaux
        g.fillStyle = '#1a0e06'; g.fillRect(0, 130, W, 50); g.fillStyle = '#5a3a1c'; g.fillRect(0, 130, W, 2);
        g.fillStyle = 'rgba(255,220,150,.08)'; ell(160, 70, 130, 60, g.fillStyle);
      } else if (name === 'burn') { // l'île en flammes : ciel noir de suie, braises qui montent
        grad('#0c0606', '#5a1a08'); ell(160, 150, 150, 40, '#2a0c04');
        for (let i = 0; i < 70; i++) { const x = (rnd(i) * W + Math.sin(t + i) * 6) % W, y = H - ((rnd(i + 9) * H + t * (14 + rnd(i + 3) * 30)) % H); g.fillStyle = 'rgba(255,' + (90 + ((rnd(i + 5) * 120) | 0)) + ',30,' + (0.35 + 0.5 * rnd(i + 7)).toFixed(2) + ')'; g.fillRect(x | 0, y | 0, 1 + (i % 3 === 0 ? 1 : 0), 1); }
        for (let i = 0; i < 7; i++) { // des flammes : deux triangles qui ondulent
          const x = 24 + i * 45, h = 34 + ((rnd(i + 20) * 26) | 0) + Math.sin(t * 6 + i * 2) * 5, sw = Math.sin(t * 4 + i) * 4;
          g.fillStyle = '#1a0a04'; g.fillRect(x - 12, 128, 28, 16);
          g.fillStyle = '#e8480f'; g.beginPath(); g.moveTo(x - 9, 130); g.lineTo(x + sw, 130 - h); g.lineTo(x + 9, 130); g.fill();
          g.fillStyle = '#ffb030'; g.beginPath(); g.moveTo(x - 5, 130); g.lineTo(x + sw * 0.7, 130 - h * 0.65); g.lineTo(x + 5, 130); g.fill();
        }
      } else if (name === 'cendres') { // deux mois après : ciel de plomb, pluie fine, une seule maison cernée de pieux
        grad('#4a4c58', '#22232a');
        for (let i = 0; i < 60; i++) { const x = (rnd(i) * W + t * 20) % W, y = (rnd(i + 5) * H + t * 140 * (0.6 + rnd(i + 2))) % H; g.fillStyle = 'rgba(190,200,220,.35)'; g.fillRect(x | 0, y | 0, 1, 4); }
        g.fillStyle = '#14141a'; g.fillRect(0, 128, W, 52); g.fillStyle = '#2a2a32'; g.fillRect(0, 128, W, 2);
        g.fillStyle = '#0c0c10'; g.fillRect(120, 92, 80, 38); g.fillStyle = '#26262e'; g.beginPath(); g.moveTo(112, 94); g.lineTo(160, 66); g.lineTo(208, 94); g.fill();
        g.fillStyle = '#ffcf6a'; g.fillRect(150, 106, 10, 12); g.fillStyle = 'rgba(255,200,100,.18)'; ell(155, 112, 22, 18, g.fillStyle);
        for (let i = 0; i < 20; i++) { g.fillStyle = '#3a2a1c'; g.fillRect(96 + i * 6, 118 + (i % 2), 2, 14); }
        for (let i = 0; i < 6; i++) { g.fillStyle = '#0a0a0e'; g.fillRect(8 + i * 52, 100 + (i % 3) * 6, 3, 30 - (i % 3) * 6); } // troncs brûlés
      } else if (name === 'reve') { // le rêve : un champ de lumière rose et bleu, des bulles qui montent
        grad('#f7dff2', '#8aa8ee');
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.03 * Math.sin(t + i)).toFixed(3) + ')'; g.beginPath(); g.moveTo(160 + i * 6 - 18, 0); g.lineTo(60 + i * 40, H); g.lineTo(100 + i * 40, H); g.fill(); }
        for (let i = 0; i < 26; i++) { const x = rnd(i) * W + Math.sin(t * 0.8 + i) * 8, y = H - ((rnd(i + 4) * H + t * (8 + rnd(i + 9) * 14)) % H), r = 1 + (i % 3); g.strokeStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
        g.fillStyle = 'rgba(255,255,255,.55)'; ell(160, 150, 150, 26, g.fillStyle); g.fillStyle = 'rgba(255,255,255,.8)'; ell(160, 148, 100, 12, g.fillStyle);
      } else if (name === 'cyber') { // la Cybercité de l'an 3000 : tours de verre noir, néons, vaisseaux
        grad('#04020e', '#34104e'); stars(40, 0.2);
        for (let i = 0; i < 16; i++) {
          const x = i * 21 - 6, h = 50 + ((rnd(i + 70) * 80) | 0), w = 16 + ((rnd(i + 3) * 10) | 0), y = 150 - h; g.fillStyle = i % 2 ? '#0d0a22' : '#15103a'; g.fillRect(x, y, w, h + 30);
          for (let k = 0; k < 14; k++) { const wx = x + 2 + (k % 3) * 5, wy = y + 4 + ((k / 3) | 0) * 9; if (wx + 3 > x + w) continue; if (rnd(i * 31 + k) > 0.45) { g.fillStyle = (i + k) % 3 ? '#38e8ff' : '#ff4fc0'; g.fillRect(wx, wy, 3, 4); } }
          g.fillStyle = i % 2 ? '#ff4fc0' : '#38e8ff'; g.fillRect(x, y, w, 1);
        }
        for (let i = 0; i < 4; i++) { const x = (rnd(i + 200) * W + t * (18 + i * 9)) % W, y = 24 + i * 15; g.fillStyle = '#e8f6ff'; g.fillRect(x | 0, y, 6, 1); g.fillStyle = 'rgba(120,240,255,.4)'; g.fillRect((x - 10) | 0, y, 10, 1); }
        g.fillStyle = '#0a0818'; g.fillRect(0, 148, W, 32); g.fillStyle = '#38e8ff'; g.fillRect(0, 148, W, 1);
        for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(' + (i % 2 ? '255,79,192' : '56,232,255') + ',' + (0.12 + 0.08 * Math.sin(t * 2 + i)).toFixed(2) + ')'; g.fillRect(i * 28 + 4, 150, 6, 30); }
      } else if (name === 'void') {
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H); stars(60, 1.5);
        const a = 0.08 + 0.05 * Math.sin(t * 0.8); g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; ell(160, 90, 90 + 10 * Math.sin(t), 50, g.fillStyle);
      } else if (name === 'ponton') {
        grad('#f6b07a', '#6f4a8a'); ell(230, 78, 14, 14, '#ffe6a8'); ell(230, 78, 10, 10, '#fff6d0');
        g.fillStyle = '#2c5f8a'; g.fillRect(0, 90, W, 90);
        for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(255,230,170,.35)'; g.fillRect(((rnd(i) * W + t * 6) % W) | 0, (95 + rnd(i + 3) * 80) | 0, 10 + ((rnd(i + 5) * 12) | 0), 1); }
        g.fillStyle = '#8a5a30'; g.fillRect(0, 118, 200, 6); g.fillStyle = '#5e3a20'; for (let x = 6; x < 200; x += 18) g.fillRect(x, 124, 3, 22);
        g.fillStyle = '#6e4624'; g.fillRect(14, 84, 40, 34); g.fillStyle = '#a02a20'; g.beginPath(); g.moveTo(8, 84); g.lineTo(34, 62); g.lineTo(60, 84); g.fill(); g.fillStyle = '#ffd870'; g.fillRect(24, 96, 8, 8);
      } else if (name === 'plage') {
        grad('#f9d9a8', '#8fc4e6'); ell(70, 70, 12, 12, '#fff2c0');
        g.fillStyle = '#4a8fc0'; g.fillRect(0, 76, W, 28);
        for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(((rnd(i) * W + t * 8) % W) | 0, (80 + rnd(i + 3) * 22) | 0, 8 + ((rnd(i + 5) * 12) | 0), 1); }
        g.fillStyle = '#ecd9a0'; g.fillRect(0, 102, W, 78); g.fillStyle = '#d9c185'; for (let i = 0; i < 40; i++) g.fillRect((rnd(i + 9) * W) | 0, (106 + rnd(i + 2) * 70) | 0, 2, 1);
        for (let k = 0; k < 3; k++) { const x = 230 + k * 32; g.fillStyle = '#245a3e'; g.beginPath(); g.moveTo(x, 52 + k * 6); g.lineTo(x + 14, 104); g.lineTo(x - 14, 104); g.fill(); g.fillStyle = '#5e3a20'; g.fillRect(x - 1, 102, 3, 8); }
      }
    },
  };
  I.StoryUI = SU;
})((window.Iles = window.Iles || {}));
