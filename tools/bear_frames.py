# Blender renderlarından ayı karelerini üretir: aynı ölçek, sıkı kırpma.
# Kullanım: python tools/bear_frames.py <render_klasoru> entry/src/main/js/default/common
import sys, os
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
names = ['run1', 'run2', 'crouch', 'jump', 'land', 'slide']
ims = {n: Image.open(os.path.join(SRC, '%s_back.png' % n)).convert('RGBA') for n in names}
ref = ims['run1'].crop(ims['run1'].getbbox())
k = 112.0 / ref.height
# ezilme / uzama (squash & stretch): yumuşak zıplama geçişi ve alçak kayma
SQ = {'crouch': (1.08, 0.84), 'land': (1.1, 0.8), 'jump': (0.95, 1.06), 'slide': (1.15, 0.58)}
sizes = {}
for n, im in ims.items():
    c = im.crop(im.getbbox())
    sx, sy = SQ.get(n, (1.0, 1.0))
    w, h = max(1, round(c.width * k * sx)), max(1, round(c.height * k * sy))
    c.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, 'bear_%s.png' % n), optimize=True)
    sizes[n] = (w, h)
# menü: önden görünüm, 70x77 kutuya ortalanmış
f = Image.open(os.path.join(SRC, 'run1_front.png')).convert('RGBA')
f = f.crop(f.getbbox()); s = min(70.0 / f.width, 77.0 / f.height)
f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
box = Image.new('RGBA', (70, 77), (0, 0, 0, 0)); box.alpha_composite(f, ((70 - f.width) // 2, 77 - f.height))
box.save(os.path.join(OUT, 'bear_menu.png'), optimize=True)
print(sizes)
