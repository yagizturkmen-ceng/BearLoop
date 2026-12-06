// BearLoop - Huawei Watch GT4 çizim ve platform katmanı
// Oyun mantığı logic/core.js içinde; bu dosya yalnızca zamanlayıcı, girişler,
// depolama, titreşim ve ekran bağlamalarıyla ilgilenir.
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';
import brightness from '@system.brightness';
import sensor from '@system.sensor';
import file from '@system.file';
import Core from '../../logic/core.js';
import Save from '../../logic/save.js';
import Slots from '../../logic/slots.js';

var FRAME_MS = 40;           // ~25 fps
// Kayıt iki yuvaya sırayla yazılır (logic/save.js); eski anahtarlar yedek olarak da tutulur
var SLOT = { a: 'internal://app/save_a.json', b: 'internal://app/save_b.json' };
var RUN_FILE = 'internal://app/run.json';   // yarım kalan koşu
var RUN_SAVE_FRAMES = 250;                  // koşu sırasında ~10 sn'de bir
var START_DELAY_MS = 60;
var BEST_KEY = 'bearloop_best';
var TOTAL_KEY = 'bearloop_honey_total';

function readText(uri, done) {
    try {
        file.readText({
            uri: uri,
            success: function (d) {
                done(d && d.text ? d.text : '');
            },
            fail: function () {
                done('');
            }
        });
    } catch (e) {
        done('');
    }
}
function writeText(uri, text) {
    try {
        file.writeText({ uri: uri, text: text, fail: function () {} });
    } catch (e) {
        // dosya yazılamazsa eski anahtarlardaki yedek kalır
    }
}

var WRIST_Z = 4;             // ekran yukarı bakmıyorsa (|z| < 4 m/s²) bilek inmiş sayılır
var WRIST_SAMPLES = 3;       // 'normal' aralıkta ~0.6 sn üst üste

// Koşu sırasında ekran kararmasın; menüde ve duraklatmada normale dön
function keepScreen(on) {
    try {
        brightness.setKeepScreenOn({ keepScreenOn: on });
    } catch (e) {
        // desteklenmiyorsa sessizce geç
    }
}

// Saat, tek sayfalı uygulamada sağa kaydırınca uygulamayı kapatır. Oyunda sağa kaydırma
// şerit değiştirdiği için bu yalnızca menüde açık kalır (koşu, duraklatma ve oyun sonunda kapalı).
function swipeExit(on) {
    try {
        if (typeof app.setSwipeToDismiss === 'function') {
            app.setSwipeToDismiss(!on);   // true: sağa kaydırınca çıkma
        }
    } catch (e) {
        // desteklenmiyorsa onSwipe içindeki menü kontrolü yeter
    }
}

function buzz() {
    try {
        vibrator.vibrate({ mode: 'short' });
    } catch (e) {
        // titreşim desteklenmiyorsa sessizce geç
    }
}

