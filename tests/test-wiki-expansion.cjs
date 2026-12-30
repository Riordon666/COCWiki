'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { priceLevel } = require('../src/progress/progress-engine.js');
const root = path.join(__dirname, '..');
const ctx = {
  document: Object.assign(new EventTarget(), { activeElement: null }),
  location: { hash: '#wiki/upgrade' },
  history: { replaceState(state) { this.state = state; } },
  window: { scrollTo() {} }, requestAnimationFrame() {}, addEventListener() {},
  COCProgress: { priceLevel }, COCGoldPass: { get: () => 0 }
};
function load(file) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx);
}
for (const name of ['meta', 'buildings', 'lab', 'heroes', 'wiki-icons', 'wiki-releases',
  'temp-troops', 'crafted-defenses', 'super-troops', 'temp-extras']) load('data/' + name + '.js');
load('src/wiki/wiki.js');
const { COCCatalog: base, COCSuperTroops: supers, COCTempExtras: extras } = ctx;
const entries = [...supers.items, ...extras.items];
const byId = new Map(entries.map(e => [e.id, e]));
const parents = new Map(base.entities.map(e => [e.id, e]));

test('小队二级解锁技能一级、三级对应技能二级，国服常驻数值与国际服对照区分', () => {
  const curves = [
    [4000195, 'SquadSplashDamageCap', 6, 5],
    [4000196, 'SquadSplashDamageCap', 5, 4],
    [4000197, 'SquadInvisibilitySeconds', 3, 4],
    [4000198, 'SquadSplashDamageCap', 3, 2],
    [4000199, 'SquadTrapShieldPercent', 15, 20],
    [4000200, 'SquadSplashDamageCap', 3, 2],
    [4000201, 'SquadTrapShieldPercent', 30, 40],
    [4000202, 'SquadTrapShieldPercent', 30, 40],
    [4000203, 'SquadInvulnerabilitySeconds', 2, 3],
    [4000205, 'SquadInvulnerabilitySeconds', 2, 3]
  ];
  for (const [id, stat, lv2, lv3] of curves) {
    const unit = parents.get(id);
    assert.equal(unit.category, 'squad');
    assert.ok(base.meta.stats[stat]);
    assert.deepEqual(Array.from(unit.levels, row => row.stats[stat]), [undefined, lv2, lv3], unit.name);
  }
  for (const id of [4000204, 4000206]) {
    assert.ok(parents.get(id).levels.every(row => !Object.keys(row.stats).some(key => key.startsWith('Squad'))));
  }
});

test('19.101.1 国服建筑采用新版秒伤、反击冷却，保留旧投石炮快照识别', () => {
  assert.equal(base.meta.version, '19.101.1');
  assert.deepEqual(Array.from(parents.get(1000108).levels, row => row.stats.DPS), [300, 310]);
  assert.deepEqual(Array.from(parents.get(1000107).levels, row => row.stats.SpikeCooldownMS), [600, 600]);
  assert.match(base.meta.stats.SpikeCooldownMS, /毫秒/);
  const forge = parents.get(1000070);
  assert.equal(forge.levels.length, 11);
  const lv = forge.levels.at(-1);
  assert.deepEqual([lv.th, lv.seconds, lv.costs.Elixir, lv.stats.Hitpoints], [18, 1339200, 31000000, 1700]);
  assert.doesNotMatch(forge.limitNote, /参考国际服/);
  const retired = parents.get(1000067).retiredSupercharge;
  assert.deepEqual([retired.baseLevel, retired.maxTier], [7, 2]);
  assert.deepEqual(Array.from(parents.get(161000008).levels, row => row.stats.Pushback), [100, 100, 100, 100, 100]);
});

test('暴雪战斧光环跟随技能档位，区分武器本体和光环数值，护盾胸针仍可识别', () => {
  const axe = parents.get(106000063);
  const expected = [
    [22, 600, 45, 25], [29, 600, 45, 25], [32, 600, 45, 25],
    [38, 700, 50, 25], [43, 700, 50, 25], [48, 700, 50, 25],
    [52, 800, 55, 30], [59, 800, 55, 30], [61, 800, 55, 30],
    [68, 900, 60, 35], [75, 900, 60, 35], [80, 900, 60, 35]
  ];
  assert.equal(axe.levels.length, 33);
  for (const { level, stats } of axe.levels) {
    assert.deepEqual([stats.AuraDamage, stats.AuraRadius, stats.FreezePercent, stats.MinFreezePercent],
      expected[Math.floor(level / 3)], '战斧 Lv.' + level);
  }
  assert.equal(axe.levels.at(-1).stats.HitPoints, 5400);
  assert.equal(axe.levels.at(-1).stats.DPS, 280);
  assert.equal(parents.get(106000062).name, '护盾胸针');
  assert.match(parents.get(106000062).limitNote, /敬请期待/);
});

test('17 + 4 + 5 个 Wiki 独立条目具备本地图标和日期索引，常驻目录隔离', () => {
  assert.equal(supers.items.length, 17);
  assert.equal(extras.items.filter(e => e.category === 'tempSpell').length, 4);
  assert.equal(extras.items.filter(e => e.category === 'tempTrap').length, 5);
  assert.equal(byId.size, 26);
  for (const e of entries) {
    assert.ok(!parents.has(e.id));
    assert.ok(e.description && e.levels.length > 0, e.name);
    assert.ok(Object.hasOwn(ctx.COCWikiReleases, e.id));
    if (!e.configurationOnly) assert.match(ctx.COCWikiReleases[e.id], /^\d{4}-\d{2}(?:-\d{2})?$/);
    const icon = ctx.COCWikiIcons.entities[e.id];
    assert.equal(icon, 'assets/wiki/' + e.id + '.webp');
    const data = fs.readFileSync(path.join(root, icon));
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
  }
});

