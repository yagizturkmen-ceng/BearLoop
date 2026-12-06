# BearLoop - common/ içindeki PNG'leri kayıplı sıkıştırır (256 renk paleti + saydamlık).
# Saatin görsel çözücüsü paletli PNG'yi ve saydamlığı destekler (libpng: palette_to_rgb, tRNS_to_alpha).
# Kurulum (yalnız bulut çalışma alanında): python -m venv qvenv && qvenv/bin/pip install imagequant pillow
# Kullanım: qvenv/bin/python tools/compress_png.py <common_klasörü> [dosya ...]
# Zaten paletli olan ya da sıkıştırınca büyüyen dosyalar olduğu gibi kalır.
import os, sys, io
from PIL import Image
import imagequant

def compress(path):
    im = Image.open(path)
    if im.mode == 'P':
        return 0
    before = os.path.getsize(path)
    q = imagequant.quantize_pil_image(im.convert('RGBA'), dithering_level=1.0,
                                      max_colors=256, min_quality=70, max_quality=95)
    buf = io.BytesIO()
    q.save(buf, format='PNG', optimize=True)
    if buf.tell() >= before:
        return 0
    with open(path, 'wb') as f:
        f.write(buf.getvalue())
    return before - buf.tell()

def main():
    root = sys.argv[1]
    names = sys.argv[2:] or sorted(f for f in os.listdir(root) if f.endswith('.png'))
    saved = 0
    for n in names:
        p = n if os.path.isabs(n) else os.path.join(root, n)
        try:
            saved += compress(p)
        except Exception as e:  # sıkıştırılamazsa dosya aynen kalır
            print('atlandı', n, e)
    total = sum(os.path.getsize(os.path.join(root, f)) for f in os.listdir(root) if f.endswith('.png'))
    print('kazanç %.1f KB, toplam %.1f KB' % (saved / 1024, total / 1024))

if __name__ == '__main__':
    main()
