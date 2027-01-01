'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/gifts/data.js');
require('../src/gifts/engine.js');
const {calculateOption, buildRanking, getBenchmark, getPotion, validateData, validateSettings, formatDuration} = globalThis.COCEngine;
const defaults = globalThis.COC_DEFAULT;
const fresh = () => structuredClone(defaults);
const rank = (data, mode, category) => buildRanking(data.packages, data.settings, mode, category);
const round = n => n.toFixed(2);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected);
const packageById = (data, id) => data.packages.find(pkg => pkg.id === id);
const merchant160 = 'package-62416644-c7cb-4fef-a923-7421c700cd59';
const biweekly180 = 'package-e797e81f-52d6-44a1-b037-1b692e429dd9';

const newYear300 = 'new-year-2027-300';
const newYear680 = 'new-year-2027-680';

test('原始 JSON 只存道具，默认 15 档、30 项可估、合并为 23 条，无待估项', () => {
  assert.equal(validateData(defaults), defaults);
  const {rows, pending, rawCount} = rank(defaults);
  assert.equal(defaults.packages.length, 15);
  assert.deepEqual([rows.length, rawCount, pending.length], [23, 30, 0]);
  assert.equal(rows.filter(row => row.options.length === 2).length, 7);
  assert.equal(JSON.stringify(defaults).includes('combinedScore'), false);
});

test('逐行核对原始验收数据与统一 12 天普通书 / 6天9小时英雄书默认方案', () => {
  const expected = [
    [biweekly180 + '/fixed',18.54,4.80,23.34,103.01,104.30],
    [newYear300 + '/time',26.5,12.30,38.80,88.33,104.02],
    ['monthly-300/time',30,8.60,38.60,100,103.49],
    ['biweekly-450/hero',45,12.40,57.40,100,102.59],
    ['biweekly-450/hero-book',44.625,12.40,57.025,99.17,101.92],
    [newYear680 + '/hero-book',63.75,22,85.75,93.75,101.42],
    [newYear300 + '/hero-book',25.5,12.30,37.80,85,101.34],
    [newYear680 + '/time',63,22,85,92.65,100.54],
    ['monthly-60/fixed',6.25,1.20,7.45,104.17,99.87],
    ['biweekly-980/time',96,24.30,120.30,97.96,98.73],
    [newYear300 + '/normal-book',24,12.30,36.30,80,97.32],
    [newYear680 + '/normal-book',60,22,82,88.24,96.99],
    ['biweekly-980/unknown-book',90,24.30,114.30,91.84,93.81],
    ['titan-1280/time',96,17.2,143.2,75,89.98],
    ['merchant-220/hero',19.125,4.90,24.025,86.93,87.83],
    ['merchant-187/time',16.50,3.60,20.10,88.24,86.45],
    [merchant160 + '/fixed',14.625,2.40,17.025,91.41,85.58],
    ['merchant-220/normal',18,4.90,22.90,81.82,83.72],
    ['daily-300/time',23,7.30,30.30,76.67,81.23],
    ['daily-300/hero',22,7.30,29.30,73.33,78.55],
    ['daily-1680/time',130,33,163,77.38,78.04],
    ['daily-680/time',51,13.40,64.40,75,76.17],
    ['daily-120/time',8.96,2.40,11.36,74.65,76.13]
  ];
  const actual = rank(defaults).rows.map(r => [r.key, r.accelValue, r.runeValue, r.totalValue, r.speedScore, r.combinedScore]);
  assert.deepEqual(actual.map(([id,...values]) => [id,...values.map(round)]), expected.map(([id,...values]) => [id,...values.map(round)]));
});

