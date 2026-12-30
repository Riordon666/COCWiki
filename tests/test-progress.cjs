'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {calculate,parse,advanceSnapshot,priceLevel} = require('../src/progress/progress-engine.js');
const D = 86400;
const level = (level,seconds,costs={},th=1,stats={}) => ({level,seconds,costs,th,stats});
const entity = (id,key,category,levels,more={}) => ({id,key,name:key,category,village:'home',levels,...more});
const home = entity(1000001,'Town Hall','building',[level(1,0),level(2,0,{},2),level(3,0,{},3)]);
const cannon = entity(2,'塔','building',[level(1,60,{Gold:51}),level(2,120,{Gold:80},2),level(3,300,{Gold:101},3)]);
const wall = entity(3,'墙','wall',[level(1,0,{Gold:10}),{...level(2,0,{Gold:40},2),altResource:'Elixir'}]);
const hero = entity(4,'英雄','hero',[level(1,0),level(2,10*D,{DarkElixir:600})]);
const unit = entity(5,'兵种','unit',[level(1,0),level(2,3*D,{Elixir:1000}),level(3,4*D,{Elixir:1500},3)]);
const squad = entity(6,'未解锁小队','squad',[level(1,0,{},2),level(2,2*D,{Elixir:800},3)]);
const equip = entity(7,'装备','equipment',[level(1,0),level(2,0,{CommonOre:50,RareOre:7})]);
const builder = entity(8,'BuilderApprentice','helper',[level(1,0,{Diamonds:50},1,{BoostMultiplier:2,BoostTimeSeconds:3600})]);
const researcher = entity(9,'ResearchApprentice','helper',[level(1,0,{},1,{BoostMultiplier:4,BoostTimeSeconds:3600})]);
const fixture = (entities,homeQuota={},more={})=>({entities:[home,...entities],meta:{maxTownHall:3,quotas:{home:homeQuota},...more}});
const base = extras=>({timestamp:1700000000,buildings:[{data:home.id,lvl:2}],...extras});
const byGroup=(rep,category,village='home')=>rep.groups.find(g=>g.category===category && g.village===village);

test('粘贴村庄的校验、倒计时零与未知实体覆盖口径',()=>{
  assert.throws(()=>parse('{bad'),/JSON/);
  assert.throws(()=>parse({units:[]}),/buildings/);
  assert.throws(()=>parse(base({units:[{data:5,lvl:2,cnt:0}]})),/数量/);
  assert.throws(()=>parse(base({units:[{data:5,lvl:2,timer:-1}]})),/剩余秒数/);
  assert.throws(()=>calculate(base({buildings:[{data:2,lvl:1}]}),fixture([cannon])),/大本营/);
  assert.throws(()=>calculate(base(),fixture([]),{inventory:{Gold:-1}}),/库存/);
  const village=base({units:[{data:5,lvl:1,timer:0},{data:12345,lvl:2}]});
  const input=JSON.stringify(village);
  const result=calculate(input,fixture([unit]));
  assert.equal(input,JSON.stringify(village)); assert.equal(result.queue[0].seconds,0);
  assert.equal(result.queue[0].finishAt,village.timestamp);
  assert.equal(result.coverage.records,3); assert.equal(result.coverage.matchedRecords,2);
  assert.equal(result.warnings.some(w=>w.includes('12345')),true);
});

test('排队中的级别用快照 timer，折扣只应用到未来升级；未填库存不输出缺口',()=>{
  const village=base({buildings:[{data:home.id,lvl:2},{data:2,lvl:1,timer:47,helper_recurrent:true}]});
  const catalog=fixture([cannon]);
  const current=calculate(village,catalog,{discount:20});
  const row=current.rows.find(r=>r.id===2);
  assert.equal(row.targetLevel,2);assert.equal(row.seconds,47);assert.deepEqual(row.costs,{});
  assert.equal(current.queue[0].helperRecurrent,true);assert.equal(current.queue[0].finishAt,village.timestamp+47);
  assert.deepEqual(current.deficits,{});
  const max=calculate(village,catalog,{target:'max',discount:20,inventory:{Gold:10}});
  assert.equal(max.rows.find(r=>r.id===2).seconds,47+240);
  assert.equal(max.costs.Gold,81);assert.equal(max.deficits.Gold,71);
  assert.equal(max.bookSuggestions.building.seconds,47);
});

