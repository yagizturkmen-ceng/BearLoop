// BearLoop oyun çekirdeği
// Platformdan bağımsız saf oyun mantığı: zamanlayıcı, depolama, titreşim, çizim yok.
// Saat (Lite Wearable) ve ileride Android aynı modülü kullanır; her platform yalnızca
// step() çağırır, input() ile hareket gönderir ve view() çıktısını ekrana çizer.
// Lite Wearable JS motoru için ES5 tarzı yazıldı (var, function).

import Outfits from './outfits.js';

var C = {
    CX: 233,
    HORIZON_Y: 150,
    GROUND_Y: 372,
    LANE_GAP: 105,
    HIT_Z_MIN: 0.86,
    HIT_Z_MAX: 1.02,
    PREP_FRAMES: 2,
    AIR_FRAMES: 16,
    LAND_FRAMES: 3,
    SLIDE_FRAMES: 14,
    JUMP_HEIGHT: 80,
    STUMBLE_FRAMES: 150,
    POWER_FRAMES: 250,
    POWER_LEVEL_FRAMES: 50,   // her yükseltme seviyesi +2 sn
    POWER_MAX_LEVEL: 5,
    BEE_FROM: 300,            // hareketli arı bu kareden sonra gelir
    STREAM_FROM: 450,         // dere: yolu keser, yalnız orta şeritteki köprüden geçilir
    STREAM_CHANCE: 0.06,
    BEE_CHANCE: 0.12,
    BEE_MOVE_Z: 0.15,         // bir şerit kayması bu kadar z yolda biter (hızla birlikte hızlanır)
    BEE_REACT: 12,            // son şerit değişiminden çarpışmaya en az kare
    BEE_PAUSE: 10,            // iki şerit değişimi arası bekleme (kare)
    BEE_LIFT: 64,             // yerden yükseklik (tam ölçekte px): altından kayılır
    CHAL_FRAMES: 1500,        // günlük meydan okuma: 60 sn'lik sabit parkur
    LTR_FROM: 200,            // B-A-L harfleri bu kareden sonra
    LTR_CHANCE: 0.08,
    LTR_HONEY: 30,
    LTR_SCORE: 100,
    GOLD_FROM: 900,           // nadir altın petek (koşu başına en çok bir)
    GOLD_CHANCE: 0.012,
    GOLD_HONEY: 50,
    DASH_SCORE: 300,          // başlangıç takviyesi: ileriden başla
    DASH_FRAME: 600,
    MINI_AT: 75,              // koşunun 3. saniyesinde mini görev gelir
    MINI_SHOW: 125,           // ilk gösterim (5 sn)
    MINI_SHOW_STEP: 50,       // ilerleyince 2 sn
    MINI_HONEY: 10,
    MINI_SCORE: 50,
    REVIVE_SHIELD: 60,
    REVIVE_COST: 30,
    BIOME_SCORE: 700,
    BIOMES: ['a', 'b', 'c', 'd'],   // sabah, sonbahar, gece, kış
    START_SPEED: 0.018,
    MAX_SPEED: 0.045,
    ACCEL: 0.000012,         // (eski doğrusal artış; testlerde tolerans)
    // Zorluk eğrisi: seviye k = 1 - e^(-kare/TAU), 0'dan 1'e yumuşak yükselir
    // (~25 sn'de %40, ~60 sn'de %63, ~2 dk'da %86). Hız ve sıklık k ile artar.
    CURVE_TAU: 1500,
    GAP_START: 0.62,         // engeller arası yol (z) başta
    GAP_END: 0.40,           // en zor seviyede
    BIG_GAP: 26,             // iki kütük/dal arası en az kare (zıpla + in = 21)
    BREATHER_EVERY: 750,     // ~30 sn'de bir kısa nefes: yalnız bal
    BREATHER_LEN: 75,
    COUNT_FRAMES: 15,        // geri sayımda her sayı ~0.6 sn (3-2-1)
    // Ekrandaki sabit görsel yuvaları: saat her karede öğe yaratmaz, bu yuvaları yeniden kullanır
    ITEM_SLOTS: 12,
    EASY_SPEED: 0.8,         // kolay mod: tüm hızlar bu oranda
    CLOSE_FRAMES: 8,         // kıl payı: engel gelmeden en geç bu kadar kare önce kaçılmış
    CLOSE_HONEY: 2,
    CLOSE_SHOW: 25,          // "Kıl payı!" yazısı süresi (kare)
    PAT_FROM: 400,           // desenler bu kareden sonra
    PAT_DZ: 0.32,            // desen içi en az z aralığı
    PAT_REACT: 16,           // hızlıyken aralık = hız * bu kadar kare
    PAT_JUMP_SLIDE: 0.55,    // kütükten dala en az aralık
    PAT_JS_FRAMES: 30,       // zıplama (16) + iniş (3) + kayma hazırlığı
    TREE_SLOTS: 6,
    MARK_SLOTS: 8,
    SNAP_MAX: 3800           // yarım koşu metni (dosyaya tek yazımda en fazla 4 KB)
};

