'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const COCProgress = require('../src/progress/progress-engine.js');
const source = fs.readFileSync(path.join(__dirname, '../src/site/village-store.js'), 'utf8');
const latest = 'coc-village.latest.v1';
const key = tag => 'coc-village.v1:' + encodeURIComponent(tag.toUpperCase());
const village = (tag, timestamp) => ({ tag, timestamp, buildings: [{ data: 1000001, lvl: 11 }] });
function testStorage() {
  const entries = new Map();
  return {
    get length() { return entries.size; },
    key(i) { return [...entries.keys()][i] ?? null; },
    getItem(k) { return entries.get(k) ?? null; },
    setItem(k, v) { entries.set(k, String(v)); },
    removeItem(k) { entries.delete(k); }
  };
}
function newTab(storage) {
  const listeners = new Map();
  const tab = {
    localStorage: storage, COCProgress,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    addEventListener(type, fn) { listeners.set(type, [...(listeners.get(type) || []), fn]); },
    dispatchEvent(evt) { for (const fn of listeners.get(evt.type) || []) fn(evt); }
  };
  vm.runInNewContext(source, tab);
  return {
    store: tab.COCVillageStore,
    onChange(fn) { tab.addEventListener('coc:village-change', e => fn(e.detail.village)); },
    storageEvent(key, oldValue = null) {
      tab.dispatchEvent({ type: 'storage', key, oldValue, newValue: storage.getItem(key), storageArea: storage });
    }
  };
}
test('粘贴/剪贴板导入只在当前标签联动，显式保存才写入账号快照', () => {
  const db = testStorage(), here = newTab(db), other = newTab(db);
  const draft = village('#A', 20);
  const seen = [];
  here.onChange(v => seen.push(v?.tag));
  here.store.set(draft, { source: 'appearance' });
  assert.equal(here.store.get().tag, '#A');
  assert.deepEqual(seen, ['#A']);
  assert.equal(db.length, 0);
  assert.equal(other.store.get(), null);
  assert.equal(newTab(db).store.get(), null);
  assert.equal(here.store.save(draft), true);
  assert.deepEqual(JSON.parse(db.getItem(key('#A'))), draft);
  assert.equal(db.getItem(latest), key('#A'));
  assert.equal(other.store.get().tag, '#A');
  here.store.set(village('#A', 10));
  assert.equal(here.store.save(here.store.get()), false);
  assert.equal(here.store.get().timestamp, 10);
  assert.equal(newTab(db).store.get().timestamp, 20);
  const bad = { ...draft, buildings: [{ data: 'unknown' }] };
  assert.throws(() => here.store.set(bad), /实体 ID/);
  assert.equal(here.store.get().timestamp, 10);
});
test('迁移旧版 latest 时只保留一次临时预览，旧副本不会在刷新后复活', () => {
  const db = testStorage();
  const old = village('#OLD', 12), saved = village('#OLD', 11);
  db.setItem(latest, JSON.stringify(old));
  const a = newTab(db);
  assert.equal(a.store.get().timestamp, 12);
  assert.equal(a.store.hasNewerSnapshot(saved), true);
  assert.equal(a.store.hasNewerSnapshot(old), false);
  assert.equal(db.getItem(latest), null);
  assert.equal(a.store.get().timestamp, 12);
  assert.equal(newTab(db).store.get(), null);
  db.setItem(latest, JSON.stringify(old));
  db.setItem(key('#OLD'), JSON.stringify(saved));
  const b = newTab(db);
  assert.equal(b.store.get().timestamp, 11);
  assert.equal(b.store.hasNewerSnapshot(old), false);
  assert.equal(b.store.hasNewerSnapshot({ tag: '#old', timestamp: 10 }), true);
  assert.equal(b.store.hasNewerSnapshot({ tag: '#OTHER', timestamp: 10 }), false);
  assert.equal(db.getItem(latest), key('#OLD'));
  b.store.forget(key('#OLD'));
  assert.equal(b.store.get(), null);
  assert.equal(newTab(db).store.get(), null);
});
test('载入、清除点亮与删除存档区分，删除当前账号后两个标签均清除', () => {
  const db = testStorage(), a = newTab(db), b = newTab(db);
  a.store.save(village('#A', 10));
  a.store.save(village('#B', 30));
  assert.equal(b.store.get().tag, '#B');
  a.store.selectSaved(key('#A'));
  b.storageEvent(latest);
  assert.equal(b.store.get().tag, '#A');
  a.store.clear();
  assert.ok(db.getItem(key('#A')) && db.getItem(key('#B')));
  b.storageEvent(latest);
  assert.equal(b.store.get(), null);
  assert.equal(newTab(db).store.get(), null);
  a.store.selectSaved(key('#B'));
  b.storageEvent(latest);
  assert.equal(b.store.get().tag, '#B');
  const oldRaw = db.getItem(key('#B'));
  a.store.forget(key('#B'));
  b.storageEvent(key('#B'), oldRaw);
  assert.equal(a.store.get(), null);
  assert.equal(b.store.get(), null);
  assert.equal(newTab(db).store.get(), null);
  assert.ok(db.getItem(key('#A')));
});
test('其他标签存档或删除与当前账号无关时，保留本页临时草稿', () => {
  const db = testStorage(), a = newTab(db), b = newTab(db);
  a.store.save(village('#A', 10));
  assert.equal(b.store.get().tag, '#A');
  b.store.set(village('#B', 12));
  a.store.save(village('#A', 20));
  b.storageEvent(key('#A'));
  assert.equal(b.store.get().tag, '#B');
  b.store.forget(key('#A'));
  assert.equal(b.store.get().tag, '#B');
  assert.equal(db.getItem(key('#B')), null);
  assert.equal(newTab(db).store.get(), null);
});
test('本机限制持久化时可预览与清除，保存错误会明确返回', () => {
  const tab = newTab(null);
  tab.store.set(village('#TEMP', 4));
  assert.equal(tab.store.get().tag, '#TEMP');
  assert.throws(() => tab.store.save(tab.store.get()), /限制/);
  tab.store.clear();
  assert.equal(tab.store.get(), null);
});

