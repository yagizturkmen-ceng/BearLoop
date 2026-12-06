# Blender renderlarından ayı karelerini üretir: aynı ölçek, sıkı kırpma.
# Render: bear.py --poses r0,r1,r2,r3,r4,r5,r6,r7,fall,jump,land,crouch,slide,run1 --view back
# Kullanım: python tools/bear_frames.py <render_klasoru> entry/src/main/js/default/common
import sys, os
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
def load(n):
    return Image.open(os.path.join(SRC, '%s_back.png' % n)).convert('RGBA')
ref = load('run1'); ref = ref.crop(ref.getbbox())
k = 112.0 / ref.height                     # run1 yalnız ölçek referansı
sizes = {}
# koşu döngüsü: 8 kare ortak kutuyla kırpılır, gövdenin inip kalkması korunur
run = [load('r%d' % i) for i in range(8)]
bb = [im.getbbox() for im in run]
U = (min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))
for i, im in enumerate(run):
    c = im.crop(U); w, h = round(c.width * k), round(c.height * k)
    c.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, 'bear_r%d.png' % i))
    sizes['r%d' % i] = (w, h)
# ezilme / uzama (squash & stretch): yumuşak zıplama geçişi ve alçak kayma
SQ = {'crouch': (1.08, 0.84), 'land': (1.1, 0.8), 'jump': (0.95, 1.06), 'fall': (0.97, 1.03), 'slide': (1.15, 0.58)}
for n in ('crouch', 'jump', 'fall', 'land', 'slide'):
    im = load(n); c = im.crop(im.getbbox()); sx, sy = SQ[n]
    w, h = max(1, round(c.width * k * sx)), max(1, round(c.height * k * sy))
    c.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, 'bear_%s.png' % n))
    sizes[n] = (w, h)
# menü: önden görünüm, 70x77 kutuya ortalanmış (front render varsa)
fp = os.path.join(SRC, 'run1_front.png')
if os.path.exists(fp):
    f = Image.open(fp).convert('RGBA')
    f = f.crop(f.getbbox()); s = min(70.0 / f.width, 77.0 / f.height)
    f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
    box = Image.new('RGBA', (70, 77), (0, 0, 0, 0)); box.alpha_composite(f, ((70 - f.width) // 2, 77 - f.height))
    box.save(os.path.join(OUT, 'bear_menu.png'))
print(sizes)
