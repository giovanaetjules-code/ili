/*
 * Menu triche / débogage (F3, ou ?debug dans l'adresse) : barre rapide toujours visible + onglets (Joueur, Objets, Monde, Histoire, Infos, Journal, Outils) :
 * lieux et dimensions, invincible, traverse-murs, vitesse, temps (figé, accéléré), objets par catégorie, monstres à faire apparaître, étape d'histoire, drapeaux, scènes, journal d'erreurs, rapport de bug.
 * Ne touche qu'à l'état LOCAL (solo ou hôte) : en coop, un invité ne peut pas tricher. Rien n'est sauvegardé par ce module.
 */
(function (I) {
  const LOG = [], MAXLOG = 60, T0 = performance.now();
  const stamp = function () { return ((performance.now() - T0) / 1000).toFixed(1) + 's'; };
  const log = function (kind, msg) { LOG.push({ k: kind, t: stamp(), m: String(msg).slice(0, 500) }); if (LOG.length > MAXLOG) LOG.shift(); if (UI.el) UI.dirtyLog = true; };
  // le journal d'erreurs capte tout, même quand le panneau est fermé
  window.addEventListener('error', function (e) { log('erreur', (e.message || 'erreur') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { log('promesse', e.reason && e.reason.message || e.reason); });
  ['error', 'warn'].forEach(function (k) { const o = console[k]; console[k] = function () { try { log(k === 'error' ? 'console.error' : 'console.warn', Array.prototype.slice.call(arguments).map(String).join(' ')); } catch (_) {} return o.apply(console, arguments); }; });

  const C = { god: false, hun: false, noclip: false, freeze: false, tmul: 1, speed: 1, fps: 0, ms: 0, draw: 0 };
  // traverse-murs et vitesse : on enveloppe le déplacement du joueur local seulement
  const mv = I.collision.moveEntity;
  I.collision.moveEntity = function (world, e, dx, dy) {
    const g = I.debug && I.debug.game;
    if (g && g.local && (e === g.local)) { dx *= C.speed; dy *= C.speed; if (C.noclip) { e.x += dx; e.y += dy; return; } }
    return mv.call(this, world, e, dx, dy);
  };

  const el = function (tag, attrs, kids) {
    const n = document.createElement(tag); attrs = attrs || {};
    for (const k in attrs) { if (k === 'text') n.textContent = attrs[k]; else if (k === 'on') for (const ev in attrs.on) n.addEventListener(ev, attrs.on[ev]); else if (k === 'style') n.style.cssText = attrs[k]; else n.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  };
  const CSS = '#dbg{position:fixed;top:0;right:0;bottom:0;width:404px;z-index:99999;background:rgba(8,10,18,.94);color:#cfe3ff;font:12px/1.35 ui-monospace,Consolas,monospace;overflow:auto;border-left:2px solid #19e6ff;padding:6px 8px 40px;box-sizing:border-box}' +
    '#dbg *{box-sizing:border-box}#dbg h1{font-size:13px;margin:2px 0 6px;color:#19e6ff;display:flex;justify-content:space-between;align-items:center}' +
    '#dbg details{border:1px solid #243049;margin:5px 0;background:#0c1222}#dbg summary{cursor:pointer;padding:4px 6px;color:#ffb21a;font-weight:bold;user-select:none}' +
    '#dbg .b{padding:4px 6px 6px}#dbg button{background:#17233f;color:#cfe3ff;border:1px solid #2f4a7a;padding:6px 9px;margin:2px 2px 2px 0;font:inherit;cursor:pointer;border-radius:4px}#dbg .g{display:grid;grid-template-columns:1fr 1fr;gap:3px}#dbg .g button{margin:0}#dbg .tabs{display:flex;flex-wrap:wrap;gap:2px;margin:4px 0}#dbg .tabs button{flex:1;padding:5px 3px;font-size:11px}#dbg .tabs button.cur{background:#19e6ff;color:#001018;border-color:#19e6ff;font-weight:bold}#dbg .q{position:sticky;top:0;background:#080b14;padding:3px 0;border-bottom:1px solid #243049;z-index:2}#dbg h3{margin:8px 0 3px;color:#ffb21a;font-size:12px}#dbg .hd{color:#8aa3cc;font-size:11px;margin:2px 0 4px}#dbg .chips button{padding:3px 7px;font-size:11px}#dbg.side{right:auto;left:0;border-left:0;border-right:2px solid #19e6ff}' +
    '#dbg button:hover{background:#24385f}#dbg button.on{background:#0f6b4a;border-color:#2dff8f;color:#fff}#dbg button.r{border-color:#a33;color:#ffb0b0}' +
    '#dbg input,#dbg select,#dbg textarea{background:#05080f;color:#cfe3ff;border:1px solid #2f4a7a;font:inherit;padding:3px 5px;margin:2px 2px 2px 0;max-width:100%}#dbg textarea{width:100%;height:110px}' +
    '#dbg .kv{display:grid;grid-template-columns:96px 1fr;gap:1px 6px}#dbg .kv b{color:#8aa3cc;font-weight:normal}#dbg .e{color:#ff8a8a}#dbg .w{color:#ffd37a}#dbg .ok{color:#7dffb0}' +
    '#dbg .lg{max-height:170px;overflow:auto;background:#05080f;border:1px solid #243049;padding:3px;white-space:pre-wrap;word-break:break-word}#dbgbtn{position:fixed;left:6px;bottom:6px;z-index:99998;opacity:.35;background:#0c1222;color:#19e6ff;border:1px solid #19e6ff;border-radius:4px;font:12px monospace;padding:2px 6px;cursor:pointer}#dbgbtn:hover{opacity:1}';

  const UI = {
    el: null, open: false, secs: {}, dirtyLog: true,
    g: function () { return I.debug && I.debug.game; },
    p: function () { const g = this.g(); return g && g.local; },
    st: function () { const g = this.g(); return g && g.state; },
    emit: function (ev) { try { if (ev.length && I.debug.handleEvents) I.debug.handleEvents(ev); } catch (e) { log('debug', e.message); } },
    toast: function (t) { this.msg.textContent = t; clearTimeout(this._tt); this._tt = setTimeout(function () { UI.msg.textContent = ''; }, 3000); },
    btn: function (label, fn, cls) { return el('button', { text: label, class: cls || '', on: { click: function (e) { try { fn(e); } catch (x) { log('debug', x.message); UI.toast('Erreur : ' + x.message); } } } }); },
    togs: {},
    syncTog: function (key) { (this.togs[key] || []).forEach(function (t) { t.b.className = C[key] ? 'on' : ''; t.b.textContent = t.label + ' : ' + (C[key] ? 'OUI' : 'non'); }); },
    toggle: function (label, key, extra) { const b = this.btn(label, function () { C[key] = !C[key]; UI.syncTog(key); if (extra) extra(); }); (this.togs[key] = this.togs[key] || []).push({ b: b, label: label }); this.syncTog(key); return b; },
    sec: function (id, title, build) { const page = el('div', { style: 'display:none' }); build(page); this.pages[id] = page; this.body.appendChild(page); const t = this.btn(title, function () { UI.tab(id); }); this.tabbar.appendChild(t); this.tabbtn[id] = t; return page; },
    tab: function (id) { for (const k in this.pages) { this.pages[k].style.display = k === id ? '' : 'none'; this.tabbtn[k].className = k === id ? 'cur' : ''; } this.curTab = id; if (id === 'info' || id === 'log') this.refresh(true); },
    h: function (box, t, hint) { box.appendChild(el('h3', { text: t })); if (hint) box.appendChild(el('div', { class: 'hd', text: hint })); },
    grid: function (box, items) { const g = el('div', { class: 'g' }); items.forEach(function (i) { g.appendChild(i); }); box.appendChild(g); return g; },
    kv: function (box) { const g = el('div', { class: 'kv' }), m = {}; box.appendChild(g); return { set: function (k, v, cls) { if (!m[k]) { const a = el('b', { text: k }), b = el('span'); g.appendChild(a); g.appendChild(b); m[k] = b; } if (m[k].textContent !== String(v)) m[k].textContent = v; m[k].className = cls || ''; } }; },
    go: function (to) { const g = this.g(), p = this.p(), ev = []; if (!p) return; const ok = I.dimension.go(g.state, p, to, ev); this.emit(ev); this.toast(ok ? 'Voyage → ' + to : 'Voyage déjà en cours'); },
    setHour: function (h) { const s = this.st(); s.time.minutes = Math.floor(s.time.minutes / 1440) * 1440 + h * 60; },

    build: function () {
      document.head.appendChild(el('style', { text: CSS }));
      const root = this.el = el('div', { id: 'dbg', style: 'display:none' }); this.pages = {}; this.tabbtn = {};
      ['keydown', 'keyup', 'keypress'].forEach(function (k) { root.addEventListener(k, function (e) { if (k === 'keydown' && e.code === 'F3') return; e.stopPropagation(); }); }); // taper dans un champ ne joue pas
      root.addEventListener('wheel', function (e) { e.stopPropagation(); });
      this.msg = el('span', { style: 'color:#7dffb0;font-weight:normal;font-size:11px;flex:1;text-align:center' });
      root.appendChild(el('h1', {}, [el('span', { text: 'MENU TRICHE · F3' }), this.msg, this.btn('◀▶', function () { root.classList.toggle('side'); }), this.btn('×', function () { UI.show(false); })]));
      this.head = el('div', { class: 'hd' }); root.appendChild(this.head);
      const q = el('div', { class: 'q' }); this.quick = q; root.appendChild(q);
      this.tabbar = el('div', { class: 'tabs' }); root.appendChild(this.tabbar);
      this.body = el('div'); root.appendChild(this.body); document.body.appendChild(root);
      this.buildQuick(); this.buildPlayer(); this.buildItems(); this.buildWorld(); this.buildStory(); this.buildInfo(); this.buildLog(); this.buildTools(); this.tab('player');
    },
    buildQuick: function () {
      const q = this.quick, t = this.toggle.bind(this);
      this.grid(q, [this.btn('❤ Soigner', function () { const p = UI.p(); p.hp = I.vitals.maxOf(p); p.hun = I.vitals.MAXHUN; }), t('Invincible', 'god'), t('Traverse-murs', 'noclip'), t('Jamais faim', 'hun'),
        this.btn('Lobby', function () { UI.go('lobby'); }), this.btn('Cybercité', function () { UI.go('cyber'); }), this.btn('☀ Midi', function () { UI.setHour(12); }), this.btn('☾ Nuit', function () { UI.setHour(23); })]);
    },
    buildInfo: function () { this.sec('info', 'Infos', function (b) { UI.info = UI.kv(b); }); },
    buildWorld: function () {
      this.sec('world', 'Monde', function (b) {
        UI.h(b, 'Aller dans…', 'Voyage avec le fondu normal.');
        UI.grid(b, [['Île principale', 'home'], ['Lobby', 'lobby'], ['Cybercité', 'cyber'], ['Galerie du Collectionneur', 'collector'], ['Le Réel', 'real'], ['Dimension aléatoire', null]].map(function (d) { return UI.btn(d[0], function () { UI.go(d[1] || 'd:' + (1 + Math.floor(Math.random() * 999999))); }); }));
        const seed = el('input', { placeholder: 'graine (nombre)', size: '12' }), dim = el('input', { placeholder: 'id (h:3, t:1, g:…)', size: '14' });
        b.appendChild(el('div', {}, [seed, UI.btn('Dimension', function () { if (/^\d{1,10}$/.test(seed.value)) UI.go('d:' + seed.value); else UI.toast('graine : un nombre'); })]));
        b.appendChild(el('div', {}, [dim, UI.btn('Lieu (id)', function () { if (dim.value) UI.go(dim.value.trim()); })]));
        UI.h(b, 'Se téléporter', 'Case = pixels / 16.');
        const tx = el('input', { placeholder: 'x', size: '5' }), ty = el('input', { placeholder: 'y', size: '5' });
        const snap = function () { const p = UI.p(), w = UI.st().world; if (I.debug.cam && I.debug.cam.snapTo) I.debug.cam.snapTo(p.x, p.y - 8, w.W * I.config.TILE, w.H * I.config.TILE); };
        b.appendChild(el('div', {}, [tx, ty, UI.btn('Aller à la case', function () { const p = UI.p(), w = UI.st().world, x = parseFloat(tx.value), y = parseFloat(ty.value); if (!isFinite(x) || !isFinite(y)) return UI.toast('x et y'); p.x = Math.max(1, Math.min(w.W - 1, x)) * I.config.TILE; p.y = Math.max(1, Math.min(w.H - 1, y)) * I.config.TILE; snap(); })]));
        UI.grid(b, [UI.btn('Point d\'apparition', function () { const p = UI.p(), w = UI.st().world; if (w.spawn) { p.x = w.spawn.x; p.y = w.spawn.y; snap(); } }), UI.btn('Centre du monde', function () { const p = UI.p(), w = UI.st().world; p.x = w.W * 8; p.y = w.H * 8; snap(); }),
          UI.btn('+20 cases à droite', function () { UI.p().x += 320; snap(); }), UI.btn('+20 cases en bas', function () { UI.p().y += 320; snap(); })]);
        UI.h(b, 'Monstres', 'Dans les dimensions et les donjons (là où il y a des monstres).');
        const sp = el('input', { type: 'number', value: '0', min: '0', max: '40', style: 'width:60px' }), tr = el('select', {}, [0, 1, 2, 3].map(function (v) { return el('option', { value: v, text: 'niveau ' + v }); })), nn = el('input', { type: 'number', value: '3', min: '1', max: '20', style: 'width:54px' });
        b.appendChild(el('div', {}, [el('span', { text: 'espèce ' }), sp, tr, el('span', { text: ' ×' }), nn]));
        UI.grid(b, [UI.btn('Faire apparaître', function () {
          const w = UI.st().world, p = UI.p(); if (!w.D || !w.mobs || !I.mobGen) return UI.toast('pas de monstres dans ce lieu');
          const cnt = (I.mobGen.count ? I.mobGen.count(w.D) : 8) || 8, si = Math.max(0, Math.min(cnt - 1, sp.value | 0)); let n = 0;
          for (let i = 0; i < Math.max(1, Math.min(20, nn.value | 0)); i++) { const a = Math.random() * 6.283, d = 60 + Math.random() * 60; w.mobs.push(I.mobs.make(w, si, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { id: 'dbg' + Date.now() + '_' + i, tier: +tr.value, elite: false, k: i })); n++; }
          UI.toast(n + ' monstre(s), espèce ' + si + ' / ' + cnt);
        }), UI.btn('Supprimer tous les monstres', function () { const w = UI.st().world; const n = w.mobs ? w.mobs.length : 0; if (w.mobs) w.mobs.length = 0; UI.toast(n + ' supprimé(s)'); }, 'r')]);
      });
    },
    buildPlayer: function () {
      this.sec('player', 'Joueur', function (b) {
        UI.h(b, 'État');
        UI.grid(b, [UI.btn('❤ Soigner à fond', function () { const p = UI.p(); p.hp = I.vitals.maxOf(p); p.hun = I.vitals.MAXHUN; }), UI.btn('PV à 1', function () { UI.p().hp = 1; }), UI.btn('Faim à 0', function () { UI.p().hun = 0; }), UI.btn('Mourir', function () { UI.p().hp = 0; }, 'r'),
          UI.btn('+1000 XP', function () { const ev = []; I.talents.give(UI.p(), 1000, ev); UI.emit(ev); }), UI.btn('+10 000 XP', function () { const ev = []; I.talents.give(UI.p(), 10000, ev); UI.emit(ev); })]);
        UI.h(b, 'Mouvement');
        const sp = el('select', {}, [1, 2, 4, 8].map(function (v) { return el('option', { value: v, text: 'Vitesse ×' + v }); })); sp.addEventListener('change', function () { C.speed = +sp.value; });
        UI.grid(b, [UI.toggle('Traverse-murs', 'noclip'), UI.toggle('Invincible', 'god'), UI.toggle('Jamais faim', 'hun'), sp]);
        UI.h(b, 'Temps', 'Heure du jour et vitesse d\'écoulement.');
        UI.grid(b, [UI.btn('Aube 6h', function () { UI.setHour(6); }), UI.btn('Midi', function () { UI.setHour(12); }), UI.btn('Crépuscule 18h30', function () { UI.setHour(18.5); }), UI.btn('Nuit 23h', function () { UI.setHour(23); }), UI.btn('Minuit', function () { UI.setHour(0); }), UI.btn('Jour suivant', function () { UI.st().time.minutes += 1440; })]);
        const tm = el('input', { type: 'range', min: '0', max: '1439', step: '10', style: 'width:100%' }); tm.addEventListener('input', function () { UI.setHour((+tm.value) / 60); }); b.appendChild(tm);
        const ts = el('select', {}, [['×1', 1], ['×5', 5], ['×20', 20], ['×60', 60]].map(function (v) { return el('option', { value: v[1], text: 'Temps ' + v[0] }); })); ts.addEventListener('change', function () { C.tmul = +ts.value; });
        UI.grid(b, [UI.toggle('Temps figé', 'freeze', function () { C.frozenAt = UI.st().time.minutes; }), ts]);
      });
    },
    buildItems: function () {
      this.sec('items', 'Objets', function (b) {
        const q = el('input', { placeholder: 'rechercher (nom ou id)', style: 'width:100%;padding:6px' }), res = el('div'), chips = el('div', { class: 'chips' });
        let cat = null;
        const FILT = { 'Tout': null, 'Outils': function (i) { return i.tool; }, 'Armures': function (i) { return i.armor; }, 'Meubles & blocs': function (i) { return i.place; }, 'Artefacts': function (i) { return i.artifact; }, 'Pierres': function (i) { return i.stone; }, 'Graines': function (i) { return i.seed; }, 'Rares': function (i) { return i.rare; }, 'Lumières': function (i) { return i.light; } };
        const add = function (id, n) { const p = UI.p(), left = p.inv.add(id, n); UI.toast((n - left) + ' × ' + (I.ITEMS[id] ? I.ITEMS[id].name : id) + (left ? ' (sac plein : ' + left + ' perdus)' : '')); };
        const list = function () { const s = q.value.trim().toLowerCase(), f = cat && FILT[cat]; return (I.ITEM_ORDER && I.ITEM_ORDER.length ? I.ITEM_ORDER : Object.keys(I.ITEMS)).filter(function (id) { const it = I.ITEMS[id]; return it && (!f || f(it)) && (!s || id.toLowerCase().indexOf(s) >= 0 || String(it.name).toLowerCase().indexOf(s) >= 0); }); };
        const render = function () {
          res.textContent = ''; const ids = list(); res.appendChild(el('div', { class: 'hd', text: ids.length + ' objet(s)' + (ids.length > 40 ? ' · 40 affichés, précise ou filtre' : '') }));
          ids.slice(0, 40).forEach(function (id) { res.appendChild(el('div', { style: 'border-top:1px solid #1a2540;padding:2px 0' }, [UI.btn('+1', function () { add(id, 1); }), UI.btn('+16', function () { add(id, 16); }), UI.btn('+64', function () { add(id, 64); }), el('span', { text: ' ' + I.ITEMS[id].name + ' ', style: 'color:#fff' }), el('span', { text: id, style: 'color:#6f86ad' })])); });
        };
        Object.keys(FILT).forEach(function (k) { const bt = UI.btn(k, function () { cat = k === 'Tout' ? null : k; Array.prototype.forEach.call(chips.children, function (c) { c.className = c.textContent === k ? 'on' : ''; }); render(); }); if (k === 'Tout') bt.className = 'on'; chips.appendChild(bt); });
        q.addEventListener('input', render); b.appendChild(q); b.appendChild(chips);
        UI.grid(b, [UI.btn('Ajouter 1 de chaque (liste)', function () { const p = UI.p(); let n = 0; list().forEach(function (id) { if (!p.inv.add(id, 1)) n++; }); UI.toast(n + ' objets ajoutés (selon la place)'); }), UI.btn('Vider le sac', function () { const p = UI.p(); if (confirm('Vider tout le sac ?')) p.inv.slots.forEach(function (s, i) { if (s) p.inv.slots[i] = null; }); }, 'r')]);
        b.appendChild(res); render();
      });
    },
    buildStory: function () {
      this.sec('story', 'Histoire', function (b) {
        UI.h(b, 'État de l\'histoire'); UI.storyKv = UI.kv(b);
        const f = function () { return UI.st().progress.flags; };
        UI.h(b, 'Étape de la nouvelle histoire', 'Change l\'étape tout de suite (mode histoire seulement).');
        const steps = (I.SAGA && I.SAGA.STEPS) || [], g = el('div', { class: 'g' });
        steps.forEach(function (st) { g.appendChild(UI.btn(st, function () { const s = I.saga.st(UI.st()); if (!s) return UI.toast('pas en mode histoire'); s.step = st; s.sig = null; s.tt = 0; UI.toast('étape → ' + st); })); }); b.appendChild(g);
        UI.h(b, 'Débloquer');
        UI.grid(b, [UI.btn('Donner la Main de Dieu', function () { f().godHand = true; UI.toast('Main de Dieu débloquée'); }), UI.btn('Retirer la Main', function () { delete f().godHand; }),
          UI.btn('Rencontre : 0', function () { f().love = 0; UI.toast('love = 0'); }), UI.btn('Rencontre : 1', function () { f().love = 1; }), UI.btn('Rencontre : 2', function () { f().love = 2; }), UI.btn('Rencontre : finie', function () { f().love = 3; })]);
        UI.h(b, 'Jouer une scène');
        const sc = el('select', { style: 'width:100%' }, Object.keys((I.STORY && I.STORY.SCENES) || {}).sort().map(function (s) { return el('option', { value: s, text: s }); }));
        b.appendChild(sc); b.appendChild(UI.btn('▶ Jouer la scène', function () { if (I.StoryUI) I.StoryUI.onEvent({ type: 'scene', id: sc.value, who: [UI.g().localId] }); }));
        UI.h(b, 'Drapeaux (JSON)', 'progress.flags : modifie puis « Appliquer ».');
        const ta = el('textarea', { spellcheck: 'false' }); b.appendChild(ta);
        UI.grid(b, [UI.btn('Afficher', function () { ta.value = JSON.stringify(f(), null, 1); }), UI.btn('Appliquer', function () { try { const o = JSON.parse(ta.value), fl = f(); Object.keys(fl).forEach(function (k) { delete fl[k]; }); Object.assign(fl, o); UI.toast('drapeaux appliqués'); } catch (e) { UI.toast('JSON invalide : ' + e.message); } }, 'r')]);
      });
    },
    buildLog: function () {
      this.sec('log', 'Journal', function (b) {
        UI.h(b, 'Erreurs captées', 'JavaScript, promesses, console.error / warn (même panneau fermé).');
        UI.logBox = el('div', { class: 'lg', style: 'max-height:420px' });
        UI.grid(b, [UI.btn('Copier', function () { UI.copy(UI.logText()); }), UI.btn('Vider', function () { LOG.length = 0; UI.dirtyLog = true; }), UI.btn('Test erreur', function () { console.error('erreur de test (débogage)'); }), UI.btn('Test plantage', function () { setTimeout(function () { throw new Error('plantage de test (débogage)'); }, 0); })]);
        b.appendChild(UI.logBox);
      });
    },
    buildTools: function () {
      this.sec('tools', 'Outils', function (b) {
        UI.h(b, 'Pour me signaler un problème', 'Clique « Copier le rapport » et colle-le moi : il contient tout (lieu, position, drapeaux, erreurs…).');
        UI.grid(b, [UI.btn('📋 Copier le rapport de bug', function () { UI.copy(UI.report()); }), UI.btn('📷 Capture d\'écran', function () { const c = document.querySelector('canvas'); if (!c) return; c.toBlob(function (bl) { el('a', { href: URL.createObjectURL(bl), download: 'iles-capture-' + Date.now() + '.png' }).click(); }); }),
          UI.btn('Copier l\'état (JSON)', function () { UI.copy(JSON.stringify(UI.g().snapshot())); }), UI.btn('💾 Sauvegarder', function () { if (I.debug.app && I.debug.app.saveNow) { I.debug.app.saveNow('debug'); UI.toast('sauvegarde demandée'); } }),
          UI.btn('Recharger la page', function () { location.reload(); }), UI.btn('Vider les caches Cybercité', function () { if (I.CyberArt && I.CyberArt.bake) I.CyberArt.bake(); UI.toast('caches vidés'); })]);
        b.appendChild(el('div', { text: 'F3 : ouvrir / fermer. ?debug dans l\'adresse : ouvert au démarrage. ◀▶ : change le côté du panneau.', class: 'hd', style: 'margin-top:8px' }));
      });
    },

    logText: function () { return LOG.map(function (l) { return '[' + l.t + '] ' + l.k + ' : ' + l.m; }).join('\n') || '(vide)'; },
    report: function () {
      const g = this.g(), s = g.state, p = g.local, f = s.progress.flags, sg = I.saga && I.saga.st(s);
      return ['RAPPORT DE BUG · Les Îles Dérivantes', 'date : ' + new Date().toISOString(), 'navigateur : ' + navigator.userAgent, 'écran : ' + innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1),
        'lieu : ' + s.dim + ' (' + s.world.W + '×' + s.world.H + ')  position : ' + Math.round(p.x / 16) + ',' + Math.round(p.y / 16), 'heure : jour ' + (Math.floor(s.time.minutes / 1440) + 1) + ' ' + this.hhmm(s.time.minutes),
        'PV ' + Math.round(p.hp) + ' · faim ' + Math.round(p.hun), 'histoire : ' + (sg ? sg.step : 'non'), 'drapeaux : ' + JSON.stringify(f), 'FPS ' + C.fps.toFixed(0) + ' · image ' + C.ms.toFixed(1) + ' ms · dessin ' + C.draw.toFixed(1) + ' ms',
        'triches actives : ' + ['god', 'hun', 'noclip'].filter(function (k) { return C[k]; }).join(',') + (C.speed > 1 ? ' vitesse×' + C.speed : ''), '--- journal ---', this.logText()].join('\n');
    },
    copy: function (t) { const done = function () { UI.toast('copié (' + t.length + ' caractères)'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { UI.fallback(t); }); else UI.fallback(t); },
    fallback: function (t) { const a = el('a', { href: URL.createObjectURL(new Blob([t], { type: 'text/plain' })), download: 'iles-debug.txt' }); a.click(); this.toast('téléchargé (iles-debug.txt)'); },
    hhmm: function (m) { m = Math.floor(m % 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); },

    show: function (v) { this.open = v === undefined ? !this.open : v; this.el.style.display = this.open ? '' : 'none'; if (this.open) this.refresh(true); },
    refresh: function () {
      if (!this.open) return; const g = this.g(); if (!g || !g.state || !g.local) return; const s = g.state, p = g.local, w = s.world, K = I.config.TILE, k = this.info, tx = Math.floor(p.x / K), ty = Math.floor(p.y / K);
      this.head.textContent = C.fps.toFixed(0) + ' FPS · ' + s.dim + ' · case ' + tx + ',' + ty + ' · PV ' + Math.round(p.hp) + ' · ' + this.hhmm(s.time.minutes);
      k.set('FPS', C.fps.toFixed(0) + '  (' + C.ms.toFixed(1) + ' ms/image)', C.fps < 30 ? 'e' : C.fps < 50 ? 'w' : 'ok'); k.set('Dessin', C.draw.toFixed(1) + ' ms', C.draw > 16 ? 'w' : '');
      k.set('Lieu', s.dim + '  ' + w.W + '×' + w.H); k.set('Position', Math.round(p.x) + ',' + Math.round(p.y) + '  case ' + tx + ',' + ty + (w.zoneAt ? '  zone ' + w.zoneAt(tx, ty) : ''));
      k.set('Objets/mobs', (w.objects ? w.objects.length : 0) + ' / ' + (w.mobs ? w.mobs.length : 0) + '  butins ' + (w.drops ? w.drops.length : 0)); k.set('Joueurs', Object.keys(s.players).length + (g.net ? '  (réseau)' : ''));
      k.set('Heure', 'jour ' + (Math.floor(s.time.minutes / 1440) + 1) + '  ' + this.hhmm(s.time.minutes)); k.set('PV / faim', Math.round(p.hp) + ' / ' + Math.round(p.hun));
      const sg = I.saga && I.saga.st(s); k.set('Histoire', sg ? sg.step + (sg.on ? '' : ' (inactive)') : 'aucune'); k.set('Voyage', p.travelTo || '—');
      k.set('Écran', innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1)); const pm = performance.memory; if (pm) k.set('Mémoire JS', (pm.usedJSHeapSize / 1048576).toFixed(0) + ' Mo'); k.set('Erreurs', LOG.filter(function (l) { return l.k !== 'console.warn'; }).length, LOG.some(function (l) { return l.k === 'erreur' || l.k === 'promesse'; }) ? 'e' : 'ok');
      const f = s.progress.flags, sk = this.storyKv; if (sk) { sk.set('godHand', f.godHand ? 'oui' : 'non'); sk.set('love', f.love | 0); sk.set('dimCount', f.dimCount | 0); }
      if (this.dirtyLog) { this.dirtyLog = false; this.logBox.textContent = ''; LOG.slice(-40).forEach(function (l) { UI.logBox.appendChild(el('div', { class: l.k === 'console.warn' ? 'w' : 'e', text: '[' + l.t + '] ' + l.k + ' : ' + l.m })); }); this.logBox.scrollTop = 1e9; }
    },
  };

  // cadence : FPS mesuré, tricheries appliquées, rafraîchissement du panneau
  let last = performance.now(), acc = 0, n = 0, wrapped = false;
  const loop = function (now) {
    const dt = now - last; last = now; acc += dt; n++; if (acc >= 500) { C.fps = n * 1000 / acc; C.ms = acc / n; acc = 0; n = 0; if (UI.open) UI.refresh(); }
    if (!wrapped && I.debug && I.debug.renderer && I.debug.renderer.draw) { const r = I.debug.renderer, d = r.draw; r.draw = function () { const t = performance.now(), v = d.apply(this, arguments); C.draw += (performance.now() - t - C.draw) * 0.1; return v; }; wrapped = true; }
    const st = UI.st(); if (st && st.time) { if (C.freeze) { if (C.frozenAt === undefined) C.frozenAt = st.time.minutes; st.time.minutes = C.frozenAt; } else if (C.tmul > 1) st.time.minutes += (C.tmul - 1) * (I.config.MINUTES_PER_SECOND || 1) * dt / 1000; }
    const p = UI.p(); if (p && (C.god || C.hun)) { if (C.god) { p.invul = Math.max(p.invul || 0, 0.6); p.hp = Math.max(p.hp, I.vitals.maxOf(p)); } if (C.hun) p.hun = I.vitals.MAXHUN; }
    requestAnimationFrame(loop);
  };

  const start = function () {
    UI.build(); requestAnimationFrame(loop);
    window.addEventListener('keydown', function (e) { if (e.code === 'F3') { e.preventDefault(); UI.show(); } });
    const b = el('button', { id: 'dbgbtn', text: 'debug', title: 'Écran de débogage (F3)', on: { click: function () { UI.show(); } } }); if (/[?&]debug/.test(location.search)) { document.body.appendChild(b); UI.show(true); }
    I.DebugUI = UI;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})((window.Iles = window.Iles || {}));
