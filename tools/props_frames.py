# BearLoop - Blender'da render edilen engelleri oyunun 9 boyutuna çevirir.
# Kullanım: python tools/props_frames.py <render_klasörü> <common_klasörü>
# Her nesne saydam kenarlarından kırpılır, sabit genişliğe göre 9 boyutta kaydedilir.
# Çıktıdaki boyutlar logic/core.js içindeki SIZES ile aynı olmalı.
# Sonra: tools/compress_png.py ile sıkıştır, node --test test/assets.test.cjs ile bütçeyi kontrol et.
import os, sys
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
BUCKETS = [0.2, 0.28, 0.38, 0.5, 0.62, 0.76, 0.9, 1.05, 1.2]
# ad: tam boyuttaki (ölçek 1.0) genişlik
WIDTH = {'rock': 84, 'log': 335, 'branch': 335, 'honey': 54}

sizes = {}
for name, w1 in WIDTH.items():
    path = os.path.join(SRC, name + '.png')
    if not os.path.exists(path):
        continue
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getbbox())
    h1 = round(w1 * im.height / im.width)
    sizes[name] = [w1, h1]
    for i, s in enumerate(BUCKETS):
        w = max(4, round(w1 * s)); h = max(4, round(h1 * s))
        im.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, '%s_%d.png' % (name, i)), optimize=True)

for k, v in sizes.items():
    print('    %s: [%d, %d],' % (k, v[0], v[1]))

# Güçler (kare kutu, 9 boyut), HUD simgeleri (30x30) ve arı sürüsü (150x64, iki kanat karesi)
def fit_box(im, w, h):
    k = min(w / im.width, h / im.height)
    r = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    box = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    box.alpha_composite(r, ((w - r.width) // 2, (h - r.height) // 2))
    return box

PU = 48
for kind in ('shield', 'magnet', 'x2'):
    path = os.path.join(SRC, 'pu_%s.png' % kind)
    if not os.path.exists(path):
        continue
    im = Image.open(path).convert('RGBA'); im = im.crop(im.getbbox())
    for i, s in enumerate(BUCKETS):
        n = max(4, round(PU * s))
        fit_box(im, n, n).save(os.path.join(OUT, 'pu_%s_%d.png' % (kind, i)))
    fit_box(im, 30, 30).save(os.path.join(OUT, 'hud_%s.png' % kind))
for f in (0, 1):
    path = os.path.join(SRC, 'bees_%d.png' % f)
    if os.path.exists(path):
        im = Image.open(path).convert('RGBA'); im = im.crop(im.getbbox())
        fit_box(im, 150, 64).save(os.path.join(OUT, 'bees_%d.png' % f))
