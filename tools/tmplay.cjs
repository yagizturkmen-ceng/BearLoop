// logic/textmap.js'ten koşu ekranının (oyun sayfası) ihtiyacı olan ölçüleri logic/tmplay.js'e çıkarır.
// Oyun sayfası saatin 48 KB sayfa sınırına sığsın diye tam tablo yerine bu alt küme kullanılır.
// Kullanım: node tools/tmplay.cjs  (textmap.js değişince yeniden çalıştır; test/uiplay.test.cjs denetler)
const fs = require('fs');
const path = require('path');
const TM = require('../test/load-core.cjs')('textmap.js');
const DIG = ['hud', 'gold', 'mini'];
const KEY = /^(tip_|m_)|^(gold_got|bal_done|close|mini_done|time_left|paused|resume_btn|or_tap)$/;
const out = { dig: {}, lbl: {} };
DIG.forEach((k) => { out.dig[k] = TM.dig[k]; });
Object.keys(TM.lbl).forEach((lang) => {
  out.lbl[lang] = {};
  Object.keys(TM.lbl[lang]).filter((k) => KEY.test(k)).forEach((k) => { out.lbl[lang][k] = TM.lbl[lang][k]; });
});
const file = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default', 'logic', 'tmplay.js');
fs.writeFileSync(file, '// BearLoop - koşu ekranı yazı ölçüleri (textmap.js alt kümesi). tools/tmplay.cjs üretir, elle değiştirme.\nexport default ' + JSON.stringify(out) + ';\n');
console.log('tmplay.js', fs.statSync(file).size, 'bayt');
