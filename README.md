# BearLoop

Huawei Watch GT4 için özgün bir sonsuz koşu oyunu. Bolu ormanlarında bir ayı yavrusu üç şeritli orman yolunda kaçıyor: kayalardan şerit değiştirerek kurtuluyor, devrik kütüklerin üstünden zıplıyor, yoldaki balları topluyor. Oyun ilerledikçe hızlanıyor. Rekor skor saatin içinde saklanıyor.

## Kontroller

| Hareket | Ne yapar |
|---|---|
| Sola / sağa kaydır | Şerit değiştir (yumuşak geçiş) |
| Dokun veya yukarı kaydır | Zıpla (çömelme → zıplama → iniş) |
| Aşağı kaydır | Kay (havadayken: hızlı iniş) |
| Uzun bas | Duraklat, dokununca devam |
| Menüde sağa kaydır | Uygulamadan çık |

## Oyun özellikleri

- **Üç şerit, üç engel türü:** kaya (şerit değiştir), devrik kütük (zıpla), alçak dal (altından kay)
- **Bal dizileri:** şeritlerde art arda 5 bal; her bal 10 puan
- **Güç artırıcılar (10 sn):** kalkan (bir çarpmayı affeder), mıknatıs (tüm şeritlerdeki balı çeker), x2 (puanı ikiye katlar)
- **Tökezleme ve arı sürüsü:** burnunun dibindeki kayanın olduğu şeride geçmeye çalışırsan tökezlersin, arılar peşine düşer; arılar peşindeyken bir kez daha tökezlersen oyun biter
- **Bal ile devam:** toplanan bal birikir; oyun bitince 30 bal harcayıp bir kez kaldığın yerden devam edebilirsin
- **Değişen dünya:** her 700 puanda sahne değişir: sabah orman yolu → sonbahar Bolu ormanı → gece ateşböcekli orman
- **Artan hız:** koşu uzadıkça hız ve koşma adımı hızlanır
- **Titreşim:** çarpma, tökezleme ve güç alırken kısa titreşim
- **Kalıcı kayıt:** rekor skor ve toplam bal saatte saklanır

Bu özellikler sonsuz koşu türünün yaygın mekaniklerinden esinlenerek bu proje için sıfırdan yazıldı; başka bir projeden kod alınmadı.

## Teknoloji

- Cihaz: Huawei Watch GT4, HarmonyOS **Lite Wearable**
- Dil: JS (HML + CSS + JS), FA modeli
- Ekran: 466x466 yuvarlak
- IDE: DevEco Studio (Lite Wearable desteği olan sürüm, ör. 3.1.x)
- Depolama: `@system.storage` (rekor skor)

## Mimari

Oyun mantığı platformdan bağımsız tek bir modülde: `logic/core.js`. Şerit, zıplama/kayma durumları, engel üretimi, çarpışma, bal, güç artırıcılar, tökezleme, sahne değişimi ve devam etme hepsi burada. Modül hiçbir saat API'si kullanmıyor; her kare için çizilecek her şeyi `view()` ile düz bir nesne olarak veriyor.

Platform katmanı yalnızca girişi, zamanlayıcıyı, kaydı ve çizimi yapıyor:

- **Saat (şimdi):** `pages/index/index.js` dokunma/kaydırma olaylarını `Core.input()`'a, her 40 ms'de `Core.step()` çağrısını yapıyor, `Core.view()` sonucunu HML bağlamalarına kopyalıyor.
- **Android (sıradaki adım):** aynı `core.js` dosyası kullanılacak, sadece çizim ve giriş katmanı yazılacak.

| Fonksiyon | Ne yapar |
|---|---|
| `newGame({rand})` | Yeni oyun durumu (rastgele sayı üreteci verilebilir) |
| `input(s, 'left' / 'right' / 'jump' / 'slide')` | Oyuncu hareketi |
| `step(s)` | Bir kare ilerletir, olay listesi döner (`honey`, `power`, `stumble`, `shieldBreak`, `biome`, `gameover`) |
| `revive(s)` | 30 bal ile bir kez devam |
| `view(s)` | O karede çizilecek ayı, nesneler, ağaçlar ve gösterge bilgisi |

## Testler

Oyun mantığının testleri Node.js'in kendi test aracıyla çalışıyor, ek paket gerekmiyor (Node 18+):

```
node --test test/core.test.cjs
```

