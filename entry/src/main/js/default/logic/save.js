// BearLoop kayıt biçimi: saat ve Android aynı şemayı kullanır.
// Bu dosya dosya/depolama API'si çağırmaz; yalnızca metni okur, onarır ve üretir.
// Platform katmanı metni iki yuvaya (a/b) sırayla yazar; açılışta geçerli olan en yeni yuva seçilir.
// Böylece yazma yarıda kesilse bile bir önceki kayıt sağlam kalır.

var VERSION = 1;

function defaults() {
    return {
        v: VERSION,
        seq: 0,              // her yazmada artar, en yeni yuvayı belirler
        best: 0,             // rekor skor
        honey: 0,            // biriken bal
        runs: 0,             // biten koşu sayısı
        tut: 0,              // 1: ilk açılış öğreticisi bitti
        outfit: 'classic',   // giyili kostüm
        owned: ['classic'],  // satın alınan kostümler
        // tüm koşuların toplamı (logic/progress.js)
        stats: { score: 0, honey: 0, jumps: 0, slides: 0, close: 0, powers: 0, bestHoney: 0 },
        ach: [],             // açılan başarımlar
        achNew: 0,           // henüz görülmemiş başarım sayısı (menüde rozet)
        xp: 0,               // toplam deneyim (logic/meta.js)
        recs: [],            // en iyi 5 koşu { s: puan, d: gün }
        hive: 0,             // kovanın son boşaltıldığı an (ms)
        chal: null,          // günlük meydan okuma { day, best, tries }
        gold: 0,             // bulunan nadir altın petek
        season: null,        // mevsim ödülü ilerlemesi { w: hafta, h: bal }
        steps: null,         // adım → bal durumu (logic/steps.js)
        bonus: 0,            // kalıcı puan çarpanı seviyesi (0..10): 3 günlük görevin hepsi bitince +1
        up: { shield: 0, magnet: 0, x2: 0 },   // güç yükseltme seviyeleri (0..5)
        // daily: { day, list, streak, last, bonus } günlük görevler (logic/tasks.js yönetir)
        settings: {
            vib: 'on',       // on | soft | off
            lang: '',        // '' (saatin dili) | tr | en
            easy: false,     // kolay mod
            theme: 'a',      // başlangıç sahnesi: a sabah, b sonbahar, c gece, d kış
            wrist: false,    // bilekle zıpla
            amoled: false,   // gece sahnesi siyah gökyüzüyle
            sound: true      // ses efektleri (saat çalamazsa zaten sessiz)
        }
    };
}

function toInt(n) {
    n = Math.floor(Number(n));
    return isNaN(n) || n < 0 ? 0 : n;
}

// Eski sürümleri bugünkü şemaya taşır
function migrate(o) {
    if (!o.v) {
        // v0: yalnızca ayrı anahtarlarda rekor ve toplam bal vardı
        // daha önce oynamış biri öğreticiyi yeniden görmesin
        o = { v: 1, best: o.best, honey: o.honey, tut: toInt(o.best) > 0 ? 1 : 0 };
    }
    return o;
}

