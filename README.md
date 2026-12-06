<p align="center"><img src="docs/banner.png" alt="BearLoop" width="900"></p>

<h1 align="center">BearLoop</h1>

<p align="center">
  <b>Huawei Watch GT4 için özgün, 3D görünümlü sonsuz koşu oyunu</b><br>
  <img alt="Platform" src="https://img.shields.io/badge/platform-HarmonyOS%20Lite%20Wearable-orange">
  <img alt="Cihaz" src="https://img.shields.io/badge/cihaz-Huawei%20Watch%20GT4-blue">
  <img alt="Dil" src="https://img.shields.io/badge/dil-JS%20(ES5)-yellow">
  <img alt="Testler" src="https://github.com/yagizturkmen-ceng/BearLoop/actions/workflows/test.yml/badge.svg">
</p>

---

## İçindekiler

- [Tanıtım](#tanıtım)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Kontroller](#kontroller)
- [Özellikler](#özellikler)
- [Teknoloji ve mimari](#teknoloji-ve-mimari)
- [Kurulum ve saate yükleme](#kurulum-ve-saate-yükleme)
- [Testler](#testler)
- [Görselleri ve sesleri yeniden üretmek](#görselleri-ve-sesleri-yeniden-üretmek)
- [Yol haritası](#yol-haritası)
- [Bilinen sınırlar](#bilinen-sınırlar)
- [Katkı](#katkı)
- [Lisans](#lisans)

## Tanıtım

BearLoop'ta atkılı, sırt çantalı bir ayı yavrusu üç şeritli orman yolunda koşuyor. Kayalardan kaçıyor, kütüklerin üstünden zıplıyor, dalların ve arıların altından kayıyor, dereyi tek köprüden geçiyor ve yol boyunca bal topluyor. Koşu uzadıkça oyun hızlanıyor, sahne sabahtan sonbahara ve geceye geçiyor.

Saat gerçek 3D çalıştıramadığı için tüm modeller Blender'da 3D olarak hazırlanıp önceden render edildi. Oyun bu kareleri 2.5D olarak çiziyor, 466x466 yuvarlak ekranda 25 fps ile akıyor.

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
- 3D ayı, engeller, ağaçlar ve arka planlar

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
| Ekran | 466x466 yuvarlak, 25 fps |
| IDE | DevEco Studio (Lite Wearable destekli sürüm) |
| Paket adı | `com.yagiz.bearloop` |
| Görseller | Blender (`bpy`), Python + Pillow |

Oyun mantığı platformdan bağımsız tek bir modülde: `logic/core.js` (`newGame`, `input`, `step`, `view`). Modül hiçbir saat arayüzü kullanmıyor, her kare için çizilecek her şeyi düz bir nesne olarak veriyor. Saat katmanı (`pages/index/index.js`) yalnızca girişi, zamanlayıcıyı, kaydı, sesi ve çizimi yapıyor. Android sürümü de aynı modülü kullanacak.

```
entry/src/main/js/default/
├── common/          # PNG görseller; o/<kostüm>/, t/ yazılar, sfx/ sesler
├── logic/
│   ├── core.js      # oyun mantığı
│   ├── save.js      # iki yuvalı, bozulmaya dayanıklı kayıt
│   ├── ui.js        # ekran yerleşimleri
│   ├── strings.js   # TR / EN metinler
│   └── ...          # tasks, progress, meta, outfits, sound, steps, power, perf
└── pages/index/     # saat katmanı
docs/                # README görselleri (pakete girmez)
test/                # node --test testleri
tools/               # Blender modelleri, görsel / yazı / ses betikleri
appgallery/          # mağaza ekran görüntüleri
```

## Kurulum ve saate yükleme

### 1. Projeyi DevEco Studio'ya almak

1. [DevEco Studio](https://developer.huawei.com/consumer/en/deveco-studio/) indir ve kur. Lite Wearable şablonunu gösteren bir sürüm seç (3.1.x güvenli tercih).
2. İlk açılışta SDK'yı indirmesine izin ver. SDK Manager'da **Lite Wearable / JS** bileşeninin kurulu olduğundan emin ol.
3. **File > New > Create Project** ile **Lite Wearable > Empty Ability (JS)** şablonuyla yeni bir proje oluştur. Paket adını `com.yagiz.bearloop` yap.
4. Bu repodaki `entry/src/main/js/default/` klasörünü yeni projenin aynı yolundaki klasörün **üstüne kopyala**. `config.json` içindeki `label` ve `bundleName` alanlarını bu repodakiyle eşle (diğer alanları DevEco'nun oluşturduğu gibi bırak).
5. `entry/src/main/resources/base/media/icon.png` için kendi simgeni koyabilirsin (şablonun simgesi de çalışır).

Neden şablon üzerinden? DevEco sürümüne göre `build-profile.json5`, `hvigorfile` ve `oh-package.json5` dosyaları değişiyor. Bunları DevEco'nun kendi üretmesi en sorunsuz yol, oyun kodu ise sürümden bağımsız.

### 2. Saatsiz deneme (Previewer)

DevEco Studio'da `index.hml` açıkken sağdaki **Previewer** panelini aç. Yuvarlak saat ekranında oyunu fareyle (tıkla = dokun, sürükle = kaydır) deneyebilirsin. Ayrıca **Tools > Device Manager** üzerinden Lite Wearable simülatörü çalıştırılabilir.

### 3. Saate yükleme (GT4)

GT4 bir **Lite Wearable** saat: Wi-Fi'si ve HDC/Wi-Fi hata ayıklama menüsü yok, DevEco Studio'ya doğrudan bağlanmıyor. Yükleme telefon üzerinden yapılıyor ve bir **Android/Huawei telefon** gerekiyor (iPhone'daki Huawei Health üçüncü taraf saat uygulaması yüklemiyor).

1. **UDID'yi al:** Telefona **HUAWEI DevEco Assistant** uygulamasını kur, **Lite Wearable** sekmesinde **Connect**'e bas, Huawei Health ile saati eşleştir. Saatin UDID'si DevEco Assistant ekranında görünür ([resmi rehber](https://developer.huawei.com/consumer/en/doc/app/agc-help-add-device-0000001946142249)). Not: Uygulama bazı bölgelerin AppGallery'sinde listelenmiyor.
2. **Cihazı kaydet:** AppGallery Connect'te **Kullanıcılar ve izinler > Cihaz yönetimi > Cihaz ekle** ile UDID'yi gir.
3. **İmza:** AppGallery Connect'te hata ayıklama sertifikası ve bu cihazı içeren hata ayıklama profili oluştur. DevEco Studio'da **File > Project Structure > Signing Configs** altına bağla.
4. **Paketi üret:** **Build > Build Hap(s)/APP(s) > Build Hap(s)**. İmzalı paket `build/outputs` altında oluşur.
5. **Saate gönder:** İmzalı paketi telefona aktar, DevEco Assistant / Huawei Health üzerinden saate gönder.

Bu bölüm gerçek GT4 üzerinde henüz uçtan uca denenmedi. Huawei menü adlarını sürümler arasında değiştirebiliyor.

## Testler

Ek paket gerekmez (Node 18+):

```
node --test test/*.test.cjs
```

83 test oyun mantığını, kaydı, ekran yerleşimlerini, sesleri ve paket boyutu bütçesini kontrol ediyor. GitHub Actions her push'ta çalıştırıyor.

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
- [ ] Gerçek saatte test (ses dahil)
- [ ] AppGallery yayını
- [ ] **Android sürümü (sonra eklenecek):** oyun mantığı platformdan bağımsız olduğu için yalnızca Android'in çizim ve giriş katmanı yazılacak.

## Bilinen sınırlar

- Döner taç (crown) GT4'ün Lite JS arayüzünde olmadığı için kullanılmadı.
- GT4'ün lite SDK'sı `@system.audio` modülünü içermiyor; ses efektleri hazır ama saatte kapalı (oyun sessiz çalışır).
- Lite Wearable'da görsel ölçekleme garantili değil, bu yüzden tüm nesneler 9 boyutta önceden çizildi.
- HML bağlamalarında aritmetik yapılamadığı için tüm konumlar JS tarafında hesaplanıyor.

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
