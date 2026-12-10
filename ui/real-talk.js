/*
 * DIALOGUE DE L'HOMME DU RÉEL : gros portrait photo (une émotion par réplique), boîte parchemin façon professeur Layton (étiquette orange, crayon), texte qui s'écrit lettre par lettre
 * avec une voix « bip » répétée façon Undertale (pas de fichier audio). E / Espace / clic = suite (d'abord on finit la phrase), Échap = fermer.
 * Les répliques sont dans content/real-data.js (I.REAL.MAN). La logique (quelle séquence) est décidée par l'hôte : événement { type: 'realTalk', pid, seq }.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const CPS = 34; // lettres par seconde
  const RT = {
    open: false, seq: null, i: 0, t: 0, shown: 0, line: null, game: null, lastBlip: 0,

    init: function (game) {
      this.game = game;
      $('rtalk').addEventListener('click', function () { RT.next(); });
    },
    onEvent: function (e) {
      if (e.type !== 'realTalk' || e.pid !== this.game.localId || this.open) return;
      const D = I.REAL.MAN, def = D.BOSS[e.seq]; if (!def) return;
      this.def = def; const seq = def.lines; if (I.RealArt) I.RealArt.preloadEmo();
      this.seq = seq; this.i = -1; this.open = true; $('rtalk').classList.remove('hidden'); document.body.classList.add('rt-open');
      $('rtalk-name').textContent = D.name; this.next();
    },
    blocking: function () { return this.open; },
    handleInput: function (input) {
      if (input.pressed('Escape')) { if (!(this.def && this.def.lock)) this.close(true); }
      else if (input.pressed('KeyE') || input.pressed('KeyF') || input.pressed('Space') || input.pressed('Enter') || input.pressed('NumpadEnter')) this.next();
    },
    /** done : la séquence est allée jusqu'au bout → on prévient l'hôte (def.end : piège, début du combat, reprise…). Sinon (Échap) on annule les effets en cours. */
    close: function (skipped) {
      const def = this.def; this.open = false; this.seq = null; this.line = null; this.def = null; $('rtalk').classList.add('hidden'); document.body.classList.remove('rt-open');
      if (skipped && I.RealArt && I.RealArt.fx) I.RealArt.fx.bwT = 0;
      else if (def && def.end && this.game) I.Net.command({ t: def.end });
    },
    reset: function () { this.open = false; this.seq = null; this.line = null; this.def = null; $('rtalk').classList.add('hidden'); document.body.classList.remove('rt-open'); },

    next: function () {
      if (!this.open) return;
      if (this.line && this.shown < this.line.t.length) { this.shown = this.line.t.length; this.render(); return; } // finir la phrase d'abord
      this.i++;
      if (this.i >= this.seq.length) { this.close(false); return; }
      this.line = this.seq[this.i]; this.shown = 0; this.t = 0; this.lastBlip = -1;
      const FX = I.RealArt && I.RealArt.fx;
      if (FX && this.line.fx === 'bw') FX.bwT = 1; // l'île se vide de ses couleurs
      if (FX && this.line.fx === 'vanish') FX.van = 0; // tout se désagrège
      this.portrait(this.line);
      this.render();
    },
    /** Portrait de la réplique (petit « pop » à chaque changement d'émotion). Si la photo n'est pas encore chargée, on réessaie jusqu'à ce qu'elle arrive. */
    portrait: function (line, tries) {
      if (!line || this.line !== line || !I.RealArt) return;
      const im = I.RealArt.emo(line.e), el = $('rtalk-img');
      if (im) { el.src = im.src; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      else if ((tries || 0) < 40) setTimeout(function () { RT.portrait(line, (tries || 0) + 1); }, 150);
    },
    render: function () { $('rtalk-text').textContent = this.line ? this.line.t.slice(0, this.shown) : ''; $('rtalk-hint').style.visibility = this.line && this.shown >= this.line.t.length ? 'visible' : 'hidden'; },

    update: function (dt) {
      if (!this.open || !this.line || this.shown >= this.line.t.length) return;
      this.t += dt; const n = Math.min(this.line.t.length, Math.floor(this.t * CPS));
      if (n === this.shown) return;
      const V = I.REAL.MAN.voice, txt = this.line.t;
      for (let k = this.shown; k < n; k++) { // un bip toutes les V.every lettres (pas sur les espaces ni la ponctuation)
        const ch = txt[k]; if (!/[A-Za-zÀ-ÿ0-9]/.test(ch)) continue;
        if ((k % V.every) === 0 && I.Sfx) I.Sfx.blip(V.f * (1 + (Math.random() * 2 - 1) * V.jitter), V.vol, V.dur, V.wave);
      }
      this.shown = n; this.render();
    },
  };
  I.RealTalk = RT;
})((window.Iles = window.Iles || {}));
