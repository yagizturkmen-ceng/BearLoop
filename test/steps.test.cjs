// Adım → bal. node --test test/steps.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const Steps = require('./load-core.cjs')('steps.js');
const D = '2026-12-06', E = '2026-12-07';

test('ilk okuma taban alınır, sonraki farklar bal olur', () => {
  const st = Steps.fresh();
  assert.equal(Steps.read(st, 5000, D), 0);
  assert.equal(Steps.read(st, 5450, D), 2);     // 450 adım
  assert.equal(Steps.read(st, 5650, D), 1);     // toplam 650: 3 bal
  assert.equal(Steps.read(st, 5650, D), 0);     // aynı değer: yeni bal yok
});

test('saat yeniden başlayınca sayaç küçülür, yeni değer fark sayılır', () => {
  const st = Steps.fresh();
  Steps.read(st, 9000, D);
  assert.equal(Steps.read(st, 400, D), 2);
});

test('günlük sınır ve gün değişimi', () => {
  const st = Steps.fresh();
  Steps.read(st, 0, D);
  assert.equal(Steps.read(st, 50000, D), Steps.DAY_MAX);
  assert.equal(Steps.read(st, 60000, D), 0);
  assert.equal(Steps.read(st, 60600, E), 3);   // yeni gün: sınır sıfırlandı
});

test('bozuk kayıt onarılır', () => {
  const st = Steps.sanitize({ day: {}, last: -3, today: 'x', paid: 999 });
  assert.equal(st.last, -1);
  assert.equal(st.paid, Steps.DAY_MAX);
  assert.equal(st.day, '');
});

test('sayı gün anahtarı kayıttan geri gelince birikim sürer', () => {
  let st = Steps.fresh();
  Steps.read(st, 0, 20261206);
  Steps.read(st, 150, 20261206);
  st = Steps.sanitize(JSON.parse(JSON.stringify(st)));
  assert.equal(Steps.read(st, 300, 20261206), 1);   // 150 + 150 = 300 adım
});
