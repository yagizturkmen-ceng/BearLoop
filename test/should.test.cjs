// Should maddeleri: kıl payı bonusu, kolay mod. node --test test/should.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('./load-core.cjs')();
const C = Core.C;

function onlyRock(lane) {
  const g = Core.newGame({ seed: 5 });
  g.frame = 200; g.spawnIn = 1e9; g.objs = []; g.speed = 0.02;
  g.objs.push({ id: 1, type: 'rock', lane, z: 0.7, done: false });
  return g;
}

test('kıl payı: kaya gelmeden hemen önce şerit değiştirince +bal', () => {
  const g = onlyRock(0);
  let ev = [];
  while (g.objs[0] && g.objs[0].z < C.HIT_Z_MIN - 0.03) Core.step(g);
  Core.input(g, 'left');
  for (let i = 0; i < 20; i++) ev = ev.concat(Core.step(g));
  assert.ok(ev.includes('close'));
  assert.equal(g.honey, C.CLOSE_HONEY);
  assert.ok(Core.view(g).hud.close);
});

test('kıl payı: çok önceden kaçınca bonus yok', () => {
  const g = onlyRock(0);
  Core.input(g, 'left');
  let ev = [];
  for (let i = 0; i < 40; i++) ev = ev.concat(Core.step(g));
  assert.ok(!ev.includes('close'));
  assert.equal(g.honey, 0);
});

test('kolay mod: hız %80', () => {
  const a = Core.newGame({ seed: 1 }), b = Core.newGame({ seed: 1, easy: true });
  for (let i = 0; i < 600; i++) { a.shieldT = b.shieldT = 1000; Core.step(a); Core.step(b); }
  assert.ok(Math.abs(b.speed - a.speed * C.EASY_SPEED) < 1e-9);
});

const Power = require('./load-core.cjs')('power.js');
test('pil dostu mod: %20 altı ve şarjsız', () => {
  assert.equal(Power.isLow({ level: 0.15, charging: false }), true);
  assert.equal(Power.isLow({ level: 0.15, charging: true }), false);
  assert.equal(Power.isLow({ level: 0.5, charging: false }), false);
  assert.equal(Power.isLow(null), false);
  assert.equal(Power.vib('on', true), 'soft');
  assert.equal(Power.vib('off', true), 'off');
  assert.equal(Power.vib('on', false), 'on');
  let drawn = 0;
  for (let f = 0; f < 30; f++) if (Power.shouldRender(f, true)) drawn++;
  assert.equal(drawn, 20);
});

test('koşu içi mini görev: gelir, ilerler, ödül verir', () => {
  const g = Core.newGame({ seed: 5 });   // 5 % 9973 % 5 = 0: kay
  const m = Core.MINI[g.miniSeed % Core.MINI.length];
  while (!g.mini && !g.over) Core.step(g);
  assert.ok(g.mini, 'mini görev geldi');
  assert.equal(Core.view(g).hud.mini.id, m.id);
  const honey0 = g.honey;
  g[m.field] += m.goal;
  const ev = Core.step(g);
  assert.ok(ev.includes('mini'));
  assert.equal(g.mini.done, 1);
  assert.ok(g.honey >= honey0 + m.goal * (m.field === 'honey' ? 1 : 0) + Core.C.MINI_HONEY);
  assert.ok(Core.view(g).hud.mini.done);
  const r = Core.restore(Core.snapshot(g));
  assert.equal(r.mini.done, 1);
});

test('kalıcı puan bonusu: +%10/seviye, puan tam sayı', () => {
  const a = Core.newGame({ seed: 9, rand: () => 0.99 });
  const b = Core.newGame({ seed: 9, rand: () => 0.99, bonus: 5 });
  for (let i = 0; i < 500; i++) { Core.step(a); Core.step(b); }
  assert.ok(Number.isInteger(b.score));
  assert.ok(b.score >= Math.floor(a.score * 1.5) - 1 && b.score <= Math.ceil(a.score * 1.5) + 1, a.score + ' / ' + b.score);
});
