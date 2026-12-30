'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { applyRateIntervals, simulateQueue, getClanEvents, BOOST_DEFS } = require('../src/progress/queue-boost.js');
const { getSiteHost } = require('../src/site/share-card.js');

require('../data/upcoming.js');
const H = 3600;

test('队列加速积分：单药水、双药水叠加、短剩余工期不超扣及国服24倍强力药水', () => {
  // 1) 2 瓶普通工人药水 (10x, 2h) 用于 24h 剩余升级 -> 净省 18h，实耗 6h
  const twoBuilder = applyRateIntervals(24 * H, [{ extraRate: 9, duration: 2 * H }]);
  assert.equal(twoBuilder.newSeconds, 6 * H);
  assert.equal(twoBuilder.savedSeconds, 18 * H);

  // 2) 1 瓶国服强力建筑工人药水 (24x, 1h) 用于仅剩 12h 的升级 -> 30分钟完工，省 11h30m
  const shortStrong = applyRateIntervals(12 * H, [{ extraRate: 23, duration: H }]);
  assert.equal(shortStrong.newSeconds, 1800);
  assert.equal(shortStrong.savedSeconds, 12 * H - 1800);

  // 3) 普通工人药水 (+9x 1h) + 8级建筑学徒 (+8x 1h) 不互相相乘，按叠加倍率 18x 计算 -> 48h 净省 17h
  const stackHelper = applyRateIntervals(48 * H, [
    { extraRate: 9, duration: H },
    { extraRate: 8, duration: H }
  ]);
  assert.equal(stackHelper.newSeconds, 31 * H);
  assert.equal(stackHelper.savedSeconds, 17 * H);
});

test('队列模拟按队列类型精准作用：工人/实验室/战宠/夜世界互不串扰，研究浓汤同时作用于实验室与战宠', () => {
  const now = 1700000000;
  const queue = [
    { id: 1, village: 'home', category: 'building', seconds: 40 * H, finishAt: now + 40 * H, count: 1 },
    { id: 2, village: 'home', category: 'hero', seconds: 30 * H, finishAt: now + 30 * H, count: 1, helperRecurrent: true },
    { id: 3, village: 'home', category: 'unit', seconds: 50 * H, finishAt: now + 50 * H, count: 1 },
    { id: 4, village: 'home', category: 'pet', seconds: 20 * H, finishAt: now + 20 * H, count: 1 },
    { id: 5, village: 'builder', category: 'building', seconds: 10 * H, finishAt: now + 10 * H, count: 1 }
  ];
  const sim = simulateQueue(
    queue,
    { strongBuilderPotion: 1, studySoup: 1, clockTowerPotion: 1, builderHelper: true },
    now,
    { builderSecondsPerDay: 8 * H, researchSecondsPerDay: 12 * H }
  );
  assert.equal(sim.hasAnyBoost, true);
  // Building: 23h saved by strong builder potion
  assert.equal(sim.items[0].savedSeconds, 23 * H);
  assert.equal(sim.items[0].helperApplied, '');
  // Hero (helperRecurrent): 23h potion + 8h Lv8 apprentice = 31h > 30h remaining -> finishes in 30/32 h = 3375s
  assert.equal(sim.items[1].helperApplied, '建筑学徒');
  assert.equal(sim.items[1].newSeconds, Math.ceil((30 * H) / 32));
  // Unit (lab): 3h saved by study soup
  assert.equal(sim.items[2].savedSeconds, 3 * H);
  // Pet: ALSO 3h saved by study soup!
  assert.equal(sim.items[3].savedSeconds, 3 * H);
  // Builder Base: 4.5h saved by clock tower potion (10x for 30m)
  assert.equal(sim.items[4].savedSeconds, 4.5 * H);
  assert.ok(BOOST_DEFS.some(d => d.id === 'strongBuilderPotion' && d.cnOnly));
});

test('同组多项在建只有一项可派学徒，药水仍作用于整组', () => {
  const queue = [{ village: 'home', category: 'building', seconds: 48 * H, count: 3 }];
  const helpers = { builderSecondsPerDay: 8 * H };
  const single = simulateQueue(queue, { builderHelper: true }, 0, helpers);
  assert.equal(single.affectedCount, 1);
  assert.equal(single.totalSavedSeconds, 8 * H);
  assert.deepEqual(single.items.map(x => [x.sourceIndex, x.count, x.newSeconds]), [[0, 1, 40 * H], [0, 2, 48 * H]]);
  const combined = simulateQueue(queue, { builderPotion: 1, builderHelper: true }, 0, helpers);
  assert.equal(combined.affectedCount, 3);
  assert.equal(combined.totalSavedSeconds, (3 * 9 + 8) * H);
  assert.deepEqual(combined.items.map(x => x.helperApplied), ['建筑学徒', '']);
});

