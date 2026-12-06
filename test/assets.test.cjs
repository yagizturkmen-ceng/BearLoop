// BearLoop görseller ve paket boyutu bütçesi: node --test test/assets.test.cjs
// Yeni görsel eklemeden önce bu test çalıştırılır; bütçe aşılırsa test düşer.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Core = require('./load-core.cjs')();

const ROOT = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default');
const COMMON = path.join(ROOT, 'common');
const HML = fs.readFileSync(path.join(ROOT, 'pages', 'index', 'index.hml'), 'utf8');

// Bütçe: GT4 paket sınırı ~10 MB; renk seçenekleri ve yeni sahneler için pay bırakıldı
const BUDGET_TOTAL = 2.5 * 1024 * 1024;  // common/ içindeki tüm PNG'ler
const BUDGET_FILE = 48 * 1024;           // tek görsel

test('sayfadaki sabit yuva sayıları çekirdekle aynı', () => {
  const count = (re) => (HML.match(re) || []).length;
  assert.equal(count(/show="\{\{i\d+\.on\}\}"/g), Core.C.ITEM_SLOTS);
  assert.equal(count(/show="\{\{t\d+\.on\}\}"/g), Core.C.TREE_SLOTS);
  assert.equal(count(/show="\{\{m\d+\.on\}\}"/g), Core.C.MARK_SLOTS);
  assert.ok(!/for="/.test(HML), 'sahnede for döngüsü kalmamalı');
});

test('çekirdeğin istediği her görsel common/ içinde var', () => {
  const need = new Set();
  for (const n of ['rock', 'log', 'branch', 'honey', 'pu_shield', 'pu_magnet', 'pu_x2', 'tree_a', 'tree_b', 'tree_c']) {
    for (let i = 0; i < 9; i++) need.add(`${n}_${i}.png`);
  }
  Object.keys(Core.BEAR).forEach((k) => need.add(`bear_${k}.png`));
  ['bg_a', 'bg_b', 'bg_c', 'bees_0', 'bees_1', 'count_1', 'count_2', 'count_3', 'bear_menu',
    'hud_shield', 'hud_magnet', 'hud_x2'].forEach((n) => need.add(n + '.png'));
  const missing = [...need].filter((f) => !fs.existsSync(path.join(COMMON, f)));
  assert.deepEqual(missing, []);
  const srcs = HML.match(/\/common\/[\w]+\.png/g) || [];
  srcs.forEach((s) => assert.ok(fs.existsSync(path.join(ROOT, s)), s));
});

test('paket boyutu bütçesi', () => {
  let total = 0;
  const big = [];
  for (const f of fs.readdirSync(COMMON)) {
    if (!f.endsWith('.png')) continue;
    const n = fs.statSync(path.join(COMMON, f)).size;
    total += n;
    if (n > BUDGET_FILE) big.push(`${f} ${(n / 1024).toFixed(1)} KB`);
  }
  assert.deepEqual(big, [], 'tek görsel sınırı aşıldı (tools/compress_png.py ile sıkıştır)');
  assert.ok(total <= BUDGET_TOTAL, `toplam ${(total / 1024).toFixed(0)} KB > ${(BUDGET_TOTAL / 1024).toFixed(0)} KB`);
});
