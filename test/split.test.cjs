// Oyun/menü sayfa bölmesi: koşu ekranı yerleşimi (uiplay) ui.js ile aynı, menüdeki sabitler çekirdekle aynı
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const load = require('./load-core.cjs');
const Core = load();
const Ui = load('ui.js');
const UiPlay = load('uiplay.js');
const TM = load('textmap.js');
const TP = load('tmplay.js');
const J = (o) => JSON.parse(JSON.stringify(o));
const ROOT = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default');

test('uiplay, ui.js ile aynı koşu/duraklatma yerleşimini verir', () => {
  const cases = [];
  for (const lang of ['tr', 'en']) {
    for (const screen of ['play', 'pause']) {
      cases.push({ screen, lang, score: 0, honey: 0 });
      cases.push({ screen, lang, score: 12345, honey: 87, tip: 'jump', left: -1 });
      cases.push({ screen, lang, score: 99, honey: 3, note: 'gold', ltr: 2, left: 40 });
      cases.push({ screen, lang, score: 5, honey: 1, close: true, left: -1 });
      cases.push({ screen, lang, score: 5, honey: 1, mini: { id: Object.keys(TP.lbl[lang]).find((k) => k.startsWith('m_')).slice(2), prog: 2, goal: 5 }, left: 12 });
      cases.push({ screen, lang, score: 5, honey: 1, mini: { done: true }, left: -1 });
    }
  }
  for (const st of cases) {
    const a = Ui.layout(Object.assign({}, st));
    const b = UiPlay.layout(Object.assign({}, st));
    assert.deepEqual(J(b.sprites), J(a.sprites), JSON.stringify(st));
    assert.deepEqual(J(b.pills), J(a.pills), JSON.stringify(st));
    assert.ok(b.sprites.length <= UiPlay.UI_SLOTS);
  }
});

test('tmplay, textmap ile aynı ölçüleri taşır', () => {
  for (const cls of Object.keys(TP.dig)) assert.deepEqual(J(TP.dig[cls]), J(TM.dig[cls]));
  for (const lang of Object.keys(TP.lbl)) {
    for (const k of Object.keys(TP.lbl[lang])) assert.deepEqual(J(TP.lbl[lang][k]), J(TM.lbl[lang][k]), k);
  }
});

test('menü sayfasındaki sabitler çekirdekle aynı', () => {
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'index', 'index.js'), 'utf8');
  assert.ok(!/import Core/.test(src), 'menü çekirdeği yüklememeli');
  assert.ok(src.includes(`var BIOMES = ${JSON.stringify(Core.C.BIOMES).replace(/"/g, "'").replace(/,/g, ', ')};`));
  assert.ok(src.includes(`var REVIVE_COST = ${Core.C.REVIVE_COST};`));
  for (let l = 0; l < 6; l++) assert.equal(250 + 50 * l, Core.powerFrames(l));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, '..', '..', 'config.json'), 'utf8'));
  assert.deepEqual(cfg.module.js[0].pages, ['pages/index/index', 'pages/game/game']);
});