// İlk açılış öğreticisi: oynarken öğretir. Her adımda engel gelir, durma noktasında
// dünya donar, ipucu çıkar; oyuncu istenen hareketi yapınca devam eder.
// Durma noktaları (stop) hareket hemen yapılınca engeli kesin geçecek yerde seçildi
// (öğreticide hız sabit START_SPEED).
var TUT = [
    { tip: 'left', obj: { type: 'rock', lane: 0 }, stop: 0.70, need: 'left' },
    { tip: 'jump', obj: { type: 'log', lane: 0 }, stop: 0.74, need: 'jump' },
    { tip: 'slide', obj: { type: 'branch', lane: 0 }, stop: 0.80, need: 'slide' },
    { tip: 'hold', obj: null, stop: 0, need: 'hold' },
    { tip: 'ready', obj: null, stop: 0, need: '' }
];
var TUT_GAP = 25;            // adımlar arası boş yol (kare)
var TUT_READY = 60;          // "Hazırsın" yazısı (kare)

// Ayı kareleri (common/bear_<ad>.png) ve boyutları
// Koşu döngüsü 8 kare (r0..r7); ölçüler kostüm başına logic/bearmap.js'te
var RUN_FRAMES = 8;

// Nesne görselleri 9 boyutta önceden çizildi (common/<ad>_<i>.png)
var BUCKETS = [0.2, 0.28, 0.38, 0.5, 0.62, 0.76, 0.9, 1.05, 1.2];
var SIZES = {
    rock: [84, 68],
    log: [335, 62],
    branch: [335, 127],
    honey: [54, 65],
    tree: [120, 200],
    pu: [48, 48],
    bee: [80, 55],
    ltr: [50, 50],
    gold: [56, 56],
    stream: [335, 61]
};

// ---------------- yardımcılar ----------------
function createRng(seed) {
    var x = (seed >>> 0) || 1;
    return function () {
        x = (x * 1664525 + 1013904223) >>> 0;
        return x / 4294967296;
    };
}
// Oyun durumunun içinde saklanan LCG: kaydedilip geri yüklenebilir
function rnd(s) {
    if (typeof s.rand === 'function') {
        return s.rand();
    }
    s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
    return s.rng / 4294967296;
}
function scaleAt(z) {
    return 0.18 + 0.82 * z * z;
}
function yAt(z) {
    return C.HORIZON_Y + (C.GROUND_Y - C.HORIZON_Y) * z * z;
}
function laneX(lane, z) {
    return C.CX + lane * C.LANE_GAP * scaleAt(z);
}
function bucketOf(s) {
    var best = 0;
    for (var i = 1; i < BUCKETS.length; i++) {
        if (Math.abs(BUCKETS[i] - s) < Math.abs(BUCKETS[best] - s)) {
            best = i;
        }
    }
    return best;
}
function sprite(file, sizeKey, cx, footY, s) {
    var b = bucketOf(s);
    var w = Math.max(4, Math.round(SIZES[sizeKey][0] * BUCKETS[b]));
    var h = Math.max(4, Math.round(SIZES[sizeKey][1] * BUCKETS[b]));
    return {
        src: '/common/' + file + '_' + b + '.png',
        x: Math.round(cx - w / 2),
        y: Math.round(footY - h),
        w: w,
        h: h
    };
}

// ---------------- oyun durumu ----------------
// opts.seed: aynı tohum + aynı girdiler = aynı koşu (iki platformda da)
// opts.rand: testler için dışarıdan rastgele sayı fonksiyonu (kayda yazılmaz)
// opts.tutorial: koşu öğreticiyle başlar
// Koşu içi mini görevler: sayaç alanı ve hedef
var MINI = [
    { id: 'slides', field: 'nSlide', goal: 3 },
    { id: 'jumps', field: 'nJump', goal: 5 },
    { id: 'honey', field: 'honey', goal: 25 },
    { id: 'powers', field: 'nPower', goal: 2 },
    { id: 'close', field: 'nClose', goal: 2 }
];

function themeIndex(t) {
    var i = C.BIOMES.indexOf(t);
    return i < 0 ? 0 : i;
}

function newGame(opts) {
    var s = makeGame(opts || {});
    if (opts && opts.boost === 'shield') {
        s.shieldT = powerFrames(s.up.shield);
    } else if (opts && opts.boost === 'dash') {
        s.score = C.DASH_SCORE;
        s.frame = C.DASH_FRAME;
        s.shieldT = C.REVIVE_SHIELD;
        s.speed = C.START_SPEED + (C.MAX_SPEED - C.START_SPEED) * level(s);
    }
    return s;
}

