'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../src/site/gold-pass.js'), 'utf8');

function page(storage) {
  const window = new EventTarget();
  const slider = new EventTarget();
  const output = {};
  slider.setAttribute = (key, value) => { slider[key] = value; };
  Object.defineProperty(window, 'localStorage', {
    get() {
      if (!storage) throw new Error('storage disabled');
      return storage;
    }
  });
  const context = { window, CustomEvent, document: { getElementById: id => id === 'gold-pass' ? slider : output } };
  vm.runInNewContext(script, context);
  return { window, slider, output, pass: context.COCGoldPass };
}

test('令牌四档设置与本机保存同步，其他存储变动不会改变选项', () => {
  const values = new Map([['coc-gold-pass.v1', '15'], ['coc-ledger.v1', 'existing']]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const { window, slider, output, pass } = page(storage);
  assert.equal(pass.get(), 15);
  assert.equal(output.textContent, '15%');
  const changes = [];
  window.addEventListener('coc:gold-pass-change', event => changes.push(event.detail));
  for (const [index, rate] of [0, 10, 15, 20].entries()) {
    slider.value = String(index);
    slider.dispatchEvent(new Event('input'));
    slider.dispatchEvent(new Event('change'));
    assert.equal(pass.get(), rate);
  }
  pass.set(5);
  assert.deepEqual(changes, [0, 10, 15, 20]);
  assert.equal(values.get('coc-gold-pass.v1'), '20');
  assert.equal(values.get('coc-ledger.v1'), 'existing');
  values.set('coc-gold-pass.v1', '10');
  const notify = key => window.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: storage }));
  notify('other-key');
  assert.equal(pass.get(), 20);
  notify('coc-gold-pass.v1');
  assert.equal(pass.get(), 10);
  values.delete('coc-gold-pass.v1');
  notify(null);
  assert.equal(pass.get(), 0);
});

test('没有现有设置、旧值无效或本机存储受限时，以零减免开始且仍可计算', () => {
  for (const raw of [null, '5', 'invalid']) {
    const { pass } = page({ getItem: () => raw, setItem() { throw new Error('quota'); } });
    assert.equal(pass.get(), 0);
    pass.set(15);
    assert.equal(pass.get(), 15);
  }
  const { pass, slider } = page(null);
  assert.equal(pass.get(), 0);
  pass.set(20);
  assert.equal(slider['aria-valuetext'], '减免 20%');
});
