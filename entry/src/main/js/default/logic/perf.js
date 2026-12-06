// Kare bütçesi ölçümü: döngü adımları arasındaki gerçek süreyi izler.
// 50 karelik pencerenin ortalaması bütçeyi (FRAME_MS) belirgin aşarsa iki pencere üst üste,
// "düşük kalite"ye geçilir (platform çizimi seyreltir). Hızlanınca geri döner.
var WINDOW = 50;
var SLOW = 1.35;     // ortalama > bütçe x 1.35: yavaş
var FAST = 1.1;      // ortalama < bütçe x 1.1: yeniden normal

function create(budget) {
    return { budget: budget, last: 0, sum: 0, n: 0, slowRuns: 0, low: false, avg: 0 };
}

// Her adımda çağrılır; pencere bitince { avg, low } döner (kayıt için), yoksa null
function tick(p, now) {
    if (p.last > 0) {
        var dt = now - p.last;
        if (dt > 0 && dt < 1000) {          // duraklatma/arka plan boşluklarını sayma
            p.sum += dt;
            p.n++;
        }
    }
    p.last = now;
    if (p.n < WINDOW) {
        return null;
    }
    p.avg = p.sum / p.n;
    p.sum = 0;
    p.n = 0;
    if (p.avg > p.budget * SLOW) {
        p.slowRuns++;
        if (p.slowRuns >= 2) {
            p.low = true;
        }
    } else {
        p.slowRuns = 0;
        if (p.avg < p.budget * FAST) {
            p.low = false;
        }
    }
    return { avg: Math.round(p.avg * 10) / 10, low: p.low };
}

// Döngü durunca (duraklatma) sonraki adım boşluğu sayılmasın
function pause(p) {
    p.last = 0;
}

export default {
    WINDOW: WINDOW,
    create: create,
    tick: tick,
    pause: pause
};
