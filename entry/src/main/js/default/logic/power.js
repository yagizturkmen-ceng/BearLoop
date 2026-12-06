// Pil dostu mod: pil %20'nin altındaysa ve şarj olmuyorsa
// oyun mantığı aynı hızda sürer, ekran 3 karenin 2'sinde çizilir,
// titreşim "Hafif"e iner (kapalıysa kapalı kalır).
var LOW_LEVEL = 0.2;

function isLow(status) {
    if (!status || typeof status.level !== 'number') {
        return false;
    }
    return !status.charging && status.level < LOW_LEVEL;
}

function shouldRender(frame, low) {
    return !low || frame % 3 !== 2;
}

function vib(setting, low) {
    return low && setting === 'on' ? 'soft' : setting;
}

export default {
    LOW_LEVEL: LOW_LEVEL,
    isLow: isLow,
    shouldRender: shouldRender,
    vib: vib
};
