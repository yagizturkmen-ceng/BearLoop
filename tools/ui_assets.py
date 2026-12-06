# BearLoop - "bal peteği" arayüz görselleri: ekran kenarı petek halkası, düğmeler, rozetler.
# Kullanım (repo kökünden): python tools/ui_assets.py && python tools/compress_png.py entry/src/main/js/default/common/ui
# Ölçüler logic/ui.js içindeki UI tablosuyla aynı olmalı.
import os, math
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'entry', 'src', 'main', 'js', 'default', 'common', 'ui')
W = 466
BROWN = (92, 48, 10, 255)
DARK = (60, 30, 5, 255)
SHADOW = 6   # düğmenin altındaki gölge payı (px)

def grad(w, h, c1, c2):
    g = Image.new('RGBA', (w, h))
    for y in range(h):
        t = y / max(1, h - 1)
        g.paste(tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(4)), (0, y, w, y + 1))
    return g

def rr_mask(w, h, r, scale=4):
    # kenar yumuşatma için büyük çizip küçült
    m = Image.new('L', (w * scale, h * scale), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w * scale - 1, h * scale - 1], r * scale, fill=255)
    return m.resize((w, h), Image.LANCZOS)

def button(w, h, gold):
    S = 4
    im = Image.new('RGBA', (w, h + SHADOW))
    im.paste(Image.new('RGBA', (w, h), DARK), (0, SHADOW), rr_mask(w, h, h // 2))
    g = grad(w, h, (255, 214, 90, 255), (240, 150, 10, 255)) if gold else grad(w, h, (255, 246, 225, 255), (235, 215, 175, 255))
    im.paste(g, (0, 0), rr_mask(w, h, h // 2))
    ov = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(ov)
    d.rounded_rectangle([1, 1, w * S - 2, h * S - 2], h * S // 2, outline=BROWN, width=3 * S)
    d.rounded_rectangle([10 * S, 5 * S, w * S - 10 * S, (h // 2 - 2) * S], h * S // 4, fill=(255, 255, 255, 70))
    im.alpha_composite(ov.resize((w, h), Image.LANCZOS))
    return im

def badge(w, h, alpha=200, border=2):
    S = 4
    ov = Image.new('RGBA', (w * S, h * S)); d = ImageDraw.Draw(ov)
    d.rounded_rectangle([1, 1, w * S - 2, h * S - 2], h * S // 2, fill=(60, 30, 5, alpha),
                        outline=(240, 160, 20, 255) if border else None, width=border * S)
    return ov.resize((w, h), Image.LANCZOS)

def ring():
    S = 2
    ov = Image.new('RGBA', (W * S, W * S)); d = ImageDraw.Draw(ov)
    d.ellipse([3 * S, 3 * S, (W - 4) * S, (W - 4) * S], outline=(240, 160, 20, 255), width=7 * S)
    d.ellipse([10 * S, 10 * S, (W - 11) * S, (W - 11) * S], outline=(92, 48, 10, 200), width=2 * S)
    for i in range(24):
        a = i * math.pi * 2 / 24
        x = (W / 2 + math.cos(a) * (W / 2 - 7)) * S; y = (W / 2 + math.sin(a) * (W / 2 - 7)) * S
        d.regular_polygon((x, y, 6 * S), 6, fill=(255, 200, 60, 255), outline=(92, 48, 10, 255))
    return ov.resize((W, W), Image.LANCZOS)

# ad: (genişlik, yükseklik, altın mı)
BUTTONS = {'g_l': (270, 52, True), 'g_m': (250, 52, True), 'g_s': (220, 52, True), 'g_tip': (300, 50, True),
           'c_l': (270, 48, False), 'c_m': (200, 44, False), 'c_s': (118, 42, False)}
BADGES = {'hud': (130, 48, 170, 3), 'honey': (78, 28, 150, 0), 'stat': (190, 34, 200, 2)}

def main():
    os.makedirs(OUT, exist_ok=True)
    for n, (w, h, gold) in BUTTONS.items():
        button(w, h, gold).save(os.path.join(OUT, 'btn_%s.png' % n))
    for n, (w, h, a, b) in BADGES.items():
        badge(w, h, a, b).save(os.path.join(OUT, 'badge_%s.png' % n))
    ring().save(os.path.join(OUT, 'ring.png'))
    print('ok', len(BUTTONS) + len(BADGES) + 1)

if __name__ == '__main__':
    main()
