// logic/*.js saat için ES modülü olarak yazıldı (import / export default).
// Node testlerinde aynı dosyaları değiştirmeden yükleyebilmek için küçük bir yükleyici.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default', 'logic');

// name: logic klasöründeki dosya (varsayılan core.js)
module.exports = function loadCore(name) {
  const file = path.join(DIR, name || 'core.js');
  const deps = {};
  const src = fs.readFileSync(file, 'utf8')
    .replace(/^import\s+(\w+)\s+from\s+'\.\/([\w.]+)';$/mg, (m, id, dep) => { deps[id] = loadCore(dep); return ''; })
    .replace(/export default/, 'module.exports =');
  const mod = { exports: {} };
  vm.runInNewContext(src, Object.assign({ module: mod, Math, JSON, Number, isNaN, String, Date, Object }, deps), { filename: file });
  return mod.exports;
};
