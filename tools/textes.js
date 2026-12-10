/*
 * TEXTES DE L'HISTOIRE : export / import.
 *   node tools/textes.js export [fichier.md]   → écrit tous les textes du mode histoire (par chapitre) dans un fichier à modifier (défaut : histoire-textes.md)
 *   node tools/textes.js import fichier.md|docx|odt → relit le fichier modifié et écrit src/content/textes-perso.js (chargé automatiquement par le jeu)
 *   node tools/textes.js import nouveau.odt --base ancien.md → ne garde que les textes changés depuis ancien.md
 *   node tools/textes.js reset                  → vide textes-perso.js (le jeu retrouve ses textes d'origine)
 * Format d'une réplique :  Nom (id) : texte      — modifie le texte à volonté, ajoute/retire des lignes, mais ne change pas l'id entre parenthèses.
 *   n = narration · t = titre à l'écran · fx = effet (white, black, shake) · {nom} = le nom du joueur.
 * L'export demande Playwright (comme les autres outils) ; l'import n'a besoin que de Node.
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'src/content/textes-perso.js');

// ---------- plan du document : chapitres → scènes ----------
const PLAN = [
  ['Prologue', 'Le réveil dans la grange, puis le souvenir de la Galerie du Collectionneur.', ['saga_wake', 'saga_wake_a', 'saga_wake_b', 'saga_wake_c', 'saga_flash', 'saga_flash_b']],
  ['Acte 1 · Découverte', 'Le camp, le village, le portail, le lobby, l’enlèvement de Gabin.', ['saga_acte1', 'saga_village_a', 'saga_village_b', 'saga_portail', 'saga_bouton', 'saga_ombre_a', 'saga_ombre_b']],
  ['Chapitre 1 · Les zones d’ombre', 'La Main de Dieu, le Monde de l’ombre, la possession, les cendres.', ['saga_main', 'saga_dieu', 'saga_boss_in', 'saga_boss_hit', 'saga_possede', 'saga_destruction', 'saga_ruines']],
  ['Chapitre 2 · Les deux voisins', 'Odile et Gaspard, le rêve, la Cybercité, la fin.', ['saga_ch2', 'saga_amis', 'saga_reve', 'saga_reveil', 'saga_cyber', 'saga_fin']],
  ['Cybercité · les rencontres', 'Les trois rencontres avec la femme du rêve, puis ses phrases libres.', ['cy_love0', 'cy_love1', 'cy_love2', 'cy_love_x0', 'cy_love_x1', 'cy_love_x2', 'cy_love_x3']],
  ['Répliques de Gabin au camp', 'Ce que Gabin dit quand on lui parle (touche F).', ['saga_talk_tuto', 'saga_talk_repair', 'saga_talk_a', 'saga_talk_b']],
];
const NOMS_QUETE = ['tuto', 'village', 'repair', 'lobby', 'bouton', 'ombre', 'main', 'god', 'shadow', 'finale', 'ruins', 'ch2', 'bed', 'dream', 'awake', 'cyber', 'fin'];

// ---------- export ----------
async function exporter(dest) {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--disable-3d-apis'] }), page = await (await b.newContext()).newPage();
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForTimeout(500);
  const D = await page.evaluate(() => ({ S: Iles.STORY.SCENES, CH: Object.fromEntries(Object.entries(Iles.STORY.CH).map(([k, v]) => [k, v.name])), Q: Iles.SAGA.Q }));
  await b.close();
  const nom = id => id === 'n' ? 'Narration' : id === 't' ? 'TITRE' : id === 'fx' ? 'EFFET' : (D.CH[id] || id);
  const ligne = l => { const i = l.indexOf('|'), id = l.slice(0, i); return nom(id) + ' (' + id + ') : ' + l.slice(i + 1); };
  const used = new Set(), o = [];
  o.push('# Les Îles Dérivantes — textes du mode histoire', '');
  o.push('Comment modifier : change le texte après « : » ; tu peux ajouter, supprimer ou déplacer des lignes. Ne change PAS les identifiants entre parenthèses ni les lignes « Scène … » / « Quête … ».');
  o.push('n = narration · t = titre affiché à l’écran · fx = effet (white, black, shake) · {nom} = le nom du joueur. Quand c’est fini : node tools/textes.js import ce-fichier', '');
  for (const [titre, resume, ids] of PLAN) {
    o.push('# Chapitre — ' + titre, resume, '');
    for (const id of ids) { const s = D.S[id]; if (!s) continue; used.add(id); o.push('## Scène ' + id + (s.bg ? ' (décor : ' + s.bg + ')' : ''), ...s.lines.map(ligne), ''); }
  }
  o.push('# Chapitre — Carnet de quêtes', 'Les textes du carnet (touche K) pendant l’histoire. Quoi / Pourquoi / Comment (une ligne par conseil, commençant par « - ») / Indice.', '');
  for (const id of NOMS_QUETE) { const q = D.Q[id]; if (!q) continue; o.push('## Quête ' + id, 'Titre : ' + q.title, 'Quoi : ' + q.what, 'Pourquoi : ' + q.why, 'Comment :', ...q.how.map(h => '- ' + h), 'Indice : ' + q.hint, ''); }
  const rest = Object.keys(D.S).filter(k => !used.has(k));
  o.push('# Annexe — Ancienne histoire (bêta : Mara, Eli, Célestin, Naïa…)', 'Toujours jouable sous le nom « Histoire (bêta) ». Même format.', '');
  for (const id of rest) { const s = D.S[id]; o.push('## Scène ' + id + (s.bg ? ' (décor : ' + s.bg + ')' : ''), ...s.lines.map(ligne), ''); }
  fs.writeFileSync(dest, o.join('\n'), 'utf8');
  console.log('écrit : ' + dest + ' (' + Object.keys(D.S).length + ' scènes, ' + NOMS_QUETE.length + ' quêtes)');
}

// ---------- lecture d'un .docx / .odt (zip) sans dépendance ----------
function entreeZip(file, nom) {
  const buf = fs.readFileSync(file); let end = buf.length - 22; while (end > 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  const n = buf.readUInt16LE(end + 10); let p = buf.readUInt32LE(end + 16);
  for (let i = 0; i < n; i++) {
    const meth = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + nl);
    if (name === nom) { const ds = lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28), raw = buf.subarray(ds, ds + csz); return (meth === 0 ? raw : zlib.inflateRawSync(raw)).toString('utf8'); }
    p += 46 + nl + el + cl;
  }
  throw new Error(nom + ' introuvable dans ' + file);
}
const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
function paragraphesDocx(file) {
  return entreeZip(file, 'word/document.xml').split(/<\/w:p>/).map(par => dec(par.replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, ' ').replace(/<(?!w:t[ >])[^>]*>/g, '').replace(/<w:t[^>]*>/g, '').replace(/<[^>]*>/g, '')));
}
function paragraphesOdt(file) {
  const x = entreeZip(file, 'content.xml').replace(/<text:s text:c="(\d+)"\/>/g, (m, c) => ' '.repeat(+c)).replace(/<text:s\/>/g, ' ').replace(/<text:(tab|line-break)\/>/g, ' ');
  return x.split(/<\/text:(?:p|h)>/).map(par => dec(par.replace(/^[\s\S]*<text:(?:p|h)[^>]*>/, '').replace(/<[^>]*>/g, '')));
}

// ---------- import ----------
function lire(file) {
  const lignes = /\.docx$/i.test(file) ? paragraphesDocx(file) : /\.odt$/i.test(file) ? paragraphesOdt(file) : fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const scenes = {}, quetes = {}; let cur = null, mode = null, sl = null;
  for (let raw of lignes) {
    const l = raw.replace(/^#+\s*/, '').trim(); if (!l) continue;
    let m;
    if ((m = /^Scène\s+(\S+)/.exec(l))) { sl = []; scenes[m[1]] = sl; mode = 's'; continue; }
    if ((m = /^Quête\s+(\S+)/.exec(l))) { cur = { how: [] }; quetes[m[1]] = cur; mode = 'q'; continue; }
    if (/^(Chapitre|Annexe)\s*[—-]/.test(l)) { cur = null; mode = null; continue; }
    if (mode === 's') { if (sl && (m = /^(.*?)\s*\((\w+)\)\s*:\s?(.*)$/.exec(l))) sl.push(m[2] + '|' + m[3]); continue; }
    if (mode === 'q' && cur) {
      if ((m = /^Titre\s*:\s?(.*)$/.exec(l))) cur.title = m[1]; else if ((m = /^Quoi\s*:\s?(.*)$/.exec(l))) cur.what = m[1]; else if ((m = /^Pourquoi\s*:\s?(.*)$/.exec(l))) cur.why = m[1];
      else if (/^Comment\s*:\s*$/.test(l)) { /* liste ci-dessous */ } else if ((m = /^Indice\s*:\s?(.*)$/.exec(l))) cur.hint = m[1]; else if ((m = /^[-•]\s*(.*)$/.exec(l))) cur.how.push(m[1]);
    }
  }
  return { scenes, quetes };
}
function importer(file, base) {
  let { scenes, quetes } = lire(file);
  if (base) { // --base ancien.md : on ne garde que ce qui a changé par rapport à l'ancien export (les textes du jeu mis à jour depuis ne sont pas écrasés par de vieux textes)
    const b = lire(base), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    for (const k of Object.keys(scenes)) if (b.scenes[k] && same(b.scenes[k], scenes[k])) delete scenes[k];
    for (const k of Object.keys(quetes)) if (b.quetes[k] && same(b.quetes[k], quetes[k])) delete quetes[k];
  }
  const src = '/* Textes personnalisés de l’histoire (généré par tools/textes.js import ; supprime ce contenu avec « node tools/textes.js reset »). */\n(function (I) {\n  if (!I.STORY || !I.STORY.SCENES) return;\n  const SC = ' + JSON.stringify(scenes, null, 1) + ', Q = ' + JSON.stringify(quetes, null, 1) + ';\n  for (const id in SC) if (I.STORY.SCENES[id] && SC[id].length) I.STORY.SCENES[id].lines = SC[id];\n  if (I.SAGA && I.SAGA.Q) for (const id in Q) if (I.SAGA.Q[id]) Object.assign(I.SAGA.Q[id], Q[id]);\n})((window.Iles = window.Iles || {}));\n';
  fs.writeFileSync(OUT, src, 'utf8');
  console.log('écrit : ' + path.relative(ROOT, OUT) + ' (' + Object.keys(scenes).length + ' scènes, ' + Object.keys(quetes).length + ' quêtes) — recharge le jeu.');
}
function reset() { fs.writeFileSync(OUT, '/* Textes personnalisés de l’histoire : vide (textes d’origine). Voir tools/textes.js. */\n', 'utf8'); console.log('textes-perso.js vidé'); }

const [cmd, arg] = process.argv.slice(2);
if (require.main !== module) { /* utilisé comme module (tests) */ }
else if (cmd === 'export') exporter(path.resolve(arg || 'histoire-textes.md')).catch(e => { console.error(e); process.exit(1); });
else if (cmd === 'import' && arg) { const bi = process.argv.indexOf('--base'); importer(path.resolve(arg), bi > 0 ? path.resolve(process.argv[bi + 1]) : null); }
else if (cmd === 'reset') reset();
else console.log('usage : node tools/textes.js export [fichier.md] | import fichier.md|docx|odt [--base ancien.md] | reset');
module.exports = { lire };