function makeGame(opts) {
    var seed = (opts.seed >>> 0) || ((Math.floor(Math.random() * 4294967295) >>> 0) || 1);
    return {
        bonus: Math.max(0, Math.min(10, Math.floor(Number(opts.bonus) || 0))),   // kalıcı puan çarpanı: +%10/seviye
        scoreAcc: 0,
        mini: null,          // { i: MINI sırası, base, prog, done }
        miniShow: 0,
        miniSeed: seed % 9973,
        rand: opts.rand || null,
        rng: seed,
        score: 0,
        honey: 0,
        lane: 0,
        px: laneX(0, 1),
        act: 'run',          // run | prep | air | land | slide
        actT: 0,
        stumbleT: 0,
        shieldT: 0,
        magnetT: 0,
        x2T: 0,
        speed: C.START_SPEED,
        spawnIn: 20,
        frame: 0,
        objs: [],
        outfit: opts.outfit && Outfits.ready(opts.outfit) ? opts.outfit : 'classic',
        easy: !!opts.easy,   // kolay mod (Ayarlar)
        up: upLevels(opts.up), // güç yükseltme seviyeleri (Dükkân)
        prevLane: 0,         // kıl payı takibi
        lastMoveF: -999,
        jumpF: -999,
        slideF: -999,
        closeT: 0,
        nClose: 0,
        nJump: 0,            // günlük görevler için sayaçlar
        nSlide: 0,
        nPower: 0,
        nextId: 1,           // her nesneye kalıcı numara: ekranda aynı yuvada kalsın
        markZ: [0.0, 0.25, 0.5, 0.75],
        treeZ: [0.05, 0.38, 0.71],
        event: opts.event || '',          // haftalık etkinlik (logic/meta.js)
        chal: !!opts.challenge,
        amoled: !!opts.amoled,            // gece sahnesi siyah gökyüzüyle (AMOLED pil dostu)           // günlük meydan okuma: sabit uzunluk
        ltr: 0,              // toplanan B-A-L harfi
        ltrOn: false,        // yolda bekleyen harf var mı
        gold: 0,             // bu koşuda altın petek bulundu mu
        goldOn: false,
        note: '',            // HUD'da kısa yazı: bal | gold
        noteT: 0,       // altın petek bu koşuda çıktı mı (en çok bir kez)
        theme: themeIndex(opts.theme),   // başlangıç sahnesi (Dükkân > Tema)
        biome: C.BIOMES[themeIndex(opts.theme)],
        over: false,
        overReason: '',
        revived: false,
        count: 0,            // >0 iken 3-2-1 geri sayım: dünya durur, giriş yok sayılır
        lastBig: -1000,      // son kütük/dal doğduğu kare
        tut: opts.tutorial ? 1 : 0,   // öğretici adımı (1..TUT.length), 0: kapalı
        tutWait: false,      // durma noktasında hareket bekleniyor
        tutT: opts.tutorial ? TUT_GAP : 0
    };
}

// ---------------- girişler ----------------
// action: 'left' | 'right' | 'jump' | 'slide' | 'hold' (uzun basma). Dönen değer: olay listesi.
function input(s, action) {
    var ev = [];
    if (s.over || s.count > 0) {
        return ev;
    }
    if (s.tut > 0) {
        // öğreticide yalnızca beklenen hareket, yalnızca durma anında
        var t = TUT[s.tut - 1];
        if (!s.tutWait || action !== t.need) {
            return ev;
        }
        s.tutWait = false;
        ev.push('tipDone');
        if (action === 'hold') {
            nextTut(s, ev);
            return ev;
        }
    }
    if (action === 'left' || action === 'right') {
        moveLane(s, action === 'left' ? -1 : 1, ev);
    } else if (action === 'jump') {
        if (s.act === 'run' || s.act === 'slide') {
            s.act = 'prep';
            s.actT = C.PREP_FRAMES;
            s.nJump++;
            s.jumpF = s.frame;
        }
    } else if (action === 'slide') {
        if (s.act === 'air' || s.act === 'prep') {
            s.act = 'land';            // havadayken aşağı: hızlı iniş
            s.actT = C.LAND_FRAMES;
        } else {
            if (s.act !== 'slide') {
                s.nSlide++;
                s.slideF = s.frame;
            }
            s.act = 'slide';
            s.actT = C.SLIDE_FRAMES;
        }
    }
    return ev;
}

function moveLane(s, dir, ev) {
    var next = s.lane + dir;
    if (next < -1 || next > 1) {
        return;
    }
    // Hedef şeritte burnunun dibinde kaya varsa geçemez, tökezler
    for (var i = 0; i < s.objs.length; i++) {
        var o = s.objs[i];
        if (!o.done && o.type === 'rock' && o.lane === next && o.z > 0.84 && o.z < 1.0) {
            stumble(s, ev);
            return;
        }
    }
    s.prevLane = s.lane;
    s.lastMoveF = s.frame;
    s.lane = next;
}

function stumble(s, ev) {
    if (s.stumbleT > 0) {
        end(s, 'bees', ev);
        return;
    }
    s.stumbleT = C.STUMBLE_FRAMES;
    ev.push('stumble');
}

function hit(s, o, ev) {
    if (s.shieldT > 0) {
        s.shieldT = 0;
        o.done = true;
        ev.push('shieldBreak');
        return false;
    }
    end(s, 'hit', ev);
    return true;
}

function end(s, reason, ev) {
    s.over = true;
    s.overReason = reason;
    ev.push('gameover');
}

// Saatte hata yerini bulmak için: view() hangi adımdaysa burada yazar.
// Saatin JS motoru sort(karşılaştırıcı) ile hata verdiği için sıralamalar elle yazıldı.
var DBG = { at: '' };

// Oyun bittikten sonra bir kez devam: yakın engeller temizlenir, kısa kalkan verilir
function revive(s) {
    if (!s.over || s.revived) {
        return false;
    }
    var keep = [];
    for (var i = 0; i < s.objs.length; i++) {
        if (s.objs[i].z < 0.5) {
            keep.push(s.objs[i]);
        }
    }
    s.objs = keep;
    s.over = false;
    s.overReason = '';
    s.revived = true;
    s.shieldT = C.REVIVE_SHIELD;
    s.stumbleT = 0;
    s.act = 'run';
    s.actT = 0;
    countdown(s);
    return true;
}

// Duraklatmadan ya da devam etmeden sonra 3-2-1 geri sayımı başlatır
function countdown(s) {
    if (!s.over) {
        s.count = 3 * C.COUNT_FRAMES;
    }
}

