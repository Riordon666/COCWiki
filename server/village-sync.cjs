'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const progress = require(process.env.COC_SYNC_ENGINE || '../src/progress/progress-engine.js');

const MAX_BODY = 512 * 1024;
const MAX_BYTES = 256 * 1024 * 1024;
const MAX_RECORDS = 8000;
const letters = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const choose = list => list[crypto.randomInt(list.length)];
function generateCode(long) {
  const groups = Array.from({ length: long ? 4 : 3 }, () => Array.from({ length: 4 }, () => choose(letters)).join(''));
  return (long ? 'S-' : 'T-') + groups.join('-');
}
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function codeKey(code) {
  if (typeof code !== 'string' || code.length > 100) fail(404, '码无效、已撤销或已到期。');
  const compact = code.normalize('NFKC').replace(/[\s.·•・—–-]/gu, '').toUpperCase();
  if (!/^(?:T[2-9A-HJKMNP-Z]{12}|S[2-9A-HJKMNP-Z]{16})$/u.test(compact)) fail(404, '码无效、已撤销或已到期。');
  return digest(compact);
}
function parseVillage(value, long) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, '请提供有效的游戏村庄快照。');
  try { progress.parse(value); } catch { fail(400, '村庄快照格式无效，无法导入。'); }
  if (long && (!value.tag?.trim() || value.tag.length > 100 || !Number.isSafeInteger(value.timestamp))) {
    fail(400, '长期同步需要带村庄标签和导出时间的游戏快照。');
  }
  return value;
}
const account = village => village.tag.trim().toUpperCase();

function openStore(dir, now = Date.now) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const index = new Map();
  let used = 0;
  const filename = (id, expiresAt) => path.join(dir, id + '.' + expiresAt + '.json');
  for (const name of fs.readdirSync(dir)) {
    const match = /^([a-f0-9]{64})\.(\d{1,15})\.json$/.exec(name);
    if (!match) {
      if (/^\.writing-[a-f0-9]{32}$/.test(name)) fs.unlinkSync(path.join(dir, name));
      continue;
    }
    const size = fs.statSync(path.join(dir, name)).size;
    index.set(match[1], { expiresAt: Number(match[2]), size });
    used += size;
  }
  function remove(id, entry) {
    fs.unlinkSync(filename(id, entry.expiresAt));
    index.delete(id);
    used -= entry.size;
  }
  function collect() {
    const time = now();
    for (const [id, entry] of index) if (entry.expiresAt && time >= entry.expiresAt) remove(id, entry);
  }
  collect();
  function write(id, expiresAt, record) {
    const body = JSON.stringify(record);
    const size = Buffer.byteLength(body);
    const prior = index.get(id)?.size || 0;
    if (size > MAX_BODY) fail(413, '村庄数据超过 512 KiB。');
    if (used + size - prior > MAX_BYTES) fail(503, '服务存储已满，请稍后再试。');
    const staging = path.join(dir, '.writing-' + crypto.randomBytes(16).toString('hex'));
    try {
      fs.writeFileSync(staging, body, { mode: 0o600, flag: 'wx' });
      fs.renameSync(staging, filename(id, expiresAt));
    } finally { fs.rmSync(staging, { force: true }); }
    index.set(id, { expiresAt, size });
    used += size - prior;
  }
  function perform(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, '请求格式有误。');
    const action = input.action;
    if (action === 'create') {
      if (input.consent !== true) fail(400, '请先确认上传范围和保存时间。');
      const long = input.duration === 'long';
      if (!long && ![1, 3, 5].includes(input.duration)) fail(400, '请选择 1、3、5 小时或长期。');
      const village = parseVillage(input.village, long);
      if (index.size >= MAX_RECORDS) { collect(); if (index.size >= MAX_RECORDS) fail(503, '服务暂满，请稍后再试。'); }
      let code, id;
      do { code = generateCode(long); id = codeKey(code); } while (index.has(id));
      const owner = crypto.randomBytes(24).toString('base64url');
      const expiresAt = long ? 0 : now() + input.duration * 3600000;
      write(id, expiresAt, { ownerHash: digest(owner), village });
      return { code, owner, expiresAt };
    }
    if (!['read', 'update', 'manage', 'remove'].includes(action)) fail(400, '未知操作。');
    const id = codeKey(input.code);
    const item = index.get(id);
    if (item?.expiresAt && now() >= item.expiresAt) remove(id, item);
    if (!index.has(id)) fail(404, '码无效、已撤销或已到期。');
    const stored = JSON.parse(fs.readFileSync(filename(id, item.expiresAt), 'utf8'));
    if (action === 'read') return { village: stored.village, expiresAt: item.expiresAt, serverNow: now() };
    if (action === 'manage' || action === 'remove') {
      if (typeof input.owner !== 'string' || input.owner.length !== 32 ||
          !crypto.timingSafeEqual(Buffer.from(digest(input.owner), 'hex'), Buffer.from(stored.ownerHash, 'hex'))) {
        fail(403, '撤销或恢复管理需要创建者的管理凭证。');
      }
      if (action === 'remove') { remove(id, item); return { removed: true }; }
      return { tag: stored.village.tag || '', expiresAt: item.expiresAt };
    }
    if (item.expiresAt) fail(403, '临时分享只可查看。');
    if (input.consent !== true) fail(400, '请先在此设备启用长期同步。');
    const village = parseVillage(input.village, true);
    if (account(village) !== account(stored.village)) fail(409, '只能更新原来的村庄。');
    if (village.timestamp < stored.village.timestamp) fail(409, '服务器已保留更新的快照。');
    if (village.timestamp === stored.village.timestamp) {
      if (!isDeepStrictEqual(village, stored.village)) fail(409, '同一导出时间的内容不同，请重新从游戏导出。');
    } else write(id, 0, { ownerHash: stored.ownerHash, village });
    return { updated: true, timestamp: village.timestamp };
  }
  return { collect, perform };
}

