// BearLoop - menü, duraklatma, oyun sonu, ayarlar ve skor göstergesinin yerleşimi.
// Yazılar ve rakamlar önceden çizilmiş görseller (common/t/); bu modül hangi görselin
// nereye geleceğini hesaplar. Platform yalnızca sabit görsel yuvalarına (u0..) ve
// düğme alanlarına (p0..) aktarır. Platformdan bağımsız, ES5.

import TM from './textmap.js';
import Outfits from './outfits.js';
import Progress from './progress.js';

var UI_SLOTS = 80;           // görsel yuvası
var PILL_SLOTS = 8;          // dokunulabilir düğme alanı
var CX = 233;
var HONEY_ICON = { src: '/common/honey_2.png', w: 18, h: 22 };
// "bal peteği" düğme ve rozet görselleri (tools/ui_assets.py ile aynı ölçüler)
var BTN_SHADOW = 6;
var BTN = { c_xs: [98, 42], g_l: [270, 52], g_m: [250, 52], g_s: [220, 52], g_tip: [300, 50], c_l: [270, 48], c_m: [200, 44], c_s: [118, 42], c_n: [270, 42], g_n: [270, 42], c_t: [126, 38], g_t: [126, 38], c_u: [106, 38], g_u: [106, 38] };
var BADGE = { hud: [130, 48], honey: [78, 28], stat: [190, 34], line: [300, 30] };
var STROKED = { hud: true, big: true, mini: true };   // konturlu rakamlar biraz sıkıştırılır

function label(lang, key, y) {
    var s = TM.lbl[lang][key];
    return { src: '/common/t/' + lang + '_' + key + '.png', x: Math.round(CX - s[0] / 2), y: y, w: s[0], h: s[1] };
}

// Sayıyı rakam görsellerine böler (soldan sağa), x'ler 0'dan başlar
function digits(cls, value, plus, raw) {
    var d = TM.dig[cls];
    var str = raw || ((plus ? '+' : '') + String(Math.max(0, Math.floor(value))));
    var out = [];
    var x = 0;
    for (var i = 0; i < str.length; i++) {
        var ch = str.charAt(i);
        var name = ch === '+' ? 'plus' : (ch === '/' ? 'slash' : (ch === '%' ? 'pct' : (ch === '.' ? 'dot' : ch)));
        var w = d.w[name];
        out.push({ src: '/common/t/' + cls + '_' + name + '.png', x: x, y: 0, w: w, h: d.h });
        x += w - (STROKED[cls] ? Math.round(d.h / 9) : 0);   // kontur payı kadar sıkıştır
    }
    return out;
}

// Parçaları yatayda ortalayıp dikey ortaları cy olacak şekilde dizer
function row(parts, cy, gap, list) {
    var total = 0;
    var i, j;
    for (i = 0; i < parts.length; i++) {
        total += parts[i].width + (i > 0 ? gap : 0);
    }
    var x = Math.round(CX - total / 2);
    for (i = 0; i < parts.length; i++) {
        var p = parts[i];
        for (j = 0; j < p.items.length; j++) {
            var it = p.items[j];
            list.push({ src: it.src, x: x + it.x, y: Math.round(cy - it.h / 2), w: it.w, h: it.h });
        }
        x += p.width + gap;
    }
}
function part(items) {
    var w = 0;
    for (var i = 0; i < items.length; i++) {
        w = Math.max(w, items[i].x + items[i].w);
    }
    return { items: items, width: w };
}
function word(lang, key) {
    var l = label(lang, key, 0);
    l.x = 0;
    return part([l]);
}
function icon(img) {
    return part([{ src: img.src, x: 0, y: 0, w: img.w, h: img.h }]);
}