// ---------------- yarım kalan koşu ----------------
// Uygulama kapanırken koşuyu metne çevirir; açılınca kaldığı yerden 3-2-1 ile devam eder.
var SNAP_FIELDS = ['rng', 'score', 'honey', 'lane', 'px', 'act', 'actT', 'stumbleT', 'shieldT', 'magnetT',
    'x2T', 'speed', 'spawnIn', 'frame', 'objs', 'markZ', 'treeZ', 'biome', 'revived', 'nextId',
    'tut', 'tutWait', 'tutT', 'lastBig', 'nJump', 'nSlide', 'nPower', 'outfit', 'easy', 'nClose', 'up', 'bonus', 'scoreAcc', 'mini', 'miniShow', 'miniSeed', 'theme', 'event', 'chal', 'ltr', 'ltrOn', 'gold', 'goldOn', 'note', 'noteT', 'amoled'];
function snapshot(s) {
    if (s.over) {
        return '';
    }
    var o = { v: 1 };
    for (var i = 0; i < SNAP_FIELDS.length; i++) {
        o[SNAP_FIELDS[i]] = s[SNAP_FIELDS[i]];
    }
    var text = JSON.stringify(o);
    return text.length <= C.SNAP_MAX ? text : '';
}
function restore(text) {
    var o;
    try {
        o = JSON.parse(text);
    } catch (e) {
        return null;
    }
    if (!o || o.v !== 1 || typeof o.score !== 'number' || Object.prototype.toString.call(o.objs) !== '[object Array]') {
        return null;
    }
    var s = newGame({ seed: o.rng });
    for (var i = 0; i < SNAP_FIELDS.length; i++) {
        var k = SNAP_FIELDS[i];
        if (o[k] !== undefined && typeof o[k] === typeof s[k]) {
            s[k] = o[k];
        }
    }
    s.up = upLevels(s.up);
    for (var j = 0; j < s.objs.length; j++) {
        if (typeof s.objs[j].id !== 'number') {
            s.objs[j].id = s.nextId++;
        }
    }
    countdown(s);
    return s;
}

// ---------------- bir kare ----------------
function step(s) {
    var ev = [];
    if (s.over) {
        return ev;
    }
    if (s.count > 0) {
        s.count--;
        if (s.count === 0) {
            ev.push('go');
        } else if (s.count % C.COUNT_FRAMES === 0) {
            ev.push('tick');
        }
        return ev;
    }
    if (s.tut > 0 && stepTut(s, ev)) {
        return ev;           // durma noktası: dünya donuk
    }
    s.frame++;
    if (s.tut === 0) {
        s.speed = (C.START_SPEED + (C.MAX_SPEED - C.START_SPEED) * level(s)) * (s.easy ? C.EASY_SPEED : 1);
    }
    stepAction(s);
    if (s.stumbleT > 0) {
        s.stumbleT--;
    }
    if (s.shieldT > 0) {
        s.shieldT--;
    }
    if (s.magnetT > 0) {
        s.magnetT--;
    }
    if (s.x2T > 0) {
        s.x2T--;
    }

    var biome = C.BIOMES[(s.theme + Math.floor(s.score / C.BIOME_SCORE)) % C.BIOMES.length];
    if (biome !== s.biome) {
        s.biome = biome;
        ev.push('biome');
    }

    s.spawnIn--;
    if (s.spawnIn <= 0 && s.tut === 0) {
        var extraZ = spawn(s) || 0;                      // desen uzunluğu (z)
        var gapZ = C.GAP_START + (C.GAP_END - C.GAP_START) * level(s);
        var gap = Math.floor(gapZ / s.speed);
        s.spawnIn = gap + Math.floor(rnd(s) * gap * 0.5) + Math.ceil(extraZ / s.speed);
    }

    moveBees(s);
    var mult = s.x2T > 0 ? 2 : 1;
    var airborne = s.act === 'air';
    var sliding = s.act === 'slide';
    var keep = [];
    for (var i = 0; i < s.objs.length; i++) {
        var o = s.objs[i];
        o.z += s.speed;
        var near = o.z >= C.HIT_Z_MIN && o.z <= C.HIT_Z_MAX;
        if (near && !o.done) {
            if (o.type === 'honey' && (o.lane === s.lane || s.magnetT > 0)) {
                o.done = true;
                s.honey++;
                addScore(s, 10 * mult);
                ev.push('honey');
            } else if (o.type === 'ltr' && o.lane === s.lane) {
                o.done = true;
                s.ltrOn = false;
                s.ltr++;
                ev.push('ltr');
                if (s.ltr === 3) {
                    s.honey += C.LTR_HONEY;
                    addScore(s, C.LTR_SCORE);
                    ev.push('bal');
                    s.note = 'bal';
                    s.noteT = C.CLOSE_SHOW * 2;
                }
            } else if (o.type === 'gold' && o.lane === s.lane) {
                o.done = true;
                s.gold = 1;
                s.honey += C.GOLD_HONEY;
                ev.push('gold');
                s.note = 'gold';
                s.noteT = C.CLOSE_SHOW * 2;
            } else if (o.type === 'pu' && o.lane === s.lane) {
                o.done = true;
                activate(s, o.kind);
                s.nPower++;
                ev.push('power');
            } else if ((o.type === 'rock' && o.lane === s.lane) ||
                       (o.type === 'bee' && o.lane === s.lane && !sliding) ||
                       (o.type === 'log' && !airborne) ||
                       (o.type === 'stream' && s.lane !== 0) ||
                       (o.type === 'branch' && !sliding)) {
                if (hit(s, o, ev)) {
                    return ev;
                }
            }
        }
        // kıl payı: engel hiç çarpmadan geçti ve oyuncu son anda kaçmıştı
        if (!o.done && !o.passed && o.z > C.HIT_Z_MAX && s.tut === 0) {
            o.passed = true;
            var late = ((o.type === 'rock' || o.type === 'bee') && o.lane === s.prevLane && s.frame - s.lastMoveF <= C.CLOSE_FRAMES) ||
                       (o.type === 'log' && s.frame - s.jumpF <= C.CLOSE_FRAMES + C.AIR_FRAMES / 2) ||
                       (o.type === 'branch' && s.frame - s.slideF <= C.CLOSE_FRAMES + 4);
            if (late) {
                s.honey += C.CLOSE_HONEY;
                addScore(s, 25 * mult);
                s.nClose++;
                s.closeT = C.CLOSE_SHOW;
                ev.push('close');
            }
        }
        if (o.z < 1.15) {
            keep.push(o);
        } else if (o.type === 'ltr' && !o.done) {
            s.ltrOn = false;     // kaçırılan harf sonra yeniden gelir
        }
    }
    s.objs = keep;
    if (s.closeT > 0) {
        s.closeT--;
    }
    if (s.noteT > 0) {
        s.noteT--;
    }

    if (s.frame % 5 === 0) {
        addScore(s, mult);
    }
    stepMini(s, ev);
    if (s.chal && s.frame >= C.CHAL_FRAMES) {
        end(s, 'finish', ev);
        return ev;
    }

    // dünya hareketi
    DBG.at = 's-world';
    for (var m = 0; m < s.markZ.length; m++) {
        s.markZ[m] += s.speed;
        if (s.markZ[m] > 1) {
            s.markZ[m] -= 1;
        }
    }
    for (var t = 0; t < s.treeZ.length; t++) {
        s.treeZ[t] += s.speed;
        if (s.treeZ[t] > 1.12) {
            s.treeZ[t] -= 1.0;
        }
    }

    // şerit değişimi yumuşak kayar
    var target = laneX(s.lane, 1);
    s.px += (target - s.px) * 0.45;
    if (Math.abs(target - s.px) < 1) {
        s.px = target;
    }
    return ev;
}

