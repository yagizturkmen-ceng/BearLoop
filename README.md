# BearLoop

Huawei Watch GT4 için özgün bir sonsuz koşu oyunu. Atkılı, sırt çantalı bir ayı yavrusu üç şeritli orman yolunda koşuyor: kayalardan kaçıyor, kütüklerin üstünden zıplıyor, dalların altından kayıyor ve bal topluyor. Koşu uzadıkça oyun hızlanıyor.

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

**Koşu**
- Engeller: kaya, kütük, alçak dal, hareketli arı ve köprülü dere (yalnız orta şeritten geçilir)
- Engel desenleri (duvar, zikzak, slalom) ve yavaş yavaş artan zorluk; kolay mod
- Bal dizileri, kıl payı bonusu, mini görevler, B-A-L harfleri ve nadir altın petek
- Güçler: kalkan, mıknatıs, x2 (Dükkân'dan 5 seviyeye kadar uzatılır)
- Tökezleme ve arı sürüsü; 30 bal ile bir kez devam

**Dünya**
- Sabah, sonbahar, gece ve kış temaları; gece için AMOLED siyah gökyüzü
- 3D (Blender) ayı, engeller, ağaçlar ve arka planlar

**İlerleme**
- Günlük 3 görev, seri ve kalıcı puan bonusu
- Dükkân: 10 kostüm/ayı (panda dahil), güç yükseltmeleri, tema seçimi
- Kutup ayısı: kış haftasında 300 bal toplayanın mevsim ödülü
- Haftalık etkinlik (bal, gece, arı, kış haftası) ve herkes için aynı günlük parkur
- Seviye/XP, rekor listesi (son 5), 12 başarım, istatistikler
- Kovan: oyun kapalıyken 30 dakikada 1 bal biriktirir
- Adımlar: 200 adım = 1 bal (günde en çok 50)
- Koşu öncesi takviye: kalkan veya hızlı başlangıç

**Saat**
- Türkçe ve İngilizce (Ayarlar'dan), Fredoka yazı tipi (Türkçe harfler eklendi)
- Titreşim (açık / hafif / kapalı) ve ses efektleri (Ayarlar > Daha fazla)
- Bilek inince ya da uygulamadan çıkınca duraklatma; yarım koşu kaydı
- Pil dostu mod (%20 altı) ve kare süresi ölçümü
- İlk koşuda oynarken öğreten eğitim

Tüm kod, görseller ve sesler bu proje için sıfırdan üretildi; başka bir oyundan içerik alınmadı.

## Teknoloji

- Cihaz: Huawei Watch GT4, HarmonyOS **Lite Wearable**
- Dil: JS (HML + CSS + JS, ES5 tarzı), FA modeli, 466x466 yuvarlak ekran
- IDE: DevEco Studio (Lite Wearable destekli sürüm)
- Paket adı: `com.yagiz.bearloop`

## Proje yapısı

```
entry/src/main/js/default/
├── common/          # PNG görseller, common/o/<kostüm>/, common/t/ yazılar, common/sfx/ sesler
├── logic/
│   ├── core.js      # platformdan bağımsız oyun mantığı (newGame / input / step / view)
│   ├── save.js      # iki yuvalı kayıt
│   ├── ui.js        # ekran yerleşimleri
│   ├── strings.js   # TR / EN metinler
│   └── ...          # tasks, progress, meta, outfits, sound, steps, power, perf
└── pages/index/     # saat katmanı: giriş, zamanlayıcı, kayıt, çizim
test/                # node --test testleri
tools/               # Blender modelleri, görsel / yazı / ses üretim betikleri
appgallery/          # mağaza ekran görüntüleri
```

## Testler

Ek paket gerekmez (Node 18+):

```
node --test test/*.test.cjs
```

83 test; GitHub Actions her push'ta çalıştırır.

## Görselleri ve sesleri yeniden üretmek

Blender kurmaya gerek yok, `bpy` Python paketi yeterli. Başlıca betikler:

- `tools/blender/bear.py` ayı (`--costume`, `--species brown|polar|panda`), `tools/outfit_frames.py` kareler
- `tools/blender/props.py` engeller ve toplanabilirler, `tools/props_frames.py` 9 boyut
- `tools/blender/world.py` arka planlar ve ağaçlar
- `tools/text_assets.py` yazı görselleri, `tools/ui_assets.py` düğmeler, `tools/sfx.py` sesler
- Yeni PNG'lerden sonra `tools/compress_png.py`; paket bütçesi `test/assets.test.cjs` içinde

## Kurulum

1. [DevEco Studio](https://developer.huawei.com/consumer/en/deveco-studio/) indir ve kur. Lite Wearable şablonunu gösteren bir sürüm seç (3.1.x güvenli tercih).
2. İlk açılışta SDK'yı indirmesine izin ver. SDK Manager'da **Lite Wearable / JS** bileşeninin kurulu olduğundan emin ol.
3. **File > New > Create Project** ile **Lite Wearable > Empty Ability (JS)** şablonuyla yeni bir proje oluştur. Paket adını `com.yagiz.bearloop` yap.
4. Bu repodaki `entry/src/main/js/default/` klasörünü yeni projenin aynı yolundaki klasörün **üstüne kopyala**. `config.json` içindeki `label` ve `bundleName` alanlarını bu repodakiyle eşle (diğer alanları DevEco'nun oluşturduğu gibi bırak).
5. `entry/src/main/resources/base/media/icon.png` için kendi simgeni koyabilirsin (şablonun simgesi de çalışır).

Neden şablon üzerinden? DevEco sürümüne göre `build-profile.json5`, `hvigorfile` ve `oh-package.json5` dosyaları değişiyor. Bunları DevEco'nun kendi üretmesi en sorunsuz yol, oyun kodu ise sürümden bağımsız.

## Önizleme (saatsiz deneme)

DevEco Studio'da `index.hml` açıkken sağdaki **Previewer** panelini aç. Yuvarlak saat ekranında oyunu fareyle (tıkla = dokun, sürükle = kaydır) deneyebilirsin. Ayrıca **Tools > Device Manager** üzerinden Lite Wearable simülatörü çalıştırılabilir.

## Saate yükleme (GT4)

1. **Huawei geliştirici hesabı** aç ve DevEco Studio'da **File > Project Structure > Signing Configs** altında hesapla giriş yap. "Automatically generate signature" seçeneği hata ayıklama imzasını oluşturur.
2. Saatin seri numarası/UDID'si imzaya eklenmeli. Huawei AppGallery Connect üzerinden bir hata ayıklama sertifikası ve profili oluşturup saatin UDID'sini ekleyebilirsin (DevEco'nun otomatik imzası da çoğu durumda bunu yapar).
3. Saati telefondaki **Huawei Health** uygulamasına bağlı tut. Saatte **Ayarlar > Hakkında** bölümünde yazılım sürümüne art arda dokunarak geliştirici seçeneklerini aç, ardından **Developer options > HDC debugging / Wi-Fi debugging** seçeneğini etkinleştir.
4. Saat ve bilgisayar aynı Wi-Fi ağında olsun. Saatin gösterdiği IP ve portu not al.
5. DevEco Studio'da **Tools > Device Manager > Remote device (veya Connect via IP)** ile saati ekle.
6. **Build > Build Hap(s)/APP(s) > Build Hap(s)** ile paketi üret, ardından üstteki cihaz listesinden saati seçip **Run** (yeşil ok) ile yükle.

Not: Huawei menü adlarını ve debug yöntemini sürümler arasında değiştirebiliyor. Bir adım tutmazsa resmi rehbere bak: [HarmonyOS Wearable başlangıç rehberi](https://developer.huawei.com/consumer/en/multidevice/wearables/get-started/).

## Yol haritası

- [x] Saat sürümü (GT4): tüm Must, Should ve Could özellikleri
- [ ] Saatte gerçek cihaz testi (ses dahil)
- [ ] Android sürümü: sonra eklenecek. Oyun mantığı (`logic/core.js`) platformdan bağımsız olduğu için yalnızca Android'in çizim ve giriş katmanı yazılacak.

## Bilinen sınırlar

- Döner taç (crown) GT4'ün Lite JS arayüzünde yok, bu yüzden kullanılmadı.
- Ses `@system.audio` ile çalınıyor (yalnız MP3). Saat sesi çalamazsa oyun sessiz devam eder.
- Lite Wearable'da görsel ölçekleme garantili değil; tüm nesneler 9 boyutta önceden çizildi.
- Kare hızı 25 fps (`FRAME_MS` 40 ms).

---

Hazırlayan: **Yağız**
