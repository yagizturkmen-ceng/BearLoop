# Run Bear Run

Huawei Watch GT4 için özgün bir sonsuz koşu oyunu. Bolu ormanlarında bir ayı yavrusu üç şeritli orman yolunda kaçıyor: kayalardan şerit değiştirerek kurtuluyor, devrik kütüklerin üstünden zıplıyor, yoldaki balları topluyor. Oyun ilerledikçe hızlanıyor. Rekor skor saatin içinde saklanıyor.

## Kontroller

| Hareket | Ne yapar |
|---|---|
| Sola / sağa kaydır | Şerit değiştir |
| Dokun veya yukarı kaydır | Zıpla |
| Menüde dokun | Oyunu başlat |
| Menüde sağa kaydır | Uygulamadan çık |

Puan: koştuğun mesafe + her bal için 10 puan.

## Teknoloji

- Cihaz: Huawei Watch GT4, HarmonyOS **Lite Wearable**
- Dil: JS (HML + CSS + JS), FA modeli
- Ekran: 466x466 yuvarlak
- IDE: DevEco Studio (Lite Wearable desteği olan sürüm, ör. 3.1.x)
- Depolama: `@system.storage` (rekor skor)

## Görseller

Tüm görseller özgün ve bu repodaki Python betikleriyle (`tools/`) üretiliyor:

- `bg.png`: gün doğumu gökyüzü, katmanlı dağlar, orman şeridi, çimen ve perspektifli toprak yol
- `bear_run1/2.png`, `bear_jump.png`: arkadan görünen ayı (sarı atkı, kırmızı sırt çantası), iki kareli koşma ve zıplama
- `bear_face.png`: menüdeki ayı portresi
- `rock_*`, `log_*`, `honey_*`, `tree_*`: kaya, devrik kütük, bal kavanozu ve yol kenarı çamı, her biri 9 farklı boyutta

GT4 gerçek 3D çalıştıramıyor, o yüzden derinlik hissi 2.5D ile veriliyor: nesneler ufuktan gelirken her karede bir büyük boyuta geçiyor, çamlar yol kenarından akıyor. Lite Wearable'da `image` ölçeklemesi garantili olmadığı için boyutlar önceden çizildi. Görselleri yeniden üretmek için:

```
pip install pillow
python tools/art.py entry/src/main/js/default/common
python tools/sprites.py entry/src/main/js/default/common
```

## Proje yapısı

```
entry/src/main/
├── config.json                 # uygulama kimliği, deviceType: liteWearable
└── js/default/
    ├── app.js
    ├── common/                 # PNG görseller (arka plan, ayı, engeller, ağaçlar)
    ├── i18n/                   # tr-TR, en-US
    └── pages/index/
        ├── index.hml           # sahne
        ├── index.css           # stiller
        └── index.js            # oyun döngüsü, girişler, çarpışma, skor
```

## Kurulum

1. [DevEco Studio](https://developer.huawei.com/consumer/en/deveco-studio/) indir ve kur. Lite Wearable şablonunu gösteren bir sürüm seç (3.1.x güvenli tercih).
2. İlk açılışta SDK'yı indirmesine izin ver. SDK Manager'da **Lite Wearable / JS** bileşeninin kurulu olduğundan emin ol.
3. **File > New > Create Project** ile **Lite Wearable > Empty Ability (JS)** şablonuyla yeni bir proje oluştur. Paket adını `com.yagiz.runbearrun` yap.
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

- [ ] Döner taç (crown) ile şerit değiştirme denemesi
- [ ] Titreşim geri bildirimi (`@system.vibrator`) çarpışma ve bal toplamada
- [ ] Gece/gündüz teması, Abant gölü manzarası arka planı
- [ ] Güç artırıcılar: kısa süreli hız, mıknatıs bal

## Bilinen sınırlar

- Lite Wearable JS motoru ES5'e yakın. Kodda `let`, ok fonksiyonu ve sınıf kullanılmadı.
- HML bağlamalarında aritmetik yerine hazır hesaplanmış alanlar (`earLX`, `shadowX` vb.) kullanılıyor.
- Ekranda aynı anda ~15 görsel hareket ediyor. Saatte takılma olursa ağaç sayısı (`treeZ`) azaltılabilir.
- Kare hızı 25 fps (40 ms). Pil ve akıcılık dengesine göre `FRAME_MS` değiştirilebilir.

---

Hazırlayan: **Yağız**
