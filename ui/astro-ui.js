/*
 * Écran de l'Astrolabe des Dimensions : un ciel étoilé où tournent des anneaux d'or ; chaque dimension déjà visitée est une orbe
 * colorée (couleurs de la dimension) avec son nom et les joueurs qui s'y trouvent. Un clic = voyage (commande 'astro', voir systems/dungeon.js).
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const MSG = { lobby: 'L’Astrolabe ne fonctionne que dans le lobby.', none: 'Il n’y a plus d’Astrolabe ici.', far: 'Tu es trop loin de l’Astrolabe.', unknown: 'Cette dimension t’est inconnue.', busy: 'Tu voyages déjà.' };
  const rgb = function (i) { const c = I.COLORS[(i || 1) - 1]; return c ? c.rgb : [160, 140, 220]; };
  const css = function (c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')'; };

  const AstroUI = {
    t: 0, raf: 0, last: 0, stars: [], busy: false, sel: null, dest: [],
    init: function (game, S, app) {
      this.game = game; this.S = S; this.cv = $('astro-cv'); this.ctx = this.cv.getContext('2d'); this.list = $('astro-list'); this.noteEl = $('astro-note');
      for (let i = 0; i < 90; i++) this.stars.push({ x: Math.random(), y: Math.random(), r: Math.floor(Math.random() * 2) * 2 + 2, s: Math.random() * 3 + 1, p: Math.random() * 6.28 });
      this.list.addEventListener('click', (e) => { const c = e.target.closest('[data-seed]'); if (c) this.select(+c.dataset.seed); });
      this.list.addEventListener('dblclick', (e) => { const c = e.target.closest('[data-seed]'); if (c) { this.select(+c.dataset.seed); this.go(this.sel); } });
      $('astro-search').addEventListener('input', () => this.render());
      $('btn-astro-go').addEventListener('click', () => { if (this.sel != null) this.go(this.sel); });
    },
    open: function () {
      this.busy = false; this.note(''); $('astro-search').value = ''; this.render();
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((n) => this.loop(n)); }
    },
    note: function (t, err) { this.noteEl.textContent = t || ''; this.noteEl.className = 'note' + (err ? ' err' : ''); },
    /** Planète en pixel art : sphère de 24 px dans 3 couleurs de la dimension (bandes selon la graine), ombre en 4 niveaux, anneau de lumière. */
    planet: function (cv, d, N) {
      cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N), cs = [rgb(d.pal[0]), rgb(d.pal[1] || d.pal[0]), rgb(d.pal[2] || d.pal[0])];
      const sd = (d.seed % 997) + 1, r = N / 2 - 1, SH = [1.18, 1, 0.78, 0.56];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, dd = Math.sqrt(dx * dx + dy * dy); if (dd > r) continue;
        const lit = (-dx * 0.55 - dy * 0.65) / r * 0.5 + 0.5 - dd / r * 0.25, sh = SH[Math.max(0, Math.min(3, Math.floor((1 - lit) * 3.2)))];
        const band = Math.sin((dy / r) * (3 + sd % 4) + Math.sin(dx / r * 2 + sd) * 1.3 + sd), k = band > 0.55 ? 2 : band > -0.15 ? 0 : 1, c = cs[k];
        const o = (y * N + x) * 4; im.data[o] = Math.min(255, c[0] * sh); im.data[o + 1] = Math.min(255, c[1] * sh); im.data[o + 2] = Math.min(255, c[2] * sh); im.data[o + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    },
    render: function () {
      const st = this.game.state; if (!st) return;
      const all = I.dungeon.destinations(st), q = $('astro-search').value.trim().toLowerCase(), dest = all.filter((d) => !q || d.name.toLowerCase().indexOf(q) >= 0), L = this.list; L.innerHTML = '';
      $('astro-count').textContent = all.length ? all.length + ' dimension' + (all.length > 1 ? 's' : '') + ' connue' + (all.length > 1 ? 's' : '') : '';
      this.dest = dest;
      if (!dest.length) { const p = document.createElement('div'); p.className = 'astro-empty'; p.textContent = all.length ? 'Aucune dimension ne correspond.' : 'Tu n’as encore visité aucune dimension. Entre par le bouton rouge, puis reviens ici.'; L.appendChild(p); }
      if (!dest.some((d) => d.seed === this.sel)) this.sel = dest.length ? dest[0].seed : null;
      for (const d of dest) {
        const el = document.createElement('button'); el.className = 'astro-orb' + (d.seed === this.sel ? ' sel' : ''); el.dataset.seed = d.seed; el.type = 'button';
        const cvs = document.createElement('canvas'); this.planet(cvs, d, 16); el.appendChild(cvs);
        const tx = document.createElement('span'); tx.className = 'ot';
        const nm = document.createElement('b'); nm.textContent = d.name; tx.appendChild(nm);
        const pal = document.createElement('span'); pal.className = 'orb-pal';
        for (const c of d.pal) { const i = document.createElement('i'); i.style.background = css(rgb(c)); pal.appendChild(i); }
        const dots = document.createElement('span'); dots.className = 'orb-dots';
        for (const id of d.here) { const p = st.players[id]; if (!p) continue; const i = document.createElement('i'); i.style.background = I.avatar.mapColor(I.avatar.sanitize(p.av)); i.title = p.name || ''; dots.appendChild(i); }
        pal.appendChild(dots); tx.appendChild(pal); el.appendChild(tx); L.appendChild(el);
      }
      this.view();
    },
    select: function (seed) { this.sel = seed; this.note(''); Array.prototype.forEach.call(this.list.children, (el) => el.classList.toggle('sel', +el.dataset.seed === seed)); this.view(); },
    /** Panneau de droite : grande planète, nom, type, palette, joueurs présents, bouton Voyager. */
    view: function () {
      const st = this.game.state, d = (this.dest || []).find((x) => x.seed === this.sel), go = $('btn-astro-go');
      go.disabled = !d; $('astro-planet').style.visibility = d ? 'visible' : 'hidden';
      if (!d) { $('astro-name').textContent = ''; $('astro-type').textContent = ''; $('astro-pal').innerHTML = ''; $('astro-here').innerHTML = ''; return; }
      this.planet($('astro-planet'), d, 48);
      $('astro-name').textContent = d.name; { const ty = I.dimgen.describe(d.seed).name; $('astro-type').textContent = ty === d.name ? '' : ty; }
      $('astro-pal').innerHTML = d.pal.map((c) => '<i style="background:' + css(rgb(c)) + '"></i>').join('');
      $('astro-here').innerHTML = d.here.map((id) => { const p = st.players[id]; return p ? '<span><i style="background:' + I.avatar.mapColor(I.avatar.sanitize(p.av)) + '"></i>' + (p.name || 'Joueur').replace(/[<>&]/g, '') + '</span>' : ''; }).join('');
    },
    go: function (seed) {
      if (this.busy) return; this.busy = true; this.note('L’Astrolabe tourne…');
      I.Net.command({ t: 'astro', seed: seed }, (r) => {
        if (r && r.ok) { I.Menu.show('playing'); return; }
        this.busy = false; this.note(MSG[r && r.reason] || 'Impossible de voyager.', true);
      });
    },
    loop: function (now) {
      if (I.Menu.screen !== 'astro') { this.raf = 0; return; }
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt; this.draw();
      this.raf = requestAnimationFrame((n) => this.loop(n));
    },
    draw: function () {
      const cv = this.cv, box = cv.parentNode, w = box.clientWidth | 0, h = box.clientHeight | 0; if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const g = this.ctx, t = this.t; g.clearRect(0, 0, w, h);
      for (const s of this.stars) { g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / s.s + s.p)); g.fillStyle = '#e8e0ff'; g.fillRect(Math.round(s.x * w), Math.round(s.y * h), s.r, s.r); }
      g.globalAlpha = 1;
      const cx = w / 2, cy = h * 0.5, R = Math.min(w, h) * 0.62;
      g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { // trois anneaux d'or inclinés
        g.save(); g.translate(cx, cy); g.rotate(t * (0.07 + k * 0.05) * (k % 2 ? -1 : 1) + k * 1.05);
        g.strokeStyle = 'rgba(' + (k === 1 ? '255,225,130' : '240,190,70') + ',' + (0.2 - k * 0.04) + ')';
        g.beginPath(); g.ellipse(0, 0, R * (1 - k * 0.2), R * (0.32 + k * 0.17), 0, 0, 6.2832); g.stroke();
        const a = t * (0.5 + k * 0.2); g.fillStyle = 'rgba(255,240,170,.8)'; g.fillRect(Math.cos(a) * R * (1 - k * 0.2) - 2, Math.sin(a) * R * (0.32 + k * 0.17) - 2, 4, 4);
        g.restore();
      }
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5); gr.addColorStop(0, 'rgba(120,70,220,.28)'); gr.addColorStop(1, 'rgba(120,70,220,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    },
  };
  I.AstroUI = AstroUI;
})((window.Iles = window.Iles || {}));