test('配额逐列向前继承，尊重显式零；合成按首级/触发等级重复计素材，守住改装两输入',()=>{
  const combined=entity(12,'合成塔','building',[level(1,12),level(2,13)],{merge:[
    {id:2,level:2,gear:1,atLevel:1},{id:2,level:2,gear:0,atLevel:1}
  ]});
  const thMerge={...home,merge:[{id:3,level:1,gear:0,atLevel:3}]};
  const catalog={entities:[thMerge,cannon,wall,combined],meta:{maxTownHall:3,quotas:{home:{1:{2:2,3:1},2:{12:1},3:{12:1}}}}};
  const input=base({buildings:[{data:home.id,lvl:2},{data:12,lvl:2}]});
  const a=calculate(input,catalog);
  assert.equal(a.consumed[2],2);assert.equal(a.consumed[3],undefined);
  assert.equal(a.rows.filter(r=>r.id===2 && r.missing).length,0);
  assert.equal(a.rows.find(r=>r.id===3).count,1);
  input.buildings[0].timer=60;
  const b=calculate(input,catalog,{target:'max'});assert.equal(b.consumed[3],1);
  assert.equal(b.rows.some(r=>r.id===3),false);
  const cap0=fixture([cannon],{1:{2:4},2:{2:0}});
  assert.equal(calculate(base(),cap0).rows.some(r=>r.id===2),false);
});

test('缺建数量、墙的二选一支付、已解锁与未解锁小队独立统计',()=>{
  const catalog=fixture([wall,unit,squad],{2:{3:3}});
  const input=base({buildings:[{data:home.id,lvl:2},{data:3,lvl:1,cnt:2}],units:[{data:5,lvl:1}]});
  const a=calculate(input,catalog,{target:'max'});
  assert.equal(byGroup(a,'wall').missingCount,1);assert.equal(byGroup(a,'wall').count,3);
  assert.deepEqual(byGroup(a,'wall').costs,{Gold:130});assert.equal(byGroup(a,'wall').seconds,0);
  assert.equal(byGroup(a,'squad').lockedSeconds,2*D);assert.equal(byGroup(a,'squad').unlockedSeconds,0);
  assert.equal(a.researchSeconds,9*D);
});

test('装备矿石、帮手宝石不受令牌折扣；工人/研究帮手独立建模，书建议排除未解锁',()=>{
  const catalog=fixture([hero,unit,squad,equip,builder,researcher]);
  const input=base({heroes:[{data:4,lvl:1}],units:[{data:5,lvl:1}],equipment:[{data:7,lvl:1}],
    helpers:[{data:8,lvl:1},{data:9,lvl:1}]});
  const a=calculate(input,catalog,{discount:20,helpers:true,inventory:{CommonOre:40}});
  assert.equal(a.costs.CommonOre,50); assert.equal(a.deficits.CommonOre,10); assert.equal(a.costs.DarkElixir,480);
  assert.equal(a.helpers.builderSecondsPerDay,7200);assert.equal(a.helpers.researchSecondsPerDay,14400);
  assert.equal(a.builderDays,8*D/(6*D+7200));assert.equal(a.researchDays,2.4*D/(D+14400));
  const seven=calculate(input,catalog,{discount:20,builders:7,helpers:true});
  assert.equal(seven.builderDays,8*D/(7*D+7200));
  assert.throws(()=>calculate(input,catalog,{builders:8}),/1–7/);
  assert.deepEqual(priceLevel(builder,builder.levels[0],20).costs,{Diamonds:50});
  assert.equal(a.bookSuggestions.hero.seconds,8*D);assert.equal(a.bookSuggestions.fighting.id,5);
});

