const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const site = path.join(__dirname, '..');
require('../data/cosmetics.js');
const { items, placeholder, asOf } = globalThis.COCCosmeticCatalog;

test('外观目录可用独立链接访问，缺图共用村姑图片', () => {
  assert.match(asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(items.length > 0);
  assert.ok(items.some(item => !item.image));
  assert.ok(items.some(item => item.image));
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  for (const item of items) {
    assert.ok(item.id && item.name && item.category, JSON.stringify(item));
    assert.equal(decodeURIComponent(encodeURIComponent(item.id)), item.id);
    for (const value of [item.imageSource, item.source, item.note]) {
      assert.doesNotMatch(value || '', /(?:^|[\s"'(])(?:[A-Z]:[\\/]|file:\/\/\/?)/i, item.id);
    }
  }
  assert.equal(placeholder, 'assets/cosmetics/villager.webp');
});

test('所有站内外观图均为可随静态站部署的 WebP', () => {
  const localArt = new Set([placeholder, ...items.flatMap(item => [item.image, item.art]).filter(Boolean)]);
  for (const image of localArt) {
    assert.match(image, /^assets\/cosmetics\/[\w/-]+\.webp$/);
    assert.ok(!image.includes('..'), image);
    const file = fs.readFileSync(path.join(site, image));
    assert.ok(file.length > 20 && file.toString('ascii', 0, 4) === 'RIFF' && file.toString('ascii', 8, 12) === 'WEBP', image);
  }
});

test('漫画变体与两季科迪皮肤使用各自的图片或缺图占位', () => {
  const related = items.filter(item => item.english.startsWith('Manga Fury ') || item.english === 'King Rhodes');
  assert.equal(related.length, 7);
  for (const item of related) {
    const other = item.english === 'King Rhodes' ? 'King Cody' : item.english.replace('Manga Fury', 'Anime Fury');
    const variant = items.find(row => row.english === other && row.group === item.group);
    assert.ok(variant?.image, other);
    assert.ok(!item.image || item.image !== variant.image, item.name);
  }
});

test('同村庄同名同图装饰的不同游戏记录有各自的目录编号', () => {
  const groups = new Map();
  for (const row of items.filter(item => item.category === '村庄装饰' && item.image)) {
    const key = [row.group, row.name, row.english, row.image].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  for (const rows of groups.values()) {
    if (rows.length < 2) continue;
    for (const row of rows) assert.match(row.internationalId, /^\d+$/);
    assert.equal(new Set(rows.map(row => row.internationalId)).size, rows.length);
  }
});

test('推出时间两个方向只排序已知发行日期，保留所属服务器，客户端记录月独立展示', () => {
  const catalog = { items: [
    { id: 'late', name: '十一月发行', released: '2026-11-09（国际服）' },
    { id: 'early', name: '九月发行', released: '2026-09-03（国际服）' },
    { id: 'recorded', name: '仅有记录', recorded: '2026-10' }
  ] };
  // Stand-ins accept event listeners and the markup written by the real gallery mount.
  const root = new EventTarget();
  const controls = new Map();
  root.querySelector = selector => {
    if (!controls.has(selector)) {
      controls.set(selector, Object.assign(new EventTarget(), { value: '', replaceChildren() {} }));
    }
    return controls.get(selector);
  };
  const document = Object.assign(new EventTarget(), { body: { classList: { toggle() {} } } });
  const context = { document, window: new EventTarget(), COCCosmeticCatalog: catalog };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/cosmetics.js'), 'utf8'), context);
  context.COCCosmetics.mount(root);

  const results = controls.get('[data-results]');
  assert.match(results.innerHTML, /记录 2026-10/);
  const sort = controls.get('[data-sort]');
  for (const [direction, first, second] of [['time-desc', 'late', 'early'], ['time-asc', 'early', 'late']]) {
    sort.value = direction;
    sort.dispatchEvent(new Event('change'));
    const cards = Array.from(results.innerHTML.matchAll(/data-item="([^"]+)"/g), match => match[1]);
    assert.deepEqual(cards, [first, second, 'recorded']);
    assert.match(results.innerHTML, /发行 2026-11-09（国际服）/);
    assert.match(results.innerHTML, /发行日期待核/);
    assert.doesNotMatch(results.innerHTML, /2026-10/);
  }
});
