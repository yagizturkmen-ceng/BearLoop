# Fredoka'da Türkçeye özgü ş Ş ğ Ğ İ harfleri yok (google/fonts sürümü).
# Bu betik, yazı tipinin kendi parçalarından (s, g, I + çengel/kısa işareti/nokta)
# bu harfleri ekler. Konumlar yazı tipindeki ç, Ç, ö, Ö, Í harflerinden alınır.
# SIL OFL 1.1 değiştirmeye izin verir; değiştirilmiş dosya: Fredoka-TR.ttf
# Kullanım: python tools/fonts/add_turkish.py  (fonttools gerekli)
import copy, os
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent

D = os.path.dirname(__file__)
f = TTFont(os.path.join(D, 'Fredoka.ttf'))
glyf, hmtx, gvar = f['glyf'], f['hmtx'], f['gvar']

def cx(name):
    g = glyf[name]
    g.recalcBounds(glyf)
    return (g.xMin + g.xMax) / 2.0

# yeni harf: (ad, kod, taban, işaret, örnek harf)
NEW = [
    ('scedilla', 0x015F, 's', 'uni0327', 'ccedilla'),
    ('Scedilla', 0x015E, 'S', 'uni0327', 'Ccedilla'),
    ('gbreve', 0x011F, 'g', 'uni0306', 'odieresis'),
    ('Gbreve', 0x011E, 'G', 'uni0306', 'Odieresis'),
    ('Idotaccent', 0x0130, 'I', 'uni0307', 'Iacute'),
]
order = list(f.getGlyphOrder())
for name, code, base, mark, ref in NEW:
    rb, rm = glyf[ref].components
    ox = rm.x + (cx(base) - cx(rb.glyphName)) - (cx(mark) - cx(rm.glyphName))
    g = Glyph()
    g.numberOfContours = -1
    c1 = GlyphComponent(); c1.glyphName = base; c1.x = 0; c1.y = 0; c1.flags = 0x204
    c2 = GlyphComponent(); c2.glyphName = mark; c2.x = int(round(ox)); c2.y = rm.y; c2.flags = 0x4
    g.components = [c1, c2]
    glyf[name] = g
    hmtx[name] = hmtx[base]
    gvar.variations[name] = copy.deepcopy(gvar.variations.get(ref, []))
    if name not in order:
        order.append(name)
    for t in f['cmap'].tables:
        t.cmap[code] = name
f.setGlyphOrder(order)
del f['HVAR']   # genişlik değişimleri gvar'dan okunur
f['maxp'].numGlyphs = len(order)
f.save(os.path.join(D, 'Fredoka-TR.ttf'))
print('eklendi:', [n[0] for n in NEW])
