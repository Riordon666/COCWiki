(() => {
  'use strict';

  const villages = { home: '家乡', builder: '夜世界' };
  const catOrder = [
    'building', 'trap', 'tempTrap', 'wall', 'unit', 'superUnit', 'tempUnit', 'squad', 'siege', 'spell', 'tempSpell',
    'hero', 'pet', 'equipment', 'guardian', 'helper',
    'seasonal', 'seasonalType', 'seasonalModule'
  ];
  const catColors = {
    building: '#2563eb', trap: '#dc4c4c', wall: '#64748b',
    unit: '#ea580c', tempUnit: '#0284c7', squad: '#d97706', siege: '#b45309', spell: '#7c3aed',
    superUnit: '#b77912', tempTrap: '#b84355', tempSpell: '#7454b8',
    hero: '#eab308', pet: '#0ea5e9', equipment: '#9333ea',
    guardian: '#0d9488', helper: '#16a34a',
    seasonal: '#db2777', seasonalType: '#db2777', seasonalModule: '#db2777'
  };
  const referenceCategories = { superUnit: '超级兵种', tempSpell: '限时法术', tempTrap: '限时陷阱' };
  const costShortLabels = {
    CommonOre: { text: '闪亮', cls: 'r-common-ore' },
    RareOre: { text: '璀璨', cls: 'r-rare-ore' },
    EpicOre: { text: '星辉', cls: 'r-epic-ore' },
    Gold2: { text: '夜金', cls: 'r-bb-gold' },
    Elixir2: { text: '夜水', cls: 'r-bb-elixir' },
    BuilderGold: { text: '夜金', cls: 'r-bb-gold' },
    BuilderElixir: { text: '夜水', cls: 'r-bb-elixir' }
  };
  const sortOptions = [
    ['id-desc', '按 ID · 新→旧'],
    ['id-asc', '按 ID · 旧→新'],
    ['time-desc', '推出时间 · 新→旧'],
    ['time-asc', '推出时间 · 旧→新'],
    ['th-desc', '解锁大本 · 高→低'],
    ['th-asc', '解锁大本 · 低→高'],
    ['name-asc', '名称首字母 · A→Z']
  ];
  const prevChevronSVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const nextChevronSVG = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const collator = new Intl.Collator('zh-CN', { numeric: true });
  const integer = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
  const squadStatUnits = {
    SquadSplashDamageCap: ' 人', SquadTrapShieldPercent: '%',
    SquadInvisibilitySeconds: ' 秒', SquadInvulnerabilitySeconds: ' 秒'
  };
  const mounted = new WeakMap();
  let currentView;
  const catalogRoute = '#wiki/upgrade';
  const entryRoute = id => catalogRoute + '/' + encodeURIComponent(id);

  function navigate(id = '') {
    currentView?.(String(id));
  }

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function option(value, label, selected, disabled = false) {
    return '<option value="' + escape(value) + '"' +
      (String(value) === String(selected) ? ' selected' : '') +
      (disabled ? ' disabled' : '') + '>' + escape(label) + '</option>';
  }

  const indexCache = new WeakMap();

  function getCatalogIndex(catalog) {
    if (indexCache.has(catalog)) return indexCache.get(catalog);
    const meta = catalog?.meta || {};
    const entities = Array.isArray(catalog?.entities) ? catalog.entities : [];
    const byId = new Map(entities.map(entity => [String(entity.id), entity]));
    const seasonalParent = new Map();
    for (const entity of entities) {
      if (entity.category === 'seasonal' && !seasonalParent.has(entity.village)) {
        seasonalParent.set(entity.village, entity);
      }
    }
    const moduleOwners = new Map();
    for (const type of entities.filter(entity => entity.category === 'seasonalType')) {
      for (const id of type.modules || []) moduleOwners.set(String(id), type);
    }
    const directory = entities.filter(entity => !moduleOwners.has(String(entity.id)));
    const trackedIds = new Map();
    const quotasByHall = new Map();
    const hallsByVillage = new Map();
    for (const [village, byHall] of Object.entries(meta.quotas || {})) {
      const halls = Object.keys(byHall || {}).map(Number).filter(n => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
      hallsByVillage.set(village, halls);
      const tracked = new Set();
      const map = new Map();
      const running = {};
      const maxHall = halls.at(-1) || 0;
      for (let h = 1; h <= maxHall; h++) {
        const update = byHall[h];
        if (update) {
          for (const [id, count] of Object.entries(update)) {
            tracked.add(String(id));
            if (count != null) running[String(id)] = count;
          }
        }
        map.set(h, { ...running });
      }
      trackedIds.set(village, tracked);
      quotasByHall.set(village, map);
    }
    const firstHallCache = new Map();
    const index = { catalog, meta, entities, byId, seasonalParent, moduleOwners, directory, trackedIds, quotasByHall, hallsByVillage, firstHallCache };
    if (catalog && typeof catalog === 'object') indexCache.set(catalog, index);
    return index;
  }

  function directoryCategory(entity) {
    return ['seasonalType', 'seasonalModule'].includes(entity.category) ? 'seasonal' : entity.category;
  }

  function directoryEntries(catalog) {
    return getCatalogIndex(catalog).directory;
  }

  function moduleLabel(type, part) {
    if (part.shortLabel) return part.shortLabel;
    return part.name.startsWith(type.name) ? part.name.slice(type.name.length) || part.name : part.name;
  }

  function sumPrices(prices) {
    let seconds = 0, costs = {};
    for (const price of prices) {
      seconds = seconds !== null && Number.isFinite(price.seconds) ? seconds + price.seconds : null;
      if (!costs) continue;
      if (!price.costs || Object.values(price.costs).some(amount => !Number.isFinite(amount))) costs = null;
      else for (const [resource, amount] of Object.entries(price.costs)) costs[resource] = (costs[resource] || 0) + amount;
    }
    return { seconds, costs };
  }

  function moduleLevels(catalog, type, discount) {
    const byLevel = new Map();
    const index = getCatalogIndex(catalog);
    for (const id of type.modules || []) {
      const part = index.byId.get(String(id));
      for (const level of part?.levels || []) {
        if (!byLevel.has(level.level)) byLevel.set(level.level, []);
        byLevel.get(level.level).push({ part, level, price: globalThis.COCProgress.priceLevel(part, level, discount) });
      }
    }
    return Array.from(byLevel, ([level, parts]) => ({
      level, parts,
      th: parts.every(p => Number.isFinite(p.level.th)) ? Math.max(...parts.map(p => p.level.th)) : null,
      ...sumPrices(parts.map(p => p.price))
    })).sort((a, b) => a.level - b.level);
  }

  function quotaOwner(index, entity) {
    if (!entity) return null;
    if (entity.category === 'seasonalType' || entity.category === 'seasonalModule') {
      return index.seasonalParent.get(entity.village) || null;
    }
    return entity;
  }

  function quotaAt(catalog, entity, hall) {
    const index = getCatalogIndex(catalog);
    const owner = quotaOwner(index, entity);
    if (!owner) return null;
    const tracked = index.trackedIds.get(owner.village);
    if (!tracked || !tracked.has(String(owner.id))) return null;
    const h = Number(hall);
    if (!Number.isInteger(h) || h <= 0) return null;
    const hallMap = index.quotasByHall.get(owner.village);
    if (!hallMap || !hallMap.size) return null;
    const maxHall = index.hallsByVillage.get(owner.village)?.at(-1) || 0;
    const clamped = Math.min(h, maxHall);
    return hallMap.get(clamped)?.[String(owner.id)] ?? 0;
  }

  function firstPlacementHall(catalog, entity) {
    const index = getCatalogIndex(catalog);
    const owner = quotaOwner(index, entity);
    if (!owner) return null;
    const tracked = index.trackedIds.get(owner.village);
    if (!tracked || !tracked.has(String(owner.id))) return null;
    const cacheKey = owner.village + ':' + owner.id;
    if (index.firstHallCache.has(cacheKey)) return index.firstHallCache.get(cacheKey);
    const halls = index.hallsByVillage.get(owner.village) || [];
    let found = Infinity;
    for (const h of halls) {
      if ((index.quotasByHall.get(owner.village)?.get(h)?.[String(owner.id)] ?? 0) > 0) {
        found = h;
        break;
      }
    }
    index.firstHallCache.set(cacheKey, found);
    return found;
  }

  function effectiveLevelHall(catalog, entity, level) {
    if (!Number.isFinite(level?.th)) return null;
    const placementTh = firstPlacementHall(catalog, entity);
    if (placementTh === Infinity) return null;
    return placementTh != null ? Math.max(level.th, placementTh) : level.th;
  }

  function levelAllowedAtHall(catalog, entity, level, hall) {
    if (hall == null || hall === '') return true;
    const h = Number(hall);
    if (!Number.isInteger(h) || h <= 0) return true;
    const q = quotaAt(catalog, entity, h);
    if (q !== null && q <= 0) return false;
    const effTh = effectiveLevelHall(catalog, entity, level);
    return Number.isFinite(effTh) && effTh <= h;
  }

  function entityAvailableAtHall(catalog, entity, hall) {
    if (!entity) return false;
    if (hall == null || hall === '') return true;
    const h = Number(hall);
    if (!Number.isInteger(h) || h <= 0) return true;
    const q = quotaAt(catalog, entity, h);
    if (q !== null && q <= 0) return false;
    if (entity.levels?.length) {
      return entity.levels.some(level => levelAllowedAtHall(catalog, entity, level, h));
    }
    const index = getCatalogIndex(catalog);
    const modules = (entity.modules || []).map(id => index.byId.get(String(id))).filter(Boolean);
    return modules.some(module => entityAvailableAtHall(catalog, module, h));
  }

  function instanceAllowedAtHall(catalog, entity, build, hall) {
    if (!build) return false;
    if (hall == null || hall === '') return true;
    const h = Number(hall);
    if (!Number.isInteger(h) || h <= 0) return true;
    const q = quotaAt(catalog, entity, h);
    if (q !== null && build.number > q) return false;
    return !Number.isFinite(build.th) || build.th <= h;
  }

  function clampInstance(catalog, entity, currentInstance, hall) {
    const builds = entity?.instanceBuilds;
    if (!Array.isArray(builds) || !builds.length) return 1;
    const allowed = builds.filter(build => instanceAllowedAtHall(catalog, entity, build, hall));
    if (allowed.some(build => build.number === currentInstance)) return currentInstance;
    return allowed[0]?.number ?? builds[0].number;
  }

  function unlockHall(catalog, entity, rows) {
    const index = getCatalogIndex(catalog);
    const list = Array.isArray(rows) ? rows : (entity?.levels || []);
    let best = Infinity;
    for (const level of list) {
      const th = effectiveLevelHall(catalog, entity, level);
      if (Number.isFinite(th) && th < best) best = th;
    }
    if (best !== Infinity) return best;
    if (entity?.modules?.length) {
      for (const id of entity.modules) {
        const mod = index.byId.get(String(id));
        const modTh = mod ? unlockHall(catalog, mod, mod.levels) : null;
        if (Number.isFinite(modTh) && modTh < best) best = modTh;
      }
      if (best !== Infinity) return best;
    }
    const placementTh = firstPlacementHall(catalog, entity);
    return Number.isFinite(placementTh) ? placementTh : null;
  }

  function duration(value) {
    if (!Number.isFinite(value)) return '待核对';
    let remaining = Math.round(value);
    if (!remaining) return '即时';
    const units = [];
    for (const [seconds, suffix] of [[86400, '天'], [3600, '小时'], [60, '分'], [1, '秒']]) {
      const amount = Math.floor(remaining / seconds);
      if (amount) units.push(amount + suffix);
      remaining %= seconds;
    }
    return units.join(' ');
  }

  function searchable(value) {
    return String(value ?? '').normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
  }

  const assetUrl = globalThis.COCAssetUrl ?? (path => path);

  function iconMap() {
    return globalThis.COCWikiIcons || { entities: {}, resources: {} };
  }

  function entityImg(id, size, cls, fallbackSrc, monogram, level) {
    const lvSrc = level != null && globalThis.COCWikiLevelIcons?.get
      ? globalThis.COCWikiLevelIcons.get(String(id), level)
      : '';
    const src = lvSrc || iconMap().entities?.[String(id)] || fallbackSrc;
    if (!src) {
      if (monogram) {
        return '<span class="cw-temp-monogram ' + (cls || '') + '" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true"><b>' + escape(monogram) + '</b><small>待补图</small></span>';
      }
      return '<span class="cw-icon-fallback ' + (cls || '') + '" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true">?</span>';
    }
    return '<img class="cw-item-img ' + (cls || '') + '" src="' + escape(assetUrl(src)) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" loading="lazy" decoding="async">';
  }

  function resImg(key, size = 16) {
    const mapKey = key === 'BuilderGold' ? 'Gold2' : key === 'BuilderElixir' ? 'Elixir2' : key === 'Gems' ? 'Diamonds' : key;
    const src = iconMap().resources?.[mapKey];
    if (!src) return '';
    return '<img class="cw-res-img" src="' + escape(assetUrl(src)) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" decoding="async">';
  }

  function rarityBadge(entity, craftedMeta) {
    if (entity.category === 'superUnit') return '<span class="cw-rarity r-super">超级</span>';
    if (entity.previewOnly) return '<span class="cw-rarity r-crafted-upcoming">预埋</span>';
    if (entity.configurationOnly) return '<span class="cw-rarity r-config">配置待核</span>';
    if (entity.temporary && entity.region?.includes('预埋')) return '<span class="cw-rarity r-crafted-upcoming">预埋</span>';
    if (entity.temporary || ['tempUnit', 'tempTrap', 'tempSpell'].includes(entity.category)) return '<span class="cw-rarity r-temp">限时</span>';
    if (entity.category === 'seasonalType') {
      const info = craftedMeta?.[String(entity.id)];
      if (info) {
        if (info.statusTone === 'active') return '<span class="cw-rarity r-crafted-active">' + escape(info.phaseTitle) + ' · 现役</span>';
        if (info.statusTone === 'upcoming') return '<span class="cw-rarity r-crafted-upcoming">' + escape(info.phaseTitle) + ' · 预埋</span>';
        return '<span class="cw-rarity r-crafted-archive">' + escape(info.phaseTitle) + '</span>';
      }
    }
    const r = String(entity.rarity || '').toUpperCase();
    if (r === 'LEGENDARY') return '<span class="cw-rarity r-legendary">传奇</span>';
    if (r === 'EPIC') return '<span class="cw-rarity r-epic">史诗</span>';
    if (r === 'COMMON') return '<span class="cw-rarity r-common">普通</span>';
    return '';
  }

  function mount(container, rawCatalog, id = '') {
    if (mounted.has(container)) {
      currentView = mounted.get(container);
      navigate(id);
      return;
    }
    if (!rawCatalog?.meta || !Array.isArray(rawCatalog.entities) || !rawCatalog.entities.length || !globalThis.COCProgress?.priceLevel) {
      throw new Error('国服升级数据或计算脚本尚未加载完成');
    }
    const tempBundle = globalThis.COCTempTroops;
    const extraTemp = Array.isArray(rawCatalog.tempEntities)
      ? rawCatalog.tempEntities
      : (rawCatalog === globalThis.COCCatalog && Array.isArray(tempBundle?.items) ? tempBundle.items : []);
    const references = rawCatalog.referenceEntities ?? (rawCatalog === globalThis.COCCatalog
      ? [...(globalThis.COCSuperTroops?.items || []), ...(globalThis.COCTempExtras?.items || [])] : []);
    const craftedBundle = globalThis.COCCraftedDefenses;
    const useCrafted = rawCatalog === globalThis.COCCatalog || Boolean(rawCatalog.craftedEntities);
    const extraCrafted = Array.isArray(rawCatalog.craftedEntities)
      ? rawCatalog.craftedEntities
      : (useCrafted && Array.isArray(craftedBundle?.entities) ? craftedBundle.entities : []);
    const craftedPhases = useCrafted && Array.isArray(craftedBundle?.phases) ? craftedBundle.phases : [];
    const craftedMeta = useCrafted && craftedBundle?.metaById ? craftedBundle.metaById : {};
    const craftedPhaseById = new Map();
    for (const ph of craftedPhases) {
      for (const aid of ph.ids || []) craftedPhaseById.set(String(aid), ph);
    }
    const catalog = (extraTemp.length || extraCrafted.length || references.length)
      ? {
          ...rawCatalog,
          meta: {
            ...rawCatalog.meta,
            categories: {
              ...rawCatalog.meta.categories,
              ...referenceCategories,
              ...(extraTemp.length ? { ...(tempBundle?.categories || {}), tempUnit: '限时兵种' } : {})
            },
            stats: {
              ...rawCatalog.meta.stats,
              ...(extraTemp.length ? (tempBundle?.stats || {}) : {})
            }
          },
          entities: [...rawCatalog.entities, ...extraTemp, ...extraCrafted, ...references]
        }
      : rawCatalog;
    const { meta, entities } = catalog;
    const byId = new Map(entities.map(entity => [String(entity.id), entity]));
    const categories = { ...meta.categories, seasonal: '精工防御' };
    const resources = meta.resources || {};
    const stats = meta.stats || {};
    const title = (dict, key) => dict[key] || key;

    const catRank = cat => {
      const idx = catOrder.indexOf(cat);
      return idx === -1 ? 99 : idx;
    };
    const compareId = (a, b, desc) => {
      const na = Number(a.globalId ?? a.id), nb = Number(b.globalId ?? b.id);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return desc ? nb - na : na - nb;
      const ra = String(a.released || ''), rb = String(b.released || '');
      if (ra !== rb) return desc ? rb.localeCompare(ra) : ra.localeCompare(rb);
      return collator.compare(a.name, b.name);
    };
    const sorted = [...directoryEntries(catalog)].sort((a, b) =>
      (a.village === b.village ? 0 : a.village === 'home' ? -1 : 1) ||
      catRank(directoryCategory(a)) - catRank(directoryCategory(b)) ||
      catRank(a.category) - catRank(b.category) ||
      collator.compare(a.name, b.name) ||
      compareId(a, b, false)
    );
    const tempCount = sorted.filter(entity => entity.temporary || entity.category === 'tempUnit').length;
    const extraCraftedTypeCount = extraCrafted.filter(entity => entity.category === 'seasonalType').length;
    const unlockThMap = new Map(sorted.map(entity => [entity.id, unlockHall(catalog, entity)]));
    const releaseMap = globalThis.COCWikiReleases || {};
    const cnEvents = globalThis.COCUpcomingCatalog?.cnEventSchedules || {};
    // The CN directory sorts by local availability. The release map records the first launch across regions.
    const releaseDateOf = entity => String(cnEvents[entity.id]?.start?.slice(0, 10) || entity.released || releaseMap[String(entity.id)] || '');
    // Keep planned releases distinguishable after their target date until the source is updated.
    const releaseIsEstimated = entity => entity.region?.includes('预埋') ||
      craftedMeta[String(entity.id)]?.statusTone === 'upcoming' ||
      (globalThis.COCWikiReleaseEstimates?.[entity.id] != null && globalThis.COCWikiReleaseEstimates[entity.id] === releaseDateOf(entity));
    const compareDate = (a, b, desc) => {
      const da = releaseDateOf(a), db = releaseDateOf(b);
      if (da !== db) {
        if (!da) return 1;
        if (!db) return -1;
        return desc ? db.localeCompare(da) : da.localeCompare(db);
      }
      return compareId(a, b, desc);
    };
    const compareWithinGroup = (a, b, mode) => {
      if (mode === 'id-desc') return compareId(a, b, true);
      if (mode === 'id-asc') return compareId(a, b, false);
      if (mode === 'time-desc') return compareDate(a, b, true);
      if (mode === 'time-asc') return compareDate(a, b, false);
      if (mode === 'th-desc' || mode === 'th-asc') {
        const ta = unlockThMap.get(a.id);
        const tb = unlockThMap.get(b.id);
        const ha = Number.isFinite(ta);
        const hb = Number.isFinite(tb);
        if (ha !== hb) return ha ? -1 : 1;
        if (ha && ta !== tb) return mode === 'th-desc' ? tb - ta : ta - tb;
        return compareId(a, b, mode === 'th-desc');
      }
      return (catRank(a.category) - catRank(b.category)) || collator.compare(a.name, b.name) || compareId(a, b, false);
    };
    const tokens = new Map(sorted.map(entity => {
      const cmeta = craftedMeta[String(entity.id)];
      const names = [entity, ...modulesOf(entity)].flatMap(item => [
        item.name, item.key, item.id, meta.categories?.[item.category],
        ...(item.aliases || []), item.eventName, item.region, item.licence?.originalName, item.summon?.name, item.summon?.key
      ]);
      if (cmeta) names.push(cmeta.phaseTitle, cmeta.theme, cmeta.status, cmeta.enName, ...(cmeta.aliases || []));
      return [entity.id, searchable([...names, title(categories, directoryCategory(entity))].join(' '))];
    }));
    let lastDirectory = null;
    let pendingReturn = null;
    let visibleOrdered;
    const s = { moduleId: '', entity: null, detailId: null, detailHall: '', village: '', category: '', th: '', sort: 'id-desc', discount: (globalThis.COCGoldPass?.get() ?? 0), query: '', from: 0, to: 0, stat: '', alt: false, charge: false, instance: 1, previewLevel: null };
    const sortOptionsHtml = sortOptions.map(([val, label]) => option(val, label, s.sort)).join('');
    const superCount = references.filter(item => item.category === 'superUnit').length;
    const tempExtrasCount = references.length - superCount;
    const permCount = sorted.length - tempCount - extraCraftedTypeCount - references.length;
    const headerSummary = (tempCount > 0 || extraCraftedTypeCount > 0 || references.length)
      ? [
          permCount + ' 条常驻',
          extraCraftedTypeCount > 0 ? craftedPhases.length + ' 期精工' : '',
          superCount ? superCount + ' 个超级兵种' : '',
          tempCount + tempExtrasCount > 0 ? (tempCount + tempExtrasCount) + ' 条限时与活动配置' : ''
        ].filter(Boolean).join(' <span aria-hidden="true">·</span> ')
      : sorted.length + ' 个条目';
    container.innerHTML =
      '<section class="cw-wiki cc-look">' +
        '<div data-wiki="directory">' +
          '<header class="cc-look-header"><h2>升级图鉴</h2><p>' + headerSummary + '</p>' +
            '<a class="cc-sneak" href="#wiki/upcoming/cn-19101-update">国服更新速查 →</a></header>' +
          '<div class="cc-look-controls" data-wiki="directory-controls">' +
            '<div class="cc-look-searcher" role="search">' +
              '<svg class="cc-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
              '<input data-wiki="search" type="search" aria-label="查找升级条目" placeholder="搜中文名、英文名或 ID" autocomplete="off">' +
              '<kbd class="cc-search-kbd" aria-hidden="true">/</kbd>' +
              '<button type="button" data-wiki="clear" aria-label="清空搜索" hidden><svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg></button>' +
            '</div>' +
            '<div class="cw-village-switch" role="group" aria-label="村庄筛选">' +
              '<button type="button" data-village="" aria-pressed="true"><img src="assets/icons/clash-shield.png" width="18" height="19" alt="" aria-hidden="true"><span>全部</span></button>' +
              '<button type="button" data-village="home" aria-pressed="false">' + entityImg('1000001', 20) + '<span>家乡</span></button>' +
              '<button type="button" data-village="builder" aria-pressed="false">' + entityImg('1000034', 20) + '<span>夜世界</span></button>' +
            '</div>' +
            '<select class="cc-look-sort" data-wiki="sort" aria-label="升级条目排序方式">' + sortOptionsHtml + '</select>' +
            '<label class="cw-inline-select" data-wiki="hall-control"><span>大本筛选</span><select data-wiki="th" aria-label="按大本等级筛选"></select></label>' +
          '</div>' +
          '<div class="cc-look-layout">' +
            '<nav class="cc-look-nav" data-wiki="cats" aria-label="条目分类"></nav>' +
            '<section class="cc-look-content" aria-label="升级图鉴目录">' +
              '<header class="cc-look-results-header"><h3 tabindex="-1" data-wiki="category-title">全部条目</h3>' +
              '<div class="cc-look-results-meta"><button type="button" class="cc-look-reset-chip" data-wiki="reset-filters" hidden>重置筛选</button>' +
              '<p data-wiki="count" aria-live="polite"></p></div></header>' +
              '<div data-wiki="results" aria-label="匹配条目"></div>' +
            '</section>' +
          '</div>' +
        '</div>' +
        '<article class="cw-detail" data-wiki="detail" aria-label="升级明细" hidden>' +
          '<div class="cw-detail-topbar">' +
            '<a class="cc-look-back" href="' + catalogRoute + '" data-wiki="back">' + prevChevronSVG + '<span>返回<span class="cw-back-more">升级图鉴</span></span></a>' +
            '<div class="cw-detail-nav" data-wiki="detail-nav"></div>' +
          '</div>' +
          '<div data-wiki="detail-head"></div>' +
          '<div class="cw-workspace" data-wiki="workspace">' +
            '<div class="cw-workspace-controls" data-wiki="workspace-controls"></div>' +
            '<div data-wiki="detail-body"></div>' +
          '</div>' +
        '</article>' +
      '</section>';

    const node = key => container.querySelector('[data-wiki="' + key + '"]');
    const thField = node('th'), catBar = node('cats'), resultBox = node('results'), detail = node('detail');
    const detailHead = node('detail-head'), detailBody = node('detail-body'), hallControl = node('hall-control');

    function configureHallSelect() {
      const village = s.detailId ? s.entity?.village : s.village;
      const key = s.detailId ? 'detailHall' : 'th';
      const hallIds = Object.keys(meta.quotas?.[village] || {}).map(Number).filter(n => Number.isInteger(n) && n > 0);
      if (!hallIds.includes(Number(s[key]))) s[key] = '';
      thField.disabled = !hallIds.length;
      thField.innerHTML = option('', village ? '全部大本' : '先选村庄', s[key]) +
        hallIds.sort((a, b) => b - a).map(n => option(n, (village === 'builder' ? '夜本 ' : '大本 ') + n + ' 级', s[key])).join('');
    }

    let previousCategoryMarkup = '';
    function renderCategoryPills(candidates, matched) {
      const available = new Set(candidates.map(directoryCategory));
      if (s.category && !available.has(s.category)) s.category = '';
      const counts = new Map();
      for (const entity of matched) {
        const category = directoryCategory(entity);
        counts.set(category, (counts.get(category) || 0) + 1);
      }
      const ids = [...available].filter(id => counts.has(id) || id === s.category)
        .sort((a, b) => catRank(a) - catRank(b));
      const categoryButton = (id, name, count) =>
        '<button type="button" class="cc-look-nav-button" data-cat="' + escape(id) + '" aria-pressed="' + (s.category === id) + '">' +
        '<span>' + escape(name) + '</span><span class="cc-look-count">' + count + '</span></button>';
      const markup = categoryButton('', '全部条目', matched.length) +
        ids.map(id => categoryButton(id, title(categories, id), counts.get(id) || 0)).join('');
      if (markup === previousCategoryMarkup) return;
      const hadFocus = catBar.contains(document.activeElement);
      const navTop = catBar.scrollTop;
      catBar.innerHTML = markup;
      previousCategoryMarkup = markup;
      catBar.scrollTop = navTop;
      if (hadFocus) catBar.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }

    function gate(level, entity = s.entity) {
      return levelAllowedAtHall(catalog, entity, level, s.detailHall);
    }

    function modulesOf(entity) {
      return (entity.modules || []).map(id => byId.get(String(id))).filter(Boolean);
    }

    function availableAtHall(entity) {
      return entityAvailableAtHall(catalog, entity, s.th);
    }

    function rowsForEntity() {
      if (s.entity.modules?.length) return moduleLevels(catalog, s.entity, s.discount);
      if (s.charge) return s.entity.supercharge || [];
      if (s.entity.instanceBuilds?.length) {
        s.instance = clampInstance(catalog, s.entity, s.instance, s.detailHall);
      }
      const build = s.entity.instanceBuilds?.find(entry => entry.number === s.instance);
      if (!build) return s.entity.levels;
      return s.entity.levels.map(level => level.level === build.level
        ? { ...level, seconds: build.seconds, costs: build.costs, th: build.th } : level);
    }

    function resetRange() {
      if (s.entity?.instanceBuilds?.length) {
        s.instance = clampInstance(catalog, s.entity, s.instance, s.detailHall);
      }
      const rows = rowsForEntity().filter(level => gate(level, s.entity));
      s.from = 0;
      s.to = rows.at(-1)?.level ?? 0;
      s.alt = false;
      s.stat = '';
      s.previewLevel = null;
    }

    function selectEntity(entity) {
      s.entity = entity;
      s.moduleId = '';
      s.charge = false;
      s.instance = clampInstance(catalog, entity, entity?.instanceBuilds?.[0]?.number || 1, s.detailHall);
      if (entity) resetRange();
    }

    function resHTML(costs, iconSize = 15) {
      if (costs == null) return '<span class="cw-muted-tag">待核对</span>';
      const amounts = Object.entries(costs).filter(([, amount]) => amount !== 0);
      if (!amounts.length) return '<span class="cw-muted-tag">无需资源</span>';
      return '<span class="cw-cost-list">' + amounts.map(([key, amount]) => {
        const shortTag = costShortLabels[key];
        return '<span class="cw-cost-chip" title="' + escape(title(resources, key)) + '">' +
          resImg(key, iconSize) +
          (shortTag ? '<span class="cw-res-label ' + shortTag.cls + '">' + shortTag.text + '</span>' : '') +
          '<b>' + (Number.isFinite(amount) ? escape(integer.format(amount)) : '待核对') + '</b>' +
        '</span>';
      }).join('') + '</span>';
    }

    function displayCosts(costs, level) {
      if (!s.alt || !level.altResource || !costs || Object.keys(costs).length !== 1) return costs;
      return { [level.altResource]: Object.values(costs)[0] };
    }

    function requirement(level) {
      const requirements = [];
      const effTh = effectiveLevelHall(catalog, s.entity, level);
      if (Number.isFinite(effTh)) requirements.push((s.entity.village === 'builder' ? '夜本 ' : '大本 ') + effTh);
      else requirements.push('门槛待核对');
      for (const parent of level.requires || []) {
        const requiredEntity = byId.get(String(parent.id));
        requirements.push((requiredEntity?.name || parent.key || '前置建筑') + ' Lv.' + parent.level);
      }
      if (level.requiresLevel) requirements.push('本体 Lv.' + level.requiresLevel);
      return requirements.join(' · ');
    }

    function statText(value, key) {
      if (value == null || value === '') return squadStatUnits[key] ? '未解锁' : '—';
      if (typeof value === 'number') {
        const formatted = integer.format(value);
        if (squadStatUnits[key]) return formatted + squadStatUnits[key];
        return (key === 'AttackSpeedPercentage' || key === 'ShieldProtectionPercent') ? formatted + '%' : formatted;
      }
      if (Array.isArray(value)) return value.join(' / ');
      return typeof value === 'object' ? Object.values(value).join(' / ') : String(value);
    }

    function orderedGroups(matches) {
      if (s.sort === 'time-desc' || s.sort === 'time-asc') {
        return [[...matches].sort((a, b) => compareWithinGroup(a, b, s.sort))];
      }
      const groups = new Map();
      for (const entity of matches) {
        const key = entity.village + '/' + directoryCategory(entity);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entity);
      }
      return Array.from(groups.values(), group => group.sort((a, b) => compareWithinGroup(a, b, s.sort)));
    }

    function layoutSeasonalGroup(orderedGroup) {
      if (!craftedPhases.length || s.sort === 'time-desc' || s.sort === 'time-asc') return null;
      const first = orderedGroup[0];
      if (!first || directoryCategory(first) !== 'seasonal') return null;
      const stations = orderedGroup.filter(item => item.category === 'seasonal');
      const types = orderedGroup.filter(item => item.category === 'seasonalType');
      if (!types.length) return null;
      const byPhase = new Map();
      const unphased = [];
      for (const item of types) {
        const ph = craftedPhaseById.get(String(item.id));
        if (!ph) { unphased.push(item); continue; }
        if (!byPhase.has(ph.phase)) byPhase.set(ph.phase, { phase: ph, items: [] });
        byPhase.get(ph.phase).items.push(item);
      }
      const asc = s.sort === 'id-asc' || s.sort === 'th-asc';
      const buckets = Array.from(byPhase.values()).sort((a, b) => asc ? a.phase.phase - b.phase.phase : b.phase.phase - a.phase.phase);
      for (const bucket of buckets) {
        const order = bucket.phase.ids || [];
        bucket.items.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      }
      const flatOrder = [...stations, ...buckets.flatMap(b => b.items), ...unphased];
      return { stations, buckets, unphased, flatOrder };
    }

    function renderDirectoryCard(e) {
      const fullMax = e.levels?.at(-1)?.level;
      const shown = s.th ? e.levels?.filter(l => levelAllowedAtHall(catalog, e, l, s.th)).at(-1)?.level : fullMax;
      const sub = shown == null ? (e.modules?.length ? e.modules.length + ' 个模块' : '查看详情') : 'Lv.' + shown;
      const badge = rarityBadge(e, craftedMeta);
      const relDate = releaseDateOf(e);
      const datePrefix = e.previewOnly ? '入包 ' : cnEvents[e.id]?.start ? '国服 ' : releaseIsEstimated(e) ? '预计 ' : '';
      const sortMeta = (s.sort === 'id-desc' || s.sort === 'id-asc')
        ? (e.temporary
            ? (e.globalId ? 'ID ' + e.globalId : [e.region, e.released ? e.released.slice(0, 7) : '限时'].filter(Boolean).join(' · '))
            : 'ID ' + e.id)
        : (s.sort === 'time-desc' || s.sort === 'time-asc')
          ? (relDate ? datePrefix + relDate : '时间待核')
          : (s.sort === 'th-desc' || s.sort === 'th-asc') && Number.isFinite(unlockThMap.get(e.id))
            ? (e.village === 'builder' ? '夜本 ' : '大本 ') + unlockThMap.get(e.id)
            : '';
      const itemHeading = (villages[e.village] || e.village) + ' · ' + title(categories, directoryCategory(e));
      const label = [e.name, itemHeading, shown != null ? '当前等级上限 ' + shown : sub].join('，');
      return '<a class="cc-look-card cw-entry" href="' + entryRoute(e.id) + '" data-entity="' + escape(e.id) + '" aria-label="' + escape(label) + '">' +
        '<span class="cc-look-media cw-card-media">' + entityImg(e.id, 92, '', e.icon, e.monogram, shown) + (badge ? '<span class="cw-card-badge">' + badge + '</span>' : '') + '</span>' +
        '<span class="cc-look-name">' + escape(e.name) + '</span>' +
        (shown == null && !e.modules?.length ? '' : '<small class="cw-card-level">' + escape(sub) + '</small>') +
        (sortMeta ? '<small class="cw-card-meta">' + escape(sortMeta) + '</small>' : '') + '</a>';
    }

    function paintMatches() {
      const terms = searchable(s.query).split(/\s+/).filter(Boolean);
      const candidates = sorted.filter(e => (!s.village || e.village === s.village) && availableAtHall(e));
      const matched = terms.length ? candidates.filter(e => terms.every(term => tokens.get(e.id).includes(term))) : candidates;
      renderCategoryPills(candidates, matched);
      const matches = s.category ? matched.filter(e => directoryCategory(e) === s.category) : matched;
      node('category-title').textContent = s.category ? title(categories,s.category) : '全部条目';
      node('count').textContent = '共 ' + matches.length + ' 项';
      node('clear').hidden = !s.query;
      const resetInline = node('reset-filters');
      if (resetInline) resetInline.hidden = !(s.query || s.village || s.category || s.th || s.sort !== 'id-desc');
      if (!matches.length) {
        visibleOrdered = [];
        resultBox.innerHTML = '<div class="cc-look-empty"><p>未找到匹配条目，可调整关键词或筛选条件。</p>' +
          '<button type="button" data-wiki="reset-filters">清除筛选</button></div>';
        return;
      }
      const groups = orderedGroups(matches);
      const groupLayouts = groups.map(group => ({ group, seasonal: layoutSeasonalGroup(group) }));
      visibleOrdered = groupLayouts.flatMap(({ group, seasonal }) => seasonal ? seasonal.flatOrder : group);
      resultBox.innerHTML = groupLayouts.map(({ group: orderedGroup, seasonal }) => {
        const first = orderedGroup[0];
        const heading = (villages[first.village] || first.village) + ' · ' + title(categories,directoryCategory(first));
        const sectionLabel = (s.sort === 'time-desc' || s.sort === 'time-asc')
          ? (s.category ? title(categories, s.category) : '全部条目')
          : heading;
        if (seasonal) {
          const stationBlock = seasonal.stations.length
            ? '<div class="cw-phase-station-row">' +
                '<div class="cc-look-grid cw-phase-station-grid">' + seasonal.stations.map(renderDirectoryCard).join('') + '</div>' +
                '<p class="cw-phase-intro">精制台每期轮换 <b>3 座精工防御为一套</b>，本区已按周期完整归档全部 <b>' + craftedPhases.length + ' 期共 ' + (craftedPhases.length * 3) + ' 座</b>精工防御（含历史轮换、现役第 4 期及 19.32.4 预埋第 5 期）；「村庄进度」仅核算当前现役期。</p>' +
              '</div>'
            : '';
          const phaseBlocks = seasonal.buckets.map(({ phase, items }) =>
            '<div class="cw-phase-set is-' + escape(phase.statusTone) + '" data-crafted-phase="' + escape(phase.phase) + '">' +
              '<div class="cw-phase-head">' +
                '<span class="cw-phase-pill is-' + escape(phase.statusTone) + '">' + escape(phase.title) + ' · ' + escape(phase.status) + '</span>' +
                '<strong class="cw-phase-theme">' + escape(phase.theme) + '</strong>' +
                '<span class="cw-phase-period">' + escape(phase.period) + '</span>' +
              '</div>' +
              '<div class="cc-look-grid cw-phase-grid">' + items.map(renderDirectoryCard).join('') + '</div>' +
            '</div>'
          ).join('');
          const unphasedBlock = seasonal.unphased.length
            ? '<div class="cc-look-grid">' + seasonal.unphased.map(renderDirectoryCard).join('') + '</div>'
            : '';
          return '<section class="cc-look-section cw-seasonal-section" aria-label="' + escape(sectionLabel) + '">' +
            (groups.length > 1 ? '<h4>' + escape(heading) + '<span>' + orderedGroup.length + '</span></h4>' : '') +
            stationBlock + '<div class="cw-phase-list">' + phaseBlocks + '</div>' + unphasedBlock + '</section>';
        }
        return '<section class="cc-look-section" aria-label="' + escape(sectionLabel) + '">' +
          (groups.length > 1 ? '<h4>' + escape(heading) + '<span>' + orderedGroup.length + '</span></h4>' : '') +
          '<div class="cc-look-grid">' + orderedGroup.map(renderDirectoryCard).join('') + '</div></section>';
      }).join('');
    }

    function getDetailNeighbors(entity) {
      if (!entity) return { prev: null, next: null };
      // A direct link can open the details before the directory is rendered.
      const pool = visibleOrdered ??= orderedGroups(sorted).flatMap(group => {
        const seasonal = layoutSeasonalGroup(group);
        return seasonal ? seasonal.flatOrder : group;
      });
      const idx = pool.findIndex(item => String(item.id) === String(entity.id));
      if (idx === -1 || pool.length <= 1) return { prev: null, next: null };
      return {
        prev: pool[(idx - 1 + pool.length) % pool.length],
        next: pool[(idx + 1) % pool.length]
      };
    }

    function paintReference(entity) {
      const licence = entity.licence;
      const category = title(categories, entity.category);
      const rows = entity.levels;
      const latest = rows.at(-1);
      const kpi = (label, value) => '<span>' + escape(label) + ' <b>' + escape(value) + '</b></span>';
      const linkedHero = (id, label) => '<a class="cw-ref-hero-chip" data-entity="' + escape(id) + '" href="' + entryRoute(id) + '">' +
        entityImg(id, 20) + '<span>' + escape(label) + '</span><span aria-hidden="true">↗</span></a>';
      const original = licence && byId.get(String(licence.originalId));
      const originalLink = original ? linkedHero(original.id, original.name) : '<b>' + escape(licence?.originalName || '') + '</b>';
      const linkedSpellEntity = entity.linkedSpell && byId.get(String(entity.linkedSpell));
      const hero = licence
        ? '<span>强化原型 ' + originalLink + '</span>' +
          kpi('强化门槛', '大本 ' + licence.minHall + ' 级起 · ' + licence.originalName + ' Lv.' + licence.minLevel + '+') +
          '<span>强化消耗 ' + resImg(licence.resource) + '<b>' + integer.format(licence.cost) + ' ' + escape(title(resources, licence.resource)) + ' 或 1 瓶超级药水</b></span>' +
          kpi('强化时长', licence.hours + ' 小时') + kpi('占用空间', latest.stats['占用空间'])
        : kpi('历史活动', entity.eventName) + (linkedSpellEntity
            ? '<span>触发法术 ' + linkedHero(linkedSpellEntity.id, linkedSpellEntity.name) + '</span>' : '');
      const date = releaseDateOf(entity);
      detailHead.innerHTML = '<header class="cw-entity-hero cw-reference-hero" style="--cat:' + catColors[entity.category] + '">' +
        '<div class="cw-hero-icon">' + entityImg(entity.id, 84) + '</div><div class="cw-hero-main"><div class="cw-hero-pills">' +
        '<span class="cw-pill cw-pill-vil">' + escape(villages[entity.village] || entity.village) + '</span>' +
        '<span class="cw-pill cw-pill-cat"><i></i>' + escape(category) + '</span>' + rarityBadge(entity, craftedMeta) +
        '<span class="cw-hero-id">' + escape(entity.sourceVersion) + ' · ID ' + escape(entity.id) + '</span></div>' +
        '<h3 tabindex="-1">' + escape(entity.name) + ' <small lang="en">' + escape(entity.key) + '</small></h3>' +
        '<div class="cw-hero-kpis">' + hero + (date ? kpi('国际服推出', date) : '') + '</div></div></header>';

      const keys = [...new Set(rows.flatMap(row => Object.keys(row.stats)))];
      const fixed = keys.filter(key => rows.length > 1 && rows.every(row => row.stats[key] === rows[0].stats[key]));
      const columns = keys.filter(key => !fixed.includes(key));
      const fixedBar = fixed.length ? '<div class="cw-fixed-stats"><span class="cw-fixed-title">基础属性</span>' +
        fixed.map(key => '<span class="cw-fixed-chip"><small>' + escape(key) + '</small><b>' + escape(statText(latest.stats[key])) + '</b></span>').join('') + '</div>' : '';

      const footnote = entity.configurationOnly
        ? '原表门槛为 9999，实装活动与可用大本尚待核实。'
        : licence
          ? '超级兵种随原兵种等级成长。表中灰色行保留强化门槛以下的客户端属性，达到原兵种与大本要求后才可自行强化。'
          : entity.category === 'tempTrap'
            ? '表内为活动陷阱的客户端配置，实际可布置数量与可用大本由当期活动决定。'
            : '';
      const abilityCards = (entity.abilities || []).length
        ? '<div class="cw-ref-abilities">' + entity.abilities.map(ab =>
            '<div class="cw-ref-ability"><span class="cw-ref-ab-tag">专属技能</span><div class="cw-ref-ab-copy"><strong>' +
            escape(ab.name) + '</strong><p>' + escape(ab.description) + '</p></div></div>'
          ).join('') + '</div>'
        : '';
      const companionLink = original
        ? '<a class="cw-module-link cw-ref-partner" data-entity="' + escape(original.id) + '" href="' + entryRoute(original.id) + '">' +
            entityImg(original.id, 26) + '<span>对照原兵种：' + escape(original.name) + '</span></a>'
        : linkedSpellEntity
          ? '<a class="cw-module-link cw-ref-partner" data-entity="' + escape(linkedSpellEntity.id) + '" href="' + entryRoute(linkedSpellEntity.id) + '">' +
              entityImg(linkedSpellEntity.id, 26) + '<span>查看触发法术：' + escape(linkedSpellEntity.name) + '</span></a>'
          : '';
      const showcase = '<section class="cw-ref-showcase ' + (licence ? 'is-super' : 'is-temp') + '" aria-label="' + escape(category) + '说明">' +
        '<div class="cw-ref-top">' +
          '<span class="cw-ref-pill ' + (licence ? 'is-super' : 'is-temp') + '">' + (licence ? '超级兵种强化机制' : escape(entity.eventName || category)) + '</span>' +
          (date ? '<span class="cw-temp-chip is-period">' + escape(date) + '</span>' : '') +
          companionLink +
        '</div>' +
        (entity.description ? '<p class="cw-ref-desc">' + escape(entity.description) + '</p>' : '') +
        abilityCards +
        (footnote ? '<p class="cw-ref-note">' + escape(footnote) + '</p>' : '') +
      '</section>';

      const firstHeading = licence ? '原兵种等级' : '等级';
      const hallHeading = licence ? '强化大本' : entity.category === 'tempTrap' ? '配置大本' : '对应大本';
      const levelRows = rows.map(row => {
        const below = licence && row.level < licence.minLevel;
        const hallCell = below
          ? '<span class="cw-threshold-pill">未达强化门槛</span>'
          : row.th != null ? '大本 ' + escape(row.th) : '待核';
        const off = s.detailHall && !gate(row, entity);
        const cls = off ? ' class="cw-locked"' : below ? ' class="cw-below-threshold"' : '';
        return '<tr' + cls + '><th scope="row"><span class="cw-lv-tag">Lv.' +
          escape(row.level) + '</span></th><td class="cw-req-cell">' + hallCell + '</td>' +
          columns.map(k => '<td class="cw-num-cell cw-stat-cell">' + escape(statText(row.stats[k])) + '</td>').join('') + '</tr>';
      }).join('');
      detailBody.innerHTML = showcase +
        '<div class="cw-table-heading"><h4>逐级属性 <small>(' + rows.length + ' 级)</small></h4></div>' + fixedBar +
        '<p class="cw-swipe-hint">左右滑动表格可查看完整属性</p>' +
        '<div class="cw-table-scroll is-dense" tabindex="0" aria-label="' + escape(category) + '逐级属性"><table><thead><tr><th scope="col">' +
        firstHeading + '</th><th scope="col">' + hallHeading + '</th>' + columns.map(k => '<th scope="col" class="cw-stat-th">' + escape(k) + '</th>').join('') +
        '</tr></thead><tbody>' + levelRows + '</tbody></table></div>';
    }

    function paintDetail() {
      const entity = s.entity;
      node('workspace').hidden = !entity;
      const detailNav = node('detail-nav');
      if (detailNav) {
        if (!entity) {
          detailNav.replaceChildren();
        } else {
          const { prev, next } = getDetailNeighbors(entity);
          detailNav.innerHTML =
            (prev ? '<button type="button" class="cw-step-btn" data-step-entity="' + escape(prev.id) + '" aria-label="上一项，' + escape(prev.name) + '" title="上一项：' + escape(prev.name) + ' (←)">' + prevChevronSVG + '<span class="cw-peer-name">' + escape(prev.name) + '</span><span class="cw-peer-short">上一项</span></button>' : '') +
            (next ? '<button type="button" class="cw-step-btn" data-step-entity="' + escape(next.id) + '" aria-label="下一项，' + escape(next.name) + '" title="下一项：' + escape(next.name) + ' (→)"><span class="cw-peer-short">下一项</span><span class="cw-peer-name">' + escape(next.name) + '</span>' + nextChevronSVG + '</button>' : '') +
            '<button type="button" class="cw-step-btn is-copy" data-wiki="copy-link">复制链接</button>';
        }
      }
      if (!entity) {
        detailHead.innerHTML = '<div class="cc-look-empty"><h3 tabindex="-1">未找到该升级条目</h3><p>条目编号 ' + escape(s.detailId) + ' 未收录在当前国服数据中。</p></div>';
        detailBody.replaceChildren();
        return;
      }
      if (referenceCategories[entity.category]) {
        paintReference(entity);
        return;
      }
      const rows = rowsForEntity();
      const allowed = rows.filter(level => gate(level, entity));
      const color = catColors[entity.category] || '#2563eb';
      const hallPrefix = entity.village === 'builder' ? '夜本 ' : '大本 ';
      const maxLevel = rows.at(-1)?.level;
      const allowedMax = allowed.at(-1)?.level;
      const hasHallFilter = Boolean(s.detailHall);
      const focusRow = hasHallFilter ? allowed.at(-1) : rows.at(-1);
      const modules = modulesOf(entity);
      const prices = rows.map(row => row.parts ? row : globalThis.COCProgress.priceLevel(entity, row, s.discount));
      const focusPrice = prices[rows.indexOf(focusRow)];
      const minTh = unlockHall(catalog, entity, rows);
      const hallQuota = hasHallFilter && !s.charge && entity.category !== 'seasonalType' && entity.category !== 'seasonalModule'
        ? quotaAt(catalog, entity, s.detailHall)
        : null;
      const lvFormat = n => s.charge ? '超充 ' + n + ' 阶' : 'Lv.' + n;
      const cappedByHall = hasHallFilter && allowedMax != null && maxLevel != null && allowedMax !== maxLevel;

      const isTemp = Boolean(entity.temporary || entity.category === 'tempUnit');
      let capPills = '';
      if (hasHallFilter && rows.length) {
        capPills = allowedMax != null
          ? '<span class="cw-pill cw-pill-max">' + hallPrefix + escape(s.detailHall) + (isTemp ? ' 自动 ' : ' 可升至 ') + escape(lvFormat(allowedMax)) + '</span>' +
            (cappedByHall ? '<span class="cw-pill cw-pill-total">总上限 ' + escape(lvFormat(maxLevel)) + '</span>' : '')
          : '<span class="cw-pill cw-pill-locked">' + hallPrefix + escape(s.detailHall) + ' 暂不可用</span>' +
            (maxLevel != null ? '<span class="cw-pill cw-pill-total">总上限 ' + escape(lvFormat(maxLevel)) + '</span>' : '');
      } else if (maxLevel != null) {
        capPills = '<span class="cw-pill cw-pill-max">最高 ' + escape(lvFormat(maxLevel)) + '</span>';
      }

      const singleLabel = modules.length ? '升至 ' + lvFormat(focusRow?.level) + ' 合计'
        : cappedByHall ? lvFormat(allowedMax) + ' 单次' : '满级单次';
      const craftedInfo = craftedMeta[String(entity.id)] || null;
      const heroIdLabel = isTemp
        ? [entity.globalId ? 'ID ' + entity.globalId : '', entity.eventPeriod || entity.released, entity.region].filter(Boolean).join(' · ') || '限时兵种'
        : 'ID ' + entity.id;
      const entityRel = releaseDateOf(entity);
      const cnEvent = cnEvents[entity.id];
      const intlEvent = globalThis.COCUpcomingCatalog?.internationalEventSchedules?.[entity.id];
      const comparison = globalThis.COCUpcomingCatalog?.internationalComparisons?.[entity.id];
      const scheduleCard = cnEvent && globalThis.COCUpcomingCatalog?.items?.find(item =>
        String(item.cnScheduleFor) === String(entity.id));
      const releaseLabel = entity.previewOnly ? '客户端记录' : releaseIsEstimated(entity) ? '预计推出' : '首次推出';
      // Keep the published +08:00 calendar dates even when the visitor is in another time zone.
      const schedules = [['国服', cnEvent], ['国际服', intlEvent]].filter(([, event]) => event?.start && event.end);
      const eventTime = stamp => '<time datetime="' + escape(stamp) + '">' + escape(stamp.slice(5, 16).replace('T', ' ')) + '</time>';
      const eventRows = schedules.map(([region, event]) =>
        '<a class="cw-schedule-source" href="' + escape(event.noticeUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + region + '铸造活动公告">' +
        '<b>' + region + '</b><span>' + eventTime(event.start) + ' 至 ' + eventTime(event.end) + '</span></a>').join('');
      const heroKpis = isTemp
        ? '<span>等级机制 <b>随大本同步（1–' + escape(maxLevel) + ' 级）</b></span>' +
          (focusRow?.stats?.HousingSpace != null ? '<span>占用空间 <b>' + escape(statText(focusRow.stats.HousingSpace, 'HousingSpace')) + '</b></span>' : '') +
          (focusRow?.stats?.Hitpoints != null ? '<span>' + escape(lvFormat(focusRow.level)) + ' 生命 <b>' + escape(statText(focusRow.stats.Hitpoints, 'Hitpoints')) + '</b></span>' : '') +
          (focusRow?.stats?.DPS != null ? '<span>' + escape(lvFormat(focusRow.level)) + ' 秒伤 <b>' + escape(statText(focusRow.stats.DPS, 'DPS')) + '</b></span>' : '')
        : (craftedInfo
            ? '<span>所属周期 <b>' + escape(craftedInfo.phaseTitle + ' · ' + craftedInfo.period) + '</b></span>' +
              '<span>开放门槛 <b>' + escape(craftedInfo.hallLabel) + '</b></span>'
            : (Number.isFinite(minTh) ? '<span>解锁门槛 <b>' + hallPrefix + minTh + '</b></span>' : '') +
              (!eventRows && entityRel ? '<span>' + releaseLabel + ' <b>' + escape(entityRel) + '</b></span>' : '')) +
          (hallQuota != null && hallQuota > 0 ? '<span>' + hallPrefix + escape(s.detailHall) + ' 配额 <b>' + escape(integer.format(hallQuota)) + '</b></span>' : '') +
          (focusRow ? '<span>' + singleLabel + '工时 <b>' + escape(duration(focusPrice?.seconds)) + '</b></span>' +
            '<span>' + singleLabel + '费用 ' + resHTML(displayCosts(focusPrice?.costs, focusRow), 15) + '</span>' : '');
      const levelStages = (!s.charge && globalThis.COCWikiLevelIcons?.getStages)
        ? globalThis.COCWikiLevelIcons.getStages(entity.id)
        : [];
      const activePreviewLevel = levelStages.length >= 2
        ? (s.previewLevel ?? focusRow?.level ?? rows.at(-1)?.level ?? null)
        : null;
      detailHead.innerHTML =
        '<header class="cw-entity-hero" style="--cat:' + color + '">' +
          '<div class="cw-hero-icon">' +
            entityImg(entity.id, 84, '', entity.icon, entity.monogram, activePreviewLevel) +
            (activePreviewLevel != null ? '<span class="cw-hero-lv-badge">Lv.' + escape(activePreviewLevel) + '</span>' : '') +
          '</div>' +
          '<div class="cw-hero-main">' +
            '<div class="cw-hero-pills">' +
              '<span class="cw-pill cw-pill-vil">' + escape(villages[entity.village] || entity.village) + '</span>' +
              '<span class="cw-pill cw-pill-cat"><i></i>' + escape(title(categories, directoryCategory(entity))) + '</span>' +
              rarityBadge(entity, craftedMeta) + capPills +
              (s.discount > 0 && entity.category === 'equipment' ? '<span class="cw-pill cw-pill-total">矿石按原价计算</span>' : '') +
              (!isTemp && s.discount > 0 && (entity.modules?.length || globalThis.COCProgress.discountApplies(entity)) ? '<span class="cw-pill cw-pill-disc">令牌 -' + s.discount + '%</span>' : '') +
              '<span class="cw-hero-id">' + escape(heroIdLabel) + '</span>' +
            '</div>' +
            '<h3 tabindex="-1">' + escape(entity.name) + (entity.key ? ' <small lang="en">' + escape(entity.key) + '</small>' : '') + '</h3>' +
            '<div class="cw-hero-kpis">' + heroKpis + '</div>' +
            (eventRows ? '<div class="cw-event-schedules"><strong>' + escape(schedules[0][1].start.slice(0, 4)) +
              ' 铸造活动（北京时间）</strong>' + eventRows + '</div>' : '') +
          '</div>' +
        '</header>' +
        (comparison ? '<aside class="cw-region-note" aria-label="双服变动"><strong>双服变动</strong><p>' + escape(comparison.text) + '</p>' +
          '<small>' + escape(comparison.calcNote || '本页等级和费用按国服数据计算。') + '</small>' +
          (comparison.cardId ? '<a href="#wiki/upcoming/' + encodeURIComponent(comparison.cardId) + '">查看版本变化</a>' : '') +
          (scheduleCard ? '<a href="#wiki/upcoming/' + encodeURIComponent(scheduleCard.id) + '">查看双服活动日程</a>' : '') +
          (scheduleCard?.secondaryLinkHash ? '<a href="' + escape(scheduleCard.secondaryLinkHash) + '">' + escape(scheduleCard.secondaryLinkLabel || '查看关联条目') + '</a>' : '') +
          [[comparison.sourceUrl, comparison.sourceLabel], [comparison.secondarySourceUrl, comparison.secondarySourceLabel]]
            .filter(([url]) => url && !schedules.some(([, event]) => event.noticeUrl === url))
            .map(([url, label]) => '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + escape(label || '官方公告') + '</a>').join('') +
          '</aside>' : '');

      if (!rows.length) {
        detailBody.innerHTML = '<p class="cw-requirements">该条目没有可核算的逐级记录。</p>';
        return;
      }

      const levelIds = allowed.map(l => l.level);
      if (!levelIds.includes(s.from)) s.from = 0;
      const destinations = levelIds.filter(l => l > s.from);
      if (!destinations.includes(s.to)) s.to = destinations.at(-1) ?? s.from;
      const costKeys = [...new Set(rows.map(l => l.altResource).filter(Boolean))];
      const statKeys = [...new Set(rows.flatMap(l => Object.keys(l.stats || {})))];
      const varyingStats = rows.length <= 1
        ? statKeys
        : statKeys.filter(k => new Set(rows.map(l => JSON.stringify(l.stats?.[k] ?? null))).size > 1);
      const fixedStats = rows.length <= 1
        ? []
        : statKeys.filter(k => !varyingStats.includes(k)).map(k => ({ key: k, value: rows.find(l => l.stats?.[k] != null)?.stats?.[k] })).filter(x => x.value != null && x.value !== '');
      const shortStatLabel = key => {
        const full = title(stats, key);
        return ({
          '暗黑重油容量': '黑油容量',
          '夜世界金币容量': '夜金容量',
          '夜世界圣水容量': '夜水容量',
          '每 100 小时产量': '百时产量',
          '收集器容量': '储量'
        })[full] || full;
      };

      const rangePrices = allowed.filter(l => l.level > s.from && l.level <= s.to).flatMap(l => {
        if (l.parts && s.moduleId) return l.parts.filter(p => String(p.part.id) === s.moduleId).map(p => p.price);
        const price = prices[rows.indexOf(l)];
        return [{ seconds: price.seconds, costs: displayCosts(price.costs, l) }];
      });
      const totals = sumPrices(rangePrices);

      const panel =
        '<div class="cw-range">' +
          '<div class="cw-range-fields">' +
            (modules.length ? '<label><span>试算模块</span><select data-wiki="module">' +
              option('', '全部模块合计', s.moduleId) + modules.map(part => option(part.id, moduleLabel(entity, part), s.moduleId)).join('') + '</select></label>' : '') +
            '<label><span>当前等级</span><select data-wiki="from">' + option(0, s.charge ? '未充能' : '未解锁', s.from) +
              levelIds.slice(0, -1).map(n => option(n, 'Lv.' + n, s.from)).join('') + '</select></label>' +
            '<span class="cw-range-arrow" aria-hidden="true">→</span>' +
            '<label><span>目标等级</span><select data-wiki="to">' + destinations.map(n => option(n, 'Lv.' + n, s.to)).join('') + '</select></label>' +
            (costKeys.length ? '<label><span>支付方式</span><select data-wiki="alt">' + option('n', '默认资源', s.alt ? 'y' : 'n') +
              option('y', '改付 ' + costKeys.map(k => title(resources, k)).join('/'), s.alt ? 'y' : 'n') + '</select></label>' : '') +
            (entity.instanceBuilds?.length ? '<label><span>建造序号</span><select data-wiki="instance">' +
              entity.instanceBuilds.map(build => {
                const buildAllowed = instanceAllowedAtHall(catalog, entity, build, s.detailHall);
                return option(build.number, '第 ' + build.number + ' 座' +
                  (Number.isFinite(build.th) ? ' (夜本' + build.th + (buildAllowed ? '' : ' · 未开放') + ')' : ''), s.instance, !buildAllowed);
              }).join('') + '</select></label>' : '') +
          '</div>' +
          '<div class="cw-range-total" aria-live="polite">' +
            '<div class="cw-rt-card">' +
              '<span class="cw-rt-label">' + resImg('Clock', 16) + '区间累计工时</span>' +
              '<strong>' + escape(duration(totals.seconds)) + '</strong>' +
            '</div>' +
            '<div class="cw-rt-card">' +
              '<span class="cw-rt-label">区间升级总费用</span>' +
              '<strong class="cw-rt-cost">' + resHTML(totals.costs, 18) + '</strong>' +
            '</div>' +
          '</div>' +
        '</div>';

      if (modules.length) {
        const phaseObj = craftedPhaseById.get(String(entity.id));
        const partners = phaseObj ? (phaseObj.ids || []).map(pid => byId.get(String(pid))).filter(Boolean) : [];
        const station = getCatalogIndex(catalog).seasonalParent.get(entity.village);
        const phaseNotice = craftedInfo?.statusTone === 'upcoming'
          ? '19.32.4 客户端预埋数据，预计下一精工周期轮换上线；「村庄进度」暂只核算当前第 4 期。'
          : craftedInfo?.statusTone === 'archive'
            ? '历史轮换期精工防御归档，保留完整 3 模块 × 10 级工时与费用明细；不计入当前「村庄进度」。'
            : '';
        const craftedBanner = craftedInfo
          ? '<section class="cw-crafted-banner is-' + escape(craftedInfo.statusTone) + '" aria-label="精工防御周期说明">' +
              '<div class="cw-crafted-banner-top">' +
                '<span class="cw-phase-pill is-' + escape(craftedInfo.statusTone) + '">' + escape(craftedInfo.phaseTitle) + ' · ' + escape(craftedInfo.status) + '</span>' +
                '<strong class="cw-phase-theme">' + escape(craftedInfo.theme) + '</strong>' +
                '<span class="cw-phase-period">' + escape(craftedInfo.period) + '</span>' +
                (station ? '<a class="cw-crafted-station-link" data-entity="' + escape(station.id) + '" href="' + entryRoute(station.id) + '">' + entityImg(station.id, 20) + '<span>查看全部 5 期精制台</span></a>' : '') +
              '</div>' +
              (craftedInfo.description ? '<p class="cw-crafted-desc">' + escape(craftedInfo.description) + '</p>' : '') +
              (craftedInfo.thresholds?.length ? '<p class="cw-crafted-meta">外观进阶节点（总模块等级）：<b>' + escape(craftedInfo.thresholds.join(' / ')) + '</b>' + (phaseNotice ? ' <span aria-hidden="true">·</span> ' + escape(phaseNotice) : '') + '</p>' : '') +
              (partners.length > 1 ? '<div class="cw-crafted-partners" aria-label="同套精工防御"><span>本套 3 座：</span>' +
                partners.map(p => p.id === entity.id
                  ? '<span class="cw-module-link is-current">' + entityImg(p.id, 26) + escape(p.name) + '</span>'
                  : '<a class="cw-module-link" data-module-id="' + escape(p.id) + '" href="' + entryRoute(p.id) + '">' + entityImg(p.id, 26) + escape(p.name) + '</a>'
                ).join('') + '</div>' : '') +
            '</section>'
          : '';
        const moduleHeaders = modules.map(part => '<th scope="col">' + escape(moduleLabel(entity, part)) + '</th>').join('');
        const levels = rows.map(row => {
          const open = gate(row, entity);
          const range = open && row.level > s.from && row.level <= s.to;
          const cells = modules.map(module => {
            const match = row.parts.find(({ part }) => part.id === module.id);
            return match ? '<td><span class="cw-module-time">' + escape(duration(match.price.seconds)) + '</span>' +
              resHTML(match.price.costs) + '</td>' : '<td>—</td>';
          }).join('');
          return '<tr class="' + (!open ? 'cw-locked' : range ? 'cw-in-range' : '') +
            '"><th scope="row"><span class="cw-lv-tag">Lv.' + row.level + '</span></th>' + cells + '</tr>';
        }).join('');
        detailBody.innerHTML = craftedBanner +
          (allowed.length ? panel : '<p class="cw-callout">当前大本等级尚未开放该精工防御。</p>') +
          '<div class="cw-table-heading"><h4>模块逐级升级明细</h4></div>' +
          '<p class="cw-note">每列显示该模块升至对应等级的工时和费用。</p>' +
          '<p class="cw-swipe-hint">左右滑动可对照各模块</p>' +
          '<div class="cw-table-scroll cw-module-table" tabindex="0" aria-label="模块逐级升级数据"><table><thead><tr><th scope="col">升至</th>' +
          moduleHeaders + '</tr></thead><tbody>' + levels + '</tbody></table></div>';
        return;
      }
      const merges = (entity.merge || []).map(input => {
        const source = byId.get(String(input.id));
        const inner = entityImg(input.id, 20) +
          '<span>' + escape(source?.name || input.key || '前置建筑') + ' Lv.' + input.level + (input.gear ? '（已改装）' : '') + '</span>';
        return source
          ? '<a class="cw-merge-chip is-link" data-entity="' + escape(source.id) + '" href="' + entryRoute(source.id) + '">' + inner + '</a>'
          : '<span class="cw-merge-chip">' + inner + '</span>';
      });

      const levelGallery = levelStages.length >= 2
        ? '<section class="cw-lv-gallery" aria-label="各等级建筑外观演变">' +
            '<div class="cw-lv-gallery-head">' +
              '<h4>各等级外观 <small>· ' + levelStages.length + ' 种造型</small></h4>' +
              (activePreviewLevel != null ? '<span class="cw-lv-gallery-cur">当前预览 <b>Lv.' + escape(activePreviewLevel) + '</b></span>' : '') +
            '</div>' +
            '<div class="cw-lv-strip" role="group" aria-label="选择等级预览外观，可用左右方向键切换">' +
              levelStages.map(st => {
                const label = st.from === st.to ? 'Lv.' + st.from : 'Lv.' + st.from + '–' + st.to;
                const isCur = activePreviewLevel != null && activePreviewLevel >= st.from && activePreviewLevel <= st.to;
                const locked = hasHallFilter && (allowedMax == null || st.from > allowedMax);
                return '<button type="button" class="cw-lv-tile' + (isCur ? ' is-active' : '') + (locked ? ' is-locked' : '') + '" data-preview-level="' + st.to + '" aria-pressed="' + isCur + '" title="预览 ' + escape(entity.name) + ' ' + label + ' 外观">' +
                  '<span class="cw-lv-tile-img"><img src="' + escape(assetUrl(st.src)) + '" width="56" height="56" alt="' + escape(entity.name + ' ' + label) + '" loading="lazy" decoding="async"></span>' +
                  '<span class="cw-lv-tile-lbl">' + escape(label) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</section>'
        : '';

      const resourceTable = rows.map((l, i) => {
        const price = prices[i], ok = gate(l, entity), included = ok && l.level > s.from && l.level <= s.to;
        const isPreviewRow = activePreviewLevel != null && s.previewLevel === l.level;
        const lvCell = levelStages.length >= 2
          ? '<button type="button" class="cw-lv-row-btn" data-preview-level="' + escape(l.level) + '" title="点击在顶部预览 Lv.' + escape(l.level) + ' 外观">' +
              entityImg(entity.id, 30, 'cw-lv-row-ico', entity.icon, '', l.level) +
              '<span class="cw-lv-tag">Lv.' + escape(l.level) + '</span>' +
            '</button>'
          : '<span class="cw-lv-tag">' + (s.charge ? '超充 ' + escape(l.level) + ' 阶' : 'Lv.' + escape(l.level)) + '</span>';
        return '<tr class="' + (!ok ? 'cw-locked' : included ? 'cw-in-range' : '') + (isPreviewRow ? ' is-preview' : '') + '">' +
          '<th scope="row">' + lvCell + '</th>' +
          '<td class="cw-req-cell">' + escape(requirement(l)) +
            (!s.charge && l.level >= (entity.planningFromLevel ?? Infinity) ? '<br><small>国际服规划等级</small>' : '') + '</td>' +
          '<td class="cw-num-cell">' + escape(duration(price?.seconds)) + '</td>' +
          '<td class="cw-cost-cell">' + resHTML(displayCosts(price?.costs, l), 14) + '</td>' +
          varyingStats.map(k => '<td class="cw-num-cell cw-stat-cell">' + escape(statText(l.stats?.[k], k)) + '</td>').join('') +
        '</tr>';
      }).join('');

      const fixedBar = fixedStats.length
        ? '<div class="cw-fixed-stats" aria-label="基础固定属性"><span class="cw-fixed-title">基础属性</span>' +
            fixedStats.map(item =>
              '<span class="cw-fixed-chip"><small>' + escape(title(stats, item.key)) + '</small><b>' + escape(statText(item.value, item.key)) + '</b></span>'
            ).join('') +
          '</div>'
        : '';

      if (isTemp) {
        const tempRows = rows.map(l => {
          const ok = gate(l, entity);
          const active = hasHallFilter && ok && l.level === allowedMax;
          return '<tr class="' + (!ok ? 'cw-locked' : active ? 'cw-in-range' : '') + '">' +
            '<th scope="row"><span class="cw-lv-tag">Lv.' + escape(l.level) + '</span></th>' +
            '<td class="cw-req-cell">' + escape(requirement(l)) + '</td>' +
            varyingStats.map(k => '<td class="cw-num-cell cw-stat-cell">' + escape(statText(l.stats?.[k], k)) + '</td>').join('') +
          '</tr>';
        }).join('');
        const showcase =
          '<section class="cw-temp-showcase" aria-label="限时兵种机制说明">' +
            (entity.art ? '<div class="cw-temp-art"><img src="' + escape(assetUrl(entity.art)) + '" alt="' + escape(entity.name) + '" decoding="async"></div>' : '') +
            '<div class="cw-temp-copy">' +
              '<div class="cw-temp-event">' +
                (entity.eventName ? '<span class="cw-temp-chip">' + escape(entity.eventName) + '</span>' : '') +
                (entity.eventPeriod ? '<span class="cw-temp-chip is-period">' + escape(entity.eventPeriod) + '</span>' : '') +
                (entity.region ? '<span class="cw-temp-chip">' + escape(entity.region) + '</span>' : '') +
              '</div>' +
              (entity.summary ? '<p class="cw-temp-summary">' + escape(entity.summary) + '</p>' : '') +
              (entity.mechanics?.length ? '<ul class="cw-temp-list">' + entity.mechanics.map(line => '<li>' + escape(line) + '</li>').join('') + '</ul>' : '') +
            '</div>' +
          '</section>';
        const summon = entity.summon;
        const summonCols = summon?.columns || [
          { key: 'hp', label: '生命值' },
          { key: 'damage', label: '基础伤害' },
          { key: 'damageDefense', label: '对防御 (4×)' },
          { key: 'damageResource', label: '对资源 (0.5×)' },
          { key: 'freezeTime', label: '冰冻时长' }
        ];
        const summonSection = summon?.levels?.length
          ? '<section class="cw-summon-section" aria-label="召唤物逐级属性">' +
              '<div class="cw-table-heading"><h4>召唤物：' + escape(summon.name) + (summon.key ? ' <small lang="en">' + escape(summon.key) + '</small>' : '') + ' <small>(' + summon.levels.length + ' 级)</small></h4></div>' +
              (summon.desc ? '<p class="cw-note">' + escape(summon.desc) + '</p>' : '') +
              (summon.fixed?.length
                ? '<div class="cw-fixed-stats"><span class="cw-fixed-title">召唤物属性</span>' +
                    summon.fixed.map(([label, value]) => '<span class="cw-fixed-chip"><small>' + escape(label) + '</small><b>' + escape(value) + '</b></span>').join('') +
                  '</div>'
                : '') +
              '<p class="cw-swipe-hint">左右滑动表格可查看召唤物逐级属性</p>' +
              '<div class="cw-table-scroll is-dense" tabindex="0" aria-label="召唤物逐级数据"><table><thead><tr>' +
                '<th>等级</th>' + summonCols.map(c => '<th class="cw-stat-th">' + escape(c.label) + '</th>').join('') +
              '</tr></thead><tbody>' +
                summon.levels.map(row => {
                  const ok = !hasHallFilter || (Number.isFinite(row.th) && row.th <= Number(s.detailHall));
                  const active = hasHallFilter && ok && row.level === allowedMax;
                  return '<tr class="' + (!ok ? 'cw-locked' : active ? 'cw-in-range' : '') + '">' +
                    '<th scope="row"><span class="cw-lv-tag">Lv.' + escape(row.level) + '</span></th>' +
                    summonCols.map(c => '<td class="cw-num-cell cw-stat-cell">' + escape(statText(row[c.key])) + '</td>').join('') +
                  '</tr>';
                }).join('') +
              '</tbody></table></div>' +
            '</section>'
          : '';
        detailBody.innerHTML =
          showcase +
          '<div class="cw-table-heading"><h4>随大本同步属性 <small>(' + rows.length + ' 级 · 无需升级工时与资源)</small></h4></div>' +
          fixedBar +
          (s.detailHall && rows.some(l => !gate(l, entity)) ? '<p class="cw-note">灰色行高于当前所选大本等级，绿色行为所选大本对应的自动等级。</p>' : '') +
          '<p class="cw-swipe-hint">左右滑动表格可查看完整成长属性</p>' +
          '<div class="cw-table-scroll is-dense" tabindex="0" aria-label="限时兵种逐级属性"><table><thead><tr>' +
            '<th>等级</th><th>对应大本</th>' +
            varyingStats.map(k => '<th class="cw-stat-th" title="' + escape(title(stats, k)) + '">' + escape(shortStatLabel(k)) + '</th>').join('') +
          '</tr></thead><tbody>' + tempRows + '</tbody></table></div>' +
          summonSection;
        return;
      }

      const defenseTypes = entity.category === 'seasonal'
        ? sorted.filter(item => item.category === 'seasonalType' && item.village === entity.village) : [];
      const defenseBox = defenseTypes.length
        ? (craftedPhases.length
            ? '<section class="cw-module-box cw-phase-box"><h4>历期精工防御套装 <small>（每期 3 座为一套 · 共 ' + craftedPhases.length + ' 期 ' + defenseTypes.length + ' 座）</small></h4>' +
                '<div class="cw-station-phases">' +
                  [...craftedPhases].reverse().map(ph => {
                    const phItems = (ph.ids || []).map(pid => byId.get(String(pid))).filter(Boolean);
                    if (!phItems.length) return '';
                    return '<div class="cw-station-phase is-' + escape(ph.statusTone) + '" data-crafted-phase="' + escape(ph.phase) + '">' +
                      '<div class="cw-phase-head">' +
                        '<span class="cw-phase-pill is-' + escape(ph.statusTone) + '">' + escape(ph.title) + ' · ' + escape(ph.status) + '</span>' +
                        '<strong class="cw-phase-theme">' + escape(ph.theme) + '</strong>' +
                        '<span class="cw-phase-period">' + escape(ph.period) + '</span>' +
                      '</div>' +
                      '<div class="cw-module-links">' +
                        phItems.map(type => '<a class="cw-module-link" data-module-id="' + escape(type.id) + '" href="' + entryRoute(type.id) + '">' +
                          entityImg(type.id, 32) + escape(type.name) + '</a>').join('') +
                      '</div>' +
                    '</div>';
                  }).join('') +
                '</div></section>'
            : '<section class="cw-module-box"><h4>精工防御类型</h4><div class="cw-module-links">' +
                defenseTypes.map(type => '<a class="cw-module-link" data-module-id="' + escape(type.id) + '" href="' + entryRoute(type.id) + '">' +
                  entityImg(type.id, 30) + escape(type.name) + '</a>').join('') + '</div></section>')
        : '';
      detailBody.innerHTML =
        defenseBox +
        levelGallery +
        (entity.supercharge?.length ? '<div class="cw-kind" role="group" aria-label="等级类型">' +
          '<button type="button" data-charge="0" aria-pressed="' + !s.charge + '">常驻等级 (' + entity.levels.length + ')</button>' +
          '<button type="button" data-charge="1" aria-pressed="' + s.charge + '">超级充能 (' + entity.supercharge.length + ')</button>' +
        '</div>' : '') +
        (merges.length && !s.charge ? '<div class="cw-merge-bar"><span>合成消耗</span>' + merges.join('<i class="cw-plus">+</i>') + '</div>' : '') +
        (entity.category === 'squad' ? '<p class="cw-callout"><a href="#wiki/upcoming/intl-193221-squads">对比 10 支小队的 2 级、3 级技能 →</a></p>' : '') +
        (entity.limitNote && !comparison?.calcNote ? '<p class="cw-callout">' + escape(entity.limitNote) + '</p>' : '') +
        (allowed.length ? panel : '<p class="cw-callout">当前大本筛选下没有已确认可用的等级。</p>') +
        '<div class="cw-table-heading">' +
          '<h4>逐级升级明细 <small>(' + rows.length + ' 级' + (varyingStats.length ? ' · 已收录 ' + varyingStats.length + ' 项成长属性' : '') + ')</small></h4>' +
        '</div>' +
        fixedBar +
        (s.detailHall && rows.some(l => !gate(l, entity)) ? '<p class="cw-note">灰色行超出所选大本等级，或该级大本门槛尚待核对。</p>' : '') +
        (varyingStats.length >= 2 || varyingStats.some(k => squadStatUnits[k]) ? '<p class="cw-swipe-hint">左右滑动表格可查看成长属性</p>' : '') +
        '<div class="cw-table-scroll' + (varyingStats.length >= 3 ? ' is-dense' : '') + '" tabindex="0" aria-label="逐级升级数据"><table><thead><tr>' +
          '<th>升至</th><th>解锁条件</th><th>工时</th><th>费用</th>' +
          varyingStats.map(k => '<th class="cw-stat-th" title="' + escape(title(stats, k)) + '">' + escape(shortStatLabel(k)) + '</th>').join('') +
        '</tr></thead><tbody>' + resourceTable + '</tbody></table></div>';
      const activeTile = detailBody.querySelector?.('.cw-lv-tile.is-active');
      if (activeTile?.parentElement) {
        const strip = activeTile.parentElement;
        // 只滚动缩略图条，避免把页面从计算器或明细表拉回顶部。
        const center = activeTile.getBoundingClientRect().left - strip.getBoundingClientRect().left +
          (activeTile.offsetWidth - strip.clientWidth) / 2;
        strip.scrollLeft += center;
      }
    }

    container.addEventListener('input', e => {
      if (e.target.dataset.wiki === 'search') {
        s.query = e.target.value;
        paintMatches();
      }
    });

    container.addEventListener('change', e => {
      const role = e.target.dataset.wiki;
      if (role === 'sort') {
        s.sort = e.target.value || 'id-desc';
        paintMatches();
      } else if (role === 'th') {
        if (s.detailId && s.entity) {
          s.detailHall = e.target.value;
          resetRange();
          paintDetail();
        } else {
          s.th = e.target.value;
          paintMatches();
        }
      } else if (role === 'module') {
        s.moduleId = e.target.value;
        paintDetail();
      } else if (role === 'instance') {
        s.instance = clampInstance(catalog, s.entity, Number(e.target.value), s.detailHall);
        resetRange(); paintDetail();
        node(role)?.focus({ preventScroll: true });
      } else if (['from', 'to', 'stat', 'alt'].includes(role)) {
        s[role] = role === 'alt' ? e.target.value === 'y' : role === 'stat' ? e.target.value : Number(e.target.value);
        if (role === 'to' && !s.charge && globalThis.COCWikiLevelIcons?.has?.(s.entity?.id) && s.to > 0) {
          s.previewLevel = s.to;
        }
        paintDetail();
        node(role)?.focus({ preventScroll: true });
      }
    });

    function stepDetail(targetId) {
      if (!targetId || String(targetId) === String(s.detailId)) return;
      const origin = history.state?.wikiUpgradeReturn;
      const nextState = origin?.id === s.detailId
        ? { ...history.state, wikiUpgradeReturn: { id: String(targetId), steps: origin.steps } }
        : history.state;
      history.replaceState(nextState, '', entryRoute(targetId));
      showRoute(String(targetId));
    }

    container.addEventListener('click', e => {
      if (e.target.closest('[data-wiki="clear"]')) {
        s.query = '';
        node('search').value = '';
        paintMatches();
        node('search').focus();
        return;
      }
      if (e.target.closest('[data-wiki="reset-filters"]')) {
        s.query = '';
        s.village = '';
        s.category = '';
        s.th = '';
        s.sort = 'id-desc';
        node('sort').value = s.sort;
        globalThis.COCSelect?.sync?.(node('sort'));
        node('search').value = '';
        container.querySelectorAll('button[data-village]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.village === '')));
        configureHallSelect();
        globalThis.COCSelect?.sync?.(thField);
        paintMatches();
        node('search').focus();
        return;
      }
      const stepBtn = e.target.closest('[data-step-entity]');
      if (stepBtn) {
        stepDetail(stepBtn.dataset.stepEntity);
        return;
      }
      const copyBtn = e.target.closest('[data-wiki="copy-link"]');
      if (copyBtn) {
        if (!navigator.clipboard?.writeText) {
          copyBtn.textContent = '请从地址栏复制';
          return;
        }
        navigator.clipboard.writeText(location.href).then(() => {
          copyBtn.textContent = '已复制 ✓';
          copyBtn.classList.add('is-copied');
          setTimeout(() => {
            if (!copyBtn.isConnected) return;
            copyBtn.textContent = '复制链接';
            copyBtn.classList.remove('is-copied');
          }, 1600);
        }).catch(() => {
          copyBtn.textContent = '请从地址栏复制';
        });
        return;
      }
      const plainClick = e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
      const back = e.target.closest('[data-wiki="back"]');
      if (plainClick && back) {
        e.preventDefault();
        const origin = history.state?.wikiUpgradeReturn;
        if (origin?.id === s.detailId && origin.steps > 0) history.go(-origin.steps);
        else location.replace(back.href);
        return;
      }
      const link = e.target.closest('a[data-entity], a[data-module-id]');
      if (plainClick && link) {
        const id = link.dataset.entity || link.dataset.moduleId;
        if (!s.detailId) {
          lastDirectory = { id, top: window.scrollY };
          history.replaceState({ ...history.state, wikiUpgradeList: lastDirectory }, '');
          pendingReturn = { id, steps: 1 };
        } else {
          const origin = history.state?.wikiUpgradeReturn;
          pendingReturn = origin?.id === s.detailId ? { id, steps: origin.steps + 1 } : null;
        }
      }
      const vBtn = e.target.closest('button[data-village]');
      if (vBtn) {
        s.village = vBtn.dataset.village;
        s.th = '';
        container.querySelectorAll('button[data-village]').forEach(b => b.setAttribute('aria-pressed', String(b === vBtn)));
        configureHallSelect();
        paintMatches();
        return;
      }
      const cBtn = e.target.closest('button[data-cat]');
      if (cBtn) {
        s.category = cBtn.dataset.cat;
        paintMatches();
        return;
      }
      const prevBtn = e.target.closest('[data-preview-level]');
      if (prevBtn && s.entity) {
        const lv = Number(prevBtn.dataset.previewLevel);
        if (Number.isFinite(lv) && lv > 0) {
          s.previewLevel = lv;
          paintDetail();
          detailBody.querySelector?.('.cw-lv-tile.is-active')?.focus({ preventScroll: true });
        }
        return;
      }
      const toggle = e.target.closest('button[data-charge]');
      if (toggle) {
        s.charge = toggle.dataset.charge === '1';
        resetRange(); paintDetail();
        detail.querySelector('[data-charge][aria-pressed="true"]')?.focus({ preventScroll: true });
      }
    });

    function showRoute(entryId) {
      const isDetail = Boolean(entryId);
      if (s.detailId === entryId) return;
      const previousId = s.detailId;
      const previousVillage = s.entity?.village;
      const previousHall = s.detailHall;
      s.detailId = entryId;
      if (pendingReturn?.id === entryId) {
        history.replaceState({ ...history.state, wikiUpgradeReturn: pendingReturn }, '');
      }
      pendingReturn = null;
      node('directory').hidden = isDetail;
      detail.hidden = !isDetail;
      if (isDetail) node('workspace-controls').prepend(hallControl);
      else node('directory-controls').append(hallControl);
      if (isDetail) {
        const owner = getCatalogIndex(catalog).moduleOwners.get(entryId);
        const entity = owner || byId.get(entryId);
        s.moduleId = owner ? entryId : '';
        s.detailHall = entity?.village === previousVillage ? previousHall : (entity?.village === s.village ? s.th : '');
        selectEntity(entity);
        configureHallSelect();
        paintDetail();
        detail.querySelector('h2, h3')?.focus({ preventScroll: true });
        if (previousId !== null) container.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else {
        s.entity = null;
        configureHallSelect();
        paintMatches();
        if (previousId) {
          const position = history.state?.wikiUpgradeList || lastDirectory;
          requestAnimationFrame(() => {
            if (s.detailId || !container.getClientRects().length) return;
            const card = Array.from(resultBox.querySelectorAll('a[data-entity]')).find(link => link.dataset.entity === (position?.id || previousId));
            (card || node('category-title')).focus({ preventScroll: true });
            window.scrollTo({ top: position?.top ?? 0, behavior: 'instant' });
          });
        }
      }
    }

    addEventListener('coc:gold-pass-change', () => {
      s.discount = (globalThis.COCGoldPass?.get() ?? 0);
      if (s.entity) paintDetail();
    });
    document.addEventListener?.('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (!s.entity || !location.hash.startsWith(catalogRoute + '/') || detail.closest('[hidden], [inert]')) return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
      if (document.querySelector?.('dialog[open]')) return;
      if (event.target?.closest?.('[role="combobox"], [role="listbox"], .cw-table-scroll')) return;
      const tile = event.target?.closest?.('[data-preview-level]');
      if (tile) {
        event.preventDefault();
        const peer = event.key === 'ArrowLeft' ? tile.previousElementSibling : tile.nextElementSibling;
        peer?.click();
        return;
      }
      const { prev, next } = getDetailNeighbors(s.entity);
      const target = event.key === 'ArrowLeft' ? prev : next;
      if (target) {
        event.preventDefault();
        stepDetail(target.id);
      }
    });
    currentView = showRoute;
    mounted.set(container, showRoute);
    navigate(id);
  }

  const api = Object.freeze({
    mount,
    navigate,
    directoryEntries,
    moduleLevels,
    quotaAt,
    firstPlacementHall,
    effectiveLevelHall,
    levelAllowedAtHall,
    entityAvailableAtHall,
    instanceAllowedAtHall,
    clampInstance,
    unlockHall
  });
  globalThis.COCWiki = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