// Bilinmeyen alanları korur (ileriki sürümler için), eksik/bozuk alanları düzeltir
function sanitize(o) {
    var d = defaults();
    var out = {};
    var k;
    for (k in o) {
        if (o.hasOwnProperty(k)) {
            out[k] = o[k];
        }
    }
    out.v = VERSION;
    out.seq = toInt(o.seq);
    out.best = toInt(o.best);
    out.honey = toInt(o.honey);
    out.runs = toInt(o.runs);
    out.tut = o.tut ? 1 : 0;
    var owned = Object.prototype.toString.call(o.owned) === '[object Array]' ? o.owned : [];
    out.owned = ['classic'];
    for (var i = 0; i < owned.length; i++) {
        if (typeof owned[i] === 'string' && owned[i].length < 20 && out.owned.indexOf(owned[i]) < 0) {
            out.owned.push(owned[i]);
        }
    }
    var stats = o.stats && typeof o.stats === 'object' ? o.stats : {};
    out.stats = {};
    for (k in d.stats) {
        out.stats[k] = toInt(stats[k]);
    }
    var ach = Object.prototype.toString.call(o.ach) === '[object Array]' ? o.ach : [];
    out.ach = [];
    for (i = 0; i < ach.length && out.ach.length < 40; i++) {
        if (typeof ach[i] === 'string' && ach[i].length < 12 && out.ach.indexOf(ach[i]) < 0) {
            out.ach.push(ach[i]);
        }
    }
    out.achNew = Math.min(toInt(o.achNew), out.ach.length);
    out.bonus = Math.min(10, toInt(o.bonus));
    out.xp = toInt(o.xp);
    out.gold = toInt(o.gold);
    out.hive = toInt(o.hive);
    var recs = Object.prototype.toString.call(o.recs) === '[object Array]' ? o.recs : [];
    out.recs = [];
    for (i = 0; i < recs.length && out.recs.length < 5; i++) {
        if (recs[i] && typeof recs[i].s === 'number' && recs[i].s > 0) {
            out.recs.push({ s: toInt(recs[i].s), d: toInt(recs[i].d) });
        }
    }
    out.season = o.season && typeof o.season === 'object' ? { w: toInt(o.season.w), h: toInt(o.season.h) } : null;
    out.chal = o.chal && typeof o.chal === 'object' ? { day: toInt(o.chal.day), best: toInt(o.chal.best), tries: toInt(o.chal.tries) } : null;
    var up = o.up && typeof o.up === 'object' ? o.up : {};
    out.up = {};
    for (k in d.up) {
        out.up[k] = Math.min(5, toInt(up[k]));
    }
    out.outfit = typeof o.outfit === 'string' && out.owned.indexOf(o.outfit) >= 0 ? o.outfit : 'classic';
    var st = o.settings && typeof o.settings === 'object' ? o.settings : {};
    out.settings = {};
    for (k in st) {
        if (st.hasOwnProperty(k)) {
            out.settings[k] = st[k];
        }
    }
    for (k in d.settings) {
        if (out.settings[k] === undefined) {
            out.settings[k] = d.settings[k];
        }
    }
    if (out.settings.vib !== 'on' && out.settings.vib !== 'soft' && out.settings.vib !== 'off') {
        out.settings.vib = 'on';
    }
    out.settings.easy = out.settings.easy === true;
    out.settings.wrist = out.settings.wrist === true;
    out.settings.amoled = out.settings.amoled === true;
    out.settings.sound = out.settings.sound !== false;
    if (['a', 'b', 'c', 'd'].indexOf(out.settings.theme) < 0) {
        out.settings.theme = 'a';
    }
    if (out.settings.lang !== 'tr' && out.settings.lang !== 'en') {
        out.settings.lang = '';
    }
    return out;
}

// Metinden kayıt; bozuksa null
function parse(text) {
    if (!text) {
        return null;
    }
    var o;
    try {
        o = JSON.parse(text);
    } catch (e) {
        return null;
    }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') {
        return null;
    }
    if (o.v > VERSION) {
        // daha yeni bir sürümün kaydı: bildiğimiz alanları okuruz, gerisini koruruz
        return sanitize(o);
    }
    return sanitize(migrate(o));
}

// İki yuvadan geçerli olan en yeniyi seçer; ikisi de yoksa varsayılan kayıt
function pick(textA, textB) {
    var a = parse(textA);
    var b = parse(textB);
    if (a && b) {
        return a.seq >= b.seq ? a : b;
    }
    return a || b || defaults();
}

// Eski anahtarlardaki (bearloop_best, bearloop_honey_total) değerlerden kayıt
function fromLegacy(best, honey) {
    return sanitize(migrate({ best: best, honey: honey }));
}

// Yazmadan önce sırayı artırır; hangi yuvaya yazılacağını döner
function next(save) {
    save.seq = toInt(save.seq) + 1;
    return { slot: save.seq % 2 === 1 ? 'a' : 'b', text: JSON.stringify(save) };
}

export default {
    VERSION: VERSION,
    defaults: defaults,
    parse: parse,
    pick: pick,
    fromLegacy: fromLegacy,
    next: next
};