test('周期模块与充能、跨村资源隔离，夜世界保留实际起始等级',()=>{
  const b={...cannon,supercharge:[{...level(1,2*D,{Gold:300}),requiresLevel:2}]};
  const seasonal=entity(1000097,'精工','seasonal',[]);
  const type=entity(152000011,'类型','seasonalType',[]);
  const module=entity(151000033,'模块','seasonalModule',[level(1,0),level(2,D,{Gold:70})]);
  const bh=entity(1000034,'BB Builder Hall','building',[level(1,0),level(2,0,{},2)],{village:'builder'});
  const helicopter=entity(14,'直升机','hero',[level(15,0),level(16,D,{Elixir2:100},2)],{village:'builder'});
  const input=base({buildings:[{data:home.id,lvl:2},{data:2,lvl:2},{data:1000097,types:[{data:type.id,modules:[{data:module.id,lvl:1}]}]}],
    buildings2:[{data:bh.id,lvl:2}],heroes2:[{data:14,lvl:15}]});
  const a=calculate(input,fixture([b,seasonal,type,module,bh,helicopter]));
  assert.equal(byGroup(a,'supercharge').seconds,2*D);assert.equal(byGroup(a,'seasonalModule').seconds,D);
  assert.equal(byGroup(a,'hero','builder').seconds,D);assert.deepEqual(a.costs,{});assert.equal(a.builderSeconds,0);
  assert.equal(a.rows.find(r=>r.id===14).targetLevel,16);
});


test('以当下导出的生产设施判定书推荐，在建项目采用实际剩余时间',()=>{
  const lab=entity(18,'实验室','building',[level(1,0),level(2,D,{},2)]);
  const locked={...unit,levels:[unit.levels[0],{...unit.levels[1],requires:[{id:18,level:2}]}]};
  const data=base({buildings:[{data:home.id,lvl:2},{data:18,lvl:1,timer:30}],units:[{data:5,lvl:1}]});
  const c=fixture([lab,locked]);
  assert.equal(calculate(data,c).bookSuggestions.fighting,null);
  data.units[0].timer=500;
  assert.equal(calculate(data,c).bookSuggestions.fighting.seconds,500);
  delete data.units[0].timer; data.buildings[1]={data:18,lvl:2};
  assert.equal(calculate(data,c).bookSuggestions.fighting.seconds,3*D);
});

test('超过当前本的活动队列、已确认充能、无法判断的计时器及精工容器',()=>{
  const charging={...cannon,supercharge:[
    {...level(1,2*D,{Gold:300},2),requiresLevel:2},
    {...level(2,3*D,{Gold:600},2),requiresLevel:2}
  ]};
  const section=entity(1000097,'精工','seasonal',[level(1,0)]);
  const input=base({buildings:[{data:home.id,lvl:2,timer:20},{data:2,lvl:2,supercharge:1,timer:70},{data:1000097,types:[]}]});
  const c=fixture([charging,section]);
  const current=calculate(input,c);
  assert.equal(current.queue.find(q=>q.id===home.id).nextLevel,3);
  assert.equal(current.queue.find(q=>q.id===2).category,'supercharge');
  assert.equal(current.queue.find(q=>q.id===2).baseLevel,2);
  assert.equal(byGroup(current,'supercharge').seconds,70);assert.deepEqual(byGroup(current,'supercharge').costs,{});
  assert.equal(current.builderSeconds,0);assert.equal(byGroup(current,'seasonal').progress,null);
  assert.equal(current.rows.find(r=>r.id===1000097).complete,true);
  assert.equal(calculate(input,c,{target:'max'}).rows.find(r=>r.id===2 && r.category==='building').seconds,300);
  const early=base({buildings:[{data:home.id,lvl:2},{data:2,lvl:1}]});
  assert.equal(byGroup(calculate(early,c),'supercharge').lockedSeconds,5*D);
  delete input.buildings[1].supercharge;
  const pending=calculate(input,c);
  assert.equal(pending.queue.find(q=>q.id===2).category,'pending');assert.equal(pending.queue.find(q=>q.id===2).nextLevel,null);
  assert.ok(pending.warnings.length);
});

