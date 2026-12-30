'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { createServer } = require('../server/village-sync.cjs');

async function fixture(t) {
  let time = 0, villageCalls = 0;
  const store = {
    perform() { villageCalls++; return { handled: true }; },
    collect() {}
  };
  const server = createServer(store, () => time);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  const origin = process.env.COC_SYNC_ORIGIN || 'http://127.0.0.1:' + port;
  async function request(value, options = {}) {
    const body = typeof value === 'string' ? value : JSON.stringify(value);
    const headers = { 'Content-Type': 'application/json', Origin: origin, ...options.headers };
    if (options.noOrigin) delete headers.Origin;
    const result = new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1', port, path: options.path || '/api/presence',
        method: options.method || 'POST', headers
      }, res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, data }));
      });
      req.on('error', reject);
      req.end(body);
    });
    const response = await result;
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(response.headers['set-cookie'], undefined);
    assert.equal(response.status, options.status ?? 200);
    return JSON.parse(response.data);
  }
  return { request, advance: ms => { time += ms; }, villageCalls: () => villageCalls };
}

const a = { id: 'a'.repeat(32) }, b = { id: 'b'.repeat(32) };

test('在线人数只计算 75 秒内的不同浏览器标识，刷新后续期，过期按顺序剔除', async t => {
  const { request, advance, villageCalls } = await fixture(t);
  assert.deepEqual(await request(a), { online: 1 });
  assert.deepEqual(await request({ id: a.id.toUpperCase() }), { online: 1 });
  assert.deepEqual(await request(b), { online: 2 });
  advance(25000);
  assert.deepEqual(await request(a), { online: 2 });
  advance(50000);
  assert.deepEqual(await request(a), { online: 1 });
  advance(74999);
  assert.deepEqual(await request(b), { online: 2 });
  advance(1);
  assert.deepEqual(await request(b), { online: 1 });
  assert.equal(villageCalls(), 0);
});

test('在线接口只接受本站、定长随机标识和短 JSON，不传递村庄数据', async t => {
  const { request, villageCalls } = await fixture(t);
  await request('', { method: 'GET', status: 405 });
  await request(a, { path: '/api/presence?code=unused', status: 404 });
  await request(a, { noOrigin: true, status: 403 });
  await request(a, { headers: { Origin: 'https://other.example' }, status: 403 });
  await request(a, { headers: { 'Sec-Fetch-Site': 'cross-site' }, status: 403 });
  await request(a, { headers: { 'Content-Type': 'text/plain' }, status: 415 });
  await request('x'.repeat(129), { status: 413 });
  await request('x'.repeat(129), { status: 413, headers: { 'Transfer-Encoding': 'chunked' } });
  for (const input of ['{', null, [], {}, { id: 1 }, { id: 'a'.repeat(31) }, { id: 'g'.repeat(32) },
    { ...a, village: {} }, { ...a, action: 'read' }]) await request(input, { status: 400 });
  assert.deepEqual(await request(b), { online: 1 });
  assert.equal(villageCalls(), 0);
});

test('同一来源批量创建标识有上限，续期与村庄接口独立工作，限频到期自动恢复', async t => {
  const { request, advance, villageCalls } = await fixture(t);
  for (let i = 1; i <= 32; i++) {
    assert.deepEqual(await request({ id: i.toString(16).padStart(32, '0') }), { online: i });
  }
  await request(a, { status: 429 });
  assert.deepEqual(await request({ id: '1'.padStart(32, '0') }), { online: 32 });
  assert.deepEqual(await request(a, { headers: { 'X-Real-IP': '192.0.2.1' } }), { online: 33 });
  assert.equal(villageCalls(), 0);
  assert.deepEqual(await request({}, { path: '/api/village-sync' }), { handled: true });
  assert.equal(villageCalls(), 1);
  advance(75000);
  assert.deepEqual(await request(b), { online: 1 });
});
