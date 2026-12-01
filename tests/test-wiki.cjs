'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { priceLevel } = require('../src/progress/progress-engine.js');
const wiki = require('../src/wiki/wiki.js');

for (const name of ['meta', 'buildings', 'lab', 'heroes']) require('../data/' + name + '.js');
const catalog = globalThis.COCCatalog;
const byId = new Map(catalog.entities.map(e => [e.id, e]));

test('低本放置配额：1 本无任何陷阱，搜空地雷等 6 种陷阱按实际配额大本解锁', () => {
  const th1Home = catalog.entities.filter(e => e.village === 'home' && wiki.entityAvailableAtHall(catalog, e, 1));
  assert.equal(th1Home.filter(e => e.category === 'trap').length, 0);
  assert.equal(th1Home.length, 11);

  const expectedTrapUnlock = [
    [12000000, '隐形炸弹', 3],
    [12000001, '隐形弹簧', 4],
    [12000005, '空中炸弹', 5],
    [12000002, '巨型炸弹', 6],
    [12000006, '搜空地雷', 7],
    [12000008, '骷髅陷阱', 8]
  ];
  for (const [id, name, unlockTh] of expectedTrapUnlock) {
    const trap = byId.get(id);
    assert.equal(trap.name, name);
    assert.equal(wiki.quotaAt(catalog, trap, 1), 0);
    assert.equal(wiki.entityAvailableAtHall(catalog, trap, unlockTh - 1), false, name + '不应在' + (unlockTh - 1) + '本可用');
    assert.equal(wiki.entityAvailableAtHall(catalog, trap, unlockTh), true, name + '应在' + unlockTh + '本可用');
    assert.equal(wiki.unlockHall(catalog, trap), unlockTh);
    assert.equal(wiki.effectiveLevelHall(catalog, trap, trap.levels[0]), unlockTh);
    assert.equal(wiki.levelAllowedAtHall(catalog, trap, trap.levels[0], 1), false);
    assert.equal(wiki.levelAllowedAtHall(catalog, trap, trap.levels[0], unlockTh), true);
  }

  const seekingMine = byId.get(12000006);
  assert.equal(wiki.effectiveLevelHall(catalog, seekingMine, seekingMine.levels[1]), 9);
});

test('大本上限、前向继承与显式零配额：加农炮 3 本限 Lv.4，合并防御在 18/19 本继承配额', () => {
  const cannon = byId.get(1000008);
  assert.equal(wiki.quotaAt(catalog, cannon, 3), 2);
  const allowedTh3 = cannon.levels.filter(l => wiki.levelAllowedAtHall(catalog, cannon, l, 3));
  assert.equal(allowedTh3.at(-1).level, 4);
  const priceLv4 = priceLevel(cannon, allowedTh3.at(-1), 0);
  assert.equal(priceLv4.costs.Gold, 16000);
  assert.equal(priceLv4.seconds, 1981);

  for (const id of [1000084, 1000085, 1000089]) {
    const merged = byId.get(id);
    assert.ok(merged, '应找到合并防御 ' + id);
    assert.equal(wiki.entityAvailableAtHall(catalog, merged, 15), false);
    assert.ok(wiki.quotaAt(catalog, merged, 19) > 0);
    assert.equal(wiki.entityAvailableAtHall(catalog, merged, 19), true);
  }

  const synthetic = {
    meta: { quotas: { home: { 1: { 99: 2 }, 2: { 99: 0 } } } },
    entities: [{ id: 99, village: 'home', category: 'building', name: '测试塔', levels: [{ level: 1, th: 1 }] }]
  };
  assert.equal(wiki.entityAvailableAtHall(synthetic, synthetic.entities[0], 1), true);
  assert.equal(wiki.entityAvailableAtHall(synthetic, synthetic.entities[0], 2), false);
});

