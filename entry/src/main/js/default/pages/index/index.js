// BearLoop - Huawei Watch GT4 çizim ve platform katmanı
// Menü, oyun sonu, kayıt ve alt ekranlar. Koşunun kendisi pages/game sayfasında.
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import app from '@system.app';
import sensor from '@system.sensor';
import file from '@system.file';
import configuration from '@system.configuration';
import router from '@system.router';
import Save from '../../logic/save.js';
import Ui from '../../logic/ui.js';
import Tasks from '../../logic/tasks.js';
import Outfits from '../../logic/outfits.js';
import Progress from '../../logic/progress.js';
import Steps from '../../logic/steps.js';
import Meta from '../../logic/meta.js';
// Koşu pages/game sayfasında (saatin 48 KB sayfa sınırı). Bu sayfa menü, kayıt ve oyun sonu.
// İki sayfa dosyayla konuşur: go.json (menü -> oyun), res.json (oyun -> menü), bkz. pages/game/game.js
var GO_FILE = 'internal://app/go.json';
var RES_FILE = 'internal://app/res.json';
// logic/core.js ile aynı olmalı (test/split.test.cjs denetler)
var BIOMES = ['a', 'b', 'c', 'd'];
var REVIVE_COST = 30;
function powerFrames(level) {
    return 250 + 50 * level;
}
var N_PILL = 8;

var FRAME_MS = 40;           // ~25 fps
// Kayıt iki yuvaya sırayla yazılır (logic/save.js); eski anahtarlar yedek olarak da tutulur
var SLOT = { a: 'internal://app/save_a.json', b: 'internal://app/save_b.json' };
var RUN_FILE = 'internal://app/run.json';   // yarım kalan koşu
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
        fin();   // dosya yazılamazsa eski anahtarlardaki yedek kalır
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

