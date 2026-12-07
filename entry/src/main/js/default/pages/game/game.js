// BearLoop - koşu sayfası (oyun + duraklatma). Menü, kayıt ve oyun sonu hesapları
// pages/index'te; saatin 48 KB sayfa sınırı yüzünden iki sayfa dosyayla konuşur:
//   go.json  (menü -> oyun): { set: {vib, wrist, lang}, mode: 'new'|'resume'|'revive', opts, snap }
//   res.json (oyun -> menü): koşunun sonucu, devam için bitmiş koşunun anlık görüntüsü
import vibrator from '@system.vibrator';
import app from '@system.app';
import brightness from '@system.brightness';
import sensor from '@system.sensor';
import file from '@system.file';
import battery from '@system.battery';
import router from '@system.router';
import Core from '../../logic/core.js';
import Slots from '../../logic/slots.js';
import Power from '../../logic/power.js';
import Ui from '../../logic/uiplay.js';

// Oyun durumu sayfa nesnesinde değil modülde: saat this'e atanan nesneleri izlemeye alıp bozabiliyor
var G = null;
var N_ITEM = 8, N_U = 18;
var FRAME_MS = 40;
var GO_FILE = 'internal://app/go.json';
var RES_FILE = 'internal://app/res.json';
var RUN_FILE = 'internal://app/run.json';
var RUN_SAVE_FRAMES = 250;
var WRIST_Z = 4, WRIST_SAMPLES = 3, FLICK_G = 17, FLICK_GAP = 450;