test('纯加速排序、筛选、同分按价格和 ID 排序及空结果', () => {
  assert.deepEqual(rank(defaults, 'speedScore').rows.map(r => r.key), [
    'monthly-60/fixed',biweekly180 + '/fixed','monthly-300/time','biweekly-450/hero','biweekly-450/hero-book','biweekly-980/time',
    newYear680 + '/hero-book',newYear680 + '/time','biweekly-980/unknown-book',merchant160 + '/fixed',
    newYear300 + '/time','merchant-187/time',newYear680 + '/normal-book','merchant-220/hero',
    newYear300 + '/hero-book','merchant-220/normal',newYear300 + '/normal-book',
    'daily-1680/time','daily-300/time','daily-680/time','titan-1280/time','daily-120/time','daily-300/hero'
  ]);
  assert.equal(rank(defaults, 'combinedScore', '每日特惠礼包').rows.length, 5);
  const d = fresh();
  const same = structuredClone(packageById(d, 'monthly-300'));
  same.id = 'another';
  d.packages.push(same);
  assert.deepEqual(rank(d, 'combinedScore', '月度尊享礼包').rows.slice(0,2).map(r=>r.pkg.id), ['another','monthly-300']);
  d.packages = [same];
  assert.deepEqual(rank(d,'combinedScore','每日特惠礼包'), {rows:[],pending:[],rawCount:0});
});

test('虚拟基准与实际月度 300 分开计算，符石只计一次', () => {
  const d = fresh();
  const bench = getBenchmark(d.settings);
  near(bench.totalValue, 37.3);
  near(bench.runeValue, 7.3);
  near(bench.combinedRatio, 37.3/30);
  assert.equal(bench.heroEquivalent, true);
  const pkg = packageById(d, 'monthly-300');
  assert.equal(round(calculateOption(pkg,pkg.options[1],d.settings).combinedScore), '103.49');
  pkg.sharedItems = {goldRune:2, elixirRune:2, darkElixirRune:1};
  for (const option of pkg.options) {
    const row = calculateOption(pkg, option, d.settings);
    near(row.combinedScore, 100);
    near(row.speedScore, 100);
    near(row.accelValue, 30);
    near(row.runeValue, 7.3);
  }
});

test('月度 60 净节省工时、普通/强力药水单价及资源药水保留', () => {
  const s = defaults.settings;
  assert.deepEqual(getPotion(s,'builderPotion'), {minutes:3240, value:1.125});
  assert.deepEqual(getPotion(s,'strongBuilderPotion'), {minutes:8280, value:2.875});
  const seven = {...s,activeBuilders:7};
  assert.equal(validateSettings(seven),seven);
  assert.deepEqual(getPotion(seven,'builderPotion'), {minutes:3780, value:1.3125});
  assert.deepEqual(getPotion(seven,'strongBuilderPotion'), {minutes:9660, value:9660 / 1440 * 0.5});
  const row=rank(defaults).rows.find(r=>r.pkg.id==='monthly-60');
  assert.equal(row.lines.reduce((n,l)=>n+l.minutes,0),12.5*1440);
  assert.deepEqual(row.lines.find(l=>l.type==='resourcePotion').value,null);
  assert.equal(row.lines.find(l=>l.type==='resourcePotion').quantityText,'2 瓶');
  const daily = packageById(defaults,'daily-120');
  assert.deepEqual(daily.options.map(o=>o.items[0].minutes/60),[430,215]);
  assert.equal(formatDuration(25800),'17天22小时');
  assert.equal(formatDuration(1441),'1天1分钟');
});

test('不能按四舍五入后的同分合并，确认的书即使同分也独立', () => {
  const d=fresh();
  const pkg=packageById(d,'monthly-300');
  pkg.options.push({id:'confirmed',label:'英雄之书',items:[{type:'heroBook',quantity:1,savedMinutesPerBook:43200}]});
  d.settings.heroWatchYuanPerDay=1.00000001;
  const nominated=rank(d).rows.filter(r=>r.pkg.id==='monthly-300');
  assert.equal(nominated.length,3);
  assert.equal(new Set(nominated.map(r=>round(r.combinedScore))).size,1);
  d.settings.heroWatchYuanPerDay=1;
  assert.equal(rank(d).rows.filter(r=>r.pkg.id==='monthly-300').length,2);
});

