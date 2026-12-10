/*
 * Grande carte (touche M) : plein écran, déplaçable (glisser à la souris, ZQSD / flèches), zoomable (molette, + / -),
 * Espace pour se recentrer sur soi. Même source que la mini-map : seules les cases explorées sont visibles. Ne modifie jamais l'état du jeu.
 */
(function (I) {
  const $ = function (id) { return document.getElementById(id); };
  const ZOOMS = [2, 3, 4, 6, 8, 12, 16, 24, 32];
  const OUTSIDE = [10, 11, 18];

  const BigMap = {
    cx: 0, cy: 0, zi: 4, dirty: true, acc: 0, drag: null, mouse: null,
    init: function (game, S, app) {
      this.game = game; this.S = S; this.app = app;
      this.cv = $('map-cv'); this.g = this.cv.getContext('2d');
      this.buf = document.createElement('canvas'); this.bg = this.buf.getContext('2d');
      const cv = this.cv, self = this;
      cv.addEventListener('mousedown', function (e) { if (e.button === 0 || e.button === 1) { self.drag = { x: e.clientX, y: e.clientY }; cv.style.cursor = 'grabbing'; e.preventDefault(); } });
      window.addEventListener('mouseup', function () { if (self.drag) { self.drag = null; cv.style.cursor = 'grab'; } });
      window.addEventListener('mousemove', function (e) {
        if (I.Menu.screen !== 'map') return;
        if (self.drag) { const z = self.z(); self.cx -= (e.clientX - self.drag.x) / z; self.cy -= (e.clientY - self.drag.y) / z; self.drag = { x: e.clientX, y: e.clientY }; self.clamp(); self.dirty = true; }
        self.mouse = { x: e.clientX, y: e.clientY }; self.updateCoords();
      });
      // doigts : un doigt fait glisser la carte, deux doigts zooment (pincer)
      const ptr = {}; let pinch = 0; cv.style.touchAction = 'none';
      const n2 = function () { const k = Object.keys(ptr); return k.length === 2 ? [ptr[k[0]], ptr[k[1]]] : null; };
      cv.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* suivi quand même */ } const t = n2(); pinch = t ? Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) : 0; });
      cv.addEventListener('pointermove', function (e) {
        const p = ptr[e.pointerId]; if (!p || e.pointerType !== 'touch') return;
        const t = n2();
        if (!t) { const z = self.z(); self.cx -= (e.clientX - p.x) / z; self.cy -= (e.clientY - p.y) / z; self.clamp(); self.dirty = true; }
        p.x = e.clientX; p.y = e.clientY;
        if (t) { const d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y), mx = (t[0].x + t[1].x) / 2, my = (t[0].y + t[1].y) / 2; if (pinch > 0 && d > pinch * 1.3) { self.zoom(1, mx, my); pinch = d; } else if (pinch > 0 && d < pinch / 1.3) { self.zoom(-1, mx, my); pinch = d; } }
        e.preventDefault();
      });
      const endP = function (e) { delete ptr[e.pointerId]; pinch = 0; };
      cv.addEventListener('pointerup', endP); cv.addEventListener('pointercancel', endP);
      cv.addEventListener('wheel', function (e) { e.preventDefault(); self.zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      $('map-center').addEventListener('click', function () { self.center(); });
      $('map-zin').addEventListener('click', function () { self.zoom(1); });
      $('map-zout').addEventListener('click', function () { self.zoom(-1); });
      $('map-close').addEventListener('click', function () { I.Menu.show('playing'); });
      window.addEventListener('resize', function () { if (I.Menu.screen === 'map') { self.fit(); self.dirty = true; } });
    },
    z: function () { return ZOOMS[this.zi]; },
    fit: function () { this.cv.width = window.innerWidth; this.cv.height = window.innerHeight; },
    open: function () {
      this.fit();
      const w = this.game.state.world;
      if (this.sized !== w) { // première ouverture dans ce monde : zoom qui fait tenir tout le monde à l'écran (ou ×8 en dimension)
        this.sized = w; const fitZ = w.chunked ? 8 : Math.min(this.cv.width / w.W, this.cv.height / w.H); let zi = 0;
        while (zi + 1 < ZOOMS.length && ZOOMS[zi + 1] <= fitZ) zi++; this.zi = zi;
      }
      this.center(); this.cv.style.cursor = 'grab'; this.dirty = true; this.acc = 1;
    },
    center: function () {
      const p = this.game.local; if (!p) return;
      this.cx = p.x / 16; this.cy = (p.y - 1) / 16; this.clamp(); this.dirty = true;
    },
    clamp: function () {
      const w = this.game.state.world;
      if (w.chunked) { // dimensions : le joueur est vers la case 32768 ; on borne à ±4000 cases AUTOUR de lui (et non autour de 0)
        const p = this.game.local, bx = p ? p.x / 16 : 0, by = p ? p.y / 16 : 0;
        this.cx = Math.max(bx - 4000, Math.min(bx + 4000, this.cx)); this.cy = Math.max(by - 4000, Math.min(by + 4000, this.cy));
      }
      else { this.cx = Math.max(0, Math.min(w.W, this.cx)); this.cy = Math.max(0, Math.min(w.H, this.cy)); }
    },
    zoom: function (dir, mx, my) {
      const ni = Math.max(0, Math.min(ZOOMS.length - 1, this.zi + dir)); if (ni === this.zi) return;
      const W = this.cv.width, H = this.cv.height, ax = mx === undefined ? W / 2 : mx, ay = my === undefined ? H / 2 : my, z0 = this.z();
      const tx = this.cx + (ax - W / 2) / z0, ty = this.cy + (ay - H / 2) / z0; // case sous le curseur : elle reste sous le curseur
      this.zi = ni; const z1 = this.z();
      this.cx = tx - (ax - W / 2) / z1; this.cy = ty - (ay - H / 2) / z1; this.clamp(); this.dirty = true; this.updateCoords();
    },
    updateCoords: function () {
      const el = $('map-coords'), m = this.mouse; if (!el) return;
      const z = this.z(), W = this.cv.width, H = this.cv.height;
      const tx = m ? Math.floor(this.cx + (m.x - W / 2) / z) : null, ty = m ? Math.floor(this.cy + (m.y - H / 2) / z) : null;
      el.textContent = (m ? 'Case ' + tx + ' , ' + ty + ' · ' : '') + 'zoom ×' + z;
    },
    update: function (dt, input) {
      const dk = function (a) { return a.some(function (k) { return input.isDown(k); }); };
      const mx = (dk(['KeyD', 'ArrowRight']) ? 1 : 0) - (dk(['KeyA', 'KeyQ', 'ArrowLeft']) ? 1 : 0), my = (dk(['KeyS', 'ArrowDown']) ? 1 : 0) - (dk(['KeyW', 'KeyZ', 'ArrowUp']) ? 1 : 0);
      if (mx || my) { const sp = 520 / this.z() * (input.isDown('ShiftLeft') ? 2 : 1); this.cx += mx * sp * dt; this.cy += my * sp * dt; this.clamp(); this.dirty = true; }
      if (input.pressed('Space')) this.center();
      if (input.pressed('Equal') || input.pressed('NumpadAdd')) this.zoom(1);
      if (input.pressed('Minus') || input.pressed('NumpadSubtract') || input.pressed('Digit6')) this.zoom(-1); // Digit6 = la touche « - » d'un clavier AZERTY
      this.acc += dt;
      if (!this.dirty && this.acc < 0.25) return; // la carte bouge peu : on redessine ~4 fois par seconde (joueurs)
      this.acc = 0; this.dirty = false;
      this.draw();
    },
    draw: function () {
      const st = this.game.state, me = this.game.local; if (!st || !me) return;
      const w = st.world, X = I.explore, M = I.Minimap, z = this.z(), W = this.cv.width, H = this.cv.height, chunked = !!w.chunked, g = this.g;
      const x0 = Math.floor(this.cx - W / 2 / z) - 1, y0 = Math.floor(this.cy - H / 2 / z) - 1, nx = Math.ceil(W / z) + 3, ny = Math.ceil(H / z) + 3;
      if (this.buf.width !== nx || this.buf.height !== ny) { this.buf.width = nx; this.buf.height = ny; this.img = this.bg.createImageData(nx, ny); }
      const d = this.img.data;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const tx = x0 + i, ty = y0 + j, o = (j * nx + i) * 4;
        const c = !chunked && (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) ? OUTSIDE : M.tileColor(w, X, tx, ty, chunked || !!w.tinted);
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
      this.bg.putImageData(this.img, 0, 0);
      g.imageSmoothingEnabled = false; g.fillStyle = '#0a0b12'; g.fillRect(0, 0, W, H);
      const ox = Math.round(W / 2 - (this.cx - x0) * z), oy = Math.round(H / 2 - (this.cy - y0) * z);
      g.drawImage(this.buf, ox, oy, nx * z, ny * z);
      const sx = function (tx) { return Math.round(W / 2 + (tx - this.cx) * z); }.bind(this), sy = function (ty) { return Math.round(H / 2 + (ty - this.cy) * z); }.bind(this);
      // quadrillage léger tous les 16 cases quand on est assez près
      if (z >= 8) {
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.beginPath();
        for (let t = Math.ceil(x0 / 16) * 16; t < x0 + nx; t += 16) { g.moveTo(sx(t) + .5, 0); g.lineTo(sx(t) + .5, H); }
        for (let t = Math.ceil(y0 / 16) * 16; t < y0 + ny; t += 16) { g.moveTo(0, sy(t) + .5); g.lineTo(W, sy(t) + .5); }
        g.stroke();
      }
      // arbres, rochers, minerais, constructions (cases connues)
      const sz = Math.max(1, Math.round(z * 0.6)), off = Math.round((z - sz) / 2);
      for (const ob of w.objectsIn(x0 * 16, y0 * 16, (x0 + nx) * 16, (y0 + ny) * 16 + 16)) {
        if (w.isDepleted && w.isDepleted(ob) && !ob.structure) continue;
        const col = M.objColor(ob); if (!col) continue;
        const tx = ob.structure ? ob.tx : Math.floor(ob.x / 16), ty = ob.structure ? ob.ty : Math.floor((ob.y - 1) / 16);
        if (!X.known(w, tx, ty)) continue;
        g.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')'; g.fillRect(sx(tx) + off, sy(ty) + off, sz, sz);
      }
      // portails
      for (const ob of w.objectsIn(x0 * 16 - 64, y0 * 16 - 64, (x0 + nx) * 16 + 64, (y0 + ny) * 16 + 64)) {
        if (ob.type.indexOf('portal') < 0) continue;
        const tx = Math.floor(ob.x / 16), ty = Math.floor((ob.y - 1) / 16); if (!X.known(w, tx, ty)) continue;
        const r = Math.max(5, Math.round(z * 0.7)), px = sx(tx) + z / 2, py = sy(ty) + z / 2;
        g.fillStyle = '#7ae8ff'; g.fillRect(px - r, py - r, r * 2, r * 2); g.fillStyle = '#fff'; g.fillRect(px - r / 2, py - r / 2, r, r);
      }
      // noms des îles découvertes (carte de l'archipel)
      if (!chunked && !w.lobby && !w.house && !w.dungeon && w.swim && z >= 3) {
        g.font = 'bold ' + Math.max(10, Math.min(15, Math.round(z * 1.6))) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const d of I.islandsOf(me)) {
          const bl = I.islandBlob(d), px = sx(bl.cx), py = sy(bl.cy);
          if (px < -80 || py < -20 || px > W + 80 || py > H + 20) continue;
          g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,30,.85)'; g.strokeText(d.name, px, py); g.fillStyle = '#fff3c4'; g.fillText(d.name, px, py);
        }
        g.textAlign = 'start'; g.textBaseline = 'alphabetic';
      }
      // joueurs : tête de l'avatar dans un anneau de la couleur de la tunique
      for (const id of Object.keys(st.players).sort()) { const q = st.players[id]; if (I.here(st, q) && q !== me) this.drawPlayer(q, sx(q.x / 16), sy((q.y - 1) / 16), false); }
      this.drawPlayer(me, sx(me.x / 16), sy((me.y - 1) / 16), true);
      $('map-name').textContent = w.dungeon ? 'Donjon' : w.chunked ? w.D.name : w.lobby ? 'Lobby' : 'L’île';
    },
    drawPlayer: function (q, x, y, local) {
      const g = this.g, av = I.avatar.sanitize(q.av), col = I.avatar.mapColor(av), r = local ? 16 : 14, W = this.cv.width, H = this.cv.height, m = r + 4;
      let edge = false;
      if (x < m) { x = m; edge = true; } if (y < m + 56) { y = m + 56; edge = true; } if (x > W - m) { x = W - m; edge = true; } if (y > H - m - 40) { y = H - m - 40; edge = true; }
      g.fillStyle = '#000000b0'; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
      g.strokeStyle = col; g.lineWidth = local ? 4 : 3; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke();
      if (local) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r + 3, 0, 6.2832); g.stroke(); }
      const e = this.S.avatarSet(av).down[0];
      g.save(); g.beginPath(); g.arc(x, y, r - 2, 0, 6.2832); g.clip(); g.drawImage(e.c, 2, 2, 12, 9, x - r + 1, y - r + 4, r * 2 - 2, (r * 2 - 2) * 0.75); g.restore();
      if (edge) { g.fillStyle = col; g.fillRect(x - 2, y - 2, 4, 4); }
    },
  };
  I.BigMap = BigMap;
})((window.Iles = window.Iles || {}));
