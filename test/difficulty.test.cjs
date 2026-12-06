// BearLoop zorluk eğrisi testleri: node --test test/difficulty.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('./load-core.cjs')();
const C = Core.C;

function run(seed, frames, cb) {
  const g = Core.newGame({ seed });
  for (let f = 0; f < frames; f++) { g.shieldT = 1000; g.stumbleT = 0; Core.step(g); if (cb) cb(g); }
  return g;
}

test('zorluk: hız yumuşak artar, 60 sn civarı belirgin hızlı, sınırı aşmaz', () => {
  let prev = 0;
  run(1, 6000, (g) => { assert.ok(g.speed >= prev - 1e-12); prev = g.speed; assert.ok(g.speed <= C.MAX_SPEED); });
  const at = (frames) => { const g = Core.newGame({ seed: 1 }); g.frame = frames; return C.START_SPEED + (C.MAX_SPEED - C.START_SPEED) * Core.level(g); };
  assert.ok(at(1500) > C.START_SPEED * 1.8, '60 sn');
  assert.ok(at(250) < C.START_SPEED * 1.3, 'ilk 10 sn yumuşak');
});

test('zorluk: iki kütük/dal arasında her zaman zıplayıp inecek zaman var (200 tohum)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    let last = -1e9;
    run(seed, 4000, (g) => {
      g.objs.forEach((o) => {
        // desenler ileriye (z<0) de dizer: yola çıktığı an sayılır
        if ((o.type === 'log' || o.type === 'branch') && !o.seen && o.z >= 0) {
          o.seen = true;
          assert.ok(g.frame - last >= C.BIG_GAP, `tohum ${seed} kare ${g.frame}`);
          last = g.frame;
        }
      });
    });
  }
});

test('zorluk: ~30 sn\'de bir kısa nefes, o arada engel doğmaz', () => {
  for (let seed = 1; seed <= 50; seed++) {
    run(seed, 3000, (g) => {
      const inBreather = g.frame > C.BREATHER_EVERY && g.frame % C.BREATHER_EVERY < C.BREATHER_LEN;
      if (inBreather) g.objs.filter((o) => o.z === g.speed).forEach((o) => assert.ok(['honey', 'ltr', 'gold'].includes(o.type), `tohum ${seed}`));
    });
  }
});

test('zorluk: ileride engeller daha sık gelir', () => {
  let early = 0, late = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let n = 0;
    run(seed, 3000, (g) => { if (g.frame === 750) { early += n; n = 0; } g.objs.forEach((o) => { if (!o.cnt && o.type !== 'honey') { o.cnt = 1; n++; } }); if (g.frame === 3000) late += n * 750 / 2250; });
  }
  assert.ok(late > early * 1.3, `erken ${early}, geç ${late.toFixed(0)}`);
});

test('desenler: çıkıyorlar ve her sırada en az bir şerit boş (200 tohum)', () => {
  let rows3 = 0, multi = 0;
  for (let seed = 1; seed <= 200; seed++) {
    run(seed, 3000, (g) => {
      const rocks = g.objs.filter((o) => o.type === 'rock' && !o.done);
      for (const a of rocks) {
        const lanes = new Set(rocks.filter((b) => Math.abs(b.z - a.z) < 0.12).map((b) => b.lane));
        assert.ok(lanes.size < 3, `tohum ${seed} kare ${g.frame}: üç şerit kapalı`);
        if (lanes.size === 2) rows3++;
      }
      if (rocks.some((o) => o.z < -0.2)) multi++;   // ileriye dizilmiş desen
    });
  }
  assert.ok(multi > 0, 'desen hiç çıkmadı');
  assert.ok(rows3 > 0);
});
