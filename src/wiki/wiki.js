(() => {
  'use strict';

  const villages = { home: '家乡', builder: '夜世界' };
  const catOrder = [
    'building', 'trap', 'wall', 'unit', 'squad', 'siege', 'spell',
    'hero', 'pet', 'equipment', 'guardian', 'helper',
    'seasonal', 'seasonalType', 'seasonalModule'
  ];
  const catColors = {
    building: '#2563eb', trap: '#dc4c4c', wall: '#64748b',
    unit: '#ea580c', squad: '#d97706', siege: '#b45309', spell: '#7c3aed',
    hero: '#eab308', pet: '#0ea5e9', equipment: '#9333ea',
    guardian: '#0d9488', helper: '#16a34a',
    seasonal: '#db2777', seasonalType: '#db2777', seasonalModule: '#db2777'
  };
  const costShortLabels = {
    CommonOre: { text: '闪亮', cls: 'r-common-ore' },
    RareOre: { text: '璀璨', cls: 'r-rare-ore' },
    EpicOre: { text: '星辉', cls: 'r-epic-ore' },
    Gold2: { text: '夜金', cls: 'r-bb-gold' },
    Elixir2: { text: '夜水', cls: 'r-bb-elixir' },
    BuilderGold: { text: '夜金', cls: 'r-bb-gold' },
    BuilderElixir: { text: '夜水', cls: 'r-bb-elixir' }
  };
  const collator = new Intl.Collator('zh-CN', { numeric: true });
  const integer = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
  const mounted = new WeakSet();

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
    const index = { catalog, meta, entities, byId, seasonalParent, trackedIds, quotasByHall, hallsByVillage, firstHallCache };
    if (catalog && typeof catalog === 'object') indexCache.set(catalog, index);
    return index;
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

  function iconMap() {
    return globalThis.COCWikiIcons || { entities: {}, resources: {} };
  }

  function entityImg(id, size, cls) {
    const src = iconMap().entities?.[String(id)];
    if (!src) return '<span class="cw-icon-fallback ' + (cls || '') + '" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true">?</span>';
    return '<img class="cw-item-img ' + (cls || '') + '" src="' + escape(src) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" loading="lazy" decoding="async">';
  }

  function resImg(key, size = 16) {
    const mapKey = key === 'BuilderGold' ? 'Gold2' : key === 'BuilderElixir' ? 'Elixir2' : key === 'Gems' ? 'Diamonds' : key;
    const src = iconMap().resources?.[mapKey];
    if (!src) return '';
    return '<img class="cw-res-img" src="' + escape(src) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" decoding="async">';
  }

  function rarityBadge(entity) {
    const r = String(entity.rarity || '').toUpperCase();
    if (r === 'LEGENDARY') return '<span class="cw-rarity r-legendary">传奇</span>';
    if (r === 'EPIC') return '<span class="cw-rarity r-epic">史诗</span>';
    if (r === 'COMMON') return '<span class="cw-rarity r-common">普通</span>';
    return '';
  }

  function mount(container, catalog) {
    if (mounted.has(container)) return;
    const { meta, entities } = catalog;
    if (!meta || !Array.isArray(entities) || !entities.length || !globalThis.COCProgress?.priceLevel) {
      throw new Error('国服升级数据或计算脚本尚未加载完成');
    }
    const byId = new Map(entities.map(entity => [String(entity.id), entity]));
    const categories = meta.categories || {};
    const resources = meta.resources || {};
    const stats = meta.stats || {};
    const title = (dict, key) => dict[key] || key;

    const catRank = cat => {
      const idx = catOrder.indexOf(cat);
      return idx === -1 ? 99 : idx;
    };
    const sorted = [...entities].sort((a, b) =>
      (a.village === b.village ? 0 : a.village === 'home' ? -1 : 1) ||
      catRank(a.category) - catRank(b.category) ||
      collator.compare(a.name, b.name) ||
      a.id - b.id
    );
    const tokens = new Map(sorted.map(entity => [entity.id, searchable([entity.name, entity.key, entity.id, title(categories, entity.category)].join(' '))]));
    const defaultEntity = entities.find(entity => entity.key === 'Town Hall' && entity.village === 'home') || sorted[0];
    const s = { entity: defaultEntity, village: '', category: '', th: '', discount: 0, query: '', from: 0, to: 0, stat: '', alt: false, charge: false, instance: 1 };
    let matches = sorted;

    container.innerHTML =
      '<div class="cw-wiki">' +
        '<div class="cw-ribbon">' +
          '<div class="cw-ribbon-top">' +
            '<div class="cw-village-switch" role="group" aria-label="村庄筛选">' +
              '<button type="button" data-village="" aria-pressed="true"><img src="assets/icons/clash-shield.png" width="18" height="19" alt="" aria-hidden="true"><span>全部 (' + entities.length + ')</span></button>' +
              '<button type="button" data-village="home" aria-pressed="false">' + entityImg('1000001', 20) + '<span>家乡</span></button>' +
              '<button type="button" data-village="builder" aria-pressed="false">' + entityImg('1000034', 20) + '<span>夜世界</span></button>' +
            '</div>' +
            '<div class="cw-ribbon-controls">' +
              '<label class="cw-inline-select"><span>大本筛选</span><select data-wiki="th" aria-label="按大本等级筛选"></select></label>' +
              '<div class="cw-discount-group" role="group" aria-label="黄金令牌减免">' +
                '<span class="cw-discount-label">' + resImg('Clock', 15) + '<span>令牌减免</span></span>' +
                [0, 10, 15, 20].map(n =>
                  '<button type="button" data-discount="' + n + '" aria-pressed="' + (n === 0) + '">' + (n ? '-' + n + '%' : '无') + '</button>'
                ).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="cw-cat-bar" data-wiki="cats" role="group" aria-label="条目分类筛选"></div>' +
        '</div>' +
        '<div class="cw-layout">' +
          '<section class="cw-finder panel" aria-label="图鉴目录">' +
            '<div class="cw-finder-head">' +
              '<label class="cw-search-box" aria-label="查找条目">' +
                '<svg class="cw-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
                '<input data-wiki="search" type="search" placeholder="搜索中文名、英文名或 ID…" autocomplete="off">' +
              '</label>' +
              '<div class="cw-count-bar"><span data-wiki="count" aria-live="polite"></span><small>国服 ' + escape(meta.version) + '</small></div>' +
            '</div>' +
            '<div class="cw-results" data-wiki="results" aria-label="匹配条目"></div>' +
          '</section>' +
          '<article class="cw-detail panel" data-wiki="detail" aria-label="升级明细"></article>' +
        '</div>' +
      '</div>';

    const node = key => container.querySelector('[data-wiki="' + key + '"]');
    const thField = node('th'), catBar = node('cats'), resultBox = node('results'), detail = node('detail');

    function configureHallSelect() {
      const hallIds = s.village ? Object.keys(meta.quotas?.[s.village] || {}).map(Number).filter(n => Number.isInteger(n) && n > 0) : [];
      if (!hallIds.includes(Number(s.th))) s.th = '';
      thField.disabled = !hallIds.length;
      thField.innerHTML = option('', s.village ? '全部大本' : '先选家乡/夜世界', s.th) +
        hallIds.sort((a, b) => b - a).map(n => option(n, (s.village === 'builder' ? '夜本 ' : '大本 ') + n + ' 级', s.th)).join('');
    }

    function renderCategoryPills() {
      const pool = (s.village ? sorted.filter(e => e.village === s.village) : sorted).filter(availableAtHall);
      const catCounts = new Map();
      for (const e of pool) catCounts.set(e.category, (catCounts.get(e.category) || 0) + 1);
      const categoryIds = [...catCounts.keys()].sort((a, b) => catRank(a) - catRank(b));
      if (!categoryIds.includes(s.category)) s.category = '';

      catBar.innerHTML =
        '<button type="button" class="cw-cat-pill" data-cat="" aria-pressed="' + (s.category === '') + '">全部 <b>' + pool.length + '</b></button>' +
        categoryIds.map(id => {
          const color = catColors[id] || '#64748b';
          return '<button type="button" class="cw-cat-pill" data-cat="' + escape(id) + '" aria-pressed="' + (s.category === id) + '" style="--cat:' + color + '">' +
            '<i></i><span>' + escape(title(categories, id)) + '</span><b>' + catCounts.get(id) + '</b></button>';
        }).join('');
    }

    function configureFilters() {
      configureHallSelect();
      renderCategoryPills();
    }

    function gate(level, entity = s.entity) {
      return levelAllowedAtHall(catalog, entity, level, s.th);
    }

    function modulesOf(entity) {
      return (entity.modules || []).map(id => byId.get(String(id))).filter(Boolean);
    }

    function availableAtHall(entity) {
      return entityAvailableAtHall(catalog, entity, s.th);
    }

    function rowsForEntity() {
      if (s.charge) return s.entity.supercharge || [];
      if (s.entity.instanceBuilds?.length) {
        s.instance = clampInstance(catalog, s.entity, s.instance, s.th);
      }
      const build = s.entity.instanceBuilds?.find(entry => entry.number === s.instance);
      if (!build) return s.entity.levels;
      return s.entity.levels.map(level => level.level === build.level
        ? { ...level, seconds: build.seconds, costs: build.costs, th: build.th } : level);
    }

    function resetRange() {
      if (s.entity?.instanceBuilds?.length) {
        s.instance = clampInstance(catalog, s.entity, s.instance, s.th);
      }
      const rows = rowsForEntity().filter(level => gate(level, s.entity));
      s.from = 0;
      s.to = rows.at(-1)?.level ?? 0;
      s.alt = false;
      s.stat = '';
    }

    function selectEntity(entity) {
      s.entity = entity;
      s.charge = false;
      s.instance = clampInstance(catalog, entity, entity?.instanceBuilds?.[0]?.number || 1, s.th);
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
      if (value == null || value === '') return '—';
      if (typeof value === 'number') {
        const formatted = integer.format(value);
        return key === 'AttackSpeedPercentage' ? formatted + '%' : formatted;
      }
      if (Array.isArray(value)) return value.join(' / ');
      return typeof value === 'object' ? Object.values(value).join(' / ') : String(value);
    }

    function paintMatches() {
      const terms = searchable(s.query).split(/\s+/).filter(Boolean);
      matches = sorted.filter(e =>
        (!s.village || e.village === s.village) && (!s.category || e.category === s.category) &&
        availableAtHall(e) && terms.every(term => tokens.get(e.id).includes(term))
      );
      if (!matches.includes(s.entity)) selectEntity(matches[0]);
      node('count').textContent = '共 ' + matches.length + ' 个条目';
      if (!matches.length) {
        resultBox.innerHTML = '<div class="cw-no-results">没有匹配的条目，可调整关键词或筛选条件。</div>';
      } else {
        resultBox.innerHTML = matches.map(e => {
          const fullMax = e.levels?.at(-1)?.level;
          const hallMax = s.th ? e.levels?.filter(level => gate(level, e)).at(-1)?.level : null;
          const shownLv = s.th ? hallMax : fullMax;
          const color = catColors[e.category] || '#64748b';
          const lvTitle = s.th && hallMax != null && fullMax != null && hallMax !== fullMax
            ? ' title="当前大本可升至 Lv.' + escape(hallMax) + '（满级 Lv.' + escape(fullMax) + '）"' : '';
          return '<button type="button" class="cw-entry" data-entity="' + escape(e.id) + '" aria-pressed="' + (e === s.entity) + '">' +
            '<span class="cw-entry-thumb">' + entityImg(e.id, 38) + '</span>' +
            '<span class="cw-entry-meta">' +
              '<span class="cw-entry-name">' + escape(e.name) + rarityBadge(e) + '</span>' +
              '<span class="cw-entry-sub"><i style="background:' + color + '"></i>' + escape(title(categories, e.category)) +
                (s.village ? '' : ' · ' + escape(villages[e.village] || e.village)) +
              '</span>' +
            '</span>' +
            (shownLv != null ? '<span class="cw-entry-lv"' + lvTitle + '>Lv.' + escape(shownLv) + '</span>' : '') +
          '</button>';
        }).join('');
      }
      resultBox.scrollTop = 0;
      paintDetail();
    }

    function paintDetail() {
      const entity = s.entity;
      if (!entity || !matches.length) {
        detail.innerHTML = '<div class="cw-empty">可调整关键词、村庄或类别继续查找国服升级数据。</div>';
        return;
      }
      const rows = rowsForEntity();
      const allowed = rows.filter(level => gate(level, entity));
      const color = catColors[entity.category] || '#2563eb';
      const hallPrefix = entity.village === 'builder' ? '夜本 ' : '大本 ';
      const maxLevel = rows.at(-1)?.level;
      const allowedMax = allowed.at(-1)?.level;
      const hasHallFilter = Boolean(s.th);
      const focusRow = hasHallFilter ? allowed.at(-1) : rows.at(-1);
      const focusPrice = focusRow ? globalThis.COCProgress.priceLevel(entity, focusRow, s.discount) : null;
      const minTh = unlockHall(catalog, entity, rows);
      const hallQuota = hasHallFilter && !s.charge && entity.category !== 'seasonalType' && entity.category !== 'seasonalModule'
        ? quotaAt(catalog, entity, s.th)
        : null;
      const lvFormat = n => s.charge ? '超充 ' + n + ' 阶' : 'Lv.' + n;
      const cappedByHall = hasHallFilter && allowedMax != null && maxLevel != null && allowedMax !== maxLevel;

      let capPills = '';
      if (hasHallFilter && rows.length) {
        capPills = allowedMax != null
          ? '<span class="cw-pill cw-pill-max">' + hallPrefix + escape(s.th) + ' 可升至 ' + escape(lvFormat(allowedMax)) + '</span>' +
            (cappedByHall ? '<span class="cw-pill cw-pill-total">总上限 ' + escape(lvFormat(maxLevel)) + '</span>' : '')
          : '<span class="cw-pill cw-pill-locked">' + hallPrefix + escape(s.th) + ' 暂不可用</span>' +
            (maxLevel != null ? '<span class="cw-pill cw-pill-total">总上限 ' + escape(lvFormat(maxLevel)) + '</span>' : '');
      } else if (maxLevel != null) {
        capPills = '<span class="cw-pill cw-pill-max">最高 ' + escape(lvFormat(maxLevel)) + '</span>';
      }

      const singleLabel = cappedByHall ? escape(lvFormat(allowedMax)) + ' 单次' : '满级单次';
      const heroHead =
        '<header class="cw-entity-hero" style="--cat:' + color + '">' +
          '<div class="cw-hero-icon">' + entityImg(entity.id, 72) + '</div>' +
          '<div class="cw-hero-main">' +
            '<div class="cw-hero-pills">' +
              '<span class="cw-pill cw-pill-vil">' + escape(villages[entity.village] || entity.village) + '</span>' +
              '<span class="cw-pill cw-pill-cat"><i></i>' + escape(title(categories, entity.category)) + '</span>' +
              rarityBadge(entity) +
              capPills +
              (s.discount > 0 ? '<span class="cw-pill cw-pill-disc">令牌 -' + s.discount + '%</span>' : '') +
              '<span class="cw-hero-id">ID ' + escape(entity.id) + '</span>' +
            '</div>' +
            '<h3>' + escape(entity.name) + ' <small>' + escape(entity.key || '') + '</small></h3>' +
            (rows.length || Number.isFinite(minTh) ? '<div class="cw-hero-kpis">' +
              (Number.isFinite(minTh) ? '<span>解锁门槛 <b>' + hallPrefix + minTh + '</b></span>' : '') +
              (hallQuota != null && hallQuota > 0 ? '<span>' + hallPrefix + escape(s.th) + ' 配额 <b>' + escape(integer.format(hallQuota)) + '</b></span>' : '') +
              (focusRow ? '<span>' + singleLabel + '工时 <b>' + escape(duration(focusPrice?.seconds)) + '</b></span>' +
                '<span>' + singleLabel + '费用 ' + resHTML(displayCosts(focusPrice?.costs, focusRow), 15) + '</span>' : '') +
            '</div>' : '') +
          '</div>' +
        '</header>';

      if (!rows.length) {
        const modules = modulesOf(entity);
        detail.innerHTML = heroHead + (modules.length
          ? '<div class="cw-module-box"><p class="cw-requirements">本类型的升级时间与费用按以下子模块分别计算，点击即可查看：</p><div class="cw-module-links">' +
              modules.map(module =>
                '<button type="button" data-module-id="' + escape(module.id) + '">' +
                  entityImg(module.id, 24) + '<span>' + escape(module.name) + '</span>' +
                '</button>'
              ).join('') + '</div></div>'
          : '<p class="cw-requirements">该条目没有可核算的逐级记录。</p>');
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
      const prices = rows.map(l => globalThis.COCProgress.priceLevel(entity, l, s.discount));

      const totals = {};
      let seconds = 0, incompleteCost = false, incompleteTime = false;
      allowed.filter(l => l.level > s.from && l.level <= s.to).forEach(l => {
        const price = prices[rows.indexOf(l)];
        if (Number.isFinite(price?.seconds)) seconds += price.seconds;
        else incompleteTime = true;
        const costs = displayCosts(price?.costs, l);
        if (costs == null || Object.values(costs).some(amount => !Number.isFinite(amount))) incompleteCost = true;
        else for (const [res, amount] of Object.entries(costs)) totals[res] = (totals[res] || 0) + amount;
      });

      const panel =
        '<div class="cw-range">' +
          '<div class="cw-range-fields">' +
            '<label><span>当前等级</span><select data-wiki="from">' + option(0, s.charge ? '未充能' : '未解锁 (0)', s.from) +
              levelIds.slice(0, -1).map(n => option(n, 'Lv.' + n, s.from)).join('') + '</select></label>' +
            '<span class="cw-range-arrow" aria-hidden="true">→</span>' +
            '<label><span>目标等级</span><select data-wiki="to">' + destinations.map(n => option(n, 'Lv.' + n, s.to)).join('') + '</select></label>' +
            (costKeys.length ? '<label><span>支付方式</span><select data-wiki="alt">' + option('n', '默认资源', s.alt ? 'y' : 'n') +
              option('y', '改付 ' + costKeys.map(k => title(resources, k)).join('/'), s.alt ? 'y' : 'n') + '</select></label>' : '') +
            (entity.instanceBuilds?.length ? '<label><span>建造序号</span><select data-wiki="instance">' +
              entity.instanceBuilds.map(build => {
                const buildAllowed = instanceAllowedAtHall(catalog, entity, build, s.th);
                return option(build.number, '第 ' + build.number + ' 座' +
                  (Number.isFinite(build.th) ? ' (夜本' + build.th + (buildAllowed ? '' : ' · 未开放') + ')' : ''), s.instance, !buildAllowed);
              }).join('') + '</select></label>' : '') +
          '</div>' +
          '<div class="cw-range-total" aria-live="polite">' +
            '<div class="cw-rt-card">' +
              '<span class="cw-rt-label">' + resImg('Clock', 16) + '区间累计工时</span>' +
              '<strong>' + escape(incompleteTime ? '待核对' : duration(seconds)) + '</strong>' +
            '</div>' +
            '<div class="cw-rt-card">' +
              '<span class="cw-rt-label">区间升级总费用</span>' +
              '<strong class="cw-rt-cost">' + (incompleteCost ? '<span class="cw-muted-tag">待核对</span>' : resHTML(totals, 18)) + '</strong>' +
            '</div>' +
          '</div>' +
        '</div>';

      const merges = (entity.merge || []).map(input => {
        const source = byId.get(String(input.id));
        return '<span class="cw-merge-chip">' + entityImg(input.id, 20) +
          '<span>' + escape(source?.name || input.key || '前置建筑') + ' Lv.' + input.level + (input.gear ? '（已改装）' : '') + '</span></span>';
      });

      const resourceTable = rows.map((l, i) => {
        const price = prices[i], ok = gate(l, entity), included = ok && l.level > s.from && l.level <= s.to;
        return '<tr class="' + (!ok ? 'cw-locked' : included ? 'cw-in-range' : '') + '">' +
          '<th scope="row"><span class="cw-lv-tag">' + (s.charge ? '超充 ' + escape(l.level) + ' 阶' : 'Lv.' + escape(l.level)) + '</span></th>' +
          '<td class="cw-req-cell">' + escape(requirement(l)) + '</td>' +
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

      detail.innerHTML =
        heroHead +
        (entity.supercharge?.length ? '<div class="cw-kind" role="group" aria-label="等级类型">' +
          '<button type="button" data-charge="0" aria-pressed="' + !s.charge + '">常驻等级 (' + entity.levels.length + ')</button>' +
          '<button type="button" data-charge="1" aria-pressed="' + s.charge + '">⚡ 超级充能 (' + entity.supercharge.length + ')</button>' +
        '</div>' : '') +
        (merges.length && !s.charge ? '<div class="cw-merge-bar"><span>合成消耗</span>' + merges.join('<i class="cw-plus">+</i>') + '</div>' : '') +
        (entity.limitNote ? '<p class="cw-callout">' + escape(entity.limitNote) + '</p>' : '') +
        (allowed.length ? panel : '<p class="cw-callout">当前大本筛选下没有已确认可用的等级。</p>') +
        '<div class="cw-table-heading">' +
          '<h4>逐级升级明细 <small>(' + rows.length + ' 级' + (varyingStats.length ? ' · 已收录 ' + varyingStats.length + ' 项成长属性' : '') + ')</small></h4>' +
        '</div>' +
        fixedBar +
        (s.th && rows.some(l => !gate(l, entity)) ? '<p class="cw-note">灰色行超出所选大本等级，或该级大本门槛尚待核对。</p>' : '') +
        (varyingStats.length >= 2 ? '<p class="cw-swipe-hint">左右滑动表格可查看成长属性</p>' : '') +
        '<div class="cw-table-scroll' + (varyingStats.length >= 3 ? ' is-dense' : '') + '" tabindex="0" aria-label="逐级升级数据"><table><thead><tr>' +
          '<th>升至</th><th>解锁条件</th><th>工时</th><th>费用</th>' +
          varyingStats.map(k => '<th class="cw-stat-th" title="' + escape(title(stats, k)) + '">' + escape(shortStatLabel(k)) + '</th>').join('') +
        '</tr></thead><tbody>' + resourceTable + '</tbody></table></div>';
    }

    container.addEventListener('input', e => {
      if (e.target.dataset.wiki === 'search') {
        s.query = e.target.value;
        paintMatches();
      }
    });

    container.addEventListener('change', e => {
      const role = e.target.dataset.wiki;
      if (role === 'th') {
        s.th = e.target.value;
        renderCategoryPills();
        if (s.entity) resetRange();
        paintMatches();
      } else if (role === 'instance') {
        s.instance = clampInstance(catalog, s.entity, Number(e.target.value), s.th);
        resetRange(); paintDetail();
        node(role)?.focus({ preventScroll: true });
      } else if (['from', 'to', 'stat', 'alt'].includes(role)) {
        s[role] = role === 'alt' ? e.target.value === 'y' : role === 'stat' ? e.target.value : Number(e.target.value);
        paintDetail();
        node(role)?.focus({ preventScroll: true });
      }
    });

    container.addEventListener('click', e => {
      const vBtn = e.target.closest('button[data-village]');
      if (vBtn) {
        s.village = vBtn.dataset.village;
        s.th = '';
        container.querySelectorAll('button[data-village]').forEach(b => b.setAttribute('aria-pressed', String(b === vBtn)));
        configureFilters();
        paintMatches();
        return;
      }
      const cBtn = e.target.closest('button[data-cat]');
      if (cBtn) {
        s.category = cBtn.dataset.cat;
        catBar.querySelectorAll('button[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b === cBtn)));
        paintMatches();
        return;
      }
      const dBtn = e.target.closest('button[data-discount]');
      if (dBtn) {
        s.discount = Number(dBtn.dataset.discount);
        container.querySelectorAll('button[data-discount]').forEach(b => b.setAttribute('aria-pressed', String(b === dBtn)));
        paintDetail();
        return;
      }
      const entry = e.target.closest('button[data-entity]');
      if (entry) {
        selectEntity(byId.get(entry.dataset.entity));
        resultBox.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        entry.setAttribute('aria-pressed', 'true');
        paintDetail();
        if (window.innerWidth <= 767) detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const link = e.target.closest('button[data-module-id]');
      if (link) {
        const module = byId.get(link.dataset.moduleId);
        s.query = ''; s.village = module.village; s.category = module.category;
        if (!availableAtHall(module)) s.th = '';
        node('search').value = '';
        container.querySelectorAll('button[data-village]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.village === s.village)));
        selectEntity(module); configureFilters(); paintMatches();
        resultBox.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
        return;
      }
      const toggle = e.target.closest('button[data-charge]');
      if (toggle) {
        s.charge = toggle.dataset.charge === '1';
        resetRange(); paintDetail();
        detail.querySelector('[data-charge][aria-pressed="true"]')?.focus({ preventScroll: true });
      }
    });

    resetRange();
    configureFilters();
    paintMatches();
    mounted.add(container);
  }

  const api = Object.freeze({
    mount,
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
