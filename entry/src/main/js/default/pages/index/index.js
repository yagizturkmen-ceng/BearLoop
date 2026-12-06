// Bearloop - Huawei Watch GT4 çizim ve platform katmanı
// Oyun mantığı logic/core.js içinde; bu dosya yalnızca zamanlayıcı, girişler,
// depolama, titreşim ve ekran bağlamalarıyla ilgilenir.
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';
import Core from '../../logic/core.js';

var FRAME_MS = 40;           // ~25 fps
var BEST_KEY = 'bearloop_best';
var TOTAL_KEY = 'bearloop_honey_total';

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
        marks: []
    },

    onInit: function () {
        this.timer = null;
        this.ignoreTapUntil = 0;
        this.game = Core.newGame();
        this.loadSaved();
        this.render();
    },
    onDestroy: function () {
        this.stopLoop();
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
        if (this.state === 'play') {
            this.stopLoop();
            this.setState('pause');
        }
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
        this.setState('play');
        this.startLoop();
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
        this.setState('play');
        this.render();
        this.startLoop();
    },
    resume: function () {
        this.setState('play');
        this.startLoop();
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
    }
};
