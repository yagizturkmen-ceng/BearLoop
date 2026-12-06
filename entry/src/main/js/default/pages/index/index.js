// BearLoop - Huawei Watch GT4 çizim ve platform katmanı
// Oyun mantığı logic/core.js içinde; bu dosya yalnızca zamanlayıcı, girişler,
// depolama, titreşim ve ekran bağlamalarıyla ilgilenir.
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';
import brightness from '@system.brightness';
import sensor from '@system.sensor';
import Core from '../../logic/core.js';

var FRAME_MS = 40;           // ~25 fps
var BEST_KEY = 'bearloop_best';
var TOTAL_KEY = 'bearloop_honey_total';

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
        items: [],
        trees: [],
        marks: [],
        showCount: false,
        countSrc: '/common/count_3.png'
    },

    onInit: function () {
        this.timer = null;
        this.ignoreTapUntil = 0;
        this.game = Core.newGame();
        this.loadSaved();
        this.render();
    },
    onHide: function () {
        this.pause();
    },
    onDestroy: function () {
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
    },

    // ---------------- kayıt ----------------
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
            this.send('jump');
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
        this.pause();
    },
    onRevive: function () {
        if (this.state !== 'over' || !this.canRevive) {
            return;
        }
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
        this.state = st;
        this.isMenu = st === 'menu';
        this.isPlay = st === 'play';
        this.isPause = st === 'pause';
        this.isOver = st === 'over';
    },
    startGame: function () {
        this.game = Core.newGame();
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
        this.render();
    },

    // Çekirdekten gelen olaylar: titreşim ve oyun sonu
    handle: function (events) {
        for (var i = 0; i < events.length; i++) {
            var e = events[i];
            if (e === 'stumble' || e === 'shieldBreak' || e === 'power') {
                buzz();
            } else if (e === 'gameover') {
                this.finish();
            }
        }
    },
    finish: function () {
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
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
        this.saveAll();
        this.canRevive = !g.revived && this.totalHoney >= Core.C.REVIVE_COST;
        this.setState('over');
        this.render();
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
        this.items = v.items;
        this.trees = v.trees;
        this.marks = v.marks;
        this.score = v.hud.score;
        this.honey = v.hud.honey;
        this.hasShield = v.hud.shield;
        this.hasMagnet = v.hud.magnet;
        this.hasX2 = v.hud.x2;
        this.showCount = v.hud.count > 0;
        if (this.showCount) {
            this.countSrc = '/common/count_' + v.hud.count + '.png';
        }
    }
};
