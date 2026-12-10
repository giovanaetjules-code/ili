/* Écran du Calculateur de portail : une couleur et un minerai à choisir (chaque clic est envoyé tout de suite à l'hôte). Logique : systems/calc.js. */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const el = function (tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const item = function (id) { return I.ITEMS[id + '_ore'] ? id + '_ore' : id; }; // le charbon n'a pas d'objet « minerai » : on montre le charbon
  const CalcUI = {
    init: function (game, S, app) { this.game = game; this.S = S; this.app = app; this.sel = { c: 0, ore: '' }; },
    open: function () {
      const f = this.game.state.progress.flags.calc; this.sel = { c: f ? f.c | 0 : 0, ore: f ? f.ore || '' : '' };
      $('calc-note').textContent = ''; this.render();
    },
    send: function () {
      I.Net.command({ t: 'calc', c: this.sel.c, ore: this.sel.ore }, (r) => { $('calc-note').textContent = r && r.ok ? '' : 'Le calculateur ne répond pas (il faut être dans le lobby).'; $('calc-note').className = r && r.ok ? 'note' : 'note err'; });
      this.render();
    },
    render: function () {
      const C = $('calc-colors'), O = $('calc-ores'), self = this; C.textContent = ''; O.textContent = '';
      const sw = function (c, name, rgb) { const b = el('button', 'calc-sw' + (self.sel.c === c ? ' on' : '')); b.title = name; b.style.background = rgb || 'repeating-linear-gradient(45deg,#ccc,#ccc 4px,#999 4px,#999 8px)'; b.onclick = function () { self.sel.c = c; self.send(); }; C.appendChild(b); };
      sw(0, 'Aucune couleur', null); I.COLORS.forEach(function (col, i) { sw(i + 1, col.name, 'rgb(' + col.rgb.join(',') + ')'); });
      const ob = function (id, name) { const b = el('button', 'slot calc-ore' + (self.sel.ore === id ? ' on' : '')); b.title = name; if (id) { const im = el('img'); im.src = self.S.iconURL[item(id)]; im.alt = name; b.appendChild(im); } else b.textContent = '✕'; b.onclick = function () { self.sel.ore = id; self.send(); }; O.appendChild(b); };
      ob('', 'Aucun minerai'); I.calc.ORES.forEach(function (id) { ob(id, I.ITEMS[item(id)].name); });
      const cn = this.sel.c ? I.COLORS[this.sel.c - 1].name.toLowerCase() : null, on = this.sel.ore ? I.ITEMS[item(this.sel.ore)].name.toLowerCase() : null;
      $('calc-state').textContent = !cn && !on ? 'Aucun réglage : le portail tire au hasard.' : 'Prochaine dimension : plus de chances d’avoir ' + [cn && 'du ' + cn, on && 'du ' + on].filter(Boolean).join(' et ') + '.';
    },
  };
  I.CalcUI = CalcUI;
})((window.Iles = window.Iles || {}));