test('跨类别配额边界：精制台及精工模块 19 本开放，战斗直升机祭坛夜本 8 开放，部落城堡与夜墙保留高门槛', () => {
  for (const id of [1000097, 152000011, 151000033]) {
    const entity = byId.get(id);
    assert.equal(wiki.entityAvailableAtHall(catalog, entity, 17), false);
    assert.equal(wiki.entityAvailableAtHall(catalog, entity, 18), false);
    assert.equal(wiki.entityAvailableAtHall(catalog, entity, 19), true);
    assert.equal(wiki.unlockHall(catalog, entity), 19);
  }

  const copterAltar = byId.get(1000080);
  assert.equal(wiki.entityAvailableAtHall(catalog, copterAltar, 5), false);
  assert.equal(wiki.entityAvailableAtHall(catalog, copterAltar, 7), false);
  assert.equal(wiki.entityAvailableAtHall(catalog, copterAltar, 8), true);
  assert.equal(wiki.unlockHall(catalog, copterAltar), 8);

  const clanCastle = byId.get(1000014);
  assert.equal(wiki.entityAvailableAtHall(catalog, clanCastle, 1), false);
  assert.equal(wiki.entityAvailableAtHall(catalog, clanCastle, 3), true);
  assert.equal(wiki.unlockHall(catalog, clanCastle), 3);

  const bbWall = byId.get(1000033);
  assert.equal(wiki.entityAvailableAtHall(catalog, bbWall, 1), false);
  assert.equal(wiki.entityAvailableAtHall(catalog, bbWall, 2), true);
  assert.equal(wiki.unlockHall(catalog, bbWall), 2);
});

test('夜世界建造序号：夜本 2 兵营禁用第 3–6 座并自动回退有效座次，预备营随夜本 6/9 开放', () => {
  const camp = byId.get(1000042);
  const bh2Allowed = camp.instanceBuilds.filter(b => wiki.instanceAllowedAtHall(catalog, camp, b, 2)).map(b => b.number);
  assert.deepEqual(bh2Allowed, [1, 2]);
  assert.equal(wiki.instanceAllowedAtHall(catalog, camp, camp.instanceBuilds[5], 2), false);
  assert.equal(wiki.instanceAllowedAtHall(catalog, camp, camp.instanceBuilds[5], 7), true);
  assert.equal(wiki.clampInstance(catalog, camp, 6, 2), 1);
  assert.equal(wiki.clampInstance(catalog, camp, 2, 2), 2);
  assert.equal(wiki.clampInstance(catalog, camp, 6, ''), 6);

  const reserve = byId.get(1000049);
  assert.equal(wiki.entityAvailableAtHall(catalog, reserve, 5), false);
  assert.equal(wiki.entityAvailableAtHall(catalog, reserve, 6), true);
  assert.deepEqual(reserve.instanceBuilds.filter(b => wiki.instanceAllowedAtHall(catalog, reserve, b, 6)).map(b => b.number), [1]);
  assert.equal(wiki.clampInstance(catalog, reserve, 2, 6), 1);
  assert.deepEqual(reserve.instanceBuilds.filter(b => wiki.instanceAllowedAtHall(catalog, reserve, b, 9)).map(b => b.number), [1, 2]);
});

test('装备成长属性收录：治疗胡须与贵族哑铃均包含攻速加成成长数值', () => {
  assert.equal(catalog.meta.stats.AttackSpeedPercentage, '攻速加成');
  const vamp = catalog.entities.find(e => e.name === '治疗胡须');
  assert.ok(vamp, '应找到治疗胡须');
  assert.equal(vamp.levels[0].stats.AttackSpeedPercentage, 5);
  assert.equal(vamp.levels.at(-1).stats.AttackSpeedPercentage, 22);
  assert.equal(vamp.levels[0].stats.DPS, 10);
  assert.equal(vamp.levels.at(-1).stats.DPS, 120);

  const dumbbell = catalog.entities.find(e => e.name === '贵族哑铃');
  assert.ok(dumbbell, '应找到贵族哑铃');
  assert.equal(dumbbell.levels[0].stats.AttackSpeedPercentage, 6);
  assert.equal(dumbbell.levels.at(-1).stats.AttackSpeedPercentage, 18);
});

