// Adım → bal: saatin adım sayacından gün içinde atılan adımlar bal kazandırır.
// Sayaç saat yeniden başlayınca 0'a döner; uygulama yalnızca açıkken okur, bu yüzden
// iki okuma arasındaki farkı toplar. Her STEP_PER_HONEY adım 1 bal, günde en çok DAY_MAX.
var STEP_PER_HONEY = 200;
var DAY_MAX = 50;

function fresh() {
    return { day: '', last: -1, today: 0, paid: 0 };
}

// st: kayıttaki save.steps (yoksa fresh()), v: sayaç değeri, key: gün (Tasks.dayKey)
// Dönüş: bu okumada kazanılan bal
function read(st, v, key) {
    v = Math.max(0, Math.floor(Number(v) || 0));
    var delta = 0;
    if (st.last >= 0) {
        delta = v >= st.last ? v - st.last : v;   // küçüldüyse saat yeniden başladı
    }
    st.last = v;
    if (st.day !== key) {
        st.day = key;
        st.today = 0;
        st.paid = 0;
    }
    st.today += Math.min(delta, 100000);
    var earned = Math.min(DAY_MAX, Math.floor(st.today / STEP_PER_HONEY));
    var got = Math.max(0, earned - st.paid);
    st.paid += got;
    return got;
}

function sanitize(o) {
    var st = fresh();
    if (o && typeof o === 'object') {
        // gün anahtarı Tasks.dayKey'den sayı olarak gelir (20261206)
        st.day = typeof o.day === 'number' || (typeof o.day === 'string' && o.day.length < 12) ? o.day : '';
        st.last = typeof o.last === 'number' && o.last >= 0 ? Math.floor(o.last) : -1;
        st.today = Math.max(0, Math.floor(Number(o.today) || 0));
        st.paid = Math.max(0, Math.min(DAY_MAX, Math.floor(Number(o.paid) || 0)));
    }
    return st;
}

export default {
    STEP_PER_HONEY: STEP_PER_HONEY,
    DAY_MAX: DAY_MAX,
    fresh: fresh,
    read: read,
    sanitize: sanitize
};