// Sabit görsel yuvaları: i0..i11 (nesneler), t0..t5 (ağaçlar), m0..m7 (yol izleri)
function slotData(data) {
    var k;
    for (k = 0; k < Core.C.ITEM_SLOTS; k++) {
        data['i' + k] = { on: false, src: '/common/rock_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    for (k = 0; k < Core.C.TREE_SLOTS; k++) {
        data['t' + k] = { on: false, src: '/common/tree_a_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    for (k = 0; k < Core.C.MARK_SLOTS; k++) {
        data['m' + k] = { on: false, x: 0, y: 0, w: 2, h: 3 };
    }
    return data;
}

// Öğretici ipuçları (çekirdek yalnızca anahtar verir)
var TIPS = {
    left: 'Sola kaydır',
    jump: 'Dokun: zıpla',
    slide: 'Aşağı kaydır: kay',
    hold: 'Uzun bas: duraklat',
    ready: 'Hazırsın, koş!'
};

// Bir yuvayı yalnızca değişen alanlarıyla güncelle
function put(sl, it) {
    if (it.src !== undefined && sl.src !== it.src) {
        sl.src = it.src;
    }
    if (sl.x !== it.x) {
        sl.x = it.x;
    }
    if (sl.y !== it.y) {
        sl.y = it.y;
    }
    if (sl.w !== it.w) {
        sl.w = it.w;
    }
    if (sl.h !== it.h) {
        sl.h = it.h;
    }
    if (!sl.on) {
        sl.on = true;
    }
}

export default {
    data: slotData({
        state: 'menu',
        isMenu: true,
        isPlay: false,
        isPause: false,
        isOver: false,
        score: 0,
        best: 0,
        honey: 0,
        totalHoney: 0,
        runHoney: 0,
        canRevive: false,
        message: '',
        bgSrc: '/common/bg_a.png',
        bearSrc: '/common/bear_run1.png',
        playerX: 195,
        playerY: 268,
        bearW: 76,
        bearH: 112,
        shadowX: 198,
        shadowW: 70,
        showBees: false,
        beesSrc: '/common/bees_0.png',
        beesX: 158,
        beesY: 376,
        hasShield: false,
        hasMagnet: false,
        hasX2: false,
        hasRun: false,
        noRun: true,
        showCount: false,
        countSrc: '/common/count_3.png',
        showTip: false,
        tipText: ''
    }),

    onInit: function () {
        this.timer = null;
        this.startTimer = null;
        this.itemPool = Slots.create(Core.C.ITEM_SLOTS);
        this.treePool = Slots.create(Core.C.TREE_SLOTS);
        this.slotTmp = [];
        this.ignoreTapUntil = 0;
        this.game = Core.newGame();
        this.loadSaved();
        this.render();
    },
    onShow: function () {
        swipeExit(this.state === 'menu');
    },
    onHide: function () {
        this.pause();
        swipeExit(true);
    },
    onDestroy: function () {
        swipeExit(true);
        this.cancelStart();
        this.saveRun();
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
    },

    // ---------------- kayıt ----------------
    loadSaved: function () {
        var self = this;
        this.save = Save.defaults();
        readText(SLOT.a, function (ta) {
            readText(SLOT.b, function (tb) {
                if (ta || tb) {
                    self.applySave(Save.pick(ta, tb));
                } else {
                    self.loadLegacy();
                }
            });
        });
        readText(RUN_FILE, function (t) {
            self.runText = Core.restore(t) ? t : '';
            self.setRun(!!self.runText);
        });
    },
    // İlk sürümün ayrı anahtarlarından taşı
    loadLegacy: function () {
        var self = this;
        storage.get({
            key: BEST_KEY,
            default: '0',
            success: function (best) {
                storage.get({
                    key: TOTAL_KEY,
                    default: '0',
                    success: function (honey) {
                        self.applySave(Save.fromLegacy(best, honey));
                        self.saveAll();
                    }
                });
            }
        });
    },
    applySave: function (sv) {
        this.save = sv;
        this.best = sv.best;
        this.totalHoney = sv.honey;
    },
    saveAll: function () {
        this.save.best = this.best;
        this.save.honey = this.totalHoney;
        var w = Save.next(this.save);
        writeText(SLOT[w.slot], w.text);
        storage.set({ key: BEST_KEY, value: String(this.best) });
        storage.set({ key: TOTAL_KEY, value: String(this.totalHoney) });
    },
    // Yarım kalan koşu: duraklatınca, kapanırken ve koşu sırasında arada bir
    saveRun: function () {
        if ((this.state === 'play' || this.state === 'pause') && !this.game.over) {
            writeText(RUN_FILE, Core.snapshot(this.game));
        }
    },
    clearRun: function () {
        this.runText = '';
        this.setRun(false);
        writeText(RUN_FILE, '');
    },
    setRun: function (on) {
        this.hasRun = on;
        this.noRun = !on;
    },

    // ---------------- girişler ----------------
    onTap: function () {
        if (Date.now() < this.ignoreTapUntil) {
            return;
        }
        if (this.state === 'play') {
            this.send('jump');
        } else if (this.state === 'pause') {
            this.resume();
        } else {
            this.queueStart();
        }
    },
    // Menüde ve oyun sonunda yeni koşu biraz bekletilir: aynı dokunuş bir düğmeye
    // (devam et) denk geldiyse düğme bunu iptal eder, olay sırası ne olursa olsun.
    queueStart: function () {
        var self = this;
        this.cancelStart();
        this.startTimer = setTimeout(function () {
            self.startTimer = null;
            self.startGame();
        }, START_DELAY_MS);
    },
    cancelStart: function () {
        if (this.startTimer) {
            clearTimeout(this.startTimer);
            this.startTimer = null;
        }
    },
    // Menüde: kapanmadan önceki koşuya 3-2-1 ile dön
    onContinue: function () {
        if (this.state !== 'menu' || !this.runText) {
            return;
        }
        this.cancelStart();
        this.ignoreTapUntil = Date.now() + 400;
        var g = Core.restore(this.runText);
        if (!g) {
            this.clearRun();
            return;
        }
        this.game = g;
        this.message = '';
        this.play();
    },
    // Menüde: öğreticiyi yeniden oyna
    onTutorial: function () {
        if (this.state !== 'menu') {
            return;
        }
        this.cancelStart();
        this.ignoreTapUntil = Date.now() + 400;
        this.clearRun();
        this.game = Core.newGame({ tutorial: true });
        this.message = '';
        this.play();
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
            this.send('left');
        } else if (d === 'right') {
            this.send('right');
        } else if (d === 'up') {
            this.send('jump');
        } else if (d === 'down') {
            this.send('slide');
        }
    },
    onLongPress: function () {
        if (this.state === 'play') {
            this.send('hold');   // öğreticinin son adımı uzun basmayı öğretir
        }
        this.pause();
    },
    onRevive: function () {
        if (this.state !== 'over' || !this.canRevive) {
            return;
        }
        this.cancelStart();
        this.ignoreTapUntil = Date.now() + 400;
        if (!Core.revive(this.game)) {
            return;
        }
        this.totalHoney -= Core.C.REVIVE_COST;
        this.saveAll();
        this.play();          // çekirdek devamda 3-2-1 sayar
    },
    send: function (action) {
        this.handle(Core.input(this.game, action));
    },

    // ---------------- akış ----------------
    setState: function (st) {
        if (st !== this.state) {
            swipeExit(st === 'menu');
        }
        this.state = st;
        this.isMenu = st === 'menu';
        this.isPlay = st === 'play';
        this.isPause = st === 'pause';
        this.isOver = st === 'over';
    },
    startGame: function () {
        this.clearRun();
        this.game = Core.newGame({ tutorial: !this.save.tut });
        this.message = '';
        this.play();
    },
    play: function () {
        this.setState('play');
        this.render();
        keepScreen(true);
        this.startWrist();
        this.startLoop();
    },
    // Uzun basınca, bilek inince ya da uygulama arka plana geçince
    pause: function () {
        if (this.state !== 'play') {
            return;
        }
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
        this.setState('pause');
        this.saveRun();
    },
    // Dokununca 3-2-1 geri sayımla devam
    resume: function () {
        Core.countdown(this.game);
        this.play();
    },

    // ---------------- bilek indirme algılama ----------------
    startWrist: function () {
        var self = this;
        this.lowSamples = 0;
        try {
            sensor.subscribeAccelerometer({
                interval: 'normal',
                success: function (d) {
                    if (Math.abs(d.z) < WRIST_Z) {
                        self.lowSamples++;
                        if (self.lowSamples >= WRIST_SAMPLES) {
                            self.pause();
                        }
                    } else {
                        self.lowSamples = 0;
                    }
                },
                fail: function () {}
            });
        } catch (e) {
            // ivmeölçer yoksa yalnızca uzun basma ve arka plan duraklatır
        }
    },
    stopWrist: function () {
        try {
            sensor.unsubscribeAccelerometer();
        } catch (e) {
            // abone değilse sorun değil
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
    tick: function () {
        this.handle(Core.step(this.game));
        if (this.state === 'play' && this.game.frame % RUN_SAVE_FRAMES === 0 && this.game.count === 0) {
            this.saveRun();
        }
        this.render();
    },

    // Çekirdekten gelen olaylar: titreşim ve oyun sonu
    handle: function (events) {
        for (var i = 0; i < events.length; i++) {
            var e = events[i];
            if (e === 'stumble' || e === 'shieldBreak' || e === 'power' || e === 'tip') {
                buzz();
            } else if (e === 'tutDone') {
                this.save.tut = 1;
                this.saveAll();
            } else if (e === 'gameover') {
                this.finish();
            }
        }
    },
    finish: function () {
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
        this.clearRun();
        buzz();
        var g = this.game;
        this.runHoney = g.honey;
        this.totalHoney += g.honey;
        g.honey = 0;
        if (g.score > this.best) {
            this.best = g.score;
            this.message = 'Yeni rekor!';
        } else {
            this.message = g.overReason === 'bees' ? 'Arılar yakaladı!' : 'Çarptın!';
        }
        this.save.runs = (this.save.runs || 0) + 1;
        this.saveAll();
        this.canRevive = !g.revived && this.totalHoney >= Core.C.REVIVE_COST;
        this.setState('over');
        this.render();
    },

    // Nesneleri sabit yuvalara yerleştir; boş kalan yuvalar gizlenir
    fill: function (prefix, pool, list) {
        var ids = [];
        var i;
        for (i = 0; i < list.length; i++) {
            ids.push(list[i].id);
        }
        var at = Slots.assign(pool, ids);
        var tmp = this.slotTmp;
        for (i = 0; i < pool.n; i++) {
            tmp[i] = null;
        }
        for (i = 0; i < at.length; i++) {
            tmp[at[i]] = list[i];
        }
        for (i = 0; i < pool.n; i++) {
            var sl = this[prefix + i];
            if (tmp[i]) {
                put(sl, tmp[i]);
            } else if (sl.on) {
                sl.on = false;
            }
        }
    },

    // Çekirdeğin çizim modelini ekran bağlamalarına aktar
    render: function () {
        var v = Core.view(this.game);
        if (v.bg !== this.bgSrc) {
            this.bgSrc = v.bg;
        }
        if (v.bear.src !== this.bearSrc) {
            this.bearSrc = v.bear.src;
        }
        this.playerX = v.bear.x;
        this.playerY = v.bear.y;
        this.bearW = v.bear.w;
        this.bearH = v.bear.h;
        this.shadowX = v.shadow.x;
        this.shadowW = v.shadow.w;
        this.showBees = v.bees.show;
        if (v.bees.show) {
            this.beesSrc = v.bees.src;
            this.beesX = v.bees.x;
            this.beesY = v.bees.y;
        }
        this.fill('i', this.itemPool, v.items);
        this.fill('t', this.treePool, v.trees);
        for (var m = 0; m < Core.C.MARK_SLOTS; m++) {
            if (m < v.marks.length) {
                put(this['m' + m], v.marks[m]);
            } else if (this['m' + m].on) {
                this['m' + m].on = false;
            }
        }
        this.score = v.hud.score;
        this.honey = v.hud.honey;
        this.hasShield = v.hud.shield;
        this.hasMagnet = v.hud.magnet;
        this.hasX2 = v.hud.x2;
        this.showTip = v.hud.tip !== '';
        if (this.showTip && this.tipText !== TIPS[v.hud.tip]) {
            this.tipText = TIPS[v.hud.tip];
        }
        this.showCount = v.hud.count > 0;
        if (this.showCount) {
            this.countSrc = '/common/count_' + v.hud.count + '.png';
        }
    }
};
