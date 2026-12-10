/*
 * CAMÉRA DE CINÉMA de la nouvelle histoire.
 *  - Scènes jouées SUR le monde (sans fond plein) : la caméra quitte le joueur et va vers une cible (le joueur, Gabin, l'Ombre, le portail, l'établi, la paille…),
 *    zoome (zoom CSS sur les canvas du jeu, centré sur la cible), dérive lentement (drift) ou tremble. Une directive par réplique.
 *  - Scènes à FOND PLEIN (souvenir, Dieu, possession, destruction…) : même idée sur le canvas du décor (#story-bg), centrée sur un point (fx, fy) de 0 à 1.
 *  - fx : effets d'écran de courte durée (« eyes » = les yeux qui s'ouvrent, « flare », « dim », « pulse »).
 * Directive : { at, dx, dy, z, drift, shake, hold, fx, spd }   (z = zoom ≥ 1 ; drift = zoom gagné par seconde, négatif = on recule ; shake = secousse à l'entrée,
 * hold = secousse maintenue ; spd = vitesse de la caméra). Pour un fond plein : { fx, fy, z, drift, shake }. La dernière directive reste valable pour les répliques suivantes.
 */
(function (I) {
  const TS = I.config.TILE;
  const D = function (at, z, o) { return Object.assign({ at: at, z: z }, o || {}); };
  const B = function (fx, fy, z, o) { return Object.assign({ fx: fx, fy: fy, z: z }, o || {}); };

  // ---------- scènes sur le monde ----------
  const LIVE = {
    saga_wake: [D('me', 2.4, { drift: -0.12, fx: 'eyes', spd: 2 }), D('me', 1.9, { drift: -0.06 }), D('gabin', 1.8, { drift: 0.05 })],
    saga_wake_a: [D('mid', 1.6, { drift: 0.03 })],
    saga_wake_b: [D('gabin', 1.7, { drift: 0.04 })],
    saga_wake_c: [D('gabin', 2.0, { drift: 0.05, fx: 'pulse' })],
    saga_flash_b: [D('me', 1.9, { drift: 0.04 }), D('me', 1.2, { drift: -0.1 })],
    saga_acte1: [D('me', 1.0), D('gabin', 1.6, { drift: 0.03 })],
    saga_village_a: [D('gabin', 1.5, { drift: 0.04 })],
    saga_village_b: [D('gabin', 1.5, { drift: 0.04 }), D('bench', 1.8, { drift: 0.05 }), D('gabin', 1.6), D('me', 1.5), D('portal', 1.7, { drift: 0.05 }), D('mid', 1.4)],
    saga_portail: [D('portal', 1.7, { drift: 0.12, hold: 1.2, fx: 'flare' }), D('gabin', 1.4, { drift: 0.03 })],
    saga_bouton: [D('portal', 1.25, { drift: 0.05 }), D('me', 1.6, { drift: 0.04 })],
    saga_ombre_a: [D('me', 1.1, { drift: 0.05, fx: 'dim' }), D('ombre', 1.8, { drift: 0.06, shake: 1.2 }), D('me', 2.0, { shake: 2.4 })],
    saga_ombre_b: [D('gabin', 2.2, { shake: 3, hold: 1 }), D('me', 1.0), D('me', 1.9, { drift: 0.05, shake: 2 }), D('portal', 1.5, { drift: 0.08 })],
    saga_main: [D('me', 1.0), D('bench', 1.4, { drift: 0.04 }), D('portal', 1.4, { drift: 0.04 }), D('me', 1.2, { drift: -0.03 })],
    saga_boss_in: [D('ombre', 1.5, { drift: 0.05, hold: 0.6 }), D('gabin', 1.8, { drift: 0.04 }), D('ombre', 1.7, { drift: 0.07, shake: 1.5 })],
    saga_boss_hit: [D('ombre', 1.9, { shake: 3.4 })],
    saga_ruines: [D('me', 1.0), D('me', 1.9, { drift: 0.05 })],
    saga_reveil: [D('me', 2.1, { drift: -0.1, fx: 'eyes' }), D('portal', 1.6, { drift: 0.06, fx: 'pulse' }), D('me', 1.8, { drift: 0.03 })],
  };

  // ---------- scènes à fond plein : centre (fx, fy) du zoom sur le décor 320×180 ----------
  const BG = {
    saga_flash: [B(.5, .62, 1.05, { drift: 0.04 }), B(.5, .6, 1.5, { drift: 0.04 }), B(.4, .78, 1.55), B(.5, .6, 1.7, { drift: 0.04 }), B(.5, .6, 1.2, { drift: -0.1 })],
    saga_dieu: [B(.66, .5, 1.2, { drift: 0.06 }), B(.5, .5, 1.05, { drift: 0.06 }), B(.5, .3, 1.5, { drift: 0.04 }), B(.66, .5, 1.3, { drift: 0.04 })],
    saga_possede: [B(.5, .55, 1.0, { drift: 0.05 }), B(.5, .72, 1.5, { drift: 0.05 }), B(.5, .7, 1.7, { drift: 0.03 }), B(.5, .55, 1.4, { shake: 4 }), B(.5, .55, 1.6, { hold: 1 }), B(.5, .72, 1.8, { drift: 0.03 }), B(.5, .7, 1.7), B(.5, .7, 1.6), B(.5, .65, 1.9, { drift: 0.1 })],
    saga_destruction: [B(.6, .3, 1.3, { drift: 0.06 }), B(.4, .7, 1.2, { drift: 0.04 }), B(.3, .62, 1.55, { shake: 3, hold: 0.6 }), B(.6, .72, 1.4, { hold: 0.5 }), B(.82, .15, 1.7, { drift: 0.05 }), B(.5, .5, 1.0), B(.5, .08, 1.15, { drift: -0.04 })],
    saga_ch2: [B(.5, .5, 1.0), B(.35, .66, 1.3, { drift: 0.05 }), B(.55, .72, 1.65, { drift: 0.03 }), B(.82, .66, 1.45, { drift: 0.04 }), B(.5, .72, 1.5, { drift: 0.05 })],
    saga_amis: [B(.3, .7, 1.5, { drift: 0.03 }), B(.7, .7, 1.5, { drift: 0.03 }), B(.3, .7, 1.45), B(.5, .85, 1.8, { drift: 0.06 })],
    saga_reve: [B(.5, .6, 1.1, { drift: 0.06 }), B(.5, .55, 1.7, { drift: 0.03 }), B(.35, .6, 1.6), B(.5, .55, 1.7, { drift: 0.03 }), B(.5, .5, 1.5, { shake: 2 }), B(.5, .4, 1.9, { hold: 1.4 }), B(.5, .55, 1.6, { drift: 0.04 }), B(.5, .55, 1.2, { drift: 0.2 })],
    saga_cyber: [B(.5, .3, 1.15, { drift: 0.03 }), B(.5, .45, 1.1, { drift: 0.05 }), B(.5, .72, 1.3, { drift: 0.03 }), B(.5, .6, 1.6, { drift: 0.03 }), B(.4, .65, 1.5), B(.5, .6, 1.5), B(.5, .7, 1.4, { drift: 0.03 }), B(.5, .72, 1.8, { drift: 0.05 })],
    saga_fin: [B(.62, .55, 1.3, { drift: 0.04 }), B(.45, .62, 1.55, { drift: 0.03 }), B(.45, .62, 1.7), B(.45, .55, 1.9, { drift: 0.04 }), B(.5, .5, 1.1, { drift: 0.04 }), B(.5, .5, 1.0), B(.5, .5, 1.0)],
  };

  const Cine = {
    LIVE: LIVE, BG: BG, sx: 0, sy: 0, z: 1, cx: null, cy: null, w: 0, gz: 1, gfx: .5, gfy: .5, key: null, last: null, shown: 1, bgShown: 1, fxT: 0, dbg: {},
    directive: function (table, id, i) { const L = table[id]; return L ? L[Math.min(Math.max(0, i), L.length - 1)] : null; },

    /** Cible de la caméra en pixels du monde (null = le joueur). */
    target: function (game, at) {
      const s = game.state, p = game.local, w = s.world; if (!p) return null;
      const me = { x: p.x, y: p.y - 8 }, dim = p.dim || 'home';
      const actor = function (id) { const AV = I.actorView; if (AV && AV.list) for (const a of AV.list) if (a.id === id && a.dim === dim && a.vis) return { x: a.x, y: a.y - 14 }; return null; };
      const obj = function (type, id) {
        if (id && w.byId && w.byId.get(id)) { const o = w.byId.get(id); return { x: o.x, y: o.y - 6 }; }
        let best = null, bd = 1e9; const L = w.objects || [];
        for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.type !== type) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
        return best ? { x: best.x, y: best.y - 14 } : null;
      };
      let t = null;
      if (at === 'me') t = me;
      else if (at === 'gabin') { t = actor('gabin') || obj('npc_gabin', 'npc_gabin'); }
      else if (at === 'ombre') t = actor('ombre') || actor('gabin');
      else if (at === 'mid') { const g = actor('gabin') || obj('npc_gabin', 'npc_gabin'); t = g ? { x: (g.x + me.x) / 2, y: (g.y + me.y) / 2 } : null; }
      else if (at === 'portal') t = obj(w.lobby ? 'portal_ultimate' : 'portal');
      else if (at === 'bench') t = obj('workbench', 'sg_bench');
      else if (at === 'hay') t = obj('haybale', 'sg_hay1');
      return t || me;
    },

    /** Appelé à chaque image (main.js, après le suivi du joueur). */
    update: function (dt, game, cam, fx) {
      const c = I.StoryUI && I.StoryUI.cur, live = !!(c && !c.bg && LIVE[c.id] && c.i >= 0 && game.local && game.state);
      const bgc = !!(c && c.bg && BG[c.id] && c.i >= 0), key = c ? c.id + ':' + c.i : null, fresh = key !== this.key; this.key = key;
      this.w += ((live ? 1 : 0) - this.w) * Math.min(1, dt * (live ? 4 : 3));
      let zoomed = 1, ox = 50, oy = 50;
      if (live) {
        const d = this.directive(LIVE, c.id, c.i), tg = this.target(game, d.at), L = Math.max(0, c.t - c.lt0);
        if (this.cx === null || this.w < 0.02) { this.cx = cam.x + cam.w / 2; this.cy = cam.y + cam.h / 2; this.z = 1; }
        const k = 1 - Math.exp(-dt * (d.spd || 2.6));
        this.cx += (tg.x + (d.dx || 0) - this.cx) * k; this.cy += (tg.y + (d.dy || 0) - this.cy) * k;
        const zt = Math.max(1, d.z + (d.drift || 0) * Math.min(L, 8));
        this.z += (zt - this.z) * (1 - Math.exp(-dt * 2.2));
        if (fresh) { if (d.shake) this.kick(fx, d.shake); if (d.fx) this.flash(d.fx); }
        if (d.hold && fx) fx.shakeAmp = Math.max(fx.shakeAmp, d.hold);
        const ww = game.state.world.W * TS, wh = game.state.world.H * TS, nx = this.cx - cam.w / 2, ny = this.cy - cam.h / 2;
        cam.x += (nx - cam.x) * this.w; cam.y += (ny - cam.y) * this.w; cam.clamp(ww, wh);
        zoomed = 1 + (this.z - 1) * this.w;
        // le zoom est centré sur la cible : sa position à l'écran (en %)
        ox = Math.max(0, Math.min(100, (tg.x - cam.x) / cam.w * 100)); oy = Math.max(0, Math.min(100, (tg.y - cam.y) / cam.h * 100));
        this.dbg = { at: d.at, tx: tg.x, ty: tg.y, z: this.z };
      } else if (this.w < 0.02) { this.cx = null; this.z = 1; }
      this.applyWorld(zoomed, ox, oy);
      // fond plein : zoom sur le décor
      const bgEl = document.getElementById('story-bg');
      if (bgc) {
        const d = this.directive(BG, c.id, c.i), L = Math.max(0, c.t - c.lt0), zt = Math.max(1, d.z + (d.drift || 0) * Math.min(L, 8));
        if (this.last !== c.id) { this.last = c.id; this.gz = 1; this.gfx = d.fx; this.gfy = d.fy; }
        const k = 1 - Math.exp(-dt * 2.2); this.gz += (zt - this.gz) * k; this.gfx += (d.fx - this.gfx) * k; this.gfy += (d.fy - this.gfy) * k;
        if (fresh && d.shake) this.kick(fx, d.shake);
        if (d.hold) this.shakeBg(bgEl, d.hold);
      } else { this.last = null; this.gz += (1 - this.gz) * Math.min(1, dt * 6); }
      if (bgEl) {
        if (Math.abs(this.gz - 1) > 0.004) { bgEl.style.transformOrigin = (this.gfx * 100).toFixed(1) + '% ' + (this.gfy * 100).toFixed(1) + '%'; bgEl.style.transform = 'scale(' + this.gz.toFixed(3) + ')'; this.bgShown = 1; }
        else if (this.bgShown) { bgEl.style.transform = ''; this.bgShown = 0; }
      }
    },
    kick: function (fx, a) { if (fx) fx.shakeAmp = Math.max(fx.shakeAmp, a); const bg = document.getElementById('story-bg'); if (bg && bg.offsetParent) this.shakeBg(bg, a); },
    shakeBg: function (bg, a) { // petite secousse du décor : on décale le canvas de quelques pixels (la transformation d'échelle reste)
      const x = (Math.random() - 0.5) * a * 3, y = (Math.random() - 0.5) * a * 3; bg.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px'; clearTimeout(this._sh); this._sh = setTimeout(function () { bg.style.translate = ''; }, 90);
    },
    applyWorld: function (z, ox, oy) {
      const cvs = document.querySelectorAll('#app > canvas');
      if (z > 1.004) { this.shown = 1; for (let i = 0; i < cvs.length; i++) { cvs[i].style.transformOrigin = ox.toFixed(1) + '% ' + oy.toFixed(1) + '%'; cvs[i].style.transform = 'scale(' + z.toFixed(3) + ')'; } }
      else if (this.shown) { this.shown = 0; for (let i = 0; i < cvs.length; i++) { cvs[i].style.transform = ''; cvs[i].style.transformOrigin = ''; } }
    },
    /** Effet d'écran court (superposé au jeu) : classe CSS temporaire sur #cine-fx. */
    flash: function (name) { const e = document.getElementById('cine-fx'); if (!e) return; e.className = ''; void e.offsetWidth; e.className = 'cfx-' + name; clearTimeout(this._ft); this._ft = setTimeout(function () { e.className = ''; }, 3200); },
    reset: function () { this.key = null; this.last = null; this.w = 0; this.z = 1; this.cx = null; this.gz = 1; this.applyWorld(1, 50, 50); const e = document.getElementById('cine-fx'); if (e) e.className = ''; const bg = document.getElementById('story-bg'); if (bg) { bg.style.transform = ''; bg.style.translate = ''; } },
  };
  I.Cine = Cine;
})((window.Iles = window.Iles || {}));
