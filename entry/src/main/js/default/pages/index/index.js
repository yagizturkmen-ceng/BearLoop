// Run Bear - Huawei Watch GT4 (HarmonyOS Lite Wearable, JS)
// Özgün sonsuz koşu oyunu: Bolu ormanında kaçan ayı yavrusu.
// Lite Wearable JS motoru için ES5 tarzı yazıldı (var, function).
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';

// --- Ekran ve perspektif (466x466 yuvarlak ekran, arka planlarla aynı geometri) ---
var CX = 233;
var HORIZON_Y = 150;
var GROUND_Y = 372;
var LANE_GAP = 105;
var FRAME_MS = 40;           // ~25 fps
var HIT_Z_MIN = 0.86;
var HIT_Z_MAX = 1.02;

// --- Hareket süreleri (kare) ---
var PREP_FRAMES = 2;         // zıplamadan önce çömelme
var AIR_FRAMES = 16;         // havada kalma
var LAND_FRAMES = 3;         // iniş yaylanması
var SLIDE_FRAMES = 14;       // kayma
var JUMP_HEIGHT = 80;

// --- Oyun kuralları ---
var STUMBLE_FRAMES = 150;    // tökezleyince arılar ~6 sn peşinde
var POWER_FRAMES = 250;      // güç artırıcı süresi ~10 sn
var REVIVE_COST = 30;        // devam etmek için bal
var BIOME_SCORE = 700;       // her 700 puanda sahne değişir
var BIOMES = ['a', 'b', 'c'];// sabah, sonbahar, gece

var BEST_KEY = 'runbear_best';
var TOTAL_KEY = 'runbear_honey_total';

// Ayı kareleri ve boyutları (common/bear_*.png)
var BEAR = {
    run1: [100, 110],
    run2: [100, 110],
    crouch: [118, 81],
    jump: [94, 119],
    land: [122, 77],
    slide: [124, 58]
};

// Nesne görselleri 9 boyutta önceden çizildi (common/<ad>_<i>.png)
var BUCKETS = [0.2, 0.28, 0.38, 0.5, 0.62, 0.76, 0.9, 1.05, 1.2];
var SIZES = {
    rock: [70, 58],
    log: [335, 42],
    branch: [335, 120],
    honey: [54, 62],
    tree: [120, 200],
    pu: [48, 48]
};

