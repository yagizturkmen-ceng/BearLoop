// Günlük görev ve seri testleri: node --test test/tasks.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./load-core.cjs')('tasks.js');

test('görevler: her gün aynı 3 farklı görev', () => {
  const a = T.forDay(20261206), b = T.forDay(20261206), c = T.forDay(20261207);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(new Set(a.map((t) => t.id)).size, 3);
  assert.notEqual(JSON.stringify(a), JSON.stringify(c));
});

test('görevler: önceki gün ay ve yıl sınırında doğru', () => {
  assert.equal(T.prevDay(20260301), 20260228);
  assert.equal(T.prevDay(20270101), 20261231);
});

test('görevler: ilerleme, ödül ve seri', () => {
  const save = { honey: 0 };
  const key = 20261206;
  const list = T.refresh(save, key).list;
  const big = { score: 99999, honey: 999, jumps: 999, slides: 999, powers: 999 };
  let got = 0, done = 0;
  for (let i = 0; i < 10; i++) { const r = T.apply(save, big, key); got += r.honey; done += r.done.length; }  // 'runs' görevi koşu sayar
  const rewards = list.reduce((n, t) => n + t.reward, 0);
  assert.equal(done, 3);
  assert.equal(got, rewards + T.STREAK_BONUS * 1);
  assert.equal(save.daily.streak, 1);
  // aynı gün tekrar ödül yok
  assert.equal(T.apply(save, big, key).honey, 0);
  // ertesi gün seri 2, bir gün atlanınca sıfırlanıp 1
  for (let i = 0; i < 10; i++) T.apply(save, big, 20261207);
  assert.equal(save.daily.streak, 2);
  for (let i = 0; i < 10; i++) T.apply(save, big, 20261209);
  assert.equal(save.daily.streak, 1);
});

test('görevler: tek koşu hedefi en iyiyi, toplam hedef birikimi sayar', () => {
  const save = {};
  const key = 20261206;
  const d = T.refresh(save, key);
  d.list = [{ id: 'score', goal: 800, reward: 30, prog: 0, done: 0 }, { id: 'jumps', goal: 10, reward: 20, prog: 0, done: 0 }];
  T.apply(save, { score: 500, honey: 0, jumps: 6, slides: 0, powers: 0 }, key);
  T.apply(save, { score: 300, honey: 0, jumps: 6, slides: 0, powers: 0 }, key);
  assert.equal(d.list[0].prog, 500);
  assert.equal(d.list[1].done, 1);
});
