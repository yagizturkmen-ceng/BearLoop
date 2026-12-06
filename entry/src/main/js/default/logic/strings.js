// BearLoop - oyundaki yazılar (Türkçe / İngilizce)
// Saat yazıda yalnızca kendi sistem yazı tipini gösterebildiği için bu yazılar
// tools/text_assets.py ile Fredoka yazı tipinde görsel olarak çizilir (common/t/).
// Yazı değişirse aracı yeniden çalıştır; ölçüler logic/textmap.js'e yazılır.
// STYLE: her anahtarın çizim biçimi (boyut ve renk araçta tanımlı).

var TEXT = {
    tr: {
        logo: 'BearLoop',
        paused: 'Duraklatıldı',
        resume: 'Dokun: 3-2-1, devam',
        cont: 'Kaldığın yerden devam',
        or_new: 'ya da yeni koşu için dokun',
        how: 'Nasıl oynanır?',
        settings: 'Ayarlar',
        settings_btn: 'Ayarlar',
        hint1: 'Kaydır: şerit · Dokun: zıpla',
        hint2: 'Aşağı: kay · Uzun bas: dur',
        start: 'Başlamak için dokun',
        best: 'Rekor',
        msg_best: 'Yeni rekor!',
        msg_bees: 'Arılar yakaladı!',
        msg_hit: 'Çarptın!',
        revive: 'Devam et (30 bal)',
        retry: 'Tekrar için dokun',
        lang: 'Dil: Türkçe',
        vib_on: 'Titreşim: Açık',
        vib_soft: 'Titreşim: Hafif',
        vib_off: 'Titreşim: Kapalı',
        back: 'Geri',
        tip_left: 'Sola kaydır',
        tip_jump: 'Dokun: zıpla',
        tip_slide: 'Aşağı kaydır: kay',
        tip_hold: 'Uzun bas: duraklat',
        tip_ready: 'Hazırsın, koş!'
    },
    en: {
        logo: 'BearLoop',
        paused: 'Paused',
        resume: 'Tap: 3-2-1, resume',
        cont: 'Continue your run',
        or_new: 'or tap for a new run',
        how: 'How to play',
        settings: 'Settings',
        settings_btn: 'Settings',
        hint1: 'Swipe: lane · Tap: jump',
        hint2: 'Down: slide · Hold: pause',
        start: 'Tap to start',
        best: 'Best',
        msg_best: 'New best!',
        msg_bees: 'The bees got you!',
        msg_hit: 'You crashed!',
        revive: 'Continue (30 honey)',
        retry: 'Tap to try again',
        lang: 'Language: English',
        vib_on: 'Vibration: On',
        vib_soft: 'Vibration: Soft',
        vib_off: 'Vibration: Off',
        back: 'Back',
        tip_left: 'Swipe left',
        tip_jump: 'Tap: jump',
        tip_slide: 'Swipe down: slide',
        tip_hold: 'Hold: pause',
        tip_ready: 'Ready, run!'
    }
};

var STYLE = {
    logo: 'logo',
    paused: 'title', settings: 'title', msg_best: 'title', msg_bees: 'title', msg_hit: 'title',
    cont: 'btn', how: 'btn', settings_btn: 'btn', revive: 'btn', lang: 'btn', vib_on: 'btn', vib_soft: 'btn', vib_off: 'btn', back: 'btn',
    resume: 'start', start: 'start', retry: 'start',
    or_new: 'hint', hint1: 'hint', hint2: 'hint',
    best: 'label',
    tip_left: 'tip', tip_jump: 'tip', tip_slide: 'tip', tip_hold: 'tip', tip_ready: 'tip'
};

export default {
    LANGS: ['tr', 'en'],
    TEXT: TEXT,
    STYLE: STYLE
};