test('泰坦战神尊享礼包按互斥怀表排名，赠送皮肤每件300点券计入综合分', () => {
  const d = fresh();
  d.packages = d.packages.filter(pkg => pkg.id === 'titan-1280');
  const themes = () => rank(d, 'combinedScore', '主题礼包');
  const {rows, rawCount, pending} = themes();
  assert.equal(rawCount, 2);
  assert.equal(pending.length, 0);
  assert.equal(rows.length, 1);
  const merged = rows[0];
  const pkg = merged.pkg;
  assert.equal(pkg.name, '泰坦战神尊享礼包');
  assert.equal(pkg.priceCoupons, 1280);
  assert.deepEqual(pkg.sharedItems, {goldRune:6, elixirRune:0, darkElixirRune:4});
  assert.deepEqual(merged.options.map(option => option.id), ['time','hero']);
  const watches = [
    {type:'timeWatch', minutes:192 * 1440},
    {type:'heroWatch', minutes:96 * 1440}
  ];
  const skin = {type:'skin', name:'泰坦战神皮肤（飞盾战神）', quantity:1};
  for (const [index, option] of pkg.options.entries()) {
    assert.deepEqual(option.items, [watches[index], skin]);
    const row = calculateOption(pkg, option, d.settings);
    const skinLines = row.lines.filter(line => line.type === skin.type);
    assert.equal(skinLines.length, 1);
    assert.equal(skinLines[0].name, skin.name);
    near(skinLines[0].value, 30);
    near(row.skinValue, 30);
    near(row.accelValue, 96);
    near(row.runeValue, 17.2);
    near(row.totalValue, 143.2);
    near(row.speedScore, 75);
    near(row.combinedScore, 143.2 / 128 / (37.3 / 30) * 100);
  }
  d.settings.heroWatchYuanPerDay = 1.2;
  const separated = themes().rows;
  assert.deepEqual(separated.map(row => row.key), ['titan-1280/hero','titan-1280/time']);
  near(separated[0].accelValue, 115.2);
  near(separated[1].accelValue, 96);
  assert.equal(round(separated[0].combinedScore), '102.04');
  assert.equal(round(separated[1].combinedScore), '89.98');

  const time = pkg.options[0];
  d.settings.couponsPerYuan = 20;
  const repriced = calculateOption(pkg, time, d.settings);
  near(repriced.priceYuan, 64);
  near(repriced.skinValue, 15);
  near(repriced.totalValue, 96 + 17.2 + 15);
  near(repriced.combinedScore, 128.2 / 64 / (37.3 / 15) * 100);
  const skinItem = time.items.find(item => item.type === 'skin');
  skinItem.quantity = 2;
  const pair = calculateOption(pkg, time, d.settings);
  near(pair.skinValue, 30);
  near(pair.totalValue - repriced.totalValue, 15);
  near(pair.accelValue, repriced.accelValue);
  near(pair.runeValue, repriced.runeValue);
  near(pair.speedScore, repriced.speedScore);
  assert.ok(pair.combinedScore > repriced.combinedScore);
});