test('分座造价对已建和缺建营地分配正确序号',()=>{
  const camp=entity(11,'营地','building',[level(1,100,{Gold:10})],{instanceBuilds:[
    {...level(1,100,{Gold:10}),number:1},{...level(1,500,{Gold:100}),number:2},
    {...level(1,1000,{Gold:700}),number:3}
  ]});
  const input=base({buildings:[{data:home.id,lvl:2},{data:11,lvl:1,cnt:2}]});
  const a=calculate(input,fixture([camp],{1:{11:3}}));
  assert.equal(a.builderSeconds,1000);assert.deepEqual(a.costs,{Gold:700});assert.equal(a.totalCosts.Gold,810);
  assert.equal(a.rows.find(r=>r.id===11 && r.missing).instanceNumber,3);
});

// Hand-built partial village with two ongoing upgrades and two pieces of equipment.
const syntheticVillage = require('./fixtures/synthetic-th19.json');
for (const name of ['meta', 'buildings', 'lab', 'heroes']) require('../data/' + name + '.js');
const officialCatalog = globalThis.COCCatalog;

test('国服目录：合成 19 本村庄的合并材料、在建费用、墙和小队分别计数', () => {
  const report = calculate(syntheticVillage, officialCatalog);
  assert.equal(report.townHall, 19);
  assert.equal(report.coverage.records, 11);
  assert.equal(report.coverage.matchedRecords, 11);
  assert.equal(report.coverage.unique, 10);
  assert.equal(report.coverage.matchedUnique, 10);

  // 一座跳弹加农炮消耗两座加农炮，一座复合机械塔再消耗加农炮、箭塔各一座。
  assert.equal(report.consumed[1000008], 3);
  assert.equal(report.consumed[1000009], 1);
  const missingCannons = report.rows.find(row => row.id === 1000008 && row.missing);
  assert.equal(missingCannons.count, 4);

  assert.deepEqual(report.queue.map(({ category, seconds }) => [category, seconds]), [
    ['trap', 900],
    ['squad', 2700]
  ]);
  for (const upgrade of report.queue) {
    const row = report.rows.find(row => row.id === upgrade.id && !row.missing);
    assert.equal(row.seconds, upgrade.seconds);
    assert.deepEqual(row.costs, {});
  }

  const walls = byGroup(report, 'wall');
  assert.equal(walls.count, 350);
  assert.equal(walls.completeCount, 5);
  assert.deepEqual(walls.costs, { Gold: 345 * 10_000_000 });
  const squads = byGroup(report, 'squad');
  assert.equal(squads.count, 12);
  assert.equal(squads.missingCount, 11);
  assert.equal(squads.unlockedSeconds, 2700);
  assert.ok(squads.lockedSeconds > 0);
});

test('国服目录：普通与传奇装备最后一级的三色矿石按完整上限累计', () => {
  const report = calculate(syntheticVillage, officialCatalog, { discount: 20 });
  const equipment = byGroup(report, 'equipment');
  const axe = report.rows.find(row => row.id === 106000063);
  const moustache = report.rows.find(row => row.id === 106000011);

  assert.equal(equipment.count, 44);
  assert.deepEqual(equipment.totalCosts, { CommonOre: 1799140, RareOre: 121860, EpicOre: 9825 });
  assert.equal(axe.targetLevel, 33);
  assert.deepEqual(axe.costs, { CommonOre: 16200, RareOre: 1550, EpicOre: 275 });
  assert.equal(moustache.targetLevel, 18);
  assert.deepEqual(moustache.costs, { CommonOre: 2700, RareOre: 600 });
  assert.deepEqual(report.deficits, {});
});

test('预埋装备不增加矿石需求，旧村庄一级占位仍能识别，真实升级记录仍可计算', () => {
  const id = 106000062;
  const brooch = officialCatalog.entities.find(e => e.id === id);
  assert.equal(brooch.previewOnly, true);
  const report = lvl => calculate({ ...syntheticVillage, equipment: [...syntheticVillage.equipment, {data: id, lvl}] }, officialCatalog);
  const absent = calculate(syntheticVillage, officialCatalog);
  const placeholder = report(1);
  assert.equal(placeholder.coverage.matchedRecords, absent.coverage.matchedRecords + 1);
  for (const result of [absent, placeholder]) assert.ok(!result.rows.some(row => row.id === id));
  assert.deepEqual(byGroup(placeholder, 'equipment'), byGroup(absent, 'equipment'));
  const upgraded = report(2).rows.find(row => row.id === id);
  assert.equal(upgraded.level, 2);
  assert.deepEqual(upgraded.costs, { CommonOre: 55940, RareOre: 3550, EpicOre: 430 });
});