test('精工防御按类型收录，每个原始模块只在所属类型出现一次', () => {
  const directory = wiki.directoryEntries(catalog);
  const crafting = directory.filter(entity => entity.category.startsWith('seasonal'));
  assert.deepEqual(crafting.map(entity => entity.name).sort(), ['精制台','火热蜡烛','英雄猎台','蛋糕投掷器'].sort());
  const moduleIds = crafting.flatMap(entity => entity.modules || []).sort();
  assert.deepEqual(moduleIds, catalog.entities.filter(entity => entity.category === 'seasonalModule').map(entity => entity.id).sort());
  assert.equal(directory.length, catalog.entities.length - moduleIds.length);
  for (const type of crafting.filter(entity => entity.modules)) {
    assert.equal(type.modules.length, 3);
    const rows = wiki.moduleLevels(catalog, type, 0);
    assert.equal(rows.length, 10);
    for (const row of rows) {
      assert.deepEqual(row.parts.map(p => p.part.id), type.modules);
      assert.equal(wiki.levelAllowedAtHall(catalog, type, row, 18), false);
      assert.equal(wiki.levelAllowedAtHall(catalog, type, row, 19), true);
    }
  }
});

test('精工合计逐模块应用令牌再相加，保留不同资源和源表未知值', () => {
  const candle = byId.get(152000011);
  const max = wiki.moduleLevels(catalog, candle, 0).at(-1);
  assert.equal(max.seconds, 2462400);
  assert.deepEqual(max.costs, { Elixir: 13000000, Gold: 15000000, DarkElixir: 110000 });
  const discounted = wiki.moduleLevels(catalog, candle, 20).at(-1);
  assert.equal(discounted.seconds, 1969920);
  assert.deepEqual(discounted.costs, { Elixir: 10400000, Gold: 12000000, DarkElixir: 88000 });

  const type = { id: 1, category: 'seasonalType', modules: [2,3] };
  const parts = [2,3].map(id => ({ id, category:'seasonalModule', levels:[
    { level:1, th:19, seconds:1, costs:{Gold:1} },
    { level:2, th:19, seconds:null, costs:null }
  ] }));
  const [first, last] = wiki.moduleLevels({ entities: [type,...parts] }, type, 20);
  assert.equal(first.seconds, 2);
  assert.deepEqual(first.costs, {Gold:2});
  assert.equal(last.seconds, null);
  assert.equal(last.costs, null);
});

function mountWikiFixture(data, id = '') {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const nodes = new Map();
  const makeNode = () => Object.assign(new EventTarget(), {
    value: '', innerHTML: '', textContent: '', hidden: false, disabled: false, scrollTop: 0,
    closest() { return null; }, contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; },
    prepend() {}, append() {}, replaceChildren() {}, getClientRects() { return []; }, scrollIntoView() {}, focus() {}
  });
  const container = Object.assign(makeNode(), {
    querySelector(sel) {
      if (!nodes.has(sel)) nodes.set(sel, makeNode());
      return nodes.get(sel);
    }
  });
  const ctx = {
    document: Object.assign(new EventTarget(), { activeElement: null }),
    location: { hash: id ? '#wiki/upgrade/' + id : '#wiki/upgrade' },
    history: { replaceState(state, _, url) { this.state = state; if (url) ctx.location.hash = url; } },
    addEventListener() {},
    COCProgress: { priceLevel },
    COCGoldPass: { get: () => 0 }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/wiki/wiki.js'), 'utf8'), ctx);
  ctx.COCWiki.mount(container, data, id);
  return { ctx, container, nodes };
}

