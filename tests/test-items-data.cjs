'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../data/items.js');
const catalog = globalThis.COCItemsCatalog;
const groups = ['magicItems', 'magicSnacks', 'resources', 'chests'];
const byKey = (items, key) => items.find(item => item.key === key);
const table = id => catalog.tables.find(entry => entry.id === id);

test('顶栏并列显示两份已收录的客户端版本', () => {
  require('../data/meta.js');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const row = html.split('id="client-version-pair">')[1].split('</div>')[0];
  const versions = [...row.matchAll(/(国服|国际服)\s*<b>([\d.]+)<\/b>/g)].map(match => match.slice(1));
  assert.deepEqual(versions, [['国服', globalThis.COCCatalog.meta.version], ['国际服', catalog.version]]);
});

test('all published catalog cards have stable IDs, readable text and local WebP artwork', () => {
  assert.deepEqual(groups.map(key => catalog[key].length), [29, 13, 19, 7]);
  const cards = groups.flatMap(key => catalog[key]);
  assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
  for (const card of cards) {
    assert.ok(card.name && card.description && card.scope && card.subGroup);
    assert.match(card.icon || '', /^assets\/wiki\/(?:items\/)?[\w-]+\.webp$/);
    const bytes = fs.readFileSync(path.join(__dirname, '..', card.icon));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
  assert.doesNotMatch(JSON.stringify(catalog), /<(?:num|time|battles|defenses|multiplier|number|name)>|TID_/);
});

test('standard booster limits, scope and mainland-specific evidence remain distinct', () => {
  const base = catalog.magicItems.filter(item => !item.region);
  assert.equal(base.length, 26);
  for (const [group, count] of [['魔法书', 5], ['魔法锤', 4], ['符石', 5], ['药水', 10], ['其他', 2]]) {
    assert.equal(base.filter(item => item.subGroup === group).length, count);
  }
  for (const item of base) {
    assert.ok(Number.isInteger(item.maxCount) && item.maxCount > 0);
    assert.ok(Number.isInteger(item.sellGems) && item.sellGems > 0);
  }
  const ring = byKey(base, 'Wall Ring');
  assert.deepEqual([ring.maxCount, ring.sellGems, ring.scope], [25, 5, '通用']);
  const watch = byKey(catalog.magicItems, 'GenericPocketWatchForHeroPet');
  assert.match(watch.description, /英雄或战宠/);
  assert.equal(watch.href, '#gifts');
  assert.match(byKey(catalog.magicItems, 'BoostBuildersStrong').description, /24倍/);
  assert.equal(byKey(catalog.magicItems, 'Strong Research Potion'), undefined);
});

test('consumable lifetimes, battle limits, boost and loot fields use their own units', () => {
  const snack = key => byKey(catalog.magicSnacks, key);
  assert.equal(catalog.magicSnacks.filter(s => s.activationExpirySeconds === 86400).length, 12);
  assert.equal(snack('Challenge Ticket').activationExpirySeconds, null);
  assert.equal(snack('Challenge Ticket').durationSeconds, 86400);
  assert.deepEqual([snack('Training Treat').durationSeconds, snack('Training Treat').battleUsages], [1200, 10]);
  assert.match(snack('Clan Castle Crumbs').description, /3场/);
  assert.deepEqual([snack('Loot Lollipop').defenseUsages, snack('Loot Lollipop').boostDefenseLootPercentage], [3, 200]);
  assert.deepEqual(['Signature', 'Pro', 'Elite'].map(type => snack('Multiplayer ' + type + ' Muffins').boostLootPercentage), [100, 200, 300]);
  assert.equal(snack('Lab Licorice').boostMultiplier, 4);
});

test('reward boxes respect enabled branches, nested town hall gates and separate builder gates', () => {
  const gates = key => byKey(catalog.chests, key).sections[0].rows;
  assert.ok(gates('CommonChest').some(row => JSON.stringify(row) === JSON.stringify(['建筑大师金币', 4, '1'])));
  assert.ok(gates('EpicChest').some(row => row[0] === '都城住宅部件' && row[1] === 6));
  assert.ok(gates('RareChest').some(row => row[0] === '星辉矿石' && row[1] === 8));
  assert.ok(gates('LegendaryChest').some(row => row[0] === '英雄皮肤' && row[1] === 4));
  assert.ok(!gates('RareChest').some(row => row[0] === '训练药水'));
  assert.deepEqual(gates('HeroOreChestEpic'), [[1, '星辉矿石', 1, 1]]);
  const stone = byKey(catalog.resources, 'SparkyStone');
  assert.deepEqual(Object.fromEntries(stone.facts), {
    精工防御每次升级: '8 个', 建筑每次超级充能: '10 个', 持有上限: '5,000 个'
  });
});

test('star size and TH govern ore, independently from ranked and historical league rewards', () => {
  const parts = Object.fromEntries(table('star-bonus').sections.map(section => [section.id, section]));
  assert.deepEqual(parts['star-large'].rows.at(-1), [19, 1600000, 1600000, 8000, 1600, 87, 3]);
  assert.deepEqual(parts['star-small'].rows.at(-1), [19, 0, 0, 0, 0, 0, 0]);
  assert.equal(parts['rank-rewards'].rows.length, 487);
  assert.equal(new Set(parts['rank-rewards'].rows.map(row => row[0])).size, 37);
  assert.ok(!parts['rank-rewards'].columns.includes('星辉矿石'));
  assert.equal(parts['legacy-leagues'].rows.length, 22);
});

test('effective clan perks inherit sparse cells and CWL extends beyond champion', () => {
  const [perks, badges] = table('clan-perks').sections;
  assert.deepEqual(perks.rows.at(-1), [10, 10, 55, 4, 2, 2, '+25%', '+50%']);
  assert.deepEqual(badges.rows.at(-1), [20, 7, 7]);
  const cwl = table('war-leagues').sections[0].rows;
  assert.equal(cwl.length, 22);
  assert.deepEqual(cwl.at(-1).slice(0, 4), ['传奇杯联赛', 0, 2, 10]);
});

test('achievements retain non-deprecated single stages and sum gems within each true chain', () => {
  const { rows, villageColumn, gemColumn } = table('achievements').sections[0];
  assert.equal(rows.length, 59);
  assert.equal(rows.filter(row => row[5] === 3).length, 55);
  assert.equal(rows.filter(row => row[5] === 1).length, 4);
  assert.equal(rows.reduce((n, row) => n + row[3].split(' / ').length, 0), 169);
  assert.equal(rows.reduce((n, row) => n + row[gemColumn], 0), 21222);
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1][gemColumn] >= r[gemColumn]));
  assert.equal(rows.filter(r => r[0] === '村庄守护者').length, 2);
  assert.deepEqual(new Set(rows.map(r => r[villageColumn])), new Set(['家乡', '夜世界', '部落都城']));
  assert.match(rows.find(r => r[0] === '隐藏的宝藏')[4], /重建宝石矿井；重建时光钟楼；重建战争机器/);
  for (const t of catalog.tables) {
    for (const section of t.sections) {
      assert.ok(section.rows.every(row => row.length === section.columns.length));
    }
  }
});

