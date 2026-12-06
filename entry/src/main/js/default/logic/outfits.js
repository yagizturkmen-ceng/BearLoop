// BearLoop - dükkân kostümleri (patron onayladı). Kareler: klasik common/, diğerleri common/o/<id>/.
// Ölçüler logic/bearmap.js'te (tools/outfit_frames.py üretir).
import BM from './bearmap.js';

var LIST = [
    { id: 'classic', price: 0 },
    { id: 'forest', price: 150 },
    { id: 'winter', price: 200 },
    { id: 'sailor', price: 250 },
    { id: 'sport', price: 300 },
    { id: 'night', price: 400 },
    { id: 'candy', price: 500 },
    { id: 'king', price: 1000 },
    { id: 'panda', price: 800 },
    { id: 'polar', price: -1, season: 'winter' }   // satılmaz: kış haftası ödülü (Meta.addSeason)
];

function ready(id) {
    return !!BM.bear[id];
}
// Kareleri paketlenmiş kostümler (dükkânda yalnız bunlar görünür)
function available() {
    var out = [];
    for (var i = 0; i < LIST.length; i++) {
        if (ready(LIST[i].id)) {
            out.push(LIST[i]);
        }
    }
    return out;
}
function dir(id) {
    return id === 'classic' || !ready(id) ? '/common/' : '/common/o/' + id + '/';
}
function bearSize(id, key) {
    var t = BM.bear[ready(id) ? id : 'classic'];
    return t[key] || BM.bear.classic[key];
}
function menu(id) {
    var s = BM.menu[ready(id) ? id : 'classic'];
    return { src: dir(id) + 'bear_menu.png', w: s[0], h: s[1] };
}
function season(id) {
    for (var i = 0; i < LIST.length; i++) {
        if (LIST[i].id === id) {
            return LIST[i].season || '';
        }
    }
    return '';
}
function price(id) {
    for (var i = 0; i < LIST.length; i++) {
        if (LIST[i].id === id) {
            return LIST[i].price;
        }
    }
    return -1;
}

export default {
    LIST: LIST,
    available: available,
    ready: ready,
    dir: dir,
    bearSize: bearSize,
    menu: menu,
    price: price,
    season: season
};
