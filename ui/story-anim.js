/*
 * HISTOIRE (animations) : tableaux animés dessinés derrière le texte des scènes clés (le père et l'enfant, la fin, le ponton, la plage).
 * Les personnages sont les vrais avatars du jeu, agrandis ; leurs poses suivent la réplique en cours (c.i) : marcher, trembler,
 * s'agenouiller, s'endormir… Tout est procédural (aucune image) et se dessine dans le canvas 320×180 du décor.
 *   I.StoryAnim.has(id) · bg(id) · draw(g, c, t, dt, S)    avec c = scène en cours (StoryUI.cur) : c.id, c.i (ligne), c.t, c.lt0, c.speaker, c.typed
 */
(function (I) {
  const D = I.STORY, CH = D.CH;
  const W = 320;
  const A = { id: null, S: null, st: {}, cache: {} };

  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function ell(g, x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

  // ---------- acteurs ----------
  function setOf(who, av, ar) { const k = (av ? who + JSON.stringify(av) : who) + (ar ? JSON.stringify(ar) : ''); return A.cache[k] || (A.cache[k] = A.S.avatarSet(av || CH[who].av, ar || null)); }
  /**
   * Un personnage (position lissée) : o = { face, sc, a (opacité), kneel 0..1, rot (rad), shake, speed (px/s), hold (pas de marche) }
   * Il marche (animation de pas) tant qu'il n'a pas rejoint (tx, ty).
   */
  function actor(g, c, dt, who, tx, ty, o) {
    o = o || {};
    let s = A.st[who];
    if (!s) s = A.st[who] = { x: o.x0 === undefined ? tx : o.x0, y: o.y0 === undefined ? ty : o.y0, k: o.kneel || 0, a: o.a === undefined ? 1 : o.a, r: o.rot || 0, f: 'down', z: o.sc || 2 };
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), step = Math.min(d, (o.speed || 46) * dt);
    let walking = false;
    if (d > 0.3 && !o.hold) { s.x += dx / d * step; s.y += dy / d * step; walking = step > 0; if (Math.abs(dx) > 0.5) s.f = dx < 0 ? 'left' : 'right'; }
    const k = Math.min(1, dt * 4);
    s.k += ((o.kneel || 0) - s.k) * k; s.a += ((o.a === undefined ? 1 : o.a) - s.a) * Math.min(1, dt * 3); s.r += ((o.rot || 0) - s.r) * k;
    const face = o.face && !walking ? o.face : walking ? s.f : (o.face || 'down');
    if (s.a < 0.02) return s;
    s.z += ((o.sc || 2) - s.z) * Math.min(1, dt * 2.5);
    const sc = s.z, set = setOf(who, o.av, o.arm), frame = walking ? [1, 0, 3, 2][Math.floor(c.t * 8) % 4] : 0, e = set[face][frame];
    const talk = c.speaker === who && !c.typed ? Math.abs(Math.sin(c.t * 11)) : 0, shake = o.shake ? Math.sin(c.t * 47) * o.shake : 0;
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = clamp(s.a, 0, 1);
    ell(g, s.x, s.y + 0.5, 7 * sc, 2 * sc, 'rgba(0,0,0,.28)');
    g.translate(Math.round(s.x + shake), Math.round(s.y - talk)); if (s.r) g.rotate(s.r);
    g.scale(sc, sc * (1 - 0.32 * s.k)); g.drawImage(e.c, -e.ax, -e.ay);
    g.restore();
    return s;
  }
  function paper(g, x, y, ang) { // le dessin de l'enfant : maison, ponton, étang
    g.save(); g.translate(x, y); g.rotate(ang || 0);
    g.fillStyle = '#f8f0d8'; g.fillRect(-6, -4, 12, 9); g.fillStyle = '#a8703c'; g.fillRect(-6, -4, 12, 1); g.fillRect(-6, 4, 12, 1);
    g.fillStyle = '#d06a5a'; g.fillRect(-4, -1, 4, 3); g.fillStyle = '#8a2a20'; g.fillRect(-5, -2, 6, 1); g.fillStyle = '#6fb0e8'; g.fillRect(1, 0, 4, 2);
    g.restore();
  }
  function notes(g, t, x, y, n, cols) { // notes de musique qui montent
    for (let i = 0; i < n; i++) {
      const ph = (t * 0.55 + i / n) % 1, nx = x + Math.sin(ph * 6 + i * 2) * 9 + (i - n / 2) * 6, ny = y - ph * 46;
      g.globalAlpha = clamp(Math.sin(ph * Math.PI) * 1.4, 0, 1); g.fillStyle = cols[i % cols.length];
      g.fillRect(nx | 0, ny | 0, 3, 2); g.fillRect((nx + 2) | 0, (ny - 5) | 0, 1, 6); g.fillRect((nx + 2) | 0, (ny - 5) | 0, 3, 1);
    }
    g.globalAlpha = 1;
  }
  function zzz(g, t, x, y) {
    g.font = 'bold 9px monospace'; g.fillStyle = '#f4f9ff';
    for (let i = 0; i < 3; i++) { const ph = (t * 0.4 + i / 3) % 1; g.globalAlpha = clamp(Math.sin(ph * Math.PI) * 1.5, 0, 1); g.fillText(i === 1 ? 'Z' : 'z', x + ph * 14 + i * 3, y - ph * 30); }
    g.globalAlpha = 1;
  }
  function heart(g, x, y, a) { g.globalAlpha = clamp(a, 0, 1); g.fillStyle = '#ff7090'; g.fillRect(x - 3, y - 2, 2, 2); g.fillRect(x + 1, y - 2, 2, 2); g.fillRect(x - 3, y, 6, 2); g.fillRect(x - 2, y + 2, 4, 1); g.fillRect(x - 1, y + 3, 2, 1); g.globalAlpha = 1; }


  // ---------- décors et accessoires communs (fin de l'histoire : toutes les scènes ont leur tableau) ----------
  function grad(g, a, b, y0, y1) { const gr = g.createLinearGradient(0, y0 || 0, 0, y1 || 180); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, y0 || 0, W, (y1 || 180) - (y0 || 0)); }
  function glow(g, x, y, r, rgb, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + clamp(a, 0, 1).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function starsBg(g, t, n, seed) { for (let i = 0; i < n; i++) { g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i)); g.fillStyle = '#fff'; g.fillRect((rnd(i + (seed || 0)) * W) | 0, (rnd(i + 77 + (seed || 0)) * 120) | 0, 1, 1); } g.globalAlpha = 1; }
  function fire(g, t, x, y, k) { // petit feu de camp ; k = 0..1 (taille)
    if (k <= 0.02) return;
    g.fillStyle = '#5e3a20'; g.fillRect(x - 9, y - 2, 18, 3); g.fillStyle = '#7a4e2c'; g.fillRect(x - 7, y - 4, 14, 2);
    glow(g, x, y - 8, 34 * k, '255,160,60', 0.45 * k);
    for (let i = 0; i < 5; i++) { const f = Math.sin(t * 9 + i * 2.1) * 0.5 + 0.5, h = (7 + f * 6 + (i === 2 ? 5 : 0)) * k; g.fillStyle = i % 2 ? '#ffd24a' : '#ff8a30'; g.fillRect((x - 6 + i * 3) | 0, (y - 4 - h) | 0, 3, h | 0); }
    sparks(g, t, x, y - 12, 4, '#ffc060');
  }
  function sparks(g, t, x, y, n, col) { g.fillStyle = col; for (let i = 0; i < n; i++) { const ph = (t * 0.7 + i / n) % 1; g.globalAlpha = 1 - ph; g.fillRect((x + Math.sin(i * 5 + t) * 6 * ph) | 0, (y - ph * 22) | 0, 1, 1); } g.globalAlpha = 1; }
  function steam(g, t, x, y) { g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const ph = (t * 0.5 + i / 3) % 1; g.globalAlpha = 0.55 * (1 - ph); g.fillRect((x + Math.sin(ph * 6 + i) * 3) | 0, (y - ph * 14) | 0, 2, 2); } g.globalAlpha = 1; }
  function pie(g, x, y, parts, taken) { ell(g, x, y, 8, 3.5, '#a8703c'); ell(g, x, y - 1, 7, 2.8, '#d9a050'); ell(g, x, y - 1.5, 4, 1.4, '#c0405a'); g.fillStyle = '#6e4624'; for (let i = 0; i < (parts || 6); i++) { if (i < (taken || 0)) continue; const a = i * Math.PI * 2 / (parts || 6); g.fillRect((x + Math.cos(a) * 3) | 0, (y - 1 + Math.sin(a) * 1.2) | 0, 1, 1); } }
  function forestBg(g, t) { // forêt de Verdanse : troncs lilas, herbe turquoise
    grad(g, '#241a46', '#5a4a96', 0, 110); starsBg(g, t, 26, 9);
    for (let i = 0; i < 12; i++) { const x = rnd(i + 3) * W, w = 8 + rnd(i + 4) * 8; g.fillStyle = i % 2 ? '#8a6ac0' : '#6e52a8'; g.fillRect(x | 0, 0, w | 0, 118); g.fillStyle = '#9a7ad0'; g.fillRect(x | 0, 0, 2, 118); g.fillStyle = '#3f9a8e'; ell(g, x + w / 2, 30 + rnd(i + 5) * 40, 18, 9, '#4cb6a4'); }
    g.fillStyle = '#2f8a80'; g.fillRect(0, 112, W, 68); g.fillStyle = '#48b8a4'; for (let i = 0; i < 70; i++) g.fillRect((rnd(i + 11) * W) | 0, (114 + rnd(i + 12) * 64) | 0, 2, 3);
  }
  function arch(g, t, x, y, open, lit, hum) { // l'arche de pierre ancienne : lierre, cinq encoches, ciel noir quand elle s'ouvre
    const cols = ['#d98a4a', '#8a5a30', '#9aa0b0', '#4fa8e8', '#ff6a3a'];
    g.fillStyle = '#10142a'; g.fillRect(x - 25, y - 38, 50, 40);
    if (open > 0) { g.save(); g.beginPath(); g.ellipse(x, y - 20, 24 * open, 34 * open, 0, 0, 7); g.clip(); g.fillStyle = '#000'; g.fillRect(x - 26, y - 56, 52, 60); starsBg(g, t, 24, 31); g.restore(); }
    g.fillStyle = '#7e7a8e'; g.fillRect(x - 28, y - 40, 8, 42); g.fillRect(x + 20, y - 40, 8, 42); ell(g, x, y - 38, 28, 12, '#7e7a8e'); ell(g, x, y - 38, 20, 7, open > 0 ? '#000' : '#10142a');
    g.fillStyle = '#a09cb2'; g.fillRect(x - 28, y - 40, 2, 42); g.fillRect(x + 20, y - 40, 2, 42);
    g.fillStyle = '#3f8a4a'; for (let i = 0; i < 14; i++) g.fillRect((x - 28 + rnd(i + 60) * 56) | 0, (y - 48 + rnd(i + 61) * 40) | 0, 2, 3 + (i % 3));
    for (let k = 0; k < 5; k++) { const nx = x - 18 + k * 9, ny = y - 30; g.fillStyle = '#2a2638'; g.fillRect(nx, ny, 5, 6); if (lit > k) { g.fillStyle = cols[k]; g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 5 + k); g.fillRect(nx + 1, ny + 1, 3, 4); g.globalAlpha = 1; glow(g, nx + 2, ny + 3, 9, '255,230,170', 0.3); } }
    if (hum) for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; g.globalAlpha = 0.5 * (1 - ph); g.strokeStyle = '#cfe0ff'; g.beginPath(); g.ellipse(x, y - 20, 26 + ph * 26, 36 + ph * 22, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
  }
  function duskBg(g, t) { grad(g, '#241c4a', '#a8607a', 0, 120); starsBg(g, t, 30, 5); g.fillStyle = '#1a2a2a'; g.fillRect(0, 118, W, 62); ell(g, 160, 120, 190, 22, '#223a30'); g.fillStyle = '#2d4a3a'; for (let i = 0; i < 40; i++) g.fillRect((rnd(i + 21) * W) | 0, (122 + rnd(i + 22) * 56) | 0, 2, 1); }
  function relicDot(g, t, x, y, col, k) { glow(g, x, y, 12 * (k || 1), col, 0.55); g.fillStyle = 'rgb(' + col + ')'; g.fillRect((x - 2) | 0, (y - 3) | 0, 4, 6); g.fillStyle = '#fff'; g.fillRect((x - 1) | 0, (y - 2) | 0, 1, 2); }
  function lightMan(g, t, x, y, col, a) { // silhouette de lumière (un gardien)
    g.globalAlpha = clamp(a, 0, 1) * (0.7 + 0.15 * Math.sin(t * 3 + x)); glow(g, x, y - 18, 26, col, 0.5);
    g.fillStyle = 'rgb(' + col + ')'; g.fillRect(x - 4, y - 18, 8, 16); g.fillRect(x - 5, y - 4, 10, 4); ell(g, x, y - 23, 4, 4.5, 'rgb(' + col + ')'); g.fillStyle = '#fff'; g.globalAlpha *= 0.5; g.fillRect(x - 2, y - 17, 4, 8); g.globalAlpha = 1;
  }

  // ---------- les tableaux ----------
  const SCENES = {
    // Prologue : Orrin et Ilya devant le pupitre, le ciel se fend
    prologue: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, show = i >= 1 ? ease(lt / 1.2) : 0;
      let p = 0;
      if (i >= 4) { p = i === 4 ? ease(lt / 3) : 1; }
      if (p > 0) { // le ciel se fend : fissure jusqu'au Portail qui s'ouvre
        const cx = 160, n = 14;
        g.save(); g.globalAlpha = 0.25 + 0.6 * p; ell(g, cx, 46, 8 + 58 * p, 5 + 34 * p, '#fffbe8'); g.restore();
        g.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * p).toFixed(2) + ')'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, 0);
        for (let k = 1; k <= n * Math.min(1, p * 1.6); k++) g.lineTo(cx + (rnd(k) - 0.5) * 22, k * 4.4);
        g.stroke();
        g.save(); g.globalAlpha = p; ell(g, cx, 46, 3 + 24 * p, 2 + 16 * p, '#ffffff'); g.restore();
      }
      // Orrin : mains qui tremblent, puis s'agenouille pour promettre, puis appuie sur le bouton
      const oy = i === 2 ? 0 : 0;
      actor(g, c, dt, 'orrin', i >= 4 ? 190 : 186, 112, { face: i >= 4 ? 'right' : 'left', a: show, shake: i >= 1 && i <= 3 ? 0.7 : 0, kneel: i === 3 ? 0.9 : 0 });
      // Ilya : tend son dessin à son père
      const s = actor(g, c, dt, 'ilya', i >= 2 && i <= 3 ? 160 : 150, 114 + oy, { face: 'right', sc: 1.5, a: show, kneel: 0 });
      if (s.a > 0.05) { g.globalAlpha = clamp(s.a, 0, 1); paper(g, s.x + 10, s.y - 24 - (i === 2 ? 3 * Math.abs(Math.sin(c.t * 3)) : 0), i >= 2 ? -0.15 : 0.1); g.globalAlpha = 1; }
    } },

    // Orrin à genoux, Eli devient Ilya, le gouvernail s'enfonce dans le quartz, les dimensions se détachent
    ilya: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, rev = i >= 7 ? -1 : 1;
      // anneaux de l'Astrolabe (tournent à l'envers à partir du gouvernail)
      const spin = A.spin = (A.spin || 0) + dt * (i >= 7 ? -1.6 : 0.5);
      for (let r = 0; r < 3; r++) {
        const rx = 40 + r * 22, ry = 11 + r * 6;
        g.strokeStyle = 'rgba(190,215,255,' + (0.35 + 0.1 * r) + ')'; g.lineWidth = 1; g.beginPath(); g.ellipse(160, 82, rx, ry, 0, 0, 7); g.stroke();
        const a = spin * (1 + r * 0.4) * (r % 2 ? -1 : 1);
        g.fillStyle = r === 1 ? '#ffd870' : '#bde0ff'; g.fillRect((160 + Math.cos(a) * rx) | 0, (82 + Math.sin(a) * ry) | 0, 3, 3);
      }
      if (i >= 7) { // des îles se détachent et voguent dans toutes les directions
        const k = i === 7 ? ease(lt / 3) : 1, go = (c.t - (A.t7 || (A.t7 = c.t))) * 0.5;
        for (let n = 0; n < 9; n++) {
          const ang = n * 0.7 + rnd(n) * 0.4, d = 20 + (go * (8 + rnd(n + 4) * 9)) % 150, x = 160 + Math.cos(ang) * d * 1.8, y = 60 + Math.sin(ang) * d * 0.5;
          if (x < -10 || x > W + 10) continue;
          g.globalAlpha = k * clamp(1.3 - d / 150, 0, 1); ell(g, x, y + 3, 7, 2.5, '#4a3a5a'); ell(g, x, y, 7, 3, '#5ec07a'); g.fillStyle = '#ffd870'; g.fillRect((x - 1) | 0, (y - 4) | 0, 2, 2);
        }
        g.globalAlpha = 1;
      }
      // personnages
      const stand = i >= 9;
      actor(g, c, dt, 'orrin', 128, 114, { face: 'right', kneel: stand ? 0 : 0.85, shake: i >= 4 && i < 7 ? 0.4 : 0 });
      if (i === 0) actor(g, c, dt, 'eli', 170, 114, { x0: 236, face: 'left', sc: 2, a: 0.35 + 0.15 * Math.sin(c.t * 9), speed: 30 });
      else { actor(g, c, dt, 'eli', 170, 114, { face: 'left', a: 0 }); const s = actor(g, c, dt, 'ilya', 170, 114, { face: 'left', sc: 1.5 }); if (s.a > 0.05 && i < 7) { g.globalAlpha = s.a; paper(g, s.x - 11, s.y - 22, 0.15); g.globalAlpha = 1; } }
      if (i >= 7) { // le gouvernail tombe sur le quartz et s'y enfonce
        const k = ease((i === 7 ? lt : 9) / 2.2), top = 74 + 38 * ease((i === 7 ? lt : 9) / 1.1), sink = i === 7 ? ease((lt - 1) / 1.4) : 1;
        if (i === 7 || i === 8) {
          g.save(); g.beginPath(); g.rect(130, 40, 70, 74 + 38 * 0 + 6 - 6 * sink); g.clip();
          const rud = A.S.obj.rudder[0]; g.imageSmoothingEnabled = false; g.drawImage(rud.c, 148, Math.round(top - 24 * 1 + sink * 20), 24, 24); g.restore();
          if (k > 0.4) { g.strokeStyle = 'rgba(255,255,255,' + (0.6 - 0.4 * sink).toFixed(2) + ')'; g.beginPath(); g.ellipse(160, 114, 10 + 22 * sink, 3 + 5 * sink, 0, 0, 7); g.stroke(); }
        }
      }
    } },

    // Le Hall apaisé : les Six s'envolent en lumière, Orrin donne un nom à son enfant puis s'endort
    epilogue_hall: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i;
      // arche de quartz sur un jardin dont les lumières s'allument une à une
      g.fillStyle = '#6fb0e8'; g.fillRect(124, 30, 72, 42); g.fillStyle = '#9ad47a'; g.fillRect(124, 56, 72, 16);
      g.fillStyle = '#d06a5a'; g.fillRect(150, 46, 18, 12); g.fillStyle = '#8a2a20'; g.fillRect(147, 44, 24, 3); g.fillStyle = '#8a5a30'; g.fillRect(168, 62, 24, 2);
      const lit = Math.min(8, Math.floor(c.t * 1.3)); for (let n = 0; n < lit; n++) { g.fillStyle = '#ffe9a0'; g.fillRect(128 + n * 9, 52 + (n % 3) * 4, 2, 2); }
      g.strokeStyle = '#e8f2ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(122, 74); g.lineTo(122, 44); g.quadraticCurveTo(122, 22, 160, 22); g.quadraticCurveTo(198, 22, 198, 44); g.lineTo(198, 74); g.stroke();
      if (i === 0) { // les Six, dissous en lumière
        const cols = ['#ffd870', '#8fe0ff', '#ff9ab8', '#a8ff90', '#d6a0ff', '#ff9050'];
        for (let n = 0; n < 6; n++) { const ph = (c.t * 0.3 + n / 6) % 1; g.globalAlpha = Math.sin(ph * Math.PI); g.fillStyle = cols[n]; g.fillRect((50 + n * 44 + Math.sin(c.t + n) * 5) | 0, (110 - ph * 90) | 0, 3, 3); }
        g.globalAlpha = 1;
      }
      const sleeping = i >= 4 && lt > 3.5, near = i >= 3;
      actor(g, c, dt, 'orrin', sleeping ? 196 : near && i < 4 ? 152 : i >= 4 ? 188 : 130, 112, { face: sleeping ? 'down' : i >= 4 ? 'right' : 'right', kneel: sleeping ? 0.55 : 0, rot: sleeping ? -0.12 : 0, speed: 30 });
      actor(g, c, dt, 'eli', i >= 4 ? 150 : 172, 114, { face: i >= 4 ? 'right' : 'left', sc: 1.8, speed: 30 });
      if (i === 4 && lt < 3) heart(g, 170, 62 - lt * 4, 1 - lt / 3);
      if (sleeping) zzz(g, c.t, 196, 62);
    } },

    // Le ponton : Mara tourne le gouvernail, Eli et Naïa fredonnent
    epilogue_ponton: { bg: 'ponton', draw: function (g, c, dt, lt) {
      const i = c.i, turn = A.wheel = (A.wheel || 0) + (i === 0 && c.t > 1.5 && c.t < 3 ? dt * 1.6 : 0);
      // gouvernail
      g.fillStyle = '#6e4624'; g.fillRect(178, 98, 6, 22); g.fillStyle = '#8a5a30'; g.fillRect(178, 98, 2, 22);
      ell(g, 181, 94, 11, 11, '#a8703c'); ell(g, 181, 94, 8, 8, '#2c5f8a'); ell(g, 181, 94, 3, 3, '#d98a4a');
      for (let n = 0; n < 8; n++) { const a = turn + n * Math.PI / 4; g.fillStyle = '#d98a4a'; g.fillRect((181 + Math.cos(a) * 9 - 1) | 0, (94 + Math.sin(a) * 9 - 1) | 0, 3, 3); g.fillRect((181 + Math.cos(a) * 5) | 0, (94 + Math.sin(a) * 5) | 0, 1, 1); }
      actor(g, c, dt, 'mara', 168, 118, { face: 'right', x0: 150, speed: 24, kneel: 0 });
      actor(g, c, dt, 'naia', 118, 118, { face: 'right', kneel: 0.5 });
      actor(g, c, dt, 'eli', 136, 118, { face: 'right', sc: 1.8, kneel: 0.5 });
      if (i >= 4) notes(g, c.t, 130, 78, i >= 5 ? 4 : 2, i >= 5 ? ['#ffe9a0', '#ff9ab8'] : ['#ffe9a0']);
    } },

    // La plage : le vieil homme se réveille, Eli lui offre de la tarte, Mara arrive
    epilogue_plage: { bg: 'plage', draw: function (g, c, dt, lt) {
      const i = c.i, up = i >= 3 ? 0 : i >= 1 ? ease((c.t - 1.5) / 2) * 0 : 0;
      const wake = i === 0 ? ease((c.t - 1.2) / 2.2) : 1, st = i >= 3 ? 1 : wake;
      const s = actor(g, c, dt, 'celestin', 120, 124, { face: 'down', rot: (1 - st) * 1.45, kneel: i < 3 ? (1 - st) * 0.1 + 0.45 * (1 - (i >= 1 ? 1 : 0)) : 0, hold: true, a: 1 });
      if (i < 1) { g.fillStyle = '#8a5a30'; ell(g, s.x + 17, s.y - 5, 8, 2.5, '#8a5a30'); ell(g, s.x + 17, s.y - 7, 4, 3, '#6e4624'); } // chapeau sur le visage
      actor(g, c, dt, 'eli', i >= 1 ? 160 : 270, 126, { face: 'left', x0: 270, sc: 1.8, speed: 36 });
      if (i >= 1) { const e = A.st.eli; ell(g, e.x - 9, e.y - 20, 6, 3, '#d9a050'); ell(g, e.x - 9, e.y - 21, 4, 1.5, '#f0c878'); } // la tarte
      if (i >= 3) { g.fillStyle = '#ffd870'; g.fillRect(124, 94, 3, 3); } // l'aiguille de la boussole
      if (i >= 5) actor(g, c, dt, 'mara', 192, 126, { face: 'left', x0: 300, speed: 34 });
    } },

    // La trahison : Célestin a volé l'obscurium, l'Hôte retire son manteau, Eli donne la Braise et s'efface
    trahison: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, cols = ['#ffd870', '#8fe0ff', '#ff9ab8', '#a8ff90', '#d6a0ff', '#ff9050'];
      const dark = i >= 9 ? ease(lt / 2.5) : 0;
      // le Portail ultime, éclairé (puis noir) ; cinq reliques alignées, la sixième manque
      g.save(); g.globalAlpha = 0.5; ell(g, 160, 50, 40 + 8 * Math.sin(c.t * 2), 28, dark > 0 ? '#202030' : '#bde0ff'); g.restore();
      g.strokeStyle = dark > 0.1 ? '#000' : '#f4f9ff'; g.lineWidth = 3; g.beginPath(); g.ellipse(160, 50, 34, 24, 0, 0, 7); g.stroke();
      for (let n = 0; n < 5; n++) { const a = Math.PI * (1.15 + n * 0.175); g.fillStyle = cols[n]; g.fillRect((160 + Math.cos(a) * 52 - 2) | 0, (84 + Math.sin(a) * 18 - 2) | 0, 4, 4); }
      if (i < 9 && Math.sin(c.t * 4) > 0) { g.fillStyle = '#ff9050'; g.fillRect(158, 100, 4, 4); } // l'emplacement vide
      // l'île d'Ilya, au loin, qui s'éteint
      ell(g, 44, 64, 14, 4, '#4a3a5a'); ell(g, 44, 61, 14, 4, '#5ec07a'); g.fillStyle = '#d06a5a'; g.fillRect(40, 54, 6, 5);
      for (let n = 0; n < 3; n++) { const on = i < 9 || lt * 1.2 < n + 0.4 + 0; g.fillStyle = on ? '#ffe9a0' : '#3a3a4a'; g.fillRect(36 + n * 7, 62, 2, 2); }
      const hooded = i < 7, av2 = [0, 5, 0, 11, 6, 5, 3];
      // personnages
      const s6 = i >= 5 ? (i === 5 ? 1 : 0.5) : 0;
      const mara = actor(g, c, dt, 'mara', 84, 114, { face: 'right', shake: i === 5 ? 0.5 : 0 });
      const eli = actor(g, c, dt, 'eli', 118, 114, { face: 'right', sc: 1.8, a: i >= 9 ? 0.85 - 0.5 * dark : 1 });
      const zoom = i === 7 || i === 8;
      actor(g, c, dt, 'orrin', zoom ? 172 : 178, 112, { face: 'left', sc: zoom ? 3 : 2, av: hooded ? null : av2 });
      actor(g, c, dt, 'celestin', 212, 112, { face: 'left', kneel: i >= 1 && i <= 4 ? 0.12 : 0 });
      if (i === 0 || i >= 1) { g.fillStyle = '#17141f'; g.fillRect(196, 94, 8, 4); g.fillStyle = '#6a5a8a'; g.fillRect(196, 94, 8, 1); } // le lingot d'obscurium
      if (i === 7 && lt < 2) { g.globalAlpha = 1 - lt / 2; g.fillStyle = '#f4f9ff'; g.fillRect(166, 76 + lt * 36, 22, 12 + lt * 6); g.globalAlpha = 1; } // le manteau blanc tombe
      // l'épée de Mara
      if (i >= 5 && i <= 8) { const ang = i === 5 ? -0.35 + Math.sin(c.t * 40) * 0.05 : 0.8; g.save(); g.translate(mara.x + 12, mara.y - 22); g.rotate(ang); g.fillStyle = '#dfe9f5'; g.fillRect(0, -1, 26, 2); g.fillStyle = '#8a5a30'; g.fillRect(-3, -2, 4, 4); g.fillStyle = '#d98a4a'; g.fillRect(0, -3, 2, 6); g.restore(); }
      // la Braise d'Eli
      const hx = eli.x + 9, hy = eli.y - 20;
      if (i < 9) { g.globalAlpha = 0.4; ell(g, hx, hy, 4 + Math.sin(c.t * 6), 4 + Math.sin(c.t * 6), '#ff9050'); g.globalAlpha = 1; g.fillStyle = '#ffd870'; g.fillRect(hx - 1, hy - 1, 3, 3); }
      else { const k = ease(lt / 2.5), x = hx + (160 - hx) * k, y = hy + (50 - hy) * k - Math.sin(k * Math.PI) * 14; for (let n = 0; n < 6; n++) { g.globalAlpha = 0.5 - n * 0.08; g.fillStyle = '#ff9050'; g.fillRect((x - (160 - hx) * 0.03 * n) | 0, (y + n * 2) | 0, 3, 3); } g.globalAlpha = 1; g.fillStyle = '#ffd870'; g.fillRect(x | 0, y | 0, 4, 4); }
      if (dark > 0) { // la lumière noire déchire le Hall
        g.strokeStyle = 'rgba(0,0,0,' + (0.9 * dark).toFixed(2) + ')'; g.lineWidth = 2;
        for (let n = 0; n < 5; n++) { g.beginPath(); g.moveTo(160, 50); for (let k = 1; k <= 8; k++) g.lineTo(160 + (rnd(n * 9 + k) - 0.5) * 40 * k * 0.8 + (n - 2) * 30 * k * 0.3, 50 + k * 8 * dark); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,' + (0.35 * dark).toFixed(2) + ')'; g.fillRect(0, 0, W, 180);
      }
      if (zoom) { const gr = g.createRadialGradient(160, 80, 40, 160, 80, 170); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.65)'); g.fillStyle = gr; g.fillRect(0, 0, W, 180); }
      void s6;
    } },

    // Le sacrifice : Célestin brise le bouton rouge et se dissout en lumière, la boussole trouve le nord
    sacrifice: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, bx = 210, by = 89;
      // le bouton rouge (clignote vite, puis brisé) et l'onde de choc
      if (i <= 3) { g.fillStyle = Math.sin(c.t * 14) > 0 ? '#ff6070' : '#901020'; g.fillRect(207, 87, 6, 5); }
      if (i >= 4) {
        g.fillStyle = '#2a2430'; g.fillRect(205, 86, 10, 7); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(207, 87); g.lineTo(210, 90); g.lineTo(208, 92); g.moveTo(210, 90); g.lineTo(214, 88); g.stroke();
        const k = i === 4 ? lt : 9;
        if (k > 0.8 && k < 4) { const r = (k - 0.8) * 90; g.strokeStyle = 'rgba(255,255,255,' + clamp(1 - (k - 0.8) / 2.4, 0, 1).toFixed(2) + ')'; g.lineWidth = 3; g.beginPath(); g.ellipse(bx, 112, r, r * 0.22, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(bx, 92, r * 0.6, r * 0.45, 0, 0, 7); g.stroke(); }
      }
      // personnages
      const pale = i >= 4 ? (i === 4 ? clamp(1 - (lt - 1) / 4, 0.55, 1) : i === 5 ? 0.55 : 0.25) : 1;
      const cel = actor(g, c, dt, 'celestin', i >= 3 ? 192 : 160, 112, { face: i >= 3 ? 'right' : 'left', a: pale, kneel: i === 4 && lt > 1.5 || i >= 5 ? 0.85 : 0, speed: 26 });
      actor(g, c, dt, 'mara', i >= 2 ? 128 : 96, 114, { face: 'right', speed: 18 });
      actor(g, c, dt, 'eli', 70, 114, { face: 'right', sc: 1.8, a: 0.45 });
      actor(g, c, dt, 'orrin', 36, 114, { face: 'right', kneel: 0.85 });
      // la boussole : l'aiguille s'affole, puis s'arrête sur le nord
      const cx = cel.x - 12, cy = cel.y - 26;
      if (i <= 6) {
        const nord = i >= 5, ang = nord ? -Math.PI / 2 + Math.sin(c.t * 9) * clamp(1 - (i === 5 ? lt : 9) / 1.2, 0, 1) * 0.6 : c.t * (14 + Math.sin(c.t) * 6);
        ell(g, cx, cy, 8, 8, '#3a2a1a'); ell(g, cx, cy, 6.5, 6.5, '#f0e4c0');
        g.strokeStyle = '#c01828'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6); g.stroke();
        if (nord) { g.globalAlpha = 0.35; ell(g, cx, cy, 11 + Math.sin(c.t * 3), 11 + Math.sin(c.t * 3), '#ffe9a0'); g.globalAlpha = 1; }
      }
      // il se dissout en lumière
      if (i >= 4) {
        const n = i === 4 ? clamp((lt - 1.5) / 3, 0, 1) : 1;
        for (let k = 0; k < 18; k++) { const ph = (c.t * 0.35 + k / 18) % 1; g.globalAlpha = n * Math.sin(ph * Math.PI); g.fillStyle = k % 3 ? '#ffe9a0' : '#ffffff'; g.fillRect((cel.x + (rnd(k) - 0.5) * 20 + Math.sin(ph * 6 + k) * 4) | 0, (cel.y - 6 - ph * 56) | 0, 2, 2); }
        g.globalAlpha = 1;
      }
    } },

    // ===== Le réveil, le camp, la tarte, le dessin : la plage =====
    wake: { bg: 'plage', draw: function (g, c, dt, lt) {
      const i = c.i, L = [['mara', 96, 130, 1], ['eli', 136, 136, 2], ['naia', 176, 130, 3], ['celestin', 216, 136, 4]];
      L.forEach(function (q) { const up = i > q[3] ? 1 : i === q[3] ? ease(lt / 1.4) : 0; actor(g, c, dt, q[0], q[1], q[2], { rot: (1 - up) * 1.45, kneel: up < 1 ? 0.1 : 0, hold: true, face: 'down' }); });
      if (i === 1) for (let k = 0; k < 4; k++) { const ph = (lt * 1.4 + k / 4) % 1; g.globalAlpha = 1 - ph; g.fillStyle = '#9fd4ff'; g.fillRect((100 + k * 3) | 0, (112 + ph * 8) | 0, 1, 2); } g.globalAlpha = 1;
      if (i >= 4) { const cx = 226, cy = 124, a = i === 4 ? Math.sin(lt * 9) * 2.4 + Math.sin(lt * 23) * 0.6 : -0.7; ell(g, cx, cy, 3.5, 3.5, '#d9b24a'); ell(g, cx, cy, 2.4, 2.4, '#10142a'); g.strokeStyle = '#ff5a4a'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 2.5, cy + Math.sin(a) * 2.5); g.stroke(); }
      if (i >= 5) { ell(g, 36, 98, 34, 11, '#3f7a4a'); arch(g, c.t, 36, 96, 0, 0, true); }
    } },
    camp: { bg: 'plage', draw: function (g, c, dt, lt) {
      const i = c.i; fire(g, c.t, 160, 128, i === 0 ? ease(c.t / 3) : 1);
      const m = actor(g, c, dt, 'mara', i === 0 ? 110 + Math.sin(c.t * 0.8) * 30 : 126, 128, { face: 'right', speed: 30 });
      if (i === 0 && Math.abs(Math.sin(c.t * 0.8)) < 0.2) { g.fillStyle = '#8a5a30'; g.fillRect((m.x + 6) | 0, (m.y - 14) | 0, 8, 2); } // elle ramène du bois
      actor(g, c, dt, 'eli', 198, 128, { face: 'left', sc: 1.8 });
      if (i >= 1) { g.fillStyle = '#3a3a48'; g.fillRect(154, 116, 12, 5); steam(g, c.t, 160, 115); }
      actor(g, c, dt, 'celestin', 262, 126, { face: 'left', kneel: i >= 2 ? 0.25 : 0 });
      if (i >= 2) { g.fillStyle = 'rgba(8,10,40,' + (0.28 * ease(lt / 1.5)).toFixed(3) + ')'; g.fillRect(0, 0, W, 180); }
    } },
    tarte: { bg: 'plage', draw: function (g, c, dt, lt) {
      const i = c.i; fire(g, c.t, 100, 130, 1);
      const e = actor(g, c, dt, 'eli', 150, 130, { face: 'down', sc: 2, hold: true, shake: i === 3 && lt > 1.2 ? 0.8 : 0 });
      actor(g, c, dt, 'naia', 196, 130, { face: 'left' }); actor(g, c, dt, 'celestin', 240, 128, { face: 'left', kneel: 0.1 });
      pie(g, e.x + 10, e.y - 19, 6, i >= 3 ? 1 : 0); steam(g, c.t, e.x + 10, e.y - 24);
      if (i >= 1) { g.fillStyle = '#f8f0d8'; g.fillRect((e.x - 17) | 0, (e.y - 23) | 0, 12, 9); g.fillStyle = '#a8703c'; g.fillRect((e.x - 17) | 0, (e.y - 23) | 0, 12, 1); g.fillStyle = '#4a6ab0'; const n = Math.min(5, 1 + Math.floor(lt * 2.2)); for (let k = 0; k < n; k++) g.fillRect((e.x - 15) | 0, (e.y - 21 + k * 1.6) | 0, 4 + (k * 3) % 6, 1); }
      if (i === 3) { const f = Math.max(0, 1 - Math.abs(lt - 1.3) * 1.6); g.fillStyle = 'rgba(255,248,230,' + (f * 0.75).toFixed(3) + ')'; g.fillRect(0, 0, W, 180); }
    } },
    dessin: { bg: 'plage', draw: function (g, c, dt, lt) {
      const i = c.i; actor(g, c, dt, 'mara', 108, 132, { face: 'right' }); const e = actor(g, c, dt, 'eli', 160, 132, { face: 'down', sc: 2 });
      g.save(); g.translate(160, 62 + Math.sin(c.t * 1.4) * 1.5); g.scale(5.5, 5.5); paper(g, 0, 0, 0); g.restore();
      actor(g, c, dt, 'celestin', i >= 2 ? 262 : 214, 132, { face: i >= 2 ? 'right' : 'left', speed: 20 });
      if (i >= 2) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, 14); g.fillRect(0, 166, W, 14); }
    } },
    // ===== L'arche et le Portail =====
    portail_indice: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i; duskBg(g, c.t); arch(g, c.t, 160, 116, 0, i >= 2 ? 5 : 0, i >= 1);
      const n = actor(g, c, dt, 'naia', i === 0 ? 100 + ease(lt / 2) * 38 : 138, 126, { face: 'right', speed: 30 });
      if (i >= 1) { g.font = 'bold 9px monospace'; g.fillStyle = '#cfe0ff'; for (let k = 0; k < 5; k++) { const ph = (c.t * 0.5 + k / 5) % 1; g.globalAlpha = Math.sin(ph * Math.PI); g.fillText(['·', '~', '⌇', '◦', '∴'][k], 146 + k * 7, 70 - ph * 26); } g.globalAlpha = 1; }
      actor(g, c, dt, 'mara', 196, 128, { face: 'left' }); actor(g, c, dt, 'eli', 224, 130, { face: 'left', sc: 1.8 }); actor(g, c, dt, 'celestin', 76, 130, { face: 'right' });
    } },
    portail_ouvert: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i, lit = i === 0 ? clamp(Math.floor(lt * 1.6), 0, 5) : 5, open = i === 0 ? ease((lt - 3.2) / 1.6) : 1;
      duskBg(g, c.t); arch(g, c.t, 160, 116, open, lit, open > 0.1);
      actor(g, c, dt, 'naia', 126, 130, { face: 'up' }); actor(g, c, dt, 'mara', 186, 130, { face: 'up' }); actor(g, c, dt, 'eli', 218, 132, { face: 'up', sc: 1.8 });
      actor(g, c, dt, 'celestin', 94, 132, { face: 'up', kneel: i >= 2 ? 0.2 : 0, shake: i >= 2 ? 0.5 : 0 });
      if (open > 0.5) glow(g, 160, 96, 60, '120,140,255', 0.18 * open);
    } },
    // ===== Le Hall : l'Hôte, la forge, les routes =====
    hall: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i; g.strokeStyle = '#3a4468'; g.lineWidth = 4; g.beginPath(); g.ellipse(100, 62, 30, 38, 0, 0, 7); g.stroke(); g.strokeStyle = '#1c2240'; g.lineWidth = 1; g.beginPath(); g.ellipse(100, 62, 24, 32, 0, 0, 7); g.stroke(); g.lineWidth = 1; // le Portail ultime, éteint
      actor(g, c, dt, 'naia', 150, 122, { face: 'right', x0: -30, speed: 52, kneel: 0 }); actor(g, c, dt, 'eli', 176, 124, { face: 'right', x0: -50, speed: 52, sc: 1.8 });
      actor(g, c, dt, 'mara', 122, 124, { face: 'right', x0: -70, speed: 52 }); actor(g, c, dt, 'celestin', 92, 126, { face: i >= 5 ? 'down' : 'right', x0: -90, speed: 52, kneel: i >= 5 ? 0.35 : 0 });
      if (i >= 1) actor(g, c, dt, 'orrin', 236, 114, { face: 'left', x0: 345, speed: 40 });
    } },
    forge: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i; fire(g, c.t, 214, 116, 1); g.fillStyle = '#4a4a5a'; g.fillRect(150, 104, 22, 6); g.fillRect(156, 110, 10, 8); g.fillStyle = '#7a7a8a'; g.fillRect(150, 104, 22, 2);
      const sw = Math.max(0, Math.sin(c.t * 5)); actor(g, c, dt, 'mara', 134, 122, { face: 'right', hold: true, shake: i === 0 ? 0 : 0 });
      g.fillStyle = '#6e4624'; g.fillRect((141 + sw * 3) | 0, (98 - sw * 4) | 0, 2, 9); g.fillStyle = '#9a9aaa'; g.fillRect((139 + sw * 3) | 0, (96 - sw * 4) | 0, 6, 3);
      if (sw > 0.9) sparks(g, c.t * 3, 160, 104, 5, '#ffd060');
      actor(g, c, dt, 'eli', 184, 124, { face: 'left', sc: 1.8 });
      if (i >= 2) { const k = ease(lt / 2); g.save(); g.translate(161, 86 - k * 8); g.rotate(-0.5); g.globalAlpha = k; g.fillStyle = '#cfe6ff'; g.fillRect(-1, -20, 3, 22); g.fillStyle = '#fff'; g.fillRect(-1, -20, 1, 22); g.fillStyle = '#8a5a30'; g.fillRect(-1, 2, 3, 6); g.fillStyle = '#d9b24a'; g.fillRect(-3, 1, 7, 2); g.restore(); glow(g, 161, 80, 20, '200,230,255', 0.3 * k); }
      if (i >= 3) actor(g, c, dt, 'orrin', 262, 114, { face: 'left', a: 1, x0: 262 });
    } },
    routes: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i; actor(g, c, dt, 'orrin', 226, 114, { face: 'left' });
      g.fillStyle = '#a9c0de'; g.fillRect(150, 112, 34, 3); for (let k = 0; k < 3; k++) { g.fillStyle = '#f4f9ff'; g.fillRect(156 + k * 10, 108, 5, 4); steam(g, c.t + k, 158 + k * 10, 107); }
      actor(g, c, dt, 'naia', 110, 124, { face: 'right' }); actor(g, c, dt, 'mara', 84, 126, { face: 'right' }); actor(g, c, dt, 'celestin', 58, 128, { face: 'right' }); actor(g, c, dt, 'eli', 132, 126, { face: 'right', sc: 1.8 });
      if (i >= 3) { const cols = ['255,150,60', '120,230,255', '100,200,110', '160,170,180']; for (let k = 0; k < 4; k++) { const ph = Math.min(1, lt / 2 - k * 0.15); if (ph <= 0) continue; relicDot(g, c.t, 70 + k * 60, 80 - Math.sin(c.t * 2 + k) * 3 - ph * 10, cols[k], ph); } }
    } },
    // ===== Les mondes =====
    verdanse: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i; forestBg(g, c.t);
      if (i < 1) { for (let k = 0; k < 2; k++) { const x = 100 + k * 90 + Math.sin(c.t * 0.5 + k) * 6; ell(g, x, 122, 9, 5, '#e8d8b8'); g.fillStyle = '#e8d8b8'; g.fillRect(x + 6, 112, 4, 8); ell(g, x + 8, 111, 3.5, 3, '#e8d8b8'); g.fillStyle = '#ffe9a0'; g.fillRect(x + 6, 104, 1, 6); g.fillRect(x + 11, 104, 1, 6); glow(g, x + 8, 106, 8, '255,230,150', 0.4); g.fillStyle = '#e8d8b8'; g.fillRect(x - 6, 126, 2, 6); g.fillRect(x + 4, 126, 2, 6); } }
      if (i >= 1) for (let k = 0; k < 4; k++) { const ph = Math.min(1, lt * 0.9 - k * 0.2); if (ph <= 0) continue; const x = 60 + k * 62 - (1 - ph) * 30; ell(g, x, 126 + (k % 2) * 6, 6, 5, '#2a1a30'); g.fillStyle = '#ff4a5a'; g.fillRect(x - 3, 123 + (k % 2) * 6, 2, 2); g.fillRect(x + 1, 123 + (k % 2) * 6, 2, 2); g.fillStyle = '#2a1a30'; g.fillRect(x - 5, 118 + (k % 2) * 6, 2, 3); g.fillRect(x + 3, 118 + (k % 2) * 6, 2, 3); }
      actor(g, c, dt, 'mara', i >= 2 ? 150 + Math.sin(c.t * 7) * 3 : 150, 134, { face: 'right', hold: i >= 2 });
      actor(g, c, dt, 'eli', 120, 138, { face: 'right', sc: 1.8 }); actor(g, c, dt, 'naia', 178, 138, { face: 'right' }); actor(g, c, dt, 'celestin', 96, 140, { face: 'right' });
      if (i >= 2) { g.fillStyle = '#ffb04a'; for (let k = 0; k < 10; k++) g.fillRect(130 - k * 8, 138 + (k % 2), 6, 1); g.fillStyle = 'rgba(255,60,60,.5)'; g.beginPath(); g.ellipse(236, 130, 14, 5, 0, 0, 7); g.fill(); }
    } },
    clairiere: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i; forestBg(g, c.t); g.fillStyle = '#6a6a7a'; for (let k = 0; k < 16; k++) g.fillRect((70 + rnd(k) * 180) | 0, (138 + rnd(k + 9) * 22) | 0, 2, 1); // la poussière des diablotins
      const e = actor(g, c, dt, 'eli', 150, 132, { face: 'right', sc: 2, kneel: i >= 1 ? 0.35 : 0, hold: true });
      if (i >= 1) { ell(g, e.x + 14, e.y - 12, 4, 2, '#e8e0d0'); steam(g, c.t, e.x + 14, e.y - 14); }
      actor(g, c, dt, 'mara', 98, 138, { face: 'right' }); actor(g, c, dt, 'celestin', 70, 140, { face: 'right', kneel: i >= 5 ? 0.3 : 0 });
      const mx = i === 0 ? 268 - ease(c.t / 5) * 30 : i < 3 ? 238 - ease(lt / 3) * 52 : 186;
      if (i < 3 || (i === 3 && lt < 1.6)) { const f = i === 3 ? 1 - lt / 1.6 : 1; g.globalAlpha = f; ell(g, mx, 133, 12, 6, '#1a1020'); g.fillStyle = '#1a1020'; g.fillRect(mx - 8, 127, 3, 4); g.fillRect(mx + 5, 127, 3, 4); g.fillStyle = '#ff6a6a'; g.fillRect(mx - 5, 130, 3, 3); g.fillRect(mx + 1, 130, 3, 3); g.globalAlpha = 1; }
      if (i === 3) { const k = ease(lt / 1.6); g.globalAlpha = 1 - k * 0.6; for (let r = 0; r < 8; r++) { const a = r * Math.PI / 4 + 0.3; g.fillStyle = '#ffe9a0'; g.fillRect((mx + Math.cos(a) * (6 + k * 22)) | 0, (131 + Math.sin(a) * (4 + k * 14)) | 0, 2, 2); } g.globalAlpha = 1; glow(g, mx, 131, 30, '255,230,150', 0.5 * (1 - k)); }
      if (i >= 3 && lt > 1.4 || i >= 4) { const dx = i >= 4 ? 190 + (i === 4 ? lt * 14 : 80) : 186 + (lt - 1.4) * 14; g.globalAlpha = i >= 5 ? Math.max(0, 1 - lt / 3) : 1; ell(g, dx, 132, 9, 5, '#e6c56a'); g.fillStyle = '#e6c56a'; g.fillRect(dx + 6, 122, 4, 9); ell(g, dx + 8, 121, 3.5, 3, '#e6c56a'); g.fillStyle = '#fff2b0'; g.fillRect(dx + 6, 113, 1, 7); g.fillRect(dx + 11, 113, 1, 7); g.fillStyle = '#e6c56a'; g.fillRect(dx - 6, 136, 2, 6); g.fillRect(dx + 4, 136, 2, 6); glow(g, dx + 8, 118, 16, '255,230,150', 0.35); g.globalAlpha = 1; }
    } },
    // ===== L'Astrolabe, le carnet, les cycles, le Vesper =====
    astrolabe: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, cols = ['255,210,90', '240,240,255', '160,165,175', '110,220,120'], rc = ['#c080f0', '#ffa04a', '#a0e8ff', '#2a8a5a', '#9aa0aa'];
      for (let k = 0; k < 4; k++) relicDot(g, c.t, 100 + k * 26, 114 - (i >= 4 ? ease(lt / 2) * 10 : 0), cols[k], 1);
      if (i >= 4) { const n = Math.min(12, Math.ceil((i === 4 ? lt / 0.5 : 12))); for (let k = 0; k < n; k++) { const a = c.t * (0.5 + k * 0.06) * (k % 2 ? -1 : 1); g.strokeStyle = 'rgba(200,220,255,' + (0.55 - k * 0.025).toFixed(2) + ')'; g.beginPath(); g.ellipse(170, 66, 10 + k * 5, (4 + k * 2) * 0.9, a * 0.3, 0, 7); g.stroke(); const ox = 170 + Math.cos(a) * (10 + k * 5), oy = 66 + Math.sin(a) * (4 + k * 2) * 0.9; g.fillStyle = 'rgb(' + (k < 5 ? rc[k] : '#fff').replace('rgb(', '').replace(')', '') + ')'; g.fillStyle = k < 5 ? rc[k] : '#e8f0ff'; g.fillRect(ox | 0, oy | 0, 3, 3); } }
      if (i >= 6) { glow(g, 170, 100, 14, '255,215,120', 0.7); g.fillStyle = '#ffd878'; g.fillRect(168, 98, 4, 4); }
      if (i >= 9) { g.font = 'bold 8px monospace'; g.fillStyle = '#e8f0ff'; g.fillText('VISITES : 53', 120, 40); }
      actor(g, c, dt, 'naia', 128, 124, { face: 'right', kneel: i >= 4 && i < 6 ? 0.3 : 0 }); actor(g, c, dt, 'orrin', 232, 114, { face: 'left' }); actor(g, c, dt, 'mara', 88, 126, { face: 'right' }); actor(g, c, dt, 'celestin', 62, 128, { face: 'right' }); actor(g, c, dt, 'eli', 200, 128, { face: 'left', sc: 1.8, kneel: i === 8 ? 0.15 : 0 });
    } },
    carnet: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i; g.fillStyle = '#17110c'; g.fillRect(0, 0, W, 180); glow(g, 160, 50, 150, '255,190,110', 0.35);
      g.fillStyle = '#5e3a20'; g.fillRect(100, 22, 120, 62); g.fillStyle = '#f2e6c0'; g.fillRect(104, 25, 54, 56); g.fillRect(162, 25, 54, 56); g.fillStyle = '#c9b88a'; g.fillRect(158, 25, 4, 56);
      const n = i === 0 ? Math.min(7, 1 + Math.floor(lt * 3)) : 7; g.fillStyle = '#4a3320'; for (let k = 0; k < n; k++) { g.fillRect(108, 30 + k * 7, 20 + (k * 11) % 24, 1); g.fillRect(166, 30 + k * 7, 18 + (k * 7) % 28, 1); }
      if (i === 0) { const f = (lt * 1.6) % 1; g.fillStyle = '#f2e6c0'; g.fillRect((160 + f * 54) | 0, (25 - Math.sin(f * 3.14) * 8) | 0, (54 * (1 - f)) | 0, 56); }
      if (i === 2) { g.fillStyle = 'rgba(200,40,40,' + (0.6 + 0.3 * Math.sin(lt * 6)).toFixed(2) + ')'; g.fillRect(168, 52, 40, 2); g.fillRect(168, 56, 32, 2); glow(g, 188, 55, 30, '255,60,60', 0.25); }
      actor(g, c, dt, 'eli', 160, 150, { face: 'up', sc: 2.4 }); actor(g, c, dt, 'mara', 250, 150, { face: 'left', sc: 2 });
    } },
    cycle: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, n = i >= 1 ? Math.min(52, Math.floor(lt * 14) + (i > 1 ? 52 : 0)) : 0;
      g.fillStyle = '#ff6a6a'; g.globalAlpha = 0.85; for (let k = 0; k < Math.min(n, 52); k++) { const gx = 28 + (k % 13) * 20 + ((k / 13) | 0) * 0, gy = 24 + ((k / 13) | 0) * 9; g.fillRect(gx + (k % 5) * 2, gy, 1, 6); if (k % 5 === 4) { g.fillRect(gx - 8, gy + 3, 11, 1); } } g.globalAlpha = 1;
      if (i >= 1) { g.font = 'bold 18px monospace'; g.fillStyle = 'rgba(255,200,200,' + (0.4 + 0.2 * Math.sin(c.t * 3)).toFixed(2) + ')'; g.fillText('52', 150, 78); }
      actor(g, c, dt, 'orrin', 222, 114, { face: 'left', shake: i === 3 ? 0.5 : 0 }); actor(g, c, dt, 'mara', 112, 124, { face: 'right' }); actor(g, c, dt, 'naia', 86, 126, { face: 'right' }); actor(g, c, dt, 'celestin', 60, 128, { face: 'right' });
      actor(g, c, dt, 'eli', i >= 5 ? 110 : 150, 128, { face: 'right', sc: 1.8, speed: 30 });
      if (i >= 3) { g.fillStyle = 'rgba(160,0,20,' + (0.14 * ease(lt / 1.5)).toFixed(3) + ')'; g.fillRect(0, 0, W, 180); }
    } },
    vesper: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, k = i === 0 ? ease(lt / 5) : 1;
      g.fillStyle = '#3a3a48'; g.fillRect(182, 82, 40, 36); g.fillStyle = '#10101a'; g.fillRect(190, 96, 24, 16);
      const hot = i === 0 ? 1 - k : 0; g.fillStyle = 'rgb(' + ((255 * hot) | 0) + ',' + ((120 * hot) | 0) + ',' + ((30 * hot) | 0) + ')'; g.fillRect(192, 98, 20, 12); if (hot > 0.05) glow(g, 202, 100, 40, '255,140,50', 0.4 * hot);
      if (i >= 0) { g.fillStyle = '#000'; g.fillRect(194, 100, 16, 8); g.strokeStyle = 'rgba(255,255,255,.55)'; g.strokeRect(194.5, 100.5, 16, 8); if (i < 6) { const ph = (c.t * 0.5) % 1; g.globalAlpha = 0.35 * (1 - ph); g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.ellipse(202, 104, 10 + ph * 70, 6 + ph * 40, 0, 0, 7); g.stroke(); g.lineWidth = 1; g.globalAlpha = 1; } }
      if (i === 1 || i === 3) for (let q = 0; q < 6; q++) { g.strokeStyle = 'rgba(190,190,210,' + (0.6 * Math.max(0, 1 - lt / 1.6)).toFixed(2) + ')'; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(40 + q * 40, 0); g.lineTo(40 + q * 40 + Math.sin(lt * 20 + q) * 3, 70); g.stroke(); g.setLineDash([]); }
      actor(g, c, dt, 'mara', 150, 122, { face: 'right', hold: true, kneel: i >= 2 ? 0.5 : 0, shake: i === 2 || i === 3 ? 0.7 : 0 });
      actor(g, c, dt, 'eli', 100, 126, { face: 'right', sc: 1.8 });
      if (i >= 6) { g.fillStyle = '#000'; g.globalAlpha = Math.max(0, 1 - lt / 1.4); g.fillRect(194, 100, 16, 8); g.globalAlpha = 1; }
    } },
    naia_perd: { bg: 'ponton', draw: function (g, c, dt, lt) {
      const i = c.i, up = i >= 1 ? 1 : ease(c.t / 2.5);
      const n = actor(g, c, dt, 'naia', 70, 122, { face: 'right', rot: (1 - up) * 1.45, hold: true, kneel: up < 1 ? 0.1 : 0.15 });
      g.fillStyle = 'rgba(30,40,110,.85)'; for (let k = 0; k < 7; k++) g.fillRect((n.x + 2 + rnd(k) * 6) | 0, (n.y - 14 + rnd(k + 5) * 8) | 0, 2 + (k % 3), 1 + (k % 2));
      if (i >= 1) { actor(g, c, dt, 'eli', i >= 1 ? 112 : 230, 122, { face: 'left', x0: 236, speed: 34, sc: 1.8 }); const e = A.st.eli; ell(g, e.x - 9, e.y - 17, 6, 2, '#f2eadc'); ell(g, e.x - 9, e.y - 18, 4, 1, '#d9a050'); steam(g, c.t, e.x - 9, e.y - 19); }
      if (i >= 3) { const ph = (lt * 0.7) % 1; g.fillStyle = '#9fd4ff'; g.fillRect((n.x + 4) | 0, (n.y - 22 + ph * 20) | 0, 1, 2); glow(g, n.x, n.y - 14, 26, '255,200,150', 0.22 * ease(lt / 2)); }
    } },
    // ===== La fin : recomposition, festin, gouvernail, Vide =====
    recomposition: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i, sp = i >= 8 ? 1.6 : 0.7;
      glow(g, 160, 62, 70, '0,0,0', 0.5); g.fillStyle = '#000'; ell(g, 160, 62, 36, 42, '#000'); g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(160, 62, 37, 43, 0, 0, 7); g.stroke();
      const rc = ['255,210,90', '240,240,255', '160,165,175', '110,220,120', '255,150,60', '200,130,255']; for (let k = 0; k < 6; k++) { const a = c.t * sp + k * Math.PI / 3; relicDot(g, c.t, 160 + Math.cos(a) * 52, 62 + Math.sin(a) * 30, rc[k], 0.8); }
      ell(g, 160, 62, 4, 6, '#050510'); g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(160, 62, 4.5, 6.5, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(0,0,20,.8)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(130 + k * 12, 106 + (k % 2) * 6); g.lineTo(138 + k * 12 + Math.sin(k) * 6, 118 + (k % 3) * 4); g.stroke(); }
      const nG = Math.min(5, Math.floor(i / 3)); for (let k = 0; k < nG; k++) { const gx = 60 + k * 50 + (k % 2) * 14, rise = ease((c.t - k * 0.3) / 2), gy = 124 + (k % 2) * 6 - rise * 8; g.globalAlpha = Math.min(1, rise + 0.3); g.fillStyle = '#eef2fa'; g.fillRect(gx - 5, gy - 22, 10, 20); ell(g, gx, gy - 26, 5, 5.5, '#eef2fa'); g.fillStyle = '#c0c8da'; g.fillRect(gx + 2, gy - 22, 3, 20); g.globalAlpha = 1; }
      actor(g, c, dt, 'orrin', 212, 114, { face: 'down', shake: i >= 3 ? 0.4 : 0 }); actor(g, c, dt, 'mara', 62, 128, { face: 'right' }); actor(g, c, dt, 'naia', 98, 130, { face: 'right' }); actor(g, c, dt, 'eli', 262, 132, { face: 'left', sc: 1.8 }); actor(g, c, dt, 'celestin', 238, 132, { face: 'left', kneel: i >= 12 ? 0.2 : 0 });
    } },
    festin: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i; g.fillStyle = '#a9c0de'; g.fillRect(124, 112, 72, 4); g.fillRect(150, 116, 20, 6); g.fillStyle = '#d6e4f6'; g.fillRect(124, 112, 72, 1);
      pie(g, 160, 109, 6, i >= 2 ? 6 : 0); if (i < 2) steam(g, c.t, 160, 105);
      const rc = ['255,210,90', '240,240,255', '160,165,175', '110,220,120', '255,150,60', '200,130,255'], px = [66, 100, 134, 186, 220, 254];
      for (let k = 0; k < 6; k++) { const fall = i === 1 ? ease((lt - k * 0.15) / 1.6) : i > 1 ? 1 : 0; if (i === 1 || i >= 2 && false) relicDot(g, c.t, px[k], 10 + fall * 95, rc[k], 0.8); else if (i < 1) relicDot(g, c.t, px[k], 10 + Math.sin(c.t * 2 + k) * 3, rc[k], 0.8); }
      if (i >= 2) for (let k = 0; k < 6; k++) lightMan(g, c.t, px[k], 122 + (k % 2) * 6, rc[k], ease((lt - k * 0.2) / 1.2));
      if (i >= 3) { g.fillStyle = '#8a8a9a'; for (let k = 0; k < 18; k++) { const ph = (c.t * 0.6 + k / 18) % 1, x = px[k % 6] + Math.sin(k) * 6; g.globalAlpha = 1 - ph; g.fillRect(x | 0, (100 + ph * 32) | 0, 3, 1); g.fillRect((x + 1) | 0, (101 + ph * 32) | 0, 1, 2); } g.globalAlpha = 1; }
      actor(g, c, dt, 'eli', 160, 134, { face: 'up', sc: 1.9 });
      actor(g, c, dt, 'orrin', i >= 4 ? 290 : 330, 114, { face: 'left', x0: 330, speed: 40, shake: i >= 4 ? 0.8 : 0 });
    } },
    gouvernail: { bg: 'hall', draw: function (g, c, dt, lt) {
      const i = c.i; fire(g, c.t, 226, 118, 1.2); g.fillStyle = '#3a3a48'; g.fillRect(200, 84, 52, 34); g.fillStyle = '#10101a'; g.fillRect(210, 98, 32, 20);
      g.fillStyle = '#4a4a5a'; g.fillRect(142, 106, 24, 6); g.fillRect(148, 112, 12, 8);
      actor(g, c, dt, 'mara', 118, 124, { face: 'right', hold: true, shake: i === 2 && lt < 0.8 ? 0.8 : 0 });
      if (i === 0) { const items = [['#f8f0d8', 0], ['#ff5a3a', 1], ['#3fa860', 2]]; items.forEach(function (it, k) { const ph = clamp((lt - 1 - k * 1.1) / 1.0, 0, 1); if (ph <= 0 || ph >= 1) return; const x = 130 + ph * 100, y = 100 - Math.sin(ph * Math.PI) * 24 + ph * 6; if (k === 0) paper(g, x, y, ph * 6); else { g.fillStyle = it[0]; g.fillRect(x | 0, y | 0, 4, 4); } }); }
      if (i === 2) { const f = Math.max(0, 1 - lt * 0.9); for (let r = 0; r < 3; r++) { const ph = (lt * 0.8 + r / 3) % 1; g.globalAlpha = 0.6 * (1 - ph); g.strokeStyle = '#ffe9a0'; g.beginPath(); g.ellipse(154, 98, 10 + ph * 80, 8 + ph * 60, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; g.fillStyle = 'rgba(255,240,200,' + (f * 0.5).toFixed(2) + ')'; g.fillRect(0, 0, W, 180);
        const k = ease((lt - 0.6) / 1.6); g.globalAlpha = k; const cx = 154, cy = 88; ell(g, cx, cy, 10, 10, '#c98a4a'); ell(g, cx, cy, 7, 7, '#e6c88a'); ell(g, cx, cy, 2.5, 2.5, '#c98a4a'); for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4; g.fillStyle = '#d98a4a'; g.fillRect((cx + Math.cos(a) * 11 - 1) | 0, (cy + Math.sin(a) * 11 - 1) | 0, 3, 3); } g.globalAlpha = 1; glow(g, cx, cy, 24, '255,220,150', 0.3 * k); }
      actor(g, c, dt, 'eli', 84, 128, { face: 'right', sc: 1.8 });
    } },
    vide: { bg: 'void', draw: function (g, c, dt, lt) {
      for (let k = 0; k < 34; k++) { const sp = 3 + rnd(k) * 9, x = (rnd(k + 2) * 360 - c.t * sp * (k % 2 ? -1 : 1) + 720) % 360 - 20, y = 12 + rnd(k + 8) * 150, sz = 2 + rnd(k + 4) * 5; ell(g, x, y + Math.sin(c.t * 0.7 + k) * 2, sz, sz * 0.45, '#3a2a1c'); ell(g, x, y - sz * 0.35 + Math.sin(c.t * 0.7 + k) * 2, sz * 0.9, sz * 0.3, '#3f7a4a'); glow(g, x, y - sz + Math.sin(c.t * 0.7 + k) * 2, 6, k % 3 ? '255,220,150' : '150,220,255', 0.7); }
      const by = 96 + Math.sin(c.t * 0.9) * 3; glow(g, 160, by - 10, 46, '255,215,130', 0.4 + 0.1 * Math.sin(c.t * 2));
      ell(g, 160, by + 4, 16, 6, '#3a2a1c'); ell(g, 160, by, 15, 5, '#4a8a52'); g.fillStyle = '#a05a3a'; g.fillRect(155, by - 8, 7, 6); g.fillStyle = '#c0402a'; g.fillRect(153, by - 11, 11, 3); g.fillStyle = '#ffe08a'; g.fillRect(157, by - 6, 2, 2);
    } },
    postgen: { bg: 'void', draw: function (g, c, dt, lt) {
      const i = c.i;
      if (i === 0) { g.fillStyle = '#000'; g.fillRect(0, 0, W, 180); for (let k = 0; k < 200; k++) { const a = c.t * 0.05 * (k % 2 ? -1 : 1) + k, r = 20 + rnd(k) * 120; g.globalAlpha = 0.3 + 0.6 * rnd(k + 3); g.fillStyle = '#e8f0ff'; g.fillRect((160 + Math.cos(a) * r) | 0, (90 + Math.sin(a) * r * 0.5) | 0, 1, 1); } g.globalAlpha = 1; glow(g, 160, 90, 22, '255,215,120', 0.7 + 0.2 * Math.sin(c.t * 3)); g.fillStyle = '#ffe08a'; g.fillRect(159, 89, 3, 3);
        g.font = 'bold 9px monospace'; g.fillStyle = '#e8f0ff'; const six = lt > 3.2, jit = lt > 3 && lt < 3.6 ? (Math.random() * 4 - 2) : 0; g.fillText('JOUEURS PRÉSENTS : ' + (six ? '6' : '5'), 100 + jit, 160); }
      else if (i === 1) { g.fillStyle = '#7a6a9a'; g.fillRect(0, 0, W, 180); grad(g, '#e8c890', '#b89860', 0, 180); g.fillStyle = '#c9a870'; for (let k = 0; k < 60; k++) g.fillRect((rnd(k) * W) | 0, (rnd(k + 4) * 180) | 0, 2, 1); const sw = Math.sin(c.t * 1.4) * 2; ell(g, 160 + sw, 160, 34, 14, '#d9a880'); ell(g, 160 + sw, 150, 26, 9, '#e8bc94'); g.fillStyle = '#d9a880'; for (let f = 0; f < 4; f++) g.fillRect((136 + f * 11 + sw) | 0, 134, 6, 18); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, W, 14); g.fillRect(0, 166, W, 14); }
      else { grad(g, '#f6b07a', '#6f4a8a', 0, 110); g.fillStyle = '#2c5f8a'; g.fillRect(0, 110, W, 70); g.fillStyle = '#8a5a30'; g.fillRect(0, 128, W, 8); const t2 = ease(lt / 1.6); actor(g, c, dt, 'eli', 160, 160, { face: lt > 1.2 ? 'down' : 'left', sc: 3.4, hold: true }); const e = A.st.eli; ell(g, e.x - 16, e.y - 36 - (1 - t2) * 2, 10, 3, '#f2eadc'); ell(g, e.x - 16, e.y - 38, 7, 1.6, '#d9a050'); steam(g, c.t, e.x - 16, e.y - 40); }
    } },
  };


  // ---------- bruitages des tableaux : { scène: { ligne: [[son, retard en s, volume], …] } } (sons de audio/sfx.js) ----------
  const CUES = {
    prologue: { 1: [['sky', 0.3, 0.6]], 4: [['clank', 0.1, 0.7], ['boom', 1.4, 0.7]] },
    ilya: { 0: [['spirit', 0.8, 0.6]], 4: [['rumble', 0.2, 0.5]], 7: [['whoosh', 0.1, 0.6], ['slam', 1.0, 0.8], ['bell', 1.7, 0.6]], 9: [['learn', 0.4, 0.6]] },
    epilogue_hall: { 0: [['spirit', 0.2, 0.7]], 4: [['sleep', 3.3, 0.6]] },
    epilogue_ponton: { 0: [['clank', 1.6, 0.4]], 4: [['spirit', 0.2, 0.5]], 5: [['arrive', 0.2, 0.5]] },
    epilogue_plage: { 1: [['step', 0.4, 0.5], ['step', 0.8, 0.5]], 3: [['pickup', 0.3, 0.6]], 5: [['step', 0.3, 0.4]] },
    trahison: { 5: [['clank', 0.1, 0.8], ['swingW', 0.4, 0.8]], 7: [['whoosh', 0.1, 0.5]], 9: [['spirit', 0.2, 0.6], ['rumble', 0.5, 0.6]] },
    sacrifice: { 3: [['clank', 0.2, 0.5]], 4: [['slam', 0.3, 0.8], ['boom', 0.35, 0.8]], 5: [['bell', 0.3, 0.5]], 6: [['spirit', 0.3, 0.7]], 7: [['learn', 0.5, 0.6]] },
    wake: { 0: [['splash', 0.6, 0.3]], 1: [['hurt', 0.2, 0.25]], 5: [['hum', 0.2, 0.5]] },
    camp: { 0: [['crackle', 1.5, 0.6], ['place', 0.4, 0.4]], 1: [['crackle', 0.3, 0.5], ['cook', 0.5, 0.4]] },
    tarte: { 0: [['crackle', 0.4, 0.5]], 1: [['msg', 0.4, 0.8]], 3: [['eat', 0.2, 0.6], ['flash', 1.2, 0.8]] },
    dessin: { 0: [['pickup', 0.3, 0.5]] },
    portail_indice: { 0: [['hum', 0.3, 0.5]], 1: [['spirit', 0.3, 0.5]], 2: [['unlock', 0.3, 0.6]] },
    portail_ouvert: { 0: [['unlock', 0.0, 0.6], ['unlock', 0.62, 0.6], ['unlock', 1.25, 0.6], ['unlock', 1.87, 0.6], ['unlock', 2.5, 0.7], ['portalOpen', 3.1, 0.8]] },
    hall: { 0: [['step', 0.5, 0.4], ['step', 0.9, 0.4], ['step', 1.3, 0.4]], 1: [['arrive', 0.3, 0.5]] },
    forge: { 0: [['hitStone', 0.2, 0.7], ['hitStone', 1.0, 0.7], ['hitStone', 1.8, 0.7]], 2: [['forge', 0.2, 0.7]] },
    routes: { 3: [['spirit', 0.3, 0.5]] },
    verdanse: { 1: [['die', 0.3, 0.3], ['hit', 1.0, 0.4]], 2: [['dash', 0.2, 0.8], ['swingW', 0.6, 0.7]] },
    clairiere: { 1: [['eat', 1.5, 0.5]], 3: [['spirit', 0.1, 0.8], ['flash', 0.3, 0.6]], 4: [['step', 0.5, 0.3]] },
    astrolabe: { 0: [['spirit', 0.3, 0.5]], 4: [['hum', 0.2, 0.6], ['learn', 0.5, 0.6]], 9: [['msg', 0.3, 0.8]] },
    carnet: { 0: [['pickup', 0.2, 0.5], ['pickup', 0.6, 0.4], ['pickup', 1.0, 0.4]], 2: [['deny', 0.3, 0.5]] },
    cycle: { 1: [['clank', 0.1, 0.5], ['clank', 0.5, 0.5], ['clank', 0.9, 0.5]], 3: [['rumble', 0.2, 0.5]] },
    vesper: { 0: [['steam', 0.3, 0.6], ['crackle', 0.2, 0.5]], 1: [['chains', 0.1, 0.8]], 3: [['chains', 0.1, 0.8]], 6: [['pickup', 0.3, 0.5]] },
    naia_perd: { 1: [['step', 0.5, 0.4]], 3: [['tear', 1.4, 0.8]] },
    recomposition: { 0: [['rumble', 0.2, 0.7], ['portalOpen', 0.5, 0.5]], 3: [['rumble', 0.3, 0.6]], 8: [['hum', 0.2, 0.6]] },
    festin: { 1: [['spirit', 0.3, 0.7]], 2: [['spirit', 0.3, 0.8]], 3: [['chainBreak', 0.3, 0.8], ['chainBreak', 0.8, 0.7], ['chainBreak', 1.3, 0.6]] },
    gouvernail: { 0: [['crackle', 0.2, 0.5], ['pickup', 1.2, 0.5], ['pickup', 2.3, 0.5], ['pickup', 3.4, 0.5]], 2: [['bell', 0.1, 0.9], ['forge', 0.1, 0.5]] },
    vide: { 0: [['hum', 0.2, 0.4], ['whoosh', 1.0, 0.3]] },
    postgen: { 0: [['hum', 0.2, 0.5], ['flash', 3.1, 0.5]], 1: [['step', 0.6, 0.3]], 2: [['msg', 1.2, 0.7]] },
  };
  function cue(id, i) {
    const list = CUES[id] && CUES[id][i]; if (!list || !I.Sfx) return;
    list.forEach(function (q) { const fire = function () { if (A.id === id && A.i === i) I.Sfx.play(q[0], q[2]); }; if (q[1] > 0) setTimeout(fire, q[1] * 1000); else fire(); });
  }

  const Anim = {
    has: function (id) { return !!SCENES[id]; },
    cueNames: function () { const o = {}; for (const id in CUES) for (const i in CUES[id]) CUES[id][i].forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); },
    bg: function (id) { return SCENES[id] ? SCENES[id].bg : null; },
    /** Dessine le tableau de la scène c (après le décor). */
    draw: function (g, c, dt, S) {
      const sc = SCENES[c.id]; if (!sc) return;
      if (A.id !== c.id) { A.id = c.id; A.st = {}; A.spin = 0; A.wheel = 0; A.t7 = 0; A.i = -2; }
      if (A.i !== c.i) { A.i = c.i; if (c.i >= 0) cue(c.id, c.i); } // un bruitage par réplique (retardé si besoin)
      A.S = S;
      sc.draw(g, c, dt, c.t - c.lt0);
    },
    reset: function () { A.id = null; A.st = {}; A.i = -2; },
    /** Pour les tableaux d'autres fichiers (saga-anim.js) : ajouter un tableau, des bruitages, et réutiliser les outils de dessin. */
    add: function (id, def) { SCENES[id] = def; },
    addCues: function (id, o) { CUES[id] = o; },
    api: { actor: actor, ell: ell, glow: glow, grad: grad, starsBg: starsBg, sparks: sparks, fire: fire, heart: heart, rnd: rnd, clamp: clamp, ease: ease, st: function () { return A.st; } },
  };
  I.StoryAnim = Anim;
})((window.Iles = window.Iles || {}));
