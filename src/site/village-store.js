/* Shared local-only village JSON store and clipboard helper across Progress and Appearance Wiki. */
(() => {
  'use strict';

  const LATEST_KEY = 'coc-village.latest.v1';
  const CLEARED_KEY = 'coc-village.latest.cleared.v1';
  const ACCOUNT_PREFIX = 'coc-village.v1:';
  let draftRaw = null;
  let lastReadRaw = '';

  function getStorage() {
    try { return globalThis.localStorage || null; }
    catch { return null; }
  }

  function validateVillageJson(input) {
    if (globalThis.COCProgress?.parse) return globalThis.COCProgress.parse(input);
    let data = input;
    if (typeof input === 'string') {
      const trimmed = input.trim().replace(/^\uFEFF/, '');
      if (!trimmed) throw new Error('请先复制或粘贴游戏导出的村庄 JSON。');
      try { data = JSON.parse(trimmed); }
      catch { throw new Error('内容不是有效的 JSON，请先在游戏「设置 → 更多设置 → 数据导出」点击复制。'); }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.buildings) || !data.buildings.length) {
      throw new Error('未识别到村庄 buildings 列表，请确认复制的是游戏内导出的完整村庄 JSON。');
    }
    if (data.tag != null && (typeof data.tag !== 'string' || !data.tag.trim())) {
      throw new Error('村庄账号标识格式无效。');
    }
    if (data.timestamp != null && (!Number.isSafeInteger(data.timestamp) || data.timestamp < 0 || data.timestamp > 8640000000000)) {
      throw new Error('导出时间须为有效的 Unix 秒数。');
    }
    return data;
  }

  function findNewestSavedRaw(storage) {
    if (!storage) return '';
    let bestRaw = '';
    let bestTs = -1;
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key || !key.startsWith(ACCOUNT_PREFIX)) continue;
        const raw = storage.getItem(key);
        if (!raw) continue;
        try {
          const parsed = validateVillageJson(raw);
          if (savedKey(parsed.tag) !== key) continue;
          const ts = Number.isFinite(parsed.timestamp) ? parsed.timestamp : 0;
          if (ts >= bestTs) {
            bestTs = ts;
            bestRaw = raw;
          }
        } catch { /* Ignore corrupted legacy entries. */ }
      }
    } catch { /* Ignore storage enumeration errors. */ }
    return bestRaw;
  }

  function savedKey(tag) {
    return tag ? ACCOUNT_PREFIX + encodeURIComponent(tag.trim().toUpperCase()) : '';
  }

  function savedRaw(storage, key) {
    if (!key?.startsWith(ACCOUNT_PREFIX)) return '';
    const raw = storage.getItem(key);
    if (!raw) return '';
    try { return savedKey(validateVillageJson(raw).tag) === key ? raw : ''; }
    catch { return ''; }
  }

  function persistedRaw(storage) {
    if (!storage) return '';
    const latest = storage.getItem(LATEST_KEY);
    if (latest === 'none') return '';
    if (latest?.startsWith(ACCOUNT_PREFIX)) return savedRaw(storage, latest);
    if (latest) {
      // Older versions kept a second full export here, even for an unsaved import.
      let key = '', valid = false;
      try { key = savedKey(validateVillageJson(latest).tag); valid = true; } catch { /* Malformed legacy entry. */ }
      const saved = savedRaw(storage, key);
      storage.removeItem(LATEST_KEY);
      if (saved) {
        storage.setItem(LATEST_KEY, key);
        return saved;
      }
      if (valid) {
        draftRaw = latest;
        return latest;
      }
    }
    if (storage.getItem(CLEARED_KEY) === '1') return '';
    return findNewestSavedRaw(storage);
  }

  function getRaw() {
    let raw = draftRaw;
    if (raw == null) {
      try { raw = persistedRaw(getStorage()); } catch { raw = ''; }
    }
    lastReadRaw = raw;
    return raw;
  }

  function get() {
    const raw = getRaw();
    if (!raw) return null;
    try { return validateVillageJson(raw); }
    catch { return null; }
  }

  // 比较服务器快照时，同时保护未保存的草稿和这个标签下的本机存档。
  function hasNewerSnapshot(incoming) {
    const key = savedKey(incoming?.tag);
    if (!key) return false;
    const later = village => savedKey(village?.tag) === key && (village?.timestamp ?? -1) > (incoming.timestamp ?? -1);
    if (later(get())) return true;
    try {
      const storage = getStorage();
      const raw = storage && savedRaw(storage, key);
      return !!raw && later(validateVillageJson(raw));
    } catch { return false; }
  }

  function notify(village, opts = {}) {
    if (!opts.silent && typeof globalThis.dispatchEvent === 'function' && typeof globalThis.CustomEvent === 'function') {
      globalThis.dispatchEvent(new CustomEvent('coc:village-change', { detail: { village, source: opts.source || 'store' } }));
    }
  }

  function set(rawOrObj, opts = {}) {
    const parsed = validateVillageJson(rawOrObj);
    draftRaw = typeof rawOrObj === 'string' ? rawOrObj.trim().replace(/^\uFEFF/, '') : JSON.stringify(parsed);
    lastReadRaw = draftRaw;
    notify(parsed, opts);
    return parsed;
  }

  function selectSaved(key, opts = {}) {
    const storage = getStorage();
    const raw = storage && savedRaw(storage, key);
    if (!raw) throw new Error('找不到有效的村庄存档。');
    const parsed = validateVillageJson(raw);
    try {
      storage.setItem(LATEST_KEY, key);
      draftRaw = null;
    } catch { draftRaw = raw; }
    lastReadRaw = raw;
    notify(parsed, opts);
    return parsed;
  }

  function save(input, opts = {}) {
    const village = validateVillageJson(input);
    const key = savedKey(village.tag);
    if (!key) throw new Error('此村庄没有账号标识。');
    const storage = getStorage();
    if (!storage) throw new Error('浏览器限制了本机存档。');
    const previous = savedRaw(storage, key);
    if (previous && (validateVillageJson(previous).timestamp ?? -1) > (village.timestamp ?? -1)) return false;
    storage.setItem(key, JSON.stringify(village));
    selectSaved(key, opts);
    return true;
  }

  function clear(opts = {}) {
    draftRaw = '';
    lastReadRaw = '';
    try { getStorage()?.setItem(LATEST_KEY, 'none'); } catch { /* Clear this tab even if storage is unavailable. */ }
    notify(null, opts);
  }

  function forget(key, opts = {}) {
    if (!key?.startsWith(ACCOUNT_PREFIX)) throw new Error('未选择村庄存档。');
    const storage = getStorage();
    if (!storage) throw new Error('浏览器限制了本机存档。');
    const active = get();
    const latest = storage.getItem(LATEST_KEY);
    const activeRemoved = active && savedKey(active.tag) === key;
    storage.removeItem(key);
    if (latest === key || (!latest && activeRemoved)) storage.setItem(LATEST_KEY, 'none');
    if (activeRemoved) {
      draftRaw = null;
      notify(get(), opts);
    }
  }

  async function readClipboardText() {
    const clip = globalThis.navigator?.clipboard;
    if (!clip || typeof clip.readText !== 'function') {
      return {
        ok: false,
        reason: 'unsupported',
        message: '当前页面环境不支持直接读取剪贴板，请直接按 Ctrl+V 或长按粘贴。'
      };
    }
    try {
      const text = await clip.readText();
      if (!text || !text.trim()) {
        return {
          ok: false,
          reason: 'empty',
          message: '剪贴板为空，请先在游戏「设置 → 更多设置 → 数据导出」中点击复制。'
        };
      }
      return { ok: true, text };
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
      return {
        ok: false,
        reason: denied ? 'denied' : 'error',
        message: denied
          ? '浏览器未授予剪贴板读取权限，请允许权限或直接按 Ctrl+V / 长按粘贴。'
          : '读取剪贴板失败，请直接按 Ctrl+V 或长按粘贴。'
      };
    }
  }

  function extractOwnedCosmetics(village, gameIdMap = globalThis.COCCosmeticGameIds) {
    const byGameId = gameIdMap?.byGameId || {};
    const builderBaseIds = new Set(gameIdMap?.builderBaseIds || []);
    const fieldByType = { 8: 'obstacles', 18: 'decos', 52: 'skins', 60: 'sceneries', 240: 'emotes' };
    const completeFields = new Set(), rawIds = new Set(), ownedIds = new Set();
    for (const [type, family] of Object.entries(fieldByType)) {
      const objects = family === 'decos' || family === 'obstacles';
      for (const field of family === 'emotes' ? [family] : [family, family + '2']) {
        const rows = village?.[field];
        if (!Array.isArray(rows)) continue;
        let complete = true;
        for (const row of rows) {
          const gid = objects ? row?.data : row;
          if (!Number.isSafeInteger(gid) || Math.floor(gid / 1000000) !== Number(type) ||
              (objects && row.cnt != null && (!Number.isSafeInteger(row.cnt) || row.cnt < 0))) {
            complete = false;
            continue;
          }
          if (objects && row.cnt === 0) continue;
          rawIds.add(gid);
          if (Object.hasOwn(byGameId, gid)) ownedIds.add(byGameId[gid]);
        }
        if (complete) completeFields.add(field);
      }
    }

    // A single confirmed ID lights the item. Ruling it out requires every mapped
    // representation to be covered (e.g. a decoration and its obstacle form).
    const coverage = new Map();
    for (const [key, id] of Object.entries(byGameId)) {
      const gid = Number(key);
      const family = fieldByType[Math.floor(gid / 1000000)];
      const field = builderBaseIds.has(gid) ? family + '2' : family;
      coverage.set(id, coverage.get(id) !== false && completeFields.has(field));
    }
    for (const gid of rawIds) {
      for (const possibleId of gameIdMap?.ambiguousGameIds?.[gid] || []) coverage.set(possibleId, false);
    }
    const unownedIds = new Set();
    for (const [id, complete] of coverage) {
      if (complete && !ownedIds.has(id)) unownedIds.add(id);
    }
    return {
      ownedIds, unownedIds,
      rawCount: rawIds.size,
      matchedCount: ownedIds.size,
      tag: typeof village?.tag === 'string' ? village.tag.trim() : '',
      timestamp: Number.isFinite(village?.timestamp) ? village.timestamp : null,
      trackableCategories: new Set(gameIdMap?.trackableCategories || [])
    };
  }

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('storage', event => {
      if (event.storageArea && event.storageArea !== getStorage()) return;
      if (event.key !== null && event.key !== LATEST_KEY && event.key !== CLEARED_KEY && !event.key?.startsWith(ACCOUNT_PREFIX)) return;
      if (draftRaw) {
        // Local previews are private to this tab. Deleting the same saved export also clears a matching preview.
        if (!event.key?.startsWith(ACCOUNT_PREFIX) || event.newValue !== null || event.oldValue !== draftRaw) return;
        draftRaw = null;
      } else if (draftRaw === '') {
        draftRaw = null;
      }
      const previous = lastReadRaw;
      const raw = getRaw();
      if (raw !== previous) notify(raw ? validateVillageJson(raw) : null, { source: 'storage' });
    });
  }

  const api = Object.freeze({
    LATEST_KEY,
    validateVillageJson,
    getRaw,
    get,
    hasNewerSnapshot,
    set,
    save,
    selectSaved,
    forget,
    clear,
    readClipboardText,
    extractOwnedCosmetics
  });
  globalThis.COCVillageStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
