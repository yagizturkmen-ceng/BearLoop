// BearLoop kayıt biçimi ve yarım kalan koşu testleri: node --test test/save.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-core.cjs');
const Save = load('save.js');
const Core = load('core.js');

test('kayıt: varsayılanlar ve geri okuma', () => {
  const s = Save.defaults();
  s.best = 1200; s.honey = 75; s.settings.vib = 'soft';
  const w = Save.next(s);
  assert.equal(w.slot, 'a');
  const r = Save.parse(w.text);
  assert.equal(r.best, 1200); assert.equal(r.honey, 75); assert.equal(r.settings.vib, 'soft'); assert.equal(r.seq, 1);
  assert.ok(w.text.length < 450);   // varsayılan kayıt küçük kalmalı (tek yazım 4 KB)
});

test('kayıt: yuvalar sırayla a/b, açılışta en yeni geçerli yuva seçilir', () => {
  const s = Save.defaults();
  s.best = 10; const w1 = Save.next(s);
  s.best = 20; const w2 = Save.next(s);
  assert.equal(w1.slot, 'a'); assert.equal(w2.slot, 'b');
  assert.equal(Save.pick(w1.text, w2.text).best, 20);
  // en yeni yuva yarım yazılmışsa bir öncekine düşer
  assert.equal(Save.pick(w1.text, w2.text.slice(0, 15)).best, 10);
  assert.equal(Save.pick('', '').best, 0);
});

test('kayıt: bozuk değerler onarılır, bilinmeyen alanlar korunur', () => {
  const r = Save.parse(JSON.stringify({ v: 1, best: -5, honey: 'abc', runs: 3.7, settings: { vib: 'loud' }, shop: { owned: ['red'] } }));
  assert.equal(r.best, 0); assert.equal(r.honey, 0); assert.equal(r.runs, 3);
  assert.equal(r.settings.vib, 'on');
  assert.equal(r.shop.owned.join(','), 'red');
  assert.equal(Save.parse('[1,2]'), null);
  assert.equal(Save.parse('{bozuk'), null);
});

test('kayıt: eski anahtarlardan taşıma', () => {
  const r = Save.fromLegacy('1500', '42');
  assert.equal(r.v, Save.VERSION); assert.equal(r.best, 1500); assert.equal(r.honey, 42);
});

test('yarım kalan koşu: kaydet, geri yükle, 3-2-1 sonra aynı şekilde sürer', () => {
  const a = Core.newGame({ seed: 77 });
  for (let i = 0; i < 60; i++) Core.step(a);
  Core.input(a, 'right');
  assert.equal(a.over, false);
  const text = Core.snapshot(a);
  const b = Core.restore(text);
  assert.ok(b);
  assert.equal(b.score, a.score); assert.equal(b.lane, a.lane); assert.equal(b.objs.length, a.objs.length);
  assert.equal(Core.view(b).hud.count, 3);
  for (let i = 0; i < 3 * Core.C.COUNT_FRAMES; i++) Core.step(b);
  // aynı tohum durumu: iki koşu bundan sonra birebir aynı ilerler
  for (let i = 0; i < 300; i++) { Core.step(a); Core.step(b); }
  assert.equal(b.score, a.score); assert.equal(b.over, a.over);
  assert.equal(JSON.stringify(b.objs), JSON.stringify(a.objs));
});

test('yarım kalan koşu: biten oyun kaydedilmez, bozuk metin reddedilir', () => {
  const a = Core.newGame({ seed: 3 });
  a.over = true;
  assert.equal(Core.snapshot(a), '');
  assert.equal(Core.restore(''), null);
  assert.equal(Core.restore('{"v":1}'), null);
  assert.equal(Core.restore('{"v":2,"score":1,"objs":[]}'), null);
});

test('aynı tohum + aynı girdiler = aynı koşu', () => {
  const run = () => {
    const g = Core.newGame({ seed: 2024 });
    for (let i = 0; i < 1500 && !g.over; i++) {
      if (i % 37 === 0) Core.input(g, i % 74 === 0 ? 'left' : 'right');
      if (i % 53 === 0) Core.input(g, 'jump');
      Core.step(g);
    }
    return JSON.stringify([g.score, g.honey, g.frame, g.over, g.objs]);
  };
  assert.equal(run(), run());
});

test('kayıt: öğretici bayrağı (eski oyuncu atlar, yeni oyuncu görür)', () => {
  assert.equal(Save.defaults().tut, 0);
  assert.equal(Save.fromLegacy('250', '9').tut, 1);
  assert.equal(Save.fromLegacy('0', '0').tut, 0);
  const s = Save.defaults(); s.tut = 1;
  assert.equal(Save.parse(Save.next(s).text).tut, 1);
  assert.equal(Save.parse(JSON.stringify({ v: 1, tut: 'evet' })).tut, 1);
});
