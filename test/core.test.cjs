// BearLoop çekirdek mantık testleri: node --test test/core.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('./load-core.cjs')();
const C = Core.C;

function game(seed) {
  return Core.newGame({ rand: Core.createRng(seed || 1) });
}
function obj(type, lane, z, extra) {
  return Object.assign({ type, lane, z, done: false }, extra || {});
}
// Nesne doğmasın diye spawn sayacını ileri at
function quiet(s) {
  s.spawnIn = 1e9;
  return s;
}

test('şerit sınırları: en sol ve en sağdan öteye geçilmez', () => {
  const s = quiet(game());
  Core.input(s, 'left'); Core.input(s, 'left'); Core.input(s, 'left');
  assert.equal(s.lane, -1);
  Core.input(s, 'right'); Core.input(s, 'right'); Core.input(s, 'right');
  assert.equal(s.lane, 1);
});

test('şerit değişimi yumuşak kayar ve hedefe oturur', () => {
  const s = quiet(game());
  Core.input(s, 'right');
  Core.step(s);
  const target = Core.laneX(1, 1);
  assert.ok(s.px > Core.laneX(0, 1) && s.px < target);
  for (let i = 0; i < 20; i++) Core.step(s);
  assert.equal(s.px, target);
});

test('zıplama sırası: hazırlık -> hava -> iniş -> koşu', () => {
  const s = quiet(game());
  Core.input(s, 'jump');
  const seq = [];
  for (let i = 0; i < 30; i++) { Core.step(s); seq.push(s.act); }
  const runs = seq.join(',').split(',');
  const count = a => runs.filter(x => x === a).length;
  assert.equal(count('prep'), C.PREP_FRAMES - 1);
  assert.equal(count('air'), C.AIR_FRAMES);
  assert.equal(count('land'), C.LAND_FRAMES);
  assert.equal(seq[seq.length - 1], 'run');
});

test('havadayken aşağı kaydırma hızlı iniş yapar', () => {
  const s = quiet(game());
  Core.input(s, 'jump'); Core.step(s); Core.step(s);
  assert.equal(s.act, 'air');
  Core.input(s, 'slide');
  assert.equal(s.act, 'land');
});

test('kütük: yerdeyken çarpar, havadayken geçilir', () => {
  let s = quiet(game());
  s.objs = [obj('log', 0, 0.85)];
  const ev = Core.step(s);
  assert.ok(ev.includes('gameover'));
  assert.equal(s.overReason, 'hit');

  s = quiet(game());
  Core.input(s, 'jump'); Core.step(s); Core.step(s);
  s.objs = [obj('log', 0, 0.85)];
  Core.step(s);
  assert.equal(s.over, false);
});

test('alçak dal: kaymadan çarpar, kayarken geçilir', () => {
  let s = quiet(game());
  s.objs = [obj('branch', 0, 0.85)];
  Core.step(s);
  assert.equal(s.over, true);

  s = quiet(game());
  Core.input(s, 'slide');
  s.objs = [obj('branch', 0, 0.85)];
  Core.step(s);
  assert.equal(s.over, false);
});

test('kaya yalnızca kendi şeridinde çarpar', () => {
  const s = quiet(game());
  s.objs = [obj('rock', 1, 0.85)];
  Core.step(s);
  assert.equal(s.over, false);
  s.objs = [obj('rock', 0, 0.85)];
  Core.step(s);
  assert.equal(s.over, true);
});

test('kalkan bir çarpmayı affeder, ikincisinde oyun biter', () => {
  const s = quiet(game());
  s.shieldT = 100;
  s.objs = [obj('rock', 0, 0.85)];
  const ev = Core.step(s);
  assert.ok(ev.includes('shieldBreak'));
  assert.equal(s.over, false);
  assert.equal(s.shieldT, 0);
  s.objs = [obj('rock', 0, 0.85)];
  Core.step(s);
  assert.equal(s.over, true);
});

test('tökezleme: dolu şeride geçilmez, arılar gelir; ikincisinde arılar yakalar', () => {
  const s = quiet(game());
  s.objs = [obj('rock', 1, 0.9)];
  const ev1 = Core.input(s, 'right');
  assert.equal(ev1.join(','), 'stumble');
  assert.equal(s.lane, 0);
  assert.equal(Core.view(s).bees.show, true);
  s.objs = [obj('rock', 1, 0.9)];
  const ev2 = Core.input(s, 'right');
  assert.ok(ev2.includes('gameover'));
  assert.equal(s.overReason, 'bees');
});

test('arılar süre dolunca gider', () => {
  const s = quiet(game());
  s.stumbleT = 2;
  Core.step(s); Core.step(s);
  assert.equal(Core.view(s).bees.show, false);
});

test('bal: kendi şeridinde toplanır, mıknatısla her şeritten', () => {
  const s = quiet(game());
  s.objs = [obj('honey', 1, 0.85)];
  Core.step(s);
  assert.equal(s.honey, 0);
  s.magnetT = 50;
  s.objs = [obj('honey', 1, 0.85)];
  Core.step(s);
  assert.equal(s.honey, 1);
});

test('x2 bal puanını ikiye katlar', () => {
  const a = quiet(game()); a.objs = [obj('honey', 0, 0.85)]; Core.step(a);
  const b = quiet(game()); b.x2T = 50; b.objs = [obj('honey', 0, 0.85)]; Core.step(b);
  assert.equal(b.score - a.score, 10);
});