// ---------------- öğretici ----------------
// Dünya donacaksa true döner
function stepTut(s, ev) {
    var t = TUT[s.tut - 1];
    if (s.tutWait) {
        return true;
    }
    if (t.obj) {
        var o = null;
        for (var i = 0; i < s.objs.length; i++) {
            if (s.objs[i].tut) {
                o = s.objs[i];
            }
        }
        if (!o) {
            // engel geçip gitti: kısa boşluktan sonra sonraki adım
            if (s.tutT === -1) {
                nextTut(s, ev);
            } else if (--s.tutT <= 0) {
                add(s, { type: t.obj.type, lane: t.obj.lane, z: 0, done: false, tut: true });
                s.tutT = -1;
            }
        } else if (!o.tutHit && o.z + s.speed >= t.stop) {
            o.z = t.stop;
            o.tutHit = true;
            s.tutWait = true;
            ev.push('tip');
            return true;
        }
        return false;
    }
    if (t.need === 'hold') {
        if (--s.tutT <= 0) {
            s.tutWait = true;
            ev.push('tip');
            return true;
        }
        return false;
    }
    // 'ready': kısa süre yazı, sonra gerçek koşu sıfırdan başlar
    if (--s.tutT <= 0) {
        s.tut = 0;
        s.frame = 0;
        s.score = 0;
        s.honey = 0;
        s.spawnIn = 20;
        ev.push('tutDone');
    }
    return false;
}
function nextTut(s, ev) {
    s.tut++;
    if (s.tut > TUT.length) {
        s.tut = 0;
        return;
    }
    s.tutT = TUT[s.tut - 1].tip === 'ready' ? TUT_READY : TUT_GAP;
}
// Öğreticideki ipucu (platform metne ve oka çevirir); yoksa ''
function tipOf(s) {
    if (s.tut === 0) {
        return '';
    }
    var t = TUT[s.tut - 1];
    if (t.tip === 'ready') {
        return 'ready';
    }
    return s.tutWait ? t.tip : '';
}

// Zıplama/kayma: hazırlık -> hava -> iniş -> koşu
function stepAction(s) {
    if (s.act === 'run') {
        return;
    }
    s.actT--;
    if (s.actT > 0) {
        return;
    }
    if (s.act === 'prep') {
        s.act = 'air';
        s.actT = C.AIR_FRAMES;
    } else if (s.act === 'air') {
        s.act = 'land';
        s.actT = C.LAND_FRAMES;
    } else {
        s.act = 'run';
        s.actT = 0;
    }
}

