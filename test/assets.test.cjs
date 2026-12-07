// BearLoop görseller ve paket boyutu bütçesi: node --test test/assets.test.cjs
// Yeni görsel eklemeden önce bu test çalıştırılır; bütçe aşılırsa test düşer.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const load = require('./load-core.cjs');
const Core = load();
const Ui = load('ui.js');
const Strings = load('strings.js');
const TM = load('textmap.js');

const ROOT = path.join(__dirname, '..', 'entry', 'src', 'main', 'js', 'default');
const COMMON = path.join(ROOT, 'common');
const HML = fs.readFileSync(path.join(ROOT, 'pages', 'index', 'index.hml'), 'utf8');

// Bütçe: GT4 paket sınırı ~10 MB; renk seçenekleri ve yeni sahneler için pay bırakıldı
const BUDGET_TOTAL = 2.5 * 1024 * 1024;  // common/ içindeki tüm PNG'ler
const BUDGET_FILE = 48 * 1024;           // tek görsel

const GAME_HML = fs.readFileSync(path.join(ROOT, 'pages', 'game', 'game.hml'), 'utf8');
const UiPlay = load('uiplay.js');

test('oyun sayfasındaki sabit yuva sayıları çekirdekle aynı', () => {
  const count = (re) => (GAME_HML.match(re) || []).length;
  assert.equal(count(/show="\{\{i\d+\.on\}\}"/g), Core.C.ITEM_SLOTS);
  assert.equal(count(/show="\{\{t\d+\.on\}\}"/g), Core.C.TREE_SLOTS);
  assert.equal(count(/show="\{\{m\d+\.on\}\}"/g), Core.C.MARK_SLOTS);
  assert.equal(count(/show="\{\{u\d+\.on\}\}"/g), UiPlay.UI_SLOTS);
  assert.equal(count(/show="\{\{p\d+\.on\}\}"/g), UiPlay.PILL_SLOTS);
  assert.equal(count(/for="/g), 0, 'koşu ekranı for kullanmaz');
  assert.ok(!/<text/.test(GAME_HML));
});

test('menü sayfası: görseller tek listede, dokunma alanları yuvada', () => {
  const count = (re) => (HML.match(re) || []).length;
  assert.equal(count(/show="\{\{p\d+\.on\}\}"/g), Ui.PILL_SLOTS);
  for (let k = 0; k < Ui.PILL_SLOTS; k++) assert.ok(HML.includes(`onclick="onP${k}"`));
  assert.equal(count(/for="/g), 1);
  assert.ok(HML.includes('for="{{ul}}"'));
  assert.ok(!/<text/.test(HML), 'yazılar görsel olmalı (saat yalnız sistem yazı tipini gösterir)');
});

test('çekirdeğin istediği her görsel common/ içinde var', () => {
  const need = new Set();
  for (const n of ['rock', 'log', 'branch', 'honey', 'pu_shield', 'pu_magnet', 'pu_x2', 'tree_a', 'tree_b', 'tree_c']) {
    for (let i = 0; i < 9; i++) need.add(`${n}_${i}.png`);
  }
  // her paketlenmiş kostümün tüm kareleri ve menü görseli
  const BM = require('./load-core.cjs')('bearmap.js');
  for (const oid of Object.keys(BM.bear)) {
    const pre = oid === 'classic' ? '' : `o/${oid}/`;
    Object.keys(BM.bear[oid]).forEach((k) => need.add(`${pre}bear_${k}.png`));
    need.add(`${pre}bear_menu.png`);
  }
  ['bg_a', 'bg_b', 'bg_c', 'bees_0', 'bees_1', 'count_1', 'count_2', 'count_3', 'bear_menu',
    'hud_shield', 'hud_magnet', 'hud_x2'].forEach((n) => need.add(n + '.png'));
  const missing = [...need].filter((f) => !fs.existsSync(path.join(COMMON, f)));
  assert.deepEqual(missing, []);
  const srcs = (HML + GAME_HML).match(/\/common\/[\w]+\.png/g) || [];
  srcs.forEach((s) => assert.ok(fs.existsSync(path.join(ROOT, s)), s));
});

test('her yazının iki dilde görseli ve ölçüsü var, ekran yerleşimleri yuvalara sığıyor', () => {
  for (const lang of Strings.LANGS) {
    for (const key of Object.keys(Strings.TEXT.tr)) {
      assert.ok(Strings.TEXT[lang][key], `${lang}.${key} çevirisi yok`);
      assert.ok(TM.lbl[lang][key], `${lang}.${key} görseli çizilmemiş (tools/text_assets.py)`);
      assert.ok(fs.existsSync(path.join(COMMON, 't', `${lang}_${key}.png`)));
      assert.ok(TM.lbl[lang][key][0] <= 340, `${lang}.${key} çok geniş`);
    }
  }
  const big = { best: 999999, total: 99999, score: 999999, honey: 9999, runHoney: 999 };
  for (const lang of Strings.LANGS) {
    for (const screen of ['menu', 'play', 'pause', 'over', 'settings', 'tasks', 'shop', 'shopP', 'shopT', 'stats', 'ach', 'boost', 'recs', 'more']) {
      for (const hasRun of [false, true]) {
        const tasks = [{ id: 'score', goal: 1800, prog: 900, reward: 30, done: 0 }, { id: 'honey_run', goal: 40, prog: 40, reward: 25, done: 1 },
          { id: 'powers', goal: 6, prog: 0, reward: 25, done: 0 }];
        const shop = { id: hasRun ? 'king' : 'forest', idx: 7, count: 8, price: 1000, owned: false, worn: false, afford: hasRun };
        const ups = [{ id: 'shield', level: 5, price: 0, secs: 20 }, { id: 'magnet', level: 2, price: 700, secs: 14 }, { id: 'x2', level: 0, price: 200, secs: 10 }];
        const stats = { runs: 99999, best: 99999, score: 99999, honey: 99999, jumps: 99999, slides: 99999, close: 99999, powers: 99999 };
        const st = Object.assign({ screen: screen.startsWith('shop') ? 'shop' : screen, shopTab: screen === 'shopP' ? 'power' : (screen === 'shopT' ? 'theme' : 'outfit'), themeSel: hasRun ? 'd' : 'b', theme: 'b', ups, stats, ach: hasRun ? ['first', 'c10'] : [], achSel: hasRun ? 11 : 4, achNew: 3, event: 'winter', chalBest: 99999, hive: 12, hiveHoney: hasRun ? 12 : 0, recs: [1, 2, 3, 4, 5].map(() => ({ s: 99999, d: 20261231 })), lv: { level: 99, into: 9999, need: 9900 }, ltr: 2, left: 60, note: hasRun ? 'gold' : '', lang, hasRun, canRevive: true, msg: 'bees', vib: 'soft', tip: screen === 'play' ? 'slide' : '',
          streak: 99, pending: 3, tasks, shop, outfit: 'classic' }, big);
        const n = (function count() {
          // yerleşim sınırda kesmeden önce kaç görsel üretiyor?
          const L = Ui.layout(st); return L.sprites.length;
        })();
        assert.ok(n < Ui.UI_SLOTS, `${lang}/${screen}: ${n} görsel`);
        Ui.layout(st).sprites.forEach((sp) => {
          assert.ok(fs.existsSync(path.join(ROOT, sp.src)), sp.src);
          // yuvarlak ekranın içinde kalsın
          const corners = [[sp.x, sp.y], [sp.x + sp.w, sp.y], [sp.x, sp.y + sp.h], [sp.x + sp.w, sp.y + sp.h]];
          corners.forEach(([x, y]) => assert.ok(Math.hypot(x - 233, y - 233) <= 233, `${lang}/${screen} ${sp.src} ekran dışında`));
        });
      }
    }
  }
});

function pngs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pngs(path.join(dir, e.name)) : (e.name.endsWith('.png') ? [path.join(dir, e.name)] : []));
}

test('paket boyutu bütçesi', () => {
  let total = 0;
  const big = [];
  for (const full of pngs(COMMON)) {
    const f = path.relative(COMMON, full);
    const n = fs.statSync(full).size;
    total += n;
    // tam ekran arka planlar (466x466, 3D) daha büyük olabilir
    const lim = /^bg_[abcdk]\.png$/.test(f) ? 128 * 1024 : BUDGET_FILE;
    if (n > lim) big.push(`${f} ${(n / 1024).toFixed(1)} KB`);
  }
  assert.deepEqual(big, [], 'tek görsel sınırı aşıldı (tools/compress_png.py ile sıkıştır)');
  assert.ok(total <= BUDGET_TOTAL, `toplam ${(total / 1024).toFixed(0)} KB > ${(BUDGET_TOTAL / 1024).toFixed(0)} KB`);
});
