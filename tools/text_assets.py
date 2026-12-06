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
STYLES = {
    'logo':  (42, 'Bold', (255, 194, 26), BROWN),
    'title': (32, 'SemiBold', (255, 194, 26), BROWN),
    'btn':   (24, 'SemiBold', (40, 24, 8), None),
    'start': (23, 'SemiBold', (150, 210, 80), (20, 40, 10)),
    'hint':  (20, 'Medium', (220, 228, 232), None),
    'label': (24, 'SemiBold', (255, 255, 255), BROWN),
    'tip':   (27, 'SemiBold', (255, 194, 26), BROWN),
}
DIGITS = {'hud': 40, 'big': 52, 'small': 26, 'tiny': 21}

def font(size, weight):
    f = ImageFont.truetype(FONT, size, layout_engine=ImageFont.Layout.BASIC)
    f.set_variation_by_name(weight)
    return f

def render(text, size, weight, color, stroke):
    f = font(size, weight)
    sw = max(2, size // 11) if stroke else 0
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
    check_glyphs([t for lang in S['LANGS'] for t in S['TEXT'][lang].values()] + ['0123456789+'])
    lbl = {}
    for lang in S['LANGS']:
        lbl[lang] = {}
        for key, text in S['TEXT'][lang].items():
            size, weight, color, stroke = STYLES[S['STYLE'][key]]
            im = render(text, size, weight, color, stroke)
            im.save(os.path.join(OUT, '%s_%s.png' % (lang, key)), optimize=True)
            lbl[lang][key] = [im.width, im.height]
    dig = {}
    for cls, size in DIGITS.items():
        ws = {}
        h = 0
        for ch in '0123456789+':
            im = render(ch, size, 'SemiBold', (255, 255, 255), BROWN)
            name = 'plus' if ch == '+' else ch
            im.save(os.path.join(OUT, '%s_%s.png' % (cls, name)), optimize=True)
            ws[name] = im.width
            h = max(h, im.height)
        dig[cls] = {'h': h, 'w': ws}
    with open(os.path.join(ROOT, 'logic', 'textmap.js'), 'w') as f:
        f.write('// BearLoop - yazı görsellerinin ölçüleri. tools/text_assets.py üretir, elle değiştirme.\n')
        f.write('export default ' + json.dumps({'lbl': lbl, 'dig': dig}, ensure_ascii=False, indent=1, sort_keys=True) + ';\n')
    print('yazı görselleri:', sum(len(v) for v in lbl.values()), 'rakam:', 11 * len(DIGITS))

if __name__ == '__main__':
    main()