test('部落常规周期日程：突袭周末、联赛报名/赛程、部落竞赛、黑商与赛季结算精准计算', () => {
  // 2026-12-05 12:00 UTC (Saturday 20:00 UTC+8) -> Raid Weekend active, CWL active (Dec 3..11)
  const sat = Date.UTC(2026, 11, 5, 12, 0, 0);
  const satEvents = getClanEvents(sat);
  assert.equal(satEvents.length, 5);
  const raid = satEvents.find(e => e.id === 'raid');
  const cwl = satEvents.find(e => e.id === 'cwl');
  const cg = satEvents.find(e => e.id === 'clanGames');
  const trader = satEvents.find(e => e.id === 'trader');
  const season = satEvents.find(e => e.id === 'season');
  assert.equal(raid.status, 'active');
  assert.equal(raid.targetMs, Date.UTC(2026, 11, 7, 7, 0, 0)); // Mon Dec 7 07:00 UTC (15:00 UTC+8)
  assert.equal(cwl.status, 'active');
  assert.equal(cwl.targetMs, Date.UTC(2026, 11, 11, 8, 0, 0));
  assert.equal(cg.status, 'upcoming');
  assert.equal(cg.targetMs, Date.UTC(2026, 11, 24, 8, 0, 0));
  assert.equal(trader.targetMs, Date.UTC(2026, 11, 8, 8, 0, 0)); // Tue Dec 8 08:00 UTC (16:00 UTC+8)
  assert.equal(season.targetMs, Date.UTC(2027, 0, 1, 8, 0, 0));

  // Dec 1 10:00 UTC -> CWL signup active (ends Dec 3 08:00 UTC)
  const dec1 = getClanEvents(Date.UTC(2026, 11, 1, 10, 0, 0));
  assert.equal(dec1.find(e => e.id === 'cwl').status, 'signup');

  // Dec 25 10:00 UTC -> Clan Games active (ends Dec 30 08:00 UTC)
  const dec25 = getClanEvents(Date.UTC(2026, 11, 25, 10, 0, 0));
  assert.equal(dec25.find(e => e.id === 'clanGames').status, 'active');
  assert.equal(dec25.find(e => e.id === 'clanGames').targetMs, Date.UTC(2026, 11, 30, 8, 0, 0));
});

test('国服 1 月 5 日黄金令牌赛季更新仅展示日期，当天结束后恢复常规日程', () => {
  const pass = iso => getClanEvents(Date.parse(iso)).find(e => e.id === 'season');
  for (const date of [
    '2026-12-30T10:00:00+08:00', '2027-01-01T16:00:00+08:00',
    '2027-01-05T00:00:00+08:00', '2027-01-05T23:59:59.999+08:00'
  ]) {
    const notice = pass(date);
    assert.equal(notice.dateText, '1 月 5 日');
    assert.equal(notice.status, 'scheduled');
    assert.equal(notice.targetMs, null);
    assert.equal(notice.remainingSeconds, null);
    assert.doesNotMatch(notice.scheduleNote + notice.badgeText, /\d+:\d+|距结算/);
  }
  const normal = pass('2027-01-06T00:00:00+08:00');
  assert.equal(normal.dateText, null);
  assert.equal(normal.targetMs, Date.parse('2027-02-01T16:00:00+08:00'));
  assert.equal(normal.status, 'upcoming');
  assert.equal(pass('2028-01-01T08:00:00+08:00').targetMs, Date.parse('2028-01-01T16:00:00+08:00'));
});

test('极械狂潮主题季仅本期显示，按北京时间 08:00 切换，令牌更新不改变活动倒计时', () => {
  const mecha = ms => getClanEvents(ms).find(e => e.id === 'clashMecha');
  const start = Date.parse('2027-01-01T08:00:00+08:00');
  const end = Date.parse('2027-02-01T08:00:00+08:00');
  assert.equal(mecha(Date.UTC(2026, 11, 25)), undefined);
  assert.equal(mecha(start - 1).status, 'upcoming');
  assert.equal(mecha(start - 1).targetMs, start);
  assert.equal(mecha(start - 1).remainingSeconds, 1);
  assert.equal(mecha(start).status, 'active');
  assert.equal(mecha(start).icon, 'assets/wiki/cn19101/4e.webp');
  assert.equal(mecha(start).targetMs, end);
  assert.equal(mecha(start).remainingSeconds, 31 * 24 * H);
  assert.equal(mecha(Date.UTC(2027, 0, 6)).targetMs, end);
  assert.equal(mecha(end - 1).remainingSeconds, 1);
  assert.equal(mecha(end), undefined);
  assert.equal(mecha(Date.UTC(2028, 0, 1)), undefined);
});

test('分享图默认域名兜底为正式站点 coc.riordon.xyz', () => {
  assert.equal(getSiteHost(), 'coc.riordon.xyz');
});

test('国服铸造按北京时刻开关，12 月竞赛接档，跨年恢复常规日程', () => {
  const forge = globalThis.COCUpcomingCatalog.cnEventSchedules[106000063];
  const start = Date.parse(forge.start), end = Date.parse(forge.end);
  const event = (ms, id = 'clanGames') => getClanEvents(ms).find(row => row.id === id);
  assert.equal(event(start - 1000, 'forge').remainingSeconds, 1);
  assert.equal(event(start, 'forge').targetMs, end);
  assert.equal(event(start, 'forge').status, 'active');
  assert.equal(event(end, 'forge'), undefined);
  assert.equal(event(Date.UTC(2026, 10, 29)).targetMs, end);
  assert.equal(event(end - 1000).status, 'upcoming');
  assert.equal(event(end - 1000).remainingSeconds, 1);
  assert.equal(event(end).status, 'active');
  assert.match(event(end).scheduleNote, /24 日/);
  assert.equal(event(Date.UTC(2026, 11, 30, 8)).targetMs, Date.UTC(2027, 0, 22, 8));
  assert.equal(event(Date.UTC(2027, 11, 22, 8)).targetMs, Date.UTC(2027, 11, 28, 8));
});
