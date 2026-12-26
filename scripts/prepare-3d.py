"""Redresse les visuels des mockups pour les plaquer sur les objets 3D du voyage.

Usage : python scripts/prepare-3d.py   (Pillow, numpy, fonttools, brotli)
Coins relevés à la main dans les originaux, dans l'ordre : haut gauche, haut droit, bas droit, bas gauche.
"""
import json
from pathlib import Path

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'public/assets/images', ROOT / 'public/assets/3d'
OUT.mkdir(parents=True, exist_ok=True)


def flatten(src, quad, size, name, quality=86):
    w, h = size
    rows, rhs = [], []
    for (x, y), (u, v) in zip([(0, 0), (w, 0), (w, h), (0, h)], quad):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        rhs += [u, v]
    coeffs = np.linalg.solve(np.array(rows, float), np.array(rhs, float))
    image = Image.open(SRC / src).convert('RGB')
    image.transform(size, Image.PERSPECTIVE, coeffs, Image.BICUBIC).save(OUT / f'{name}.webp', quality=quality, method=6)


def card():
    """Logo NGS isolé de la plaque par sa saturation, posé sur une carte blanche."""
    crop = Image.open(SRC / 'project-ngs-brand-04.jpg').convert('RGB').crop((700, 500, 1510, 1000))
    rgb = np.asarray(crop, float)
    sat = rgb.max(2) - rgb.min(2)
    alpha = np.clip((sat - 30) / 45, 0, 1)
    alpha = np.asarray(Image.fromarray((alpha * 255).astype('uint8')).filter(ImageFilter.MedianFilter(3)), float) / 255
    logo = Image.fromarray((255 * (1 - alpha[..., None]) + rgb * alpha[..., None]).astype('uint8'))
    sheet = Image.new('RGB', (1190, 770), (255, 255, 255))
    sheet.paste(logo, ((1190 - logo.width) // 2, (770 - logo.height) // 2))
    sheet.save(OUT / 'ngs-carte.webp', quality=90, method=6)


def letters():
    font = instantiateVariableFont(TTFont(ROOT / 'public/fonts/archivo-latin.woff2'), {'wght': 900, 'wdth': 112})
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    result = []
    for char in 'CABD':
        pen = DecomposingRecordingPen(glyphs)
        glyphs[cmap[ord(char)]].draw(pen)
        result.append({'char': char, 'advance': glyphs[cmap[ord(char)]].width, 'path': pen.value})
    data = json.dumps({'unitsPerEm': font['head'].unitsPerEm, 'letters': result}, separators=(',', ':'))
    (ROOT / 'src/js/voyage/letters.js').write_text(
        '// Contours des lettres CABD, tirés de la police Archivo par scripts/prepare-3d.py.\n'
        f'export default {data};\n')


Image.open(SRC / 'project-khelcom-packaging-04.jpg').convert('RGB').crop((1100, 300, 2000, 1800)).save(OUT / 'khelcom.webp', quality=86, method=6)
flatten('project-setrans-brochure-interior.png', [(20, 45), (586, 60), (586, 824), (20, 838)], (850, 1180), 'setrans-gauche')
flatten('project-setrans-brochure-interior.png', [(588, 60), (1150, 43), (1150, 840), (588, 824)], (850, 1180), 'setrans-droite')
flatten('project-setrans-brochure-mockup.png', [(688, 168), (1053, 354), (806, 882), (430, 719)], (850, 1180), 'setrans-couverture')
flatten('project-setrans-brochure-mockup.png', [(307, 3), (685, 167), (427, 717), (59, 529)], (850, 1180), 'setrans-dos')
flatten('project-appel-147-barcelone.jpg', [(237, 134), (882, 135), (882, 1057), (238, 1057)], (900, 1286), 'barcelone')
card()
letters()