function scaleAt(z) {
    return 0.18 + 0.82 * z * z;
}
function yAt(z) {
    return HORIZON_Y + (GROUND_Y - HORIZON_Y) * z * z;
}
function laneX(lane, z) {
    return CX + lane * LANE_GAP * scaleAt(z);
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
// Görseli alt-orta noktası (cx, footY) olacak şekilde yerleştir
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
function buzz() {
    try {
        vibrator.vibrate({ mode: 'short' });
    } catch (e) {
        // titreşim desteklenmiyorsa sessizce geç
    }
}

export default {
    data: {
        state: 'menu',
        isMenu: true,
        isPlay: false,
        isPause: false,
        isOver: false,
        score: 0,
        best: 0,
        honey: 0,
        totalHoney: 0,
        lane: 0,
        bgSrc: '/common/bg_a.png',
        bearSrc: '/common/bear_run1.png',
        playerX: 183,
        playerY: 268,
        bearW: 100,
        bearH: 110,
        shadowX: 201,
        shadowW: 64,
        showBees: false,
        beesSrc: '/common/bees_0.png',
        beesX: 158,
        beesY: 330,
        hasShield: false,
        hasMagnet: false,
        hasX2: false,
        canRevive: false,
        message: '',
        runHoney: 0,
        items: [],
        trees: [],
        marks: []
    },

    // ---------------- yaşam döngüsü ----------------
    onInit: function () {
        this.timer = null;
        this.objs = [];
        this.markZ = [0.0, 0.25, 0.5, 0.75];
        this.treeZ = [0.05, 0.38, 0.71];
        this.speed = 0.018;
        this.frame = 0;
        this.px = laneX(0, 1);
        this.act = 'run';      // run | prep | air | land | slide
        this.actT = 0;
        this.stumbleT = 0;
        this.shieldT = 0;
        this.magnetT = 0;
        this.x2T = 0;
        this.revived = false;
        this.ignoreTapUntil = 0;
        this.loadSaved();
        this.layoutPlayer();
        this.buildMarks();
        this.buildTrees();
    },
    onDestroy: function () {
        this.stopLoop();
    },

    // ---------------- kayıt (yerel depolama) ----------------
    loadSaved: function () {
        var self = this;
        storage.get({
            key: BEST_KEY,
            default: '0',
            success: function (v) {
                var n = parseInt(v, 10);
                self.best = isNaN(n) ? 0 : n;
            }
        });
        storage.get({
            key: TOTAL_KEY,
            default: '0',
            success: function (v) {
                var n = parseInt(v, 10);
                self.totalHoney = isNaN(n) ? 0 : n;
            }
        });
    },
    saveAll: function () {
        storage.set({ key: BEST_KEY, value: String(this.best) });
        storage.set({ key: TOTAL_KEY, value: String(this.totalHoney) });
    },

    // ---------------- girişler ----------------
    onTap: function () {
        if (Date.now() < this.ignoreTapUntil) {
            return;
        }
        if (this.state === 'play') {
            this.jump();
        } else if (this.state === 'pause') {
            this.resume();
        } else {
            this.startGame();
        }
    },
    onSwipe: function (e) {
        var d = e.direction;
        if (this.state !== 'play') {
            if (d === 'right' && this.state === 'menu') {
                app.terminate();
            }
            return;
        }
        if (d === 'left') {
            this.moveLane(-1);
        } else if (d === 'right') {
            this.moveLane(1);
        } else if (d === 'up') {
            this.jump();
        } else if (d === 'down') {
            this.slide();
        }
    },
    // Uzun basma: duraklat
    onLongPress: function () {
        if (this.state === 'play') {
            this.stopLoop();
            this.setState('pause');
        }
    },
    // Oyun sonu panelindeki "Devam et" düğmesi
    onRevive: function () {
        if (this.state !== 'over' || !this.canRevive) {
            return;
        }
        this.ignoreTapUntil = Date.now() + 400;
        this.totalHoney -= REVIVE_COST;
        this.saveAll();
        this.revived = true;
        // yakındaki engelleri temizle, kısa süre kalkan ver
        var keep = [];
        for (var i = 0; i < this.objs.length; i++) {
            if (this.objs[i].z < 0.5) {
                keep.push(this.objs[i]);
            }
        }
        this.objs = keep;
        this.shieldT = 60;
        this.stumbleT = 0;
        this.act = 'run';
        this.actT = 0;
        this.setState('play');
        this.startLoop();
    },

    moveLane: function (dir) {
        var next = this.lane + dir;
        if (next < -1 || next > 1) {
            return;
        }
        // Hedef şeritte burnunun dibinde kaya varsa geçemez, tökezler
        for (var i = 0; i < this.objs.length; i++) {
            var o = this.objs[i];
            if (!o.done && o.type === 'rock' && o.lane === next && o.z > 0.84 && o.z < 1.0) {
                this.stumble();
                return;
            }
        }
        this.lane = next;
    },
    jump: function () {
        if (this.act === 'run' || this.act === 'slide') {
            this.act = 'prep';
            this.actT = PREP_FRAMES;
        }
    },
    slide: function () {
        if (this.act === 'air' || this.act === 'prep') {
            // havadayken aşağı kaydırma: hızlı iniş
            this.act = 'land';
            this.actT = LAND_FRAMES;
            return;
        }
        this.act = 'slide';
        this.actT = SLIDE_FRAMES;
    },
    stumble: function () {
        buzz();
        if (this.stumbleT > 0) {
            this.gameOver('Arılar yakaladı!');
            return;
        }
        this.stumbleT = STUMBLE_FRAMES;
    },
    hit: function (o) {
        if (this.shieldT > 0) {
            this.shieldT = 0;
            o.done = true;
            buzz();
            return false;
        }
        this.gameOver('Çarptın!');
        return true;
    },

    // ---------------- oyun akışı ----------------
    setState: function (st) {
        this.state = st;
        this.isMenu = st === 'menu';
        this.isPlay = st === 'play';
        this.isPause = st === 'pause';
        this.isOver = st === 'over';
    },
    startGame: function () {
        this.objs = [];
        this.items = [];
        this.score = 0;
        this.honey = 0;
        this.lane = 0;
        this.px = laneX(0, 1);
        this.act = 'run';
        this.actT = 0;
        this.stumbleT = 0;
        this.shieldT = 0;
        this.magnetT = 0;
        this.x2T = 0;
        this.revived = false;
        this.speed = 0.018;
        this.spawnIn = 20;
        this.frame = 0;
        this.message = '';
        this.bgSrc = '/common/bg_a.png';
        this.layoutPlayer();
        this.setState('play');
        this.startLoop();
    },
    resume: function () {
        this.setState('play');
        this.startLoop();
    },
    gameOver: function (msg) {
        this.stopLoop();
        buzz();
        this.runHoney = this.honey;
        this.totalHoney += this.honey;
        this.honey = 0;
        if (this.score > this.best) {
            this.best = this.score;
            this.message = 'Yeni rekor!';
        } else {
            this.message = msg;
        }
        this.saveAll();
        this.canRevive = !this.revived && this.totalHoney >= REVIVE_COST;
        this.setState('over');
    },
    startLoop: function () {
        var self = this;
        this.stopLoop();
        this.timer = setInterval(function () {
            self.tick();
        }, FRAME_MS);
    },
    stopLoop: function () {
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
    },

    // ---------------- her kare ----------------
    tick: function () {
        this.frame++;
        if (this.speed < 0.045) {
            this.speed += 0.000012;
        }
        this.stepAction();
        if (this.stumbleT > 0) {
            this.stumbleT--;
        }
        if (this.shieldT > 0) {
            this.shieldT--;
        }
        if (this.magnetT > 0) {
            this.magnetT--;
        }
        if (this.x2T > 0) {
            this.x2T--;
        }

        // Sahne (biyom) değişimi
        var biome = BIOMES[Math.floor(this.score / BIOME_SCORE) % 3];
        var bg = '/common/bg_' + biome + '.png';
        if (bg !== this.bgSrc) {
            this.bgSrc = bg;
        }
        this.biome = biome;

        this.spawnIn--;
        if (this.spawnIn <= 0) {
            this.spawn();
            var gap = Math.floor(0.55 / this.speed);
            this.spawnIn = gap + Math.floor(Math.random() * gap * 0.6);
        }

        var mult = this.x2T > 0 ? 2 : 1;
        var airborne = this.act === 'air';
        var sliding = this.act === 'slide';
        var keep = [];
        for (var i = 0; i < this.objs.length; i++) {
            var o = this.objs[i];
            o.z += this.speed;
            var near = o.z >= HIT_Z_MIN && o.z <= HIT_Z_MAX;
            if (near && !o.done) {
                if (o.type === 'honey' && (o.lane === this.lane || this.magnetT > 0)) {
                    o.done = true;
                    this.honey++;
                    this.score += 10 * mult;
                } else if (o.type === 'pu' && o.lane === this.lane) {
                    o.done = true;
                    this.activate(o.kind);
                } else if (o.type === 'rock' && o.lane === this.lane) {
                    if (this.hit(o)) {
                        return;
                    }
                } else if (o.type === 'log' && !airborne) {
                    if (this.hit(o)) {
                        return;
                    }
                } else if (o.type === 'branch' && !sliding) {
                    if (this.hit(o)) {
                        return;
                    }
                }
            }
            if (o.z < 1.15) {
                keep.push(o);
            }
        }
        this.objs = keep;

        if (this.frame % 5 === 0) {
            this.score += mult;
        }

        this.hasShield = this.shieldT > 0;
        this.hasMagnet = this.magnetT > 0;
        this.hasX2 = this.x2T > 0;

        this.layoutPlayer();
        this.buildMarks();
        this.buildTrees();
        this.buildItems();
    },

    // Zıplama/kayma durum makinesi: hazırlık -> hava -> iniş -> koşu
    stepAction: function () {
        if (this.act === 'run') {
            return;
        }
        this.actT--;
        if (this.actT > 0) {
            return;
        }
        if (this.act === 'prep') {
            this.act = 'air';
            this.actT = AIR_FRAMES;
        } else if (this.act === 'air') {
            this.act = 'land';
            this.actT = LAND_FRAMES;
        } else {
            this.act = 'run';
            this.actT = 0;
        }
    },

    activate: function (kind) {
        buzz();
        if (kind === 'shield') {
            this.shieldT = POWER_FRAMES;
        } else if (kind === 'magnet') {
            this.magnetT = POWER_FRAMES;
        } else {
            this.x2T = POWER_FRAMES;
        }
    },

    // Nesne doğurma: desenler bir şeridi hep boş bırakır
    spawn: function () {
        var r = Math.random();
        var lane = Math.floor(Math.random() * 3) - 1;
        var late = this.frame > 120;
        if (late && r < 0.12) {
            this.objs.push({ type: 'log', lane: 0, z: 0, done: false });
            return;
        }
        if (late && r < 0.22) {
            this.objs.push({ type: 'branch', lane: 0, z: 0, done: false });
            return;
        }
        if (r < 0.62) {
            this.objs.push({ type: 'rock', lane: lane, z: 0, done: false });
            if (this.frame > 300 && Math.random() < 0.35) {
                var other = lane === 1 ? -1 : lane + 1;
                this.objs.push({ type: 'rock', lane: other, z: 0, done: false });
            }
            return;
        }
        if (r < 0.95) {
            // bal dizisi: aynı şeritte art arda 5 bal
            for (var k = 0; k < 5; k++) {
                this.objs.push({ type: 'honey', lane: lane, z: -k * 0.07, done: false });
            }
            return;
        }
        var kinds = ['shield', 'magnet', 'x2'];
        this.objs.push({ type: 'pu', kind: kinds[Math.floor(Math.random() * 3)], lane: lane, z: 0, done: false });
    },

    // ---------------- çizim verisi ----------------
    layoutPlayer: function () {
        // Şerit değişimi yumuşak kayar
        var target = laneX(this.lane, 1);
        this.px += (target - this.px) * 0.45;
        if (Math.abs(target - this.px) < 1) {
            this.px = target;
        }

        var key = 'run1';
        var lift = 0;
        if (this.act === 'prep') {
            key = 'crouch';
        } else if (this.act === 'air') {
            var t = (AIR_FRAMES - this.actT) / AIR_FRAMES;
            lift = Math.round(JUMP_HEIGHT * Math.sin(Math.PI * t));
            key = 'jump';
        } else if (this.act === 'land') {
            key = 'land';
        } else if (this.act === 'slide') {
            key = 'slide';
        } else if (this.state === 'play') {
            var step = this.speed > 0.032 ? 3 : 4;
            key = Math.floor(this.frame / step) % 2 === 1 ? 'run2' : 'run1';
        }
        var w = BEAR[key][0];
        var h = BEAR[key][1];
        var src = '/common/bear_' + key + '.png';
        if (src !== this.bearSrc) {
            this.bearSrc = src;
        }
        this.bearW = w;
        this.bearH = h;
        this.playerX = Math.round(this.px - w / 2);
        this.playerY = GROUND_Y - h + 8 - lift;
        this.shadowW = 70 - Math.round(lift / 2);
        this.shadowX = Math.round(this.px - this.shadowW / 2);

        this.showBees = this.stumbleT > 0;
        if (this.showBees) {
            this.beesSrc = '/common/bees_' + (Math.floor(this.frame / 2) % 2) + '.png';
            this.beesX = Math.round(this.px - 75);
            this.beesY = GROUND_Y + 4 + (this.frame % 6 < 3 ? 0 : 3);
        }
    },

    buildItems: function () {
        var out = [];
        var sorted = this.objs.slice().sort(function (a, b) {
            return a.z - b.z;
        });
        for (var i = 0; i < sorted.length; i++) {
            var o = sorted[i];
            if (o.done || o.z < 0) {
                continue;
            }
            var z = Math.min(o.z, 1.1);
            var s = scaleAt(z);
            if (o.type === 'log') {
                out.push(sprite('log', 'log', CX, yAt(z), s));
            } else if (o.type === 'branch') {
                out.push(sprite('branch', 'branch', CX, yAt(z), s));
            } else if (o.type === 'pu') {
                out.push(sprite('pu_' + o.kind, 'pu', laneX(o.lane, z), yAt(z) - 6 * s, s));
            } else {
                out.push(sprite(o.type, o.type, laneX(o.lane, z), yAt(z), s));
            }
        }
        this.items = out;
    },

    buildTrees: function () {
        var out = [];
        var file = 'tree_' + (this.biome || 'a');
        for (var i = 0; i < this.treeZ.length; i++) {
            if (this.state === 'play') {
                this.treeZ[i] += this.speed;
                if (this.treeZ[i] > 1.12) {
                    this.treeZ[i] -= 1.0;
                }
            }
        }
        var order = this.treeZ.slice().sort(function (a, b) {
            return a - b;
        });
        for (var j = 0; j < order.length; j++) {
            var z = order[j];
            var s = scaleAt(z);
            var off = LANE_GAP * 2.3 * s;
            out.push(sprite(file, 'tree', CX - off, yAt(z), s));
            out.push(sprite(file, 'tree', CX + off, yAt(z), s));
        }
        this.trees = out;
    },

    buildMarks: function () {
        var out = [];
        for (var i = 0; i < this.markZ.length; i++) {
            if (this.state === 'play') {
                this.markZ[i] += this.speed;
                if (this.markZ[i] > 1) {
                    this.markZ[i] -= 1;
                }
            }
            var z = this.markZ[i];
            var s = scaleAt(z);
            var w = Math.max(2, Math.round(6 * s));
            var h = Math.max(3, Math.round(22 * s));
            var y = Math.round(yAt(z) - h);
            out.push({ x: Math.round(CX - LANE_GAP * 0.5 * s - w / 2), y: y, w: w, h: h });
            out.push({ x: Math.round(CX + LANE_GAP * 0.5 * s - w / 2), y: y, w: w, h: h });
        }
        this.marks = out;
    }
};
