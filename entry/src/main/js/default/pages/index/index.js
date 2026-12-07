// BearLoop - Huawei Watch GT4 çizim ve platform katmanı
// Oyun mantığı logic/core.js içinde; bu dosya yalnızca zamanlayıcı, girişler,
// depolama, titreşim ve ekran bağlamalarıyla ilgilenir.
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';
import brightness from '@system.brightness';
import sensor from '@system.sensor';
import file from '@system.file';
import configuration from '@system.configuration';
import battery from '@system.battery';
var audio = null;   // GT4'ün lite SDK'sında @system.audio yok (derleyici modülü bulamıyor): ses kapalı
// Oyun modülleri app.js'te yüklenir (sayfa boyut sınırı); onInit'te this.$app.$def.L'den alınır
var Core, Save, Slots, Ui, Tasks, Outfits, Power, Progress, Perf, Steps, Meta, Sound;
function useLib(L) {
    Core = L.Core; Save = L.Save; Slots = L.Slots; Ui = L.Ui; Tasks = L.Tasks; Outfits = L.Outfits;
    Power = L.Power; Progress = L.Progress; Perf = L.Perf; Steps = L.Steps; Meta = L.Meta; Sound = L.Sound;
}
// Yuva sayıları: logic/core.js (ITEM/TREE/MARK_SLOTS) ve logic/ui.js (PILL_SLOTS) ile aynı olmalı
var N_ITEM = 12, N_TREE = 6, N_MARK = 8, N_PILL = 8;
var N_UFIX = 18;   // ilk 18 arayüz görseli sabit yuvada (koşu ekranı), kalanı 'ul' listesinde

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
var FLICK_G = 17;            // bilekle zıplama: ivme büyüklüğü bunu aşınca (yerçekimi ~9.8)
var FLICK_GAP = 450;         // iki bilek zıplaması arası en az ms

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

// vib: on | soft (yalnız tökezleme ve oyun sonu) | off
// Titreşim desenleri: kısa vuruşların başlama zamanları (ms). Saat yalnız 'short' ve
// 'long' (1 sn) biliyor; desenler kısa vuruşlarla yapılır. important: Hafif ayarda da çalar.
var BUZZ = {
    tap: { at: [0], important: false },                  // güç, kalkan, ipucu, 3-2 sayımı
    go: { at: [0, 110], important: false },              // geri sayım bitti
    stumble: { at: [0, 120], important: true },          // tökezleme: arılar geliyor
    over: { at: [0, 140, 280], important: true },        // çarptın
    best: { at: [0, 120, 400, 520, 640], important: true }, // yeni rekor
    setting: { at: [0], important: true }                // ayarda deneme
};
function buzzOnce() {
    try {
        vibrator.vibrate({ mode: 'short' });
    } catch (e) {
        // titreşim desteklenmiyorsa sessizce geç
    }
}
function buzz(vib, kind) {
    var b = BUZZ[kind] || BUZZ.tap;
    if (vib === 'off' || (vib === 'soft' && !b.important)) {
        return;
    }
    for (var i = 0; i < b.at.length; i++) {
        if (b.at[i] === 0) {
            buzzOnce();
        } else {
            setTimeout(buzzOnce, b.at[i]);
        }
    }
}

