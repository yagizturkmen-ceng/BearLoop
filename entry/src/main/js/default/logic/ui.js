// BearLoop - menü, duraklatma, oyun sonu, ayarlar ve skor göstergesinin yerleşimi.
// Yazılar ve rakamlar önceden çizilmiş görseller (common/t/); bu modül hangi görselin
// nereye geleceğini hesaplar. Platform yalnızca sabit görsel yuvalarına (u0..) ve
// düğme alanlarına (p0..) aktarır. Platformdan bağımsız, ES5.

import TM from './textmap.js';

var UI_SLOTS = 30;           // görsel yuvası
var PILL_SLOTS = 4;          // dokunulabilir düğme alanı
var CX = 233;
var HONEY_ICON = { src: '/common/honey_2.png', w: 18, h: 22 };
// "bal peteği" düğme ve rozet görselleri (tools/ui_assets.py ile aynı ölçüler)
var BTN_SHADOW = 6;
var BTN = { g_l: [270, 52], g_m: [250, 52], g_s: [220, 52], g_tip: [300, 50], c_l: [270, 48], c_m: [200, 44], c_s: [118, 42] };
var BADGE = { hud: [130, 48], honey: [78, 28], stat: [190, 34] };
var MENU_BEAR = { src: '/common/bear_menu.png', w: 77, h: 124 };
var STROKED = { hud: true, big: true };   // konturlu rakamlar biraz sıkıştırılır

function label(lang, key, y) {
    var s = TM.lbl[lang][key];
    return { src: '/common/t/' + lang + '_' + key + '.png', x: Math.round(CX - s[0] / 2), y: y, w: s[0], h: s[1] };
}

// Sayıyı rakam görsellerine böler (soldan sağa), x'ler 0'dan başlar
function digits(cls, value, plus) {
    var d = TM.dig[cls];
    var str = (plus ? '+' : '') + String(Math.max(0, Math.floor(value)));
    var out = [];
    var x = 0;
    for (var i = 0; i < str.length; i++) {
        var name = str.charAt(i) === '+' ? 'plus' : str.charAt(i);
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
        }
    }
    if (st.screen === 'pause') {
        center(sp, L, 'paused', 172);
        button(sp, pills, L, 'resume_btn', 'g_s', CX, 250, 'resume');
        center(sp, L, 'or_tap', 314);
    } else if (st.screen === 'menu') {
        if (st.hasRun) {
            sp.push({ src: MENU_BEAR.src, x: CX - Math.round(MENU_BEAR.w / 2), y: 46, w: MENU_BEAR.w, h: MENU_BEAR.h });
            center(sp, L, 'logo', 202);
            button(sp, pills, L, 'cont_btn', 'g_l', CX, 262, 'continue');
            button(sp, pills, L, 'new_run', 'c_m', CX, 322, 'newrun');
            button(sp, pills, L, 'how_s', 'c_s', 170, 378, 'tutorial');
            button(sp, pills, L, 'settings_btn', 'c_s', 296, 378, 'settings');
        } else {
            sp.push({ src: MENU_BEAR.src, x: CX - Math.round(MENU_BEAR.w / 2), y: 54, w: MENU_BEAR.w, h: MENU_BEAR.h });
            center(sp, L, 'logo', 216);
            center(sp, L, 'hint1', 258);
            button(sp, pills, L, 'play', 'g_m', CX, 304, 'start');
            button(sp, pills, L, 'how_s', 'c_s', 170, 364, 'tutorial');
            button(sp, pills, L, 'settings_btn', 'c_s', 296, 364, 'settings');
            statRow(L, st.best, st.total, 414, sp);
        }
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
        center(sp, L, 'settings', 108);
        button(sp, pills, L, 'lang', 'c_l', CX, 184, 'lang');
        button(sp, pills, L, 'vib_' + st.vib, 'c_l', CX, 248, 'vib');
        button(sp, pills, L, 'back', 'g_s', CX, 330, 'back');
    }
    return { sprites: sp.slice(0, UI_SLOTS), pills: pills.slice(0, PILL_SLOTS) };
}

export default {
    UI_SLOTS: UI_SLOTS,
    PILL_SLOTS: PILL_SLOTS,
    layout: layout,
    digits: digits
};