test('黑商 220 点券的三本万能之书默认按英雄 6天9小时 与普通 12 天分别计价，清空后回待估', () => {
  const d = fresh();
  const blackMarket = () => rank(d, 'combinedScore', '黑商礼包');
  assert.deepEqual(blackMarket().rows.map(row => row.key), [
    'merchant-220/hero', 'merchant-187/time', merchant160 + '/fixed', 'merchant-220/normal'
  ]);
  assert.equal(blackMarket().pending.length, 0);
  const heroOpt = blackMarket().rows[0];
  const normalOpt = blackMarket().rows.find(row => row.key === 'merchant-220/normal');
  assert.equal(heroOpt.pkg.priceCoupons, 220);
  near(heroOpt.priceYuan, 22);
  assert.deepEqual(heroOpt.pkg.sharedItems, {goldRune:0, elixirRune:2, darkElixirRune:1});
  near(heroOpt.runeValue, 4.9);
  assert.deepEqual(heroOpt.option.items, [
    {type:'universalBook', quantity:3, target:'hero', savedMinutesPerBook:9180}
  ]);
  near(heroOpt.accelValue, 19.125);
  near(heroOpt.totalValue, 24.025);
  assert.equal(round(heroOpt.speedScore), '86.93');
  assert.equal(round(heroOpt.combinedScore), '87.83');
  assert.deepEqual(normalOpt.option.items, [
    {type:'universalBook', quantity:3, target:'normal', savedMinutesPerBook:17280}
  ]);
  near(normalOpt.accelValue, 18);
  near(normalOpt.totalValue, 22.9);
  assert.equal(round(normalOpt.speedScore), '81.82');
  assert.equal(round(normalOpt.combinedScore), '83.72');
  const book = heroOpt.option.items[0];
  book.target = null;
  assert.equal(blackMarket().pending.length, 1);
  book.target = 'normal';
  book.savedMinutesPerBook = null;
  assert.equal(blackMarket().pending.length, 1);
});

test('双周礼包使用统一默认的 6天9小时 英雄书与 12 天建筑书', () => {
  const d = fresh();
  const ranked = rank(d, 'combinedScore', '双周狂欢礼包');
  assert.deepEqual(ranked.rows.map(row => row.key), [
    biweekly180 + '/fixed', 'biweekly-450/hero', 'biweekly-450/hero-book', 'biweekly-980/time', 'biweekly-980/unknown-book'
  ]);
  const heroBooks = ranked.rows.find(row => row.key === 'biweekly-450/hero-book');
  assert.deepEqual(heroBooks.option.items, [
    {type:'heroBook', quantity:7, savedMinutesPerBook:9180}
  ]);
  const minutes = 7 * 9180;
  assert.equal(formatDuration(minutes), '44天15小时');
  near(heroBooks.accelValue, minutes / 1440);
  near(heroBooks.runeValue, 12.4);
  near(heroBooks.totalValue, 57.025);
  assert.equal(round(heroBooks.speedScore), '99.17');
  assert.equal(round(heroBooks.combinedScore), '101.92');
  assert.equal(ranked.pending.length, 0);
  const buildingBooks = ranked.rows.find(row => row.key === 'biweekly-980/unknown-book');
  assert.deepEqual(buildingBooks.option.items, [
    {type:'buildingBook', quantity:15, savedMinutesPerBook:17280}
  ]);
  near(buildingBooks.accelValue, 180 * 0.5);
  near(buildingBooks.runeValue, 24.3);
  near(buildingBooks.totalValue, 114.3);
  assert.equal(round(buildingBooks.speedScore), '91.84');
  assert.equal(round(buildingBooks.combinedScore), '93.81');
  buildingBooks.option.items[0].savedMinutesPerBook = 12.8 * 1440;
  const confirmed = calculateOption(buildingBooks.pkg, buildingBooks.option, d.settings);
  near(confirmed.accelValue, 96);
  near(confirmed.combinedScore, ranked.rows.find(row => row.key === 'biweekly-980/time').combinedScore);
  assert.equal(rank(d, 'combinedScore', '双周狂欢礼包').pending.length, 0);
});