test('超级兵按原型对齐实际显示等级，自行强化同时要求 11 本与原兵种等级', () => {
  for (const e of supers.items) {
    const l = e.licence;
    assert.equal(parents.get(l.originalId).name, l.originalName);
    assert.equal(l.hours, 72);
    assert.equal(l.cost, 25000);
    assert.equal(l.resource, 'DarkElixir');
    assert.ok(e.abilities.length && e.abilities.every(a => a.description && !a.description.includes('<num>')));
    for (const row of e.levels) {
      const original = parents.get(l.originalId).levels.find(r => r.level === row.level);
      if (row.level < l.minLevel) assert.equal(row.th, null, e.name);
      else if (original) assert.equal(row.th, Math.max(l.minHall, original.th), e.name);
    }
  }
  const barbarian = byId.get(4000026);
  assert.equal(barbarian.licence.minLevel, 8);
  assert.equal(barbarian.levels[0].level, 5);
  assert.equal(barbarian.levels.find(row => row.level === 8).th, 11);
  assert.equal(ctx.COCWiki.entityAvailableAtHall(base, barbarian, 10), false);
  assert.equal(ctx.COCWiki.entityAvailableAtHall(base, barbarian, 11), true);
});

test('活动陷阱和法术保留首发时期、作用半径和时长单位，未核实配置无开放门槛', () => {
  assert.equal(byId.get(12000004).configurationOnly, true);
  assert.equal(ctx.COCWikiReleases[12000004], '');
  assert.equal(ctx.COCWiki.entityAvailableAtHall(base, byId.get(12000004), 19), false);
  assert.equal(byId.get(12000007).linkedSpell, 26000006);
  assert.equal(byId.get(12000007).released, '2013-12');
  assert.equal(byId.get(26000006).released, '2012-12');
  const trap = byId.get(12000015);
  assert.equal(trap.released, '2017-08');
  assert.equal(trap.levels[0].stats['效果时长（秒）'], 20);
  const frostmites = byId.get(26000073).levels;
  assert.equal(frostmites.length, 13);
  assert.equal(frostmites[0].stats['作用半径（格）'], 3.5);
  assert.equal(frostmites.at(-1).stats['召唤数量'], 18);
  assert.equal(byId.get(26000084).levels[0].stats['冰冻时间（秒）'], 15);
});

test('分类、超级兵直链和原型链接、预埋日期、配置待核通过实际页面渲染', () => {
  const nodes = new Map();
  const makeNode = () => Object.assign(new EventTarget(), {
    value: '', innerHTML: '', hidden: false, scrollTop: 0, contains() { return false; }, closest() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; }, getClientRects() { return []; },
    append() {}, prepend() {}, replaceChildren() {}, focus() {}, scrollIntoView() {}
  });
  const container = Object.assign(makeNode(), { querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  } });
  const markup = key => nodes.get('[data-wiki="' + key + '"]').innerHTML;
  const count = base.entities.length;
  ctx.COCWiki.mount(container, base, '');
  assert.equal(base.entities.length, count);
  const cats = markup('cats');
  assert.ok(cats.indexOf('data-cat="unit"') < cats.indexOf('data-cat="superUnit"'));
  assert.ok(cats.indexOf('data-cat="superUnit"') < cats.indexOf('data-cat="tempUnit"'));
  for (const cat of ['superUnit', 'tempSpell', 'tempTrap']) assert.ok(cats.includes('data-cat="' + cat + '"'));
  const change = new Event('change');
  Object.defineProperty(change, 'target', { value: { dataset: { wiki: 'sort' }, value: 'time-desc' } });
  container.dispatchEvent(change);
  const grid = markup('results');
  assert.ok(grid.includes('预计 2027-02') && grid.includes('预计 2027-01-01'));
  assert.ok(grid.lastIndexOf('data-entity="12000004"') > grid.lastIndexOf('data-entity="4000026"'));
  ctx.COCWiki.navigate('4000026');
  assert.match(markup('detail-head'), /href="#wiki\/upgrade\/4000000"/);
  assert.match(markup('detail-head'), /25,000[\s\S]*超级药水[\s\S]*72 小时/);
  assert.match(markup('detail-body'), /野蛮狂暴[\s\S]*原兵种等级[\s\S]*未达强化门槛/);
  assert.doesNotMatch(markup('detail-body'), /升级总工时|cw-range-total/);
  ctx.COCWiki.navigate('12000004');
  assert.match(markup('detail-head'), /配置待核/);
  assert.match(markup('detail-body'), /9999/);
  ctx.COCWiki.navigate('12000007');
  assert.match(markup('detail-head'), /href="#wiki\/upgrade\/26000006"/);
  for (const [id, label, lv2, lv3] of [
    ['4000195', '单次溅射人数上限', '6 人', '5 人'],
    ['4000197', '部署后隐形', '3 秒', '4 秒'],
    ['4000199', '陷阱减伤', '15%', '20%'],
    ['4000203', '部署后无敌', '2 秒', '3 秒']
  ]) {
    ctx.COCWiki.navigate(id);
    const table = markup('detail-body').split('aria-label="逐级升级数据"')[1];
    assert.ok(table.includes(label), id);
    const rows = table.split('<tbody>')[1].split('</tr>');
    for (const [index, value] of ['未解锁', lv2, lv3].entries()) {
      assert.ok(rows[index].includes('>' + value + '</td>'), id + ' ' + value);
    }
  }
});