function center(list, lang, key, cy, cx) {
    var l = label(lang, key, 0);
    if (cx !== undefined) {
        l.x = Math.round(cx - l.w / 2);
    }
    l.y = Math.round(cy - l.h / 2);
    list.push(l);
}
function badge(list, kind, cx, cy) {
    var b = BADGE[kind];
    list.push({ src: '/common/ui/badge_' + kind + '.png', x: Math.round(cx - b[0] / 2), y: Math.round(cy - b[1] / 2), w: b[0], h: b[1] });
}
// Düğme: görsel (gölgesiyle) + üstüne yazı + dokunma alanı
function button(sprites, pills, lang, key, kind, cx, cy, act) {
    var b = BTN[kind];
    var x = Math.round(cx - b[0] / 2);
    var y = Math.round(cy - b[1] / 2);
    sprites.push({ src: '/common/ui/btn_' + kind + '.png', x: x, y: y, w: b[0], h: b[1] + BTN_SHADOW });
    center(sprites, lang, key, cy + 1, cx);
    if (act) {
        pills.push({ x: x, y: y, w: b[0], h: b[1], act: act });
    }
}
function img(list, name, x, y, w, h) {
    list.push({ src: '/common/ui/' + name + '.png', x: x, y: y, w: w, h: h });
}
// Parçaları x'ten başlayarak soldan dizer (dikey ortaları cy)
function rowLeft(parts, x, cy, gap, list) {
    for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        for (var j = 0; j < p.items.length; j++) {
            var it = p.items[j];
            list.push({ src: it.src, x: x + it.x, y: Math.round(cy - it.h / 2), w: it.w, h: it.h });
        }
        x += p.width + gap;
    }
}
function menuBear(sp, outfit, bottom) {
    var m = Outfits.menu(outfit || 'classic');
    sp.push({ src: m.src, x: CX - Math.round(m.w / 2), y: bottom - m.h, w: m.w, h: m.h });
}
// Menünün alt sırası: Görev (bekleyen görev rozeti) · Dükkân · Ayarlar
function note(sp, x, cy, n) {
    img(sp, 'note', x - 12, cy - 34, 24, 24);
    var d = digits('note', n);
    for (var i = 0; i < d.length; i++) {
        sp.push({ src: d[i].src, x: x - Math.round(d[i].w / 2), y: cy - 22 - Math.round(d[i].h / 2), w: d[i].w, h: d[i].h });
    }
}
// Kovan: dolunca menüde bal sayısıyla görünür, dokununca toplanır
function hive(sp, pills, n) {
    if (n > 0) {
        img(sp, 'hive', 92, 104, 52, 52);
        note(sp, 140, 136, n);
        pills.push({ x: 84, y: 96, w: 68, h: 68, act: 'hive' });
    }
}
function menuRow(sp, pills, L, cy, pending, achNew) {
    button(sp, pills, L, 'tasks_btn', 'c_xs', 140, cy, 'tasks');
    button(sp, pills, L, 'shop_btn', 'c_xs', 233, cy, 'shop');
    button(sp, pills, L, 'settings_btn', 'c_xs', 326, cy, 'settings');
    if (pending > 0) {
        note(sp, 184, cy, pending);
    }
    if (achNew > 0) {
        note(sp, 370, cy, achNew);
    }
}
// Dükkân sekmeleri: Kostüm | Güçler
function shopTabs(sp, pills, L, tab) {
    button(sp, pills, L, 'tab_outfit', tab === 'outfit' ? 'g_u' : 'c_u', CX - 112, 98, 'tab_outfit');
    button(sp, pills, L, 'tab_power', tab === 'power' ? 'g_u' : 'c_u', CX, 98, 'tab_power');
    button(sp, pills, L, 'tab_theme', tab === 'theme' ? 'g_u' : 'c_u', CX + 112, 98, 'tab_theme');
}
var THEMES = ['a', 'b', 'c', 'd'];
var PU_ICON = 43;   // pu_<tür>_6.png
var STAT_ROWS = [['st_runs', 'runs'], ['st_best', 'best'], ['st_score', 'score'], ['st_honey', 'honey'],
    ['st_jumps', 'jumps'], ['st_slides', 'slides'], ['st_close', 'close'], ['st_powers', 'powers']];
