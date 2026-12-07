// BearLoop - uygulama girişi.
// Oyun modülleri burada bir kez yüklenir; sayfa onları this.$app.$def.L ile alır.
// Böylece saatteki "tek JS sayfası en fazla 48 KB" sınırına sayfa kodu sığar.
import Core from './logic/core.js';
import Save from './logic/save.js';
import Slots from './logic/slots.js';
import Ui from './logic/ui.js';
import Tasks from './logic/tasks.js';
import Outfits from './logic/outfits.js';
import Power from './logic/power.js';
import Progress from './logic/progress.js';
import Perf from './logic/perf.js';
import Steps from './logic/steps.js';
import Meta from './logic/meta.js';
import Sound from './logic/sound.js';

export default {
    L: {
        Core: Core, Save: Save, Slots: Slots, Ui: Ui, Tasks: Tasks, Outfits: Outfits, Power: Power,
        Progress: Progress, Perf: Perf, Steps: Steps, Meta: Meta, Sound: Sound
    },
    onCreate() {
        console.info('BearLoop: uygulama basladi');
    },
    onDestroy() {
        console.info('BearLoop: uygulama kapandi');
    }
};