test('道具图鉴紧凑卡片网格与黑金灯箱支持直链打开、冗余字段过滤、宝箱表与键盘翻页', () => {
  const vm = require('node:vm');
  const nodes = new Map();
  const doc = Object.assign(new EventTarget(), { activeElement: null });
  const makeNode = () => Object.assign(new EventTarget(), {
    value: '', innerHTML: '', textContent: '', hidden: false, open: false,
    ownerDocument: doc,
    dataset: {},
    showModal() { this.open = true; },
    close() { this.open = false; },
    setAttribute(k, v) { this[k] = v; },
    removeAttribute(k) { delete this[k]; },
    closest() { return null; }, contains() { return false; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    focus() {}
  });
  const root = Object.assign(makeNode(), {
    querySelector(sel) {
      if (!nodes.has(sel)) nodes.set(sel, makeNode());
      return nodes.get(sel);
    },
    querySelectorAll(sel) {
      if (sel === '[data-action="category"]') return [];
      return [];
    }
  });
  const ctx = {
    location: { hash: '#wiki/items/boostbuildersstrong' },
    history: { state: null, replaceState(s, _, url) { this.state = s; if (url) ctx.location.hash = url; } },
    COCItemsCatalog: catalog
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/wiki/items.js'), 'utf8'), ctx);
  ctx.COCItems.mount(root, 'boostbuildersstrong');

  const results = nodes.get('[data-results]');
  const modal = nodes.get('[data-items-modal]');
  assert.match(results.innerHTML, /class="ci-tile-grid"/);
  assert.equal(Array.from(results.innerHTML.matchAll(/data-item="/g)).length, 29);
  assert.equal(modal.open, true);
  assert.match(modal.innerHTML, /强力建筑工人药水/);
  assert.doesNotMatch(modal.innerHTML, /客户端名称/);
  assert.match(modal.innerHTML, /前往礼包性价比估值/);

  // 时光怀表 differs from 客户端名称 时光大师怀表, so it retains 客户端名称
  ctx.COCItems.navigate('genericpocketwatchforbuilding');
  assert.match(modal.innerHTML, /时光大师怀表/);

  // Chest lightbox renders reward chips and full gate table cleanly
  ctx.COCItems.navigate('legendarychest');
  assert.match(modal.innerHTML, /可能开出奖励/);
  assert.match(modal.innerHTML, /奖励类型与起始门槛/);

  // ArrowRight navigates to next item in modal
  const beforeHtml = modal.innerHTML;
  const ev = new Event('keydown', { cancelable: true });
  Object.defineProperty(ev, 'key', { value: 'ArrowRight' });
  doc.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  assert.notEqual(modal.innerHTML, beforeHtml);
  // A hash change can precede the router's cleanup. A stale lightbox must leave the new URL alone.
  ctx.location.hash = '#gifts';
  const stale = new Event('keydown', { cancelable: true });
  Object.defineProperty(stale, 'key', { value: 'ArrowLeft' });
  doc.dispatchEvent(stale);
  assert.equal(stale.defaultPrevented, false);
  assert.equal(ctx.location.hash, '#gifts');
  const search = nodes.get('[data-items="search"]');
  search.focus = () => { doc.activeElement = search; };
  ctx.COCItems.navigate('');
  assert.notEqual(doc.activeElement, search);
  ctx.location.hash = '#wiki/items/boostbuildersstrong';
  ctx.COCItems.navigate('boostbuildersstrong');
  modal.dispatchEvent(new Event('cancel', { cancelable: true }));
  assert.equal(ctx.location.hash, '#wiki/items');
  assert.equal(doc.activeElement, search);
});
