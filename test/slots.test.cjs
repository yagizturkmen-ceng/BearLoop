// BearLoop sabit görsel yuvaları testleri: node --test test/slots.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-core.cjs');
const Slots = load('slots.js');
const Core = load('core.js');

const increasing = (a) => a.every((v, i) => i === 0 || v > a[i - 1]);

test('yuvalar: ilk karede nesneler üst uca toplanır, sıra korunur', () => {
  const p = Slots.create(12);
  const at = Slots.assign(p, [5, 6, 7]);
  assert.deepEqual(Array.from(at), [9, 10, 11]);
});

test('yuvalar: uzakta yeni nesne doğunca eskiler yerinden oynamaz', () => {
  const p = Slots.create(12);
  Slots.assign(p, [5, 6, 7]);
  const at = Slots.assign(p, [8, 5, 6, 7]);
  assert.deepEqual(Array.from(at), [8, 9, 10, 11]);
});

test('yuvalar: yakındaki nesne geçip gidince kalanlar yerinden oynamaz', () => {
  const p = Slots.create(12);
  Slots.assign(p, [8, 5, 6, 7]);
  const at = Slots.assign(p, [8, 5, 6]);
  assert.deepEqual(Array.from(at), [8, 9, 10]);
});

test('yuvalar: alt uç dolunca yeniden toplanır, sıra hep artan kalır', () => {
  const p = Slots.create(4);
  Slots.assign(p, [1, 2, 3, 4]);
  const at = Slots.assign(p, [5, 1, 2, 3]);
  assert.deepEqual(Array.from(at), [0, 1, 2, 3]);
  assert.ok(increasing(Array.from(Slots.assign(p, [6, 5, 1]))));
});

test('yuvalar: gerçek koşuda her karede sıra artan, yuvalar aralıkta, kaymalar az', () => {
  const g = Core.newGame({ seed: 99 });
  const pi = Slots.create(Core.C.ITEM_SLOTS), pt = Slots.create(Core.C.TREE_SLOTS);
  let prev = {}, moves = 0, stays = 0;
  for (let f = 0; f < 3000 && !g.over; f++) {
    if (f % 40 === 0) Core.input(g, ['left', 'right'][f % 80 === 0 ? 0 : 1]);
    Core.step(g);
    const v = Core.view(g);
    assert.ok(v.items.length <= Core.C.ITEM_SLOTS);
    assert.equal(v.trees.length, Core.C.TREE_SLOTS);
    assert.equal(v.marks.length, Core.C.MARK_SLOTS);
    const at = Array.from(Slots.assign(pi, v.items.map((i) => i.id)));
    assert.ok(increasing(at));
    assert.ok(at.every((s) => s >= 0 && s < Core.C.ITEM_SLOTS));
    const tt = Array.from(Slots.assign(pt, v.trees.map((i) => i.id)));
    assert.ok(increasing(tt));
    const now = {};
    v.items.forEach((it, i) => { now[it.id] = at[i]; if (prev[it.id] !== undefined) { if (prev[it.id] === at[i]) stays++; else moves++; } });
    prev = now;
  }
  // nesnelerin neredeyse hepsi ömrü boyunca aynı yuvada kalır
  assert.ok(moves * 20 < stays, `kayma ${moves}, sabit ${stays}`);
});

test('çekirdek: nesnelerin kalıcı numarası var, yarım koşuda korunur', () => {
  const g = Core.newGame({ seed: 3 });
  for (let i = 0; i < 400 && g.objs.length < 3; i++) { g.shieldT = 100; Core.step(g); }
  g.shieldT = 0;
  assert.ok(!g.over && g.objs.length > 0 && g.objs.every((o) => typeof o.id === 'number'));
  const ids = new Set(g.objs.map((o) => o.id));
  assert.equal(ids.size, g.objs.length);
  const r = Core.restore(Core.snapshot(g));
  assert.deepEqual(Array.from(r.objs, (o) => o.id), Array.from(g.objs, (o) => o.id));
  assert.equal(r.nextId, g.nextId);
  // eski (numarasız) kayıt da açılır
  const old = JSON.parse(Core.snapshot(g));
  old.objs.forEach((o) => delete o.id); delete old.nextId;
  const r2 = Core.restore(JSON.stringify(old));
  assert.ok(r2.objs.every((o) => typeof o.id === 'number'));
});
