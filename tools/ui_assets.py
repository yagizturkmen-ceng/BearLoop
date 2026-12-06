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
BUTTONS = {'c_xs': (98, 42, False), 'g_l': (270, 52, True), 'g_m': (250, 52, True), 'g_s': (220, 52, True), 'g_tip': (300, 50, True),
           'c_l': (270, 48, False), 'c_m': (200, 44, False), 'c_s': (118, 42, False),
           'c_n': (270, 42, False), 'g_n': (270, 42, True), 'c_t': (126, 38, False), 'g_t': (126, 38, True),
           'c_u': (106, 38, False), 'g_u': (106, 38, True)}
BADGES = {'hud': (130, 48, 170, 3), 'honey': (78, 28, 150, 0), 'stat': (190, 34, 200, 2), 'line': (300, 30, 200, 2)}

def main():
    os.makedirs(OUT, exist_ok=True)
    for n, (w, h, gold) in BUTTONS.items():
        button(w, h, gold).save(os.path.join(OUT, 'btn_%s.png' % n))
    for n, (w, h, a, b) in BADGES.items():
        badge(w, h, a, b).save(os.path.join(OUT, 'badge_%s.png' % n))
    ring().save(os.path.join(OUT, 'ring.png'))
    # görev satırları (krem: sürüyor, altın: bitti)
    for n, gold in (('row_c', False), ('row_g', True)):
        im = button(326, 56, gold).crop((0, 0, 326, 56 + SHADOW)); im.save(os.path.join(OUT, n + '.png'))
    S = 4
    def save_small(draw_fn, w, h, name):
        ov = Image.new('RGBA', (w * S, h * S)); draw_fn(ImageDraw.Draw(ov), S)
        ov.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name + '.png'))
    def check(d, S):
        d.ellipse([S, S, 25 * S, 25 * S], fill=(110, 180, 60, 255), outline=BROWN, width=2 * S)
        d.line([(7 * S, 13 * S), (11 * S, 18 * S), (19 * S, 8 * S)], fill=(255, 255, 255, 255), width=3 * S, joint='curve')
    save_small(check, 26, 26, 'check')
    def arrow(left):
        def f(d, S):
            pts = [(30, 4), (6, 20), (30, 36)] if left else [(6, 4), (30, 20), (6, 36)]
            d.polygon([(x * S, (y + 3) * S) for x, y in pts], fill=DARK)
            d.polygon([(x * S, y * S) for x, y in pts], fill=(255, 200, 40, 255), outline=BROWN, width=2 * S)
        return f
    save_small(arrow(True), 36, 42, 'arrow_l'); save_small(arrow(False), 36, 42, 'arrow_r')
    save_small(lambda d, S: d.ellipse([S, S, 9 * S, 9 * S], fill=(255, 200, 40, 255), outline=BROWN, width=S), 10, 10, 'dot_on')
    save_small(lambda d, S: d.ellipse([S, S, 9 * S, 9 * S], fill=(255, 240, 210, 200)), 10, 10, 'dot_off')
    save_small(lambda d, S: d.ellipse([S, S, 23 * S, 23 * S], fill=(220, 40, 30, 255), outline=(255, 255, 255, 255), width=2 * S), 24, 24, 'note')
    save_small(lambda d, S: d.ellipse([0, 0, 130 * S - 1, 130 * S - 1], fill=(255, 214, 90, 90)), 130, 130, 'halo')
    # güç seviyesi noktaları
    save_small(lambda d, S: d.ellipse([S, S, 11 * S, 11 * S], fill=(150, 75, 10, 255), outline=BROWN, width=2 * S), 12, 12, 'lv_on')
    save_small(lambda d, S: d.ellipse([S, S, 11 * S, 11 * S], fill=(255, 245, 225, 255), outline=BROWN, width=2 * S), 12, 12, 'lv_off')
    # kovan (saman kovan, petek kapılı) ve "ileriden başla" simgesi
    def hive(d, S):
        for k, (y0, y1, w) in enumerate(((8, 16, 22), (15, 24, 34), (23, 33, 42), (32, 42, 44), (41, 49, 40))):
            d.rounded_rectangle([(26 - w / 2) * S, y0 * S, (26 + w / 2) * S, y1 * S], 4 * S,
                                fill=(240, 170, 40, 255) if k % 2 == 0 else (225, 150, 30, 255), outline=BROWN, width=2 * S)
        d.ellipse([20 * S, 34 * S, 32 * S, 46 * S], fill=(60, 30, 5, 255))
        d.regular_polygon((40 * S, 12 * S, 6 * S), 6, fill=(255, 210, 60, 255), outline=BROWN)
    save_small(hive, 52, 52, 'hive')
    def dash(d, S):
        d.ellipse([S, S, 42 * S, 42 * S], fill=(255, 214, 90, 255), outline=BROWN, width=2 * S)
        for x0 in (9, 19):
            d.polygon([(x0 * S, 11 * S), ((x0 + 12) * S, 21.5 * S), (x0 * S, 32 * S), ((x0 + 5) * S, 21.5 * S)], fill=(200, 80, 10, 255))
    save_small(dash, 43, 43, 'dash')
    # B-A-L göstergesinde henüz toplanmamış harfler (soluk)
    common = os.path.join(OUT, '..')
    for c in 'bal':
        p = os.path.join(common, 'ltr_%s_3.png' % c)
        if os.path.exists(p):
            im = Image.open(p).convert('RGBA')
            g = im.convert('LA').convert('RGBA'); g.putalpha(im.getchannel('A').point(lambda a: a * 45 // 100))
            g.save(os.path.join(OUT, 'ltr_%s_d.png' % c))
    # görev ilerleme çubuğu: 11 basamak (bar_0 .. bar_10)
    for k in range(11):
        def bar(d, S, k=k):
            d.rounded_rectangle([0, 0, 160 * S - 1, 12 * S - 1], 6 * S, fill=(200, 170, 120, 255))
            if k:
                d.rounded_rectangle([0, 0, max(12, 16 * k) * S - 1, 12 * S - 1], 6 * S, fill=(110, 180, 60, 255))
        save_small(bar, 160, 12, 'bar_%d' % k)
    print('ok', len(BUTTONS) + len(BADGES) + 1)

if __name__ == '__main__':
    main()
