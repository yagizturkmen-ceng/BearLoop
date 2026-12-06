// Run Bear Run - Huawei Watch GT4 (HarmonyOS Lite Wearable, JS)
// Özgün sonsuz koşu oyunu: Bolu ormanında kaçan ayı yavrusu.
// Lite Wearable JS motoru için ES5 tarzı yazıldı (var, function).
import storage from '@system.storage';
import app from '@system.app';

// --- Ekran ve perspektif sabitleri (466x466 yuvarlak ekran) ---
var CX = 233;          // ekran merkezi x
var HORIZON_Y = 120;   // ufuk çizgisi (engeller burada doğar)
var GROUND_Y = 372;    // oyuncunun bastığı çizgi
var LANE_GAP = 105;    // en yakında şeritler arası mesafe
var FRAME_MS = 40;     // ~25 fps (saatin işlemcisini yormamak için)
var HIT_Z_MIN = 0.86;  // çarpışma penceresi
var HIT_Z_MAX = 1.02;
var JUMP_FRAMES = 16;  // zıplama süresi (kare)
var JUMP_HEIGHT = 70;  // zıplama yüksekliği (px)
var BEST_KEY = 'runbearrun_best';

// Görseller önceden 9 boyutta çizildi (common/<ad>_<i>.png); en yakın boyut seçilir.
// Lite Wearable'da image ölçekleme garantili olmadığı için bu yol seçildi.
var BUCKETS = [0.2, 0.28, 0.38, 0.5, 0.62, 0.76, 0.9, 1.05, 1.2];
var SIZES = {
    rock: [70, 58],
    log: [335, 42],
    honey: [54, 62],
    tree: [120, 200]
};
function bucketOf(s) {
    var best = 0;
    for (var i = 1; i < BUCKETS.length; i++) {
        if (Math.abs(BUCKETS[i] - s) < Math.abs(BUCKETS[best] - s)) {
            best = i;
        }
    }
    return best;
}
// Nesnenin ekrandaki görseli: alt-orta noktası (cx, footY) olacak şekilde
function sprite(name, cx, footY, s) {
    var b = bucketOf(s);
    var w = Math.max(4, Math.round(SIZES[name][0] * BUCKETS[b]));
    var h = Math.max(4, Math.round(SIZES[name][1] * BUCKETS[b]));
    return {
        src: '/common/' + name + '_' + b + '.png',
        x: Math.round(cx - w / 2),
        y: Math.round(footY - h),
        w: w,
        h: h
    };
}

// Derinliğe göre ölçek: uzak (z=0) küçük, yakın (z=1) büyük
function scaleAt(z) {
    return 0.18 + 0.82 * z * z;
}
function yAt(z) {
    return HORIZON_Y + (GROUND_Y - HORIZON_Y) * z * z;
}
function laneX(lane, z) {
    return CX + lane * LANE_GAP * scaleAt(z);
}

