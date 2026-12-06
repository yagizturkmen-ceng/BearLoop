// BearLoop - ses efektleri (@system.audio; yalnız MP3, aynı anda tek akış).
// Saat sesi çalamazsa (izin listesi, dosya yolu) hata olayıyla sıradaki yol denenir, hepsi düşerse sessiz kalır.
// Önemli sesler (çarpma, rekor) çalarken önemsizler (bal, zıplama) araya girmez.
var DIRS = ['/common/sfx/', 'common/sfx/'];
var INFO = {
    //        öncelik, süre ms
    jump: [1, 160], slide: [1, 240], honey: [0, 120], tick: [1, 50], go: [2, 180],
    power: [2, 350], chime: [2, 450], hit: [3, 180], over: [4, 600], best: [4, 800]
};
var HONEY_GAP = 110;     // bal dizisinde sesler üst üste binmesin

function create(audio) {
    var s = { audio: audio, dir: 0, dead: !audio, busyTill: 0, busyPri: -1, lastHoney: 0, cur: '' };
    if (audio) {
        try {
            audio.onerror = function () {
                // bu yol çalışmadı: sıradakini dene, hepsi bittiyse kapat
                s.dir++;
                if (s.dir >= DIRS.length) {
                    s.dead = true;
                }
                s.busyTill = 0;
            };
            audio.onended = function () {
                s.busyTill = 0;
            };
        } catch (e) {
            s.dead = true;
        }
    }
    return s;
}

// Çalınacak mı? (saf karar; testlerde kullanılır)
function allow(s, name, now) {
    var inf = INFO[name];
    if (!inf || s.dead) {
        return false;
    }
    if (name === 'honey' && now - s.lastHoney < HONEY_GAP) {
        return false;
    }
    if (now < s.busyTill && inf[0] < s.busyPri) {
        return false;
    }
    return true;
}

function play(s, name, on, now) {
    if (!on || !allow(s, name, now)) {
        return false;
    }
    var inf = INFO[name];
    if (name === 'honey') {
        s.lastHoney = now;
    }
    s.busyTill = now + inf[1];
    s.busyPri = inf[0];
    s.cur = name;
    try {
        s.audio.src = DIRS[s.dir] + name + '.mp3';
        s.audio.play();
    } catch (e) {
        s.dead = true;
        return false;
    }
    return true;
}

function stop(s) {
    if (s && s.audio && !s.dead) {
        try {
            s.audio.stop();
        } catch (e) {
            // yoksay
        }
    }
}

// Çekirdek olayı → ses adı
var EVENT_SFX = {
    honey: 'honey', power: 'power', ltr: 'power', mini: 'power', bal: 'chime', gold: 'chime',
    close: 'tick', tick: 'tick', go: 'go', stumble: 'hit', shieldBreak: 'hit', gameover: 'over'
};

export default {
    DIRS: DIRS,
    INFO: INFO,
    EVENT_SFX: EVENT_SFX,
    create: create,
    allow: allow,
    play: play,
    stop: stop
};