// Arayüz görselleri tek listede (ekran değişince yenilenir), dokunma alanları p0..p7
function slotData(data) {
    data.ul = [];
    for (var k = 0; k < N_PILL; k++) {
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
        hasRun: false,
        noRun: true
    }),

    onInit: function () {
        this.startTimer = null;
        this.pillAct = [];
        this.shopIdx = 0;
        this.shopTab = 'outfit';
        this.themeSel = 'a';
        this.achSel = 0;
        this.taskHoney = 0;
        this.lang = 'tr';
        this.ignoreTapUntil = 0;
        this.state = 'menu';
        this.stepHoney = 0;
        this.hiveHoney = 0;
        this.lvlUp = 0;
        this.seasonGot = 0;
        this.overBest = undefined;
        this.overSnap = '';
        this.runText = '';
        this.loadSaved();
    },
    onShow: function () {
        swipeExit(this.state === 'menu');
        if (this.save) {
            Meta.hiveStart(this.save, Date.now());
        }
        this.readSteps();
    },
    onHide: function () {
        swipeExit(true);
    },
    onDestroy: function () {
        swipeExit(true);
        this.cancelStart();
    },

    // ---------------- kayıt ----------------
    loadSaved: function () {
        var self = this;
        this.save = Save.defaults();
        readText(SLOT.a, function (ta) {
            readText(SLOT.b, function (tb) {
                if (ta || tb) {
                    self.applySave(Save.pick(ta, tb));
                    self.readResult();
                } else {
                    self.loadLegacy();
                }
            });
        });
        readText(RUN_FILE, function (t) {
            self.runText = t && t.charAt(0) === '{' ? t : '';   // geçersizse oyun sayfası yeni koşu açar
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
        this.showBg(sv.settings.theme);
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
    clearRun: function () {
        this.runText = '';
        this.setRun(false);
    },
    showBg: function (t) {
        var src = '/common/bg_' + (this.save && this.save.settings.amoled && t === 'c' ? 'k' : t) + '.png';
        if (src !== this.bgSrc) {
            this.bgSrc = src;
        }
    },
    // Oyun sayfasına geç: ayarlar ve koşu bilgisi go.json'da
    go: function (mode, opts, snap) {
        var s = this.save.settings;
        if (this.leaving) {
            return;
        }
        this.leaving = true;
        this.cancelStart();
        var text = JSON.stringify({ set: { vib: s.vib, wrist: !!s.wrist, lang: this.lang }, mode: mode, opts: opts || {}, snap: snap || '' });
        writeText(GO_FILE, text, function () {
            router.replace({ uri: 'pages/game/game' });
        });
    },
    // Oyun sayfasından dönüş: koşunun sonucunu bir kez işle
    readResult: function () {
        var self = this;
        readText(RES_FILE, function (t) {
            var r = null;
            try {
                r = t ? JSON.parse(t) : null;
            } catch (e) {
                r = null;
            }
            if (r && typeof r.score === 'number') {
                writeText(RES_FILE, '');
                self.finish(r);
            }
        });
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
        if (this.state === 'menu' || this.state === 'over') {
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
        this.ignoreTapUntil = Date.now() + 400;
        this.go('resume', null, this.runText);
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
            var tl = BIOMES;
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
        this.go('new', { tutorial: true, outfit: this.save.outfit, easy: this.save.settings.easy, up: this.save.up, bonus: this.save.bonus,
            theme: this.save.settings.theme });
    },
    onSwipe: function (e) {
        var d = e.direction;
        if (d === 'right' && this.state === 'menu') {
            app.terminate();
        } else if (d === 'right' && this.state !== 'over') {
            this.goBack();
        } else if (this.state === 'ach' && d === 'left') {
            this.stepAch(1);
        }
    },
    // Oyun sonunda bir kez devam: bal burada düşülür, koşu oyun sayfasında sürer
    onRevive: function () {
        if (this.state !== 'over' || !this.canRevive || !this.overSnap) {
            return;
        }
        this.ignoreTapUntil = Date.now() + 400;
        this.totalHoney -= REVIVE_COST;
        this.saveAll();
        this.go('revive', null, this.overSnap);
    },

    // ---------------- akış ----------------
    setState: function (st) {
        if (st !== this.state) {
            swipeExit(st === 'menu');
        }
        this.state = st;
        this.showPanel = st === 'menu' || st === 'over' || st === 'settings' || st === 'tasks' || st === 'shop' ||
            st === 'stats' || st === 'ach' || st === 'boost' || st === 'recs' || st === 'more';
        this.renderUi();
    },
    startGame: function (boost, challenge) {
        this.stepHoney = 0;      // menüdeki "adımlarından +N" yazısı bir kez görünür
        this.hiveHoney = 0;
        this.lvlUp = 0;
        this.seasonGot = 0;
        var day = Tasks.dayKey(new Date());
        var ev = Meta.eventOf(day);
        var theme = this.save.settings.theme;
        if (ev === 'night') {
            theme = 'c';         // gece haftası: koşu geceden başlar
        } else if (ev === 'winter') {
            theme = 'd';
        }
        this.go('new', { tutorial: !this.save.tut && !challenge, outfit: this.save.outfit, easy: this.save.settings.easy && !challenge,
            up: this.save.up, bonus: challenge ? 0 : this.save.bonus, theme: challenge ? 'a' : theme, event: challenge ? '' : ev,
            boost: boost || '', challenge: !!challenge, amoled: this.save.settings.amoled,
            seed: challenge ? Meta.challengeSeed(day) : 0 });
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

    vibMode: function () {
        return this.save.settings.vib;
    },
    // Oyun sayfasının yazdığı sonuç: rekor, görevler, istatistik, başarım, kayıt
    finish: function (g) {
        if (g.tut) {
            this.save.tut = 1;
        }
        this.overSnap = g.snap || '';
        var day = Tasks.dayKey(new Date());
        this.lastScore = g.score;
        this.runHoney = g.honey;
        this.totalHoney += g.honey;
        this.overBest = undefined;
        if (g.chal) {
            // günlük parkur: rekor ve rekor listesi ayrı; günün en iyisi tutulur
            var better = Meta.addChallenge(this.save, day, g.score);
            this.overBest = this.save.chal.best;
            this.message = g.overReason === 'finish' ? 'finish' : (g.overReason === 'bees' ? 'bees' : 'hit');
            buzz(this.vibMode(), better ? 'best' : 'over');
        } else {
            buzz(this.vibMode(), g.score > this.best ? 'best' : 'over');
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
        this.canRevive = !g.revived && !g.chal && !!this.overSnap && this.totalHoney >= REVIVE_COST;
        this.setState('over');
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
                secs: Math.round(powerFrames(this.save.up[k]) * FRAME_MS / 1000) });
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
        this.showBg(t);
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
        var h = { score: 0, honey: 0, tip: '' };
        var st = {
            screen: this.state,
            lang: this.lang,
            hasRun: this.hasRun,
            best: this.best,
            total: this.totalHoney,
            score: this.lastScore || 0,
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
        var sig = this.state + '|' + this.lang + '|' + h.honey + '|' + h.tip + '|' + (this.lastScore || 0) + '|' +
            this.hasRun + '|' + this.best + '|' + this.totalHoney + '|' + this.canRevive + '|' + this.runHoney + '|' + this.message + '|' + (this.save ? this.save.settings.vib + this.save.outfit + this.save.settings.easy : '') + '|' + !!h.close + '|' + JSON.stringify(h.mini || 0) + '|' + extra + '|' + (this.save ? this.save.bonus : 0) + '|' + this.stepHoney + '|' + st.hive + st.hiveHoney + st.lvlUp + st.seasonGot + '|' + h.note + h.ltr + h.left + '|' + this.overBest;
        if (sig === this.uiSig) {
            return;          // yalnızca değişince yeniden yerleştir
        }
        this.uiSig = sig;
        var lay = Ui.layout(st);
        this.ul = lay.sprites;   // liste yalnız ekran ya da değer değişince yenilenir
        for (i = 0; i < N_PILL; i++) {
            this.pillAct[i] = i < lay.pills.length ? lay.pills[i].act : '';
            if (i < lay.pills.length) {
                put(this['p' + i], lay.pills[i]);
            } else if (this['p' + i].on) {
                this['p' + i].on = false;
            }
        }
    }
};
