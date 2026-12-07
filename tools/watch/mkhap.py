"""BearLoop - GitHub Actions'ın ürettiği .hap'ı GT4'ün kabul ettiği lite .bin biçimine çevirir.

Kullanım: python3 tools/watch/mkhap.py entry-default.hap out.bin [1]
  1 verilirse yalnız resources/base/media altındaki .png.bin dosyaları tutulur
  (diğerleri saatte gereksiz, paketi 24 MB'tan ~2.8 MB'a indirir).

Bin biçimi: 0xBE, >I paket adı uzunluğu + paket adı, sonra her dosya için
  >I ad uzunluğu, ad, >I klasör uzunluğu, klasör, >Q boyut, veri (klasör derinliğine göre sıralı).
config.json temizlenir: appEnvironments ve compileSdk* silinir, module.package = bundleName,
version.code = 0 (saat bu alanlarla 40 hatası veriyor).
"""
import json
import struct
import sys
import zipfile


def main():
    src, out = sys.argv[1], sys.argv[2]
    drop = len(sys.argv) > 3 and sys.argv[3] == '1'
    z = zipfile.ZipFile(src)
    files = {}
    for i in z.infolist():
        if i.is_dir():
            continue
        if drop and i.filename.endswith('.png.bin') and 'resources/base/media' not in i.filename:
            continue
        files[i.filename] = z.read(i.filename)
    c = json.loads(files['config.json'].decode('utf-8-sig'))
    c['app'].pop('appEnvironments', None)
    for k in ('compileSdkVersion', 'compileSdkType'):
        c['app']['apiVersion'].pop(k, None)
    c['module']['package'] = c['app']['bundleName']
    c['app']['version']['code'] = 0
    files['config.json'] = json.dumps(c, ensure_ascii=False, separators=(',', ':')).encode()
    bn = c['app']['bundleName'].encode()
    o = bytearray([0xBE]) + struct.pack('>I', len(bn)) + bn
    for p in sorted(files, key=lambda a: (a.count('/'), a)):
        d = files[p]
        name = p.rsplit('/', 1)[-1].encode()
        rel = ('/' + p.rsplit('/', 1)[0]).encode() if '/' in p else b''
        o += struct.pack('>I', len(name)) + name + struct.pack('>I', len(rel)) + rel + struct.pack('>Q', len(d)) + d
    with open(out, 'wb') as f:
        f.write(o)
    print(out, len(o), len(files))


if __name__ == '__main__':
    main()
