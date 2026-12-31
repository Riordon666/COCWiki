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

test('年度回顾的七款国服皮肤按村庄编号使用独立缩略图和原图', () => {
  require('../data/cosmetics-game-ids.js');
  const expected = {
    52000462: '星海·超新星守护者',
    52000479: '星海·黑洞战神',
    52000488: '星海·脉冲蛮王',
    52000693: '未来领袖·守护者',
    52000728: '紫禁·禁城国师',
    52000758: '赤壁·小乔',
    52000764: '星海·星穹守护者'
  };
  const skins = Object.entries(expected).map(([id, name]) => {
    const item = items.find(row => row.id === globalThis.COCCosmeticGameIds.byGameId[id]);
    assert.equal(item?.name, name);
    assert.equal(item.image, 'assets/cosmetics/recap2026/cards/' + id + '.webp');
    assert.equal(item.art, 'assets/cosmetics/recap2026/' + id + '.webp');
    return item;
  });
  const { controls, gallery } = mountGallery({ items: skins, placeholder });
  const list = controls.get('[data-results]').innerHTML;
  for (const item of skins) {
    assert.ok(list.includes(item.image) && !list.includes(item.art), item.name);
    gallery.navigate(item.id);
    const modal = controls.get('[data-detail]').innerHTML;
    assert.ok(modal.includes('src="' + item.art + '"'), item.name);
    assert.ok(modal.includes('data-alternate="' + item.image + '"'), item.name);
  }
});

test('狂怒漫画女皇使用核实过的黑白图标，区分彩色动漫版和开发占位图', () => {
  require('../data/cosmetics-game-ids.js');
  const queen = items.find(row => row.id === globalThis.COCCosmeticGameIds.byGameId[52000227]);
  assert.equal(queen?.name, '狂怒漫画女皇');
  assert.equal(queen.image, 'assets/cosmetics/public/manga-fury-queen.webp');
  const icon = fs.readFileSync(path.join(site, queen.image));
  const digest = require('node:crypto').createHash('sha256').update(icon).digest('hex');
  assert.equal(digest, 'bf8037b301d554dd2d0410c16dda59edf4bf0a456c40fe5405b09c9acfb7080d');
});