function upLevels(u) {
    u = u || {};
    var out = {};
    var kinds = ['shield', 'magnet', 'x2'];
    for (var i = 0; i < kinds.length; i++) {
        var n = Math.floor(Number(u[kinds[i]]) || 0);
        out[kinds[i]] = Math.max(0, Math.min(C.POWER_MAX_LEVEL, n));
    }
    return out;
}
function powerFrames(level) {
    return C.POWER_FRAMES + C.POWER_LEVEL_FRAMES * (level || 0);
}
// Puan ekle: kalıcı çarpan varsa onda birlik artıklar biriktirilir (puan hep tam sayı)
function addScore(s, pts) {
    if (!s.bonus) {
        s.score += pts;
        return;
    }
    s.scoreAcc += pts * (10 + s.bonus);
    var whole = Math.floor(s.scoreAcc / 10);
    s.score += whole;
    s.scoreAcc -= whole * 10;
}

function stepMini(s, ev) {
    if (s.tut !== 0) {
        return;
    }
    if (!s.mini) {
        if (s.frame >= C.MINI_AT) {
            var i = s.miniSeed % MINI.length;
            s.mini = { i: i, base: s[MINI[i].field], prog: 0, done: 0 };
            s.miniShow = C.MINI_SHOW;
        }
        return;
    }
    if (s.miniShow > 0) {
        s.miniShow--;
    }
    if (s.mini.done) {
        return;
    }
    var m = MINI[s.mini.i];
    var p = Math.min(m.goal, s[m.field] - s.mini.base);
    if (p > s.mini.prog) {
        s.mini.prog = p;
        s.miniShow = Math.max(s.miniShow, C.MINI_SHOW_STEP);
        if (p >= m.goal) {
            s.mini.done = 1;
            s.honey += C.MINI_HONEY;
            addScore(s, C.MINI_SCORE);
            s.miniShow = C.MINI_SHOW_STEP * 2;
            ev.push('mini');
        }
    }
}

// Arı: uzaktayken komşu şeride gidip gelir; çarpışmaya BEE_REACT kareden az kala son şeridinde kalır.
// o.lane: hedef şerit (çarpışma bunu kullanır), o.x: çizimdeki şerit konumu
function moveBees(s) {
    for (var i = 0; i < s.objs.length; i++) {
        var o = s.objs[i];
        if (o.type !== 'bee') {
            continue;
        }
        var step = s.speed / C.BEE_MOVE_Z;
        if (o.x !== o.lane) {
            var d = o.lane - o.x;
            o.x = Math.abs(d) <= step ? o.lane : o.x + (d > 0 ? step : -step);
        } else if (o.wait > 0) {
            o.wait--;
        } else if (o.z >= 0 && o.z < C.HIT_Z_MIN - C.BEE_MOVE_Z - (C.BEE_REACT + 2) * s.speed) {
            var to = o.lane === 0 ? (rnd(s) < 0.5 ? -1 : 1) : 0;
            o.lane = to;
            o.wait = C.BEE_PAUSE;
        }
    }
}

function activate(s, kind) {
    var up = s.up || {};
    if (kind === 'shield') {
        s.shieldT = powerFrames(up.shield);
    } else if (kind === 'magnet') {
        s.magnetT = powerFrames(up.magnet);
    } else {
        s.x2T = powerFrames(up.x2);
    }
}

function add(s, o) {
    o.id = s.nextId++;
    s.objs.push(o);
}

// Zorluk seviyesi 0..1 (koşu süresine göre)
function level(s) {
    return 1 - Math.exp(-s.frame / C.CURVE_TAU);
}
function breather(s) {
    return s.frame > C.BREATHER_EVERY && s.frame % C.BREATHER_EVERY < C.BREATHER_LEN;
}

// Nesne doğurma: desenler her zaman en az bir şeridi boş bırakır
// Hazır engel desenleri: tek tek rastgele engellerin arasına karışır, ritim katar.
// Hepsi geçilebilir: her sırada en az bir boş şerit, aralar tepki süresine göre açılır.
// Dönüş: desenin z uzunluğu (sonraki doğum bu kadar ertelenir).
function wall(s, gapLane, z) {
    for (var l = -1; l <= 1; l++) {
        if (l !== gapLane) {
            add(s, { type: 'rock', lane: l, z: z, done: false });
        }
    }
}
function trail(s, lane, z, n) {
    for (var i = 0; i < n; i++) {
        add(s, { type: 'honey', lane: lane, z: z - i * 0.07, done: false });
    }
}
function pattern(s) {
    var p = Math.floor(rnd(s) * 4);
    var dz = Math.max(C.PAT_DZ, s.speed * C.PAT_REACT);   // şerit değiştirme payı
    var gapLane = Math.floor(rnd(s) * 3) - 1;
    if (p === 0) {                                        // duvar: boşlukta bal
        wall(s, gapLane, 0);
        trail(s, gapLane, 0, 3);
        return 0;
    }
    if (p === 1) {                                        // zikzak: boşluk komşu şeride kayar
        var g2 = gapLane === 0 ? (rnd(s) < 0.5 ? -1 : 1) : 0;
        wall(s, gapLane, 0);
        wall(s, g2, -dz * 1.3);
        trail(s, g2, -dz * 0.4, 3);
        return dz * 1.3;
    }
    if (p === 2) {                                        // zıpla sonra kay
        var d2 = Math.max(C.PAT_JUMP_SLIDE, s.speed * C.PAT_JS_FRAMES);
        add(s, { type: 'log', lane: 0, z: 0, done: false });
        add(s, { type: 'branch', lane: 0, z: -d2, done: false });
        s.lastBig = s.frame + Math.ceil(d2 / s.speed);
        return d2;
    }
    var a = rnd(s) < 0.5 ? -1 : 1;                        // slalom: tek kayalar sağa sola
    add(s, { type: 'rock', lane: a, z: 0, done: false });
    add(s, { type: 'rock', lane: 0, z: -dz, done: false });
    add(s, { type: 'rock', lane: -a, z: -dz * 2, done: false });
    trail(s, -a, -dz * 0.3, 2);
    trail(s, a, -dz * 2.3, 2);
    return dz * 2;
}