test('黄金令牌四档下三色矿石成本、库存缺口及分享进度一致，建筑和研究仍享减免', () => {
  const inventory = { CommonOre: 1250, RareOre: 200, EpicOre: 80 };
  const full = calculate(syntheticVillage, officialCatalog, { discount: 0, inventory });
  const equipment = byGroup(full, 'equipment');
  for (const discount of [10, 15, 20]) {
    const report = calculate(syntheticVillage, officialCatalog, { discount, inventory });
    const group = byGroup(report, 'equipment');
    assert.deepEqual(group.totalCosts, equipment.totalCosts);
    assert.deepEqual(group.costs, equipment.costs);
    assert.equal(group.progress, equipment.progress);
    for (const ore of Object.keys(inventory)) {
      assert.equal(report.costs[ore], full.costs[ore]);
      assert.equal(report.deficits[ore], Math.max(0, full.costs[ore] - inventory[ore]));
    }
    assert.ok(report.builderSeconds < full.builderSeconds);
    assert.ok(report.researchSeconds < full.researchSeconds);
  }
});

test('国服 18 本开放铁匠铺 11 级与战斧 31–33 级，战斧每一级使用前一行的矿石费用', () => {
  const atHall = lvl => calculate({
    buildings: [{ data: 1000001, lvl }, { data: 1000070, lvl: 10 }],
    equipment: [{ data: 106000063, lvl: 30 }]
  }, officialCatalog);
  const row = (report, id) => report.rows.find(item => item.id === id);
  const lower = atHall(17);
  assert.equal(row(lower, 1000070).targetLevel, 10);
  assert.equal(row(lower, 106000063).targetLevel, 30);
  assert.equal(lower.bookSuggestions.building, null);
  const higher = atHall(18);
  assert.equal(row(higher, 1000070).targetLevel, 11);
  assert.equal(row(higher, 1000070).seconds, 15.5 * D);
  assert.deepEqual(higher.bookSuggestions.building, {
    id: 1000070, name: '铁匠铺', level: 10, nextLevel: 11, active: false, seconds: 15.5 * D
  });
  assert.equal(officialCatalog.entities.find(e => e.id === 1000070).planningFromLevel, undefined);
  assert.deepEqual(row(higher, 1000070).costs, { Elixir: 31000000 });
  const axe = officialCatalog.entities.find(e => e.id === 106000063);
  assert.equal(axe.planningFromLevel, undefined);
  assert.ok(axe.levels.slice(-3).every(l => l.requires.some(req => req.id === 1000070 && req.level === 11)));
  const ores = {};
  for (const level of axe.levels.slice(0, 15)) {
    for (const [key, value] of Object.entries(level.costs)) ores[key] = (ores[key] ?? 0) + value;
  }
  assert.deepEqual(ores, { CommonOre: 19460, RareOre: 870, EpicOre: 55 });
  assert.deepEqual(axe.levels.slice(-3).map(l => l.costs), [
    { CommonOre: 4000 }, { CommonOre: 4100 }, { CommonOre: 4200, RareOre: 790, EpicOre: 140 }
  ]);
  assert.equal(row(higher, 106000063).targetLevel, 33);
  assert.deepEqual(row(higher, 106000063).costs, { CommonOre: 12300, RareOre: 790, EpicOre: 140 });
});

