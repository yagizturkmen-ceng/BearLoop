// BearLoop - oyundaki yazılar (Türkçe / İngilizce)
// Saat yazıda yalnızca kendi sistem yazı tipini gösterebildiği için bu yazılar
// tools/text_assets.py ile Fredoka yazı tipinde görsel olarak çizilir (common/t/).
// Yazı değişirse aracı yeniden çalıştır; ölçüler logic/textmap.js'e yazılır.
// STYLE: her anahtarın çizim biçimi (boyut ve renk araçta tanımlı).

var TEXT = {
    tr: {
        logo: 'BearLoop',
        play: 'Başla',
        new_run: 'Yeni oyun',
        how_s: 'Nasıl?',
        retry_btn: 'Tekrar',
        resume_btn: 'Devam',
        or_tap: 'ya da ekrana dokun',
        cont_btn: 'Devam et',
        paused: 'Duraklatıldı',
        settings: 'Ayarlar',
        settings_btn: 'Ayarlar',
        hint1: 'Kaydır: şerit · Dokun: zıpla',
        best: 'Rekor',
        msg_best: 'Yeni rekor!',
        msg_bees: 'Arılar yakaladı!',
        msg_hit: 'Çarptın!',
        revive: 'Devam et · 30 bal',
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
        play: 'Play',
        new_run: 'New run',
        how_s: 'How?',
        retry_btn: 'Retry',
        resume_btn: 'Resume',
        or_tap: 'or tap the screen',
        cont_btn: 'Continue',
        paused: 'Paused',
        settings: 'Settings',
        settings_btn: 'Settings',
        hint1: 'Swipe: lane · Tap: jump',
        best: 'Best',
        msg_best: 'New best!',
        msg_bees: 'The bees got you!',
        msg_hit: 'You crashed!',
        revive: 'Continue · 30 honey',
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
    play: 'btnbig', cont_btn: 'btnbig', resume_btn: 'btnbig', retry_btn: 'btnbig',
    new_run: 'btn', revive: 'btn', lang: 'btn', vib_on: 'btn', vib_soft: 'btn', vib_off: 'btn', back: 'btnbig',
    how_s: 'btnsm', settings_btn: 'btnsm',
    or_tap: 'hint', hint1: 'hint',
    best: 'label',
    tip_left: 'tip', tip_jump: 'tip', tip_slide: 'tip', tip_hold: 'tip', tip_ready: 'tip'
};

export default {
    LANGS: ['tr', 'en'],
    TEXT: TEXT,
    STYLE: STYLE
};