test('狂怒漫画蛮王使用独立原图，国际服令牌爆料不计为两服上线', () => {
  const king = items.find(item => item.id === 'hero-tid-manga26-king-a57f21b0b5');
  assert.equal(king.image, 'assets/cosmetics/public/manga-fury-king.webp');
  assert.equal(king.recorded, '2026-06');
  assert.equal(king.released, '');
  assert.equal(king.price, '');
  assert.match(king.availability, /爆料.*国际服.*2027 年 1 月黄金令牌/);
  assert.match(king.availability, /国服获取方式尚未公布/);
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

test('外观补图沿用原条目和村庄映射，同款女皇可共图，云焰不可借图', () => {
  const byId = new Map(items.map(item => [item.id, item]));
  const china = byId.get('hero-tid-ouzhoubei-queen-hs-a8d226ff1d');
  const global = byId.get('hero-tid-football26-queen-63b5c6fa6d');
  assert.ok(china.image && china.image === global.image);
  assert.equal(china.english, global.english);
  assert.notEqual(china.region, global.region);
  const pony = byId.get('pet-k2-unipony021-4b5349bd11');
  const rainbow = items.find(i => i.name.includes('赛场虹光') && i.category === '战宠皮肤');
  assert.ok(rainbow.image && pony.image !== rainbow.image);
  require('../data/cosmetics-game-ids.js');
  const { byGameId } = globalThis.COCCosmeticGameIds;
  for (const [gid, name] of [[18000233, '13周年传送门'], [52000787, '皮影·戏火灵狐'], [52000901, '大秦·铸鼎卫']]) {
    const row = byId.get(byGameId[gid]);
    assert.equal(row.name, name);
    assert.ok(row.image && row.image !== placeholder, name);
  }
  for (const name of ['四季·琼枝诉雪', '星海气泡体验卡', '万剑归宗']) {
    const row = items.find(i => i.name === name);
    assert.ok(row?.image && row.image !== placeholder, name);
  }
});

test('有缩略图的外观在列表只加载小图，详情优先显示原图，加载失败时恢复居中', () => {
  const cards = items.filter(i => i.image.startsWith('assets/cosmetics/native/cards/'));
  assert.ok(cards.length >= 100);
  for (const item of cards) {
    assert.equal(item.image, 'assets/cosmetics/native/cards/' + item.id + '.webp');
    assert.equal(item.art, 'assets/cosmetics/native/' + item.id + '.webp');
    if (item.artShiftX !== undefined) assert.ok(Math.abs(item.artShiftX) <= 20);
  }
  const monkey = cards.find(i => i.name === '生肖·申猴');
  const { controls, gallery, root } = mountGallery({ items: [monkey], placeholder });
  const list = controls.get('[data-results]').innerHTML;
  assert.ok(list.includes(monkey.image) && !list.includes(monkey.art));
  gallery.navigate(monkey.id);
  const modal = controls.get('[data-detail]').innerHTML;
  assert.ok(modal.includes('src="' + monkey.art + '"'));
  assert.ok(modal.includes('data-alternate="' + monkey.image + '"'));
  assert.ok(modal.includes('translate:' + monkey.artShiftX + '%'));
  const img = {
    src: monkey.art, dataset: { alternate: monkey.image }, style: { removeProperty(name) { delete this[name]; }, translate: '15% 0' },
    closest: () => ({}), getAttribute: key => img[key]
  };
  const error = new Event('error');
  Object.defineProperty(error, 'target', { value: img });
  root.dispatchEvent(error);
  assert.equal(img.src, monkey.image);
  assert.equal(img.style.translate, undefined);
  assert.equal(img.dataset.alternate, undefined);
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
  return { root, controls, gallery: context.COCCosmetics };
}

test('关联缩略图失败时只请求一次村姑占位，占位也失败时收起图片', () => {
  const fallback = 'assets/cosmetics/villager.webp';
  const { root } = mountGallery({ items: [], placeholder: fallback });
  const thumb = { dataset: {}, closest() {}, querySelector() {} };
  const img = {
    src: 'assets/cosmetics/missing.webp', dataset: {}, hidden: false,
    closest: selector => selector.includes('.cc-rel-thumb') ? thumb : null,
    getAttribute: key => img[key]
  };
  function failImage() {
    const event = new Event('error');
    Object.defineProperty(event, 'target', { value: img });
    root.dispatchEvent(event);
  }
  failImage();
  assert.equal(img.src, fallback);
  assert.equal(thumb.dataset.missing, 'true');
  assert.equal(img.hidden, false);
  failImage();
  assert.equal(img.hidden, true);
});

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
  const reset = controls.get('[data-reset-inline]');
  for (const [direction, first, second, third, fourth] of [
    ['time-desc', 'late', 'midRec', 'early', 'oldest'],
    ['time-asc', 'oldest', 'early', 'midRec', 'late']
  ]) {
    sort.value = direction;
    sort.dispatchEvent(new Event('change'));
    assert.equal(reset.hidden, direction === 'time-desc');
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
    ['hero-tid-goblinmachine-41597db2dd', '两服共有'],
    ['hero-tid-hotrod-battle-copter-1ada5ffae1', '两服共有'],
    ['home-tid-scenery-worldcup2024-k2-9f99ea0c6b', '两服共有'],
    ['chat-paopao-fireworks-a9cd0841ba', '国服隐藏配置']
  ]) {
    assert.equal(byId.get(id).region, region, id);
  }
});

