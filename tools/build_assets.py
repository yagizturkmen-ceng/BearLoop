# Run Bear oyun görsellerini üretir.
# Kullanım: python tools/build_assets.py <figma_export_klasoru> entry/src/main/js/default/common
# figma_export: Figma'dan alınan bg_a/b/c.png ve run1, run2, crouch, jump, land.png
import sys, os, random
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
K = 4
OL = (54, 34, 18, 255)
BUCKETS = [0.2, 0.28, 0.38, 0.5, 0.62, 0.76, 0.9, 1.05, 1.2]

def save(im, name):
    im.save(os.path.join(OUT, name), optimize=True)

# --- arka planlar (Figma'dan) ---
for b in 'abc':
    save(Image.open(os.path.join(SRC, 'bg_%s.png' % b)).convert('RGB'), 'bg_%s.png' % b)

# --- ayı kareleri (Figma'dan) ---
k = 100.0 / 252
def bear(src, name, size=None):
    im = Image.open(os.path.join(SRC, src)).convert('RGBA')
    w, h = size or (round(im.width * k), round(im.height * k))
    save(im.resize((w, h), Image.LANCZOS), name)
    return (w, h)
sizes = {}
sizes['run1'] = bear('run1.png', 'bear_run1.png')
sizes['run2'] = bear('run2.png', 'bear_run2.png')
sizes['crouch'] = bear('crouch.png', 'bear_crouch.png')
sizes['jump'] = bear('jump.png', 'bear_jump.png')
sizes['land'] = bear('land.png', 'bear_land.png')
sizes['slide'] = bear('crouch.png', 'bear_slide.png', (124, 58))
sizes['menu'] = bear('run1.png', 'bear_menu.png', (70, 77))

def canvas(w, h):
    im = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)
def P(pts): return [(x * K, y * K) for x, y in pts]
def B(b): return [v * K for v in b]

def buckets(name, big, size):
    for i, s in enumerate(BUCKETS):
        w = max(4, round(size[0] * s)); h = max(4, round(size[1] * s))
        save(big.resize((w, h), Image.LANCZOS), '%s_%d.png' % (name, i))

# --- biyom ağaçları (Figma dünyasıyla aynı geometri) ---
def pine(c1, c2):
    im, d = canvas(120, 200)
    d.ellipse(B((22, 186, 98, 198)), fill=(0, 0, 0, 60))
    s = 1.6; x = 60; y = 194
    d.rectangle(B((x - 4 * s, y - 18 * s, x + 4 * s, y)), fill=(91, 58, 30))
    for i, (bb, hh) in enumerate([(0, 46), (-22, 40), (-42, 32)]):
        w = (34 - i * 8) * s; yb = y - 14 * s + bb * s
        d.polygon(P([(x - w, yb), (x + w, yb), (x, yb - hh * s)]), fill=c1, outline=(36, 48, 30), width=K)
        d.polygon(P([(x, yb - hh * s), (x + w, yb), (x + 3 * s, yb)]), fill=c2)
    return im
def round_tree(c1, c2):
    im, d = canvas(120, 200)
    d.ellipse(B((26, 186, 94, 198)), fill=(0, 0, 0, 60))
    s = 2.2; x = 60; y = 194
    d.rectangle(B((x - 4 * s, y - 26 * s, x + 4 * s, y)), fill=(107, 66, 36), outline=OL, width=K)
    d.ellipse(B((x - 26 * s, y - 70 * s, x + 26 * s, y - 18 * s)), fill=c1, outline=(74, 42, 20), width=K)
    d.ellipse(B((x - 6 * s, y - 64 * s, x + 22 * s, y - 36 * s)), fill=c2)
    return im
buckets('tree_a', pine((47, 122, 69), (35, 94, 53)), (120, 200))
buckets('tree_b', round_tree((224, 122, 42), (242, 163, 58)), (120, 200))
buckets('tree_c', pine((29, 74, 56), (20, 54, 40)), (120, 200))

