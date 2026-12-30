'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const script = fs.readFileSync(path.join(__dirname, '../src/site/presence.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function page({ protocol = 'https:', values = new Map(), visible = true } = {}) {
  const window = new EventTarget();
  const badge = { hidden: true }, count = {};
  const document = Object.assign(new EventTarget(), {
    visibilityState: visible ? 'visible' : 'hidden',
    getElementById: id => id === 'site-presence' ? badge : count
  });
  const calls = [], timers = new Set();
  const client = { badge, count, window, calls, timers, reply: async () => ({ online: 5 }), now: 1_000_000 };
  const context = {
    window, document, location: { protocol }, crypto: webcrypto, AbortController,
    navigator: { locks: { request: (name, options, callback) => callback() } },
    Date: { now: () => client.now }, setTimeout, clearTimeout,
    setInterval: (fn, ms) => { timers.add(fn); assert.equal(ms, 25_000); return fn; },
    clearInterval: fn => timers.delete(fn),
    fetch: async (url, options) => {
      calls.push({ url, ...options, data: JSON.parse(options.body) });
      return { ok: true, json: client.reply };
    }
  };
  if (values) context.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  client.visible = async on => {
    document.visibilityState = on ? 'visible' : 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
  };
  client.tick = async (ms = 25_000) => {
    client.now += ms;
    for (const timer of timers) timer();
    await flush();
  };
  vm.runInNewContext(script, context);
  return client;
}

test('在线人数只向同源发送临时 ID，同浏览器合并，闲置到期或超过最长周期后更换', async () => {
  const values = new Map([['coc-ledger.v1', 'existing']]);
  const a = page({ values }), b = page({ values });
  await flush();
  const post = a.calls[0];
  assert.equal(post.url, 'api/presence');
  assert.equal(post.method, 'POST');
  assert.equal(post.mode, 'same-origin');
  assert.equal(post.credentials, 'omit');
  assert.equal(post.referrerPolicy, 'strict-origin');
  assert.equal(post.redirect, 'error');
  assert.deepEqual(Object.keys(post.data), ['id']);
  assert.match(post.data.id, /^[0-9a-f]{32}$/);
  assert.equal(post.data.id, b.calls[0].data.id);
  assert.equal(a.count.textContent, '5');
  assert.equal(a.badge.hidden, false);
  await a.tick();
  assert.equal(post.data.id, a.calls.at(-1).data.id);
  await a.tick(75_000);
  const fresh = a.calls.at(-1).data.id;
  assert.notEqual(post.data.id, fresh);
  const key = 'coc-presence.v1';
  values.set(key, JSON.stringify({ id: fresh, last: a.now, start: a.now - 4 * 3600_000 }));
  await a.tick();
  assert.notEqual(a.calls.at(-1).data.id, fresh);
  assert.equal(values.get('coc-ledger.v1'), 'existing');
});

test('离线文件不发送请求，后台与缓存页面暂停，恢复时只开一个定时器', async () => {
  const file = page({ protocol: 'file:' });
  const a = page({ visible: false, values: null });
  await flush();
  assert.equal(file.calls.length, 0);
  assert.equal(a.calls.length, 0);
  await a.visible(true);
  a.window.dispatchEvent(new Event('pageshow'));
  assert.equal(a.timers.size, 1);
  await a.tick();
  assert.equal(a.calls.length, 2);
  assert.equal(a.calls[0].data.id, a.calls[1].data.id);
  await a.visible(false);
  await a.tick();
  assert.equal(a.timers.size, 0);
  assert.equal(a.calls.length, 2);
  await a.visible(true);
  assert.equal(a.calls.length, 3);
  a.window.dispatchEvent(new Event('pagehide'));
  assert.equal(a.timers.size, 0);
  assert.equal(a.badge.hidden, true);
});

test('网络异常及非法人数均隐藏，旧请求返回不能覆盖新结果', async () => {
  const a = page();
  await flush();
  for (const value of [0, -1, '15', 2.8, null, Number.MAX_SAFE_INTEGER + 1]) {
    a.reply = async () => ({ online: value });
    await a.tick();
    assert.equal(a.badge.hidden, true);
  }
  a.reply = async () => { throw new Error('offline'); };
  await a.tick();
  assert.equal(a.badge.hidden, true);
  let finish;
  a.reply = () => new Promise(resolve => { finish = resolve; });
  await a.tick();
  const pending = a.calls.at(-1);
  await a.visible(false);
  assert.equal(pending.signal.aborted, true);
  a.reply = async () => ({ online: 11 });
  await a.visible(true);
  finish({ online: 99 });
  await flush();
  assert.equal(a.count.textContent, '11');
  assert.equal(a.badge.hidden, false);
});