function mountProgress() {
  const storage = testStorage();
  const controls = new Map();
  const root = new EventTarget();
  Object.assign(root, {
    dataset: {}, classList: { add() {} }, querySelectorAll: () => [],
    querySelector(key) {
      if (!controls.has(key)) controls.set(key, Object.assign(new EventTarget(), {
        value: '', options: [], classList: { toggle() {} }, querySelector: () => null,
        replaceChildren(...items) { this.options = items; this.value = ''; },
        add(item) { this.options.push(item); }
      }));
      return controls.get(key);
    }
  });
  const ctx = {
    COCProgress, localStorage: storage, addEventListener() {}, setInterval() {}, clearInterval() {},
    document: { addEventListener() {}, getElementById: () => null },
    Option: class { constructor(text, value) { this.text = text; this.value = value; } },
    MutationObserver: class { observe() {} }
  };
  const site = path.join(__dirname, '..');
  for (const file of ['data/meta.js', 'data/buildings.js', 'data/lab.js', 'data/heroes.js',
    'src/site/village-store.js', 'src/progress/progress-view.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(site, file), 'utf8'), ctx);
  }
  root.querySelector('#pv-builders').value = '6';
  root.querySelector('#pv-target').value = 'current';
  ctx.COCVillage.mount(root, ctx.COCCatalog);
  function click(action) {
    root.querySelector('[data-do="' + action + '"]').dispatchEvent(new Event('click'));
  }
  const advice = () => ({ ...ctx.COCVillage.getBookAdvice() });
  return { root, ctx, click, storage, advice };
}

test('进度示例与个人礼包用书建议隔离，空账号保持无建议，个人草稿仍可使用', () => {
  const { root, ctx, click, storage, advice } = mountProgress();
  click('demo');
  assert.match(root.querySelector('#pv-title').textContent, /19 本/);
  assert.deepEqual(advice(), {});
  assert.equal(ctx.COCVillageStore.get(), null);
  assert.equal(root.querySelector('[data-do="save"]').disabled, true);
  click('save');
  assert.equal(storage.length, 0);

  const personal = village('#PERSONAL', Math.floor(Date.now() / 1000));
  personal.buildings.push({ data: 1000008, lvl: 5 });
  root.querySelector('#pv-json').value = JSON.stringify(personal);
  click('compute');
  assert.equal(ctx.COCVillageStore.get().tag, personal.tag);
  const expected = advice();
  assert.ok(expected.buildingBook > 0);
  click('demo');
  assert.match(root.querySelector('#pv-title').textContent, /19 本/);
  assert.equal(ctx.COCVillageStore.get().tag, personal.tag);
  root.querySelector('#pv-target').value = 'max';
  root.querySelector('#pv-builders').value = '2';
  root.querySelector('#pv-helpers').checked = true;
  assert.deepEqual(advice(), expected);
  click('exit-demo');
  assert.equal(root.dataset.villageKind, 'personal');
  assert.equal(root.querySelector('#pv-target').value, 'current');
  assert.equal(root.querySelector('#pv-builders').value, '6');
  assert.ok(!root.querySelector('#pv-helpers').checked);
  assert.deepEqual(advice(), expected);
  assert.equal(storage.length, 0);
});

test('文件能读但内容无效时说明错误，保留上一次结果，不把文件正文放进输入框', async () => {
  const { root, ctx, click, storage } = mountProgress();
  const file = root.querySelector('#pv-file');
  const message = root.querySelector('#pv-message');
  const source = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  file.files = [{ text: async () => source }];
  for (const preview of [false, true]) {
    if (preview) click('demo');
    file.dispatchEvent(new Event('change'));
    await new Promise(resolve => setImmediate(resolve));
    assert.match(message.textContent, /文件内容无法导入/);
    assert.equal(root.dataset.villageKind, preview ? 'demo' : 'empty');
    if (preview) assert.match(message.textContent, /仍为示例村庄/);
    assert.equal(root.querySelector('#pv-json').value, '');
  }
  click('exit-demo');
  assert.equal(root.dataset.villageKind, 'empty');
  assert.equal(root.querySelector('#pv-results').hidden, true);
  assert.equal(ctx.COCVillageStore.get(), null);
  assert.equal(storage.length, 0);
});

test('较迟返回的文件读取不能覆盖新打开的村庄结果和提示', async () => {
  const { root, click } = mountProgress();
  const file = root.querySelector('#pv-file');
  let finish;
  file.files = [{ text: () => new Promise(resolve => { finish = resolve; }) }];
  file.dispatchEvent(new Event('change'));
  click('demo');
  const notice = root.querySelector('#pv-message').textContent;
  finish('内容无效');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(root.dataset.villageKind, 'demo');
  assert.equal(root.querySelector('#pv-message').textContent, notice);
  assert.equal(root.querySelector('#pv-json').value, '');
});