test('按原始字段迁移黑商旧包，保留玩家修改、删除和同值的自定义估时', () => {
  const oldOption = {id:'fixed', label:'3本万能之书', items:[
    {type:'universalBook', quantity:3, target:null, savedMinutesPerBook:null}
  ]};
  const old = fresh();
  old.catalogRevision = 6;
  const merchant = packageById(old,'merchant-220');
  merchant.options = [oldOption];
  delete merchant.notes;
  const hero = packageById(old,'biweekly-450');
  hero.options[1].items[0].savedMinutesPerBook = 9936; // v6 默认是 9180，该值由玩家填写。
  hero.notes = '我试过 6.9 天，暂按这个时间';
  const read = data => globalThis.COCEngine.readSnapshot(JSON.stringify(data), defaults);
  const migrated = read(old);
  assert.equal(migrated.upgraded,true);
  assert.deepEqual(packageById(migrated.data,'merchant-220'),packageById(defaults,'merchant-220'));
  assert.deepEqual(packageById(migrated.data,'biweekly-450'),hero);
  assert.equal(read(migrated.data).upgraded,false);
  for (const change of [
    pkg => {pkg.options[0].items[0].quantity=4;},
    pkg => {pkg.options[0].label='我给女皇留的书';},
    pkg => {pkg.options[0].items[0].savedMinutesPerBook=600;},
    pkg => {pkg.priceCoupons=180;},
    pkg => {pkg.notes='我暂时不估值';}
  ]) {
    const edited = structuredClone(old);
    const pkg = packageById(edited,'merchant-220');
    change(pkg);
    assert.deepEqual(packageById(read(edited).data,'merchant-220'),pkg);
  }
  old.packages = old.packages.filter(pkg => pkg.id !== 'merchant-220');
  assert.equal(packageById(read(old).data,'merchant-220'),undefined);
});

test('目录 v10 给 v9 存档补齐新礼包，并保留估值与后续删除', () => {
  const old = fresh();
  old.catalogRevision = 9;
  old.dataAsOf = '2026-11-30';
  old.packages = old.packages.filter(pkg => pkg.id !== merchant160 && pkg.id !== biweekly180);
  old.settings.goldRuneYuan = 3.5;
  const read = data => globalThis.COCEngine.readSnapshot(JSON.stringify(data), defaults);
  const {data, upgraded} = read(old);
  assert.equal(upgraded, true);
  assert.equal(data.catalogRevision, defaults.catalogRevision);
  assert.equal(data.dataAsOf, defaults.dataAsOf);
  assert.deepEqual(data.settings, old.settings);
  assert.equal(data.packages.length, defaults.packages.length);
  for (const id of [merchant160, biweekly180]) assert.deepEqual(packageById(data, id), packageById(defaults, id));
  assert.deepEqual(read(data), {data, upgraded:false});
  data.packages = data.packages.filter(pkg => pkg.id !== merchant160);
  assert.deepEqual(read(data), {data, upgraded:false});
});

test('目录 v10 保留同 ID 改价、异 ID 同内容手录与同价不同内容的礼包', () => {
  const old = fresh();
  old.catalogRevision = 9;
  packageById(old, merchant160).priceCoupons = 170;
  const manual = packageById(old, biweekly180);
  manual.id = 'my-biweekly';
  manual.name = '我的双周礼包';
  manual.options[0].id = 'custom';
  manual.options[0].label = '我的组合';
  manual.options[0].items.reverse();
  const read = () => globalThis.COCEngine.readSnapshot(JSON.stringify(old), defaults).data;
  assert.deepEqual(read().packages, old.packages);
  manual.options[0].items.find(item => item.type === 'strongBuilderPotion').quantity = 4;
  const migrated = read();
  assert.equal(migrated.packages.length, old.packages.length + 1);
  assert.deepEqual(packageById(migrated, biweekly180), packageById(defaults, biweekly180));
  assert.deepEqual(packageById(migrated, manual.id), manual);
  assert.equal(packageById(migrated, merchant160).priceCoupons, 170);
});

