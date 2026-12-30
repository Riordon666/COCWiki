/* 国服村庄进度。所有时间以导出快照的秒数为基准，计算不读取本地存储或系统时钟。 */
(() => {
  'use strict';

  const DAY = 86400;
  const DISCOUNTS = [0, 10, 15, 20];
  const CATEGORIES = {
    building: '建筑', trap: '陷阱', wall: '城墙', hero: '英雄', unit: '兵种',
    squad: '小队', siege: '攻城机器', spell: '法术', pet: '战宠',
    equipment: '英雄装备', helper: '帮手', guardian: '守护者',
    seasonal: '精工防御站', seasonalType: '精工防御类型', seasonalModule: '精工模块', supercharge: '超级充能'
  };
  const SECTIONS = {
    buildings:['home',['building','wall','seasonal']], traps:['home',['trap']],
    units:['home',['unit','squad']], siege_machines:['home',['siege']], spells:['home',['spell']],
    heroes:['home',['hero']], pets:['home',['pet']], equipment:['home',['equipment']],
    helpers:['home',['helper']], guardians:['home',['guardian']],
    buildings2:['builder',['building','wall']], traps2:['builder',['trap']],
    units2:['builder',['unit']], heroes2:['builder',['hero']]
  };
  const PERIODIC = new Set(['seasonal','seasonalType','seasonalModule','supercharge']);
  const BUILDERS = new Set(['building','trap','hero']);
  const LAB = new Set(['unit','squad','siege','spell']);
  const DISCOUNTED_COINS = new Set(['Gold','Elixir','DarkElixir','Gold2','Elixir2']);
  const BOOK = {building:'building',trap:'building',hero:'hero',pet:'hero',unit:'fighting',squad:'fighting',siege:'fighting',spell:'spell'};
  const owns = (obj, key) => Object.prototype.hasOwnProperty.call(obj,key);
  const dict = value => typeof value === 'object' && value !== null && !Array.isArray(value);
  const nat = n => Number.isSafeInteger(n) && n >= 0;
  const fraction = (done, total) => total ? Math.max(0, Math.min(100, 100 * done / total)) : null;

  function parse(input) {
    let data = input;
    if (typeof input === 'string') {
      if (!input.trim()) throw new Error('请先粘贴游戏导出的村庄 JSON。');
      try { data = JSON.parse(input.trim().replace(/^\uFEFF/,'')); }
      catch { throw new Error('村庄 JSON 格式错误，请复制完整的游戏导出内容。'); }
    }
    if (!dict(data) || !Array.isArray(data.buildings) || !data.buildings.length) {
      throw new Error('未找到家乡 buildings 列表，请使用游戏设置中的村庄数据导出。');
    }
    if (data.tag != null && (typeof data.tag !== 'string' || !data.tag.trim())) throw new Error('村庄账号标识格式无效。');
    if (data.timestamp != null && (!nat(data.timestamp) || data.timestamp > 8640000000000)) throw new Error('导出时间须为有效的 Unix 秒数。');
    function check(records, source, nested) {
      if (!Array.isArray(records)) throw new Error(source + ' 应是数组。');
      records.forEach((item, i) => {
        const place = source + '[' + i + ']';
        if (!dict(item) || !nat(item.data) || item.data === 0) throw new Error(place + ' 缺少有效的整数实体 ID。');
        if (item.lvl != null && !nat(item.lvl)) throw new Error(place + ' 的等级无效。');
        if (item.cnt != null && (!nat(item.cnt) || item.cnt === 0)) throw new Error(place + ' 的数量须为正整数。');
        if (item.timer != null && !nat(item.timer)) throw new Error(place + ' 的剩余秒数无效。');
        if (item.supercharge != null && !nat(item.supercharge)) throw new Error(place + ' 的充能等级无效。');
        if (item.gear_up != null && ![0,1,false,true].includes(item.gear_up)) throw new Error(place + ' 的改装标记无效。');
        if (nested && item[nested] != null) check(item[nested], place + '.' + nested, nested === 'types' ? 'modules' : null);
      });
    }
    for (const key of Object.keys(SECTIONS)) if (owns(data,key)) check(data[key],key,key === 'buildings' ? 'types' : null);
    return data;
  }

  function discountApplies(entity) {
    return !['equipment','helper','seasonalType'].includes(entity.category);
  }

  function priceLevel(entity, entry, discount = 0) {
    if (!DISCOUNTS.includes(discount)) throw new Error('黄金令牌折扣可选 0%、10%、15%、20%。');
    const eligible = discountApplies(entity);
    const reduced = value => discount && eligible ? Math.ceil(value * (100 - discount) / 100) : value;
    const costs = entry.costs == null ? null : Object.fromEntries(Object.entries(entry.costs).map(([resource,value]) =>
      [resource, value == null ? null : DISCOUNTED_COINS.has(resource) ? reduced(value) : value]));
    return {level:entry.level, th:entry.th, seconds:entry.seconds == null ? null : reduced(entry.seconds), costs};
  }

  function addCosts(total, costs, count=1) {
    if (!costs) return;
    for (const [key,value] of Object.entries(costs)) {
      if (Number.isFinite(value)) total[key] = (total[key] || 0) + value * count;
    }
  }

  // First levels with a positive GearUpCost in the 19.100.1 buildings table.
  const gearMinLevels = {Cannon:7,'Archer Tower':10,Mortar:8};
  // Keep the export-time interpretation on projected records only. It never enters JSON exports.
  const exportTimer = Symbol('export timer');

  // A previous export can still contain a retired tier (including 0 for its first timer).
  // Require the old base level and an explicit tier so a normal upgrade remains actionable.
  function retiredCharge(e, record) {
    const retired = e?.retiredSupercharge;
    return retired && record.lvl === retired.baseLevel && record.supercharge != null &&
      record.supercharge <= retired.maxTier;
  }

  function villageState(data, catalog) {
    const entities = new Map(catalog.entities.map(e => [e.id,e]));
    const town = catalog.entities.find(e => e.village === 'home' && e.key === 'Town Hall');
    const builder = catalog.entities.find(e => e.village === 'builder' && e.key === 'BB Builder Hall');
    const hallLevel = (list, id) => (list || []).reduce((n,r) => r.data === id ? Math.max(n,r.lvl || 0) : n, 0);
    const homeId = town?.id ?? 1000001, builderId = builder?.id ?? 1000034;
    const halls = {home:hallLevel(data.buildings,homeId),builder:hallLevel(data.buildings2,builderId)};
    const geared = new Set(data.buildings.filter(r => r.gear_up).map(r => r.data));
    const builderPrereqs = new Map();
    for (const record of data.buildings2 || []) {
      const key = entities.get(record.data)?.key;
      if (key) builderPrereqs.set(key, Math.max(builderPrereqs.get(key) || 0, record.lvl || 0));
    }
    function couldGearUp(e, record) {
      if (!e.gearUp || geared.has(e.id) || record.lvl < (gearMinLevels[e.key] ?? 1)) return false;
      // A partial export may omit the entire builder village.
      return !data.buildings2 || (builderPrereqs.get(e.gearUp.requiresBuilding) || 0) >= e.gearUp.requiresLevel;
    }
    function timerFor(record, e) {
      if (record[exportTimer]) return record[exportTimer];
      let category = 'pending', nextLevel = null;
      if (e && record.lvl != null) {
        const next = e.levels.find(l => l.level > record.lvl);
        const isHall = e.id === homeId || e.id === builderId;
        const normal = next && (isHall || (next.th != null && next.th <= halls[e.village]));
        const charge = (e.supercharge || []).find(l => l.requiresLevel === record.lvl &&
          l.level > (record.supercharge ?? 0) && l.th != null && l.th <= halls[e.village]);
        if (!couldGearUp(e, record)) {
          if (normal && !charge) { category = e.category; nextLevel = next.level; }
          else if (!normal && charge && record.supercharge != null) { category = 'supercharge'; nextLevel = charge.level; }
        }
      }
      return {category,nextLevel,finishAt:data.timestamp == null ? null : data.timestamp + record.timer};
    }
    return {entities,homeId,builderId,halls,builder,timerFor};
  }

  function calculate(input, catalog = globalThis.COCCatalog, options = {}) {
    const data = parse(input);
    if (!catalog?.meta || !Array.isArray(catalog.entities) || !catalog.entities.length) throw new Error('请先加载国服游戏数据。');
    const target = options.target ?? 'current';
    const discount = options.discount ?? 0;
    const builders = options.builders ?? 6;
    if (!['current','max'].includes(target) || !DISCOUNTS.includes(discount)) throw new Error('目标或折扣选项无效。');
    if (!Number.isInteger(builders) || builders < 1 || builders > 7) throw new Error('家乡工人数应为 1–7。');
    if (options.inventory != null && (!dict(options.inventory) || Object.values(options.inventory).some(v=>!nat(v)))) throw new Error('库存应为非负整数。');

    const state = villageState(data, catalog);
    const {entities, homeId, builderId, halls:currentLevels} = state;
    const {home:townHall, builder:builderHall} = currentLevels;
    if (!townHall) throw new Error('家乡建筑列表中没有可识别的大本营等级。');
    const maxTH = catalog.meta.maxTownHall ?? 19;
    const maxBH = state.builder?.levels.at(-1)?.level ?? 10;
    if (townHall > maxTH || builderHall > maxBH) throw new Error('村庄大本等级超出当前目录版本，请更新国服数据后重算。');
    const targetTownHall = target === 'max' ? maxTH : townHall;
    const targetBuilderHall = target === 'max' && builderHall ? maxBH : builderHall;
    const targetLevels = {home:targetTownHall,builder:targetBuilderHall};
    const timestamp = data.timestamp ?? null;
    const warnings = new Set();
    const observed = new Map();
    const missingSections = Object.keys(SECTIONS).filter(section => !owns(data,section));
    if (missingSections.length) {
      warnings.add('导出缺少以下列表，仅统计已提供部分：' + missingSections.join('、') + '。');
    }
    const coverage = {records:0, matchedRecords:0, unique:0, matchedUnique:0, bySection:{}, missingSections};
    const seenIDs = new Set(), matchedIDs = new Set(), supplied = new Set();
    const recordCount = new Map();
    function ingest(record, source, village, allowed) {
      coverage.records++;
      const counter = coverage.bySection[source] ??= {records:0,matched:0};
      counter.records++;
      seenIDs.add(record.data);
      const e = entities.get(record.data);
      if (!e || e.village !== village || !allowed.includes(e.category)) {
        warnings.add('目录未覆盖 ' + source + ' 中的实体 ' + record.data + '，已从合计中略过。');
        return;
      }
      counter.matched++; coverage.matchedRecords++; matchedIDs.add(record.data);
      if (!observed.has(e.id)) observed.set(e.id,[]);
      observed.get(e.id).push(record);
      recordCount.set(e.id,(recordCount.get(e.id) || 0) + (record.cnt ?? 1));
    }
    for (const [source,[village,allowed]] of Object.entries(SECTIONS)) {
      if (!owns(data,source)) continue;
      for (const cat of allowed) supplied.add(village+':'+cat);
      for (const record of data[source]) {
        ingest(record,source,village,allowed);
        if (source !== 'buildings' || !record.types) continue;
        for (const type of record.types) {
          ingest(type,'types',village,['seasonalType']);
          for (const mod of type.modules || []) ingest(mod,'modules',village,['seasonalModule']);
        }
      }
    }
    coverage.unique = seenIDs.size; coverage.matchedUnique = matchedIDs.size;

    // Count each input occurrence independently. A merged product consumes its
    // ingredients once even if the exported product has since gained levels.
    const consumed = new Map();
    for (const [id,records] of observed) {
      const e = entities.get(id);
      for (const ingredient of e.merge || []) {
        for (const record of records) {
          const startedLevel = (record.lvl ?? 0) + (record.timer != null ? 1 : 0);
          if (startedLevel < (ingredient.atLevel ?? 1)) continue;
          consumed.set(ingredient.id,(consumed.get(ingredient.id) || 0) + (record.cnt ?? 1));
        }
      }
    }

    const rows = [], queue = [], groups = new Map();
    const helpers = {builderSecondsPerDay:0,researchSecondsPerDay:0};
    const bookSuggestions = {building:null,hero:null,fighting:null,spell:null};
    const groupKey = (e,cat) => e.village + ':' + cat;
    const caps = catalog.meta.quotas || {};
    function quotasFor(village, hall) {
      const result = {};
      for (let lv=1;lv<=hall;lv++) {
        const update = caps[village]?.[lv];
        if (update) Object.assign(result,Object.fromEntries(Object.entries(update).filter(([,n]) => n != null)));
      }
      return result;
    }
    const quotas = {home:quotasFor('home',targetTownHall),builder:quotasFor('builder',targetBuilderHall)};
    const priceCache = new Map();
    function price(e,level) {
      if (!priceCache.has(level)) priceCache.set(level,priceLevel(e,level,discount));
      return priceCache.get(level);
    }
    function allowedLevels(e, entries, ownedLevel = 0) {
      const hall = targetLevels[e.village];
      if (!hall) return [];
      return entries.filter(l => {
        if (e.id === homeId || e.id === builderId) return l.level <= hall;
        if (l.th != null) return l.th <= hall;
        if (hall === (e.village === 'home' ? maxTH : maxBH) || l.level <= ownedLevel) return true;
        warnings.add(e.name + ' 部分等级缺少大本解锁条件，当前本统计仅纳入可确认等级。');
        return false;
      });
    }
    function addRow(row) {
      const key = row.groupKey;
      if (!groups.has(key)) groups.set(key,{
        key, name:(row.village === 'builder'?'夜世界 · ':'') + CATEGORIES[row.category],
        village:row.village,category:row.category,permanent:!PERIODIC.has(row.category),
        seconds:0,totalSeconds:0,costs:{},totalCosts:{},count:0,completeCount:0,missingCount:0,
        levelSteps:0,completedSteps:0,unlockedSeconds:0,lockedSeconds:0
      });
      const group = groups.get(key);
      group.seconds+=row.seconds; group.totalSeconds+=row.totalSeconds;group.count+=row.count;
      group.levelSteps+=row.levelSteps;group.completedSteps+=row.completedSteps;
      if (row.complete) group.completeCount+=row.count;
      if (row.missing) group.missingCount+=row.count;
      if (row.missing || row.locked) group.lockedSeconds+=row.seconds;
      else group.unlockedSeconds+=row.seconds;
      addCosts(group.costs,row.costs);addCosts(group.totalCosts,row.totalCosts);
      rows.push(row);
    }
    function sourceRequirementsMet(e, next) {
      // A planning level contributes to totals, but only a real timer confirms it is actionable.
      if (e.planningFromLevel != null && next.level >= e.planningFromLevel) return false;
      if (!(next.requires || []).every(req=>(observed.get(req.id) || []).some(r=>(r.lvl || 0) >= req.level))) return false;
      const mergeInputs=(e.merge || []).filter(req=>(req.atLevel ?? 1) === next.level);
      const available=new Map();
      for (const req of [...mergeInputs].sort((a,b)=>Number(b.gear)-Number(a.gear) || b.level-a.level)) {
        if (!available.has(req.id)) available.set(req.id,(observed.get(req.id) || []).map(r=>({level:r.lvl||0,gear:!!r.gear_up,count:r.cnt??1})));
        const source=available.get(req.id).find(r=>r.count>0 && r.level>=req.level && (!req.gear || r.gear));
        if (!source) return false;
        source.count--;
      }
      return true;
    }

    function evaluate(e,category,record,levels,missing=false, instanceNumber=null) {
      const count = record.cnt ?? 1;
      const locked = record.locked === true;
      const container = record.lvl == null && (category === 'seasonal' || category === 'seasonalType');
      const current = record.lvl ?? 0;
      const targetLevel = levels.at(-1)?.level ?? current;
      const next = levels.find(level=>level.level > current);
      const active = record.timer != null && !!next;
      const remaining = {}, full = {}, altCosts={};
      let seconds = 0, totalSeconds = 0, uncertain=false;
      for (const level of container ? [] : levels) {
        const value = price(e,level);
        uncertain ||= value.seconds == null || value.costs == null || Object.values(value.costs || {}).some(v=>v==null);
        totalSeconds += (value.seconds ?? 0)*count;
        addCosts(full,value.costs,count);
        if (level.level <= current) continue;
        if (active && level === next) {
          seconds += record.timer*count;
        } else {
          seconds += (value.seconds ?? 0)*count;
          addCosts(remaining,value.costs,count);
          if (level.altResource && Object.keys(value.costs || {}).length===1) {
            addCosts(altCosts,{[level.altResource]:Object.values(value.costs)[0]},count);
          }
        }
      }
      if (uncertain) warnings.add(e.name + ' 含未校验的时间或费用，只累计有数据的项目。');
      const displayName=instanceNumber ? e.name+'（第'+instanceNumber+'座）' : e.name;
      const row = {
        key:e.village + ':' + category + ':' + e.id + ':' + rows.length,groupKey:groupKey(e,category),id:e.id,
        name:displayName,village:e.village,category,level:container?null:current,targetLevel:container?null:targetLevel,count,missing,locked,
        seconds,totalSeconds:Math.max(seconds,totalSeconds),costs:remaining,totalCosts:full,alternativeCosts:altCosts,
        complete:!missing && (container || !next),container,instanceNumber,
        levelSteps:container?0:levels.length*count,completedSteps:container?0:levels.filter(l=>l.level<=current).length*count,
        helperRecurrent:record.helper_recurrent === true,gearUp:!!record.gear_up,
        timer:active ? record.timer : null, uncertain,
        ...(record.baseLevel != null ? {baseLevel:record.baseLevel} : {})
      };
      addRow(row);
      if (category === 'helper' && !missing) {
        const stats = levels.find(l=>l.level === current)?.stats || {};
        const perDay = Number(stats.BoostMultiplier || 0)*Number(stats.BoostTimeSeconds || 0);
        if (e.key === 'BuilderApprentice') helpers.builderSecondsPerDay = perDay;
        if (e.key === 'ResearchApprentice') helpers.researchSecondsPerDay = perDay;
      }
      const kind = BOOK[category];
      if (kind && next && e.village === 'home' && !missing &&
          (active || (next.th != null && next.th <= currentLevels.home && sourceRequirementsMet(e,next)))) {
        const saved = active ? record.timer : price(e,next).seconds;
        if (saved > 0 && (!bookSuggestions[kind] || bookSuggestions[kind].seconds < saved)) {
          bookSuggestions[kind] = {id:e.id,name:e.name,seconds:saved,level:current,nextLevel:next.level,active};
        }
      }
    }

    for (const e of catalog.entities) {
      const records = observed.get(e.id) || [];
      const observedLevel = records.reduce((max,r)=>Math.max(max,r.lvl ?? 0),0);
      // A preview item may be exported as level 1 even before it can be obtained.
      // Keep ID matching intact and honor a real upgrade in a newer snapshot.
      if (e.previewOnly && observedLevel <= 1) continue;
      const levels = allowedLevels(e,e.levels || [],observedLevel);
      let ordinal=0;
      function addInstances(record,missing=false) {
        let count=record.cnt ?? 1;
        if (e.instanceBuilds?.length) {
          while (count>0 && ordinal<e.instanceBuilds.length) {
            const number=++ordinal;
            const build=e.instanceBuilds.find(b=>b.number===number);
            const specific=levels.map(l=>l.level===1 && build ? build:l);
            evaluate(e,e.category,{...record,cnt:1},specific,missing,number);
            count--;
          }
          if (count) warnings.add(e.name+' 超出目录中已知的建造座数，超出部分的建造成本待核对。');
        }
        if (count) evaluate(e,e.category,{...record,cnt:count},levels,missing);
      }
      const maxBase=levels.at(-1)?.level ?? 0;
      const chargeBase=(e.supercharge || []).reduce((best,l)=>
        l.requiresLevel<=maxBase && l.th<=targetLevels[e.village] ? Math.max(best,l.requiresLevel) : best,0);
      const targetCharges=chargeBase ? (e.supercharge || []).filter(l=>l.requiresLevel===chargeBase && l.th<=targetLevels[e.village]) : [];
      for (const record of records) {
        if (record.lvl == null && !['seasonal','seasonalType'].includes(e.category)) {
          warnings.add(e.name+' 缺少当前等级，已略过该条进度。');
          continue;
        }
        if (record.lvl != null && e.levels.length && record.lvl > e.levels.at(-1).level) {
          warnings.add(e.name+' 的导出等级超过目录最高等级，按已知上限统计。');
        }
        const phases=allowedLevels(e,(e.supercharge || []).filter(l=>l.requiresLevel===record.lvl),record.supercharge || 0);
        let timerKind=null;
        const retired = retiredCharge(e, record);
        if (retired && (record.supercharge || record.timer != null)) {
          warnings.add(e.name + '已取消超级充能，旧快照中的充能记录不计入队列和进度。');
        }
        if (record.timer != null && !retired) {
          const timer = state.timerFor(record,e);
          timerKind = timer.category;
          if (timerKind==='pending') warnings.add(e.name+' 有倒计时，但无法唯一判断永久升级、改装或充能；队列保留该计时，永久工期不按它扣减。');
          queue.push({
            id:e.id,name:e.name,village:e.village,category:timerKind,level:timerKind==='supercharge'?record.supercharge:record.lvl,
            nextLevel:timer.nextLevel,count:record.cnt??1,
            seconds:record.timer,finishAt:timer.finishAt,helperRecurrent:record.helper_recurrent===true,
            uncertain:timerKind==='pending',
            ...(timerKind==='supercharge' ? {baseLevel:record.lvl} : {})
          });
        }
        addInstances(timerKind===e.category ? record : {...record,timer:null});
        if (phases.length || (record.supercharge && !e.retiredSupercharge)) {
          evaluate(e,'supercharge',{lvl:record.supercharge ?? 0,cnt:record.cnt ?? 1,timer:timerKind==='supercharge'?record.timer:null,baseLevel:record.lvl},phases);
        } else if (targetCharges.length && record.lvl<chargeBase) {
          evaluate(e,'supercharge',{lvl:0,cnt:record.cnt??1,locked:true,baseLevel:record.lvl},targetCharges);
        }
      }
      if (levels.length && supplied.has(groupKey(e,e.category)) && !PERIODIC.has(e.category)) {
        // Only the quota table can establish a missing physical building.
        const physical = ['building','wall','trap'].includes(e.category);
        const desired = physical ? Math.max(0,(quotas[e.village][e.id] ?? 0) - (consumed.get(e.id) || 0)) : 1;
        const missing = desired - (recordCount.get(e.id) || 0);
        if (missing > 0) {
          addInstances({lvl:0,cnt:missing},true);
          if (targetCharges.length) evaluate(e,'supercharge',{lvl:0,cnt:missing,locked:true},targetCharges,true);
        }
      }
    }
    let builderSeconds=0,researchSeconds=0;
    const costs={}, totalCosts={};
    for (const g of groups.values()) {
      g.progress = g.totalSeconds ? fraction(g.totalSeconds-g.seconds,g.totalSeconds) : fraction(g.completedSteps,g.levelSteps);
      if (g.village !== 'home' || !g.permanent) continue;
      addCosts(costs,g.costs);addCosts(totalCosts,g.totalCosts);
      if (BUILDERS.has(g.category)) builderSeconds+=g.seconds;
      if (LAB.has(g.category)) researchSeconds+=g.seconds;
    }
    const deficits = {};
    for (const [resource,have] of Object.entries(options.inventory || {})) if (owns(costs,resource)) deficits[resource] = Math.max(0,costs[resource]-have);
    const withHelpers = options.helpers === true;
    const builderDays=builderSeconds/(builders*DAY+(withHelpers?helpers.builderSecondsPerDay:0));
    const researchDays=researchSeconds/(DAY+(withHelpers?helpers.researchSecondsPerDay:0));
    queue.sort((a,b)=>a.seconds-b.seconds||a.id-b.id);
    return {townHall,builderHall,targetTownHall,targetBuilderHall,timestamp,groups:[...groups.values()],rows,queue,costs,totalCosts,deficits,
      helpers,builderSeconds,researchSeconds,builderDays,researchDays,bookSuggestions,coverage,missingSections,warnings:[...warnings],consumed:Object.fromEntries(consumed)};
  }

  function visitTimers(data, original, visit) {
    function visitList(list, source, village, allowed, nested) {
      list.forEach((record, i) => {
        if (record.timer != null) visit(record, source[i], village, allowed);
        if (nested && record[nested]) {
          const types = nested === 'types';
          visitList(record[nested], source[i][nested], village, [types ? 'seasonalType' : 'seasonalModule'], types ? 'modules' : null);
        }
      });
    }
    for (const [section,[village,allowed]] of Object.entries(SECTIONS)) {
      if (data[section]) visitList(data[section], original[section], village, allowed, section === 'buildings' ? 'types' : null);
    }
  }

  function advanceSnapshot(input, nowSeconds, catalog = globalThis.COCCatalog) {
    const original = parse(input);
    const ts = original.timestamp ?? null;
    const elapsed = ts != null && Number.isFinite(nowSeconds) ? Math.max(0, Math.floor(nowSeconds - ts)) : 0;
    let activeRemaining = 0;
    if (!elapsed) {
      visitTimers(original, original, record => {
        if (record.timer > 0 && !retiredCharge(catalog?.entities?.find(e => e.id === record.data), record)) {
          activeRemaining += record.cnt ?? 1;
        }
      });
      return {data:original, elapsedSeconds:0, effectiveTimestamp:ts, completed:[], activeRemaining};
    }
    if (!catalog?.meta || !Array.isArray(catalog.entities) || !catalog.entities.length) {
      throw new Error('请先加载国服游戏数据。');
    }

    const rolled = JSON.parse(JSON.stringify(original));
    rolled.timestamp = ts + elapsed;
    const state = villageState(original, catalog);
    const completed = [];
    visitTimers(rolled, original, (record, before, village, allowed) => {
      const entity = state.entities.get(record.data);
      const valid = entity && entity.village === village && allowed.includes(entity.category);
      if (valid && retiredCharge(entity, before)) {
        delete record.timer;
        return;
      }
      const timer = state.timerFor(before, valid ? entity : null);
      const remaining = Math.max(0, timer.finishAt - rolled.timestamp);
      if (remaining > 0 || timer.category === 'pending') {
        record.timer = remaining;
        // When a town hall finishes, old timers still refer to what could be started at export.
        Object.defineProperty(record, exportTimer, {value:timer});
        if (remaining > 0) activeRemaining += record.cnt ?? 1;
        return;
      }
      const charge = timer.category === 'supercharge';
      const key = charge ? 'supercharge' : 'lvl';
      const fromLevel = record[key];
      record[key] = timer.nextLevel;
      delete record.timer;
      completed.push({
        id:entity.id, name:entity.name, village, category:timer.category, fromLevel, toLevel:timer.nextLevel,
        ...(charge ? {baseLevel:record.lvl} : {}), count:record.cnt ?? 1, finishedAt:timer.finishAt
      });
    });

    completed.sort((a, b) => a.finishedAt - b.finishedAt || a.id - b.id);
    return {
      data: rolled,
      elapsedSeconds: elapsed,
      effectiveTimestamp: rolled.timestamp,
      completed,
      activeRemaining
    };
  }

  const api = Object.freeze({parse,calculate,advanceSnapshot,priceLevel,discountApplies,categories:Object.freeze(CATEGORIES)});
  globalThis.COCProgress = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

