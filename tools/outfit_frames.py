# BearLoop - kostüm karelerini üretir (bear.py --costume ile render edilmiş klasörlerden).
# Render: bear.py --out <kök>/<kostüm> --poses r0,...,r7,fall,jump,land,crouch,slide,run1 --view back --costume <kostüm>
#         bear.py --out <kök>/<kostüm> --poses run1 --view front --costume <kostüm>
# Kullanım: python tools/outfit_frames.py <klasik_render_klasörü> <kostüm_kök_klasörü>
# Klasik kostüm common/ kökünde, diğerleri common/o/<kostüm>/ altında; ölçüler logic/bearmap.js'e yazılır.
# Hepsi klasik ayının ölçeğiyle küçültülür; şapkalı kostümler bu yüzden biraz daha uzun.
import os, sys, json
from PIL import Image, ImageEnhance

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'entry', 'src', 'main', 'js', 'default')
COMMON = os.path.join(ROOT, 'common')
CLASSIC, KOK = sys.argv[1], sys.argv[2]
OUTFITS = ['classic', 'forest', 'winter', 'sailor', 'sport', 'night', 'candy', 'king', 'panda', 'polar']
SQ = {'crouch': (1.08, 0.84), 'land': (1.1, 0.8), 'jump': (0.95, 1.06), 'fall': (0.97, 1.03), 'slide': (1.15, 0.58)}

def load(d, n, view='back'):
    return Image.open(os.path.join(d, '%s_%s.png' % (n, view))).convert('RGBA')

ref = load(CLASSIC, 'run1'); K = 112.0 / ref.crop(ref.getbbox()).height
fref = load(CLASSIC, 'run1', 'front'); KM = 124.0 / fref.crop(fref.getbbox()).height

def soften(im, k=0.66):
    # önden görünüm ışığa dönük: oyundaki arka görünümle aynı tona çek
    a = im.split()[3]; rgb = im.convert('RGB')
    rgb = ImageEnhance.Brightness(rgb).enhance(k); rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
    rgb = ImageEnhance.Color(rgb).enhance(1.08)
    o = rgb.convert('RGBA'); o.putalpha(a); return o

bear, menu = {}, {}
for oid in OUTFITS:
    src = CLASSIC if oid == 'classic' else os.path.join(KOK, oid)
    if not os.path.exists(os.path.join(src, 'run1_front.png')):
        print('atlandı', oid); continue
    out = COMMON if oid == 'classic' else os.path.join(COMMON, 'o', oid)
    os.makedirs(out, exist_ok=True)
    sizes = {}
    run = [load(src, 'r%d' % i) for i in range(8)]
    bb = [im.getbbox() for im in run]
    U = (min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))
    for i, im in enumerate(run):
        c = im.crop(U); w, h = round(c.width * K), round(c.height * K)
        c.resize((w, h), Image.LANCZOS).save(os.path.join(out, 'bear_r%d.png' % i)); sizes['r%d' % i] = [w, h]
    for n, (sx, sy) in SQ.items():
        im = load(src, n); c = im.crop(im.getbbox())
        w, h = max(1, round(c.width * K * sx)), max(1, round(c.height * K * sy))
        c.resize((w, h), Image.LANCZOS).save(os.path.join(out, 'bear_%s.png' % n)); sizes[n] = [w, h]
    f = load(src, 'run1', 'front'); f = soften(f.crop(f.getbbox()), 0.8 if oid == 'polar' else 0.66)   # beyaz kürk kararmasın
    w, h = round(f.width * KM), round(f.height * KM)
    f.resize((w, h), Image.LANCZOS).save(os.path.join(out, 'bear_menu.png'))
    bear[oid] = sizes; menu[oid] = [w, h]
with open(os.path.join(ROOT, 'logic', 'bearmap.js'), 'w') as fh:
    fh.write('// BearLoop - ayı karelerinin ölçüleri (kostüm başına). tools/outfit_frames.py üretir, elle değiştirme.\n')
    fh.write('export default ' + json.dumps({'bear': bear, 'menu': menu}, indent=1, sort_keys=True) + ';\n')
print({k: v['r0'] for k, v in bear.items()}, menu)
