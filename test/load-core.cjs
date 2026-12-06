// logic/core.js saat için ES modülü olarak yazıldı (export default).
// Node testlerinde aynı dosyayı değiştirmeden yükleyebilmek için küçük bir yükleyici.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// name: logic klasöründeki dosya (varsayılan core.js)
module.exports = function loadCore(name) {
  const file = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default', 'logic', name || 'core.js');
  const src = fs.readFileSync(file, 'utf8').replace(/export default/, 'module.exports =');
  const mod = { exports: {} };
  vm.runInNewContext(src, { module: mod, Math, JSON, Number, isNaN }, { filename: file });
  return mod.exports;
};