test('元旦三选一按实物计价，双表同分合并，两种书用途分开，符石不会重复计入', () => {
  const d = fresh();
  const {watchBookChoice} = globalThis.COCEngine;
  for (const [id, price, runes, days, heroHours, quantity] of [
    [newYear300, 300, [2, 2, 3], 53, 26 * 24 + 12, 4],
    [newYear680, 680, [4, 6, 4], 126, 63 * 24, 10]
  ]) {
    const pkg = packageById(d, id);
    assert.equal(pkg.name, '元旦礼包');
    assert.equal(pkg.priceCoupons, price);
    const [goldRune, elixirRune, darkElixirRune] = runes;
    assert.deepEqual(pkg.sharedItems, {goldRune, elixirRune, darkElixirRune});
    assert.deepEqual(watchBookChoice(pkg.options), {
      timeMinutes: days * 1440, heroMinutes: heroHours * 60, books: quantity
    });
    const rows = rank(d, 'combinedScore', '主题礼包').rows.filter(r => r.pkg.id === id);
    assert.equal(rows.length, 3);
    const watch = rows.find(r => r.options.length === 2);
    near(watch.speedScore, days / (price / 10 * 2) * 100);
    for (const row of rows) {
      near(row.runeValue, (goldRune + elixirRune) * 1.2 + darkElixirRune * 2.5);
      near(row.totalValue, row.runeValue + row.accelValue);
    }
    for (const row of rows.filter(r => r !== watch)) {
      const book = row.option.items[0];
      assert.equal(book.target, row.option.id === 'hero-book' ? 'hero' : 'normal');
      near(row.accelValue, quantity * (book.target === 'hero' ? 6 + 9/24 : 12 * 0.5));
    }
  }
  d.settings.darkElixirRuneYuan = 0;
  d.settings.heroWatchYuanPerDay = 1.2;
  const changed = rank(d, 'speedScore', '主题礼包').rows.filter(r => r.pkg.id === newYear300);
  assert.equal(changed.length, 4);
  near(changed[0].accelValue, 26.5 * 1.2);
  near(changed[0].runeValue, 4.8);
  near(changed.find(r => r.option.id === 'time').speedScore, 53 / 60 * 100);
});

test('目录 v11 给旧存档各补一档元旦礼包，保留用户改动、手录三选一与后续删除', () => {
  const old = fresh();
  old.catalogRevision = 10;
  old.dataAsOf = '2026-12-05';
  old.settings.goldRuneYuan = 2.7;
  old.packages = old.packages.filter(pkg => ![newYear300, newYear680, merchant160].includes(pkg.id));
  const read = snapshot => globalThis.COCEngine.readSnapshot(JSON.stringify(snapshot), defaults);
  const {data, upgraded} = read(old);
  assert.equal(upgraded, true);
  assert.equal(data.catalogRevision, 11);
  assert.equal(data.dataAsOf, '2027-01-01');
  assert.deepEqual(data.settings, old.settings);
  assert.deepEqual(data.packages, [...old.packages, packageById(defaults, newYear300), packageById(defaults, newYear680)]);
  data.packages.pop();
  assert.deepEqual(read(data), {data, upgraded:false});

  const manual = structuredClone(packageById(defaults, newYear300));
  manual.id = 'my-holiday';
  manual.name = '我的元旦礼包';
  manual.options.pop();
  manual.options.reverse();
  manual.options[0].items[0].savedMinutesPerBook = 11 * 1440;
  const edited = structuredClone(packageById(defaults, newYear680));
  edited.priceCoupons = 650;
  old.packages.push(manual, edited);
  assert.deepEqual(read(old).data.packages, old.packages);
  manual.options[1].items[0].minutes -= 60;
  assert.deepEqual(read(old).data.packages, [...old.packages, packageById(defaults, newYear300)]);
});

