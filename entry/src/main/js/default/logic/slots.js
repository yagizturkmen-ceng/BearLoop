// BearLoop - sabit görsel yuvaları
// Saat her karede yeni öğe yaratmasın diye ekranda sabit sayıda görsel yuvası var.
// Bu modül her nesneyi mümkün olduğunca aynı yuvada tutar; böylece bir nesne
// doğunca ya da geçip gidince diğer yuvaların görseli boşuna değişmez.
// Çizim sırası korunur: listede önce gelen (uzaktaki) nesne daha küçük numaralı
// yuvaya düşer, yani yakındakiler her zaman üstte çizilir.
// Platformdan bağımsızdır; saat ve Android aynı kodu kullanır. ES5.

function create(n) {
    return { n: n, slotOf: {} };
}

// ids: bu karede çizilecek nesnelerin numaraları, arkadan öne sırayla (en fazla n).
// Dönen dizi: her nesnenin yuva numarası (0..n-1), aynı sırayla ve artan.
function assign(pool, ids) {
    var n = pool.n;
    var k = Math.min(ids.length, n);
    var old = pool.slotOf;
    var out = [];
    var ok = true;
    var lo = -1;
    var i;
    // 1) eski yuvalar artan sırada mı?
    for (i = 0; i < k; i++) {
        var s = old[ids[i]];
        if (s === undefined) {
            out.push(-1);
        } else if (s > lo) {
            out.push(s);
            lo = s;
        } else {
            ok = false;
            break;
        }
    }
    // 2) yeni gelenleri komşularının arasındaki boşluğa yerleştir
    if (ok) {
        var prev = -1;
        i = 0;
        while (i < k) {
            if (out[i] >= 0) {
                prev = out[i];
                i++;
                continue;
            }
            var j = i;
            while (j < k && out[j] < 0) {
                j++;
            }
            var hi = j < k ? out[j] : n;
            var run = j - i;
            if (hi - prev - 1 < run) {
                ok = false;
                break;
            }
            for (var m = 0; m < run; m++) {
                out[i + m] = hi - run + m;
            }
            prev = out[j - 1];
            i = j;
        }
    }
    // 3) sığmadıysa hepsini üst uca topla: alttaki boş yuvalar yeni gelenlere kalır
    if (!ok) {
        out = [];
        for (i = 0; i < k; i++) {
            out.push(n - k + i);
        }
    }
    var map = {};
    for (i = 0; i < k; i++) {
        map[ids[i]] = out[i];
    }
    pool.slotOf = map;
    return out;
}

export default {
    create: create,
    assign: assign
};
