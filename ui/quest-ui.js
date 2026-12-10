/*
 * Carte de quête (mode histoire) : un exemplaire par joueur — joueur 1 dans #tracker, joueur 2 de l'écran partagé dans #hud2.
 * Montre le chapitre, la quête, ce qu'il reste à faire (liste cochée, compteurs), la direction et la distance du lieu à atteindre,
 * une annonce « Quête terminée / Nouvelle quête » à chaque étape, et un conseil si on reste bloqué. Lecture seule (voir systems/quest.js).
 * Le détail complet (pourquoi, comment, astuce) est dans Mon carnet → « Quête en cours » (touche L).
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const STUCK = 150; // secondes sans progrès avant d'afficher le conseil

  /** Les touches des textes ({F} agir, {C} fabriquer) : celles du joueur 1, ou du joueur 2 en écran partagé. */
  function keys(t, p2) { return String(t).replace(/\{F\}/g, p2 ? '/' : 'F').replace(/\{C\}/g, p2 ? '.' : 'C'); }

  class Card {
    constructor(el, p2, rootId) {
      this.el = el; this.p2 = p2; this.step = null; this.sig = ''; this.html = ''; this.since = 0; this.acc = 9; this.bannerUntil = 0; this.v = null;
      const b = document.createElement('div'); b.className = 'quest-banner hidden'; b.innerHTML = '<small></small><b></b>';
      const root = $(rootId); if (root) root.appendChild(b);
      this.banner = b;
    }
    banners(v, prevTitle, first) {
      const b = this.banner; b.firstChild.textContent = prevTitle ? 'Quête terminée ✓ ' + prevTitle : 'Histoire';
      b.lastChild.textContent = (first ? 'Quête : ' : 'Nouvelle quête : ') + v.title; b.classList.remove('hidden'); this.bannerUntil = performance.now() + 6000;
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }
    render(v, dt, show) {
      const el = this.el, now = performance.now();
      if (!this.banner.classList.contains('hidden') && now > this.bannerUntil) this.banner.classList.add('hidden');
      if (!show || !v || v.done || !v.title) { el.classList.add('hidden'); if (!show) this.banner.classList.add('hidden'); if (v && v.step !== this.step) { this.step = v.step; this.since = 0; } return; }
      const soft = !!v.soft; el.classList.toggle('soft', soft);
      if (v.step !== this.step) {
        const prev = this.step && (I.QUEST.Q[this.step] || (I.SAGA && I.SAGA.Q[this.step]));
        if (!soft) this.banners(v, prev ? prev.title : null, this.step === null); else this.banner.classList.add('hidden'); // (aussi à la toute première quête : la carte ne s'ouvre qu'après la scène d'introduction)
        this.step = v.step; this.since = 0;
      }
      if (v.sig !== this.sig) { this.sig = v.sig; this.since = 0; }
      this.since += dt;
      const p2 = this.p2, T = v.tasks.map(function (x) {
        return '<li class="' + (x.done ? 'done' : '') + '"><i>' + (x.done ? '✓' : '○') + '</i>' + esc(x.t) + (x.of && !x.done ? ' <em>' + x.n + '/' + x.of + '</em>' : '') + '</li>';
      }).join('');
      const html = soft ? '<span class="q-what">' + keys(esc(v.what), p2) + '</span>' : '<small>' + esc(v.chapter) + ' · quête ' + v.n + '/' + v.total + '</small><b>' + esc(v.title) + '</b><span class="q-what">' + keys(esc(v.what), p2) + '</span>' +
        (T ? '<ul class="q-tasks">' + T + '</ul>' : '') +
        '<div class="q-go hidden"><span class="q-arrow"></span><span class="q-where"></span></div>' +
        '<div class="q-hint hidden"></div>' +
        (p2 ? '' : '<div class="q-foot">L : tous les détails</div>');
      if (html !== this.html) {
        this.html = html; el.innerHTML = html; this.go = el.querySelector('.q-go'); this.arrowEl = el.querySelector('.q-arrow'); this.where = el.querySelector('.q-where'); this.hintEl = el.querySelector('.q-hint');
        this.lastGo = null;
      }
      const t = v.target, gk = t ? t.arrow + t.label + t.dist : '';
      if (gk !== this.lastGo) {
        this.lastGo = gk; this.go.classList.toggle('hidden', !t);
        if (t) { this.arrowEl.textContent = t.arrow; this.where.textContent = t.label + ' · ' + (t.dist <= 2 ? 'ici' : t.dist + ' cases'); }
      }
      const stuck = this.since > STUCK;
      this.hintEl.classList.toggle('hidden', !stuck);
      if (stuck && !this.hintEl.textContent) this.hintEl.textContent = '💡 ' + keys((I.QUEST.Q[v.step] && I.QUEST.Q[v.step].hint) || v.hint || '', p2);
      el.classList.remove('hidden');
    }
  }

  const QuestUI = {
    init: function () {
      this.c1 = new Card($('tracker'), false, 'hud'); this.c2 = null; this.acc = 1; this.keyL = null;
    },
    /** Chaque image : p1 = joueur dont la carte est dans #tracker, p2 = joueur 2 de l'écran partagé (ou null). */
    update: function (dt, state, p1, p2) {
      if (!this.c1) this.init();
      const on = !!state && (I.story.on(state) || I.saga.on(state)), blocked = !!(I.StoryUI && (I.StoryUI.cur || I.StoryUI.choice)), playing = I.Menu.isPlaying();
      if (p2 && !this.c2 && $('hud2')) { const e = document.createElement('div'); e.id = 'h2-quest'; e.className = 'panel small quest hidden'; $('hud2').appendChild(e); this.c2 = new Card(e, true, 'hud2'); }
      this.acc += dt;
      const show = on && !blocked && playing;
      this.c1.render(show && p1 ? I.quest.view(state, p1) : null, dt, show && !!p1);
      if (this.c2) this.c2.render(show && p2 ? I.quest.view(state, p2) : null, dt, show && !!p2);
    },
  };
  I.QuestUI = QuestUI; I.questKeys = keys;
})((window.Iles = window.Iles || {}));
