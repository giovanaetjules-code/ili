"""Convertit le fichier de textes (.md produit par tools/textes.js export) en .docx lisible, avec chapitres et scènes en titres.
Usage : python3 tools/textes-docx.py histoire-textes.md histoire-textes.docx   (nécessite python-docx).  Le .docx se réimporte avec : node tools/textes.js import fichier.docx"""
import sys, re
from docx import Document
from docx.shared import Pt, RGBColor
src, dst = sys.argv[1], sys.argv[2]
d = Document(); d.styles['Normal'].font.name = 'Calibri'; d.styles['Normal'].font.size = Pt(11)
for raw in open(src, encoding='utf-8').read().split('\n'):
    l = raw.rstrip()
    if not l: continue
    if l.startswith('# Les Îles'): d.add_heading(l[2:], 0)
    elif l.startswith('# '): d.add_heading(l[2:], 1)
    elif l.startswith('## '): d.add_heading(l[3:], 2)
    else:
        m = re.match(r'^(.*?\([\w]+\)) : (.*)$', l)
        p = d.add_paragraph()
        if m:
            r = p.add_run(m.group(1) + ' : '); r.bold = True; r.font.color.rgb = RGBColor(0x40, 0x40, 0x90); p.add_run(m.group(2))
        else: p.add_run(l)
d.save(dst)
