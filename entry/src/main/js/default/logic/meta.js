// BearLoop - uzun vadeli ilerleme: XP seviyesi, rekor geçmişi, kovan dolumu,
// başlangıç takviyesi, haftalık etkinlik ve günlük meydan okuma. Kayıt (save) üzerinde çalışır. ES5.

// ---- XP ve seviye: n. seviyeden n+1'e geçmek 100·n XP ister; her seviye 20 bal
var LEVEL_HONEY = 20;
function runXp(score, honey) {
    return Math.floor(score / 10) + honey;
}
function levelInfo(xp) {
    var lv = 1;
    var need = 100;
    while (xp >= need) {
        xp -= need;
        lv++;
        need = 100 * lv;
    }
    return { level: lv, into: xp, need: need };
}
// XP ekler; atlanan seviye sayısı ve ödül
function addXp(save, xp) {
    var before = levelInfo(save.xp).level;
    save.xp += Math.max(0, Math.floor(xp));
    var after = levelInfo(save.xp).level;
    var honey = (after - before) * LEVEL_HONEY;
    save.honey += honey;
    return { levels: after - before, honey: honey, level: after };
}

// ---- Rekor geçmişi: en iyi 5 koşu, gün anahtarıyla
var RECORDS = 5;
function addRecord(save, score, day) {
    if (score <= 0) {
        return -1;
    }
    var r = save.recs;
    var i = 0;
    while (i < r.length && r[i].s >= score) {
        i++;
    }
    if (i >= RECORDS) {
        return -1;
    }
    r.splice(i, 0, { s: score, d: day });
    if (r.length > RECORDS) {
        r.length = RECORDS;
    }
    return i;     // listedeki sırası (0 = en iyi)
}

// ---- Kovan: her 30 dakikada 1 bal dolar, en çok 12 (6 saatte dolar)
var HIVE_MS = 30 * 60 * 1000;
var HIVE_MAX = 12;
function hiveAmount(save, now) {
    if (!save.hive) {
        return 0;
    }
    return Math.max(0, Math.min(HIVE_MAX, Math.floor((now - save.hive) / HIVE_MS)));
}
function hiveStart(save, now) {
    if (!save.hive || save.hive > now) {
        save.hive = now;      // ilk açılış ya da saat geri alındı
    }
}
function collectHive(save, now) {
    var n = hiveAmount(save, now);
    if (n > 0) {
        save.honey += n;
        // dolu kovanda bekleyen süre boşa gider; değilse artan dakikalar korunur
        save.hive = n >= HIVE_MAX ? now : save.hive + n * HIVE_MS;
    }
    return n;
}

// ---- Başlangıç takviyesi (koşu başında bal harcanır)
var BOOSTS = { shield: 40, dash: 80 };
function buyBoost(save, kind) {
    var p = BOOSTS[kind];
    if (!p || save.honey < p) {
        return false;
    }
    save.honey -= p;
    return true;
}

// ---- Haftalık etkinlik: yılın haftasına göre sırayla
var EVENTS = ['honey', 'night', 'bees', 'winter'];
function weekOf(day) {
    // day: 20261206 → o günün Pazartesi'den başlayan hafta numarası (1970'ten beri)
    var d = new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100);
    var days = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
    return Math.floor((days + 3) / 7);    // 1 Ocak 1970 Perşembe
}
function eventOf(day) {
    return EVENTS[weekOf(day) % EVENTS.length];
}

// ---- Mevsim ödülü: kış haftasında SEASON_GOAL bal toplayan kutup ayısını kazanır
var SEASON_GOAL = 300;
var SEASON_OUTFIT = 'polar';
function seasonProgress(save, day) {
    var w = weekOf(day);
    return save.season && save.season.w === w ? save.season.h : 0;
}
// Koşudan sonra çağrılır; ödül bu çağrıda açıldıysa true
function addSeason(save, day, honey) {
    if (eventOf(day) !== 'winter' || save.owned.indexOf(SEASON_OUTFIT) >= 0) {
        return false;
    }
    var w = weekOf(day);
    if (!save.season || save.season.w !== w) {
        save.season = { w: w, h: 0 };
    }
    save.season.h += honey;
    if (save.season.h >= SEASON_GOAL) {
        save.owned.push(SEASON_OUTFIT);
        return true;
    }
    return false;
}

// ---- Günlük meydan okuma: herkes için aynı tohum, sabit uzunluk
function challengeSeed(day) {
    var x = (day * 2654435761) >>> 0;
    return x || 1;
}
function addChallenge(save, day, score) {
    if (!save.chal || save.chal.day !== day) {
        save.chal = { day: day, best: 0, tries: 0 };
    }
    save.chal.tries++;
    var better = score > save.chal.best;
    if (better) {
        save.chal.best = score;
    }
    return better;
}

export default {
    LEVEL_HONEY: LEVEL_HONEY,
    runXp: runXp,
    levelInfo: levelInfo,
    addXp: addXp,
    RECORDS: RECORDS,
    addRecord: addRecord,
    HIVE_MS: HIVE_MS,
    HIVE_MAX: HIVE_MAX,
    hiveAmount: hiveAmount,
    hiveStart: hiveStart,
    collectHive: collectHive,
    BOOSTS: BOOSTS,
    buyBoost: buyBoost,
    EVENTS: EVENTS,
    weekOf: weekOf,
    eventOf: eventOf,
    SEASON_GOAL: SEASON_GOAL,
    SEASON_OUTFIT: SEASON_OUTFIT,
    seasonProgress: seasonProgress,
    addSeason: addSeason,
    challengeSeed: challengeSeed,
    addChallenge: addChallenge
};