test('投石炮取消超充，不再创建缺建或旧存档的充能行，实时推演保留普通建造', () => {
  const id = 1000067;
  const scatter = officialCatalog.entities.find(e => e.id === id);
  assert.equal(scatter.supercharge, undefined);
  const village = (...defenses) => base({ buildings: [{ data: home.id, lvl: 18 }, ...defenses] });
  const regular = { data: id, lvl: 6, supercharge: 0, timer: 20 };
  const noCharge = report => assert.equal(report.rows.some(r => r.id === id && r.category === 'supercharge'), false);
  noCharge(calculate(village(), officialCatalog));
  const plain = calculate(village(regular, { data: id, lvl: 7 }), officialCatalog);
  for (const tier of [0, 1, 2]) {
    const old = village(regular, { data: id, lvl: 7, supercharge: tier, ...(tier < 2 ? { timer: 10 } : {}) });
    const report = calculate(old, officialCatalog);
    noCharge(report);
    assert.deepEqual(report.queue, plain.queue);
    assert.equal(report.queue[0].category, 'building');
    assert.equal(report.queue[0].nextLevel, 7);
    assert.deepEqual(report.groups, plain.groups);
    assert.deepEqual(report.costs, plain.costs);
    assert.deepEqual(report.rows.find(row => row.id === id && row.level === 6).costs, {});
    assert.ok(report.warnings.some(s => s.includes('投石炮已取消超级充能')));
    for (const elapsed of [0, 5, 20]) {
      const live = advanceSnapshot(old, old.timestamp + elapsed, officialCatalog);
      assert.equal(live.activeRemaining, elapsed < 20 ? 1 : 0);
      assert.deepEqual(live.completed.map(c => c.category), elapsed < 20 ? [] : ['building']);
      const result = calculate(live.data, officialCatalog);
      noCharge(result);
      assert.equal(result.queue.length, elapsed < 20 ? 1 : 0);
    }
    assert.equal(old.buildings[2].timer, tier < 2 ? 10 : undefined);
  }
});

test('缺少导出列表只给已知小计，显式空列表才生成可用但未解锁项目',()=>{
  const c=fixture([unit,hero]);
  const partial=calculate(base(),c);
  assert.ok(partial.coverage.missingSections.includes('units'));
  assert.deepEqual(partial.missingSections,partial.coverage.missingSections);
  assert.ok(partial.warnings.some(note=>note.includes('缺少以下列表') && note.includes('units')));
  assert.equal(byGroup(partial,'unit'),undefined);assert.equal(byGroup(partial,'hero'),undefined);
  const empty=calculate(base({units:[],heroes:[]}),c);
  assert.ok(!empty.missingSections.includes('units'));assert.ok(!empty.missingSections.includes('heroes'));
  assert.equal(byGroup(empty,'unit').missingCount,1);assert.equal(byGroup(empty,'hero').missingCount,1);
  assert.equal(empty.researchSeconds,3*D);
});

