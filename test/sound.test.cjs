// Ses efektleri: öncelik, bal aralığı, hata olunca yol değiştirme ve sessiz kalma
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load-core.cjs');
const Sound = load('sound.js');

function fakeAudio() {
  return { src: '', plays: [], play() { this.plays.push(this.src); }, stop() {} };
}

test('ses: önemli ses çalarken bal sesi araya girmez, bal sesleri aralıklı', () => {
  const a = fakeAudio(); const s = Sound.create(a);
  assert.equal(Sound.play(s, 'over', true, 1000), true);
  assert.equal(Sound.play(s, 'honey', true, 1100), false);
  assert.equal(Sound.play(s, 'honey', true, 1700), true);
  assert.equal(Sound.play(s, 'honey', true, 1750), false);
  assert.equal(Sound.play(s, 'honey', true, 1900), true);
  assert.equal(Sound.play(s, 'jump', false, 3000), false);   // ayarlardan kapalı
  assert.equal(a.plays[0], '/common/sfx/over.mp3');
});

test('ses: hata olayında sıradaki yol, hepsi düşünce sessiz', () => {
  const a = fakeAudio(); const s = Sound.create(a);
  Sound.play(s, 'jump', true, 0); a.onerror();
  Sound.play(s, 'jump', true, 1000); assert.equal(a.plays[1], 'common/sfx/jump.mp3');
  a.onerror();
  assert.equal(Sound.play(s, 'jump', true, 2000), false);
  assert.equal(Sound.play(Sound.create(null), 'jump', true, 0), false);
});

test('ses: her efektin MP3 dosyası pakette ve küçük', () => {
  const dir = path.join(__dirname, '..', 'entry/src/main/js/default/common/sfx');
  let tot = 0;
  for (const k of Object.keys(Sound.INFO)) {
    const f = path.join(dir, k + '.mp3');
    assert.ok(fs.existsSync(f), k);
    tot += fs.statSync(f).size;
  }
  for (const k of new Set(Object.values(Sound.EVENT_SFX))) assert.ok(Sound.INFO[k], k);
  assert.ok(tot < 40 * 1024, `sfx ${tot} bayt`);
});