test('外观 GlobalID 映射表与村庄 JSON 点亮/筛选逻辑完整准确', () => {
  require('../data/cosmetics-game-ids.js');
  const villageStore = require('../src/site/village-store.js');
  const gameIds = globalThis.COCCosmeticGameIds;
  assert.ok(gameIds && gameIds.byGameId && Array.isArray(gameIds.trackableCategories));
  const idSet = new Set(items.map(row => row.id));
  const entries = Object.entries(gameIds.byGameId);
  assert.ok(entries.length >= 700, 'Expected >=700 GlobalID mappings');
  for (const [gid, cosmeticId] of entries) {
    assert.match(gid, /^\d+$/, gid);
    assert.ok(idSet.has(cosmeticId), 'Mapped cosmetic ID must exist in catalog: ' + cosmeticId);
  }

  // Extract owned cosmetics from synthetic village JSON
  const sampleSkinEntry = entries.find(([k]) => k.startsWith('52000'));
  const otherSkin = entries.find(([key, id]) => key.startsWith('52000') && !gameIds.builderBaseIds.includes(Number(key)) && id !== sampleSkinEntry[1]);
  const sampleSceneEntry = entries.find(([k]) => k.startsWith('60000'));
  const sampleDecoEntry = entries.find(([k]) => k.startsWith('18000'));
  const sampleEmoteEntry = entries.find(([k]) => k.startsWith('240000'));
  const village = {
    tag: '#TEST123',
    timestamp: 1700000000,
    buildings: [{ data: 1000001, lvl: 19 }],
    skins: [Number(sampleSkinEntry[0])],
    sceneries: [Number(sampleSceneEntry[0])],
    decos: [{ data: Number(sampleDecoEntry[0]), cnt: 1 }],
    emotes: [Number(sampleEmoteEntry[0])]
  };
  const extracted = villageStore.extractOwnedCosmetics(village, gameIds);
  assert.equal(extracted.tag, '#TEST123');
  assert.equal(extracted.ownedIds.has(sampleSkinEntry[1]), true);
  assert.equal(extracted.ownedIds.has(sampleSceneEntry[1]), true);
  assert.equal(extracted.ownedIds.has(sampleDecoEntry[1]), true);
  assert.equal(extracted.ownedIds.has(sampleEmoteEntry[1]), true);

  // Mount gallery with village loaded and verify lighting + owned/unowned filtering + modal badge
  const root = new EventTarget();
  const controls = new Map();
  root.querySelector = selector => {
    if (!controls.has(selector)) {
      controls.set(selector, Object.assign(new EventTarget(), { value: '', dataset: {}, replaceChildren() {} }));
    }
    return controls.get(selector);
  };
  const doc = Object.assign(new EventTarget(), { body: { classList: { toggle() {} } } });
  root.querySelector('[data-detail]').showModal = function () { this.open = true; };
  const fakeStore = {
    get: () => village,
    extractOwnedCosmetics: (v, m) => villageStore.extractOwnedCosmetics(v, m)
  };
  const testCatalog = {
    items: [
      { id: sampleSkinEntry[1], name: '已拥有皮肤', category: '英雄皮肤', group: '蛮王' },
      { id: otherSkin[1], name: '未拥有皮肤', category: '英雄皮肤', group: '蛮王' },
      { id: 'chat-bubble-untrackable', name: '未导出气泡', category: '聊天气泡' }
    ]
  };
  const context = {
    document: doc,
    window: new EventTarget(),
    COCCosmeticCatalog: testCatalog,
    COCCosmeticGameIds: gameIds,
    COCVillageStore: fakeStore,
    requestAnimationFrame() {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/cosmetics.js'), 'utf8'), context);
  context.COCCosmetics.mount(root);
  const results = controls.get('[data-results]');
  assert.match(results.innerHTML, /data-owned="true"/);
  assert.match(results.innerHTML, /已拥有 ✓/);
  assert.match(results.innerHTML, /data-unowned="true"/);

  // Open detail modal on owned item -> owned badge present
  const dialog = controls.get('[data-detail]');
  context.COCCosmetics.navigate(sampleSkinEntry[1]);
  assert.match(dialog.innerHTML, /当前村庄已拥有/);
  context.COCCosmetics.navigate('chat-bubble-untrackable');
  assert.match(dialog.innerHTML, /导出 JSON 未包含此类/);
});

test('双旦装饰按国服村庄导出编号点亮，获取途径保留区服区别', () => {
  require('../data/cosmetics-game-ids.js');
  const store = require('../src/site/village-store.js');
  const ids = globalThis.COCCosmeticGameIds;
  for (const [gid, name, terms] of [
    [18000457, '护盾战旗', /国服.*烟花庆典.*国际服.*Supercell Store/],
    [18000464, '冰上开战', /国服.*掌控英雄.*14 颗胜利之星.*国际服/]
  ]) {
    const entry = items.find(item => item.name === name);
    assert.equal(ids.byGameId[gid], entry.id);
    assert.match(entry.availability, terms);
    const result = store.extractOwnedCosmetics({ decos: [{ data: gid, cnt: 1 }] }, ids);
    assert.deepEqual([...result.ownedIds], [entry.id]);
  }
});

function shareDialogFixture() {
  const controls = new Map();
  const encodings = [];
  const dialog = Object.assign(new EventTarget(), {
    isConnected: true, setAttribute() {},
    showModal() { this.open = true; },
    close() { this.open = false; this.dispatchEvent(new Event('close')); },
    querySelector(selector) {
      if (!controls.has(selector)) controls.set(selector, {
        disabled: false,
        checked: selector === '[data-share-hide-tag]' && /data-share-hide-tag checked/.test(this.innerHTML),
        classList: { toggle() {} },
        setAttribute(name, value) { this[name] = String(value); },
        removeAttribute(name) { delete this[name]; }
      });
      return controls.get(selector);
    }
  });
  const tag = '#SHARETEST';
  function createCanvas() {
    const labels = [];
    const gradient = () => ({ addColorStop() {} });
    const ctx = {
      createLinearGradient: gradient, createRadialGradient: gradient,
      measureText: text => ({ width: text.length * 8 }),
      fillText: text => labels.push(text)
    };
    for (const method of 'scale save restore beginPath moveTo lineTo stroke arcTo closePath fill fillRect quadraticCurveTo'.split(' ')) {
      ctx[method] = () => {};
    }
    return {
      getContext: () => ctx,
      toBlob(callback) { encodings.push(() => callback({ tagged: labels.includes(tag) })); }
    };
  }
  let nextUrl = 0;
  const context = {
    document: { createElement: name => name === 'canvas' ? createCanvas() : dialog,
      body: { append() {} }, getElementById: () => null },
    Image: class { set src(value) { this.onerror(); } },
    URL: { createObjectURL: blob => 'blob:test/' + ++nextUrl + (blob.tagged ? '/tag' : '/hidden'), revokeObjectURL() {} }
  };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/site/share-card.js'), 'utf8'), context);
  return {
    dialog, open: () => context.COCShareCard.openCosmeticsCard({ items: [], ownedIds: new Set(), tag, counts: { total: 0 } }),
    async nextEncoding() {
      await new Promise(setImmediate);
      assert.equal(encodings.length, 1, 'expected one pending PNG encoding');
      return encodings.shift();
    }
  };
}

test('分享图只允许导出当前隐私设置对应的成图，重开时恢复隐藏标签', async () => {
  const { dialog, open, nextEncoding } = shareDialogFixture();
  const initial = open();
  const hide = dialog.querySelector('[data-share-hide-tag]');
  const copy = dialog.querySelector('[data-share-copy]');
  const save = dialog.querySelector('[data-share-download]');
  function assertLocked() {
    assert.equal(copy.disabled, true);
    assert.ok(!save.href);
    assert.equal(save['aria-disabled'], 'true');
  }
  assert.equal(hide.checked, true);
  (await nextEncoding())();
  await initial;
  assert.match(save.href, /\/hidden$/);

  hide.checked = false;
  const reveal = hide.onchange();
  (await nextEncoding())();
  await reveal;
  assert.equal(copy.disabled, false);
  assert.match(save.href, /\/tag$/);

  hide.checked = true;
  const conceal = hide.onchange();
  assertLocked();
  const finishOlder = await nextEncoding();
  hide.checked = false;
  const latest = hide.onchange();
  const finishLatest = await nextEncoding();
  finishOlder();
  await conceal;
  assertLocked();
  dialog.close();
  const reopened = open();
  assert.equal(hide.checked, true);
  assertLocked();
  (await nextEncoding())();
  await reopened;
  const expected = save.href;
  assert.match(expected, /\/hidden$/);
  finishLatest();
  await latest;
  assert.equal(save.href, expected);
  assert.equal(dialog.querySelector('[data-share-img]').src, expected);
  assert.equal(copy.disabled, false);
});

test('选中场景子分类时保留主分类位置，重置后清除两级选中状态', () => {
  const { controls } = mountGallery({ items: items.filter(item => /场景/.test(item.category)) });
  const nav = controls.get('[data-nav]'), subnav = controls.get('[data-subnav]');
  const reset = controls.get('[data-reset-inline]');
  controls.get('[data-search]').focus = () => {};
  subnav.querySelector = () => null;
  const event = new Event('click');
  Object.defineProperty(event, 'target', {
    value: { closest: () => ({ dataset: { category: '场景', group: '家乡场景' } }) }
  });
  subnav.dispatchEvent(event);
  assert.match(nav.innerHTML, /data-current-branch data-category="场景"/);
  assert.match(subnav.innerHTML, /data-group="家乡场景" aria-pressed="true"/);
  assert.equal(reset.hidden, false);
  reset.dispatchEvent(new Event('click'));
  assert.equal(subnav.hidden, true);
  assert.equal(reset.hidden, true);
  assert.doesNotMatch(nav.innerHTML, /data-current-branch/);
});

test('冬日猎场沿用原图鉴 ID，黯林女皇确认两服，冬日守护者仅记录国际服档期', () => {
  const queen = items.find(x => x.id === 'hero-winterhunt-dark-wood-queen-2026');
  assert.equal(queen.region, '两服共有');
  assert.match(queen.released, /^2026-12-11/);
  const warden = items.find(x => x.id === 'hero-winterhunt-winter-warden-2026');
  assert.match(warden.released, /^2026-12-13（国际服）/);
  assert.equal(warden.region, '国际服');
});

test('障碍物独立目录包含四个节日，按年份、村庄及双服编号区分灯笼和圣诞树', () => {
  const seasonal = items.filter(i => i.category === '障碍物');
  for (const [group, min] of [['春节', 13], ['周年庆', 10], ['万圣节', 13], ['圣诞树', 15]]) {
    assert.ok(seasonal.filter(i => i.group === group).length >= min);
  }
  assert.equal(new Set(seasonal.map(i => i.obstacle.cnId)).size, seasonal.length);
  for (const i of seasonal) {
    assert.ok(i.image && i.obstacle.year && i.obstacle.seconds > 0 && i.obstacle.loot > 0);
    assert.ok(i.obstacle.cost >= 0 && i.obstacle.width > 0 && i.obstacle.height > 0);
  }
  const { controls, gallery } = mountGallery({ items });
  gallery.navigate('obstacles');
  const result = controls.get('[data-results]');
  assert.equal((result.innerHTML.match(/data-item="/g) || []).length, seasonal.length);
  assert.doesNotMatch(result.innerHTML, /decoration-dragon-boat/);
  assert.ok(result.innerHTML.indexOf('obstacle-8000141') < result.innerHTML.indexOf('decoration-tid-obstacle-k2-lny2025-fu-'));
  const search = controls.get('[data-search]');
  search.value = '红火灯笼 夜世界';
  search.dispatchEvent(new Event('input'));
  assert.match(result.innerHTML, /obstacle-8000075/);
  assert.doesNotMatch(result.innerHTML, /obstacle-8000079/);
  search.value = '2020 灯笼';
  search.dispatchEvent(new Event('input'));
  assert.match(result.innerHTML, /obstacle-8000079/);
  assert.doesNotMatch(result.innerHTML, /obstacle-8000075/);
  gallery.navigate('obstacle-8000075');
  assert.match(controls.get('[data-detail]').innerHTML, /夜世界.*1,000 夜金.*75,000 夜水/);
  const tree = seasonal.find(i => i.obstacle.cnId === 8000145);
  assert.equal(tree.internationalId, '8000140');
  assert.equal(tree.id, 'decoration-clashmas-tree-2026');
  const kumquat = seasonal.find(i => i.obstacle.cnId === 8000140);
  assert.equal(kumquat.name, '金桔树');
  assert.equal(kumquat.internationalId, '8000136');
  assert.equal(seasonal.find(i => i.obstacle.cnId === 8000110).region, '国际服');
});

test('国服点亮按村庄字段和国服编号匹配，双形态去重，前瞻条目不点亮', () => {
  require('../data/cosmetics-game-ids.js');
  const ids = globalThis.COCCosmeticGameIds;
  const store = require('../src/site/village-store.js');
  assert.ok(ids.trackableCategories.includes('障碍物'));
  for (const i of items.filter(it => it.obstacle)) {
    assert.equal(ids.byGameId[i.obstacle.cnId], i.id);
    if (i.obstacle.decoId) assert.equal(ids.byGameId[i.obstacle.decoId], i.id);
    assert.equal(ids.builderBaseIds.includes(i.obstacle.cnId), i.obstacle.village === '夜世界');
  }
  const result = store.extractOwnedCosmetics({
    obstacles: [{ data: 8000140 }, { data: 8000130 }], obstacles2: [{ data: 8000075 }],
    decos: [{ data: 18000187 }, { data: 18000333 }, { data: 18000460 }]
  }, ids);
  assert.equal(result.ownedIds.size, 4);
  for (const gid of [8000140, 8000130, 8000075, 18000333]) assert.ok(result.ownedIds.has(ids.byGameId[gid]));
  for (const gid of [8000145, 8000079, 18000214]) assert.ok(result.unownedIds.has(ids.byGameId[gid]));
  const incomplete = store.extractOwnedCosmetics({ obstacles: [] }, ids);
  assert.ok(!incomplete.unownedIds.has(ids.byGameId[8000075]));
  assert.ok(!incomplete.unownedIds.has(ids.byGameId[8000130]));
  assert.equal(ids.byGameId[18000333], 'decoration-dragon-boat-2026');
  assert.notEqual(ids.byGameId[18000214], ids.byGameId[18000333]);
});