function readText(uri, done) {
    try {
        file.readText({ uri: uri, success: function (d) { done(d && d.text ? d.text : ''); }, fail: function () { done(''); } });
    } catch (e) {
        done('');
    }
}
function writeText(uri, text, done) {
    var called = false;
    function fin() {
        if (!called) {
            called = true;
            if (done) {
                done();
            }
        }
    }
    try {
        file.writeText({ uri: uri, text: text, success: fin, fail: fin });
    } catch (e) {
        fin();
    }
}
function keepScreen(on) {
    try {
        brightness.setKeepScreenOn({ keepScreenOn: on });
    } catch (e) {
        // yoksa geç
    }
}
function swipeOff() {
    try {
        if (typeof app.setSwipeToDismiss === 'function') {
            app.setSwipeToDismiss(true);   // patron seçimi: geri tuşu / sağa kaydırma çıkar (koşu kaydedilir)
        }
    } catch (e) {
        // yoksa geç
    }
}
var BUZZ = { tap: [0], go: [0, 110], stumble: [0, 120] };
function buzzOnce() {
    try {
        vibrator.vibrate({ mode: 'short' });
    } catch (e) {
        // yoksa geç
    }
}
function buzz(vib, kind) {
    var at = BUZZ[kind];
    if (vib === 'off' || (vib === 'soft' && kind !== 'stumble')) {
        return;
    }
    for (var i = 0; i < at.length; i++) {
        if (at[i] === 0) {
            buzzOnce();
        } else {
            setTimeout(buzzOnce, at[i]);
        }
    }
}
function slotData(data) {
    var k;
    for (k = 0; k < N_ITEM; k++) {
        data['i' + k] = { on: false, src: '/common/rock_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    for (k = 0; k < N_U; k++) {
        data['u' + k] = { on: false, src: '/common/t/hud_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    return data;
}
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
        showSmall: false,
        bgSrc: '/common/bg_a.png',
        bearSrc: '/common/bear_r0.png',
        playerX: 195,
        playerY: 268,
        bearW: 76,
        bearH: 112,
        showBees: false,
        beesSrc: '/common/bees_0.png',
        beesX: 158,
        beesY: 376,
        hasShield: false,
        hasMagnet: false,
        hasX2: false,
        showCount: false,
        countSrc: '/common/count_3.png'
    }),

    onInit: function () {
        var self = this;
        this.state = 'load';
        this.timer = null;
        this.itemPool = Slots.create(N_ITEM);
        this.slotTmp = [];
        this.set = { vib: 'on', wrist: false, lang: 'tr' };
        this.lowPower = false;
        this.ticks = 0;
        this.tut = 0;
        G = Core.newGame();
        swipeOff();
        readText(GO_FILE, function (t) {
            self.begin(t);
        });
    },
    onHide: function () {
        this.pause();
    },
    onDestroy: function () {
        this.saveRun();
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
    },

    begin: function (text) {
        var go = null;
        try {
            go = JSON.parse(text);
        } catch (e) {
            go = null;
        }
        if (!go) {
            go = { mode: 'new', opts: {} };
        }
        if (go.set) {
            this.set = go.set;
        }
        var g = null;
        if (go.mode === 'resume' || go.mode === 'revive') {
            g = Core.restore(go.snap || '');
            if (g && go.mode === 'revive') {
                g.over = true;
                if (!Core.revive(g)) {
                    g = null;
                }
            }
        }
        if (!g) {
            g = Core.newGame(go.opts || {});
        }
        G = g;
        this.play();
    },
    saveRun: function () {
        if ((this.state === 'play' || this.state === 'pause') && !G.over) {
            writeText(RUN_FILE, Core.snapshot(G));
        }
    },

    // dokunulan yerin x'i (sağ yarı: sağa şerit, sol yarı: zıpla)
    onTouch: function (e) {
        var t = e && e.touches && e.touches[0];
        this.tx = t ? t.globalX : -1;
    },
    onTap: function () {
        if (this.state === 'play') {
            this.send(this.tx > 233 ? 'right' : 'jump');
        } else if (this.state === 'pause') {
            this.resume();
        }
    },
    onSwipe: function (e) {
        var d = e.direction;
        if (d === 'right') {
            // patron seçimi: sağa kaydırma uygulamadan çıkar (sistem bunu kendisi yapmıyor)
            this.saveRun();
            this.state = 'done';
            setTimeout(function () {
                app.terminate();
            }, 150);
            return;
        }
        if (this.state !== 'play') {
            return;
        }
        this.send(d === 'up' ? 'jump' : (d === 'down' ? 'slide' : d));
    },
    onLongPress: function () {
        if (this.state === 'play') {
            this.send('hold');
        }
        this.pause();
    },
    send: function (action) {
        try {
            this.handle(Core.input(G, action));
        } catch (e) {
            this.logErr('input', e);
        }
    },

    setState: function (st) {
        this.state = st;
        this.showSmall = st === 'pause';
        this.renderUi();
    },
    play: function () {
        this.setState('play');
        this.draw();
        keepScreen(true);
        this.startWrist();
        this.startLoop();
    },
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
    resume: function () {
        Core.countdown(G);
        this.play();
    },

    startWrist: function () {
        var self = this;
        this.lowSamples = 0;
        this.lastFlick = 0;
        var flick = !!this.set.wrist;
        try {
            sensor.subscribeAccelerometer({
                interval: flick ? 'game' : 'normal',
                success: function (d) {
                    if (flick && self.state === 'play') {
                        var g2 = d.x * d.x + d.y * d.y + d.z * d.z;
                        var now = Date.now();
                        if (g2 > FLICK_G * FLICK_G && now - self.lastFlick > FLICK_GAP) {
                            self.lastFlick = now;
                            self.send('jump');
                        }
                    }
                    if (Math.abs(d.z) < WRIST_Z) {
                        self.lowSamples++;
                        if (self.lowSamples >= (flick ? WRIST_SAMPLES * 10 : WRIST_SAMPLES)) {
                            self.pause();
                        }
                    } else {
                        self.lowSamples = 0;
                    }
                },
                fail: function () {}
            });
        } catch (e) {
            // ivmeölçer yok
        }
    },
    stopWrist: function () {
        try {
            sensor.unsubscribeAccelerometer();
        } catch (e) {
            // sorun değil
        }
    },
    checkBattery: function () {
        var self = this;
        try {
            battery.getStatus({ success: function (data) { self.lowPower = Power.isLow(data); } });
        } catch (e) {
            this.lowPower = false;
        }
    },
    vibMode: function () {
        return Power.vib(this.set.vib, this.lowPower);
    },
    startLoop: function () {
        var self = this;
        this.stopLoop();
        this.checkBattery();
        this.timer = setInterval(function () {
            self.tick();
        }, FRAME_MS);
    },
    stopLoop: function () {
        this.last = 0;
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
    },
    // Oyun hızı gerçek zamana bağlı: saat bir kareyi 40 ms'de çizemezse mantık adımları
    // yetişmek için arka arkaya çalışır (en fazla 3), ekran bir kez çizilir.
    tick: function () {
        var now = Date.now();
        if (!this.last) {
            this.last = now;
            this.acc = FRAME_MS;
        }
        this.acc += now - this.last;
        this.last = now;
        var n = 0;
        while (this.acc >= FRAME_MS && n < 3 && this.state === 'play') {
            this.acc -= FRAME_MS;
            n++;
            var t1 = Date.now();
            try {
                this.handle(Core.step(G));
            } catch (e) {
                this.logErr('step', e);
            }
            this.stepMs = (this.stepMs || 0) + Date.now() - t1;
            if (this.state === 'play' && G.frame % RUN_SAVE_FRAMES === 0 && G.count === 0) {
                this.saveRun();
            }
        }
        if (this.acc > FRAME_MS) {
            this.acc = 0;     // çok geride kaldıysa yetişmeye çalışma
        }
        if (n > 0 && this.state === 'play' && Power.shouldRender(this.ticks++, this.lowPower)) {
            var t0 = Date.now();
            try {
                this.draw();
            } catch (e2) {
                this.logErr('render', e2);
            }
            this.drawMs = (this.drawMs || 0) + Date.now() - t0;
            this.fpsN = (this.fpsN || 0) + 1;
        }
        if (!this.fpsT) {
            this.fpsT = now;
        } else if (now - this.fpsT >= 5000) {
            console.info('BearLoop fps ' + Math.round(this.fpsN * 1000 / (now - this.fpsT)) + ' draw ' + Math.round(this.drawMs / (this.fpsN || 1)) + 'ms step ' + Math.round(this.stepMs / (this.fpsN || 1)) + 'ms');
            this.fpsT = now;
            this.fpsN = 0;
            this.drawMs = 0;
            this.stepMs = 0;
        }
    },
    // Saatte hata yerini log'da görmek için (her yer için bir kez)
    logErr: function (where, e) {
        this.errSeen = this.errSeen || {};
        if (!this.errSeen[where]) {
            this.errSeen[where] = 1;
            console.error('BearLoop ' + where + ': ' + e);
        }
    },
    handle: function (events) {
        for (var i = 0; i < events.length; i++) {
            var e = events[i];
            if (e === 'stumble') {
                buzz(this.vibMode(), 'stumble');
            } else if (e === 'shieldBreak' || e === 'power' || e === 'tip' || e === 'tick' || e === 'close' || e === 'mini') {
                buzz(this.vibMode(), 'tap');
            } else if (e === 'go') {
                buzz(this.vibMode(), 'go');
            } else if (e === 'tutDone') {
                this.tut = 1;
            } else if (e === 'gameover') {
                this.finish();
                return;
            }
        }
    },
    // Koşu bitti: sonucu menüye yaz, menü sayfasına dön (rekor, görevler, kayıt orada)
    finish: function () {
        if (this.state === 'done') {
            return;
        }
        this.stopLoop();
        this.stopWrist();
        keepScreen(false);
        this.state = 'done';
        var g = G;
        var hv = g.honey;
        g.honey = 0;          // bal menüde toplama eklenir; devamda yeniden sayılmasın
        g.over = false;
        var snap = g.revived || g.chal ? '' : Core.snapshot(g);   // devam için
        g.over = true;
        g.honey = hv;
        var res = { score: g.score, honey: hv, nJump: g.nJump, nSlide: g.nSlide, nPower: g.nPower, nClose: g.nClose,
            chal: !!g.chal, overReason: g.overReason, revived: !!g.revived, gold: !!g.gold, tut: this.tut, snap: snap };
        writeText(RUN_FILE, '', function () {
            writeText(RES_FILE, JSON.stringify(res), function () {
                router.replace({ uri: 'pages/index/index' });
            });
        });
    },

    fillSlots: function (prefix, pool, list) {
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
    // 'render' adı saatin çerçevesinde ayrılmış (çağrılınca "Expected a function"), bu yüzden draw
    draw: function () {
        var v = Core.view(G);
        if (v.bg !== this.bgSrc) {
            this.bgSrc = v.bg;
        }
        // koşu karesi her 2 çizimde bir değişir (her yeni görsel saatte PNG çözümü demek)
        this.nDraw = (this.nDraw || 0) + 1;
        if (v.bear.src !== this.bearSrc && (this.nDraw % 2 === 0 || v.bear.src.indexOf('_r') < 0)) {
            this.bearSrc = v.bear.src;
        }
        if (this.playerX !== v.bear.x) {
            this.playerX = v.bear.x;
        }
        if (this.playerY !== v.bear.y) {
            this.playerY = v.bear.y;
        }
        if (this.bearW !== v.bear.w) {
            this.bearW = v.bear.w;
        }
        if (this.bearH !== v.bear.h) {
            this.bearH = v.bear.h;
        }
        if (this.showBees !== v.bees.show) {
            this.showBees = v.bees.show;
        }
        if (v.bees.show) {
            this.beesSrc = v.bees.src;
            this.beesX = v.bees.x;
            this.beesY = v.bees.y;
        }
        this.fillSlots('i', this.itemPool, v.items);
        this.hud = v.hud;
        if (this.hasShield !== v.hud.shield) {
            this.hasShield = v.hud.shield;
        }
        if (this.hasMagnet !== v.hud.magnet) {
            this.hasMagnet = v.hud.magnet;
        }
        if (this.hasX2 !== v.hud.x2) {
            this.hasX2 = v.hud.x2;
        }
        if (this.showCount !== v.hud.count > 0) {
            this.showCount = v.hud.count > 0;
        }
        var cs = '/common/count_' + v.hud.count + '.png';
        if (this.showCount && this.countSrc !== cs) {
            this.countSrc = cs;
        }
        this.renderUi();
    },
    renderUi: function () {
        var h = this.hud || { score: 0, honey: 0, tip: '' };
        // skor rakamları her 3 çizimde bir yenilenir
        if (this.nDraw % 3 === 0 || this.state !== 'play' || this.shownScore === undefined) {
            this.shownScore = G.score;
        }
        var sig = this.state + '|' + this.shownScore + '|' + h.honey + '|' + h.tip + '|' + h.note + '|' + !!h.close + '|' +
            JSON.stringify(h.mini || 0) + '|' + h.left + '|' + h.ltr;
        if (sig === this.uiSig) {
            return;
        }
        this.uiSig = sig;
        var lay = Ui.layout({ screen: this.state === 'pause' ? 'pause' : 'play', lang: this.set.lang, score: this.shownScore,
            honey: h.honey, tip: h.tip, note: h.note, close: !!h.close, mini: h.mini,
            left: h.left === undefined ? -1 : h.left, ltr: h.ltr });
        for (var i = 0; i < N_U; i++) {
            if (i < lay.sprites.length) {
                put(this['u' + i], lay.sprites[i]);
            } else if (this['u' + i].on) {
                this['u' + i].on = false;
            }
        }
    }
};