export default {
    data: {
        state: 'menu',      // menu | play | over
        score: 0,
        best: 0,
        honey: 0,
        lane: 0,            // -1 sol, 0 orta, 1 sağ
        playerX: 205,
        playerY: 316,
        shadowW: 50,
        shadowX: 208,
        bearSrc: '/common/bear_run1.png',
        isMenu: true,       // HML'de basit boolean bağlama için
        isPlay: false,
        isOver: false,
        items: [],          // ekrana çizilen engeller/ballar
        marks: [],          // yol izleri (hareket hissi)
        trees: [],          // yol kenarında akan çamlar
        message: ''
    },

    // ---- yaşam döngüsü ----
    onInit: function () {
        this.timer = null;
        this.objs = [];
        this.markZ = [0.0, 0.25, 0.5, 0.75];
        this.treeZ = [0.05, 0.38, 0.71];
        this.speed = 0.018;
        this.frame = 0;
        this.jumpT = 0;
        this.loadBest();
        this.layoutPlayer();
        this.buildMarks();
        this.buildTrees();
    },
    onDestroy: function () {
        this.stopLoop();
    },

    // ---- rekor skor (yerel depolama) ----
    loadBest: function () {
        var self = this;
        storage.get({
            key: BEST_KEY,
            default: '0',
            success: function (v) {
                var n = parseInt(v, 10);
                self.best = isNaN(n) ? 0 : n;
            }
        });
    },
    saveBest: function () {
        storage.set({ key: BEST_KEY, value: String(this.best) });
    },

    // ---- girişler ----
    // Dokunma: menüde başlat, oyunda zıpla, oyun bitince yeniden başlat
    onTap: function () {
        if (this.state === 'play') {
            this.jump();
        } else {
            this.startGame();
        }
    },
    // Kaydırma: sol/sağ şerit, yukarı zıpla. Menüde sağa kaydırma uygulamadan çıkar.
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
        }
    },

    moveLane: function (dir) {
        var next = this.lane + dir;
        if (next < -1 || next > 1) {
            return;
        }
        this.lane = next;
        this.layoutPlayer();
    },
    jump: function () {
        if (this.jumpT === 0) {
            this.jumpT = JUMP_FRAMES;
        }
    },

    setState: function (st) {
        this.state = st;
        this.isMenu = st === 'menu';
        this.isPlay = st === 'play';
        this.isOver = st === 'over';
    },

    // ---- oyun akışı ----
    startGame: function () {
        this.objs = [];
        this.items = [];
        this.score = 0;
        this.honey = 0;
        this.lane = 0;
        this.jumpT = 0;
        this.speed = 0.018;     // z / kare
        this.spawnIn = 20;      // ilk engele kadar kare
        this.frame = 0;
        this.message = '';
        this.layoutPlayer();
        this.setState('play');
        this.startLoop();
    },
    gameOver: function () {
        this.stopLoop();
        this.setState('over');
        if (this.score > this.best) {
            this.best = this.score;
            this.message = 'Yeni rekor!';
            this.saveBest();
        } else {
            this.message = 'Yakalandın!';
        }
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

    // ---- her kare ----
    tick: function () {
        this.frame++;

        // Zorluk: hız yavaşça artar
        if (this.speed < 0.045) {
            this.speed += 0.000012;
        }

        // Zıplama
        if (this.jumpT > 0) {
            this.jumpT--;
        }
        this.layoutPlayer();

        // Yeni nesne doğur
        this.spawnIn--;
        if (this.spawnIn <= 0) {
            this.spawn();
            var gap = Math.floor(0.55 / this.speed);
            this.spawnIn = gap + Math.floor(Math.random() * gap * 0.6);
        }

        // Nesneleri ilerlet, çarpışmaya bak
        var keep = [];
        var airborne = this.jumpT > 3 && this.jumpT < JUMP_FRAMES - 2;
        for (var i = 0; i < this.objs.length; i++) {
            var o = this.objs[i];
            o.z += this.speed;
            var near = o.z >= HIT_Z_MIN && o.z <= HIT_Z_MAX;
            if (near && !o.done) {
                if (o.type === 'honey' && o.lane === this.lane) {
                    o.done = true;
                    this.honey++;
                    this.score += 10;
                    continue;
                }
                if (o.type === 'rock' && o.lane === this.lane) {
                    this.gameOver();
                    return;
                }
                if (o.type === 'log' && !airborne) {
                    this.gameOver();
                    return;
                }
            }
            if (o.z < 1.15) {
                keep.push(o);
            }
        }
        this.objs = keep;

        // Mesafe puanı
        if (this.frame % 5 === 0) {
            this.score++;
        }

        this.buildMarks();
        this.buildTrees();
        this.buildItems();
    },

    // Rastgele nesne: kaya (şerit değiştir), devrik kütük (zıpla), bal (topla)
    spawn: function () {
        var r = Math.random();
        var lane = Math.floor(Math.random() * 3) - 1;
        if (r < 0.2 && this.frame > 120) {
            this.objs.push({ type: 'log', lane: 0, z: 0, done: false });
            return;
        }
        if (r < 0.75) {
            this.objs.push({ type: 'rock', lane: lane, z: 0, done: false });
            // bazen ikinci kaya, ama bir şerit hep boş kalsın
            if (this.frame > 300 && Math.random() < 0.35) {
                var other = lane === 1 ? -1 : lane + 1;
                this.objs.push({ type: 'rock', lane: other, z: 0, done: false });
            }
            return;
        }
        this.objs.push({ type: 'honey', lane: lane, z: 0, done: false });
    },

    // ---- çizim verisi ----
    layoutPlayer: function () {
        var lift = 0;
        if (this.jumpT > 0) {
            var t = (JUMP_FRAMES - this.jumpT) / JUMP_FRAMES; // 0..1
            lift = Math.round(4 * JUMP_HEIGHT * t * (1 - t));
        }
        this.playerX = Math.round(laneX(this.lane, 1) - 48);
        this.playerY = GROUND_Y - 106 - lift;
        this.shadowW = 64 - Math.round(lift / 3);
        this.shadowX = this.playerX + 48 - Math.round(this.shadowW / 2);

        // Koşma animasyonu: 4 karede bir adım değişir, havadayken zıplama karesi
        var src;
        if (lift > 0) {
            src = '/common/bear_jump.png';
        } else if (this.state === 'play' && Math.floor((this.frame || 0) / 4) % 2 === 1) {
            src = '/common/bear_run2.png';
        } else {
            src = '/common/bear_run1.png';
        }
        if (src !== this.bearSrc) {
            this.bearSrc = src;
        }
    },

    buildItems: function () {
        var out = [];
        // uzaktakiler önce çizilsin
        var sorted = this.objs.slice().sort(function (a, b) {
            return a.z - b.z;
        });
        for (var i = 0; i < sorted.length; i++) {
            var o = sorted[i];
            if (o.done) {
                continue;
            }
            var z = Math.min(o.z, 1.1);
            var cx = o.type === 'log' ? CX : laneX(o.lane, z);
            out.push(sprite(o.type, cx, yAt(z), scaleAt(z)));
        }
        this.items = out;
    },

    // Yol kenarında iki yanda akan çam ağaçları (derinlik ve hız hissi)
    buildTrees: function () {
        var out = [];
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
            var off = LANE_GAP * 2.25 * s;
            out.push(sprite('tree', CX - off, yAt(z), s));
            out.push(sprite('tree', CX + off, yAt(z), s));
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
