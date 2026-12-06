// BearLoop - menü, duraklatma, oyun sonu, ayarlar ve skor göstergesinin yerleşimi.
// Yazılar ve rakamlar önceden çizilmiş görseller (common/t/); bu modül hangi görselin
// nereye geleceğini hesaplar. Platform yalnızca sabit görsel yuvalarına (u0..) ve
// düğme alanlarına (p0..) aktarır. Platformdan bağımsız, ES5.

import TM from './textmap.js';

var UI_SLOTS = 30;           // görsel yuvası
var PILL_SLOTS = 3;          // dokunulabilir düğme
var CX = 233;
var PILL_W = 270;
var PILL_H = 44;
var HONEY_ICON = { src: '/common/honey_2.png', w: 21, h: 25 };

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
        x += w - Math.round(d.h / 9);   // kontur payı kadar sıkıştır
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

function center(list, lang, key, cy) {
    var l = label(lang, key, 0);
    l.y = Math.round(cy - l.h / 2);
    list.push(l);
}
function pill(sprites, pills, lang, key, cy, act) {
    pills.push({ x: CX - PILL_W / 2, y: Math.round(cy - PILL_H / 2), w: PILL_W, h: PILL_H, act: act });
    center(sprites, lang, key, cy);
}

// st: { screen: 'menu'|'play'|'pause'|'over'|'settings', lang, hasRun, best, total,
//       score, honey, runHoney, canRevive, msg: 'best'|'bees'|'hit', vib, tip }
function layout(st) {
    var L = st.lang === 'en' ? 'en' : 'tr';
    var sp = [];
    var pills = [];
    if (st.screen === 'play' || st.screen === 'pause') {
        row([part(digits('hud', st.score))], 50, 0, sp);
        row([icon(HONEY_ICON), part(digits('small', st.honey))], 92, 6, sp);
        if (st.tip) {
            center(sp, L, 'tip_' + st.tip, 174);
        }
    }
    if (st.screen === 'pause') {
        center(sp, L, 'paused', 205);
        center(sp, L, 'resume', 255);
    } else if (st.screen === 'menu') {
        sp.push({ src: '/common/bear_menu.png', x: CX - 35, y: 64, w: 70, h: 77 });
        center(sp, L, 'logo', 166);
        if (st.hasRun) {
            pill(sp, pills, L, 'cont', 214, 'continue');
            center(sp, L, 'or_new', 252);
            pill(sp, pills, L, 'settings_btn', 292, 'settings');
            row([word(L, 'best'), part(digits('tiny', st.best)), icon(HONEY_ICON), part(digits('tiny', st.total))], 344, 8, sp);
        } else {
            center(sp, L, 'hint1', 205);
            center(sp, L, 'hint2', 230);
            pill(sp, pills, L, 'how', 266, 'tutorial');
            pill(sp, pills, L, 'settings_btn', 314, 'settings');
            row([word(L, 'best'), part(digits('tiny', st.best)), icon(HONEY_ICON), part(digits('tiny', st.total))], 356, 8, sp);
            center(sp, L, 'start', 386);
        }
    } else if (st.screen === 'over') {
        center(sp, L, 'msg_' + st.msg, 96);
        row([part(digits('big', st.score))], 148, 0, sp);
        row([icon(HONEY_ICON), part(digits('small', st.runHoney, true)), part([]), icon(HONEY_ICON), part(digits('small', st.total))], 202, 8, sp);
        row([word(L, 'best'), part(digits('small', st.best))], 238, 8, sp);
        if (st.canRevive) {
            pill(sp, pills, L, 'revive', 290, 'revive');
        }
        center(sp, L, 'retry', 346);
    } else if (st.screen === 'settings') {
        center(sp, L, 'settings', 110);
        pill(sp, pills, L, 'lang', 175, 'lang');
        pill(sp, pills, L, 'vib_' + st.vib, 232, 'vib');
        pill(sp, pills, L, 'back', 320, 'back');
    }
    return { sprites: sp.slice(0, UI_SLOTS), pills: pills.slice(0, PILL_SLOTS) };
}

export default {
    UI_SLOTS: UI_SLOTS,
    PILL_SLOTS: PILL_SLOTS,
    layout: layout,
    digits: digits
};
