/*
 * Liste des répliques à doubler : écrit VOIX-LISTE.md (lisible) et VOIX-LISTE.csv (tableur) à la racine du jeu.
 *   node tools/voice-list.js
 * Chaque réplique parlée a un identifiant « <scène>_<NN> » : le fichier à fournir est audio/voix/<identifiant>.mp3
 * (narration, titres et effets ne sont pas doublés). Sans fichier, le jeu affiche simplement le texte.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/content/story-data.js'), 'utf8'), { window: win });
const D = win.Iles.STORY;
const pad = n => (n < 10 ? '0' : '') + n;
const isShort = id => /^talk_/.test(id) || /^g_.*_(intro|slain|fed|end)$/.test(id);
const rows = [];
for (const id of Object.keys(D.SCENES)) {
  let n = 0;
  for (const l of D.SCENES[id].lines) {
    const k = l.indexOf('|'), who = l.slice(0, k), text = l.slice(k + 1);
    if (who === 'n' || who === 't' || who === 'fx') continue;
    rows.push({ id: id + '_' + pad(++n), scene: id, short: isShort(id), who: D.CH[who] ? D.CH[who].name : who, whoId: who, text });
  }
}
// La Ville : phrases des habitants (content/town-lines.js) ; fichier ville_<habitant>_<type>_<NN>.mp3
const tw = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'src/content/town-lines.js'), 'utf8'), { window: tw });
const WHEN = { hi: 'Salutation', act: 'Pendant son activité', ask: 'Demande du jour', thx: 'Remerciement', again: 'Déjà fait aujourd’hui', buy: 'Après un échange', bark: 'Phrase spontanée (bulle)', night: 'Derrière la porte, la nuit' };
const townRows = [];
for (const id of Object.keys(tw.Iles.TOWN_LINES)) {
  const L = tw.Iles.TOWN_LINES[id];
  for (const t of ['hi', 'act', 'ask', 'thx', 'again', 'buy', 'bark', 'night']) {
    const list = t === 'ask' ? L.asks : L[t]; if (!list) continue;
    list.forEach((text, i) => townRows.push({ id: 'ville_' + id + '_' + t + '_' + pad(i + 1), who: L.full, role: L.role, when: WHEN[t], text }));
  }
}
const by = {};
for (const r of rows) (by[r.who] = by[r.who] || []).push(r);
let md = '# Les Îles Dérivantes — répliques à doubler\n\n';
md += 'Fichier à fournir pour chaque réplique : `audio/voix/<identifiant>.mp3` (le jeu cherche ce nom exact). Une réplique sans fichier s\'affiche simplement en texte.\n\n';
md += '**' + rows.length + ' répliques** pour ' + Object.keys(by).length + ' voix.\n\n## Par voix\n\n| Voix | Répliques |\n|---|---|\n';
for (const w of Object.keys(by).sort((a, b) => by[b].length - by[a].length)) md += '| ' + w + ' | ' + by[w].length + ' |\n';
for (const w of Object.keys(by).sort()) {
  md += '\n## ' + w + '\n\n| Fichier | Quand | Texte |\n|---|---|---|\n';
  for (const r of by[w]) md += '| `' + r.id + '.mp3` | ' + (r.short ? 'réplique courte' : 'scène') + ' (' + r.scene + ') | ' + r.text.replace(/\|/g, '/') + ' |\n';
}
md += '\n# La Ville — habitants (' + townRows.length + ' répliques)\n\nFichier : `audio/voix/ville_<habitant>_<type>_<NN>.mp3`. Chaque habitant a plusieurs phrases de chaque sorte : le jeu en tire une au hasard.\n';
let cur = '';
for (const r of townRows) { if (r.who !== cur) { cur = r.who; md += '\n## ' + r.who + ' (' + r.role + ')\n\n| Fichier | Moment | Texte |\n|---|---|---|\n'; } md += '| `' + r.id + '.mp3` | ' + r.when + ' | ' + r.text.replace(/\|/g, '/') + ' |\n'; }
fs.writeFileSync(path.join(root, 'VOIX-LISTE.md'), md);
fs.writeFileSync(path.join(root, 'tools', 'voix-data.json'), JSON.stringify({ story: rows, town: townRows }, null, 1)); // lu par tools/voice-xlsx.py
const csv = 'fichier;voix;scene;type;texte\n' + rows.map(r => [r.id + '.mp3', r.who, r.scene, r.short ? 'courte' : 'scène', '"' + r.text.replace(/"/g, '""') + '"'].join(';')).join('\n') + '\n' +
  townRows.map(r => [r.id + '.mp3', r.who, 'La Ville (' + r.role + ')', r.when, '"' + r.text.replace(/"/g, '""') + '"'].join(';')).join('\n') + '\n';
fs.writeFileSync(path.join(root, 'VOIX-LISTE.csv'), csv);
console.log(rows.length + ' répliques d\'histoire + ' + townRows.length + ' de La Ville, ' + Object.keys(by).length + ' voix -> VOIX-LISTE.md, VOIX-LISTE.csv');
for (const w of Object.keys(by)) console.log('  ' + w + ': ' + by[w].length);
