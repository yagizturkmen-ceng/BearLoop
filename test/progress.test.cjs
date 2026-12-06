// İstatistik, başarım ve güç yükseltmeleri. node --test test/progress.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-core.cjs');
const Progress = load('progress.js');
const Save = load('save.js');
const Core = load();

test('kayıt yeni alanları onarır', () => {
  const s = Save.parse(JSON.stringify({ v: 1, stats: { score: -5, jumps: '12' }, ach: ['first', 'first', 5], up: { shield: 9 }, achNew: 7 }));
  assert.equal(s.stats.score, 0);
  assert.equal(s.stats.jumps, 12);
  assert.deepEqual([...s.ach], ['first']);
  assert.equal(s.up.shield, 5);
  assert.equal(s.up.magnet, 0);
  assert.equal(s.achNew, 1);
});

test('koşu istatistiklere eklenir, başarımlar bir kez ödül verir', () => {
  const s = Save.defaults();
  s.runs = 1; s.best = 1200;
  Progress.addRun(s, { score: 1200, honey: 55, jumps: 10, slides: 3, close: 1, powers: 2 });
  assert.equal(s.stats.bestHoney, 55);
  const got = Progress.check(s);
  assert.deepEqual([...got.ids], ['first', 's1k', 'h50']);
  assert.equal(s.honey, 30 + 30 + 50);
  assert.equal(s.achNew, 3);
  assert.equal(Progress.check(s).ids.length, 0);
});

test('güç yükseltmesi: fiyat, sınır ve süre', () => {
  const s = Save.defaults();
  s.honey = 250;
  assert.equal(Progress.buyUp(s, 'magnet'), true);
  assert.equal(s.up.magnet, 1);
  assert.equal(s.honey, 50);
  assert.equal(Progress.buyUp(s, 'magnet'), false);   // 400 bal gerek
  s.honey = 99999; s.up.x2 = 4;
  assert.equal(Progress.buyUp(s, 'x2'), true);
  assert.equal(Progress.upPrice(s, 'x2'), 0);
  assert.equal(Progress.buyUp(s, 'x2'), false);
  assert.ok(Progress.check(s).ids.includes('up5'));
  const g = Core.newGame({ seed: 3, up: { magnet: 2, shield: 99 } });
  assert.equal(g.up.shield, 5);
  assert.equal(Core.powerFrames(g.up.magnet), Core.C.POWER_FRAMES + 2 * Core.C.POWER_LEVEL_FRAMES);
  const r = Core.restore(Core.snapshot(g));
  assert.equal(JSON.stringify(r.up), JSON.stringify(g.up));
});
