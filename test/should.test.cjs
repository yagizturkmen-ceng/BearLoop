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

test('hareketli arı: gelir, uzakta şerit değiştirir, yaklaşınca sabit kalır (100 tohum)', () => {
  let seen = 0, moved = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const g = Core.newGame({ seed });
    const track = {};
    for (let f = 0; f < 4000 && !g.over; f++) {
      g.shieldT = 999;                    // çarpmadan yürüsün
      Core.step(g);
      for (const o of g.objs) {
        if (o.type !== 'bee') continue;
        const t = track[o.id] || (track[o.id] = { lane0: o.lane, settledZ: -1, checked: false, lastX: o.x });
        if (o.x !== t.lastX) { t.settledZ = o.z; t.lastX = o.x; }
        if (o.lane !== t.lane0) t.moved = true;
        if (!t.checked && o.z >= C.HIT_Z_MIN) {
          t.checked = true;
          seen++;
          if (t.moved) moved++;
          assert.equal(o.x, o.lane, 'çarpışma bölgesinde arı şerit ortasında');
          const frames = (C.HIT_Z_MIN - t.settledZ) / g.speed;
          assert.ok(frames >= 12, `seed ${seed}: arı son anda şerit değiştirdi (${frames.toFixed(1)} kare)`);
        }
      }
    }
  }
  assert.ok(seen > 50, 'arılar çıkıyor: ' + seen);
  assert.ok(moved > seen / 5, 'arılar şerit değiştiriyor: ' + moved + '/' + seen);
});

test('arının altından kayılır, aynı şeritte koşan çarpar', () => {
  const mk = (slide) => {
    const g = Core.newGame({ seed: 2 });
    g.frame = 700; g.spawnIn = 9999;
    g.objs = [{ type: 'bee', lane: 0, x: 0, wait: 0, z: C.HIT_Z_MIN - 0.05, done: false, id: 1 }];
    if (slide) Core.input(g, 'slide');
    for (let i = 0; i < 20 && !g.over; i++) Core.step(g);
    return g;
  };
  assert.equal(mk(false).over || mk(false).stumbleT > 0, true);
  assert.equal(mk(true).over, false);
});

const Perf = require('./load-core.cjs')('perf.js');
test('kare bütçesi: iki yavaş pencereden sonra düşük kalite, hızlanınca geri', () => {
  const p = Perf.create(40);
  let t = 1000;
  const run = (dt) => { let r = null; for (let i = 0; i <= Perf.WINDOW; i++) { t += dt; r = Perf.tick(p, t) || r; } return r; };
  run(40); assert.equal(p.low, false);
  run(60); assert.equal(p.low, false, 'tek yavaş pencere yetmez');
  run(60); assert.equal(p.low, true);
  Perf.pause(p); t += 5000; Perf.tick(p, t);   // duraklatma boşluğu sayılmaz
  run(41); assert.equal(p.low, false);
});
