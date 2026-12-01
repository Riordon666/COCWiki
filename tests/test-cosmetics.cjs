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
    assert.equal(item.source, undefined, item.id);
    assert.equal(item.imageSource, undefined, item.id);
    assert.equal(item.imageStatus, undefined, item.id);
    for (const value of Object.values(item)) {
      if (typeof value !== 'string') continue;
      assert.doesNotMatch(value, /(?:^|[\s"'(])(?:[A-Z]:[\\/]|file:\/\/\/?)/i, item.id);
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

function mountGallery(catalog) {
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
  root.querySelector('[data-detail]').showModal = function () { this.open = true; };
  const context = { document, window: new EventTarget(), COCCosmeticCatalog: catalog, requestAnimationFrame() {} };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/cosmetics.js'), 'utf8'), context);
  context.COCCosmetics.mount(root);
  return { controls, gallery: context.COCCosmetics };
}

test('外观详情按日期来源显示标签，保留所属服，缺少日期时省略该行', () => {
  const { controls, gallery } = mountGallery({ items: [
    { id: 'both', name: '双日期', released: '2026-11-09（国际服）', recorded: '2026-10' },
    { id: 'record', name: '仅记录', recorded: '2025-03' },
    { id: 'empty', name: '无日期' }
  ] });
  const dialog = controls.get('[data-detail]');
  gallery.navigate('both');
  assert.match(dialog.innerHTML, /<dt>上线时间<\/dt><dd>2026-11-09（国际服）<\/dd>/);
  assert.doesNotMatch(dialog.innerHTML, /<dt>客户端记录月份<\/dt>/);
  gallery.navigate('record');
  assert.match(dialog.innerHTML, /<dt>客户端记录月份<\/dt><dd>2025-03<\/dd>/);
  assert.doesNotMatch(dialog.innerHTML, /<dt>上线时间<\/dt>/);
  gallery.navigate('empty');
  assert.doesNotMatch(dialog.innerHTML, /<dt>(?:上线时间|客户端记录月份)<\/dt>/);
});

test('默认按推出时间新→旧排列，两个方向统一按日期排序且无日期项排最后', () => {
  const catalog = { items: [
    { id: 'late', name: '十一月发行', released: '2026-11-09（国际服）' },
    { id: 'midRec', name: '十月记录', recorded: '2026-10' },
    { id: 'early', name: '九月发行', released: '2026-09-03（国际服）' },
    { id: 'oldest', name: '最早记录', recorded: '2019-04' },
    { id: 'undated', name: '无日期外观' }
  ] };
  const { controls } = mountGallery(catalog);

  const results = controls.get('[data-results]');
  const initialCards = Array.from(results.innerHTML.matchAll(/data-item="([^"]+)"/g), match => match[1]);
  assert.deepEqual(initialCards, ['late', 'midRec', 'early', 'oldest', 'undated']);
  assert.match(results.innerHTML, />2019-04</);
  assert.match(results.innerHTML, />2026-11-09</);
  assert.doesNotMatch(results.innerHTML, /发行待核|发行日期待核/);
  const sort = controls.get('[data-sort]');
  for (const [direction, first, second, third, fourth] of [
    ['time-desc', 'late', 'midRec', 'early', 'oldest'],
    ['time-asc', 'oldest', 'early', 'midRec', 'late']
  ]) {
    sort.value = direction;
    sort.dispatchEvent(new Event('change'));
    const cards = Array.from(results.innerHTML.matchAll(/data-item="([^"]+)"/g), match => match[1]);
    assert.deepEqual(cards, [first, second, third, fourth, 'undated']);
    assert.match(results.innerHTML, />2026-11-09</);
    assert.match(results.innerHTML, />2026-10</);
    assert.match(results.innerHTML, />2019-04</);
    assert.doesNotMatch(results.innerHTML, /发行待核|发行日期待核/);
  }
});

test('有国服售价和国际服发行记录的泰坦皮肤进入两服共有，待核条目保留证据范围', () => {
  const byId = new Map(items.map(row => [row.id, row]));
  const titanIds = [
    'hero-tid-th19-king-6a7e14b033',
    'hero-tid-th19-queen-7bceded97f',
    'hero-tid-th19-warden-582d5d0ba1',
    'hero-tid-th19-minion-prince-969743ed83',
    'hero-tid-th19-duke-c12fa4c2c5'
  ];
  for (const id of titanIds) {
    const row = byId.get(id);
    assert.equal(row.region, '两服共有', id);
    assert.match(row.availability, /国服直购/, id);
    assert.match(row.released, /国际服/, id);
  }

  for (const [id, region] of [
    ['hero-tid-xinghai-minion-3ffaa485c7', '国服已收录'],
    ['hero-tid-goblinmachine-41597db2dd', '跨服待核'],
    ['hero-tid-hotrod-battle-copter-1ada5ffae1', '跨服待核'],
    ['home-tid-scenery-worldcup2024-k2-9f99ea0c6b', '跨服待核'],
    ['chat-paopao-fireworks-a9cd0841ba', '国服隐藏配置']
  ]) {
    assert.equal(byId.get(id).region, region, id);
  }
});