# --- alçak dal: yolu boydan boya keser, altından kayarak geçilir ---
def branch(w=335, h=120):
    im, d = canvas(w, h)
    d.ellipse(B((20, h - 12, w - 20, h - 2)), fill=(0, 0, 0, 80))          # yerdeki gölge
    for x in (26, w - 26):                                                # iki yandaki kütük ayak
        d.rounded_rectangle(B((x - 9, 18, x + 9, h - 6)), radius=6 * K, fill=(110, 70, 34), outline=OL, width=K)
    d.rounded_rectangle(B((8, 10, w - 8, 38)), radius=14 * K, fill=(128, 82, 40), outline=OL, width=K)
    d.rectangle(B((22, 14, w - 22, 19)), fill=(160, 108, 58))
    random.seed(5)
    for x in range(30, w - 30, 26):
        cy = 40 + random.randint(-2, 6)
        d.ellipse(B((x - 12, cy - 6, x + 12, cy + 12)), fill=(76, 140, 62), outline=(36, 70, 30), width=K)
    return im
buckets('branch', branch(), (335, 120))

# --- güç artırıcılar ---
def badge(kind, size=48):
    im, d = canvas(size, size)
    glow = {'magnet': (255, 90, 80), 'shield': (90, 170, 255), 'x2': (255, 205, 60)}[kind]
    d.ellipse(B((1, 1, size - 1, size - 1)), fill=glow + (90,))
    d.ellipse(B((6, 6, size - 6, size - 6)), fill=(255, 255, 255), outline=OL, width=K)
    c = size / 2
    if kind == 'magnet':
        d.arc(B((c - 12, c - 12, c + 12, c + 12)), 180, 360, fill=(220, 50, 45), width=8 * K)
        d.rectangle(B((c - 12, c - 1, c - 4, c + 10)), fill=(220, 50, 45)); d.rectangle(B((c + 4, c - 1, c + 12, c + 10)), fill=(220, 50, 45))
        d.rectangle(B((c - 12, c + 6, c - 4, c + 11)), fill=(220, 220, 220)); d.rectangle(B((c + 4, c + 6, c + 12, c + 11)), fill=(220, 220, 220))
    elif kind == 'shield':
        d.polygon(P([(c, c - 14), (c + 12, c - 8), (c + 10, c + 6), (c, c + 14), (c - 10, c + 6), (c - 12, c - 8)]), fill=(70, 150, 240), outline=OL, width=K)
        d.polygon(P([(c, c - 10), (c + 8, c - 6), (c, c + 10)]), fill=(150, 200, 255))
    else:
        d.text((c * K, c * K), 'x2', fill=(230, 140, 0), anchor='mm', font_size=20 * K, stroke_width=K, stroke_fill=OL)
    return im
for kind in ('magnet', 'shield', 'x2'):
    big = badge(kind)
    buckets('pu_' + kind, big, (48, 48))
    save(big.resize((30, 30), Image.LANCZOS), 'hud_%s.png' % kind)

# --- arı sürüsü (tökezleyince peşine düşer), iki kare ---
def bees(frame):
    w, h = 150, 64
    im, d = canvas(w, h)
    random.seed(11)
    for i in range(7):
        x = 14 + i * 20 + random.randint(-4, 4); y = 18 + random.randint(-8, 22)
        wing = -6 if (i + frame) % 2 == 0 else -2
        d.ellipse(B((x - 7, y + wing - 8, x + 1, y + wing)), fill=(230, 245, 255, 220), outline=OL, width=K // 2)
        d.ellipse(B((x - 1, y + wing - 8, x + 7, y + wing)), fill=(230, 245, 255, 220), outline=OL, width=K // 2)
        d.ellipse(B((x - 9, y - 6, x + 9, y + 6)), fill=(250, 200, 30), outline=OL, width=K)
        d.rectangle(B((x - 3, y - 6, x, y + 6)), fill=(50, 30, 15)); d.rectangle(B((x + 4, y - 5, x + 6, y + 5)), fill=(50, 30, 15))
    return im
for f in (0, 1):
    save(bees(f).resize((150, 64), Image.LANCZOS), 'bees_%d.png' % f)

print(sizes)