test('升级图鉴默认按 ID 新→旧排序，并支持按 ID 正反序、解锁大本与名称切换', () => {
  const miniCatalog = {
    meta: { version: '19.100.1', categories: { hero: '英雄' }, quotas: { home: { 7: { 28000000: 1 }, 9: { 28000001: 1 }, 17: { 28000007: 1 } } } },
    entities: [
      { id: 28000000, village: 'home', category: 'hero', name: '野蛮人之王', levels: [{ level: 1, th: 7, seconds: 0, costs: {} }] },
      { id: 28000001, village: 'home', category: 'hero', name: '弓箭女皇', levels: [{ level: 1, th: 9, seconds: 0, costs: {} }] },
      { id: 28000007, village: 'home', category: 'hero', name: '飞龙公爵', levels: [{ level: 1, th: 17, seconds: 0, costs: {} }] }
    ]
  };
  const { ctx, container, nodes } = mountWikiFixture(miniCatalog);
  const results = nodes.get('[data-wiki="results"]');
  const ids = () => Array.from(results.innerHTML.matchAll(/data-entity="([^"]+)"/g), m => m[1]);
  assert.deepEqual(ids(), ['28000007', '28000001', '28000000']);
  assert.match(results.innerHTML, /ID 28000007/);

  const changeSort = mode => {
    const ev = new Event('change');
    Object.defineProperty(ev, 'target', { value: { dataset: { wiki: 'sort' }, value: mode } });
    container.dispatchEvent(ev);
  };
  changeSort('id-asc');
  assert.deepEqual(ids(), ['28000000', '28000001', '28000007']);
  changeSort('th-desc');
  assert.deepEqual(ids(), ['28000007', '28000001', '28000000']);
  assert.match(results.innerHTML, /大本 17/);
  changeSort('th-asc');
  assert.deepEqual(ids(), ['28000000', '28000001', '28000007']);
  changeSort('name-asc');
  assert.deepEqual(ids(), ['28000007', '28000001', '28000000']);
  assert.doesNotMatch(results.innerHTML, /ID 28000007/);

  // Verify empty-state reset-filters and detail prev/next navigation
  const searchEv = new Event('input');
  Object.defineProperty(searchEv, 'target', { value: { dataset: { wiki: 'search' }, value: '不存在的条目' } });
  container.dispatchEvent(searchEv);
  assert.equal(ids().length, 0);
  assert.match(results.innerHTML, /data-wiki="reset-filters"/);
  const resetEv = new Event('click');
  Object.defineProperty(resetEv, 'target', { value: { closest: sel => sel === '[data-wiki="reset-filters"]' ? {} : null } });
  container.dispatchEvent(resetEv);
  assert.equal(ids().length, 3);

  // Verify detail prev/next navigation bar renders neighbors + copy button
  ctx.COCWiki.navigate('28000001');
  const detailNav = nodes.get('[data-wiki="detail-nav"]');
  assert.match(detailNav.innerHTML, /data-step-entity="28000007"/);
  assert.match(detailNav.innerHTML, /data-step-entity="28000000"/);
  assert.match(detailNav.innerHTML, /data-wiki="copy-link"/);
});


test('分享链接沿用升级目录分组顺序，方向键只在当前可见详情翻页', () => {
  const id = '1000102';
  const list = mountWikiFixture(catalog);
  const cards = Array.from(list.nodes.get('[data-wiki="results"]').innerHTML.matchAll(/data-entity="(\d+)"/g), m => m[1]);
  const index = cards.indexOf(id);
  assert.ok(index > 0 && index < cards.length - 1);

  const { ctx, nodes } = mountWikiFixture(catalog, id);
  const detail = nodes.get('[data-wiki="detail"]');
  const nav = nodes.get('[data-wiki="detail-nav"]');
  const neighbors = Array.from(nav.innerHTML.matchAll(/data-step-entity="(\d+)"/g), m => m[1]);
  assert.deepEqual(neighbors, [cards[index - 1], cards[index + 1]]);

  const pressRight = () => {
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperty(event, 'key', { value: 'ArrowRight' });
    ctx.document.dispatchEvent(event);
    return event.defaultPrevented;
  };
  for (const hash of ['#progress', '#gifts', '#wiki/appearance']) {
    ctx.location.hash = hash;
    assert.equal(pressRight(), false);
    assert.equal(ctx.location.hash, hash);
  }
  ctx.location.hash = '#wiki/upgrade/' + id;
  detail.closest = () => ({ hidden: true });
  assert.equal(pressRight(), false);
  assert.equal(ctx.location.hash, '#wiki/upgrade/' + id);
  detail.closest = () => null;
  assert.equal(pressRight(), true);
  assert.equal(ctx.location.hash, '#wiki/upgrade/' + cards[index + 1]);
});