test('已试用新版的玩家保留自定义备注，旧版官方英雄时长说明得到更正', () => {
  const d = fresh();
  d.catalogRevision = 8;
  const pkg = packageById(d,'biweekly-450');
  pkg.notes = '英雄之书默认按每本 6天9小时（8天英雄经 20% 黄金令牌减免）估算，可在编辑礼包中改为实际剩余时间。';
  const read = () => globalThis.COCEngine.readSnapshot(JSON.stringify(d),defaults).data;
  assert.deepEqual(packageById(read(),'biweekly-450'),packageById(defaults,'biweekly-450'));
  d.catalogRevision = 7;
  pkg.options[1].items[0].savedMinutesPerBook=9936;
  pkg.notes='我个人按 6.9 天试算';
  const m = packageById(d,'merchant-220');
  m.options[0].items[0].savedMinutesPerBook=9936;
  m.notes='这里记过6.9天的历史价格';
  const after = read();
  assert.equal(packageById(after,'biweekly-450').options[1].items[0].savedMinutesPerBook,9180);
  assert.equal(packageById(after,'biweekly-450').notes,pkg.notes);
  assert.equal(packageById(after,'merchant-220').options[0].items[0].savedMinutesPerBook,9180);
  assert.equal(packageById(after,'merchant-220').notes,m.notes);
});

test('旧数据或用户清空每本时间时，书保留在待估价区', () => {
  const d = fresh();
  delete d.catalogRevision;
  d.packages = d.packages.filter(pkg => !['merchant-220', 'titan-1280', merchant160, biweekly180, newYear300, newYear680].includes(pkg.id));
  const building = packageById(d, 'biweekly-980').options[1].items[0];
  building.type = 'unknownBook';
  building.savedMinutesPerBook = null;
  const hero = packageById(d, 'biweekly-450').options[1].items[0];
  hero.savedMinutesPerBook = null;
  validateData(d);
  let result = rank(d);
  assert.deepEqual([result.rows.length, result.pending.length], [10, 2]);
  building.type = 'buildingBook';
  result = rank(d);
  assert.equal(result.pending.length, 2);
  for (const row of result.pending) {
    assert.equal(row.speedScore, null);
    assert.equal(row.combinedScore, null);
    assert.equal(row.totalValue, null);
  }
});

test('未知书不进榜，确认时间、类型或万能书用途后按实际值纳入', () => {
  const d=fresh();
  const pkg=packageById(d,'biweekly-980');
  const option=pkg.options[1], book=option.items[0];
  book.type='unknownBook';
  book.savedMinutesPerBook=6.4*1440;
  assert.equal(calculateOption(pkg,option,d.settings).pending,true);
  book.type='universalBook';
  assert.equal(calculateOption(pkg,option,d.settings).pending,true);
  book.target='hero';
  let row=calculateOption(pkg,option,d.settings);
  near(row.accelValue,96);
  near(row.totalValue,120.3);
  book.target='normal';
  near(calculateOption(pkg,option,d.settings).accelValue,48);
  for(const type of ['buildingBook','fightingBook','spellBook']) {
    book.type=type;
    near(calculateOption(pkg,option,d.settings).accelValue,48);
  }
  const hero=packageById(d,'biweekly-450');
  hero.options[1].items[0].savedMinutesPerBook=7*1440;
  assert.equal(calculateOption(hero,hero.options[1],d.settings).accelValue,49);
  assert.equal(rank(d, 'combinedScore', '双周狂欢礼包').pending.length, 0);
  hero.options[1].items[0].savedMinutesPerBook=0;
  row=calculateOption(hero,hero.options[1],d.settings);
  assert.equal(row.pending,false);
  assert.equal(row.accelValue,0);
});

