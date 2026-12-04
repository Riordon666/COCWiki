'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
require('../data/cosmetics-game-ids.js');
const { extractOwnedCosmetics } = require('../src/site/village-store.js');
const map = {
  byGameId: {
    52000001: 'hero-home', 52000002: 'hero-builder', 60000001: 'scenery-home',
    18000001: 'decoration', 8000001: 'decoration', 240000001: 'emote'
  },
  builderBaseIds: [52000002]
};

test('外观拥有状态按当前导出的字段和具体 GlobalID 判断，支持旧版缺字段和空数组', () => {
  const prior = extractOwnedCosmetics({}, map);
  assert.equal(prior.ownedIds.size, 0);
  assert.equal(prior.unownedIds.size, 0);
  const home = extractOwnedCosmetics({ skins: [], emotes: [240000001] }, map);
  assert.deepEqual([...home.ownedIds], ['emote']);
  assert.deepEqual([...home.unownedIds], ['hero-home']);
  assert.deepEqual([...extractOwnedCosmetics({ skins2: [] }, map).unownedIds], ['hero-builder']);
  assert.equal(extractOwnedCosmetics({ skins: [240000001] }, map).ownedIds.size, 0);
});

test('外观同一藏品的装饰和障碍两种记录均覆盖时才能判定未拥有，数量零与实物区分', () => {
  const result = data => extractOwnedCosmetics(data, map);
  assert.ok(!result({ decos: [] }).unownedIds.has('decoration'));
  assert.ok(result({ decos: [{ data: 18000001, cnt: 0 }], obstacles: [] }).unownedIds.has('decoration'));
  assert.ok(result({ obstacles: [{ data: 8000001, cnt: 1 }] }).ownedIds.has('decoration'));
  assert.ok(!result({ decos: [], obstacles: [{ data: 8000001, cnt: -1 }] }).unownedIds.has('decoration'));
  const both = result({ decos: [{ data: 18000001, cnt: 1 }], obstacles: [{ data: 8000001, cnt: 1 }] });
  assert.equal(both.ownedIds.size, 1);
  assert.equal(both.rawCount, 2);
});

test('足球系列同英文名的占位皮肤不会误点亮国服另一款皮肤', () => {
  const current = globalThis.COCCosmeticGameIds;
  for (const [placeholder, confirmed] of [[52000250,52000470],[52000316,52000485],[52000369,52000460],[52000837,52000477]]) {
    assert.ok(!Object.hasOwn(current.byGameId, placeholder));
    assert.ok(Object.hasOwn(current.byGameId, confirmed));
    const realId = current.byGameId[confirmed];
    const ambiguous = extractOwnedCosmetics({ skins: [placeholder] }, current);
    assert.ok(current.ambiguousGameIds[placeholder].includes(realId));
    assert.ok(!ambiguous.ownedIds.has(realId));
    assert.ok(!ambiguous.unownedIds.has(realId));
    assert.ok(extractOwnedCosmetics({ skins: [confirmed] }, current).ownedIds.has(realId));
  }
});
