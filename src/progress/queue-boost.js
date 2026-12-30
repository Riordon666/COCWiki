/* Pure queue speed-boost simulator and recurring Clash of Clans event countdown calculator. */
(() => {
  'use strict';

  const HOUR = 3600;
  const DAY = 86400;
  const WEEK = 7 * DAY;

  // 国服 12 月 30 日更新公告。主题活动与黄金令牌分开排期，后者只公布了日期。
  const MECHA_SEASON = Object.freeze({
    showFrom: Date.parse('2026-12-30T00:00:00+08:00'),
    start: Date.parse('2027-01-01T08:00:00+08:00'),
    end: Date.parse('2027-02-01T08:00:00+08:00'),
    // 仅决定提示的展示期限，不代表游戏的令牌结算时刻。
    passNoticeEnd: Date.parse('2027-01-06T00:00:00+08:00')
  });

  const HOME_BUILDER_CATS = new Set(['building', 'trap', 'hero', 'supercharge', 'seasonalModule', 'guardian', 'pending']);
  const HOME_LAB_CATS = new Set(['unit', 'squad', 'siege', 'spell']);

  const BOOST_DEFS = Object.freeze([
    { id: 'builderPotion', name: '建筑工人药水', short: '工人药水', scope: 'builder', multiplier: 10, duration: HOUR, max: 10, icon: 'assets/wiki/items/potion_of_speed.webp', sub: '10倍 · 1h', note: '10倍 · 1小时（净省9h）' },
    { id: 'strongBuilderPotion', name: '强力建筑工人药水', short: '强力工人', scope: 'builder', multiplier: 24, duration: HOUR, max: 10, cnOnly: true, icon: 'assets/wiki/items/jar_of_bb_potion_advanced.webp', sub: '24倍 · 1h', note: '国服24倍 · 1小时（净省23h）' },
    { id: 'builderBite', name: '建筑工人大餐', short: '工人大餐', scope: 'builder', multiplier: 2, duration: HOUR, max: 5, icon: 'assets/wiki/items/consumable_builder_boost.webp', sub: '2倍 · 1h', note: '2倍 · 1小时（净省1h）' },
    { id: 'researchPotion', name: '研究药水', short: '研究药水', scope: 'lab', multiplier: 24, duration: HOUR, max: 10, icon: 'assets/wiki/items/potion_of_research.webp', sub: '24倍 · 1h', note: '24倍 · 1小时（净省23h）' },
    { id: 'studySoup', name: '研究浓汤', short: '研究浓汤', scope: 'labPet', multiplier: 4, duration: HOUR, max: 5, icon: 'assets/wiki/items/consumable_lab_boost.webp', sub: '室/宠 4倍·1h', note: '实验室+战宠4倍 · 1小时（净省3h）' },
    { id: 'petPotion', name: '战宠药水', short: '战宠药水', scope: 'pet', multiplier: 24, duration: HOUR, max: 10, icon: 'assets/wiki/items/potion_of_pet_boost.webp', sub: '24倍 · 1h', note: '24倍 · 1小时（净省23h）' },
    { id: 'clockTowerPotion', name: '时光钟楼药水', short: '钟楼药水', scope: 'bb', multiplier: 10, duration: 1800, max: 10, icon: 'assets/wiki/items/potion_of_clocktower.webp', sub: '夜世界 10倍·30分', note: '夜世界10倍 · 30分（净省4.5h）' }
  ]);

  function clampCount(val, max = 20) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(max, Math.floor(n));
  }

  /**
   * Integrate work done by piecewise-constant simultaneous additive speed boosts.
   * Each entry in `intervals` is `{ extraRate, duration }` starting at t = 0 (base rate = 1).
   */
  function applyRateIntervals(remainingSeconds, intervals) {
    const workTotal = Math.max(0, Number(remainingSeconds) || 0);
    if (workTotal <= 0) return { newSeconds: 0, savedSeconds: 0 };
    const active = intervals.filter(x => x && x.extraRate > 0 && x.duration > 0);
    if (!active.length) return { newSeconds: workTotal, savedSeconds: 0 };

    const cuts = Array.from(new Set([0, ...active.map(x => x.duration)])).sort((a, b) => a - b);
    let workLeft = workTotal;
    let realElapsed = 0;

    for (let i = 0; i < cuts.length - 1; i++) {
      const t0 = cuts[i];
      const t1 = cuts[i + 1];
      const dt = t1 - t0;
      if (dt <= 0 || workLeft <= 0) continue;
      let rate = 1;
      for (const iv of active) {
        if (iv.duration >= t1) rate += iv.extraRate;
      }
      const maxWork = rate * dt;
      if (workLeft <= maxWork) {
        realElapsed += workLeft / rate;
        workLeft = 0;
        break;
      }
      realElapsed += dt;
      workLeft -= maxWork;
    }

    const newSeconds = Math.ceil(realElapsed + workLeft);
    return {
      newSeconds,
      savedSeconds: Math.max(0, Math.round(workTotal - newSeconds))
    };
  }

  function queueRole(item) {
    if (!item) return 'other';
    if (item.village === 'builder') return 'bb';
    if (item.category === 'pet') return 'pet';
    if (HOME_LAB_CATS.has(item.category)) return 'lab';
    if (HOME_BUILDER_CATS.has(item.category)) return 'builder';
    return 'other';
  }

  function simulateQueue(queue, boosts = {}, nowSeconds = Math.floor(Date.now() / 1000), helpers = {}) {
    const list = Array.isArray(queue) ? queue : [];
    const counts = {
      builderPotion: clampCount(boosts.builderPotion, 10),
      strongBuilderPotion: clampCount(boosts.strongBuilderPotion, 10),
      builderBite: clampCount(boosts.builderBite, 5),
      researchPotion: clampCount(boosts.researchPotion, 10),
      studySoup: clampCount(boosts.studySoup, 5),
      petPotion: clampCount(boosts.petPotion, 10),
      clockTowerPotion: clampCount(boosts.clockTowerPotion, 10)
    };
    const useBuilderHelper = Boolean(boosts.builderHelper) && Number(helpers.builderSecondsPerDay) > 0;
    const useLabHelper = Boolean(boosts.labHelper) && Number(helpers.researchSecondsPerDay) > 0;
    const builderHelperRate = useBuilderHelper ? Number(helpers.builderSecondsPerDay) / HOUR : 0;
    const labHelperRate = useLabHelper ? Number(helpers.researchSecondsPerDay) / HOUR : 0;

    // Pick single target item for each apprentice (prefer helperRecurrent item, else longest active item in that queue).
    let builderTargetIdx = -1;
    let labTargetIdx = -1;
    if (useBuilderHelper) {
      let bestScore = -1;
      list.forEach((item, idx) => {
        if (queueRole(item) !== 'builder' || !(item.seconds > 0)) return;
        const score = (item.helperRecurrent ? 1e12 : 0) + item.seconds;
        if (score > bestScore) { bestScore = score; builderTargetIdx = idx; }
      });
    }
    if (useLabHelper) {
      let bestScore = -1;
      list.forEach((item, idx) => {
        if (queueRole(item) !== 'lab' || !(item.seconds > 0)) return;
        const score = (item.helperRecurrent ? 1e12 : 0) + item.seconds;
        if (score > bestScore) { bestScore = score; labTargetIdx = idx; }
      });
    }

    const hasAnyBoost = Object.values(counts).some(n => n > 0) || useBuilderHelper || useLabHelper;
    let totalSavedSeconds = 0;
    let affectedCount = 0;

    const items = list.flatMap((item, idx) => {
      const role = queueRole(item);
      const baseSeconds = item.finishAt != null && Number.isFinite(nowSeconds)
        ? Math.max(0, item.finishAt - nowSeconds)
        : Math.max(0, Number(item.seconds) || 0);
      const intervals = [];
      let helperApplied = '';
      let helperRate = 0;

      if (role === 'builder') {
        if (counts.builderPotion) intervals.push({ extraRate: 9, duration: counts.builderPotion * HOUR });
        if (counts.strongBuilderPotion) intervals.push({ extraRate: 23, duration: counts.strongBuilderPotion * HOUR });
        if (counts.builderBite) intervals.push({ extraRate: 1, duration: counts.builderBite * HOUR });
        if (idx === builderTargetIdx && builderHelperRate > 0) {
          helperRate = builderHelperRate;
          helperApplied = '建筑学徒';
        }
      } else if (role === 'lab') {
        if (counts.researchPotion) intervals.push({ extraRate: 23, duration: counts.researchPotion * HOUR });
        if (counts.studySoup) intervals.push({ extraRate: 3, duration: counts.studySoup * HOUR });
        if (idx === labTargetIdx && labHelperRate > 0) {
          helperRate = labHelperRate;
          helperApplied = '实验助手';
        }
      } else if (role === 'pet') {
        if (counts.petPotion) intervals.push({ extraRate: 23, duration: counts.petPotion * HOUR });
        if (counts.studySoup) intervals.push({ extraRate: 3, duration: counts.studySoup * HOUR });
      } else if (role === 'bb') {
        if (counts.clockTowerPotion) intervals.push({ extraRate: 9, duration: counts.clockTowerPotion * 1800 });
      }

      function project(count, helper) {
        const rates = helper ? [...intervals, { extraRate: helperRate, duration: HOUR }] : intervals;
        const result = applyRateIntervals(baseSeconds, rates);
        if (result.savedSeconds > 0) {
          totalSavedSeconds += result.savedSeconds * count;
          affectedCount += count;
        }
        return {
          sourceIndex: idx, count, role, baseSeconds, ...result, helperApplied: helper,
          newFinishAt: item.finishAt != null ? Math.round(nowSeconds + result.newSeconds) : null
        };
      }

      const count = item.count ?? 1;
      // An export may group identical timers. One apprentice can assist only one instance.
      if (helperApplied && count > 1) return [project(1, helperApplied), project(count - 1, '')];
      return [project(count, helperApplied)];
    });

    return { hasAnyBoost, totalSavedSeconds, affectedCount, items };
  }

  /**
   * Compute recurring Clash of Clans event countdowns from fixed UTC anchors:
   * - Raid Weekend: Fri 07:00 UTC (Fri 15:00 UTC+8) -> Mon 07:00 UTC (Mon 15:00 UTC+8)
   * - Weekly Trader Reset: Tue 08:00 UTC (Tue 16:00 UTC+8)
   * - Clan War Leagues (CWL): 1st 08:00 UTC signup -> 3rd 08:00 UTC -> 11th 08:00 UTC end
   * - Clan Games: normally 22nd 08:00 UTC -> 28th 08:00 UTC, with announced CN exceptions
   * - Season / Gold Pass Reset: normally 1st 08:00 UTC, except announced CN changes
   */
  function getClanEvents(nowMs = Date.now()) {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const d = new Date(now);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();

    // Helper: UTC ms for (year, month, day, hour)
    const utc = (yr, mo, day, hr) => Date.UTC(yr, mo, day, hr, 0, 0, 0);

    // 1. Raid Weekend (Fri 07:00 UTC -> Mon 07:00 UTC)
    // Anchor: 2024-01-05 07:00 UTC is a Friday!
    const raidEpoch = Date.UTC(2024, 0, 5, 7, 0, 0, 0);
    const weekMs = WEEK * 1000;
    const raidDurMs = 72 * HOUR * 1000;
    const sinceRaidEpoch = ((now - raidEpoch) % weekMs + weekMs) % weekMs;
    const raidActive = sinceRaidEpoch < raidDurMs;
    const raidTarget = raidActive ? now + (raidDurMs - sinceRaidEpoch) : now + (weekMs - sinceRaidEpoch);
    const raidEvent = {
      id: 'raid',
      name: '突袭周末',
      icon: 'assets/wiki/items/icon_capital_reward.webp',
      status: raidActive ? 'active' : 'upcoming',
      badgeText: raidActive ? '进行中' : '距开启',
      targetMs: raidTarget,
      remainingSeconds: Math.max(0, Math.floor((raidTarget - now) / 1000)),
      scheduleNote: '每周五 15:00 – 周一 15:00'
    };

    // 2. Weekly Trader Reset (Tue 08:00 UTC)
    // Anchor: 2024-01-02 08:00 UTC is a Tuesday!
    const traderEpoch = Date.UTC(2024, 0, 2, 8, 0, 0, 0);
    const sinceTrader = ((now - traderEpoch) % weekMs + weekMs) % weekMs;
    const traderRemainMs = sinceTrader === 0 ? weekMs : weekMs - sinceTrader;
    const traderEvent = {
      id: 'trader',
      name: '黑商每周刷新',
      icon: 'assets/icons/chest-merchant.png',
      status: 'upcoming',
      badgeText: '距刷新',
      targetMs: now + traderRemainMs,
      remainingSeconds: Math.max(0, Math.floor(traderRemainMs / 1000)),
      scheduleNote: '每周二 16:00 刷新'
    };

    // 3. Clan War Leagues (1st 08:00 UTC signup -> 3rd 08:00 UTC -> 11th 08:00 UTC)
    const cwlStart = utc(y, m, 1, 8);
    const cwlSignupEnd = utc(y, m, 3, 8);
    const cwlEnd = utc(y, m, 11, 8);
    let cwlStatus = 'upcoming', cwlBadge = '距报名', cwlTarget = cwlStart;
    if (now >= cwlStart && now < cwlSignupEnd) {
      cwlStatus = 'signup'; cwlBadge = '报名中'; cwlTarget = cwlSignupEnd;
    } else if (now >= cwlSignupEnd && now < cwlEnd) {
      cwlStatus = 'active'; cwlBadge = '联赛中'; cwlTarget = cwlEnd;
    } else if (now >= cwlEnd) {
      cwlTarget = utc(y, m + 1, 1, 8);
    }
    const cwlEvent = {
      id: 'cwl',
      name: '部落对战联赛',
      icon: 'assets/wiki/items/war_medal_icon.webp',
      status: cwlStatus,
      badgeText: cwlBadge,
      targetMs: cwlTarget,
      remainingSeconds: Math.max(0, Math.floor((cwlTarget - now) / 1000)),
      scheduleNote: '每月 1日 16:00 报名（1–11日）'
    };

    // 2026 年 12 月国服竞赛顺延两天。先确定实际档期，再判断倒计时目标，含上月末预告。
    function gamesWindow(month) {
      const regular = utc(y, month, 22, 8);
      const shifted = regular === Date.UTC(2026, 11, 22, 8);
      const start = shifted ? utc(y, month, 24, 8) : regular;
      return { start, end: start + 6 * DAY * 1000, shifted };
    }
    let games = gamesWindow(m);
    if (now >= games.end) games = gamesWindow(m + 1);
    const gamesActive = now >= games.start;
    const cgTarget = gamesActive ? games.end : games.start;
    const cgEvent = {
      id: 'clanGames',
      name: '部落竞赛',
      icon: 'assets/wiki/items/icon_reward_chest_tier3.webp',
      status: gamesActive ? 'active' : 'upcoming',
      badgeText: gamesActive ? '进行中' : '距开启',
      targetMs: cgTarget,
      remainingSeconds: Math.max(0, Math.floor((cgTarget - now) / 1000)),
      scheduleNote: games.shifted ? '12 月 24 日 16:00 开始，30 日结束' : '通常 22 日 16:00 – 28 日 16:00'
    };

    // Do not infer a reset hour from the themed event or from the usual monthly schedule.
    const seasonThis = utc(y, m, 1, 8);
    const seasonNext = now < seasonThis ? seasonThis : utc(y, m + 1, 1, 8);
    const passDateOnly = now >= MECHA_SEASON.showFrom && now < MECHA_SEASON.passNoticeEnd;
    const seasonEvent = {
      id: 'season',
      name: passDateOnly ? '黄金令牌' : '赛季 / 令牌结算',
      icon: 'assets/icons/trophy.png',
      status: passDateOnly ? 'scheduled' : 'upcoming',
      badgeText: passDateOnly ? '赛季更新' : '距结算',
      dateText: passDateOnly ? '1 月 5 日' : null,
      targetMs: passDateOnly ? null : seasonNext,
      remainingSeconds: passDateOnly ? null : Math.max(0, Math.floor((seasonNext - now) / 1000)),
      scheduleNote: passDateOnly ? '具体时间以游戏内为准' : '通常每月 1 日 16:00 结算'
    };

    const priority = s => (s === 'signup' ? 0 : s === 'active' ? 1 : s === 'scheduled' ? 3 : 2);
    const events = [raidEvent, cwlEvent, cgEvent, traderEvent, seasonEvent];
    if (now >= MECHA_SEASON.showFrom && now < MECHA_SEASON.end) {
      const active = now >= MECHA_SEASON.start;
      const targetMs = active ? MECHA_SEASON.end : MECHA_SEASON.start;
      events.push({
        id: 'clashMecha', name: '极械狂潮主题季', icon: 'assets/wiki/cn19101/4e.webp',
        status: active ? 'active' : 'upcoming', badgeText: active ? '距结束' : '距开启',
        targetMs, remainingSeconds: Math.ceil((targetMs - now) / 1000),
        scheduleNote: '1 月 1 日 08:00 – 2 月 1 日 08:00'
      });
    }
    const forge = globalThis.COCUpcomingCatalog?.cnEventSchedules?.[106000063];
    if (forge && now >= Date.parse(forge.announcedAt) && now < Date.parse(forge.end)) {
      const active = now >= Date.parse(forge.start);
      const targetMs = Date.parse(active ? forge.end : forge.start);
      events.push({
        id: 'forge', name: '暴雪战斧铸造', icon: 'assets/wiki/106000063.webp',
        status: active ? 'active' : 'upcoming', badgeText: active ? '距结束' : '距开启',
        targetMs, remainingSeconds: Math.ceil((targetMs - now) / 1000),
        scheduleNote: '12 月 12 日 16:00 – 24 日 16:00'
      });
    }
    return events.sort(
      (a, b) => priority(a.status) - priority(b.status) || a.remainingSeconds - b.remainingSeconds
    );
  }

  const api = Object.freeze({
    BOOST_DEFS,
    applyRateIntervals,
    simulateQueue,
    getClanEvents
  });
  globalThis.COCQueueBoost = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
