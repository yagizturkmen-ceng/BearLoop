# BearLoop - yazıları ve rakamları Fredoka yazı tipiyle görsel olarak çizer.
# Saat yazıda yalnızca sistem yazı tipini destekliyor; oyunun yazı tipi bu görsellerle gelir.
# Kullanım: python tools/text_assets.py   (repo kökünden; node gerekli)
# Çıktı: entry/src/main/js/default/common/t/*.png ve logic/textmap.js (ölçüler)
# Sonra: tools/compress_png.py common/t  ve  node --test test/assets.test.cjs
# Yazı tipi: Fredoka, SIL Open Font License 1.1 (tools/fonts/OFL.txt); ş Ş ğ Ğ İ fonts/add_turkish.py ile eklendi
import json, os, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..', 'entry', 'src', 'main', 'js', 'default')
OUT = os.path.join(ROOT, 'common', 't')
FONT = os.path.join(os.path.dirname(__file__), 'fonts', 'Fredoka-TR.ttf')  # Türkçe harfler eklenmiş (fonts/add_turkish.py)
BROWN = (74, 42, 16)
# biçim: (boyut, ağırlık, renk, kontur)
# "bal peteği" arayüzü: altın yazı + kalın kahve kontur, düğme yazıları kahve
HONEY = (255, 200, 40)
BTN = (92, 48, 10)
STYLES = {
    'logo':   (58, 'Bold', HONEY, BROWN),
    'title':  (36, 'SemiBold', (255, 210, 60), BROWN),
    'btnbig': (28, 'SemiBold', BTN, None),
    'btn':    (23, 'SemiBold', BTN, None),
    'btnsm':  (21, 'SemiBold', BTN, None),
    'btnxs':  (18, 'SemiBold', BTN, None),
    'task':   (18, 'SemiBold', BTN, None),
    'name':   (26, 'SemiBold', (255, 255, 255), BROWN),
    'hint':   (17, 'Medium', (255, 240, 210), (60, 30, 5)),
    'label':  (20, 'SemiBold', (255, 240, 210), None),
    'tip':    (25, 'SemiBold', BTN, None),
    'desc':   (15, 'Medium', (140, 90, 40), None),
    'minil':  (21, 'SemiBold', (255, 255, 255), BROWN),
}
# rakam sınıfı: (boyut, renk, kontur)
DIGITS = {'hud': (34, (255, 255, 255), BROWN), 'big': (76, (255, 255, 255), BROWN),
          'small': (22, (255, 255, 255), None), 'tiny': (20, (255, 255, 255), None),
          'gold': (21, (255, 210, 60), None), 'mini': (21, (255, 255, 255), BROWN), 'brown': (18, BTN, None), 'note': (15, (255, 255, 255), None)}

def font(size, weight):
    f = ImageFont.truetype(FONT, size, layout_engine=ImageFont.Layout.BASIC)
    f.set_variation_by_name(weight)
    return f

def render(text, size, weight, color, stroke):
    f = font(size, weight)
    sw = max(2, size // 10) if stroke else 0
    l, t, r, b = f.getbbox(text, stroke_width=sw)
    asc, desc = f.getmetrics()
    w, h = r - l + 2, asc + desc + 2 * sw + 2
    im = Image.new('RGBA', (w, h))
    ImageDraw.Draw(im).text((1 - l, sw + 1), text, font=f, fill=color,
                            stroke_width=sw, stroke_fill=stroke or color)
    return im

def check_glyphs(texts):
    # yazı tipinde olmayan harf kutu (.notdef) olarak çıkar; çizmeden önce durdur
    f = font(40, 'SemiBold')
    box = bytes(f.getmask('\uffff'))
    missing = sorted(set(ch for t in texts for ch in t if ch != ' ' and bytes(f.getmask(ch)) == box))
    if missing:
        raise SystemExit('yazı tipinde eksik harf: ' + ' '.join(missing))

def main():
    os.makedirs(OUT, exist_ok=True)
    js = ("const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8').replace('export default','module.exports =');"
          "const m={exports:{}};new Function('module',s)(m);console.log(JSON.stringify(m.exports));")
    S = json.loads(subprocess.check_output(['node', '-e', js, os.path.join(ROOT, 'logic', 'strings.js')]))
    check_glyphs([t for lang in S['LANGS'] for t in S['TEXT'][lang].values()] + ['0123456789+/%.'])
    lbl = {}
    for lang in S['LANGS']:
        lbl[lang] = {}
        for key, text in S['TEXT'][lang].items():
            size, weight, color, stroke = STYLES[S['STYLE'][key]]
            im = render(text, size, weight, color, stroke)
            im.save(os.path.join(OUT, '%s_%s.png' % (lang, key)), optimize=True)
            lbl[lang][key] = [im.width, im.height]
    dig = {}
    for cls, (size, col, stroke) in DIGITS.items():
        ws = {}
        h = 0
        for ch in '0123456789+/%.':
            im = render(ch, size, 'SemiBold', col, stroke)
            name = {'+': 'plus', '/': 'slash', '%': 'pct', '.': 'dot'}.get(ch, ch)
            im.save(os.path.join(OUT, '%s_%s.png' % (cls, name)), optimize=True)
            ws[name] = im.width
            h = max(h, im.height)
        dig[cls] = {'h': h, 'w': ws}
    with open(os.path.join(ROOT, 'logic', 'textmap.js'), 'w') as f:
        f.write('// BearLoop - yazı görsellerinin ölçüleri. tools/text_assets.py üretir, elle değiştirme.\n')
        f.write('export default ' + json.dumps({'lbl': lbl, 'dig': dig}, ensure_ascii=False, indent=1, sort_keys=True) + ';\n')
    print('yazı görselleri:', sum(len(v) for v in lbl.values()), 'rakam:', 14 * len(DIGITS))

if __name__ == '__main__':
    main()
