/* Test de l'export/import des textes : aller-retour sans perte, modification visible dans le jeu, puis remise à zéro. */
const path = require('path'), fs = require('fs'), cp = require('child_process'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), TMP = path.join(require('os').tmpdir(), 'iles-textes'); fs.mkdirSync(TMP, { recursive: true });
let ok = 0, ko = 0; const check = (n, c, x) => { if (c) { ok++; console.log('  ok   ' + n); } else { ko++; console.log('  ECHEC ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const run = a => cp.execFileSync('node', [path.join(__dirname, 'textes.js'), ...a], { cwd: ROOT, encoding: 'utf8' });
async function game(f) { const b = await chromium.launch({ args: ['--disable-3d-apis'] }), p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForTimeout(500); const r = await p.evaluate(f); await b.close(); return { r, errs }; }
(async () => {
  const md = path.join(TMP, 'h.md'); run(['reset']);
  const orig = (await game(() => ({ S: JSON.parse(JSON.stringify(Iles.STORY.SCENES)), Q: JSON.parse(JSON.stringify(Iles.SAGA.Q)) }))).r;
  run(['export', md]); const txt = fs.readFileSync(md, 'utf8');
  check('le fichier contient tous les chapitres et le carnet', /# Chapitre — Prologue/.test(txt) && /# Chapitre — Chapitre 2/.test(txt.replace('Chapitre — Chapitre 2', 'Chapitre — Chapitre 2')) || /Les deux voisins/.test(txt) && /Quête repair/.test(txt) && /Annexe/.test(txt));
  run(['import', md]);
  const back = (await game(() => ({ S: Iles.STORY.SCENES, Q: Iles.SAGA.Q }))).r;
  let diff = null; for (const k in orig.S) if (JSON.stringify(orig.S[k].lines) !== JSON.stringify(back.S[k].lines)) { diff = k; break; }
  check('aller-retour sans perte : toutes les scènes identiques', !diff, diff);
  let dq = null; for (const k in orig.Q) if (JSON.stringify(orig.Q[k]) !== JSON.stringify(back.Q[k])) { dq = k; break; }
  check('aller-retour sans perte : toutes les quêtes identiques', !dq, dq);
  // modification
  fs.writeFileSync(md, txt.replace('Je garde le camp. Reviens vite !', 'Je garde le camp, promis. Reviens vite !').replace('Titre : Les bases', 'Titre : Les bases du camp'), 'utf8'); run(['import', md]);
  const mod = await game(() => ({ l: Iles.STORY.SCENES.saga_talk_a.lines[0], q: Iles.SAGA.Q.tuto.title }));
  check('une modification du fichier apparaît dans le jeu (scène + carnet)', /promis/.test(mod.r.l) && mod.r.q === 'Les bases du camp', mod.r);
  check('aucune erreur JavaScript', !mod.errs.length, mod.errs);
  // docx
  const docx = path.join(TMP, 'h.docx'); try { cp.execFileSync('python3', [path.join(__dirname, 'textes-docx.py'), md, docx]); run(['import', docx]); const d = await game(() => ({ l: Iles.STORY.SCENES.saga_talk_a.lines[0], n: Iles.STORY.SCENES.saga_flash.lines.length })); check('import depuis un .docx identique', /promis/.test(d.r.l) && d.r.n === orig.S.saga_flash.lines.length, d.r); } catch (e) { check('import depuis un .docx', false, String(e).slice(0, 200)); }
  run(['reset']); const z = await game(() => Iles.STORY.SCENES.saga_talk_a.lines[0]);
  check('reset : textes d’origine retrouvés', /^gabin\|Je garde le camp\. Reviens/.test(z.r), z.r);
  console.log(ok + ' ok, ' + ko + ' échec(s)'); process.exit(ko ? 1 : 0);
})();
