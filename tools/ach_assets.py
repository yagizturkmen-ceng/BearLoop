# BearLoop - başarım rozetleri: altıgen petek içinde oyun görseli.
# Kullanım (repo kökünden): python tools/ach_assets.py && python tools/compress_png.py entry/src/main/js/default/common/ui/ach
# Çıktı: common/ui/ach/<id>_1.png (açık), <id>_0.png (kilitli), sel.png (seçim çerçevesi). Ölçüler logic/ui.js ile aynı.
import os, math
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'entry', 'src', 'main', 'js', 'default', 'common')
OUT = os.path.join(ROOT, 'ui', 'ach')
SIZE = 60      # rozet
SEL = 72       # seçim çerçevesi
S = 4
ICONS = {'first': 'bear_r0.png', 's1k': 'tree_a_8.png', 's3k': 'tree_c_8.png', 's6k': 'o/king/bear_menu.png',
         'h50': 'honey_8.png', 'h1k': 'honey_8.png', 'j500': 'bear_jump.png', 'sl300': 'bear_slide.png',
         'c10': 'rock_8.png', 'p50': 'pu_shield_8.png', 'o3': 'o/winter/bear_menu.png', 'up5': 'pu_x2_8.png'}

def hexpts(c, r):
    return [(c + r * math.cos(math.radians(60 * k + 30)), c + r * math.sin(math.radians(60 * k + 30))) for k in range(6)]

def hexagon(size, fill, edge, ring=None):
    ov = Image.new('RGBA', (size * S, size * S)); d = ImageDraw.Draw(ov)
    c = size * S / 2; r = size * S / 2 - S
    if ring:
        d.polygon(hexpts(c, r), fill=ring)
        r -= 5 * S
    d.polygon(hexpts(c, r), fill=edge)
    if fill:
        d.polygon(hexpts(c, r - 4 * S), fill=fill)
    else:
        d.polygon(hexpts(c, r - 4 * S), fill=(0, 0, 0, 0))
    return ov.resize((size, size), Image.LANCZOS)

def icon(name, box):
    im = Image.open(os.path.join(ROOT, name)).convert('RGBA')
    bb = im.getbbox(); im = im.crop(bb)
    im.thumbnail((box, box), Image.LANCZOS)
    return im

def main():
    os.makedirs(OUT, exist_ok=True)
    for aid, src in ICONS.items():
        ic = icon(src, 34)
        if aid == 'h1k':   # üç kavanoz
            small = icon(src, 24); ic = Image.new('RGBA', (40, 34))
            ic.alpha_composite(small, (0, 10)); ic.alpha_composite(small, (16, 10)); ic.alpha_composite(small, (8, 0))
        for on in (1, 0):
            b = hexagon(SIZE, (255, 214, 90, 255) if on else (120, 100, 80, 255), (120, 60, 10, 255) if on else (70, 55, 40, 255))
            i2 = ic
            if not on:
                g = ic.convert('LA').convert('RGBA'); g.putalpha(ic.getchannel('A').point(lambda a: a * 3 // 5)); i2 = g
            b.alpha_composite(i2, ((SIZE - i2.width) // 2, (SIZE - i2.height) // 2))
            b.save(os.path.join(OUT, '%s_%d.png' % (aid, on)))
    # seçim çerçevesi: parlak turuncu halka, ortası boş
    ov = Image.new('RGBA', (SEL * S, SEL * S)); d = ImageDraw.Draw(ov)
    c = SEL * S / 2
    d.polygon(hexpts(c, c - S), fill=(255, 140, 0, 255))
    d.polygon(hexpts(c, c - 6 * S), fill=(0, 0, 0, 0))
    ov.resize((SEL, SEL), Image.LANCZOS).save(os.path.join(OUT, 'sel.png'))
    print('rozet', len(ICONS) * 2 + 1)

if __name__ == '__main__':
    main()