test('实时推演 advanceSnapshot：递减在建倒计时、自动完工普通/超充/精工模块并保持原快照不可变', () => {
  const charging = { ...cannon, supercharge: [
    { ...level(1, 2 * D, { Gold: 300 }, 2), requiresLevel: 2 },
    { ...level(2, 3 * D, { Gold: 600 }, 2), requiresLevel: 2 }
  ]};
  const seasonal = entity(1000097, '精工', 'seasonal', []);
  const sType = entity(152000011, '类型', 'seasonalType', []);
  const sMod = entity(151000033, '模块', 'seasonalModule', [level(1, 0), level(2, D, { Gold: 70 })]);
  const c = fixture([charging, unit, seasonal, sType, sMod]);
  const snap = base({
    buildings: [
      { data: home.id, lvl: 2 },
      { data: 2, lvl: 1, timer: 100 },
      { data: 2, lvl: 2, supercharge: 1, timer: 500 },
      { data: 1000097, types: [{ data: sType.id, modules: [{ data: sMod.id, lvl: 1, timer: 200 }] }] }
    ],
    units: [{ data: 5, lvl: 1, timer: 1000 }]
  });
  const frozenBefore = JSON.stringify(snap);

  // Clock skew / no elapsed time -> no-op
  const noop = advanceSnapshot(snap, snap.timestamp - 50, c);
  assert.equal(noop.elapsedSeconds, 0);
  assert.deepEqual(noop.completed, []);

  // After 300s: cannon lvl1->2 (100s) & seasonalModule lvl1->2 (200s) complete; supercharge (200s left) & unit (700s left) remain
  const mid = advanceSnapshot(snap, snap.timestamp + 300, c);
  assert.equal(JSON.stringify(snap), frozenBefore);
  assert.equal(mid.elapsedSeconds, 300);
  assert.equal(mid.completed.length, 2);
  assert.equal(mid.completed[0].id, 2);
  assert.equal(mid.completed[0].fromLevel, 1);
  assert.equal(mid.completed[0].toLevel, 2);
  assert.equal(mid.completed[1].id, sMod.id);
  assert.equal(mid.completed[1].toLevel, 2);
  assert.equal(mid.activeRemaining, 2);
  const midRep = calculate(mid.data, c);
  assert.equal(midRep.queue.length, 2);
  // Wall-clock finishAt stays identical to export timestamp + original timer!
  assert.equal(midRep.queue.find(q => q.id === 2).finishAt, snap.timestamp + 500);
  assert.equal(midRep.queue.find(q => q.id === 5).finishAt, snap.timestamp + 1000);
  assert.equal(midRep.queue.find(q => q.id === 5).seconds, 700);
  assert.equal(byGroup(midRep, 'seasonalModule').seconds, 0);

  // After 600s: supercharge also completes (1 -> 2, preserving base lvl=2)
  const late = advanceSnapshot(snap, snap.timestamp + 600, c);
  const scDone = late.completed.find(x => x.category === 'supercharge');
  assert.ok(scDone);
  assert.equal(scDone.fromLevel, 1);
  assert.equal(scDone.toLevel, 2);
  assert.equal(scDone.baseLevel, 2);
  const lateRep = calculate(late.data, c);
  // Second cannon finished supercharge 1->2 (0s left); first cannon leveled 1->2 and unlocked 5d of supercharge!
  const scRows = lateRep.rows.filter(r => r.category === 'supercharge');
  assert.equal(scRows.some(r => r.level === 2 && r.seconds === 0 && r.complete), true);
  assert.equal(byGroup(lateRep, 'supercharge').seconds, 5 * D);
  assert.equal(lateRep.queue.length, 1);
  assert.equal(lateRep.queue[0].id, 5);
  assert.equal(lateRep.queue[0].seconds, 400);

  // Ambiguous pending timer clamps to 0 without fabricating level
  const ambigSnap = base({ buildings: [{ data: home.id, lvl: 2 }, { data: 2, lvl: 2, timer: 50 }] });
  const ambigAdv = advanceSnapshot(ambigSnap, ambigSnap.timestamp + 200, c);
  assert.equal(ambigAdv.completed.length, 0);
  assert.equal(ambigAdv.data.buildings[1].lvl, 2);
  assert.equal(ambigAdv.data.buildings[1].timer, 0);
});

test('规划等级计入总量，建筑书推荐已开放或快照中正在升级的等级', () => {
  const smith = entity(70, 'Blacksmith', 'building', [
    level(1, 0), level(2, 10 * D, { Elixir: 1000 }), level(3, 15 * D, { Elixir: 3000 })
  ], { planningFromLevel: 3 });
  const catalog = fixture([smith, cannon]);
  const snap = base({ buildings: [{ data: home.id, lvl: 2 }, { data: smith.id, lvl: 1 }, { data: cannon.id, lvl: 1 }] });
  const suggest = report => report.bookSuggestions.building;
  assert.equal(suggest(calculate(snap, catalog)).id, smith.id);
  snap.buildings[1].lvl = 2;
  const planned = calculate(snap, catalog);
  const row = planned.rows.find(entry => entry.id === smith.id);
  assert.equal(row.targetLevel, 3);
  assert.equal(row.seconds, 15 * D);
  assert.equal(row.costs.Elixir, 3000);
  assert.equal(suggest(planned).id, cannon.id);

  snap.buildings[1].timer = 500;
  const ongoing = calculate(snap, catalog);
  assert.deepEqual(suggest(ongoing), { id: smith.id, name: smith.name, seconds: 500, level: 2, nextLevel: 3, active: true });
  assert.deepEqual(ongoing.rows.find(entry => entry.id === smith.id).costs, {});
});