test('güç artırıcı alınca etkinleşir ve süresi biter', () => {
  const s = quiet(game());
  s.objs = [obj('pu', 0, 0.85, { kind: 'magnet' })];
  const ev = Core.step(s);
  assert.ok(ev.includes('power'));
  assert.equal(Core.view(s).hud.magnet, true);
  for (let i = 0; i < C.POWER_FRAMES; i++) Core.step(s);
  assert.equal(Core.view(s).hud.magnet, false);
});

test('sahne her 700 puanda sabah -> sonbahar -> gece -> kış döner', () => {
  const s = quiet(game());
  s.score = C.BIOME_SCORE; Core.step(s);
  assert.equal(s.biome, 'b');
  s.score = C.BIOME_SCORE * 2; Core.step(s);
  assert.equal(s.biome, 'c');
  s.score = C.BIOME_SCORE * 3; Core.step(s);
  assert.equal(s.biome, 'd');
  s.score = C.BIOME_SCORE * 4; Core.step(s);
  assert.equal(s.biome, 'a');
  assert.equal(Core.view(s).bg, '/common/bg_a.png');
});

test('tema seçimi: koşu seçili sahneden başlar ve oradan döner', () => {
  const s = Core.newGame({ seed: 4, theme: 'd' });
  assert.equal(s.biome, 'd');
  s.score = C.BIOME_SCORE; Core.step(s);
  assert.equal(s.biome, 'a');
  assert.equal(Core.newGame({ theme: 'x' }).biome, 'a');
  assert.equal(Core.restore(Core.snapshot(Core.newGame({ seed: 2, theme: 'c' }))).theme, 2);
});

test('devam: yakın engeller temizlenir, kalkan verilir, yalnızca bir kez', () => {
  const s = quiet(game());
  s.objs = [obj('rock', 0, 0.85), obj('rock', 1, 0.3)];
  Core.step(s);
  assert.equal(s.over, true);
  assert.equal(Core.revive(s), true);
  assert.equal(s.over, false);
  assert.equal(s.shieldT, C.REVIVE_SHIELD);
  assert.ok(s.objs.every(o => o.z < 0.5));
  s.objs = [obj('rock', 0, 0.85)]; s.shieldT = 0;
  Core.step(s);
  assert.equal(Core.revive(s), false);
});

test('adalet: aynı anda üç şeridin hepsi kayayla kapanmaz (1000 tohum)', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const s = game(seed);
    for (let f = 0; f < 600 && !s.over; f++) {
      Core.step(s);
      const fresh = s.objs.filter(o => o.type === 'rock' && o.z === s.speed);
      const lanes = new Set(fresh.map(o => o.lane));
      assert.ok(lanes.size < 3, 'tohum ' + seed);
    }
  }
});

test('hız artar ama sınırı aşmaz', () => {
  const s = quiet(game());
  for (let i = 0; i < 5000; i++) { Core.step(s); s.objs = []; }
  assert.ok(s.speed <= C.MAX_SPEED + C.ACCEL);
  assert.ok(s.speed > C.START_SPEED);
});

test('çizim modeli: doğru ayı karesi ve görsel boyut kovası', () => {
  const s = quiet(game());
  Core.input(s, 'slide');
  assert.equal(Core.view(s).bear.src, '/common/bear_slide.png');
  s.objs = [obj('rock', 0, 0.5)];
  const it = Core.view(s).items[0];
  assert.match(it.src, /^\/common\/rock_\d\.png$/);
  assert.ok(it.w > 0 && it.h > 0);
  assert.equal(Core.bucketOf(0.2), 0);
  assert.equal(Core.bucketOf(1.2), 8);
});

test('oyun bitince girişler ve kareler durumu değiştirmez', () => {
  const s = quiet(game());
  s.objs = [obj('rock', 0, 0.85)];
  Core.step(s);
  const frame = s.frame, lane = s.lane;
  Core.input(s, 'right'); Core.step(s);
  assert.equal(s.frame, frame);
  assert.equal(s.lane, lane);
});

test('geri sayım: 3-2-1 boyunca dünya durur, giriş yok sayılır, sonra devam', () => {
  const s = quiet(game());
  s.objs.push(obj('rock', 1, 0.4));
  Core.countdown(s);
  assert.equal(Core.view(s).hud.count, 3);
  const frame = s.frame, z = s.objs[0].z;
  const events = [];
  for (let i = 0; i < 3 * C.COUNT_FRAMES; i++) {
    assert.deepEqual(Core.input(s, 'left').length, 0);
    events.push(...Core.step(s));
    if (i === C.COUNT_FRAMES) assert.equal(Core.view(s).hud.count, 2);
  }
  assert.equal(s.lane, 0, 'geri sayımda şerit değişmez');
  assert.equal(s.frame, frame, 'geri sayımda kare ilerlemez');
  assert.equal(s.objs[0].z, z, 'geri sayımda nesneler yaklaşmaz');
  assert.equal(events.filter(e => e === 'tick').length, 2);
  assert.equal(events[events.length - 1], 'go');
  assert.equal(Core.view(s).hud.count, 0);
  Core.step(s);
  assert.equal(s.frame, frame + 1);
  Core.input(s, 'left');
  assert.equal(s.lane, -1);
});

test('devam ettikten sonra da 3-2-1 sayılır', () => {
  const s = quiet(game());
  s.over = true;
  assert.equal(Core.revive(s), true);
  assert.equal(Core.view(s).hud.count, 3);
});

test('oyun bitmişken geri sayım başlamaz', () => {
  const s = quiet(game());
  s.over = true;
  Core.countdown(s);
  assert.equal(s.count, 0);
});
