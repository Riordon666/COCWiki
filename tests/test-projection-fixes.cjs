'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {calculate, advanceSnapshot} = require('../src/progress/progress-engine.js');

const catalog = {
  meta: require('../data/meta.json'),
  entities: [...require('../data/buildings.json'), ...require('../data/lab.json'), ...require('../data/heroes.json')]
};
const timestamp = 1700000000;
function after(snapshot, seconds, db = catalog) {
  return advanceSnapshot(snapshot, timestamp + seconds, db);
}

test('加农炮、箭塔和迫击炮的首次改装与常规升级共享倒计时，按家乡等级和夜世界前置区分', () => {
  for (const [key,minLevel] of [['Cannon',7],['Archer Tower',10],['Mortar',8]]) {
    const e = catalog.entities.find(e => e.key === key);
    const required = catalog.entities.find(b => b.key === e.gearUp.requiresBuilding);
    const snapshot = {
      timestamp, buildings:[{data:1000001,lvl:19},{data:e.id,lvl:minLevel,timer:30}],
      buildings2:[{data:1000034,lvl:10},{data:required.id,lvl:e.gearUp.requiresLevel}]
    };
    const preview = after(snapshot,30);
    assert.equal(calculate(snapshot,catalog).queue[0].category,'pending',e.name);
    assert.equal(preview.data.buildings[1].lvl,minLevel,e.name);
    const pending = calculate(preview.data,catalog).queue[0];
    assert.equal(pending.category,'pending');
    assert.equal(pending.finishAt,timestamp + 30);
    assert.deepEqual(preview.completed,[]);
    delete snapshot.buildings2;
    assert.equal(after(snapshot,31).completed.length,0);
    snapshot.buildings2 = [{data:1000034,lvl:10},{data:required.id,lvl:e.gearUp.requiresLevel-1}];
    assert.equal(after(snapshot,31).completed[0].toLevel,minLevel+1);
    snapshot.buildings2[1].lvl++;
    snapshot.buildings[1].lvl--;
    assert.equal(after(snapshot,31).completed[0].toLevel,minLevel);
    snapshot.buildings[1].lvl++;
    snapshot.buildings.push({data:e.id,lvl:minLevel,gear_up:1});
    assert.equal(after(snapshot,31).completed[0].toLevel,minLevel+1);
  }
});

test('导出时已开始的超充不会因大本先完工而被改判，付过的资源和截止时刻保持一致', () => {
  const tier = (level, th, gold) => ({level,th,seconds:300,costs:{Gold:gold}});
  const home = {id:1000001,key:'Town Hall',name:'大本营',village:'home',category:'building',
    levels:[tier(1,1,0),tier(2,2,10),tier(3,3,20)]};
  const defense = {id:2,key:'Tower',name:'塔',village:'home',category:'building',
    levels:[tier(1,1,0),tier(2,2,10),tier(3,3,70)],supercharge:[{...tier(1,2,50),requiresLevel:2}]};
  const db = {meta:{maxTownHall:3},entities:[home,defense]};
  const snap = {timestamp,buildings:[{data:home.id,lvl:2,timer:5},{data:2,lvl:2,supercharge:0,timer:40,cnt:2}]};
  const row = (rep,category) => rep.rows.find(r=>r.id===2 && r.category===category);
  const live = after(snap,6,db);
  const rep = calculate(live.data,db);
  assert.equal(rep.townHall,3);
  assert.equal(rep.queue[0].category,'supercharge');
  assert.equal(rep.queue[0].finishAt,timestamp+40);
  assert.equal(live.activeRemaining,2);
  assert.equal(row(rep,'supercharge').seconds,68);
  assert.deepEqual(row(rep,'supercharge').costs,{});
  assert.equal(row(rep,'building').costs.Gold,140);
  const finished = after(live.data,40,db);
  assert.equal(finished.completed[0].count,2);
  assert.equal(finished.completed[0].category,'supercharge');
  assert.equal(finished.data.buildings[1].lvl,2);
  assert.equal(finished.data.buildings[1].supercharge,1);
  assert.deepEqual(finished.data,after(snap,40,db).data);
  assert.equal(calculate(finished.data,db).queue.length,0);

  delete snap.buildings[1].supercharge;
  const unresolved = after(snap,99,db);
  const q = calculate(unresolved.data,db).queue[0];
  assert.equal(q.category,'pending');
  assert.equal(q.seconds,0);
  assert.equal(q.finishAt,timestamp+40);
  assert.equal(calculate(after(unresolved.data,600,db).data,db).queue[0].finishAt,timestamp+40);
  assert.equal(unresolved.completed.length,1);
});

test('与导出同秒或时钟偏早，仍准确计数所有在建实例及嵌套的精工模块', () => {
  const snapshot = {
    timestamp,buildings:[{data:1000001,lvl:19},{data:1000097,types:[{data:152000011,modules:[{data:151000033,lvl:1,timer:10}]}]}],
    traps:[{data:12000000,lvl:1,timer:8,cnt:2},{data:12000001,lvl:1,timer:0}]
  };
  for (const delta of [-100,0,0.3]) {
    const result=after(snapshot,delta);
    assert.equal(result.activeRemaining,3);
    assert.equal(result.effectiveTimestamp,timestamp);
    assert.deepEqual(result.completed,[]);
  }
});
