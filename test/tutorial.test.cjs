// BearLoop ilk açılış öğreticisi testleri: node --test test/tutorial.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('./load-core.cjs')();

// Kusursuz oyuncu: ipucu çıkınca istenen hareketi yapar; uzun basmada platform gibi duraklatıp 3-2-1 ile döner
function play(g, maxFrames, opts) {
  opts = opts || {};
  const tips = [], events = [];
  for (let f = 0; f < maxFrames && !g.over; f++) {
    const tip = Core.view(g).hud.tip;
    if (tip && tip !== 'ready' && g.tutWait) {
      if (tips[tips.length - 1] !== tip) tips.push(tip);
      if (opts.idle && f < opts.idle) { events.push(...Core.step(g)); continue; }
      const ev = Core.input(g, tip);
      events.push(...ev);
      if (tip === 'hold') Core.countdown(g);
    }
    events.push(...Core.step(g));
    if (events.includes('tutDone') && opts.stopAtDone) break;
  }
  return { tips, events };
}

test('öğretici: kusursuz oyuncu 4 adımı geçer, hiç çarpmaz, sonra gerçek koşu başlar', () => {
  const g = Core.newGame({ seed: 11, tutorial: true });
  const r = play(g, 3000, { stopAtDone: true });
  assert.ok(!g.over, 'öğreticide oyun bitmemeli');
  assert.deepEqual(r.tips, ['left', 'jump', 'slide', 'hold']);
  assert.equal(r.events.filter((e) => e === 'tip').length, 4);
  assert.equal(r.events.filter((e) => e === 'tutDone').length, 1);
  assert.equal(g.tut, 0); assert.equal(g.score, 0); assert.ok(g.frame <= 1);
  // sonra normal nesneler gelir
  for (let i = 0; i < 200 && !g.over; i++) Core.step(g);
  assert.ok(g.objs.length > 0 && g.objs.every((o) => !o.tut));
});

test('öğretici: yaklaşırken ve yanlış hareket yok sayılır', () => {
  const g = Core.newGame({ seed: 2, tutorial: true });
  for (let i = 0; i < 30; i++) { Core.input(g, 'jump'); Core.input(g, 'right'); Core.step(g); }
  assert.equal(g.act, 'run'); assert.equal(g.lane, 0);
  while (!g.tutWait) Core.step(g);
  assert.equal(Core.view(g).hud.tip, 'left');
  Core.input(g, 'right'); Core.input(g, 'jump'); Core.input(g, 'slide');
  assert.ok(g.tutWait && g.lane === 0 && g.act === 'run');
  Core.input(g, 'left');
  assert.ok(!g.tutWait && g.lane === -1);
});

test('öğretici: beklerken dünya donuk kalır, oyuncu ne kadar beklerse beklesin', () => {
  const g = Core.newGame({ seed: 4, tutorial: true });
  while (!g.tutWait) Core.step(g);
  const z = g.objs[0].z, frame = g.frame, score = g.score;
  for (let i = 0; i < 500; i++) Core.step(g);
  assert.equal(g.objs[0].z, z); assert.equal(g.frame, frame); assert.equal(g.score, score);
  assert.ok(!g.over);
});

test('öğretici: yarıda kapanırsa kaldığı adımdan devam eder', () => {
  const g = Core.newGame({ seed: 5, tutorial: true });
  const r1 = play(g, 200);
  const step = g.tut;
  assert.ok(step >= 2 && !g.over);
  const h = Core.restore(Core.snapshot(g));
  assert.equal(h.tut, step);
  for (let i = 0; i < 45; i++) Core.step(h); // 3-2-1
  const r2 = play(h, 3000, { stopAtDone: true });
  assert.ok(!h.over && r2.events.includes('tutDone'));
  assert.ok(r1.tips.length + r2.tips.length >= 4);
});

test('öğreticisiz koşuda ipucu yok', () => {
  const g = Core.newGame({ seed: 6 });
  for (let i = 0; i < 100; i++) { Core.step(g); assert.equal(Core.view(g).hud.tip, ''); }
});