// Sabit görsel yuvaları: i0..i11 (nesneler), t0..t5 (ağaçlar), m0..m7 (yol izleri)
function slotData(data) {
    var k;
    for (k = 0; k < N_ITEM; k++) {
        data['i' + k] = { on: false, src: '/common/rock_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    for (k = 0; k < N_TREE; k++) {
        data['t' + k] = { on: false, src: '/common/tree_a_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    for (k = 0; k < N_MARK; k++) {
        data['m' + k] = { on: false, x: 0, y: 0, w: 2, h: 3 };
    }
    for (k = 0; k < N_UFIX; k++) {
        data['u' + k] = { on: false, src: '/common/t/hud_0.png', x: 0, y: 0, w: 4, h: 4 };
    }
    data.ul = [];
    for (k = 0; k < N_PILL; k++) {
        data['p' + k] = { on: false, x: 0, y: 0, w: 4, h: 4 };
    }
    return data;
}

// Saatin dili: ayarda seçilmemişse sistem diline göre
function systemLang() {
    try {
        var l = configuration.getLocale();
        return l && l.language && l.language.indexOf('tr') === 0 ? 'tr' : 'en';
    } catch (e) {
        return 'tr';
    }
}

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
        showPanel: true,
        showSmall: false,
        best: 0,
        totalHoney: 0,
        runHoney: 0,
        canRevive: false,
        message: '',
        bgSrc: '/common/bg_a.png',
        bearSrc: '/common/bear_r0.png',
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
        countSrc: '/common/count_3.png'
    }),

    onInit: function () {
        useLib(this.$app.$def.L);
        this.timer = null;
        this.startTimer = null;
        this.itemPool = Slots.create(Core.C.ITEM_SLOTS);
        this.treePool = Slots.create(Core.C.TREE_SLOTS);
        this.slotTmp = [];
        this.pillAct = [];
        this.shopIdx = 0;
        this.shopTab = 'outfit';
        this.themeSel = 'a';
        this.achSel = 0;
        this.taskHoney = 0;
        this.lang = 'tr';
        this.ignoreTapUntil = 0;
        this.lowPower = false;
        this.ticks = 0;
        this.perf = Perf.create(FRAME_MS);
        try {
            this.snd = Sound.create(audio);
        } catch (e) {
            this.snd = Sound.create(null);   // ses arayüzü yok: sessiz
        }
        this.perfLow = false;
        this.stepHoney = 0;
        this.hiveHoney = 0;
        this.lvlUp = 0;
        this.seasonGot = 0;
        this.overBest = undefined;
        this.game = Core.newGame();
        this.loadSaved();
        if (this.save && this.game.score === 0) {
            this.game.biome = this.save.settings.theme;   // menünün arkasında seçili sahne
        }
        this.render();
    },
    onShow: function () {
        swipeExit(this.state === 'menu');
        if (this.save) {
            Meta.hiveStart(this.save, Date.now());
        }
        this.readSteps();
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
        this.lang = sv.settings.lang || systemLang();
        this.renderUi();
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
        this.renderUi();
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
        } else if (this.state !== 'settings') {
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
    // Düğmeler: yerleşim her ekranda hangi düğmenin ne yaptığını söyler (logic/ui.js)
    onP0: function () {
        this.onPill(0);
    },
    onP1: function () {
        this.onPill(1);
    },
    onP2: function () {
        this.onPill(2);
    },
    onP3: function () {
        this.onPill(3);
    },
    onP4: function () {
        this.onPill(4);
    },
    onP5: function () {
        this.onPill(5);
    },
    onP6: function () {
        this.onPill(6);
    },
    onP7: function () {
        this.onPill(7);
    },
    onPill: function (i) {
        var act = this.pillAct[i];
        this.cancelStart();
        this.ignoreTapUntil = Date.now() + 400;
        if (act === 'continue') {
            this.onContinue();
        } else if (act === 'start' || act === 'newrun' || act === 'retry') {
            if (this.state === 'menu' || this.state === 'over') {
                if (this.totalHoney >= Meta.BOOSTS.shield && this.save.tut) {
                    this.setState('boost');      // koşudan önce takviye seçimi
                } else {
                    this.startGame();
                }
            }
        } else if (act.indexOf('boost_') === 0) {
            var kind = act.substring(6);
            this.save.honey = this.totalHoney;
            if (kind !== 'none' && !Meta.buyBoost(this.save, kind)) {
                buzz(this.vibMode(), 'over');
                return;
            }
            this.totalHoney = this.save.honey;
            this.startGame(kind === 'none' ? '' : kind);
        } else if (act === 'chal') {
            this.startGame('', true);
        } else if (act === 'hive') {
            this.save.honey = this.totalHoney;
            var hv = Meta.collectHive(this.save, Date.now());
            this.totalHoney = this.save.honey;
            this.hiveHoney += hv;
            if (hv > 0) {
                buzz(this.vibMode(), 'go');
                this.saveAll();
            }
            this.renderUi();
        } else if (act === 'recs' || act === 'more') {
            this.setState(act);
        } else if (act === 'wrist' || act === 'amoled' || act === 'sound') {
            this.save.settings[act] = !this.save.settings[act];
            this.saveAll();
            if (act === 'sound') {
                this.sfx('honey');    // açınca örnek ses
            }
            this.renderUi();
        } else if (act === 'tasks' || act === 'shop') {
            if (act === 'shop') {
                this.shopIdx = this.shopIndexOf(this.save.outfit);
                this.shopTab = 'outfit';
            }
            this.setState(act);
        } else if (act === 'prev' || act === 'next') {
            var n = Outfits.available().length;
            this.shopIdx = (this.shopIdx + (act === 'next' ? 1 : n - 1)) % n;
            this.renderUi();
        } else if (act === 'buy') {
            this.buyOrWear();
        } else if (act === 'tab_outfit' || act === 'tab_power' || act === 'tab_theme') {
            this.shopTab = act.substring(4);
            this.themeSel = this.save.settings.theme;
            this.previewTheme(this.shopTab === 'theme' ? this.themeSel : this.save.settings.theme);
            this.renderUi();
        } else if (act === 'tprev' || act === 'tnext') {
            var tl = Core.C.BIOMES;
            this.themeSel = tl[(tl.indexOf(this.themeSel) + (act === 'tnext' ? 1 : tl.length - 1)) % tl.length];
            this.previewTheme(this.themeSel);
            this.renderUi();
        } else if (act === 'tpick') {
            this.save.settings.theme = this.themeSel;
            buzz(this.vibMode(), 'go');
            this.saveAll();
            this.renderUi();
        } else if (act.indexOf('up_') === 0) {
            this.buyUpgrade(act.substring(3));
        } else if (act === 'stats') {
            this.setState('stats');
        } else if (act === 'ach') {
            this.achSel = this.firstNewAch();
            this.save.achNew = 0;
            this.saveAll();
            this.setState('ach');
        } else if (act === 'aprev' || act === 'anext') {
            this.stepAch(act === 'anext' ? 1 : -1);
        } else if (act === 'resume') {
            if (this.state === 'pause') {
                this.resume();
            }
        } else if (act === 'tutorial') {
            this.onTutorial();
        } else if (act === 'revive') {
            this.onRevive();
        } else if (act === 'settings') {
            this.setState('settings');
        } else if (act === 'back') {
            this.goBack();
        } else if (act === 'lang') {
            this.lang = this.lang === 'tr' ? 'en' : 'tr';
            this.save.settings.lang = this.lang;
            this.saveAll();
            this.renderUi();
        } else if (act === 'easy') {
            this.save.settings.easy = !this.save.settings.easy;
            this.saveAll();
            this.renderUi();
        } else if (act === 'vib') {
            var v = this.save.settings.vib;
            this.save.settings.vib = v === 'on' ? 'soft' : (v === 'soft' ? 'off' : 'on');
            this.saveAll();
            buzz(this.vibMode(), 'setting');
            this.renderUi();
        }
    },

    // Menüde: öğreticiyi yeniden oyna
    onTutorial: function () {
        if (this.state !== 'menu' && this.state !== 'settings') {
            return;
        }
        this.cancelStart();
        this.ignoreTapUntil = Date.now() + 400;
        this.clearRun();
        this.game = Core.newGame({ tutorial: true, outfit: this.save.outfit, easy: this.save.settings.easy, up: this.save.up, bonus: this.save.bonus,
            theme: this.save.settings.theme });
        this.message = '';
        this.play();
    },
    onSwipe: function (e) {
        var d = e.direction;
        if (this.state !== 'play') {
            if (d === 'right' && this.state === 'menu') {
                app.terminate();
            } else if (d === 'right' && this.state !== 'over' && this.state !== 'pause') {
                this.goBack();
            } else if (this.state === 'ach' && d === 'left') {
                this.stepAch(1);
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
        var g = this.game;
        var j = g.nJump, sl = g.nSlide;
        var ev = Core.input(g, action);
        if (g.nJump > j) {
            this.sfx('jump');
        } else if (g.nSlide > sl) {
            this.sfx('slide');
        }
        this.handle(ev);
    },
    sfx: function (name) {
        if (this.snd && this.save) {
            Sound.play(this.snd, name, this.save.settings.sound, Date.now());
        }
    },

    // ---------------- akış ----------------
    setState: function (st) {
        if (st !== this.state) {
            swipeExit(st === 'menu');
        }
        this.state = st;
        this.showPanel = st === 'menu' || st === 'over' || st === 'settings' || st === 'tasks' || st === 'shop' ||
            st === 'stats' || st === 'ach' || st === 'boost' || st === 'recs' || st === 'more';
        this.showSmall = st === 'pause';
        this.renderUi();
    },
    startGame: function (boost, challenge) {
        this.stepHoney = 0;      // menüdeki "adımlarından +N" yazısı bir kez görünür
        this.hiveHoney = 0;
        this.lvlUp = 0;
        this.seasonGot = 0;
        this.clearRun();
        var day = Tasks.dayKey(new Date());
        var ev = Meta.eventOf(day);
        var theme = this.save.settings.theme;
        if (ev === 'night') {
            theme = 'c';         // gece haftası: koşu geceden başlar
        } else if (ev === 'winter') {
            theme = 'd';
        }
        this.game = Core.newGame({ tutorial: !this.save.tut && !challenge, outfit: this.save.outfit, easy: this.save.settings.easy && !challenge,
            up: this.save.up, bonus: challenge ? 0 : this.save.bonus, theme: challenge ? 'a' : theme, event: challenge ? '' : ev,
            boost: boost || '', challenge: !!challenge, amoled: this.save.settings.amoled,
            seed: challenge ? Meta.challengeSeed(day) : 0 });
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
        this.lastFlick = 0;
        var flick = this.save && this.save.settings.wrist;
        try {
            sensor.subscribeAccelerometer({
                interval: flick ? 'game' : 'normal',   // bilekle zıplama hızlı örnek ister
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
    // Adım sayacını bir kez oku, farkı bala çevir (sensör sürekli açık kalmaz)
    readSteps: function () {
        var self = this;
        if (!this.save) {
            return;
        }
        try {
            sensor.subscribeStepCounter({
                success: function (data) {
                    try {
                        sensor.unsubscribeStepCounter();
                    } catch (e) {
                        // sorun değil
                    }
                    self.addSteps(data.steps);
                },
                fail: function () {
                    // izin yok ya da sensör yok: adım balı kapalı
                }
            });
        } catch (e) {
            // bu saatte adım sayacı yok
        }
    },
    addSteps: function (v) {
        var st = Steps.sanitize(this.save.steps);
        var got = Steps.read(st, v, Tasks.dayKey(new Date()));
        this.save.steps = st;
        if (got > 0) {
            this.totalHoney += got;
            this.stepHoney += got;
        }
        this.saveAll();
        this.renderUi();
    },

    // Pil durumunu sor; cevap gelene kadar önceki değer geçerli
    checkBattery: function () {
        var self = this;
        try {
            battery.getStatus({
                success: function (data) {
                    self.lowPower = Power.isLow(data);
                }
            });
        } catch (e) {
            this.lowPower = false;
        }
    },
    vibMode: function () {
        return Power.vib(this.save.settings.vib, this.lowPower);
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
        Perf.pause(this.perf);
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
    },
    tick: function () {
        var pf = Perf.tick(this.perf, Date.now());
        if (pf && pf.low !== this.perfLow) {
            // yalnızca kalite değişince yaz (hilog / DevEco konsolunda görünür)
            this.perfLow = pf.low;
            console.info('BearLoop kare: ' + pf.avg + ' ms, ' + (pf.low ? 'düşük kalite' : 'normal'));
        }
        this.handle(Core.step(this.game));
        if (this.state === 'play' && this.game.frame % RUN_SAVE_FRAMES === 0 && this.game.count === 0) {
            this.saveRun();
        }
        if (this.state !== 'play' || Power.shouldRender(this.ticks++, this.lowPower || this.perf.low)) {
            this.render();
        }
    },

    // Çekirdekten gelen olaylar: titreşim ve oyun sonu
    handle: function (events) {
        for (var i = 0; i < events.length; i++) {
            var e = events[i];
            if (Sound.EVENT_SFX[e] && e !== 'gameover') {
                this.sfx(Sound.EVENT_SFX[e]);     // oyun sonu sesi finish()'te (rekor ya da çarpma)
            }
            if (e === 'stumble') {
                buzz(this.vibMode(), 'stumble');
            } else if (e === 'shieldBreak' || e === 'power' || e === 'tip' || e === 'tick' || e === 'close' || e === 'mini') {
                buzz(this.vibMode(), 'tap');
            } else if (e === 'go') {
                buzz(this.vibMode(), 'go');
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
        var g = this.game;
        var day = Tasks.dayKey(new Date());
        this.runHoney = g.honey;
        this.totalHoney += g.honey;
        g.honey = 0;
        this.overBest = undefined;
        if (g.chal) {
            // günlük parkur: rekor ve rekor listesi ayrı; günün en iyisi tutulur
            var better = Meta.addChallenge(this.save, day, g.score);
            this.overBest = this.save.chal.best;
            this.message = g.overReason === 'finish' ? 'finish' : (g.overReason === 'bees' ? 'bees' : 'hit');
            buzz(this.vibMode(), better ? 'best' : 'over');
            this.sfx(better ? 'best' : 'over');
        } else {
            buzz(this.vibMode(), g.score > this.best ? 'best' : 'over');
            this.sfx(g.score > this.best ? 'best' : 'over');
            Meta.addRecord(this.save, g.score, day);
            if (g.score > this.best) {
                this.best = g.score;
                this.message = 'best';
            } else {
                this.message = g.overReason === 'bees' ? 'bees' : 'hit';
            }
        }
        if (g.gold) {
            this.save.gold++;
        }
        if (!g.chal && Meta.addSeason(this.save, day, this.runHoney)) {
            this.seasonGot = 1;      // kutup ayısı açıldı: menüde bir kez yazar
        }
        this.save.runs = (this.save.runs || 0) + 1;
        // günlük görevler: bu koşunun sayaçları (görev ödülü toplam bala eklenir)
        var tmp = { honey: 0, daily: this.save.daily };
        var got = Tasks.apply(tmp, { score: g.score, honey: this.runHoney, jumps: g.nJump, slides: g.nSlide, powers: g.nPower },
            Tasks.dayKey(new Date()));
        this.save.daily = tmp.daily;
        this.totalHoney += got.honey;
        this.taskHoney = got.honey;
        if (got.setDone && this.save.bonus < 10) {
            this.save.bonus++;   // 3 görevin hepsi bitti: kalıcı puan bonusu +%10
        }
        // istatistikler ve başarımlar (ödül toplam bala eklenir)
        this.save.best = this.best;
        this.save.honey = this.totalHoney;
        Progress.addRun(this.save, { score: g.score, honey: this.runHoney, jumps: g.nJump, slides: g.nSlide,
            close: g.nClose, powers: g.nPower });
        this.checkAch();
        var up = Meta.addXp(this.save, Meta.runXp(g.score, this.runHoney));
        this.totalHoney = this.save.honey;
        if (up.levels > 0) {
            this.lvlUp = up.levels;
        }
        this.saveAll();
        this.canRevive = !g.revived && !g.chal && this.totalHoney >= Core.C.REVIVE_COST;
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
        this.hud = v.hud;
        this.hasShield = v.hud.shield;
        this.hasMagnet = v.hud.magnet;
        this.hasX2 = v.hud.x2;
        this.showCount = v.hud.count > 0;
        if (this.showCount) {
            this.countSrc = '/common/count_' + v.hud.count + '.png';
        }
        this.renderUi();
    },

    // ---------------- dükkân ----------------
    shopIndexOf: function (id) {
        var l = Outfits.available();
        for (var i = 0; i < l.length; i++) {
            if (l[i].id === id) {
                return i;
            }
        }
        return 0;
    },
    shopInfo: function () {
        var l = Outfits.available();
        var o = l[this.shopIdx % l.length];
        var owned = this.save.owned.indexOf(o.id) >= 0;
        return { id: o.id, idx: this.shopIdx % l.length, count: l.length, price: o.price, owned: owned,
                 worn: this.save.outfit === o.id, afford: o.price >= 0 && this.totalHoney >= o.price,
                 season: o.season ? Meta.seasonProgress(this.save, Tasks.dayKey(new Date())) : -1,
                 goal: Meta.SEASON_GOAL };
    },
    buyOrWear: function () {
        var sh = this.shopInfo();
        if (!sh.owned) {
            if (!sh.afford || sh.season >= 0) {
                buzz(this.vibMode(), 'over');      // yetmiyor
                return;
            }
            this.totalHoney -= sh.price;
            this.save.owned.push(sh.id);
            this.checkAch();
        }
        this.save.outfit = sh.id;
        buzz(this.vibMode(), 'go');
        this.saveAll();
        this.renderUi();
    },

    // Yeni başarımları kayda işle; ödülü toplam bala ekle
    checkAch: function () {
        this.save.honey = this.totalHoney;
        var got = Progress.check(this.save);
        this.totalHoney = this.save.honey;
        return got;
    },
    buyUpgrade: function (kind) {
        this.save.honey = this.totalHoney;
        if (!Progress.buyUp(this.save, kind)) {
            buzz(this.vibMode(), 'over');      // bal yetmiyor
            return;
        }
        this.totalHoney = this.save.honey;
        this.checkAch();
        buzz(this.vibMode(), 'go');
        this.saveAll();
        this.renderUi();
    },
    upgradesInfo: function () {
        var out = [];
        for (var i = 0; i < Progress.POWERS.length; i++) {
            var k = Progress.POWERS[i];
            out.push({ id: k, level: this.save.up[k], price: Progress.upPrice(this.save, k),
                secs: Math.round(Core.powerFrames(this.save.up[k]) * FRAME_MS / 1000) });
        }
        return out;
    },
    // Başarımlar açılınca ilk seçili olan: en son açılan, yoksa ilk kilitli
    firstNewAch: function () {
        var a = this.save.ach;
        if (this.save.achNew > 0 && a.length > 0) {
            return Math.max(0, Progress.achIndex(a[a.length - 1]));
        }
        for (var i = 0; i < Progress.ACH.length; i++) {
            if (a.indexOf(Progress.ACH[i].id) < 0) {
                return i;
            }
        }
        return 0;
    },
    stepAch: function (d) {
        var n = Progress.ACH.length;
        this.achSel = (this.achSel + d + n) % n;
        this.renderUi();
    },
    // Menü arkasındaki sahneyi verilen temaya çevir (koşu yokken)
    previewTheme: function (t) {
        if (this.state === 'play' || this.state === 'pause' || !this.game) {
            return;
        }
        this.game.biome = t;
        this.render();
    },
    // Geri: alt ekrandan bir üstüne
    goBack: function () {
        if (this.state === 'shop' && this.save) {
            this.previewTheme(this.save.settings.theme);
        }
        if (this.state === 'ach' || this.state === 'recs') {
            this.setState('stats');
        } else if (this.state === 'more') {
            this.setState('settings');
        } else if (this.state === 'stats') {
            this.setState('settings');
        } else if (this.state !== 'play' && this.state !== 'pause' && this.state !== 'over') {
            this.setState('menu');
        }
    },

    // Menü, skor, ipucu ve düğmeler: önceden çizilmiş yazı görselleri sabit yuvalara
    renderUi: function () {
        var h = this.hud || { score: 0, honey: 0, tip: '' };
        var st = {
            screen: this.state,
            lang: this.lang,
            hasRun: this.hasRun,
            best: this.best,
            total: this.totalHoney,
            score: this.game ? this.game.score : 0,
            honey: h.honey,
            runHoney: this.runHoney,
            canRevive: this.canRevive,
            msg: this.message || 'hit',
            vib: this.save ? this.save.settings.vib : 'on',
            tip: h.tip,
            close: !!h.close,
            mini: h.mini,
            bonus: this.save ? this.save.bonus : 0,
            stepHoney: this.stepHoney,
            hiveHoney: this.hiveHoney,
            lvlUp: this.lvlUp,
            seasonGot: this.seasonGot,
            level: this.save ? Meta.levelInfo(this.save.xp).level : 1,
            hive: this.save && this.state === 'menu' ? Meta.hiveAmount(this.save, Date.now()) : 0,
            note: h.note,
            ltr: h.ltr,
            left: h.left === undefined ? -1 : h.left,
            overBest: this.overBest,
            wrist: this.save ? !!this.save.settings.wrist : false,
            amoled: this.save ? !!this.save.settings.amoled : false,
            sound: this.save ? this.save.settings.sound !== false : true,
            easy: this.save ? this.save.settings.easy : false,
            outfit: this.save ? this.save.outfit : 'classic',
            achNew: this.save ? this.save.achNew : 0
        };
        var extra = '';
        if (this.save && (this.state === 'menu' || this.state === 'tasks')) {
            var d = Tasks.refresh(this.save, Tasks.dayKey(new Date()));
            st.streak = d.streak;
            st.tasks = d.list;
            st.pending = Tasks.pending(this.save, d.day);
            extra = JSON.stringify(d);
        }
        if (this.save && this.state === 'shop') {
            st.shopTab = this.shopTab;
            if (this.shopTab === 'theme') {
                st.themeSel = this.themeSel;
                st.theme = this.save.settings.theme;
                extra = 't' + this.themeSel + st.theme;
            } else if (this.shopTab === 'power') {
                st.ups = this.upgradesInfo();
                extra = 'p' + JSON.stringify(st.ups);
            } else {
                st.shop = this.shopInfo();
                extra = JSON.stringify(st.shop);
            }
        }
        if (this.save && this.state === 'tasks') {
            var dk = Tasks.dayKey(new Date());
            st.event = Meta.eventOf(dk);
            st.chalBest = this.save.chal && this.save.chal.day === dk ? this.save.chal.best : 0;
            extra += st.event + st.chalBest;
        }
        if (this.save && this.state === 'recs') {
            st.recs = this.save.recs;
            st.lv = Meta.levelInfo(this.save.xp);
            extra = JSON.stringify(st.recs) + this.save.xp;
        }
        if (this.save && this.state === 'more') {
            extra = '' + st.wrist + st.amoled + st.sound;
        }
        if (this.save && this.state === 'stats') {
            var sv = this.save.stats;
            st.stats = { runs: this.save.runs, best: this.best, score: sv.score, honey: sv.honey, jumps: sv.jumps,
                slides: sv.slides, close: sv.close, powers: sv.powers };
            extra = JSON.stringify(st.stats);
        }
        if (this.save && this.state === 'ach') {
            st.ach = this.save.ach;
            st.achSel = this.achSel;
            extra = this.save.ach.join(',') + '#' + this.achSel;
        }
        if (this.save) {
            extra += '|' + this.save.achNew;
        }
        var i;
        var sig = this.state + '|' + this.lang + '|' + h.honey + '|' + h.tip + '|' + (this.game ? this.game.score : 0) + '|' +
            this.hasRun + '|' + this.best + '|' + this.totalHoney + '|' + this.canRevive + '|' + this.runHoney + '|' + this.message + '|' + (this.save ? this.save.settings.vib + this.save.outfit + this.save.settings.easy : '') + '|' + !!h.close + '|' + JSON.stringify(h.mini || 0) + '|' + extra + '|' + (this.save ? this.save.bonus : 0) + '|' + this.stepHoney + '|' + st.hive + st.hiveHoney + st.lvlUp + st.seasonGot + '|' + h.note + h.ltr + h.left + '|' + this.overBest;
        if (sig === this.uiSig) {
            return;          // yalnızca değişince yeniden yerleştir
        }
        this.uiSig = sig;
        var lay = Ui.layout(st);
        for (i = 0; i < N_UFIX; i++) {
            if (i < lay.sprites.length) {
                put(this['u' + i], lay.sprites[i]);
            } else if (this['u' + i].on) {
                this['u' + i].on = false;
            }
        }
        var rest = lay.sprites.length > N_UFIX ? lay.sprites.slice(N_UFIX) : [];
        if (rest.length || this.ul.length) {
            this.ul = rest;   // menü ekranları: liste yalnız ekran değişince yenilenir
        }
        for (i = 0; i < Ui.PILL_SLOTS; i++) {
            this.pillAct[i] = i < lay.pills.length ? lay.pills[i].act : '';
            if (i < lay.pills.length) {
                put(this['p' + i], lay.pills[i]);
            } else if (this['p' + i].on) {
                this['p' + i].on = false;
            }
        }
    }
};