// Keep heartbeats independent of all village data, storage and rate limits.
// Entries in each Map expire in insertion order. Renewing moves an ID to the end.
function createPresence(now) {
  const active = new Map();
  const limits = new Map();
  const ttl = 75000;
  function collect(time = now()) {
    for (const [key, expiry] of active) {
      if (expiry > time) break;
      active.delete(key);
    }
    for (const [key, window] of limits) {
      if (window.until > time) break;
      limits.delete(key);
    }
  }
  function heartbeat(input, ip) {
    const time = now();
    collect(time);
    const key = digest(ip);
    let limit = limits.get(key);
    if (!limit) {
      if (limits.size >= 12000) fail(429, '请求较多，请稍后再试。');
      limit = { until: time + ttl, requests: 0, arrivals: 0 };
      limits.set(key, limit);
    }
    if (++limit.requests > 300) fail(429, '请求过于频繁。');
    if (!input || typeof input.id !== 'string' || !/^[a-f0-9]{32}$/i.test(input.id) ||
        Object.keys(input).length !== 1) fail(400, '在线标识格式有误。');
    const id = input.id.toLowerCase();
    if (!active.has(id) && (++limit.arrivals > 32 || active.size >= 12000)) {
      fail(429, '请求较多，请稍后再试。');
    }
    active.delete(id);
    active.set(id, time + ttl);
    return { online: active.size };
  }
  return { heartbeat, collect };
}

function createServer(store, now = () => performance.now()) {
  const presence = createPresence(now);
  const windowMs = 10 * 60000;
  const limits = new Map();
  function count(key, max) {
    const time = Date.now();
    let value = limits.get(key);
    if (!value || value.until <= time) {
      if (!value && limits.size >= 24000) fail(429, '请求较多，请稍后再试。');
      value = { until: time + windowMs, total: 0 };
      limits.set(key, value);
    }
    if (++value.total > max) fail(429, '操作过于频繁，请稍后再试。');
  }
  const cleanup = setInterval(() => {
    presence.collect();
    try { store.collect(); } catch { console.error('Village expiry cleanup failed; will retry.'); }
    for (const [key, value] of limits) if (value.until <= Date.now()) limits.delete(key);
  }, 15000);
  cleanup.unref();
  const server = http.createServer(async (req, res) => {
    const answer = (status, obj) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      res.end(JSON.stringify(obj));
    };
    try {
      const isPresence = req.url === '/api/presence';
      if (!isPresence && req.url !== '/api/village-sync') fail(404, '未找到。');
      if (req.method !== 'POST') fail(405, '仅支持 POST 请求。');
      const origin = process.env.COC_SYNC_ORIGIN || ('http://' + req.headers.host);
      if (req.headers['sec-fetch-site'] === 'cross-site' ||
          ((isPresence || req.headers.origin) && req.headers.origin !== origin)) fail(403, '仅限本站页面使用。');
      if ((req.headers['content-type'] || '').split(';')[0].trim() !== 'application/json') fail(415, '需要 JSON 请求。');
      const maxBody = isPresence ? 128 : MAX_BODY;
      const tooLarge = isPresence ? '在线请求过大。' : '村庄数据超过 512 KiB。';
      if (Number(req.headers['content-length']) > maxBody) fail(413, tooLarge);
      const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress);
      if (!isPresence) count('all:' + ip, 180);
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBody) fail(413, tooLarge);
        chunks.push(chunk);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { fail(400, '请求格式有误。'); }
      if (isPresence) return answer(200, presence.heartbeat(input, ip));
      if (input?.action === 'create') count('create:' + ip, 24);
      answer(200, store.perform(input));
    } catch (error) {
      const status = error.status || 500;
      if (status === 500) console.error('Village sync request failed:', error.code || error.name);
      if (!res.headersSent) answer(status, { error: status === 500 ? '暂时无法访问存档，请稍后重试。' : error.message });
    }
  });
  server.headersTimeout = 12000;
  server.requestTimeout = 15000;
  server.once('close', () => clearInterval(cleanup));
  return server;
}
function start() {
  const dir = process.env.COC_SYNC_DIR || path.resolve(__dirname, '../COC开发工具/跨设备进度/villages');
  createServer(openStore(dir)).listen(Number(process.env.COC_SYNC_PORT || 18765), '127.0.0.1');
}
if (require.main === module) start();
module.exports = { openStore, createServer };
