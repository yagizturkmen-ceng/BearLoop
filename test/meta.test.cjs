// Could: XP, rekor geçmişi, kovan, takviye, haftalık etkinlik, meydan okuma, harfler, altın petek
const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-core.cjs');
const Meta = load('meta.js');
const Save = load('save.js');
const Core = load();
const C = Core.C;

test('XP: seviye eşikleri ve ödül', () => {
  assert.equal(Meta.levelInfo(0).level, 1);
  assert.equal(Meta.levelInfo(100).level, 2);
  assert.equal(Meta.levelInfo(299).level, 2);
  assert.equal(Meta.levelInfo(300).level, 3);
  const s = Save.defaults();
  const r = Meta.addXp(s, 350);
  assert.equal(r.levels, 2);
  assert.equal(s.honey, 2 * Meta.LEVEL_HONEY);
  assert.equal(Meta.runXp(1234, 20), 143);
});

test('rekor geçmişi: en iyi 5, sıralı', () => {
  const s = Save.defaults();
  [500, 900, 100, 700, 300, 800].forEach((v, i) => Meta.addRecord(s, v, 20261200 + i));
  assert.deepEqual([...s.recs.map((r) => r.s)], [900, 800, 700, 500, 300]);
  assert.equal(Meta.addRecord(s, 50, 1), -1);
  assert.equal(Meta.addRecord(s, 1000, 1), 0);
  const back = Save.parse(JSON.stringify(s));
  assert.equal(back.recs.length, 5);
});

test('kovan: 30 dakikada 1 bal, en çok 12, artan süre korunur', () => {
  const s = Save.defaults();
  const t0 = 1_000_000_000_000;
  Meta.hiveStart(s, t0);
  assert.equal(Meta.hiveAmount(s, t0 + Meta.HIVE_MS * 2.5), 2);
  assert.equal(Meta.collectHive(s, t0 + Meta.HIVE_MS * 2.5), 2);
  assert.equal(Meta.hiveAmount(s, t0 + Meta.HIVE_MS * 3), 1);   // yarım saat birikmişti
  assert.equal(Meta.hiveAmount(s, t0 + Meta.HIVE_MS * 100), Meta.HIVE_MAX);
  Meta.hiveStart(s, t0 - 5);                                     // saat geri alındı
  assert.equal(s.hive, t0 - 5);
});

test('takviye: bal düşer, oyun kalkanla ya da ileriden başlar', () => {
  const s = Save.defaults(); s.honey = 100;
  assert.equal(Meta.buyBoost(s, 'dash'), true);
  assert.equal(Meta.buyBoost(s, 'dash'), false);
  assert.equal(s.honey, 20);
  const a = Core.newGame({ seed: 3, boost: 'shield' });
  assert.ok(a.shieldT >= C.POWER_FRAMES);
  const b = Core.newGame({ seed: 3, boost: 'dash' });
  assert.equal(b.score, C.DASH_SCORE);
  assert.ok(b.speed > C.START_SPEED);
});

test('haftalık etkinlik ve meydan okuma tohumu', () => {
  assert.equal(Meta.weekOf(20261207) - Meta.weekOf(20261130), 1);   // Pazartesiden Pazartesiye
  assert.equal(Meta.weekOf(20261206), Meta.weekOf(20261130));       // Pazar aynı hafta
  assert.ok(Meta.EVENTS.includes(Meta.eventOf(20261206)));
  assert.equal(Meta.challengeSeed(20261206), Meta.challengeSeed(20261206));
  assert.notEqual(Meta.challengeSeed(20261206), Meta.challengeSeed(20261207));
  const s = Save.defaults();
  assert.equal(Meta.addChallenge(s, 20261206, 500), true);
  assert.equal(Meta.addChallenge(s, 20261206, 400), false);
  assert.equal(s.chal.tries, 2);
});

test('meydan okuma 60 sn sonunda biter, aynı tohum aynı parkur', () => {
  const run = () => {
    const g = Core.newGame({ seed: Meta.challengeSeed(20261206), challenge: true });
    while (!g.over) { g.shieldT = 999; Core.step(g); }
    return g;
  };
  const a = run(), b = run();
  assert.equal(a.overReason, 'finish');
  assert.equal(a.frame, C.CHAL_FRAMES);
  assert.equal(a.score, b.score);
});

test('B-A-L harfleri sırayla gelir, üçü bal verir; altın petek nadir', () => {
  let bal = 0, gold = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const g = Core.newGame({ seed });
    let order = '';
    for (let f = 0; f < 3000 && !g.over; f++) {
      g.shieldT = 999;
      for (const o of g.objs) if ((o.type === 'ltr' || o.type === 'gold') && o.z >= C.HIT_Z_MIN - 0.05 && !o.done) g.lane = o.lane;   // topla
      const ev = Core.step(g);
      if (ev.includes('ltr')) order += 'bal'.charAt(g.ltr - 1);
      if (ev.includes('bal')) bal++;
      if (ev.includes('gold')) gold++;
    }
    assert.ok('bal'.startsWith(order), order);
  }
  assert.ok(bal > 30, 'harf seti tamamlanıyor: ' + bal);
  assert.ok(gold > 3 && gold < 50, 'altın petek nadir: ' + gold);
});

test('Mevsim ödülü: kış haftasında 300 bal kutup ayısını açar', () => {
  // kış haftası olan bir gün bul
  let day = 20261207;
  while (Meta.eventOf(day) !== 'winter') {
    const d = new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100 + 1);
    day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
  const s = Save.defaults();
  assert.equal(Meta.addSeason(s, day, 200), false);
  assert.equal(Meta.seasonProgress(s, day), 200);
  assert.equal(Meta.addSeason(s, day, 120), true);
  assert.ok(s.owned.includes('polar'));
  assert.equal(Meta.addSeason(s, day, 50), false);   // ikinci kez açılmaz
  const back = Save.parse(JSON.stringify(s));
  assert.ok(back.owned.includes('polar'));
  assert.equal(back.season.h, 320);
  // kış dışı haftada sayılmaz
  const t = Save.defaults();
  let other = 20261207;
  while (Meta.eventOf(other) === 'winter') other += 7;
  assert.equal(Meta.addSeason(t, other, 999), false);
  assert.equal(t.season, null);
});
