<p align="center"><img src="docs/banner.png" alt="BearLoop" width="900"></p>

<h1 align="center">BearLoop</h1>

<p align="center">
  <b>Huawei Watch GT4 için özgün, 3D görünümlü sonsuz koşu oyunu</b><br>
  <img alt="Platform" src="https://img.shields.io/badge/platform-HarmonyOS%20Lite%20Wearable-orange">
  <img alt="Cihaz" src="https://img.shields.io/badge/cihaz-Huawei%20Watch%20GT4-blue">
  <img alt="Dil" src="https://img.shields.io/badge/dil-JS%20(ES5)-yellow">
  <img alt="Testler" src="https://github.com/yagizturkmen-ceng/BearLoop/actions/workflows/test.yml/badge.svg">
  <img alt="Saat derlemesi" src="https://github.com/yagizturkmen-ceng/BearLoop/actions/workflows/watch-build.yml/badge.svg">
  <img alt="Durum" src="https://img.shields.io/badge/durum-ger%C3%A7ek%20GT4'te%20%C3%A7al%C4%B1%C5%9F%C4%B1yor-brightgreen">
</p>

---

## İçindekiler

- [Tanıtım](#tanıtım)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Kontroller](#kontroller)
- [Özellikler](#özellikler)
- [Teknoloji ve mimari](#teknoloji-ve-mimari)
- [Saatte performans](#saatte-performans)
- [Kurulum ve saate yükleme](#kurulum-ve-saate-yükleme)
- [Testler](#testler)
- [Görselleri ve sesleri yeniden üretmek](#görselleri-ve-sesleri-yeniden-üretmek)
- [Yol haritası](#yol-haritası)
- [Bilinen sınırlar](#bilinen-sınırlar)
- [Katkı](#katkı)
- [Lisans](#lisans)

## Tanıtım

BearLoop'ta atkılı, sırt çantalı bir ayı yavrusu üç şeritli orman yolunda koşuyor. Kayalardan kaçıyor, kütüklerin üstünden zıplıyor, dalların ve arıların altından kayıyor, dereyi tek köprüden geçiyor ve yol boyunca bal topluyor. Koşu uzadıkça oyun hızlanıyor, sahne sabahtan sonbahara ve geceye geçiyor.

Saat gerçek 3D çalıştıramadığı için tüm modeller Blender'da 3D olarak hazırlanıp önceden render edildi. Oyun bu kareleri 466x466 yuvarlak ekranda 2.5D olarak çiziyor.

Oyun gerçek bir Huawei Watch GT4 üzerinde kuruldu ve oynandı. Mantık 25 adım/sn ile çalışıyor; ekran saatin çizim gücüne göre 11-17 fps arasında yenileniyor (bkz. [Saatte performans](#saatte-performans)).

## Ekran görüntüleri

<table>
<tr><td align="center"><img src="docs/screens/01_menu.png" width="200" alt="Ana menü"><br><sub>Ana menü</sub></td><td align="center"><img src="docs/screens/02_dere.png" width="200" alt="Köprülü dere"><br><sub>Köprülü dere</sub></td><td align="center"><img src="docs/screens/03_sonbahar.png" width="200" alt="Sonbahar, BAL harfleri"><br><sub>Sonbahar, BAL harfleri</sub></td><td align="center"><img src="docs/screens/04_gece.png" width="200" alt="Gece, arı"><br><sub>Gece, arı</sub></td></tr>
<tr><td align="center"><img src="docs/screens/05_kis.png" width="200" alt="Kış teması, kutup ayısı"><br><sub>Kış teması, kutup ayısı</sub></td><td align="center"><img src="docs/screens/06_dukkan.png" width="200" alt="Dükkân"><br><sub>Dükkân</sub></td><td align="center"><img src="docs/screens/07_mevsim.png" width="200" alt="Mevsim ödülü"><br><sub>Mevsim ödülü</sub></td><td align="center"><img src="docs/screens/08_gorevler.png" width="200" alt="Günlük görevler"><br><sub>Günlük görevler</sub></td></tr>
<tr><td align="center"><img src="docs/screens/09_basarim.png" width="200" alt="Başarımlar"><br><sub>Başarımlar</sub></td><td align="center"><img src="docs/screens/10_son.png" width="200" alt="Yeni rekor"><br><sub>Yeni rekor</sub></td></tr>
</table>

**Kostümler ve ayılar**

<p align="center"><img src="docs/kostumler.png" alt="Kostümler" width="900"></p>

## Kontroller

| Hareket | Ne yapar |
|---|---|
| Sola / sağa kaydır | Şerit değiştir |
| Dokun veya yukarı kaydır | Zıpla |
| Aşağı kaydır | Kay (havadayken hızlı iniş) |
| Bileği yukarı salla (isteğe bağlı) | Zıpla |
| Uzun bas | Duraklat (dokununca 3-2-1 ile devam) |
| Duraklatmada sağa kaydır | Koşuyu kaydet ve çık (menüde **Devam** ile sürer) |
| Menüde sağa kaydır | Uygulamadan çık |

## Özellikler

<table>
<tr><td valign="top" width="50%">

**Koşu**
- Kaya, kütük, alçak dal, hareketli arı ve köprülü dere
- Engel desenleri (duvar, zikzak, slalom), artan zorluk, kolay mod
- Bal dizileri, kıl payı bonusu, mini görevler
- B-A-L harfleri ve nadir altın petek
- Güçler: kalkan, mıknatıs, x2 (5 seviyeye kadar yükseltilir)
- Tökezleme ve arı sürüsü, 30 bal ile bir kez devam

**Dünya**
- Sabah, sonbahar, gece ve kış temaları
- AMOLED için siyah gece gökyüzü
- 3D ayı, engeller ve arka planlar

</td><td valign="top" width="50%">

**İlerleme**
- Günlük 3 görev, seri ve kalıcı puan bonusu
- Dükkân: 10 kostüm/ayı, güç yükseltmeleri, tema seçimi
- Kutup ayısı: kış haftasının mevsim ödülü (300 bal)
- Haftalık etkinlik ve herkes için aynı günlük parkur
- Seviye/XP, son 5 rekor, 12 başarım, istatistikler
- Kovan (30 dakikada 1 bal) ve adım ödülü (200 adım = 1 bal)

**Saat**
- Türkçe ve İngilizce, Fredoka yazı tipi
- Titreşim ve ses efektleri, ayarlardan açılıp kapanır
- Bilek inince otomatik duraklatma, yarım koşu kaydı
- Pil dostu mod (%20 altı) ve kare süresi ölçümü
- İlk koşuda oynarken öğreten eğitim

</td></tr>
</table>

Tüm kod, görseller ve sesler bu proje için sıfırdan üretildi. Başka bir oyundan içerik alınmadı.

## Teknoloji ve mimari

| | |
|---|---|
| Cihaz | Huawei Watch GT4, HarmonyOS Lite Wearable |
| Dil | JS (HML + CSS + JS, ES5 tarzı), FA modeli |
| Ekran | 466x466 yuvarlak; mantık 25 adım/sn, çizim 11-17 fps |
| Derleme | GitHub Actions, resmi HarmonyOS komut satırı araçları 6.1.1 (`watch-build.yml`) |
| IDE | DevEco Studio (Lite Wearable destekli sürüm) |
| Paket adı | `com.yagiz.bearloop` |
| Görseller | Blender (`bpy`), Python + Pillow |

Oyun mantığı platformdan bağımsız tek bir modülde: `logic/core.js` (`newGame`, `input`, `step`, `view`). Modül hiçbir saat arayüzü kullanmıyor, her kare için çizilecek her şeyi düz bir nesne olarak veriyor. Android sürümü de aynı modülü kullanacak.

Saat tek bir JS sayfasını en fazla 48 KB derlenmiş kodla açabildiği için uygulama iki sayfaya bölündü:

| Sayfa | Görev | Yüklediği modüller |
|---|---|---|
| `pages/index` | Menü, dükkân, görevler, ayarlar, oyun sonu, kayıt | save, ui, tasks, meta, progress, outfits, steps |
| `pages/game` | Koşu ve duraklatma | core, uiplay, slots, power |

Sayfalar birbirine dosyayla bilgi veriyor: menü koşu ayarlarını `go.json`'a yazıp oyun sayfasını açıyor, oyun sayfası sonucu `res.json`'a yazıp menüye dönüyor. Rekor, görevler, başarımlar ve kayıt menüde işleniyor. Geçiş yalnız koşu başında ve sonunda olduğu için oyunu yavaşlatmıyor.

```
entry/src/main/js/default/
├── common/          # PNG görseller; o/<kostüm>/, t/ yazılar, sfx/ sesler
├── logic/
│   ├── core.js      # oyun mantığı
│   ├── save.js      # iki yuvalı, bozulmaya dayanıklı kayıt
│   ├── ui.js        # menü ekranlarının yerleşimi
│   ├── uiplay.js    # koşu / duraklatma göstergesi (oyun sayfası)
│   ├── strings.js   # TR / EN metinler
│   └── ...          # tasks, progress, meta, outfits, sound, steps, power, perf
├── pages/index/     # menü sayfası
└── pages/game/      # koşu sayfası
docs/                # README görselleri (pakete girmez)
test/                # node --test testleri
tools/               # Blender modelleri, görsel / yazı / ses betikleri
tools/watch/         # saate yükleme: paket dönüştürme ve imza
appgallery/          # mağaza ekran görüntüleri
```

## Saatte performans

Gerçek GT4'te log ile ölçülen kare başına süreler (DevEco Assistant > Logs, `BearLoop fps` satırı):

| Aşama | FPS | Yapılan |
|---|---|---|
| İlk çalışan sürüm | ~5 | — |
| Her karede yeniden kurulan liste yok, zamana bağlı adım | ~10 | yol izleri kaldırıldı |
| Hareketli ağaç yok, en fazla 8 nesne | ~11 | arka plandaki ağaçlar kaldı |
| Tam ekran petek halkası koşuda yok | ~15 | menüde duruyor |
| Saydam gölge yok, seyrek resim değişimi, en fazla 6 nesne | 11-17 | şu anki sürüm |

Oyun mantığı kare başına 1-2 ms sürüyor; asıl maliyet saatin ekranı çizmesi. En pahalı şeyler tam ekran yarı saydam katmanlar ve her yeni görselin çözülmesi. Lite Wearable saatlerde bu tür resimli bir oyun için 25 fps gerçekçi değil.

## Kurulum ve saate yükleme

GT4 bir **Lite Wearable** saat: Wi-Fi'si ve HDC hata ayıklaması yok, DevEco Studio'ya doğrudan bağlanmıyor. Gerçek saatte çalışan yol şu:

### 1. Paketi derlemek (GitHub Actions)

Her push'ta `.github/workflows/watch-build.yml` resmi HarmonyOS komut satırı araçlarıyla (6.1.1) imzasız paketi derler ve `bearloop-watch-<numara>` adıyla artifact olarak yükler. Aynı adım derlenmiş sayfa boyutlarını da yazdırır; her sayfa 48 KB'ın altında olmalı.

Proje ayarları: `compileSdkVersion` 6.1.1(24), `compatibleSdkVersion` ve `targetSdkVersion` 4.0.0(10) (GT4 en fazla API 10 kabul ediyor), simge `icon.png` 104x104, `icon_small.png` 32x32.

### 2. İmza dosyaları (bir kez)

1. Telefona **HUAWEI DevEco Assistant** kur, **Lite Wearable** sekmesinde saati bağla ve UDID'yi kopyala ([resmi rehber](https://developer.huawei.com/consumer/en/doc/app/agc-help-add-device-0000001946142249)).
2. AppGallery Connect'te cihazı UDID ile kaydet, hata ayıklama sertifikası (`.cer`) ve bu cihazı içeren hata ayıklama profili (`.p7b`) oluştur.
3. Anahtar (`.p12`), sertifika ve profil **repoya konmaz** (`.gitignore` hepsini dışarıda tutar).

### 3. Saate uygun paketi üretmek

Artifact içindeki `entry-default.hap` saatin istediği imzalı lite pakete çevrilir:

```
export SIGN_DIR=/imza/klasoru SIGN_PASS=... SIGN_TOOL=/yol/hapsigntoolv2.jar
tools/watch/sign.sh entry-default.hap BearLoop.hap
```

`tools/watch/mkhap.py` paketi lite `.bin` biçimine çevirir ve `config.json`'u saatin kabul edeceği hale getirir; `sign.sh` bunu imzalayıp tek girişli (`signed.bin`, sıkıştırmasız) bir `.hap`'a sarar.

### 4. Saate göndermek

`BearLoop.hap` dosyasını telefonda `/sdcard/haps/` klasörüne kopyala, DevEco Assistant > Lite Wearable ekranından saate yükle. Hata ayıklama logları aynı uygulamanın **Logs** ekranında görünür.

### Kurulum hata kodları

| Kod | Anlamı | Çözüm |
|---|---|---|
| 40 | config veya kaynak hatası | API 10, simge 104x104, uygulama adı ≤ 22 karakter |
| 34 | bir JS sayfası 48 KB'tan büyük | sayfaları böl, sayfa başına modül sayısını azalt |
| Büyük dosya | paket saate sığmıyor | `mkhap.py` ile gereksiz `.png.bin` dosyalarını at |

## Testler

Ek paket gerekmez (Node 18+):

```
node --test test/*.test.cjs
```

87 test oyun mantığını, kaydı, ekran yerleşimlerini, sesleri ve paket boyutu bütçesini kontrol ediyor. GitHub Actions her push'ta çalıştırıyor.

## Görselleri ve sesleri yeniden üretmek

Blender kurmaya gerek yok, `bpy` Python paketi yeterli.

| Betik | Ne üretir |
|---|---|
| `tools/blender/bear.py` | Ayı (`--costume`, `--species brown/polar/panda`) |
| `tools/outfit_frames.py` | Kostüm kareleri ve `logic/bearmap.js` |
| `tools/blender/props.py` + `tools/props_frames.py` | Engeller ve toplanabilirler, 9 boyut |
| `tools/blender/world.py` | Arka planlar ve ağaçlar |
| `tools/text_assets.py` | Yazı görselleri ve `logic/textmap.js` |
| `tools/ui_assets.py` | Düğmeler ve arayüz parçaları |
| `tools/sfx.py` | Ses efektleri (sentez, MP3) |
| `tools/compress_png.py` | PNG sıkıştırma (yeni görsellerden sonra) |

Görsel paketi bütçesi 2,5 MiB'tır ve `test/assets.test.cjs` ile denetlenir. Şu an sınıra yakın (yaklaşık 2,47 MiB).

## Yol haritası

- [x] Saat sürümü (GT4): gereksinim dokümanındaki tüm Must, Should ve Could özellikleri
- [x] Gerçek GT4'te kurulum ve oynanış
- [ ] Ses (saatin lite SDK'sında ses modülü yok)
- [ ] AppGallery yayını
- [ ] **Android sürümü (sonra eklenecek):** oyun mantığı platformdan bağımsız olduğu için yalnızca Android'in çizim ve giriş katmanı yazılacak.

## Bilinen sınırlar

- Döner taç (crown) GT4'ün Lite JS arayüzünde olmadığı için kullanılmadı.
- GT4'ün lite SDK'sı `@system.audio` modülünü içermiyor; ses efektleri hazır ama saatte kapalı (oyun sessiz çalışır).
- Lite Wearable'da görsel ölçekleme garantili değil, bu yüzden tüm nesneler 9 boyutta önceden çizildi.
- HML bağlamalarında aritmetik yapılamadığı için tüm konumlar JS tarafında hesaplanıyor.
- Tek JS sayfası en fazla 48 KB derlenmiş kod olabilir; bu yüzden menü ve koşu ayrı sayfalar.
- Sayfa metodu adı `render` saatin çerçevesine ayrılmış (çağrılınca "Expected a function"); çizim metodu `draw`.
- Saatin taç ve alt tuşu Lite JS uygulamasına iletilmiyor; çıkış duraklatma ekranında sağa kaydırarak yapılıyor.
- Çizim 11-17 fps; daha fazlası için görselden ödün vermek gerekiyor.

## Katkı

Bu depo şu an özel bir proje. Öneri veya hata bildirimi için bir issue açabilirsin. Kod gönderirken:

1. `main` dalından yeni bir dal aç.
2. Kodu ES5 tarzında yaz (`let`, ok fonksiyonu, sınıf yok).
3. `node --test test/*.test.cjs` testlerinin hepsi geçsin, yeni görsel eklediysen `tools/compress_png.py` çalıştır.
4. Pull request aç.

## Lisans

Tüm hakları saklıdır. Kod, görseller ve sesler izin alınmadan kopyalanamaz veya dağıtılamaz.
Fredoka yazı tipi SIL Open Font License ile kullanılıyor (`tools/fonts/OFL.txt`).

---

Hazırlayan: **Yağız**
