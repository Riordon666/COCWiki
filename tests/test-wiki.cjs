'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { priceLevel, discountApplies } = require('../src/progress/progress-engine.js');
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

test('国服铁匠铺、暴雪战斧按 17/18 本分别封顶，只有投石炮退出超充', () => {
  for (const [id, before, after] of [[1000070, 10, 11], [106000063, 30, 33]]) {
    const entry = byId.get(id);
    const cap = hall => entry.levels.filter(level => wiki.levelAllowedAtHall(catalog, entry, level, hall)).at(-1).level;
    assert.equal(cap(17), before);
    assert.equal(cap(18), after);
    assert.equal(cap(19), after);
    assert.equal(entry.planningFromLevel, undefined);
  }
  assert.equal(byId.get(1000067).supercharge?.length || 0, 0);
  assert.equal(byId.get(1000027).supercharge.length, 2);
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

function mountWikiFixture(data, id = '', discount = 0) {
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
    COCProgress: { priceLevel, discountApplies },
    COCGoldPass: { get: () => discount }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/wiki/wiki.js'), 'utf8'), ctx);
  ctx.COCWiki.mount(container, data, id);
  return { ctx, container, nodes };
}

test('令牌开启后装备详情仍按原价展示三色矿石，铁匠铺保留折扣', () => {
  const standard = mountWikiFixture(catalog, '106000063');
  const { nodes, ctx } = mountWikiFixture(catalog, '106000063', 20);
  const header = nodes.get('[data-wiki="detail-head"]');
  assert.match(header.innerHTML, /矿石按原价计算/);
  assert.doesNotMatch(header.innerHTML, /令牌 -20%/);
  const body = '[data-wiki="detail-body"]';
  assert.equal(nodes.get(body).innerHTML, standard.nodes.get(body).innerHTML);
  ctx.COCWiki.navigate('1000070');
  assert.match(header.innerHTML, /令牌 -20%/);
  assert.doesNotMatch(header.innerHTML, /矿石按原价计算/);
});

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

test('限时兵种独立分片仅接入升级图鉴，不污染常驻目录与村庄进度计算', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const site = path.join(__dirname, '..');
  const beforeCount = catalog.entities.length;

  const sandbox = {
    document: Object.assign(new EventTarget(), { activeElement: null }),
    window: { scrollTo() {} },
    requestAnimationFrame() {},
    location: { hash: '#wiki/upgrade' },
    history: { replaceState(state, _, url) { this.state = state; if (url) sandbox.location.hash = url; } },
    addEventListener() {},
    COCProgress: { priceLevel },
    COCGoldPass: { get: () => 0 },
    COCCatalog: catalog
  };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/temp-troops.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/wiki-releases.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/upcoming.js'), 'utf8'), sandbox);
  const bundle = sandbox.COCTempTroops;
  assert.ok(bundle && Array.isArray(bundle.items) && bundle.items.length === 31);

  const releases = sandbox.COCWikiReleases;
  for (const entity of wiki.directoryEntries(catalog)) {
    assert.match(releases[String(entity.id)] || '', /^\d{4}-\d{2}(?:-\d{2})?$/, '缺少实装日期: ' + entity.id + ' ' + entity.name);
  }

  const heroic = byId.get(26000153);
  assert.ok(heroic && heroic.name === '英勇法术' && heroic.category === 'spell');
  assert.equal(heroic.levels.length, 4);
  assert.equal(heroic.levels[0].th, 17);
  assert.equal(heroic.levels.at(-1).costs.Elixir, 32000000);
  assert.equal(heroic.levels.at(-1).stats.ShieldProtectionPercent, 40);
  const heroicImg = fs.readFileSync(path.join(site, 'assets/wiki/26000153.webp'));
  assert.ok(heroicImg.length > 20 && heroicImg.toString('ascii', 0, 4) === 'RIFF' && heroicImg.toString('ascii', 8, 12) === 'WEBP');

  const frostYeti = bundle.items.find(item => item.id === 'temp-frost-yeti');
  assert.ok(frostYeti, '应收录冰霜大雪怪');
  assert.equal(frostYeti.globalId, 4000208);
  assert.equal(frostYeti.category, 'tempUnit');
  assert.equal(frostYeti.levels.length, 19);
  assert.equal(frostYeti.levels[0].stats.Hitpoints, 1800);
  assert.equal(frostYeti.levels[0].stats.Speed, 15);
  assert.equal(frostYeti.levels.at(-1).stats.Hitpoints, 8900);
  assert.equal(frostYeti.levels.at(-1).stats.DPS, 355);
  assert.equal(frostYeti.summon.levels.length, 19);
  assert.equal(frostYeti.summon.levels.at(-1).damageDefense, 840);
  assert.equal(frostYeti.summon.levels.at(-1).freezeTime, '6.5s');

  const cookie = bundle.items.find(item => item.id === 'temp-cookie-pekka');
  assert.ok(cookie && cookie.globalId === 4000118 && cookie.levels.length === 13);
  assert.equal(cookie.levels.at(-1).stats.Hitpoints, 3200);
  assert.equal(cookie.levels.at(-1).stats.DPS, 11600);

  const bashBuck = bundle.items.find(item => item.id === 'temp-bash-buck');
  assert.ok(bashBuck && bashBuck.globalId === 4000210 && bashBuck.levels.length === 19);
  assert.equal(bashBuck.levels.at(-1).stats.Hitpoints, 9150);
  assert.equal(bashBuck.summon.levels.at(-1).hp, 2680);

  for (const item of bundle.items) {
    assert.ok(item.icon && item.art, item.id + ' 应具备头像与立绘');
    for (const rel of [item.icon, item.art]) {
      assert.match(rel, /^assets\/wiki\/[\w/-]+\.webp$/);
      const bytes = fs.readFileSync(path.join(site, rel));
      assert.ok(bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', rel);
    }
  }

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
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/wiki.js'), 'utf8'), sandbox);
  sandbox.COCWiki.mount(container, catalog, '');

  assert.equal(catalog.entities.length, beforeCount, '不应修改常驻 COCCatalog.entities');
  assert.match(nodes.get('[data-wiki="cats"]').innerHTML, /data-cat="tempUnit"[\s\S]*?限时兵种/);
  assert.match(nodes.get('[data-wiki="results"]').innerHTML, /data-entity="temp-frost-yeti"/);

  const searchEv = new Event('input');
  Object.defineProperty(searchEv, 'target', { value: { dataset: { wiki: 'search' }, value: '寒冰雪怪' } });
  container.dispatchEvent(searchEv);
  const foundIds = Array.from(nodes.get('[data-wiki="results"]').innerHTML.matchAll(/data-entity="([^"]+)"/g), m => m[1]);
  assert.deepEqual(foundIds, ['temp-frost-yeti']);

  sandbox.COCWiki.navigate('temp-frost-yeti');
  const detailHead = nodes.get('[data-wiki="detail-head"]').innerHTML;
  const detailBody = nodes.get('[data-wiki="detail-body"]').innerHTML;
  assert.match(detailHead, /冰霜大雪怪/);
  assert.match(detailHead, /随大本同步/);
  assert.match(detailBody, /cw-temp-showcase/);
  assert.match(detailBody, /cw-summon-section/);
  assert.match(detailBody, /小冰怪/);
  assert.doesNotMatch(detailBody, /cw-range-total/);

  // Track the first worldwide release separately from the China-server availability date.
  sandbox.COCWiki.navigate('106000063');
  const axeHead = nodes.get('[data-wiki="detail-head"]').innerHTML;
  const cnEvent = sandbox.COCUpcomingCatalog.cnEventSchedules[106000063];
  const globalEvent = sandbox.COCUpcomingCatalog.internationalEventSchedules[106000063];
  assert.equal(cnEvent.start, '2026-12-12T16:00:00+08:00');
  assert.equal(cnEvent.end, '2026-12-24T16:00:00+08:00');
  assert.equal(globalEvent.start, '2026-12-10T16:00:00+08:00');
  assert.equal(globalEvent.end, '2026-12-22T16:00:00+08:00');
  assert.equal(releases[106000063], globalEvent.start.slice(0, 10));
  const oreBundle = sandbox.COCUpcomingCatalog.forgeOffer.upgrade;
  const upgradeRows = byId.get(106000063).levels.filter(l => l.level > 1 && l.level <= 15);
  for (const key of ['CommonOre', 'RareOre', 'EpicOre']) {
    assert.equal(oreBundle[key], upgradeRows.reduce((sum, l) => sum + (l.costs[key] || 0), 0), '令牌与 1→15 级所需矿石应一致 ' + key);
  }
  assert.match(axeHead, /北京时间/);
  assert.doesNotMatch(axeHead, /预计|延期|待公布|待确认/);
  for (const event of [cnEvent, globalEvent]) {
    assert.ok(axeHead.includes(event.noticeUrl));
    for (const stamp of [event.start, event.end]) {
      assert.ok(axeHead.includes('<time datetime="' + stamp + '">' + stamp.slice(5, 16).replace('T', ' ') + '</time>'));
    }
  }
  assert.match(axeHead, /href="#wiki\/upcoming\/upcoming-craft-event-materials">查看双服活动日程<\/a>/);
  assert.match(axeHead, /href="#gifts\/forge"/);
  assert.match(axeHead, /最高 Lv\.33/);
  assert.doesNotMatch(nodes.get('[data-wiki="detail-body"]').innerHTML, /国际服规划等级/);
  for (const [id, compare] of Object.entries(sandbox.COCUpcomingCatalog.internationalComparisons)) {
    sandbox.COCWiki.navigate(id);
    const head = nodes.get('[data-wiki="detail-head"]').innerHTML;
    assert.ok(head.includes(compare.text), id);
    assert.match(head, /双服变动/);
    for (const source of [compare.sourceUrl, compare.secondarySourceUrl].filter(Boolean)) {
      assert.ok(head.includes(source), '应展示公告链接 ' + id);
    }
    assert.ok(head.includes(compare.calcNote || '本页等级和费用按国服数据计算'), id);
    const note = byId.get(Number(id)).limitNote;
    if (note && compare.calcNote) {
      assert.ok(!nodes.get('[data-wiki="detail-body"]').innerHTML.includes(note), '不应在上方和表前重复显示更新说明 ' + id);
    }
    assert.ok(sandbox.COCUpcomingCatalog.items.some(item => item.id === compare.cardId), compare.cardId);
    assert.ok(head.includes('#wiki/upcoming/' + compare.cardId));
  }
  sandbox.COCWiki.navigate('1000070');
  assert.match(nodes.get('[data-wiki="detail-head"]').innerHTML, /最高 Lv\.11/);
  assert.doesNotMatch(nodes.get('[data-wiki="detail-body"]').innerHTML, /国际服规划等级/);
  sandbox.COCWiki.navigate('1000027');
  assert.match(nodes.get('[data-wiki="detail-body"]').innerHTML, /data-charge="1"/);
  sandbox.COCWiki.navigate('1000067');
  assert.doesNotMatch(nodes.get('[data-wiki="detail-body"]').innerHTML, /data-charge="1"/);
  sandbox.COCWiki.navigate('');
  const clearEv = new Event('click');
  Object.defineProperty(clearEv, 'target', { value: { closest: sel => sel === '[data-wiki="clear"]' ? {} : null } });
  container.dispatchEvent(clearEv);
  const sortDesc = new Event('change');
  Object.defineProperty(sortDesc, 'target', { value: { dataset: { wiki: 'sort' }, value: 'time-desc' } });
  container.dispatchEvent(sortDesc);
  const descIds = Array.from(nodes.get('[data-wiki="results"]').innerHTML.matchAll(/data-entity="([^"]+)"/g), m => m[1]);
  assert.equal(descIds[0], 'temp-bash-buck');
  assert.equal(descIds[1], '106000063');
  assert.ok(nodes.get('[data-wiki="results"]').innerHTML.includes('国服 2026-12-12'));
  assert.equal(descIds[2], 'temp-frost-yeti');

  const sortAsc = new Event('change');
  Object.defineProperty(sortAsc, 'target', { value: { dataset: { wiki: 'sort' }, value: 'time-asc' } });
  container.dispatchEvent(sortAsc);
  const ascIds = Array.from(nodes.get('[data-wiki="results"]').innerHTML.matchAll(/data-entity="([^"]+)"/g), m => m[1]);
  assert.equal(ascIds.at(-1), 'temp-bash-buck');
  assert.match(releases[ascIds[0]] || '', /^2012-08-02$/);
});

function mountUpcomingFixture(initialId = '', section = 'upcoming', asOf = '2026-12-30T10:00:00+08:00') {
  const route = '#wiki/' + section;
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const site = path.join(__dirname, '..');
  const bodyClasses = new Set();
  const doc = Object.assign(new EventTarget(), {
    body: { classList: { add: name => bodyClasses.add(name), remove: name => bodyClasses.delete(name) } }
  });
  const sandbox = {
    Date: class extends Date { static now() { return Date.parse(asOf); } },
    location: { hash: initialId ? route + '/' + initialId : route },
    history: { state: null, replaceState(state, _, url) { this.state = state; sandbox.location.hash = url; } }
  };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/' + section + '.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/upcoming.js'), 'utf8'), sandbox);

  const api = section === 'legacy' ? sandbox.COCLegacy : sandbox.COCUpcoming;
  const items = (section === 'legacy' ? sandbox.COCLegacyCatalog : sandbox.COCUpcomingCatalog).items;
  const nodes = new Map();
  const makeNode = () => Object.assign(new EventTarget(), {
    value: '', innerHTML: '', textContent: '', hidden: false,
    closest() { return null; }, focus() {}, querySelector() { return null; },
    showModal() { this.open = true; }, close() { this.open = false; },
    replaceChildren() { this.innerHTML = ''; }
  });
  const root = Object.assign(makeNode(), {
    ownerDocument: doc,
    querySelector(sel) {
      if (!nodes.has(sel)) nodes.set(sel, makeNode());
      return nodes.get(sel);
    }
  });
  api.mount(root, initialId);
  const listNode = nodes.get('[data-upcoming="list"]');
  const modal = nodes.get('[data-upcoming="detail"]');
  const search = root.querySelector('[data-upcoming="search"]');
  function openDeepLink(id) {
    sandbox.location.hash = route + '/' + id;
    api.navigate(id);
    assert.equal(modal.open, true);
    assert.equal(bodyClasses.has('cc-modal-open'), true);
  }
  function pressRight(target) {
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperty(event, 'key', { value: 'ArrowRight' });
    if (target) Object.defineProperty(event, 'target', { value: target });
    doc.dispatchEvent(event);
    return event.defaultPrevented;
  }

  function searchFor(value) {
    search.value = value;
    const event = new Event('input');
    Object.defineProperty(event, 'target', { value: { dataset: { upcoming: 'search' }, value } });
    root.dispatchEvent(event);
  }
  return { root, sandbox, items, bodyClasses, listNode, modal, search, searchFor, openDeepLink, pressRight };
}

test('未来前瞻独立模块收录第四种矿石索引与未实装情报，支持搜索与分类筛选', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const site = path.join(__dirname, '..');
  const { items, sandbox, bodyClasses, listNode, modal, search, searchFor, openDeepLink, pressRight } = mountUpcomingFixture();
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  assert.ok(items.some(item => item.id === 'upcoming-blacksmith-11'));
  assert.ok(items.some(item => item.id === 'upcoming-craft-event-materials'));
  const ore = items.find(i => i.id === 'upcoming-fourth-ore');
  assert.ok(ore && ore.art === '' && /herogear_resource_special3/.test(ore.english));
  for (const item of items) {
    if (!item.art) continue;
    assert.match(item.art, /^assets\/[\w/-]+\.webp$/);
    const bytes = fs.readFileSync(path.join(site, item.art));
    assert.ok(bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', item.art);
  }

  assert.equal(Array.from(listNode.innerHTML.matchAll(/data-upcoming-id="/g)).length, items.filter(i => !i.reference).length);
  assert.match(listNode.innerHTML, /第四种装备矿石/);

  searchFor('矿石');
  assert.match(listNode.innerHTML, /upcoming-fourth-ore/);
  assert.doesNotMatch(listNode.innerHTML, /upcoming-lny27-cosmetics/);

  searchFor('国际服 2026-12-22 16:00');
  assert.doesNotMatch(listNode.innerHTML, /upcoming-craft-event-materials|国服 12-12 至 12-24/);
  assert.doesNotMatch(listNode.innerHTML, /<dl|<ul|target="_blank"/);

  openDeepLink('upcoming-craft-event-materials');
  assert.match(modal.innerHTML, /双服日程 · 北京时间/);
  assert.match(modal.innerHTML, /国服铸造活动<\/dt><dd>开始 2026-12-12 16:00<br>结束 2026-12-24 16:00/);
  assert.match(modal.innerHTML, /国际服铸造活动<\/dt><dd>开始 2026-12-10 16:00<br>结束 2026-12-22 16:00/);
  assert.match(modal.innerHTML, /data-cu-leave href="#gifts\/forge"/);
  assert.doesNotMatch(modal.innerHTML, /已延期|日期待公布|国服预计|延期公告/);
  const tracking = sandbox.COCUpcomingCatalog;
  for (const url of [tracking.cnEventSchedules[106000063].noticeUrl, tracking.internationalEventSchedules[106000063].noticeUrl,
    tracking.internationalEventSchedules[106000063].calendarUrl]) {
    assert.ok(modal.innerHTML.includes(url + '" target="_blank" rel="noopener noreferrer"'));
  }
  assert.match(modal.innerHTML, /情报要点与说明/);
  assert.match(modal.innerHTML, /href="#wiki\/upgrade\/106000063"/);
  assert.doesNotMatch(listNode.innerHTML, /upcoming-blacksmith-11/);

  openDeepLink('upcoming-blacksmith-11');
  assert.equal(search.value, '国际服 2026-12-22 16:00', '回查旧资料保留目录筛选');
  assert.doesNotMatch(listNode.innerHTML, /upcoming-blacksmith-11/);
  assert.match(modal.innerHTML, /版本资料/);
  assert.equal(pressRight(), false, '旧版资料不参与前瞻翻页');
  const smithCard = items.find(item => item.id === 'upcoming-blacksmith-11');
  for (const [url, label] of [[smithCard.sourceUrl, smithCard.sourceLabel], [smithCard.secondarySourceUrl, smithCard.secondarySourceLabel]]) {
    assert.ok(modal.innerHTML.includes(url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'));
  }
  openDeepLink('cn-hangar-heroes');
  const before = modal.innerHTML;
  assert.equal(pressRight({ closest: sel => sel.includes('input') }), false);
  assert.equal(modal.innerHTML, before);
  assert.equal(pressRight(), true);
  assert.notEqual(modal.innerHTML, before);

  sandbox.location.hash = '#gifts';
  assert.equal(pressRight(), false);
  sandbox.COCUpcoming.navigate('');
  assert.equal(modal.open, false);
  assert.equal(bodyClasses.size, 0);
  assert.equal(sandbox.location.hash, '#gifts');

  let focus = '';
  search.focus = () => { focus = 'search'; };
  listNode.querySelector = () => ({ isConnected: true, focus() { focus = 'offscreen-card'; } });
  openDeepLink('upcoming-fourth-ore');
  const cancel = new Event('cancel', { cancelable: true });
  modal.dispatchEvent(cancel);
  assert.equal(cancel.defaultPrevented, true);
  assert.equal(modal.open, false);
  assert.equal(sandbox.location.hash, '#wiki/upcoming');
  assert.equal(focus, 'search');
});

test('国服跨年与国际服商城分开领取，国服补偿从上架起算且不混入铸造奖励', () => {
  const { modal, openDeepLink, searchFor, listNode } = mountUpcomingFixture('cn-new-year-2027');
  assert.match(modal.innerHTML, /烟花庆典.*2027 年 1 月 10 日.*年度总结.*2027 年 1 月 4 日/);
  assert.match(modal.innerHTML, /两项活动合计.*护盾战旗.*战斗之书.*圣水符石.*研究药水/);
  assert.match(modal.innerHTML, /1 月 13 日.*至少 14 天未登录.*16 级及以下.*建筑之锤.*金币符石.*建筑工人药水 ×3.*壁垒之戒 ×10/);
  assert.doesNotMatch(modal.innerHTML, /href="https:\/\/store\.supercell\.com/);
  assert.match(modal.innerHTML, /#wiki\/upcoming\/intl-clashmas-gift-2026/);
  openDeepLink('intl-clashmas-gift-2026');
  assert.match(modal.innerHTML, /国际服商城.*社区计时.*官方商城.*https:\/\/store\.supercell\.com\/clashofclans\/product\//);
  assert.match(modal.innerHTML, /#wiki\/upcoming\/cn-new-year-2027/);
  openDeepLink('cn-forge-ore-compensation');
  assert.match(modal.innerHTML, /闪亮矿石 ×1,000、璀璨矿石 ×100、星辉矿石 ×10/);
  assert.match(modal.innerHTML, /上架时算起.*10 天.*重复的部分.*负数.*未重复领取的账号不扣/);
  assert.match(modal.innerHTML, /885335985204757858/);
  searchFor('补偿 1000');
  assert.match(listNode.innerHTML, /cn-forge-ore-compensation/);
  openDeepLink('upcoming-craft-event-materials');
  assert.match(modal.innerHTML, /双服已结束.*2026-12-24 16:00.*不计入令牌估值/);
  openDeepLink('cn-december-missions-2026');
  assert.match(modal.innerHTML, /国服部落 50,000 分.*英雄之书.*金币符石.*100 宝石.*4,000 分/);
});

test('研究工人保留国际服条件与时限，令牌归属只作为爆料，活动图片和图鉴入口对应', () => {
  const { items, searchFor, listNode, modal, openDeepLink } = mountUpcomingFixture('laboratory-th19-clashmas');
  assert.match(modal.innerHTML, /国际服活动.*2027 年 1 月 7 日 16:00.*7 级及以上.*5 座建筑工人小屋/);
  assert.match(modal.innerHTML, /1 宝石.*圣水或黑油.*尚未查到国服.*常驻研究队列/);
  assert.match(modal.innerHTML, /href="https:\/\/www\.clashhaven\.com\/[^"]+" target="_blank" rel="noopener noreferrer"/);
  for (const q of ['1宝石 研究员', '1 宝石 哥布林研究工人']) {
    searchFor(q);
    assert.match(listNode.innerHTML, /laboratory-th19-clashmas/);
  }
  openDeepLink('manga-fury-king');
  assert.match(modal.innerHTML, /国际服爆料.*2027 年 1 月黄金令牌.*国服 · 尚未定档/);
  assert.match(modal.innerHTML, /event-assets\.clashofclans\.com\/[^"]+_bk_gp_january_27\.png/);
  require('../data/cosmetics.js');
  for (const [id, name] of [['cn-new-year-2027', '护盾战旗'], ['winter-hunt-december-2026', '冰上开战'], ['manga-fury-king', '狂怒漫画蛮王']]) {
    const appearance = globalThis.COCCosmeticCatalog.items.find(i => i.name === name);
    const news = items.find(i => i.id === id);
    assert.ok(appearance.image && news.art === appearance.image, name);
    openDeepLink(id);
    assert.ok(modal.innerHTML.includes('data-cu-leave href="#wiki/appearance/' + appearance.id + '"'));
    if (news.preview) assert.equal(news.preview.image, appearance.image);
  }
});

test('19.101.1 国服防御数值复核，电竞模式和国际服参数分开说明', () => {
  const { sandbox, modal, openDeepLink, searchFor, listNode } = mountUpcomingFixture('intl-193221-update');
  const text = modal.innerHTML;
  assert.match(sandbox.COCUpcomingCatalog.clientBase, /国服 19\.101\.1 · 国际服 19\.32\.21.*19\.32\.20/);
  assert.match(text, /600 毫秒/);
  assert.match(text, /电竞模式.*传奇降 9 级/);
  assert.match(text, /国服 19\.101\.1.*传奇装备降低 9 级/);
  assert.match(text, /5,400 生命值和 280 每秒伤害/);
  assert.match(text, /#wiki\/upgrade\/1000107/);
  assert.deepEqual(byId.get(1000108).levels.map(row => row.stats.DPS), [300, 310]);
  assert.equal(byId.get(1000107).levels[0].stats.SpikeCooldownMS, 600);
  searchFor('尖刺塔 0.6');
  assert.doesNotMatch(listNode.innerHTML, /intl-193221-update/);
  assert.match(modal.innerHTML, /版本资料/);
  openDeepLink('upcoming-lny27-cosmetics');
  assert.match(modal.innerHTML, /羊年大吉.*磨损护盾/);
  assert.doesNotMatch(modal.innerHTML, /deco-clashmas-tree/);
  assert.match(modal.innerHTML, /场景暂缺全景图/);
  assert.match(modal.innerHTML, /营房外墙.*营房地面/);
  assert.match(modal.innerHTML, /移除费用.*2,027 金币.*移除奖励.*272,727 金币/);
  assert.equal((modal.innerHTML.match(/<a href="assets\/wiki\/res-lny27-/g) || []).length, 3);
});

test('小队速查中十套 2 级和 3 级效果逐项匹配国服升级表，版本资料可跳转', () => {
  const { items, modal, listNode, searchFor } = mountUpcomingFixture('intl-193221-squads');
  const rows = items.find(x => x.id === 'intl-193221-squads').squadRows;
  const fields = {
    '溅射上限': ['SquadSplashDamageCap', ' 人'], '陷阱减伤': ['SquadTrapShieldPercent', '%'],
    '部署后隐形': ['SquadInvisibilitySeconds', ' 秒'], '部署后无敌': ['SquadInvulnerabilitySeconds', ' 秒']
  };
  assert.equal(rows.length, 10);
  assert.equal(new Set(rows.map(row => row[0])).size, 10);
  for (const [id, name, effect, low, high] of rows) {
    const entity = byId.get(id);
    assert.equal(entity.name, name + '小队');
    const [key, unit] = fields[effect];
    assert.equal(entity.levels[0].stats[key], undefined);
    assert.deepEqual(entity.levels.slice(1).map(r => r.stats[key] + unit), [low, high]);
    assert.ok(modal.innerHTML.includes('data-cu-leave href="#wiki/upgrade/' + id + '"'));
    assert.ok(modal.innerHTML.includes('<td>' + low + '</td><td>' + high + '</td>'));
  }
  searchFor('炸弹人小队 隐形');
  assert.doesNotMatch(listNode.innerHTML, /intl-193221-squads/);
  assert.match(modal.innerHTML, /版本资料/);
});

test('工人菜单、精工防御和羊年图像可追溯，休眠图标不推定触发条件', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { items, modal, openDeepLink, searchFor, listNode } = mountUpcomingFixture('intl-193221-art');
  assert.match(modal.innerHTML, /sleep.*实机确认/);
  assert.match(modal.innerHTML, /打开原始图集/);
  searchFor('工人 闭眼');
  assert.doesNotMatch(listNode.innerHTML, /intl-193221-art/);
  assert.match(modal.innerHTML, /版本资料/);
  for (const item of items.filter(x => x.preview || x.showcase || x.gallery)) {
    openDeepLink(item.id);
    const files = [item.preview?.image, item.preview?.original, ...[...(item.gallery || []), ...(item.extraGallery || [])].map(([src]) => src)].filter(Boolean);
    for (const [id] of item.showcase || []) {
      files.push('assets/wiki/' + id + '.webp');
      assert.ok(modal.innerHTML.includes('data-cu-leave href="#wiki/upgrade/' + id + '"'));
    }
    for (const asset of files) {
      assert.match(asset, /^assets\/(?:wiki(?:\/cn19101)?|cosmetics\/public)\/[\w-]+\.webp$/);
      assert.ok(modal.innerHTML.includes(asset));
      const data = fs.readFileSync(path.join(__dirname, '..', asset));
      assert.equal(data.toString('ascii', 8, 12), 'WEBP', asset);
    }
  }
});

test('2027 路线图直链展示官方方向、海外爆料和玩家预测，各类信息可追溯', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { items, listNode, modal, pressRight, sandbox } = mountUpcomingFixture('roadmap-2027');
  const [entry, next] = items;
  assert.equal(entry.id, 'roadmap-2027');
  assert.match(listNode.innerHTML, /href="#wiki\/upcoming\/roadmap-2027"/);
  assert.equal(modal.open, true);

  const { official, rumors, equipment } = entry.roadmap;
  assert.equal(official.length, 4);
  assert.equal(rumors.length, 6);
  assert.match(JSON.stringify(official), /下一等级大本营/);
  assert.match(JSON.stringify(official), /推算为 20 本/);
  for (const row of official) {
    assert.match(row.icon, /^assets\/wiki\/\d+\.webp$/);
    assert.ok(fs.existsSync(path.join(__dirname, '..', row.icon)));
  }
  assert.match(JSON.stringify(rumors), /新战宠/);
  assert.doesNotMatch(JSON.stringify(official), /新战宠|夜世界|3\s*件传奇/);
  assert.match(JSON.stringify(equipment), /3\s*件传奇/);
  assert.match(equipment.text, /2、6、10 月.*史诗.*4、8、12 月.*传奇/);
  const text = modal.innerHTML.replace(/<[^>]+>|\s/g, '');
  for (const term of ['2027年更新路线图', '国服', '官方确认', '海外爆料', '玩家预测', '新战宠', '3件史诗', '3件传奇']) {
    assert.ok(text.includes(term), '详情缺少 ' + term);
  }
  assert.match(modal.innerHTML, /href="https:\/\/supercell\.com\/en\/careers\//);
  for (const url of [
    'https://www.youtube.com/shorts/c8lZD1IciMc',
    'https://www.douyin.com/video/7720903423947705654',
    'https://www.reddit.com/r/ClashOfClans/comments/1yjherf/comment/19u1e53xi0mpu/'
  ]) assert.ok(modal.innerHTML.includes('href="' + url + '"'), url);

  assert.equal(pressRight(), true);
  assert.equal(sandbox.location.hash, '#wiki/upcoming/' + next.id);
  assert.ok(modal.innerHTML.includes(next.title));
});

test('前瞻目录能按年度分类和路线图内的战宠、夜世界、装备预测检索', () => {
  const { root, listNode, searchFor, openDeepLink, pressRight } = mountUpcomingFixture();
  const cats = root.querySelector('[data-upcoming="cats"]');
  assert.match(cats.innerHTML, /data-upcoming-cat="年度路线图"/);
  const click = new Event('click');
  const category = { dataset: { upcomingCat: '年度路线图' } };
  Object.defineProperty(click, 'target', { value: {
    closest: selector => selector === '[data-upcoming-cat]' ? category : null
  } });
  root.dispatchEvent(click);
  const visibleIds = () => Array.from(listNode.innerHTML.matchAll(/data-upcoming-id="([^"]+)"/g), m => m[1]);
  assert.deepEqual(visibleIds(), ['roadmap-2027']);
  for (const query of ['2027 新战宠', '2027 夜世界', '2027 3 件传奇', '2027年 4月', '2027 3件传奇', '2027 20本', '2027 黑油法术']) {
    searchFor(query);
    assert.deepEqual(visibleIds(), ['roadmap-2027'], query);
  }
  openDeepLink('roadmap-2027');
  assert.equal(pressRight(), false, '仅一个匹配结果时不应翻到其他情报');
});

test('历期精工防御独立分片收录全部 5 期 15 座（每期 3 座为一套），且不污染常驻目录与村庄进度', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const site = path.join(__dirname, '..');
  const beforeCount = catalog.entities.length;

  const sandbox = {
    document: Object.assign(new EventTarget(), { activeElement: null }),
    window: { scrollTo() {} },
    requestAnimationFrame() {},
    location: { hash: '#wiki/upgrade' },
    history: { replaceState(state, _, url) { this.state = state; if (url) sandbox.location.hash = url; } },
    addEventListener() {},
    COCProgress: { priceLevel },
    COCGoldPass: { get: () => 0 },
    COCCatalog: catalog
  };
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/crafted-defenses.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/wiki-icons.js'), 'utf8'), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(site, 'data/wiki-releases.js'), 'utf8'), sandbox);

  const bundle = sandbox.COCCraftedDefenses;
  assert.ok(bundle && Array.isArray(bundle.phases) && bundle.phases.length === 5);
  for (const ph of bundle.phases) {
    assert.equal(ph.ids.length, 3, ph.title + ' 应正好包含 3 座精工防御');
    for (const id of ph.ids) {
      const iconRel = sandbox.COCWikiIcons.entities[String(id)];
      assert.match(iconRel || '', /^assets\/wiki\/\d+\.webp$/, '缺少精工防御图标: ' + id);
      const bytes = fs.readFileSync(path.join(site, iconRel));
      assert.ok(bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', iconRel);
    }
  }
  const extraTypes = bundle.entities.filter(e => e.category === 'seasonalType');
  const extraMods = bundle.entities.filter(e => e.category === 'seasonalModule');
  assert.equal(extraTypes.length, 12);
  assert.equal(extraMods.length, 36);
  for (const mod of extraMods) assert.equal(mod.levels.length, 10, mod.name + ' 应有 10 级数据');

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
  vm.runInNewContext(fs.readFileSync(path.join(site, 'src/wiki/wiki.js'), 'utf8'), sandbox);
  sandbox.COCWiki.mount(container, catalog, '');

  assert.equal(catalog.entities.length, beforeCount, '不应修改常驻 COCCatalog.entities');
  const results = nodes.get('[data-wiki="results"]');
  for (const ph of [1, 2, 3, 4, 5]) {
    assert.match(results.innerHTML, new RegExp('data-crafted-phase="' + ph + '"'), '目录应按期展示第 ' + ph + ' 期');
  }

  // Search by Phase 1 and Phase 5 returns exact 3-defense sets
  const search = q => {
    const ev = new Event('input');
    Object.defineProperty(ev, 'target', { value: { dataset: { wiki: 'search' }, value: q } });
    container.dispatchEvent(ev);
    return Array.from(results.innerHTML.matchAll(/data-entity="([^"]+)"/g), m => m[1]);
  };
  assert.deepEqual(search('第1期'), ['152000000', '152000003', '152000004']);
  assert.deepEqual(search('第5期'), ['152000014', '152000015', '152000016']);
  search('');

  // Crafting Station detail shows all 5 phases x 3 = 15 defense links
  sandbox.COCWiki.navigate('1000097');
  const stationBody = nodes.get('[data-wiki="detail-body"]').innerHTML;
  const stationLinks = Array.from(stationBody.matchAll(/data-module-id="(\d+)"/g), m => m[1]);
  assert.equal(stationLinks.length, 15);
  assert.match(stationBody, /第 1 期/);
  assert.match(stationBody, /第 5 期/);

  // Phase 1 Hook Tower & Phase 5 Rocket Artillery render full 3-module x 10-level tables + same-phase partner bar
  sandbox.COCWiki.navigate('152000000');
  const hookBody = nodes.get('[data-wiki="detail-body"]').innerHTML;
  assert.match(hookBody, /cw-crafted-banner/);
  assert.match(hookBody, /旋转喷火器/);
  assert.match(hookBody, /碎岩迫击炮/);
  assert.match(hookBody, /击晕时间/);
  assert.match(hookBody, /Lv\.10/);

  sandbox.COCWiki.navigate('152000014');
  const rocketBody = nodes.get('[data-wiki="detail-body"]').innerHTML;
  assert.match(rocketBody, /迷你亡灵巢穴/);
  assert.match(rocketBody, /哥布林发射器/);
  assert.match(rocketBody, /cw-range-total/);
  assert.match(rocketBody, /Lv\.10/);
});

test('从前瞻移出旧装饰和重复联赛条目，五件装饰与磨损护盾保留两服版本边界', () => {
  const { items, listNode, searchFor, openDeepLink, modal } = mountUpcomingFixture();
  const groups = items.filter(i => i.category === '待核装饰');
  const gallery = groups.flatMap(i => i.gallery);
  assert.equal(gallery.length, 5);
  assert.equal(new Set(gallery.map(([file]) => file)).size, 5);
  for (const group of groups) {
    assert.ok(group.facts.some(([label]) => label === '国服'));
    assert.ok(group.facts.some(([label]) => label === '国际服'));
    assert.equal(group.linkHash, '#wiki/appearance/obstacles');
    openDeepLink(group.id);
    assert.match(modal.innerHTML, /19\.100\.1.*18\.647\.5.*19\.32\.4/);
    assert.match(modal.innerHTML, /href="#wiki\/legacy"/);
    for (const [, name] of group.gallery) assert.ok(modal.innerHTML.includes(name));
  }
  assert.equal(items.filter(i => i.gallery?.some(([, name]) => name === '磨损护盾')).length, 1);
  openDeepLink('upcoming-lny27-cosmetics');
  assert.match(modal.innerHTML, /18\.647\.5.*2026 年 11 月.*19\.32\.4.*19\.100\.1/);
  assert.match(modal.innerHTML, /跨年活动奖励是装饰「护盾战旗」。羊年障碍物「磨损护盾」尚未公布/);
  assert.match(modal.innerHTML, /href="#wiki\/upcoming\/cn-new-year-2027"/);
  openDeepLink('cn-new-year-2027');
  assert.match(modal.innerHTML, /护盾战旗的国服装饰编号为 18000457.*18\.647\.5.*19\.32\.4/);
  for (const [term, slug] of [['臻品藏盒', 'collection'], ['Larry', 'collection'], ['Ember Pot', 'relics']]) {
    searchFor(term);
    assert.ok(listNode.innerHTML.includes('unconfirmed-' + slug), term);
  }
  for (const term of ['农作物箱', '联赛战锤', 'League Shield', '哥布林宝箱', '终极烈焰', '英雄母鸡']) {
    searchFor(term);
    assert.doesNotMatch(listNode.innerHTML, /data-upcoming-id=/, term);
  }
  assert.ok(!items.some(i => ['unconfirmed-props', 'unconfirmed-farm', 'unconfirmed-throne', 'upcoming-league-statues'].includes(i.id)));
});

test('历史遗留独立按月展示，原有 27 件逐件去重，保留原图且不混入收藏点亮', () => {
  const { items, sandbox, listNode, modal, openDeepLink, searchFor } = mountUpcomingFixture('', 'legacy');
  const fs = require('node:fs');
  const path = require('node:path');
  require('../data/cosmetics-game-ids.js');
  require('../data/cosmetics.js');
  assert.equal(sandbox.COCUpcomingCatalog, undefined);
  assert.equal(items.length, 21);
  assert.equal(new Set(items.map(i => i.id)).size, 21);
  assert.match(listNode.innerHTML, /#wiki\/legacy\/18000081/);
  assert.doesNotMatch(listNode.innerHTML, /#wiki\/upcoming\//);
  const timeline = [
    ['2023-06', '15.352.7', [81, 82, 91, 92, 93, 94, 95]],
    ['2023-10', '15.547.4', [104, 105, 106, 107, 108, 110, 111, 112, 113]],
    ['2024-07', '16.386.14', [158]], ['2024-11', '16.517.24', [155]],
    ['2026-02', '18.200.0', [294, 295]], ['2026-08', '18.600.1', [342]]
  ];
  const pending = mountUpcomingFixture().items.filter(i => i.category === '待核装饰').flatMap(i => i.gallery.map(([file]) => file));
  const files = [...items.map(i => i.art), ...pending];
  assert.equal(new Set(files).size, 26);
  assert.equal(globalThis.COCCosmeticGameIds.byGameId[8000146], undefined);
  const released = new Set(globalThis.COCCosmeticCatalog.items.map(i => i.image));
  for (const file of files) {
    const gid = file.match(/^assets\/wiki\/res-deco-(\d+)\.webp$/)[1];
    assert.equal(globalThis.COCCosmeticGameIds.byGameId[gid], undefined);
    assert.ok(!released.has(file));
    const bytes = fs.readFileSync(path.resolve(__dirname, '..', file));
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
  for (const [month, version, keys] of timeline) {
    for (const key of keys) {
      const id = String(18000000 + key);
      const item = items.find(i => i.id === id);
      assert.equal(item.month, month);
      assert.equal(item.version, version);
      assert.equal(item.art, 'assets/wiki/res-deco-' + id + '.webp');
      openDeepLink(id);
      for (const term of [item.title, item.english, item.version, '19.100.1', item.sourceUrl]) {
        assert.ok(modal.innerHTML.includes(term), term);
      }
    }
  }
  for (const [term, n] of [['2023 玉米', 1], ['甜菜', 1], ['2023', 16], ['2024-07', 1], ['15.547.4', 9], ['League Hammer', 1], ['18000155', 1], ['往期待核', 3]]) {
    searchFor(term);
    assert.equal(listNode.innerHTML.match(/data-legacy-id=/g)?.length, n, term);
  }
});

test('历史遗留按组直达、方向键保护、跨模块关闭与返回目录', () => {
  for (const [slug, count] of [['props', 9], ['farm', 9], ['past', 3], ['league', 2]]) {
    const { sandbox, modal, listNode, openDeepLink, pressRight } = mountUpcomingFixture(slug, 'legacy');
    assert.ok(!modal.open);
    const ids = Array.from(listNode.innerHTML.matchAll(/data-legacy-id="(\d+)"/g), m => m[1]);
    assert.equal(ids.length, count);
    openDeepLink(ids[0]);
    assert.equal(pressRight({ closest: sel => sel.includes('input') }), false);
    assert.equal(pressRight(), true);
    assert.equal(sandbox.location.hash, '#wiki/legacy/' + ids[1]);
    sandbox.location.hash = '#wiki/upcoming';
    assert.equal(pressRight(), false);
    sandbox.COCLegacy.navigate('');
    assert.equal(modal.open, false);
    assert.equal(sandbox.location.hash, '#wiki/upcoming');
  }
  const { sandbox, modal } = mountUpcomingFixture('18000104', 'legacy');
  modal.dispatchEvent(new Event('cancel', { cancelable: true }));
  assert.equal(sandbox.location.hash, '#wiki/legacy');
  assert.ok(!modal.open);
});

test('机甲主题季按国服公告与客户端区分档期，原图可查，未开放内容不点亮', () => {
  const { items, modal, listNode, openDeepLink, searchFor } = mountUpcomingFixture('cn-hangar-heroes');
  assert.match(modal.innerHTML, /夜枭.*赤渊.*天命/);
  assert.match(modal.innerHTML, /1 月 5 日 16:00 才开放抽取/);
  assert.match(modal.innerHTML, /cu-portraits/);
  for (const [word, slug] of [['雷裁', 'hangar-units'], ['伴生舱', 'hangar-base'], ['临时协议', 'hangar-pools'],
    ['魔法试炼', 'magic-trial-s4'], ['雪人', '19101-clues'], ['矿石', 'pass-19101'], ['漫画书架', 'hangar-heroes']]) {
    searchFor(word);
    assert.ok(listNode.innerHTML.includes('cn-' + slug), word);
  }
  openDeepLink('cn-hangar-pools');
  assert.match(modal.innerHTML, /1,980 点券.*0\.5%.*4%.*6%/);
  openDeepLink('cn-hangar-base');
  assert.match(modal.innerHTML, /场景图标.*0\.13%.*完整全景未随安装包提供/);
  openDeepLink('cn-shield-brooch');
  assert.match(modal.innerHTML, /护盾胸针.*敬请期待.*2027 年 2 月.*未查到官方定档.*#wiki\/upgrade\/106000062/);
  openDeepLink('cn-pass-19101');
  assert.match(modal.innerHTML, /往期黄金令牌已有二选一.*未确认恢复.*全额矿石/);
  assert.match(modal.innerHTML, /国服两款候选尚未核实.*国际服 1 月爆料.*有机会额外获得 20 个.*无法换算抽数/);
  const assets = new Set();
  for (const item of items.filter(row => row.id.startsWith('cn-'))) {
    for (const [src] of [[item.art], ...item.gallery || [], ...item.extraGallery || []]) {
      if (src?.startsWith('assets/wiki/cn19101/')) assets.add(src);
    }
    for (const [url] of item.moreLinks || []) {
      if (url.startsWith('#wiki/upcoming/')) assert.ok(items.some(row => url.endsWith('/' + row.id)), url);
    }
  }
  assert.equal(assets.size, 40);
  const live = require('node:fs').readFileSync(require('node:path').join(__dirname, '../data/cosmetics-game-ids.js'), 'utf8');
  assert.doesNotMatch(live, /"(?:5200090[789]|5200091[01]|1800050[0-4]|60000537|1040009[2-8])":/);
});

test('过期消息从目录、搜索和翻页退出，原资料链接可回查，时间按北京计算', () => {
  const fixture = date => mountUpcomingFixture('', 'upcoming', date);
  const now = fixture('2026-12-30T15:59:59+08:00');
  assert.match(now.listNode.innerHTML, /cn-december-missions-2026/);
  for (const item of now.items.filter(i => i.reference)) {
    assert.ok(!now.listNode.innerHTML.includes('data-upcoming-id="' + item.id + '"'));
  }
  assert.ok(!now.items.some(i => i.id === 'intl-193218-interface'));
  const after = fixture('2026-12-30T08:00:00Z');
  assert.doesNotMatch(after.listNode.innerHTML, /cn-december-missions-2026/);
  assert.match(after.listNode.innerHTML, /cn-new-year-2027/);
  const jan = fixture('2027-01-07T16:00:00+08:00');
  assert.doesNotMatch(jan.listNode.innerHTML, /cn-forge-ore-compensation|intl-clashmas-gift-2026|laboratory-th19-clashmas/);
  assert.match(jan.listNode.innerHTML, /cn-hangar-heroes/);
  jan.searchFor('部落竞赛');
  assert.doesNotMatch(jan.listNode.innerHTML, /cn-december-missions-2026/);
  jan.openDeepLink('cn-december-missions-2026');
  assert.match(jan.modal.innerHTML, /往期活动/);
  assert.doesNotMatch(jan.modal.innerHTML, /第 0 |data-cu-jump/);
  assert.equal(jan.pressRight(), false);
  const feb = fixture('2027-02-01T08:00:00+08:00');
  assert.doesNotMatch(feb.listNode.innerHTML, /cn-hangar-|cn-pass-19101|cn-new-year-2027/);
  assert.match(feb.listNode.innerHTML, /cn-shield-brooch|cn-magic-trial-s4/);
});