function spawn(s) {
    var r = rnd(s);
    var lane = Math.floor(rnd(s) * 3) - 1;
    var k = level(s);
    if (s.frame > C.PAT_FROM && !breather(s) && s.frame - s.lastBig >= C.BIG_GAP && rnd(s) < 0.1 + 0.15 * k) {
        return pattern(s);
    }
    var pBig = s.frame > 120 ? 0.07 + 0.09 * k : 0;     // kütük ve dal ayrı ayrı
    var bigOk = s.frame - s.lastBig >= C.BIG_GAP;
    var bees = s.event === 'bees';
    if (s.frame > (bees ? 150 : C.BEE_FROM) && bigOk && !breather(s) && rnd(s) < C.BEE_CHANCE * (bees ? 2.5 : 1)) {
        // arı: önündeki ve arkasındaki engelden biraz uzak doğar
        add(s, { type: 'bee', lane: lane, x: lane, wait: C.BEE_PAUSE, z: -0.12, done: false });
        s.lastBig = s.frame;
        return 0.24;
    }
    if (s.frame > C.STREAM_FROM && bigOk && !breather(s) && rnd(s) < C.STREAM_CHANCE) {
        // dere: köprüye giden bal dizisi yol gösterir
        add(s, { type: 'stream', lane: 0, z: 0, done: false });
        for (var hb = 1; hb <= 3; hb++) {
            add(s, { type: 'honey', lane: 0, z: 0.06 * hb, done: false });
        }
        s.lastBig = s.frame;
        return 0.3;
    }
    if (breather(s)) {
        r = 0.7;                                         // nefes: bal dizisi
    }
    if (bigOk && r < pBig) {
        add(s, { type: 'log', lane: 0, z: 0, done: false });
        s.lastBig = s.frame;
        return;
    }
    if (bigOk && r < 2 * pBig) {
        add(s, { type: 'branch', lane: 0, z: 0, done: false });
        s.lastBig = s.frame;
        return;
    }
    if (r < 2 * pBig) {
        r = 2 * pBig;                                    // çok sık olurdu: kaya
    }
    if (r < 0.62) {
        add(s, { type: 'rock', lane: lane, z: 0, done: false });
        if (s.frame > 300 && rnd(s) < 0.1 + 0.35 * k) {
            var other = lane === 1 ? -1 : lane + 1;
            add(s, { type: 'rock', lane: other, z: 0, done: false });
        }
        return;
    }
    if (s.frame > C.GOLD_FROM && !s.gold && !s.goldOn && rnd(s) < C.GOLD_CHANCE) {
        add(s, { type: 'gold', lane: lane, z: 0, done: false });
        s.goldOn = true;
        return;
    }
    if (s.frame > C.LTR_FROM && s.ltr < 3 && !s.ltrOn && rnd(s) < C.LTR_CHANCE) {
        add(s, { type: 'ltr', ch: s.ltr, lane: lane, z: 0, done: false });
        s.ltrOn = true;
        return;
    }
    if (r < 0.95) {
        for (var k = 0; k < (s.event === 'honey' ? 7 : 5); k++) {
            add(s, { type: 'honey', lane: lane, z: -k * 0.07, done: false });
        }
        return;
    }
    var kinds = ['shield', 'magnet', 'x2'];
    add(s, { type: 'pu', kind: kinds[Math.floor(rnd(s) * 3)], lane: lane, z: 0, done: false });
}

