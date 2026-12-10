/*
 * NOUVELLE HISTOIRE : tableaux animés des scènes à fond plein (le souvenir, la Main de Dieu, la possession, la destruction, le chapitre 2, le rêve, la Cybercité, la fin).
 * Même principe que story-anim.js : les vrais avatars du jeu, des poses qui suivent la réplique en cours (c.i), tout en procédural dans le canvas 320×180.
 * La caméra (zoom/dérive) de chaque réplique est dans cine.js (table BG). Les scènes jouées sur le monde (sans fond plein) y ont aussi leur caméra.
 */
(function (I) {
  const A = I.StoryAnim, T = A.api, CH = I.STORY.CH, W = 320, H = 180;
  const actor = T.actor, ell = T.ell, glow = T.glow, rnd = T.rnd, clamp = T.clamp, ease = T.ease;
  const MITHRIL = { head: 'helmet_mithril', chest: 'chest_mithril', legs: 'legs_mithril', boots: 'boots_mithril' };
  const me = function () { const g = I.StoryUI && I.StoryUI.game; return g && g.local ? g.local.av : null; };
  const place = function (who, x, y) { const s = T.st()[who]; if (s) { s.x = x; s.y = y; } }; // position imposée (vol, lévitation)
  const PL = function (g, c, dt, tx, ty, o) { return actor(g, c, dt, 'joueur', tx, ty, Object.assign({ av: me() }, o)); };

  /** Feu noir (la Possession, la destruction) : langues sombres bordées de violet. */
  function darkFire(g, t, x, y, k, w) {
    glow(g, x, y - 14 * k, 34 * k, '120,40,200', 0.4 * k);
    for (let i = 0; i < 6; i++) {
      const f = Math.sin(t * 7 + i * 1.9) * 0.5 + 0.5, h = (10 + f * 10 + (i % 3) * 5) * k, xx = x - (w || 12) + i * ((w || 12) * 2 / 5);
      g.fillStyle = '#07030e'; g.beginPath(); g.moveTo(xx - 4, y); g.lineTo(xx + Math.sin(t * 5 + i) * 2, y - h); g.lineTo(xx + 4, y); g.fill();
      g.fillStyle = 'rgba(190,120,255,.8)'; g.fillRect((xx - 1 + Math.sin(t * 5 + i) * 2) | 0, (y - h) | 0, 1, 2);
    }
  }
  /** L'Ombre : la grande silhouette sans visage (même dessin que dans le monde, en grand). */
  function shadow(g, t, x, y, k, a) {
    if (a <= 0.02) return;
    g.save(); g.globalAlpha = a; const H0 = Math.round(80 * k);
    ell(g, x, y, 22 * k, 5 * k, 'rgba(10,6,24,.5)');
    for (let r = 0; r < H0; r++) {
      const u = r / Math.max(1, H0 - 1), w = Math.round((5 + 17 * Math.pow(u, 1.6) + Math.sin(t * 4 + r * 0.4) * (1 + 2 * u)) * k);
      g.fillStyle = u < 0.12 ? '#2a1f4a' : u > 0.8 ? '#150d28' : '#1c1336'; g.fillRect(x - w, y - H0 + r, w * 2, 1);
    }
    g.fillStyle = '#d8c6ff'; for (let q = 0; q < 8; q++) { const u = (t * 0.5 + q * 0.31) % 1; g.globalAlpha = a * 0.7 * (1 - u); g.fillRect((x - 14 * k + ((q * 9) % 28) * k) | 0, (y - u * H0) | 0, 2, 2); }
    g.restore();
  }
  const rain = function (g, t, n, a) { g.fillStyle = 'rgba(170,190,230,' + a.toFixed(2) + ')'; for (let i = 0; i < n; i++) { const x = (rnd(i + 3) * W + t * 40) % W, y = (rnd(i + 8) * H + t * 190 * (0.7 + rnd(i))) % H; g.fillRect(x | 0, y | 0, 1, 5); } };
  const mote = function (g, t, n, rgb, y0, y1, sp) { for (let i = 0; i < n; i++) { const ph = (t * (sp || 0.2) + rnd(i + 40)) % 1; g.fillStyle = 'rgba(' + rgb + ',' + (0.8 * Math.sin(ph * Math.PI)).toFixed(2) + ')'; g.fillRect((rnd(i + 41) * W + Math.sin(t + i) * 5) | 0, (y1 - ph * (y1 - y0)) | 0, 1 + (i % 2), 1 + (i % 2)); } };

  // ---------- le souvenir : la Galerie du Collectionneur ----------
  A.add('saga_flash', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    glow(g, 160, 96, 64, '255,230,170', 0.16 + 0.05 * Math.sin(t * 1.5));
    actor(g, c, dt, 'collec', 160, 112, { sc: 3, face: 'down', kneel: 0 });
    const nod = i === 2 ? Math.max(0, Math.sin(lt * 5)) * 0.12 : 0;
    actor(g, c, dt, 'gabin', 128, 142, { sc: 2, face: 'up', y0: 196, speed: 38, kneel: nod });
    PL(g, c, dt, 192, 142, { sc: 2, face: 'up', y0: 196, speed: 38, kneel: i === 2 ? nod * 0.6 : 0 });
    if (i >= 3) { // « le jour de l'envol de mes oiseaux » : les oiseaux s'échappent des cloches
      const k = i === 3 ? ease(lt / 1.2) : 1;
      for (let b = 0; b < 12; b++) {
        const ph = (lt * 0.35 + rnd(b + 5)) % 1, x0 = 40 + rnd(b) * 240, x = x0 + (rnd(b + 9) - 0.5) * 120 * ph, y = 100 - ph * 110 + Math.sin(lt * 6 + b) * 3;
        g.globalAlpha = k * clamp(1.4 - ph, 0, 1); g.fillStyle = ['#ff7a5a', '#ffd24a', '#6fd0ff', '#b98aff'][b % 4];
        const fl = Math.sin(lt * 14 + b * 2) > 0 ? 2 : -2; g.fillRect(x | 0, y | 0, 3, 2); g.fillRect((x - 2) | 0, (y - fl / 2) | 0, 2, 1); g.fillRect((x + 3) | 0, (y - fl / 2) | 0, 2, 1);
      }
      g.globalAlpha = 1;
    }
    mote(g, t, 16, '255,240,200', 20, 120, 0.15);
  } });
  A.addCues('saga_flash', { 0: [['spirit', 0.3, 0.5]], 3: [['bell', 0.3, 0.5], ['whoosh', 0.8, 0.4]] });

  // ---------- la Main de Dieu sur le bouton : le grand portail s'ouvre ----------
  A.add('saga_dieu', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t, k = i === 0 ? ease(lt / 3.2) : 1;
    PL(g, c, dt, 184, 130, { sc: 2.4, face: 'right', kneel: i === 0 && lt < 1.6 ? 0.18 : 0 });
    // la Main : le bouton fond dans l'or
    const bx = 210, by = 89;
    if (i === 0) { for (let r = 0; r < 3; r++) { const ph = (lt * 0.7 + r / 3) % 1; g.globalAlpha = 0.7 * (1 - ph); g.strokeStyle = '#ffd870'; g.beginPath(); g.ellipse(bx, by + 8, 6 + ph * 70, 2 + ph * 14, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }
    glow(g, bx, by, 18 + 26 * k, '255,210,100', 0.35 + 0.35 * k);
    g.fillStyle = i === 0 && lt < 1.5 ? '#ff4050' : '#ffd24a'; g.fillRect(bx - 3, by - 2, 6, 4); g.fillStyle = '#fff6c0'; g.fillRect(bx - 4, by - 4, 3, 2);
    // le grand portail s'ouvre sans bruit
    const px = 110, py = 82, o = i === 0 ? Math.max(0, ease((lt - 1.2) / 2)) : 1;
    if (o > 0.01) {
      glow(g, px, py, 70 * o, '255,250,235', 0.55 * o);
      g.save(); g.beginPath(); g.ellipse(px, py, 20 * o, 36 * o, 0, 0, 7); g.clip(); g.fillStyle = '#fffdf2'; g.fillRect(px - 22, py - 38, 44, 76);
      for (let b = 0; b < 6; b++) { g.fillStyle = 'rgba(255,214,120,.35)'; g.fillRect(px - 20, (py - 34 + ((t * 20 + b * 14) % 70)) | 0, 40, 2); } g.restore();
      g.strokeStyle = '#ffd870'; g.lineWidth = 2; g.beginPath(); g.ellipse(px, py, 22 * o, 38 * o, 0, 0, 7); g.stroke(); g.lineWidth = 1;
    }
    if (i === 2) { // la voix de Gabin, tout au fond de la lumière
      const s = Math.sin(lt * 2.5) * 0.12; actor(g, c, dt, 'gabin', px, py + 18, { sc: 1.1, face: 'down', a: 0.32 + s, hold: true });
    } else if (T.st().gabin) actor(g, c, dt, 'gabin', px, py + 18, { sc: 1.1, face: 'down', a: 0, hold: true });
    if (i >= 1) mote(g, t, 14, '255,240,190', 30, 130, 0.12);
    if (i === 3) { for (let q = 0; q < 10; q++) { const ph = (lt * 0.6 + q / 10) % 1; g.fillStyle = 'rgba(255,214,110,' + (1 - ph).toFixed(2) + ')'; g.fillRect((bx - 3 + Math.sin(q * 4) * 8) | 0, (by - ph * 26) | 0, 1, 1); } }
  } });
  A.addCues('saga_dieu', { 0: [['hum', 0.2, 0.6], ['portalOpen', 1.4, 0.8]], 2: [['spirit', 0.3, 0.5]] });

  // ---------- la possession : « tue-moi » ----------
  A.add('saga_possede', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    if (i <= 1) shadow(g, t, 160, 128, 1, i === 0 ? clamp(1 - lt / 3.4, 0, 1) : 0);
    if (i === 0) for (let q = 0; q < 24; q++) { const ph = (lt * 0.5 + q / 24) % 1; g.fillStyle = 'rgba(210,190,255,' + (0.8 * (1 - ph)).toFixed(2) + ')'; g.fillRect((150 + rnd(q) * 22 - 4) | 0, (112 + ph * 40) | 0, 1, 2); } // la lumière retombe en pluie
    const poss = i >= 4;
    PL(g, c, dt, i >= 8 ? 76 : 88, 142, { sc: 2.3, face: 'right', a: i >= 1 ? 1 : 0, y0: 142, shake: i === 8 ? 0.6 : 0 });
    actor(g, c, dt, 'gabin', 160, 140, { sc: 2.5, face: 'down', kneel: i >= 3 ? 0 : 0.85, a: poss ? 0 : i >= 1 ? 1 : 0, shake: i === 2 ? 0.4 : 0 });
    if (poss) {
      const lift = Math.min(14, (i === 4 ? lt * 8 : 14)) + Math.sin(t * 2) * 1.5;
      place('gabinp', 160, 140 - lift);
      glow(g, 160, 112 - lift, 44, '150,60,220', 0.45 + 0.12 * Math.sin(t * 4));
      actor(g, c, dt, 'gabinp', 160, 140 - lift, { sc: 2.5, face: 'down', hold: true, shake: i === 5 ? 0.5 : 0.2 });
      for (let q = 0; q < 8; q++) { const a0 = q * 0.785 + t * 0.3, r = 14 + 40 * Math.min(1, (i - 4 + lt / 4) / 2); g.strokeStyle = 'rgba(12,4,22,.85)'; g.beginPath(); g.moveTo(160 + Math.cos(a0) * 8, 108 - lift + Math.sin(a0) * 8); g.lineTo(160 + Math.cos(a0 + 0.3 * Math.sin(t * 2 + q)) * r, 108 - lift + Math.sin(a0) * r * 0.7); g.stroke(); }
      darkFire(g, t, 160, 142, 0.9, 16);
    }
    if (i === 7 || i === 6) { g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 6); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  } });
  A.addCues('saga_possede', { 0: [['spirit', 0.2, 0.6]], 3: [['rumble', 0.1, 0.8], ['boom', 0.2, 0.6]], 5: [['hum', 0.2, 0.6]] });

  // ---------- la destruction de l'île ----------
  A.add('saga_destruction', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    // Gabin s'élève dans le ciel, enveloppé de feu noir, et file vers l'île
    if (i <= 4) {
      const k = i === 0 ? ease(lt / 3) : 1, gx = i === 0 ? 200 + 50 * k : i === 1 ? 250 + 20 * ease(lt / 3) : 290, gy = i === 0 ? 120 - 90 * k : 30 - (i === 1 ? 6 * ease(lt / 3) : 8), al = i >= 3 ? clamp(1 - lt / 3, 0, 1) * (i === 4 ? 0 : 1) : i === 2 ? 0.8 : 1;
      if (i === 4) { const u = ease(lt / 3.5); g.globalAlpha = 1 - u; glow(g, 290 + 40 * u, 28 - 24 * u, 22 - 12 * u, '190,120,255', 0.8); g.fillStyle = '#e8d8ff'; g.fillRect((300 + 40 * u) | 0, (24 - 22 * u) | 0, 2, 2); g.globalAlpha = 1; }
      else {
        const sc = clamp(2.2 - (i >= 1 ? 1 : k) * 1.2, 0.7, 2.2);
        place('gabinp', gx, gy); g.globalAlpha = al; darkFire(g, t, gx, gy + 6, 0.9, 12); g.globalAlpha = 1;
        actor(g, c, dt, 'gabinp', gx, gy, { sc: sc, face: 'down', hold: true, a: al, shake: 0.3 });
      }
    }
    if (i >= 1 && i <= 4) { // le joueur court, trop tard
      const run = i === 1;
      PL(g, c, dt, i === 1 ? 210 : i === 2 ? 118 : i === 3 ? 100 : 96, i === 1 ? 150 : 152, { sc: 2.2, face: i >= 2 ? 'up' : 'right', speed: run ? 70 : 42, x0: 30, y0: 150 });
    }
    // la maison devient noire d'un souffle ; les champs brûlent
    if (i >= 2) { const k = i === 2 ? ease(lt / 2) : 1; g.fillStyle = 'rgba(2,1,6,' + (0.9 * k).toFixed(2) + ')'; g.fillRect(36, 92, 60, 38); g.beginPath(); g.moveTo(30, 94); g.lineTo(66, 70); g.lineTo(102, 94); g.fill(); darkFire(g, t, 66, 130, 0.5 + 0.6 * k, 28); darkFire(g, t, 40, 132, 0.4 * k + 0.1, 10); }
    if (i >= 3) { // le village hurle ; deux survivants sortent des flammes ; des arbres-torches
      const k = i === 3 ? ease(lt / 2) : 1;
      for (let q = 0; q < 5; q++) { const x = 170 + q * 22; g.fillStyle = '#07030e'; g.fillRect(x, 108, 14, 22); g.beginPath(); g.moveTo(x - 3, 110); g.lineTo(x + 7, 96); g.lineTo(x + 17, 110); g.fill(); darkFire(g, t + q, x + 7, 130, 0.55 * k, 6); }
      const wlk = i === 3 ? lt : 9;
      actor(g, c, dt, 'odile', 222, 146, { sc: 2, face: 'down', x0: 214, y0: 130, a: k, arm: MITHRIL, speed: 22 });
      actor(g, c, dt, 'gaspard', 250, 148, { sc: 2, face: 'down', x0: 258, y0: 130, a: k, arm: MITHRIL, speed: 22 });
      void wlk;
    }
    if (i >= 6) { const k = ease(lt / 3); rain(g, t, 90, 0.5 * k); g.fillStyle = 'rgba(30,50,90,' + (0.35 * k).toFixed(2) + ')'; g.fillRect(0, 0, W, H); } // la pluie arrive enfin
    if (i === 3) { g.globalAlpha = 0.2 + 0.12 * Math.sin(t * 12); g.fillStyle = '#ff5a20'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  } });
  A.addCues('saga_destruction', { 0: [['rumble', 0.2, 0.8], ['whoosh', 1.4, 0.6]], 2: [['boom', 0.6, 0.8], ['crackle', 0.6, 0.7]], 3: [['hurt', 0.3, 0.5], ['crackle', 0.3, 0.6]], 4: [['whoosh', 0.2, 0.7]], 6: [['splash', 0.3, 0.5]] });

  // ---------- chapitre 2 : les cendres, les deux voisins ----------
  const sprouts = function (g, t, k) { g.fillStyle = '#4ea85a'; for (let q = 0; q < 46; q++) { const x = (rnd(q + 90) * W) | 0, h = Math.max(0, Math.round((2 + rnd(q + 91) * 4) * k - (rnd(q + 92) < 0.4 ? 1 : 0))); if (h) g.fillRect(x, 132 + ((rnd(q + 93) * 40) | 0) - h, 1, h); } };
  const portalVines = function (g, t, x, y, glowk) {
    g.fillStyle = '#2a2a32'; g.fillRect(x - 18, y - 40, 7, 42); g.fillRect(x + 11, y - 40, 7, 42); ell(g, x, y - 40, 19, 9, '#2a2a32'); ell(g, x, y - 40, 11, 5, '#0a0a12');
    g.fillStyle = '#3f8a4a'; for (let q = 0; q < 26; q++) { const yy = y - 44 + (q * 5) % 44; g.fillRect((x - 18 + (q % 2) * 29 + Math.sin(t * 0.8 + q) * 1) | 0, yy, 2, 4 + (q % 3)); }
    if (glowk > 0) glow(g, x, y - 22, 26, '90,190,255', glowk * (0.5 + 0.3 * Math.sin(t * 3)));
  };
  A.add('saga_ch2', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    if (i >= 1) { const k = i === 1 ? ease(lt / 3) : 1; sprouts(g, t, k); g.globalAlpha = 0.18 * k; g.fillStyle = '#ffe9a0'; g.beginPath(); g.moveTo(240, 0); g.lineTo(290, 0); g.lineTo(190, 130); g.lineTo(130, 130); g.fill(); g.globalAlpha = 1; }
    portalVines(g, t, 268, 130, i >= 3 ? 0.35 : 0);
    if (i >= 2) {
      const dx = i === 2 ? lt : 9;
      actor(g, c, dt, 'odile', 124, 144, { sc: 2.2, face: i >= 3 ? 'right' : 'down', x0: 155, y0: 124, arm: MITHRIL, speed: 26 });
      actor(g, c, dt, 'gaspard', 198, 146, { sc: 2.2, face: i >= 3 ? 'right' : 'down', x0: 160, y0: 124, arm: MITHRIL, speed: 26 });
      if (i === 2 && dx > 1.2) for (let q = 0; q < 6; q++) { const ph = (lt * 0.8 + q / 6) % 1; g.fillStyle = 'rgba(200,225,255,' + (0.9 * (1 - ph)).toFixed(2) + ')'; g.fillRect((120 + q * 15) | 0, (118 - ph * 12) | 0, 1, 1); } // éclats de mithril
    }
    if (i >= 4) PL(g, c, dt, 160, 166, { sc: 2.4, face: 'up', y0: 190, speed: 30 });
    else if (i === 3) { /* le portail : deux lianes qui se resserrent */ }
  } });
  A.addCues('saga_ch2', { 1: [['splash', 0.3, 0.3]], 2: [['clank', 0.6, 0.5]], 3: [['hum', 0.4, 0.4]] });

  A.add('saga_amis', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t, lie = i >= 3;
    sprouts(g, t, 1);
    g.fillStyle = '#8a6a2a'; if (lie) for (let q = 0; q < 22; q++) g.fillRect(138 + q * 2 + ((q * 7) % 3), 150 + (q % 3), 2, 1);
    ell(g, 160, 151, lie ? 28 : 0.1, 3, '#b08a38');
    actor(g, c, dt, 'odile', i >= 3 ? 70 : 112, 142, { sc: 2.3, face: i === 0 || i === 2 ? 'right' : 'down', arm: MITHRIL, a: i >= 3 ? 0.55 : 1, speed: 16 });
    actor(g, c, dt, 'gaspard', i >= 3 ? 250 : 212, 142, { sc: 2.3, face: i === 1 ? 'left' : 'down', arm: MITHRIL, a: i >= 3 ? 0.55 : 1, speed: 16 });
    PL(g, c, dt, 160, lie ? 150 : 146, { sc: 2.3, face: lie ? 'down' : 'up', rot: lie ? -1.45 : 0, kneel: i === 2 ? 0.1 : 0 });
    if (i === 1) { g.fillStyle = '#ffcf6a'; glow(g, 160, 100, 40, '255,200,100', 0.18 + 0.05 * Math.sin(t * 2)); } // la lumière de la maison
    if (lie) { g.globalAlpha = 0.15 * ease(lt / 3); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  } });
  A.addCues('saga_amis', { 3: [['sleep', 0.5, 0.5]] });

  // ---------- le rêve : la femme ----------
  A.add('saga_reve', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t, av = CH.femme.av, glitch = i >= 4 && i <= 6, calm = i >= 7;
    PL(g, c, dt, 96, 142, { sc: 2.4, face: 'right', a: i >= 0 ? 1 : 0, shake: glitch ? 0.4 : 0 });
    const gx = glitch ? (Math.random() - 0.5) * 6 : 0;
    actor(g, c, dt, 'femme', calm || i >= 3 ? 196 : 188, 142, { sc: 2.4, face: 'left', av: av, x0: 340, y0: 142, speed: i === 0 ? 24 : 40, a: 0.9 + 0.1 * Math.sin(t * 4), shake: glitch ? 1.2 : 0 });
    if (i >= 1) glow(g, 190, 118, 40, '255,200,240', 0.22);
    if (glitch) { // l'autre voix : des bandes qui se décalent, du noir qui coule
      for (let q = 0; q < 9; q++) { const y = (rnd(q + (t * 9 | 0)) * H) | 0, h = 2 + (rnd(q + 3) * 8 | 0); g.fillStyle = q % 3 === 0 ? 'rgba(255,40,80,.35)' : q % 3 === 1 ? 'rgba(0,0,0,.55)' : 'rgba(80,240,255,.28)'; g.fillRect(((rnd(q + 9) * 60 + 120 + gx) | 0), y, 60 + ((rnd(q + 2) * 60) | 0), h); }
      if (i >= 6) { const a = i === 6 ? ease(lt / 1.4) : 0.6; actor(g, c, dt, 'gabinp', 260, 126, { sc: 3, face: 'left', a: 0.45 * a, hold: true }); g.globalAlpha = 0.4 * a; g.fillStyle = '#07030e'; g.fillRect(232, 90, 58, 52); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(8,2,16,' + (0.18 + 0.08 * Math.sin(t * 9)).toFixed(2) + ')'; g.fillRect(0, 0, W, H);
    } else if (T.st().gabinp) actor(g, c, dt, 'gabinp', 260, 126, { sc: 3, a: 0, hold: true });
    if (calm) { glow(g, 196, 120, 46, '255,230,250', 0.3 + 0.1 * Math.sin(t * 3)); }
  } });
  A.addCues('saga_reve', { 0: [['spirit', 0.3, 0.5]], 4: [['rumble', 0.1, 0.5]], 5: [['hum', 0.1, 0.6]], 6: [['spirit', 0.2, 0.7]] });

  // ---------- la Cybercité : la rencontre ----------
  A.add('saga_cyber', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    // les enseignes qui changent de couleur : un voile de néon qui tourne
    g.globalCompositeOperation = 'lighter'; const hue = (t * 40) % 360; g.fillStyle = 'hsla(' + hue.toFixed(0) + ',90%,55%,.10)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    // le pont de lumière
    const by = 150; g.fillStyle = 'rgba(10,8,24,.8)'; g.fillRect(0, by, W, 8); g.fillStyle = '#38e8ff'; g.fillRect(0, by, W, 1); g.fillStyle = '#ff4fc0'; g.fillRect(0, by + 7, W, 1);
    glow(g, 160, by, 130, '90,220,255', 0.12); for (let q = 0; q < 14; q++) { g.fillStyle = 'rgba(56,232,255,' + (0.3 + 0.25 * Math.sin(t * 3 + q)).toFixed(2) + ')'; g.fillRect(q * 24 + 2, by - 5, 2, 5); }
    // vaisseaux silencieux
    for (let q = 0; q < 3; q++) { const x = ((t * (26 + q * 12) + q * 110) % (W + 60)) - 30, y = 36 + q * 22; g.fillStyle = 'rgba(120,240,255,.3)'; g.fillRect(x - 18, y, 18, 1); g.fillStyle = '#eaf8ff'; g.fillRect(x, y - 1, 7, 3); g.fillStyle = '#ff4fc0'; g.fillRect(x + 5, y, 2, 1); }
    // la femme (silhouette d'abord, puis elle-même) et le joueur
    if (i >= 2) {
      const sil = i === 2, tx = i >= 7 ? 198 : i >= 6 ? 262 : 214;
      actor(g, c, dt, 'femme', tx, 144, { sc: 2.4, face: i >= 7 ? 'left' : i >= 6 ? 'right' : 'left', x0: 214, y0: 144, a: sil ? 0.6 : 1, speed: i >= 6 ? 14 : 20 });
      if (sil) { glow(g, 214, 122, 24, '255,120,220', 0.5 + 0.2 * Math.sin(t * 4)); }
    }
    if (i >= 3) PL(g, c, dt, i >= 7 ? 172 : i >= 6 ? 232 : 150, 144, { sc: 2.4, face: i >= 7 ? 'right' : 'right', x0: -20, y0: 144, speed: i >= 6 ? 14 : 36 });
    if (i >= 7) { // le matin se lève sur le pont ; leurs mains se joignent
      const k = ease(lt / 3); g.globalAlpha = 0.45 * k; const gr = g.createLinearGradient(0, 70, 0, 160); gr.addColorStop(0, 'rgba(255,140,80,0)'); gr.addColorStop(1, 'rgba(255,190,110,.9)'); g.fillStyle = gr; g.fillRect(0, 70, W, 90); g.globalAlpha = 1;
      glow(g, 185, 130, 14 * k, '255,230,180', 0.8 * k);
      for (let q = 0; q < 5; q++) { const ph = (t * 0.45 + q / 5) % 1; T.heart(g, 185 + Math.sin(q * 3 + t) * 10, 118 - ph * 30, (1 - ph) * k); }
    }
  } });
  A.addCues('saga_cyber', { 0: [['hum', 0.2, 0.6]], 1: [['arrive', 0.4, 0.5]], 3: [['spirit', 0.3, 0.4]], 7: [['learn', 0.4, 0.5]] });

  // ---------- la fin du chapitre 2 : Gabin et la Main ----------
  const handIcon = function (g, t, x, y, k) { // la Main de Dieu, posée sur le bouton
    glow(g, x, y - 2, 20 * k, '255,214,110', 0.4 * k * (0.8 + 0.2 * Math.sin(t * 2)));
    g.fillStyle = '#e8b840'; g.fillRect(x - 4, y - 2, 8, 5); g.fillStyle = '#ffd870'; for (let q = 0; q < 4; q++) g.fillRect(x - 4 + q * 2, y - 6 + (q % 2 ? 1 : 0), 1, 4); g.fillRect(x + 3, y - 3, 3, 1);
  };
  const portalArch = function (g, t, x, y, k, rgb, stroke) {
    if (k <= 0.01) return; glow(g, x, y, 46 * k, rgb, 0.5 * k);
    g.save(); g.beginPath(); g.ellipse(x, y, 14 * k, 26 * k, 0, 0, 7); g.clip(); g.fillStyle = 'rgba(' + rgb + ',.8)'; g.fillRect(x - 16, y - 28, 32, 56);
    for (let q = 0; q < 5; q++) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - 14, (y - 24 + ((t * 18 + q * 11) % 50)) | 0, 28, 1); } g.restore();
    g.strokeStyle = stroke; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 15 * k, 27 * k, 0, 0, 7); g.stroke(); g.lineWidth = 1;
  };
  A.add('saga_fin', { draw: function (g, c, dt, lt) {
    const i = c.i, t = c.t;
    handIcon(g, t, 208, 89, 1);
    actor(g, c, dt, 'gabin', 176, 134, { sc: 2.4, face: i >= 3 ? 'left' : 'right', a: i >= 1 ? 1 : 0, x0: 176, y0: 134, speed: 10 });
    PL(g, c, dt, 124, 140, { sc: 2.4, face: 'right', y0: 140 });
    if (i === 2) { g.fillStyle = 'rgba(232,232,255,' + (0.3 + 0.2 * Math.sin(t * 5)).toFixed(2) + ')'; for (let q = 0; q < 5; q++) g.fillRect((188 + q * 3) | 0, (112 - ((t * 20 + q * 9) % 20)) | 0, 1, 1); }
    if (i === 3) { glow(g, 168, 116, 12, '255,255,255', 0.35 * ease(lt / 1.5)); } // ses yeux redeviennent les siens
    const k = i === 4 ? ease(lt / 2.2) : i > 4 ? 1 : 0;
    portalArch(g, t, 48, 96, k, '255,214,100', '#ffe27a'); portalArch(g, t, 272, 96, k, '235,244,255', '#ffffff');
  } });
  A.addCues('saga_fin', { 1: [['arrive', 0.3, 0.4]], 3: [['spirit', 0.3, 0.5]], 4: [['portalOpen', 0.2, 0.7], ['unlock', 1.1, 0.6]], 5: [['bell', 0.5, 0.5]] });
})((window.Iles = window.Iles || {}));
