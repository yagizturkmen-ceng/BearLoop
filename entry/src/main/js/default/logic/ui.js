// BearLoop - menü, duraklatma, oyun sonu, ayarlar ve skor göstergesinin yerleşimi.
// Yazılar ve rakamlar önceden çizilmiş görseller (common/t/); bu modül hangi görselin
// nereye geleceğini hesaplar. Platform yalnızca sabit görsel yuvalarına (u0..) ve
// düğme alanlarına (p0..) aktarır. Platformdan bağımsız, ES5.

import TM from './textmap.js';
import Outfits from './outfits.js';

var UI_SLOTS = 44;           // görsel yuvası
var PILL_SLOTS = 5;          // dokunulabilir düğme alanı
var CX = 233;
var HONEY_ICON = { src: '/common/honey_2.png', w: 18, h: 22 };
// "bal peteği" düğme ve rozet görselleri (tools/ui_assets.py ile aynı ölçüler)
var BTN_SHADOW = 6;
var BTN = { c_xs: [98, 42], g_l: [270, 52], g_m: [250, 52], g_s: [220, 52], g_tip: [300, 50], c_l: [270, 48], c_m: [200, 44], c_s: [118, 42] };
var BADGE = { hud: [130, 48], honey: [78, 28], stat: [190, 34] };
var STROKED = { hud: true, big: true };   // konturlu rakamlar biraz sıkıştırılır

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
        var name = ch === '+' ? 'plus' : (ch === '/' ? 'slash' : ch);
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
function menuRow(sp, pills, L, cy, pending) {
    button(sp, pills, L, 'tasks_btn', 'c_xs', 140, cy, 'tasks');
    button(sp, pills, L, 'shop_btn', 'c_xs', 233, cy, 'shop');
    button(sp, pills, L, 'settings_btn', 'c_xs', 326, cy, 'settings');
    if (pending > 0) {
        img(sp, 'note', 172, cy - 34, 24, 24);
        var d = digits('note', pending);
        for (var i = 0; i < d.length; i++) {
            sp.push({ src: d[i].src, x: 184 - Math.round(d[i].w / 2), y: cy - 22 - Math.round(d[i].h / 2), w: d[i].w, h: d[i].h });
        }
    }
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
        } else if (st.close && st.screen === 'play') {
            center(sp, L, 'close', 156);
        }
    }
    if (st.screen === 'pause') {
        center(sp, L, 'paused', 172);
        button(sp, pills, L, 'resume_btn', 'g_s', CX, 250, 'resume');
        center(sp, L, 'or_tap', 314);
    } else if (st.screen === 'menu') {
        if (st.hasRun) {
            menuBear(sp, st.outfit, 172);
            center(sp, L, 'logo', 202);
            button(sp, pills, L, 'cont_btn', 'g_l', CX, 260, 'continue');
            button(sp, pills, L, 'new_run', 'c_m', CX, 318, 'newrun');
            menuRow(sp, pills, L, 374, st.pending);
        } else {
            menuBear(sp, st.outfit, 180);
            center(sp, L, 'logo', 214);
            if (st.streak > 0) {
                row([word(L, 'streak'), part(digits('small', st.streak)), word(L, 'days')], 256, 6, sp);
            } else {
                center(sp, L, 'hint1', 256);
            }
            button(sp, pills, L, 'play', 'g_m', CX, 300, 'start');
            menuRow(sp, pills, L, 360, st.pending);
            statRow(L, st.best, st.total, 412, sp);
        }
    } else if (st.screen === 'tasks') {
        center(sp, L, 'tasks_title', 78);
        row([word(L, 'streak'), part(digits('small', st.streak || 0)), word(L, 'days')], 112, 6, sp);
        var tl = st.tasks || [];
        for (var i = 0; i < tl.length && i < 3; i++) {
            var t = tl[i];
            var y = 140 + i * 68;
            img(sp, t.done ? 'row_g' : 'row_c', 70, y, 326, 56 + BTN_SHADOW);
            rowLeft([part(digits('brown', t.goal)), word(L, 't_' + t.id)], 92, y + 18, 6, sp);
            img(sp, 'bar_' + Math.min(10, Math.floor(10 * t.prog / Math.max(1, t.goal))), 92, y + 34, 160, 12);
            if (t.done) {
                img(sp, 'check', 352, y + 15, 26, 26);
            } else {
                rowLeft([icon(HONEY_ICON), part(digits('brown', t.reward, true))], 320, y + 28, 4, sp);
            }
        }
        button(sp, pills, L, 'back', 'g_s', CX, 372, 'back');
    } else if (st.screen === 'shop') {
        var sh = st.shop;
        center(sp, L, 'shop_title', 72);
        badge(sp, 'honey', CX, 106);
        row([icon(HONEY_ICON), part(digits('gold', st.total))], 106, 6, sp);
        img(sp, 'halo', 168, 136, 130, 130);
        menuBear(sp, sh.id, 266);
        img(sp, 'arrow_l', 92, 180, 36, 42);
        img(sp, 'arrow_r', 338, 180, 36, 42);
        pills.push({ x: 78, y: 160, w: 64, h: 80, act: 'prev' });
        pills.push({ x: 324, y: 160, w: 64, h: 80, act: 'next' });
        center(sp, L, 'o_' + sh.id, 290);
        var n = sh.count;
        for (var k = 0; k < n; k++) {
            img(sp, k === sh.idx ? 'dot_on' : 'dot_off', CX - n * 8 + k * 16 + 3, 310, 10, 10);
        }
        if (sh.worn) {
            button(sp, pills, L, 'worn', 'c_m', CX, 350, '');
        } else if (sh.owned) {
            button(sp, pills, L, 'wear', 'g_s', CX, 350, 'buy');
        } else {
            var bk = sh.afford ? 'g_s' : 'c_m';
            var bb = BTN[bk];
            sp.push({ src: '/common/ui/btn_' + bk + '.png', x: CX - bb[0] / 2, y: 350 - bb[1] / 2, w: bb[0], h: bb[1] + BTN_SHADOW });
            row([word(L, 'buy'), part(digits('brown', sh.price)), icon(HONEY_ICON)], 351, 8, sp);
            pills.push({ x: CX - bb[0] / 2, y: 350 - bb[1] / 2, w: bb[0], h: bb[1], act: 'buy' });
        }
        button(sp, pills, L, 'back', 'c_s', CX, 404, 'back');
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
            statRow(L, st.best, st.total, 362, sp);
        }
    } else if (st.screen === 'settings') {
        center(sp, L, 'settings', 92);
        button(sp, pills, L, 'lang', 'c_l', CX, 156, 'lang');
        button(sp, pills, L, 'vib_' + st.vib, 'c_l', CX, 210, 'vib');
        button(sp, pills, L, st.easy ? 'easy_on' : 'easy_off', 'c_l', CX, 264, 'easy');
        button(sp, pills, L, 'how', 'c_l', CX, 318, 'tutorial');
        button(sp, pills, L, 'back', 'g_s', CX, 384, 'back');
    }
    return { sprites: sp.slice(0, UI_SLOTS), pills: pills.slice(0, PILL_SLOTS) };
}

export default {
    UI_SLOTS: UI_SLOTS,
    PILL_SLOTS: PILL_SLOTS,
    layout: layout,
    digits: digits
};
