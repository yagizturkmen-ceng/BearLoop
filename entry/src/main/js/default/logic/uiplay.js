// BearLoop - koşu ekranı göstergesi (skor, bal, ipucu, mini görev) ve duraklatma yerleşimi.
// logic/ui.js'in 'play' ve 'pause' bölümünün aynısı; oyun sayfası saatin 48 KB sayfa
// sınırına sığsın diye menü yerleşimleri olmadan ayrı tutulur. test/uiplay.test.cjs iki
// modülün aynı çıktıyı verdiğini denetler. Platformdan bağımsız, ES5.

import TM from './tmplay.js';

var CX = 233;
var HONEY_ICON = { src: '/common/honey_2.png', w: 18, h: 22 };
var BTN_SHADOW = 6;
var BTN = { g_tip: [300, 50], g_s: [220, 52] };
var BADGE = { hud: [130, 48], honey: [78, 28] };
var STROKED = { hud: true, big: true, mini: true };

function label(lang, key, y) {
    var s = TM.lbl[lang][key];
    return { src: '/common/t/' + lang + '_' + key + '.png', x: Math.round(CX - s[0] / 2), y: y, w: s[0], h: s[1] };
}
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
        x += w - (STROKED[cls] ? Math.round(d.h / 9) : 0);
    }
    return out;
}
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

// st: { screen: 'play'|'pause', lang, score, honey, tip, note, close, mini, left, ltr }
function layout(st) {
    var L = st.lang === 'en' ? 'en' : 'tr';
    var sp = [];
    var pills = [];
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
        row([part(digits('mini', st.left)), word(L, 'time_left')], 136, 6, sp);
    }
    if (st.ltr > 0) {
        for (var li = 0; li < 3; li++) {
            var lc = 'bal'.charAt(li);
            sp.push({ src: li < st.ltr ? '/common/ltr_' + lc + '_3.png' : '/common/ui/ltr_' + lc + '_d.png', x: 282 + li * 24, y: 86, w: 25, h: 25 });
        }
    }
    if (st.screen === 'pause') {
        center(sp, L, 'paused', 172);
        button(sp, pills, L, 'resume_btn', 'g_s', CX, 250, 'resume');
        center(sp, L, 'or_tap', 314);
    }
    return { sprites: sp, pills: pills };
}

export default {
    UI_SLOTS: 20,
    PILL_SLOTS: 1,
    layout: layout
};