19 test: şerit sınırları, yumuşak şerit geçişi, zıplama sırası ve hızlı iniş, kaya/kütük/dal çarpışmaları, kalkan, tökezleme ve arılar, mıknatıs, x2, güç süresi, sahne döngüsü, tek seferlik devam, 1000 farklı tohumda hiçbir satırın üç şeridi birden kapatmaması, hız sınırı, görsel boyutları ve oyun bittikten sonra durumun değişmemesi.

## Görseller

Ayı Blender'da 3D olarak modellendi (tüylü gövde, örgü atkı, dikişli sırt çantası, bal peteği arması) ve her poz arkadan render edildi. Üç dünya arka planı Figma'da tasarlandı. Diğer görseller bu repodaki Python betikleriyle (`tools/`) üretiliyor:

- `bear_run1/2`, `bear_crouch`, `bear_jump`, `bear_land`, `bear_slide`, `bear_menu` (Blender): koşma döngüsü, yumuşak zıplama geçişi, kayma ve menü karesi
- `bg_a/b/c.png` (Figma): sabah, sonbahar ve gece sahneleri
- `tree_a/b/c_*`: her sahnenin yol kenarı ağacı, 9 boyutta
- `branch_*`, `pu_*`, `hud_*`, `bees_*`: alçak dal, güç artırıcılar, gösterge simgeleri, arı sürüsü
- `rock_*`, `log_*`, `honey_*`: kaya, devrik kütük ve bal kavanozu, her biri 9 farklı boyutta

GT4 gerçek 3D çalıştıramıyor, o yüzden derinlik hissi 2.5D ile veriliyor: 3D modeller önceden render edilip PNG olarak kullanılıyor, nesneler ufuktan gelirken her karede bir büyük boyuta geçiyor, ağaçlar yol kenarından akıyor. Lite Wearable'da `image` ölçeklemesi garantili olmadığı için boyutlar önceden çizildi.

Ayı karelerini yeniden üretmek için (Blender kurmaya gerek yok, `bpy` paketi yeterli):

```
pip install bpy pillow
python tools/blender/bear.py --out frames --view back --poses run1,run2,crouch,jump,land,slide
python tools/blender/bear.py --out frames --view front --poses run1
python tools/bear_frames.py frames entry/src/main/js/default/common
```

Diğer görseller:

```
python tools/art.py entry/src/main/js/default/common          # kaya, kütük, bal
python tools/build_assets.py <figma_export> entry/src/main/js/default/common
```

Not: `build_assets.py` içindeki ayı bölümü eski Figma karelerini yazar; ayı kareleri artık `bear_frames.py` ile üretiliyor.

## Proje yapısı

```
entry/src/main/
├── config.json                 # uygulama kimliği, deviceType: liteWearable
└── js/default/
    ├── app.js
    ├── common/                 # PNG görseller (arka plan, ayı, engeller, ağaçlar)
    ├── i18n/                   # tr-TR, en-US
    ├── logic/
    │   └── core.js             # platformdan bağımsız oyun mantığı
    └── pages/index/
        ├── index.hml           # sahne
        ├── index.css           # stiller
        └── index.js            # saat katmanı: giriş, zamanlayıcı, kayıt, çizim
test/                           # oyun mantığı testleri (node --test)
tools/                          # görsel üretim betikleri, Blender ayı modeli
```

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

- [x] Oyun mantığını tek modüle ayırma ve testler
- [x] 3D ayı (Blender)
- [x] Titreşim geri bildirimi
- [x] Sabah / sonbahar / gece sahneleri
- [x] Güç artırıcılar: kalkan, mıknatıs, x2
- [ ] 3D dünya, engeller ve güç artırıcılar (Blender)
- [ ] Android sürümü (aynı `core.js` ile)
- [ ] Döner taç (crown) ile şerit değiştirme denemesi

## Bilinen sınırlar

- Lite Wearable JS motoru ES5'e yakın. Kodda `let`, ok fonksiyonu ve sınıf kullanılmadı.
- HML bağlamalarında aritmetik yerine hazır hesaplanmış alanlar (`playerX`, `shadowX` vb.) kullanılıyor.
- Ekranda aynı anda ~15 görsel hareket ediyor. Saatte takılma olursa `core.js` içindeki ağaç sayısı (`treeZ`) azaltılabilir.
- Kare hızı 25 fps (40 ms). Pil ve akıcılık dengesine göre `FRAME_MS` değiştirilebilir.

---

Hazırlayan: **Yağız**