// ---------------- çizim modeli ----------------
// Platform bu çıktıyı olduğu gibi ekrana çizer.
function view(s) {
    var key = 'r0';
    var lift = 0;
    if (s.act === 'prep') {
        key = 'crouch';
    } else if (s.act === 'air') {
        var t = (C.AIR_FRAMES - s.actT) / C.AIR_FRAMES;
        lift = Math.round(C.JUMP_HEIGHT * Math.sin(Math.PI * t));
        key = t < 0.5 ? 'jump' : 'fall';
    } else if (s.act === 'land') {
        key = 'land';
    } else if (s.act === 'slide') {
        key = 'slide';
    } else if (s.frame > 0) {
        // hızlanınca adım sıklaşır (25 fps'te 1 - 1.25 kare/tık)
        var rate = s.speed > 0.032 ? 1.25 : 1;
        key = 'r' + (Math.floor(s.frame * rate) % RUN_FRAMES);
    }
    DBG.at = 'v-bear';
    var bsz = Outfits.bearSize(s.outfit, key);
    var bw = bsz[0];
    var bh = bsz[1];
    var shadowW = 70 - Math.round(lift / 2);

    var items = [];
    DBG.at = 'v-sort';
    var sorted = s.objs.slice();
    for (var si = 1; si < sorted.length; si++) {
        var sx = sorted[si];
        var sj = si - 1;
        while (sj >= 0 && sorted[sj].z > sx.z) {
            sorted[sj + 1] = sorted[sj];
            sj--;
        }
        sorted[sj + 1] = sx;
    }
    DBG.at = 'v-items';
    for (var i = 0; i < sorted.length; i++) {
        var o = sorted[i];
        if (o.done || o.z < 0) {
            continue;
        }
        var z = Math.min(o.z, 1.1);
        var sc = scaleAt(z);
        var sp;
        if (o.type === 'log' || o.type === 'branch' || o.type === 'stream') {
            sp = sprite(o.type, o.type, C.CX, yAt(z), sc);
        } else if (o.type === 'pu') {
            sp = sprite('pu_' + o.kind, 'pu', laneX(o.lane, z), yAt(z) - 6 * sc, sc);
        } else if (o.type === 'ltr') {
            sp = sprite('ltr_' + 'bal'.charAt(o.ch), 'ltr', laneX(o.lane, z), yAt(z) - 6 * sc, sc);
        } else if (o.type === 'gold') {
            sp = sprite('gold', 'gold', laneX(o.lane, z), yAt(z) - 6 * sc, sc);
        } else if (o.type === 'bee') {
            sp = sprite('bee_' + (Math.floor(s.frame / 2) % 2), 'bee', laneX(o.x, z), yAt(z) - C.BEE_LIFT * sc, sc);
        } else {
            sp = sprite(o.type, o.type, laneX(o.lane, z), yAt(z), sc);
        }
        sp.id = o.id;
        items.push(sp);
    }
    // Yuva sayısından fazlaysa en uzaktakiler (en küçükler) çizilmez
    if (items.length > C.ITEM_SLOTS) {
        items = items.slice(items.length - C.ITEM_SLOTS);
    }

    var trees = [];
    var order = [];
    for (var j = 0; j < s.treeZ.length; j++) {
        order.push(j);
    }
    DBG.at = 'v-trees';
    for (var oi = 1; oi < order.length; oi++) {
        var ox = order[oi];
        var oj = oi - 1;
        while (oj >= 0 && s.treeZ[order[oj]] > s.treeZ[ox]) {
            order[oj + 1] = order[oj];
            oj--;
        }
        order[oj + 1] = ox;
    }
    for (var q = 0; q < order.length; q++) {
        var tz = s.treeZ[order[q]];
        var ts = scaleAt(tz);
        var off = C.LANE_GAP * 2.3 * ts;
        var tl = sprite('tree_' + s.biome, 'tree', C.CX - off, yAt(tz), ts);
        var tr = sprite('tree_' + s.biome, 'tree', C.CX + off, yAt(tz), ts);
        tl.id = order[q] * 2;
        tr.id = order[q] * 2 + 1;
        trees.push(tl);
        trees.push(tr);
    }

    var marks = [];
    DBG.at = 'v-marks';
    for (var m = 0; m < s.markZ.length; m++) {
        var mz = s.markZ[m];
        var ms = scaleAt(mz);
        var mw = Math.max(2, Math.round(6 * ms));
        var mh = Math.max(3, Math.round(22 * ms));
        var my = Math.round(yAt(mz) - mh);
        marks.push({ x: Math.round(C.CX - C.LANE_GAP * 0.5 * ms - mw / 2), y: my, w: mw, h: mh });
        marks.push({ x: Math.round(C.CX + C.LANE_GAP * 0.5 * ms - mw / 2), y: my, w: mw, h: mh });
    }

    DBG.at = 'v-ret';
    return {
        bg: '/common/bg_' + (s.amoled && s.biome === 'c' ? 'k' : s.biome) + '.png',
        bear: {
            src: Outfits.dir(s.outfit) + 'bear_' + key + '.png',
            x: Math.round(s.px - bw / 2),
            y: C.GROUND_Y - bh + 8 - lift,
            w: bw,
            h: bh
        },
        shadow: { x: Math.round(s.px - shadowW / 2), w: shadowW },
        bees: {
            show: s.stumbleT > 0,
            src: '/common/bees_' + (Math.floor(s.frame / 2) % 2) + '.png',
            x: Math.round(s.px - 75),
            y: C.GROUND_Y + 4 + (s.frame % 6 < 3 ? 0 : 3)
        },
        items: items,
        trees: trees,
        marks: marks,
        hud: {
            score: s.score,
            honey: s.honey,
            shield: s.shieldT > 0,
            magnet: s.magnetT > 0,
            x2: s.x2T > 0,
            count: s.count > 0 ? Math.ceil(s.count / C.COUNT_FRAMES) : 0,
            tip: tipOf(s),
            close: s.closeT > 0,
            ltr: s.ltr,
            note: s.noteT > 0 ? s.note : '',
            left: s.chal ? Math.max(0, Math.ceil((C.CHAL_FRAMES - s.frame) / 25)) : -1,
            mini: s.mini && s.miniShow > 0 ? { id: MINI[s.mini.i].id, prog: s.mini.prog, goal: MINI[s.mini.i].goal, done: s.mini.done } : null
        }
    };
}

export default {
    C: C,
    createRng: createRng,
    newGame: newGame,
    input: input,
    step: step,
    revive: revive,
    countdown: countdown,
    level: level,
    TUT: TUT,
    snapshot: snapshot,
    DBG: DBG,
    restore: restore,
    powerFrames: powerFrames,
    MINI: MINI,
    view: view,
    scaleAt: scaleAt,
    yAt: yAt,
    laneX: laneX,
    bucketOf: bucketOf
};
