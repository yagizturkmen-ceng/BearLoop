// BearLoop - günlük görevler ve seri. Platformdan bağımsız, ES5.
// Her gün tarihten türetilen 3 görev (herkeste aynı gün aynı görevler, sunucu gerekmez).
// Koşu bitince stats ile ilerleme eklenir; tamamlanan görev bal verir.
// Seri: art arda en az bir görev bitirilen gün sayısı; üç görev de bitince seri ödülü.

var POOL = [
    // id, hedefler (zorluk sırası), ödül, ilerleme türü: run = tek koşuda en iyisi, sum = gün içinde toplam
    { id: 'score', goals: [500, 800, 1200, 1800], reward: 30, kind: 'run' },
    { id: 'honey_run', goals: [15, 25, 40], reward: 25, kind: 'run' },
    { id: 'honey_day', goals: [40, 70, 100], reward: 20, kind: 'sum' },
    { id: 'jumps', goals: [10, 20, 35], reward: 20, kind: 'sum' },
    { id: 'slides', goals: [5, 10, 20], reward: 20, kind: 'sum' },
    { id: 'powers', goals: [2, 4, 6], reward: 25, kind: 'sum' },
    { id: 'runs', goals: [3, 5, 8], reward: 20, kind: 'sum' }
];
var PER_DAY = 3;
var STREAK_BONUS = 10;       // seri günü başına bal
var STREAK_MAX = 7;

// 'YYYYMMDD' sayısı (saatin yerel saatiyle)
function dayKey(d) {
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
// Takvimde bir önceki gün (ay/yıl sınırları dahil)
function prevDay(key) {
    var d = new Date(Math.floor(key / 10000), Math.floor(key / 100) % 100 - 1, key % 100);
    d.setDate(d.getDate() - 1);
    return dayKey(d);
}

function lcg(seed) {
    var x = seed % 2147483647;
    if (x <= 0) {
        x += 2147483646;
    }
    return function () {
        x = (x * 48271) % 2147483647;
        return (x - 1) / 2147483646;
    };
}

// O günün görevleri: farklı 3 görev, her biri bir hedef seviyesiyle
function forDay(key) {
    var r = lcg(key * 7 + 13);
    var ids = [];
    var list = [];
    while (list.length < PER_DAY) {
        var t = POOL[Math.floor(r() * POOL.length)];
        if (ids.indexOf(t.id) >= 0) {
            continue;
        }
        ids.push(t.id);
        list.push({ id: t.id, goal: t.goals[Math.floor(r() * t.goals.length)], reward: t.reward, prog: 0, done: 0 });
    }
    return list;
}

// save.daily'yi bugüne getirir (gün değiştiyse yeni görevler). Seriyi kırık gün varsa sıfırlar.
function refresh(save, key) {
    var d = save.daily && typeof save.daily === 'object' ? save.daily : {};
    var streak = Math.floor(Number(d.streak)) || 0;
    var last = Math.floor(Number(d.last)) || 0;     // en son görev bitirilen gün
    if (last && last !== key && last !== prevDay(key)) {
        streak = 0;
    }
    if (d.day !== key || Object.prototype.toString.call(d.list) !== '[object Array]') {
        d = { day: key, list: forDay(key), streak: streak, last: last, bonus: 0 };
    }
    d.streak = streak;
    save.daily = d;
    return d;
}

function value(t, stats) {
    if (t.id === 'score') { return stats.score; }
    if (t.id === 'honey_run' || t.id === 'honey_day') { return stats.honey; }
    if (t.id === 'jumps') { return stats.jumps; }
    if (t.id === 'slides') { return stats.slides; }
    if (t.id === 'powers') { return stats.powers; }
    if (t.id === 'runs') { return 1; }
    return 0;
}
function kindOf(id) {
    for (var i = 0; i < POOL.length; i++) {
        if (POOL[i].id === id) {
            return POOL[i].kind;
        }
    }
    return 'sum';
}

// Bir koşu bitti. stats: { score, honey, jumps, slides, powers }.
// Dönüş: { honey: kazanılan bal, done: [biten görev id'leri], streakUp: bool }
function apply(save, stats, key) {
    var d = refresh(save, key);
    var gained = 0;
    var done = [];
    for (var i = 0; i < d.list.length; i++) {
        var t = d.list[i];
        if (t.done) {
            continue;
        }
        var v = Math.max(0, Math.floor(value(t, stats) || 0));
        t.prog = kindOf(t.id) === 'run' ? Math.max(t.prog, v) : t.prog + v;
        if (t.prog >= t.goal) {
            t.prog = t.goal;
            t.done = 1;
            gained += t.reward;
            done.push(t.id);
        }
    }
    var streakUp = false;
    if (done.length && d.last !== key) {
        d.streak = (d.last === prevDay(key) ? d.streak : 0) + 1;
        d.last = key;
        streakUp = true;
    }
    var all = true;
    for (var j = 0; j < d.list.length; j++) {
        all = all && !!d.list[j].done;
    }
    var setDone = false;
    if (all && !d.bonus) {
        d.bonus = 1;
        setDone = true;
        gained += STREAK_BONUS * Math.min(d.streak, STREAK_MAX);
    }
    save.honey = (save.honey || 0) + gained;
    return { honey: gained, done: done, streakUp: streakUp, setDone: setDone };
}

function pending(save, key) {
    var d = refresh(save, key);
    var n = 0;
    for (var i = 0; i < d.list.length; i++) {
        if (!d.list[i].done) {
            n++;
        }
    }
    return n;
}

export default {
    POOL: POOL,
    STREAK_BONUS: STREAK_BONUS,
    STREAK_MAX: STREAK_MAX,
    dayKey: dayKey,
    prevDay: prevDay,
    forDay: forDay,
    refresh: refresh,
    apply: apply,
    pending: pending
};
