#!/usr/bin/env python3
"""Fabrique VOIX-LISTE.xlsx (tableur de suivi des enregistrements) à partir de tools/voix-data.json.
   node tools/voice-list.js && python3 tools/voice-xlsx.py [anciens.json]
   anciens.json (facultatif) : {"<identifiant>": "ancien texte"} pour afficher l'ancienne version à côté de la nouvelle."""
import json, os, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(root, 'tools', 'voix-data.json'), encoding='utf8'))
OLD = json.load(open(sys.argv[1], encoding='utf8')) if len(sys.argv) > 1 else {}

F = lambda **k: Font(name='Arial', size=k.pop('size', 10), **k)
HEAD = PatternFill('solid', fgColor='5A3C0C'); INPUT = PatternFill('solid', fgColor='FFF2CC'); BAND = PatternFill('solid', fgColor='F7F1E3')
thin = Side(style='thin', color='D9CDB4'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical='top')

wb = Workbook()
res = wb.active; res.title = 'Résumé'

def sheet(name, headers, widths, rows):
    ws = wb.create_sheet(name)
    ws.append(headers)
    for c in ws[1]:
        c.font = F(bold=True, color='FFFFFF'); c.fill = HEAD; c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
    for i, r in enumerate(rows, start=2):
        ws.append(r)
        for j, c in enumerate(ws[i], start=1):
            c.font = F(); c.alignment = WRAP; c.border = BOX
            if headers[j - 1] in ('Enregistré', 'Remarques'): c.fill = INPUT
            elif i % 2 == 1: c.fill = BAND
    for k, w in enumerate(widths): ws.column_dimensions[chr(65 + k)].width = w
    ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions; ws.row_dimensions[1].height = 24
    col = headers.index('Enregistré') + 1
    dv = DataValidation(type='list', formula1='"oui,à refaire"', allow_blank=True); ws.add_data_validation(dv)
    dv.add('%s2:%s%d' % (chr(64 + col), chr(64 + col), len(rows) + 1))
    return ws

story = []
for r in D['story']:
    row = [r['id'] + '.mp3', r['who'], r['scene'], 'réplique courte' if r['short'] else 'scène', r['text']]
    if OLD: row.append(OLD.get(r['id'], ''))
    story.append(row + ['', ''])
town = [[r['id'] + '.mp3', r['who'], r['role'], r['when'], r['text'], '', ''] for r in D['town']]
sh = ['Fichier', 'Voix', 'Scène', 'Type', 'Texte à dire'] + (['Ancienne version'] if OLD else []) + ['Enregistré', 'Remarques']
sheet('Histoire', sh, [30, 14, 22, 15, 70] + ([55] if OLD else []) + [12, 28], story)
sheet('La Ville', ['Fichier', 'Voix', 'Rôle', 'Moment', 'Texte à dire', 'Enregistré', 'Remarques'], [36, 24, 22, 26, 70, 12, 28], town)

# ---- Résumé (formules : se met à jour tout seul quand tu écris « oui » dans la colonne Enregistré)
res['A1'] = 'Les Îles Dérivantes — liste des voix à enregistrer'; res['A1'].font = F(bold=True, size=14)
notes = [
    'Chaque ligne = un fichier audio à fournir dans audio/voix/ (mp3, nom exact de la colonne « Fichier »). Sans fichier, le jeu affiche juste le texte.',
    'Les phrases ont été réécrites pour sonner à l\'oral (contractions, phrases plus courtes). Les habitants de La Ville ont plusieurs phrases par situation : le jeu en tire une au hasard.',
    'Colonnes jaunes à remplir : « Enregistré » (oui / à refaire) et « Remarques ». Les totaux ci-dessous se mettent à jour tout seuls.',
]
for i, t in enumerate(notes, start=2):
    res.cell(row=i, column=1, value=t).font = F(italic=True); res.merge_cells(start_row=i, start_column=1, end_row=i, end_column=5); res.cell(row=i, column=1).alignment = WRAP; res.row_dimensions[i].height = 30
hr = 6
for j, h in enumerate(['Voix', 'Source', 'Répliques', 'Enregistrées', 'Reste'], start=1):
    c = res.cell(row=hr, column=j, value=h); c.font = F(bold=True, color='FFFFFF'); c.fill = HEAD; c.border = BOX
voices = []
for r in D['story']:
    if r['who'] not in [v[0] for v in voices]: voices.append((r['who'], 'Histoire', "Histoire"))
for r in D['town']:
    if r['who'] not in [v[0] for v in voices]: voices.append((r['who'], 'La Ville', "'La Ville'"))
for i, (name, src, sn) in enumerate(voices, start=hr + 1):
    res.cell(row=i, column=1, value=name); res.cell(row=i, column=2, value=src)
    res.cell(row=i, column=3, value='=COUNTIF(%s!$B:$B,A%d)' % (sn, i))
    rec = 'F' if (sn == 'Histoire' and not OLD) else ('G' if sn == 'Histoire' else 'F')
    res.cell(row=i, column=4, value='=COUNTIFS(%s!$B:$B,A%d,%s!$%s:$%s,"oui")' % (sn, i, sn, rec, rec))
    res.cell(row=i, column=5, value='=C%d-D%d' % (i, i))
    for j in range(1, 6): c = res.cell(row=i, column=j); c.font = F(); c.border = BOX
last = hr + len(voices); tot = last + 1
res.cell(row=tot, column=1, value='Total').font = F(bold=True)
for col in 'CDE':
    c = res['%s%d' % (col, tot)]; c.value = '=SUM(%s%d:%s%d)' % (col, hr + 1, col, last); c.font = F(bold=True); c.border = BOX
res.cell(row=tot + 1, column=1, value='Avancement').font = F(bold=True)
res.cell(row=tot + 1, column=4, value='=IF(C%d=0,0,D%d/C%d)' % (tot, tot, tot)).number_format = '0%'; res.cell(row=tot + 1, column=4).font = F(bold=True)
for k, w in enumerate([34, 12, 12, 14, 10]): res.column_dimensions[chr(65 + k)].width = w

out = os.path.join(root, 'VOIX-LISTE.xlsx'); wb.save(out); print(out, len(D['story']), 'histoire +', len(D['town']), 'ville')
