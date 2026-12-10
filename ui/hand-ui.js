/* Écran de la Main de Dieu : on choisit type(s) de monde, couleurs, minerais et donjons de la prochaine dimension (ou « au hasard », ou le Monde de l'ombre). Logique : systems/hand.js. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const el = function (tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const item = function (id) { return I.ITEMS[id + '_ore'] ? id + '_ore' : id; };
  const DG = ['Aucun', 'Normal', 'Nombreux', 'Très nombreux'];
  const cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  const HandUI = {
    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app; this.sel = { types: [], pal: [], nat: false, ores: [], dg: 1 };
      const self = this;
      $('hand-go').addEventListener('click', function () { self.send('custom'); });
      $('hand-random').addEventListener('click', function () { self.send('random'); });
      $('hand-shadow').addEventListener('click', function () { self.send('shadow'); });
      $('hand-cyber').addEventListener('click', function () { self.send('cyber'); });
    },
    reset: function () { this.sel = { types: [], pal: [], nat: false, ores: [], dg: 1 }; },
    open: function () {
      const s = I.saga && I.saga.st(this.game.state), D = I.SAGA, late = !!s && D.STEPS.indexOf(s.step) >= D.STEPS.indexOf('god'), over = !!s && D.STEPS.indexOf(s.step) >= D.STEPS.indexOf('finale');
      $('hand-shadow').classList.toggle('hidden', !late); $('hand-shadow').textContent = over ? 'Le Monde de l’ombre (vide)' : 'Le Monde de l’ombre';
      $('hand-note').textContent = ''; this.render();
    },
    toggle: function (list, v, max) { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else { if (list.length >= max) list.shift(); list.push(v); } this.render(); },
    send: function (mode) {
      const s = this.sel, cmd = { t: 'hand', mode: mode, a: s.types[0] || '', b: s.types[1] || '', nat: s.nat, pal: s.pal, ores: s.ores, dg: s.dg };
      I.Net.command(cmd, (r) => {
        if (r && r.ok) { I.Menu.show('playing'); return; }
        $('hand-note').textContent = r && r.reason === 'lobby' ? 'La Main n’agit que depuis le lobby.' : 'La Main ne répond pas.'; $('hand-note').className = 'note err';
      });
    },
    render: function () {
      const T = $('hand-types'), C = $('hand-colors'), O = $('hand-ores'), G = $('hand-dg'), self = this, s = this.sel; [T, C, O, G].forEach(function (e) { e.textContent = ''; });
      const A = I.dimgen.ARCH;
      Object.keys(A).forEach(function (k) { const b = el('button', 'hand-opt' + (s.types.indexOf(k) >= 0 ? ' on' : ''), cap(A[k].n)); b.addEventListener('click', function () { self.toggle(s.types, k, 2); }); T.appendChild(b); });
      const nb = el('button', 'hand-opt' + (s.nat ? ' on' : ''), 'Couleurs naturelles'); nb.addEventListener('click', function () { s.nat = !s.nat; if (s.nat) s.pal = []; self.render(); }); C.appendChild(nb);
      I.COLORS.forEach(function (col, i) {
        const b = el('button', 'calc-sw' + (s.pal.indexOf(i + 1) >= 0 ? ' on' : '')); b.title = col.name; b.style.background = 'rgb(' + col.rgb.join(',') + ')';
        b.addEventListener('click', function () { s.nat = false; self.toggle(s.pal, i + 1, 3); }); C.appendChild(b);
      });
      I.calc.ORES.forEach(function (id) {
        const nm = I.ITEMS[item(id)].name, b = el('button', 'slot calc-ore' + (s.ores.indexOf(id) >= 0 ? ' on' : '')); b.title = nm;
        const im = el('img'); im.src = self.S.iconURL[item(id)]; im.alt = nm; b.appendChild(im); b.addEventListener('click', function () { self.toggle(s.ores, id, 3); }); O.appendChild(b);
      });
      DG.forEach(function (n, i) { const b = el('button', 'hand-opt' + (s.dg === i ? ' on' : ''), n); b.addEventListener('click', function () { s.dg = i; self.render(); }); G.appendChild(b); });
      const ty = s.types.map(function (k) { return A[k].n; }).join(' et '), cl = s.nat ? 'naturelles' : s.pal.map(function (c) { return I.COLORS[c - 1].name.toLowerCase(); }).join(' + '), os = s.ores.map(function (id) { return I.ITEMS[item(id)].name.toLowerCase(); }).join(', ');
      $('hand-state').textContent = 'Monde ' + (ty || 'au hasard') + ' · couleurs : ' + (cl || 'au hasard') + ' · minerais : ' + (os || 'au hasard') + ' · donjons : ' + DG[s.dg].toLowerCase() + '.';
    },
  };
  I.HandUI = HandUI;
})((window.Iles = window.Iles || {}));