function rowRight(parts, x, cy, gap, list) {
    var total = 0;
    for (var i = 0; i < parts.length; i++) {
        total += parts[i].width + (i > 0 ? gap : 0);
    }
    rowLeft(parts, x - total, cy, gap, list);
}
function statRow(L, best, total, cy, sp) {
    badge(sp, 'stat', CX, cy);
    row([word(L, 'best'), part(digits('tiny', best)), icon(HONEY_ICON), part(digits('gold', total))], cy, 7, sp);
}

// st: { screen: 'menu'|'play'|'pause'|'over'|'settings', lang, hasRun, best, total,
//       score, honey, runHoney, canRevive, msg: 'best'|'bees'|'hit', vib, tip }
function layout(st) {
    var L = st.lang === 'en' ? 'en' : 'tr';
    var sp = [];
    var pills = [];
    if (st.screen === 'play' || st.screen === 'pause') {
        badge(sp, 'hud', CX, 54);
        row([part(digits('hud', st.score))], 54, 0, sp);
        badge(sp, 'honey', CX, 98);
        row([icon(HONEY_ICON), part(digits('gold', st.honey))], 98, 6, sp);
        if (st.tip && st.screen === 'play') {
            button(sp, pills, L, 'tip_' + st.tip, 'g_tip', CX, 174, '');
        } else if (st.note && st.screen === 'play') {
            center(sp, L, st.note === 'gold' ? 'gold_got' : 'bal_done', 156);
        } else if (st.close && st.screen === 'play') {
            center(sp, L, 'close', 156);
        } else if (st.mini && st.screen === 'play') {
            var my = st.left >= 0 ? 170 : 146;
            if (st.mini.done) {
                center(sp, L, 'mini_done', my);
            } else {
                row([part(digits('mini', 0, false, st.mini.prog + '/' + st.mini.goal)), word(L, 'm_' + st.mini.id)], my, 7, sp);
            }
        }
        if (st.left >= 0) {
            row([part(digits('mini', st.left)), word(L, 'time_left')], 136, 6, sp);   // günlük parkur: kalan süre
        }
        if (st.ltr > 0) {
            // B-A-L göstergesi: toplananlar renkli, kalanlar soluk
            for (var li = 0; li < 3; li++) {
                var lc = 'bal'.charAt(li);
                sp.push({ src: li < st.ltr ? '/common/ltr_' + lc + '_3.png' : '/common/ui/ltr_' + lc + '_d.png', x: 282 + li * 24, y: 86, w: 25, h: 25 });
            }
        }
    }
    if (st.screen === 'pause') {
        center(sp, L, 'paused', 172);
        button(sp, pills, L, 'resume_btn', 'g_s', CX, 250, 'resume');
        center(sp, L, 'or_tap', 314);
    } else if (st.screen === 'menu') {
        if (st.hasRun) {
            menuBear(sp, st.outfit, 172);
            hive(sp, pills, st.hive);
            center(sp, L, 'logo', 202);
            button(sp, pills, L, 'cont_btn', 'g_l', CX, 260, 'continue');
            button(sp, pills, L, 'new_run', 'c_m', CX, 318, 'newrun');
            menuRow(sp, pills, L, 374, st.pending, st.achNew);
        } else {
            menuBear(sp, st.outfit, 180);
            hive(sp, pills, st.hive);
            center(sp, L, 'logo', 214);
            if (st.hiveHoney > 0) {
                row([word(L, 'hive_got'), part(digits('gold', st.hiveHoney, true)), icon(HONEY_ICON)], 256, 6, sp);
            } else if (st.seasonGot) {
                center(sp, L, 'season_got', 256);
            } else if (st.lvlUp > 0) {
                row([word(L, 'lvl_up'), part(digits('gold', st.level))], 256, 8, sp);
            } else if (st.stepHoney > 0) {
                row([word(L, 'steps_got'), part(digits('gold', st.stepHoney, true)), icon(HONEY_ICON)], 256, 6, sp);
            } else if (st.streak > 0) {
                row([word(L, 'streak'), part(digits('small', st.streak)), word(L, 'days')], 256, 6, sp);
            } else {
                center(sp, L, 'hint1', 256);
            }
            button(sp, pills, L, 'play', 'g_m', CX, 300, 'start');
            menuRow(sp, pills, L, 360, st.pending, st.achNew);
            statRow(L, st.best, st.total, 412, sp);
        }
    } else if (st.screen === 'tasks') {
        center(sp, L, 'tasks_title', 72);
        if (st.bonus > 0) {
            row([word(L, 'streak'), part(digits('small', st.streak || 0)), word(L, 'days'), part([]), word(L, 'bonus'),
                part(digits('gold', 0, false, '+' + st.bonus * 10 + '%'))], 102, 6, sp);
        } else {
            row([word(L, 'streak'), part(digits('small', st.streak || 0)), word(L, 'days')], 102, 6, sp);
        }
        if (st.event) {
            center(sp, L, 'ev_' + st.event, 123);
        }
        var tl = st.tasks || [];
        for (var i = 0; i < tl.length && i < 3; i++) {
            var t = tl[i];
            var y = 138 + i * 62;
            img(sp, t.done ? 'row_g' : 'row_c', 70, y, 326, 56 + BTN_SHADOW);
            rowLeft([part(digits('brown', t.goal)), word(L, 't_' + t.id)], 92, y + 18, 6, sp);
            img(sp, 'bar_' + Math.min(10, Math.floor(10 * t.prog / Math.max(1, t.goal))), 92, y + 34, 160, 12);
            if (t.done) {
                img(sp, 'check', 352, y + 15, 26, 26);
            } else {
                rowLeft([icon(HONEY_ICON), part(digits('brown', t.reward, true))], 320, y + 28, 4, sp);
            }
        }
        // günlük parkur: herkes için aynı 60 sn'lik yol, günün en iyisi
        var cb = BTN.g_l;
        sp.push({ src: '/common/ui/btn_g_l.png', x: CX - cb[0] / 2, y: 356 - cb[1] / 2, w: cb[0], h: cb[1] + BTN_SHADOW });
        if (st.chalBest > 0) {
            row([word(L, 'chal_btn'), part(digits('brown', st.chalBest))], 357, 10, sp);
        } else {
            center(sp, L, 'chal_btn', 357);
        }
        pills.push({ x: CX - cb[0] / 2, y: 356 - cb[1] / 2, w: cb[0], h: cb[1], act: 'chal' });
        button(sp, pills, L, 'back', 'c_s', CX, 416, 'back');
    } else if (st.screen === 'boost') {
        center(sp, L, 'boost_title', 92);
        badge(sp, 'honey', CX, 128);
        row([icon(HONEY_ICON), part(digits('gold', st.total))], 128, 6, sp);
        var bo = [['shield', 'boost_shield', 40, 188], ['dash', 'boost_dash', 80, 248]];
        for (var bi = 0; bi < bo.length; bi++) {
            var can2 = st.total >= bo[bi][2];
            img(sp, can2 ? 'row_c' : 'row_c', 70, bo[bi][3] - 28, 326, 56 + BTN_SHADOW);
            sp.push({ src: '/common/' + (bo[bi][0] === 'shield' ? 'pu_shield_6' : 'pu_x2_6') + '.png', x: 80, y: bo[bi][3] - 22, w: 43, h: 43 });
            if (bo[bi][0] === 'dash') {
                sp[sp.length - 1].src = '/common/ui/dash.png';
            }
            rowLeft([word(L, bo[bi][1])], 132, bo[bi][3], 0, sp);
            rowRight([icon(HONEY_ICON), part(digits('brown', bo[bi][2]))], 386, bo[bi][3], 4, sp);
            if (can2) {
                pills.push({ x: 70, y: bo[bi][3] - 28, w: 326, h: 56, act: 'boost_' + bo[bi][0] });
            }
        }
        button(sp, pills, L, 'boost_none', 'g_l', CX, 326, 'boost_none');
        button(sp, pills, L, 'back', 'c_s', CX, 396, 'back');
    } else if (st.screen === 'recs') {
        var lv = st.lv || { level: 1, into: 0, need: 100 };
        center(sp, L, 'recs_title', 66);
        row([word(L, 'level'), part(digits('gold', lv.level))], 104, 8, sp);
        img(sp, 'bar_' + Math.min(10, Math.floor(10 * lv.into / lv.need)), CX - 80, 122, 160, 12);
        row([part(digits('tiny', 0, false, lv.into + '/' + lv.need)), word(L, 'xp')], 148, 5, sp);
        var rs = st.recs || [];
        for (var ri = 0; ri < 5; ri++) {
            var ry2 = 182 + ri * 36;
            badge(sp, 'line', CX, ry2);
            rowLeft([part(digits('gold', ri + 1))], 96, ry2, 0, sp);
            if (ri < rs.length) {
                rowLeft([part(digits('small', rs[ri].s))], 126, ry2, 0, sp);
                var dd = rs[ri].d;
                rowRight([part(digits('tiny', 0, false, (dd % 100 < 10 ? '0' : '') + (dd % 100) + '.' + (Math.floor(dd / 100) % 100 < 10 ? '0' : '') + Math.floor(dd / 100) % 100))], 366, ry2, 0, sp);
            }
        }
        button(sp, pills, L, 'back', 'g_s', CX, 386, 'back');
    } else if (st.screen === 'more') {
        center(sp, L, 'more_title', 92);
        button(sp, pills, L, st.sound ? 'snd_on' : 'snd_off', 'c_l', CX, 148, 'sound');
        button(sp, pills, L, st.wrist ? 'wrist_on' : 'wrist_off', 'c_l', CX, 202, 'wrist');
        button(sp, pills, L, st.amoled ? 'amoled_on' : 'amoled_off', 'c_l', CX, 256, 'amoled');
        button(sp, pills, L, 'how', 'c_l', CX, 310, 'tutorial');
        button(sp, pills, L, 'back', 'g_s', CX, 374, 'back');
    } else if (st.screen === 'shop' && st.shopTab === 'theme') {
        // arka plan seçili temayı gösterir (platform oyun sahnesini değiştirir)
        var th = st.themeSel || 'a';
        center(sp, L, 'shop_title', 58);
        shopTabs(sp, pills, L, 'theme');
        img(sp, 'arrow_l', 70, 212, 36, 42);
        img(sp, 'arrow_r', 360, 212, 36, 42);
        pills.push({ x: 56, y: 192, w: 64, h: 80, act: 'tprev' });
        pills.push({ x: 346, y: 192, w: 64, h: 80, act: 'tnext' });
        center(sp, L, 'th_' + th, 233);
        for (var ti = 0; ti < THEMES.length; ti++) {
            img(sp, THEMES[ti] === th ? 'dot_on' : 'dot_off', CX - 32 + ti * 16 + 3, 262, 10, 10);
        }
        if (th === st.theme) {
            button(sp, pills, L, 'picked', 'c_m', CX, 330, '');
        } else {
            button(sp, pills, L, 'pick', 'g_s', CX, 330, 'tpick');
        }
        button(sp, pills, L, 'back', 'c_s', CX, 404, 'back');
    } else if (st.screen === 'shop' && st.shopTab === 'power') {
        center(sp, L, 'shop_title', 58);
        shopTabs(sp, pills, L, 'power');
        badge(sp, 'honey', CX, 136);
        row([icon(HONEY_ICON), part(digits('gold', st.total))], 136, 6, sp);
        var ups = st.ups || [];
        for (var u = 0; u < ups.length && u < 3; u++) {
            var up = ups[u];
            var ry = 160 + u * 64;
            var can = up.price > 0 && st.total >= up.price;
            img(sp, can ? 'row_g' : 'row_c', 70, ry, 326, 56 + BTN_SHADOW);
            sp.push({ src: '/common/pu_' + up.id + '_6.png', x: 80, y: ry + 6, w: PU_ICON, h: PU_ICON });
            rowLeft([word(L, 'pw_' + up.id)], 130, ry + 17, 0, sp);
            rowLeft([part(digits('brown', up.secs)), word(L, 'sec')], 130, ry + 40, 4, sp);
            for (var q = 0; q < Progress.MAX_LEVEL; q++) {
                img(sp, q < up.level ? 'lv_on' : 'lv_off', 236 + q * 15, ry + 22, 12, 12);
            }
            if (up.price > 0) {
                rowRight([icon(HONEY_ICON), part(digits('brown', up.price))], 386, ry + 28, 4, sp);
                pills.push({ x: 70, y: ry, w: 326, h: 56, act: 'up_' + up.id });
            } else {
                img(sp, 'check', 352, ry + 15, 26, 26);
            }
        }
        button(sp, pills, L, 'back', 'c_s', CX, 404, 'back');
    } else if (st.screen === 'shop') {
        var sh = st.shop;
        center(sp, L, 'shop_title', 58);
        shopTabs(sp, pills, L, 'outfit');
        badge(sp, 'honey', CX, 136);
        row([icon(HONEY_ICON), part(digits('gold', st.total))], 136, 6, sp);
        img(sp, 'halo', 168, 150, 130, 130);
        menuBear(sp, sh.id, 276);
        img(sp, 'arrow_l', 92, 194, 36, 42);
        img(sp, 'arrow_r', 338, 194, 36, 42);
        pills.push({ x: 78, y: 174, w: 64, h: 80, act: 'prev' });
        pills.push({ x: 324, y: 174, w: 64, h: 80, act: 'next' });
        center(sp, L, 'o_' + sh.id, 296);
        var n = sh.count;
        for (var k = 0; k < n; k++) {
            img(sp, k === sh.idx ? 'dot_on' : 'dot_off', CX - n * 8 + k * 16 + 3, 314, 10, 10);
        }
        if (sh.worn) {
            button(sp, pills, L, 'worn', 'c_m', CX, 350, '');
        } else if (sh.owned) {
            button(sp, pills, L, 'wear', 'g_s', CX, 350, 'buy');
        } else if (sh.season >= 0) {
            // mevsim ödülü: satılmaz, kış haftası ilerlemesi gösterilir
            var sb = BTN.c_m;
            sp.push({ src: '/common/ui/btn_c_m.png', x: CX - sb[0] / 2, y: 350 - sb[1] / 2, w: sb[0], h: sb[1] + BTN_SHADOW });
            row([word(L, 'season_btn'), part(digits('brown', 0, false, sh.season + '/' + sh.goal)), icon(HONEY_ICON)], 351, 6, sp);
            pills.push({ x: CX - sb[0] / 2, y: 350 - sb[1] / 2, w: sb[0], h: sb[1], act: 'buy' });
        } else {
            var bk = sh.afford ? 'g_s' : 'c_m';
            var bb = BTN[bk];
            sp.push({ src: '/common/ui/btn_' + bk + '.png', x: CX - bb[0] / 2, y: 350 - bb[1] / 2, w: bb[0], h: bb[1] + BTN_SHADOW });
            row([word(L, 'buy'), part(digits('brown', sh.price)), icon(HONEY_ICON)], 351, 8, sp);
            pills.push({ x: CX - bb[0] / 2, y: 350 - bb[1] / 2, w: bb[0], h: bb[1], act: 'buy' });
        }
        button(sp, pills, L, 'back', 'c_s', CX, 404, 'back');
    } else if (st.screen === 'stats') {
        var sv = st.stats || {};
        center(sp, L, 'stats_title', 56);
        for (var r = 0; r < STAT_ROWS.length; r++) {
            var sy = 96 + r * 32;
            badge(sp, 'line', CX, sy);
            rowLeft([word(L, STAT_ROWS[r][0])], 100, sy, 0, sp);
            rowRight([part(digits('gold', sv[STAT_ROWS[r][1]] || 0))], 366, sy, 0, sp);
        }
        button(sp, pills, L, 'recs_btn', 'g_u', CX - 112, 364, 'recs');
        button(sp, pills, L, 'ach_btn', 'g_u', CX, 364, 'ach');
        button(sp, pills, L, 'back', 'c_u', CX + 112, 364, 'back');
    } else if (st.screen === 'ach') {
        var got = st.ach || [];
        var sel = st.achSel || 0;
        center(sp, L, 'ach_title', 66);
        row([part(digits('small', 0, false, got.length + '/' + Progress.ACH.length))], 100, 0, sp);
        for (var a = 0; a < Progress.ACH.length; a++) {
            var hx = CX + (a % 4) * 70 - 105;
            var hy = 146 + Math.floor(a / 4) * 58;
            var aid = Progress.ACH[a].id;
            if (a === sel) {
                img(sp, 'ach/sel', hx - 36, hy - 36, 72, 72);
            }
            img(sp, 'ach/' + aid + (got.indexOf(aid) >= 0 ? '_1' : '_0'), hx - 30, hy - 30, 60, 60);
        }
        var sa = Progress.ACH[sel];
        var have = got.indexOf(sa.id) >= 0;
        img(sp, have ? 'row_g' : 'row_c', 70, 300, 326, 56 + BTN_SHADOW);
        rowLeft([word(L, 'a_' + sa.id)], 88, 317, 0, sp);
        rowLeft([word(L, 'd_' + sa.id)], 88, 341, 0, sp);
        if (have) {
            img(sp, 'check', 356, 315, 26, 26);
        } else {
            rowRight([icon(HONEY_ICON), part(digits('brown', sa.reward, true))], 386, 328, 4, sp);
        }
        img(sp, 'arrow_l', 32, 307, 36, 42);
        img(sp, 'arrow_r', 398, 307, 36, 42);
        pills.push({ x: 14, y: 290, w: 56, h: 76, act: 'aprev' });
        pills.push({ x: 396, y: 290, w: 56, h: 76, act: 'anext' });
        button(sp, pills, L, 'back', 'g_s', CX, 402, 'back');
    } else if (st.screen === 'over') {
        center(sp, L, 'msg_' + st.msg, 95);
        row([part(digits('big', st.score))], 158, 0, sp);
        badge(sp, 'stat', CX, 226);
        row([icon(HONEY_ICON), part(digits('gold', st.runHoney, true)), part([]), icon(HONEY_ICON), part(digits('tiny', st.total))], 226, 7, sp);
        if (st.canRevive) {
            button(sp, pills, L, 'revive', 'g_l', CX, 292, 'revive');
            button(sp, pills, L, 'retry_btn', 'c_m', CX, 356, 'retry');
        } else {
            button(sp, pills, L, 'retry_btn', 'g_s', CX, 298, 'retry');
            statRow(L, st.overBest !== undefined ? st.overBest : st.best, st.total, 362, sp);
        }
    } else if (st.screen === 'settings') {
        center(sp, L, 'settings', 84);
        button(sp, pills, L, 'lang', 'c_n', CX, 136, 'lang');
        button(sp, pills, L, 'vib_' + st.vib, 'c_n', CX, 184, 'vib');
        button(sp, pills, L, st.easy ? 'easy_on' : 'easy_off', 'c_n', CX, 232, 'easy');
        button(sp, pills, L, 'stats_btn', 'g_n', CX, 280, 'stats');
        if (st.achNew > 0) {
            note(sp, 360, 284, st.achNew);   // düğmenin sağ üst köşesi
        }
        button(sp, pills, L, 'more_btn', 'c_n', CX, 328, 'more');
        button(sp, pills, L, 'back', 'g_s', CX, 392, 'back');
    }
    return { sprites: sp.slice(0, UI_SLOTS), pills: pills.slice(0, PILL_SLOTS) };
}

export default {
    UI_SLOTS: UI_SLOTS,
    PILL_SLOTS: PILL_SLOTS,
    layout: layout,
    digits: digits
};