test('估值、两套基准、工人数和售价覆盖均可变，零工人和无符石估值有效', () => {
  const d=fresh(),s=d.settings,pkg=packageById(d,'monthly-60');
  s.activeBuilders=0;
  let row=calculateOption(pkg,pkg.options[0],s);
  near(row.accelValue,0.625);
  s.normalWatchYuanPerDay=1;
  s.goldRuneYuan=s.elixirRuneYuan=s.darkElixirRuneYuan=0;
  s.couponsPerYuan=20;
  s.speedBenchmark.priceYuan=2;
  s.combinedBenchmark.priceCoupons=400;
  assert.equal(validateSettings(s),s);
  const bench=getBenchmark(s);
  near(bench.speedRatio,1);
  near(bench.combinedRatio,60/20);
  assert.equal(bench.heroEquivalent,false);
  row=calculateOption(pkg,pkg.options[0],s);
  near(row.priceYuan,3);
  near(row.speedScore,(1.25/3)*100);
  pkg.priceYuanOverride=2;
  row=calculateOption(pkg,pkg.options[0],s);
  near(row.priceYuan,2);
  near(row.combinedScore,(1.25/2)/3*100);
});

test('损坏数据、重复 ID、无效分母与数值均被拒绝，校验不改动输入', () => {
  const cases=[
    d=>d.schemaVersion=2,d=>d.dataAsOf='2026-02-30',d=>d.packages[0].priceCoupons=0,
    d=>d.packages[0].priceYuanOverride=-2,d=>d.settings.couponsPerYuan=NaN,
    d=>d.settings.normalWatchYuanPerDay=0,d=>d.settings.combinedBenchmark={priceCoupons:300,normalWatchMinutes:0,goldRune:0,elixirRune:0,darkElixirRune:0},
    d=>d.settings.speedBenchmark.priceYuan=0,d=>d.settings.speedBenchmark.normalWatchMinutes=0,
    d=>d.settings.activeBuilders=8,d=>d.settings.activeBuilders=2.5,
    d=>d.settings.builderPotion.speedMultiplier=0.5,d=>d.settings.builderPotion.durationMinutes=-1,
    d=>d.settings.heroWatchYuanPerDay=Infinity,d=>d.packages[1].id=d.packages[0].id,
    d=>d.packages[1].options[1].id=d.packages[1].options[0].id,
    d=>d.packages[0].options=[],d=>d.packages[0].sharedItems.goldRune=-1,
    d=>d.packages[0].options[0].items[0].quantity=0.5,d=>d.packages[1].options[0].items[0].minutes=-3,
    d=>d.settings.couponsPerYuan=Number.MIN_VALUE,d=>d.packages[0].category='测试'
  ];
  for(const mutate of cases) {
    const d=fresh();
    mutate(d);
    assert.throws(()=>validateData(d),Error);
  }
  const d=fresh(), snapshot=structuredClone(d);
  validateData(d);
  rank(d);
  assert.deepEqual(d,snapshot);
});

test('国服铸造令牌按三种矿石各自的单位折算，4,500 分奖励不重复累加', () => {
  require('../data/upcoming.js');
  const offer = globalThis.COCUpcomingCatalog.forgeOffer;
  assert.equal(offer.points, 4500);
  assert.deepEqual(offer.upgrade, {CommonOre: 19460, RareOre: 870, EpicOre: 55});
  assert.deepEqual(offer.total, {CommonOre: 33960, RareOre: 1620, EpicOre: 200});
  const prices = {CommonOre: 2, RareOre: 3, EpicOre: 4};
  const estimate = globalThis.COCEngine.estimateForge;
  const value = estimate(offer, prices, 10);
  near(value.total, 196.52);
  near(value.upgrade, 87.02);
  near(value.totalYuan, 19.652);
  near(value.upgradeYuan, 8.702);
  const onlyEpic = estimate(offer, {CommonOre: 0, RareOre: 0, EpicOre: 1.5}, 5);
  near(onlyEpic.totalYuan, 6);
  near(onlyEpic.upgradeYuan, 1.65);
  for (const invalid of [-1, NaN, Infinity, undefined]) {
    assert.throws(() => estimate(offer, {...prices, CommonOre: invalid}, 10));
  }
  assert.throws(() => estimate(offer, prices, 0));
  assert.throws(() => estimate({...offer, total: {...offer.total, RareOre: 869}}, prices, 10));
});
