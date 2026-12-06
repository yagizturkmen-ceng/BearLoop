// BearLoop - kalıcı ilerleme: istatistikler, başarımlar, güç yükseltmeleri.
// Kayıt nesnesi (logic/save.js) üzerinde çalışır; platformdan bağımsız, ES5.

var STAT_KEYS = ['score', 'honey', 'jumps', 'slides', 'close', 'powers', 'bestHoney'];
var POWERS = ['shield', 'magnet', 'x2'];
var UP_PRICES = [200, 400, 700, 1000, 1500];   // 1..5. seviyenin fiyatı
var MAX_LEVEL = UP_PRICES.length;

// id, ödül (bal), şart
var ACH = [
    { id: 'first', reward: 30 },
    { id: 's1k', reward: 30 },
    { id: 's3k', reward: 60 },
    { id: 's6k', reward: 100 },
    { id: 'h50', reward: 50 },
    { id: 'h1k', reward: 60 },
    { id: 'j500', reward: 50 },
    { id: 'sl300', reward: 50 },
    { id: 'c10', reward: 50 },
    { id: 'p50', reward: 50 },
    { id: 'o3', reward: 60 },
    { id: 'up5', reward: 100 }
];

function maxUp(save) {
    var m = 0;
    for (var i = 0; i < POWERS.length; i++) {
        m = Math.max(m, save.up[POWERS[i]] || 0);
    }
    return m;
}

// Şart sağlandı mı? (save.stats, save.best, save.runs, save.owned, save.up)
function met(save, id) {
    var st = save.stats;
    switch (id) {
    case 'first': return save.runs >= 1;
    case 's1k': return save.best >= 1000;
    case 's3k': return save.best >= 3000;
    case 's6k': return save.best >= 6000;
    case 'h50': return st.bestHoney >= 50;
    case 'h1k': return st.honey >= 1000;
    case 'j500': return st.jumps >= 500;
    case 'sl300': return st.slides >= 300;
    case 'c10': return st.close >= 10;
    case 'p50': return st.powers >= 50;
    case 'o3': return save.owned.length >= 3;
    case 'up5': return maxUp(save) >= MAX_LEVEL;
    }
    return false;
}

// Yeni açılan başarımları kayda işler, ödülleri bala ekler.
// Dönüş: { ids: [...], honey: toplam ödül }
function check(save) {
    var got = { ids: [], honey: 0 };
    for (var i = 0; i < ACH.length; i++) {
        var a = ACH[i];
        if (save.ach.indexOf(a.id) < 0 && met(save, a.id)) {
            save.ach.push(a.id);
            save.honey += a.reward;
            save.achNew = (save.achNew || 0) + 1;
            got.ids.push(a.id);
            got.honey += a.reward;
        }
    }
    return got;
}

// Bir koşunun sayaçlarını istatistiklere ekler.
// run: { score, honey, jumps, slides, close, powers }
function addRun(save, run) {
    var st = save.stats;
    st.score += run.score || 0;
    st.honey += run.honey || 0;
    st.jumps += run.jumps || 0;
    st.slides += run.slides || 0;
    st.close += run.close || 0;
    st.powers += run.powers || 0;
    st.bestHoney = Math.max(st.bestHoney, run.honey || 0);
}

// Gücün bir sonraki seviyesinin fiyatı; en üstteyse 0
function upPrice(save, kind) {
    var lv = save.up[kind] || 0;
    return lv >= MAX_LEVEL ? 0 : UP_PRICES[lv];
}

// Yükseltmeyi satın alır; bal yetmezse ya da en üstteyse false
function buyUp(save, kind) {
    var price = upPrice(save, kind);
    if (!price || save.honey < price) {
        return false;
    }
    save.honey -= price;
    save.up[kind] = (save.up[kind] || 0) + 1;
    return true;
}

function achIndex(id) {
    for (var i = 0; i < ACH.length; i++) {
        if (ACH[i].id === id) {
            return i;
        }
    }
    return -1;
}

export default {
    STAT_KEYS: STAT_KEYS,
    POWERS: POWERS,
    UP_PRICES: UP_PRICES,
    MAX_LEVEL: MAX_LEVEL,
    ACH: ACH,
    met: met,
    check: check,
    addRun: addRun,
    upPrice: upPrice,
    buyUp: buyUp,
    achIndex: achIndex
};
