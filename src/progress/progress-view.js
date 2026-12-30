/* Village exports and calculated reports stay in this document until explicitly saved. */
(() => {
  'use strict';
  const prefix = 'coc-village.v1:';
  const resourceNames = {
    Gold: '金币', Elixir: '圣水', DarkElixir: '暗黑重油',
    Gold2: '夜世界金币', Elixir2: '夜世界圣水',
    BuilderGold: '夜世界金币', BuilderElixir: '夜世界圣水',
    CommonOre: '闪亮矿石', RareOre: '璀璨矿石', EpicOre: '星辉矿石',
    Diamonds: '宝石', Gems: '宝石'
  };
  const resourceThemes = {
    Gold: '#eab308', Elixir: '#d946ef', DarkElixir: '#475569',
    Gold2: '#f59e0b', Elixir2: '#ec4899', BuilderGold: '#f59e0b', BuilderElixir: '#ec4899',
    CommonOre: '#38bdf8', RareOre: '#a855f7', EpicOre: '#f59e0b',
    Diamonds: '#16a34a', Gems: '#16a34a'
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
  const groupIcons = {
    'home:building': '1000001',
    'home:trap': '12000000',
    'home:wall': '1000010',
    'home:hero': '28000000',
    'home:guardian': '161000000',
    'home:unit': '4000008',
    'home:squad': '4000199',
    'home:siege': '4000051',
    'home:spell': '26000002',
    'home:pet': '73000003',
    'home:equipment': '106000013',
    'home:helper': '124000000',
    'home:supercharge': 'res:Effect',
    'home:seasonal': '1000097',
    'home:seasonalType': '152000011',
    'home:seasonalModule': 'res:Damage',
    'builder:building': '1000034',
    'builder:trap': '12000011',
    'builder:wall': '1000033',
    'builder:unit': '4000031',
    'builder:hero': '28000003'
  };
  const bookIcons = {
    building: 'assets/icons/book-building.png',
    hero: 'assets/icons/book-heroes.png',
    fighting: 'assets/icons/book-fighting.png',
    spell: 'assets/icons/book-spells.png'
  };

  const fixed = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const whole = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const number = v => Number.isFinite(v) ? fixed.format(v) : '—';
  const intFmt = v => Number.isFinite(v) ? whole.format(Math.round(v)) : '—';

  const stamp = value => {
    if (!Number.isFinite(value) || value <= 0) return '时间未提供';
    const d = new Date(value * 1000);
    return Number.isNaN(d.getTime()) ? '时间未知' : d.toLocaleString('zh-CN', { hour12: false });
  };
  const costName = key => resourceNames[key] || key;

  const assetUrl = globalThis.COCAssetUrl ?? (path => path);

  function iconMap() {
    return globalThis.COCWikiIcons || { entities: {}, resources: {} };
  }
  function entitySrc(id, level) {
    const key = String(id ?? '');
    if (key.startsWith('res:')) return iconMap().resources?.[key.slice(4)] || '';
    if (level != null && globalThis.COCWikiLevelIcons?.get) {
      const lvSrc = globalThis.COCWikiLevelIcons.get(key, level);
      if (lvSrc) return lvSrc;
    }
    return iconMap().entities?.[key] || '';
  }
  function entityImg(id, size, cls, level) {
    const src = entitySrc(id, level);
    if (!src) return '';
    return '<img class="pv-entity-img ' + (cls || '') + '" src="' + esc(assetUrl(src)) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" loading="lazy" decoding="async">';
  }
  function resImg(key, size = 16) {
    const mapKey = key === 'BuilderGold' ? 'Gold2' : key === 'BuilderElixir' ? 'Elixir2' : key === 'Gems' ? 'Diamonds' : key;
    const src = iconMap().resources?.[mapKey];
    if (!src) return '';
    return '<img class="pv-res-img" src="' + esc(assetUrl(src)) + '" width="' + size + '" height="' + size + '" alt="" aria-hidden="true" decoding="async">';
  }

  function resourceChips(values, size = 15) {
    const entries = Object.entries(values || {}).filter(([, v]) => v > 0);
    if (!entries.length) return '<span class="pv-dash">—</span>';
    return '<span class="pv-cost-chips">' + entries.map(([key, v]) => {
      const shortTag = costShortLabels[key];
      return '<span class="pv-cost-chip" title="' + esc(costName(key)) + '">' +
        resImg(key, size) +
        (shortTag ? '<span class="pv-res-label ' + shortTag.cls + '">' + shortTag.text + '</span>' : '') +
        '<b>' + esc(intFmt(v)) + '</b>' +
      '</span>';
    }).join('') + '</span>';
  }

  const days = seconds => Number.isFinite(seconds) ? number(seconds / 86400) + ' 天' : '—';
  function duration(value) {
    if (!Number.isFinite(value)) return '—';
    const seconds = Math.max(0, Math.round(value));
    const d = Math.floor(seconds / 86400), h = Math.floor(seconds % 86400 / 3600), m = Math.floor(seconds % 3600 / 60);
    return [d && d + '天', h && h + '小时', m && m + '分'].filter(Boolean).join(' ') || seconds + '秒';
  }
  function pctTone(pct) {
    if (pct === null) return 't-na';
    if (pct >= 99.95) return 't-max';
    if (pct >= 75) return 't-high';
    if (pct >= 45) return 't-mid';
    return 't-low';
  }
  const clipIconSVG = '<svg class="pv-clip-ico" viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">' +
    '<rect x="5" y="4" width="10" height="13" rx="2" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M7.5 4V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M8 9.5h4M8 12.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const itemCount = rows => rows.reduce((sum, row) => sum + (row.count ?? 1), 0);
  function storageKey(tag) { return prefix + encodeURIComponent(tag.trim().toUpperCase()); }
  const DEMO_TAG = '#DEMO19TH';

  function buildDemoVillage(catalog) {
    const nowSec = Math.floor(Date.now() / 1000);
    const quotasFor = (village, hall) => {
      const q = {};
      const byHall = catalog.meta?.quotas?.[village] || {};
      for (let h = 1; h <= hall; h++) {
        const step = byHall[h];
        if (!step) continue;
        for (const [id, cnt] of Object.entries(step)) {
          if (cnt != null) q[id] = cnt;
        }
      }
      return q;
    };
    const homeQ = quotasFor('home', 19);
    const bbQ = quotasFor('builder', 10);
    const mergedUsed = {};
    for (const e of catalog.entities || []) {
      if (e.village !== 'home' || !Array.isArray(e.merge) || !e.merge.length) continue;
      const cnt = homeQ[String(e.id)] || 0;
      if (!cnt) continue;
      for (const req of e.merge) {
        mergedUsed[String(req.id)] = (mergedUsed[String(req.id)] || 0) + cnt;
      }
    }
    const maxAt = (e, hall) => {
      let best = 0;
      for (const l of e.levels || []) {
        if (l.th == null || l.th <= hall) best = Math.max(best, l.level);
      }
      return best || (e.levels?.at(-1)?.level ?? 1);
    };
    const keyMaxIds = new Set([1000001, 1000034, 1000007, 1000068, 1000070, 1000071, 1000006, 1000026, 1000020, 1000029, 1000059, 1000106, 1000014]);
    const demo = {
      tag: DEMO_TAG,
      timestamp: nowSec - 5400,
      buildings: [], traps: [], units: [], siege_machines: [], spells: [],
      heroes: [], pets: [], equipment: [], helpers: [], guardians: [],
      buildings2: [], traps2: [], units2: [], heroes2: []
    };
    let doneAssigned = false, bldTimerAssigned = false, heroTimerAssigned = false, labTimerAssigned = false, petTimerAssigned = false, bbTimerAssigned = false;

    for (const e of catalog.entities || []) {
      if (e.previewOnly) continue;
      if (e.category === 'seasonal' || e.category === 'seasonalType' || e.category === 'seasonalModule') continue;
      const isHome = e.village === 'home';
      const hall = isHome ? 19 : 10;
      const qMap = isHome ? homeQ : bbQ;
      const maxLv = maxAt(e, hall);
      if (!maxLv) continue;
      const hasQuota = Object.prototype.hasOwnProperty.call(qMap, String(e.id));
      let cnt = hasQuota ? (qMap[String(e.id)] || 0) : 1;
      if (isHome && mergedUsed[String(e.id)]) cnt = Math.max(0, cnt - mergedUsed[String(e.id)]);
      if (cnt <= 0) continue;

      if (e.category === 'wall') {
        const target = isHome ? demo.buildings : demo.buildings2;
        const maxCnt = Math.min(cnt, isHome ? 80 : 40);
        if (maxCnt > 0) target.push({ data: e.id, lvl: maxLv, cnt: maxCnt });
        if (cnt > maxCnt) target.push({ data: e.id, lvl: Math.max(1, maxLv - 1), cnt: cnt - maxCnt });
        continue;
      }

      const sec = isHome
        ? ({ building: 'buildings', trap: 'traps', unit: 'units', squad: 'units', siege: 'siege_machines', spell: 'spells', hero: 'heroes', pet: 'pets', equipment: 'equipment', helper: 'helpers', guardian: 'guardians' }[e.category])
        : ({ building: 'buildings2', trap: 'traps2', unit: 'units2', hero: 'heroes2' }[e.category]);
      if (!sec) continue;

      let lvl = keyMaxIds.has(e.id) ? maxLv : Math.max(1, maxLv - (e.id % 3 === 0 ? 0 : e.id % 3 === 1 ? 1 : 2));
      if (e.category === 'equipment') lvl = Math.max(1, maxLv - (e.id % 2 === 0 ? 3 : 6));
      if (e.category === 'helper') lvl = Math.max(1, Math.min(maxLv, 6));

      const rec = { data: e.id, lvl };
      if (cnt > 1) rec.cnt = cnt;
      if (isHome && e.category === 'building' && !keyMaxIds.has(e.id) && lvl < maxLv && !doneAssigned && !e.gearUp) {
        if (cnt > 1) {
          demo[sec].push({ data: e.id, lvl, cnt: cnt - 1 });
          demo[sec].push({ data: e.id, lvl, timer: 1800 });
        } else {
          rec.timer = 1800;
          demo[sec].push(rec);
        }
        doneAssigned = true;
        continue;
      }
      if (isHome && e.category === 'building' && !keyMaxIds.has(e.id) && lvl < maxLv && !bldTimerAssigned && !e.gearUp) {
        if (cnt > 1) {
          demo[sec].push({ data: e.id, lvl, cnt: cnt - 1 });
          demo[sec].push({ data: e.id, lvl, timer: 192000 });
        } else {
          rec.timer = 192000;
          demo[sec].push(rec);
        }
        bldTimerAssigned = true;
        continue;
      }
      if (isHome && e.category === 'hero' && lvl < maxLv && !heroTimerAssigned) {
        rec.timer = 135000;
        heroTimerAssigned = true;
      } else if (isHome && e.category === 'unit' && lvl < maxLv && !labTimerAssigned) {
        rec.timer = 216000;
        labTimerAssigned = true;
      } else if (isHome && e.category === 'pet' && lvl < maxLv && !petTimerAssigned) {
        rec.timer = 98000;
        petTimerAssigned = true;
      } else if (!isHome && e.category === 'building' && e.id !== 1000034 && lvl < maxLv && !bbTimerAssigned) {
        if (cnt > 1) {
          demo[sec].push({ data: e.id, lvl, cnt: cnt - 1 });
          demo[sec].push({ data: e.id, lvl, timer: 54000 });
          bbTimerAssigned = true;
          continue;
        }
        rec.timer = 54000;
        bbTimerAssigned = true;
      }
      demo[sec].push(rec);
    }
    return demo;
  }

  let readBookReport;

  function getBookAdvice() {
    const currentReport = readBookReport?.();
    const result = {};
    const keys = { building: 'buildingBook', hero: 'heroBook', fighting: 'fightingBook', spell: 'spellBook' };
    for (const [source, kind] of Object.entries(keys)) {
      const seconds = currentReport?.bookSuggestions?.[source]?.seconds;
      if (Number.isFinite(seconds) && seconds > 0) result[kind] = Math.max(1, Math.floor(seconds / 60));
    }
    return result;
  }

  function mount(root, catalog) {
    if (root.dataset.mounted) return;
    root.dataset.mounted = 'true';
    root.classList.add('pv');
    root.innerHTML =
      '<section class="pv-card pv-setup">' +
        '<div class="pv-setup-head">' +
          '<div class="pv-setup-title">' +
            '<span class="pv-setup-badge">' + entityImg('1000001', 106, '', 19) + '</span>' +
            '<div><h2>村庄进度查询</h2><p><span>满本工期</span> · <span>在建队列</span> · <span>矿石缺口</span></p></div>' +
          '</div>' +
          '<div class="pv-guide"><span>在游戏中复制村庄 JSON</span>' +
            '<div>设置 <b>›</b> 更多设置 <b>›</b> 数据导出</div>' +
          '</div>' +
        '</div>' +
        '<div class="pv-setup-tools" aria-label="导入与保存村庄">' +
          '<div class="pv-account-bar">' +
            '<button type="button" class="clash-btn pv-clip-primary" data-do="clipboard">' + clipIconSVG + '<span>从剪贴板导入</span></button>' +
            '<button type="button" data-do="clipboard-top" class="pv-btn pv-btn-clip" title="读取剪贴板里的村庄 JSON">' + clipIconSVG + '<span>剪贴板更新</span></button>' +
            '<button type="button" data-do="save" class="pv-save clash-btn" disabled>保存到本机</button>' +
            '<button type="button" class="pv-btn" data-do="sync-create" disabled>分享进度</button>' +
            '<button type="button" class="pv-btn" data-do="sync-read">用码导入</button>' +
            '<button type="button" class="pv-btn" data-do="sync-saved" hidden>同步进度</button>' +
            '<button type="button" class="pv-btn" data-do="sync-manage" hidden>我的同步码</button>' +
            '<button type="button" class="pv-btn" data-do="exit-demo" hidden>退出示例</button>' +
          '</div>' +
          '<div class="pv-account-pick" hidden>' +
            '<label for="pv-accounts">本机存档</label>' +
            '<select id="pv-accounts"><option value="">选择已保存村庄</option></select>' +
            '<button type="button" class="pv-btn" data-do="load">载入</button>' +
            '<button type="button" class="pv-btn pv-btn-danger" data-do="forget">删除</button>' +
          '</div>' +
          '<div id="pv-sync-state" role="status" hidden></div>' +
          '<details class="pv-import" open>' +
            '<summary><span>粘贴 JSON 或导入文件</span></summary>' +
            '<div class="pv-entry">' +
              '<label for="pv-json" class="pv-sr-only">村庄 JSON</label>' +
              '<textarea id="pv-json" rows="3" spellcheck="false" autocomplete="off" placeholder="在这里粘贴村庄 JSON，粘贴后自动计算"></textarea>' +
              '<div class="pv-actions">' +
                '<button type="button" class="secondary-btn" data-do="compute">计算进度</button>' +
                '<button type="button" class="secondary-btn" data-do="file" title="选择 .json 或 .txt 文件">导入文件</button>' +
                '<button type="button" class="secondary-btn pv-demo-btn" data-do="demo">查看 19 本示例</button>' +
                '<input type="file" accept=".json,.txt,application/json,text/plain" id="pv-file" hidden>' +
              '</div>' +
              '<p class="pv-privacy-note">默认本机计算，保存后可在本机继续查看。</p>' +
            '</div>' +
          '</details>' +
        '</div>' +
        '<div id="pv-sync-preview" class="vs-preview" role="status" hidden></div>' +
      '</section>' +
      '<div id="pv-message" role="status" aria-live="polite"></div>' +
      '<details class="pv-card pv-events-card" id="pv-events-section" open>' +
        '<summary class="pv-events-head">' +
          '<span class="pv-events-title"><strong>国服活动日程</strong><small>北京时间 · 以游戏内为准</small></span>' +
        '</summary>' +
        '<div id="pv-events" class="pv-events-grid"></div>' +
      '</details>' +
      '<section id="pv-results" hidden>' +
        '<div class="pv-card pv-banner">' +
          '<div class="pv-snapshot">' +
            '<span class="pv-th-thumb" id="pv-th-thumb">' + entityImg('1000001', 54) + '</span>' +
            '<div class="pv-snap-copy">' +
              '<h3 id="pv-title" tabindex="-1">当前村庄</h3>' +
              '<div id="pv-mode-pill" class="pv-mode-row"></div>' +
              '<small id="pv-date"></small>' +
            '</div>' +
          '</div>' +
          '<div class="pv-controls" id="pv-controls">' +
            '<div class="pv-mode-wrap">' +
              '<span class="pv-ctrl-label">统计基准</span>' +
              '<div class="pv-mode-switch" role="group" aria-label="进度统计基准">' +
                '<button type="button" data-time-mode="live" aria-pressed="true" title="按当前时间自动扣减在建倒计时并将已完工项目升 1 级">实时推演</button>' +
                '<button type="button" data-time-mode="snapshot" aria-pressed="false" title="冻结在游戏导出时刻的原始状态">导出快照</button>' +
              '</div>' +
            '</div>' +
            '<button type="button" id="pv-config-toggle" aria-expanded="false" aria-controls="pv-target pv-builders pv-helpers">计算设置<span id="pv-config-summary"></span></button>' +
            '<label><span>计算目标</span><select id="pv-target"><option value="current">满当前大本</option><option value="max" data-caption="满最高大本">满 19 本 / 最高夜本</option></select></label>' +
            '<label><span>家乡工人</span><select id="pv-builders">' + [1, 2, 3, 4, 5, 6, 7].map(n => '<option value="' + n + '"' + (n === 6 ? ' selected' : n === 7 ? ' data-caption="7 工人"' : '') + '>' + (n === 7 ? '7 工人（临时月卡）' : n + ' 工人') + '</option>').join('') + '</select></label>' +
            '<label class="pv-check"><input type="checkbox" id="pv-helpers"><span>按帮手每日满额估算</span></label>' +
          '</div>' +
          '<p id="pv-builder-note" class="pv-builder-note" hidden>30 天临时建筑工人月卡已于 12 月 5 日下架，有效期内仍可按 7 人计算。</p>' +
        '</div>' +
        '<div id="pv-totals" class="pv-totals"></div>' +
        '<div id="pv-quicknav" class="pv-quicknav" role="navigation" aria-label="本页快捷跳转"></div>' +
        '<div id="pv-support"><div id="pv-warnings"></div></div>' +
        '<section class="pv-card pv-block" id="pv-groups-section">' +
          '<div class="pv-block-head"><h3>分类进度总览</h3><p>点击任意分类卡片，下方明细将自动筛选并跳转至该分类</p></div>' +
          '<div id="pv-groups"></div>' +
        '</section>' +
        '<section class="pv-card pv-block" id="pv-queue-section">' +
          '<div class="pv-block-head"><div><h3>正在升级队列</h3><p id="pv-queue-desc">按当前时间自动扣减在建倒计时，已完工项目自动计入升级完成</p></div></div>' +
          '<div id="pv-completed"></div>' +
          '<div id="pv-boost"></div>' +
          '<div id="pv-queue"></div>' +
        '</section>' +
        '<section class="pv-card pv-block" id="pv-costs-section">' +
          '<div class="pv-block-head"><h3>家乡常驻项目剩余升级成本</h3><p>已扣除在建项目本级已付费用，装备矿石不计黄金令牌减免。夜世界与周期充能费用见下方明细，首次改装费和建筑大师工时另计。<span id="pv-axe-note" hidden> 装备总成本含<a href="#wiki/upgrade/106000063">暴雪战斧</a>，19 本「瞬筑天工」称号无需获取或升级战斧。</span><span id="pv-preview-note" hidden> <a href="#wiki/upcoming/cn-shield-brooch">护盾胸针</a>尚未确认开放，缺少记录或仅有 1 级时不计矿石。</span></p></div>' +
          '<div id="pv-costs" class="pv-costs"></div>' +
        '</section>' +
        '<section class="pv-card pv-block" id="pv-books-section">' +
          '<div class="pv-block-head">' +
            '<div><h3>魔法书估值参考</h3><p id="pv-book-hint"></p></div>' +
            '<a href="#gifts" class="secondary-btn pv-goto-gifts">前往礼包性价比 →</a>' +
          '</div>' +
          '<div id="pv-books"></div>' +
        '</section>' +
        '<section class="pv-card pv-block" id="pv-detail">' +
          '<div class="pv-block-head"><h3>逐项升级明细</h3><button type="button" class="pv-btn" data-do="reset-rows" hidden>重置筛选</button></div>' +
          '<div class="pv-tools">' +
            '<label><span>分类范围</span><select id="pv-group"><option value="">全部分类</option></select></label>' +
            '<label class="pv-search-field"><span>搜索项目</span><input id="pv-search" type="search" placeholder="输入中文或英文名…"></label>' +
            '<label><span>排序方式</span><select id="pv-sort"><option value="time">剩余工时从高到低</option><option value="name">名称顺序</option></select></label>' +
            '<label class="pv-check"><input type="checkbox" id="pv-unfinished" checked><span>只看未满项目</span></label>' +
          '</div>' +
          '<div id="pv-table"></div>' +
          '<div class="pv-pagination">' +
            '<button type="button" class="secondary-btn" data-do="prev">← 上一页</button>' +
            '<span id="pv-page" aria-live="polite"></span>' +
            '<button type="button" class="secondary-btn" data-do="next">下一页 →</button>' +
          '</div>' +
        '</section>' +
      '</section>';

    const find = selector => root.querySelector(selector);
    const field = key => find('#pv-' + key);
    const btn = key => find('[data-do="' + key + '"]');
    const entry = find('.pv-import');
    let snapshot = null, effectiveSnapshot = null, liveAdvance = null, report = null, inventory = {}, page = 0, confirmDelete = null, clockTimer;
    let transfer, remotePreview = false;
    let timeMode = 'live', personalSettings = null;
    let lastComputeAt = 0, lastEventsAt = 0, importSequence = 0;
    const defaultBoosts = () => ({
      builderPotion: 0, strongBuilderPotion: 0, builderBite: 0,
      researchPotion: 0, studySoup: 0, petPotion: 0, clockTowerPotion: 0,
      builderHelper: false, labHelper: false
    });
    let boostState = defaultBoosts();

    function message(text, error = false) {
      field('message').textContent = text;
      field('message').classList.toggle('pv-error', error);
    }
    function resetDelete() {
      confirmDelete = null;
      btn('forget').textContent = '删除';
    }
    function accounts(selected = '', quiet = false) {
      resetDelete();
      const dropdown = field('accounts');
      dropdown.replaceChildren(new Option('选择已保存村庄', ''));
      try {
        const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k?.startsWith(prefix)).sort();
        for (const key of keys) {
          try { dropdown.add(new Option(decodeURIComponent(key.slice(prefix.length)), key)); }
          catch { /* Ignore unrelated malformed keys. */ }
        }
      } catch { if (!quiet) message('浏览器限制了本机存档，仍可粘贴并计算。', true); }
      find('.pv-account-pick').hidden = dropdown.options.length < 2;
      if ([...dropdown.options].some(x => x.value === selected)) dropdown.value = selected;
      btn('load').disabled = btn('forget').disabled = !dropdown.value;
    }
    function options() {
      return {
        target: field('target').value,
        discount: (globalThis.COCGoldPass?.get() ?? 0),
        builders: Number(field('builders').value),
        helpers: field('helpers').checked,
        inventory
      };
    }
    function syncModeButtons() {
      const hasTs = snapshot?.timestamp != null;
      const activeMode = hasTs ? timeMode : 'snapshot';
      for (const b of root.querySelectorAll('[data-time-mode]')) {
        const mode = b.dataset.timeMode;
        b.setAttribute('aria-pressed', String(mode === activeMode));
        b.disabled = mode === 'live' && !hasTs;
      }
    }
    // 预览期间的推演模式、目标和工人设置不能改变个人村庄或礼包估值。
    function restoreSettings() {
      if (!personalSettings) return;
      timeMode = personalSettings.mode;
      field('target').value = personalSettings.target;
      field('builders').value = String(personalSettings.builders);
      field('helpers').checked = personalSettings.helpers;
      personalSettings = null;
    }
    function computeWithMode(baseSnap, opts, nowSec, mode = timeMode) {
      const canLive = mode === 'live' && baseSnap.timestamp != null && typeof COCProgress.advanceSnapshot === 'function';
      if (canLive) {
        const adv = COCProgress.advanceSnapshot(baseSnap, nowSec, catalog);
        return {
          effective: adv.data,
          advance: adv,
          computed: COCProgress.calculate(adv.data, catalog, opts)
        };
      }
      return {
        effective: baseSnap,
        advance: null,
        computed: COCProgress.calculate(baseSnap, catalog, opts)
      };
    }
    function setViewState(kind) {
      const loaded = kind !== 'empty';
      const events = field('events-section');
      if (loaded !== (root.dataset.hasVillage === 'yes')) {
        // 先展示工期和队列入口，保留同一个日程节点及其倒计时。
        if (loaded) field('support').prepend?.(events);
        else field('message').after?.(events);
        events.open = !loaded;
      }
      root.dataset.hasVillage = loaded ? 'yes' : 'no';
      root.dataset.villageKind = kind;
      btn('exit-demo').hidden = kind !== 'demo';
      btn('save').hidden = kind !== 'personal';
      btn('demo').hidden = kind === 'demo';
      find('.pv-goto-gifts').hidden = kind !== 'personal';
      field('book-hint').textContent = kind === 'personal'
        ? '按当前目标和令牌折扣推荐用书项目，在礼包编辑或试算时可一键套用。'
        : '本页建议仅供预览。礼包估值仍以你的本机村庄为准。';
    }
    function resetView(text, error = false) {
      importSequence++;
      transfer?.detach(); remotePreview = false; root.dataset.syncPreview = 'no';
      restoreSettings();
      snapshot = effectiveSnapshot = liveAdvance = report = null;
      transfer?.updateButtons();
      inventory = {}; boostState = defaultBoosts(); page = 0;
      field('json').value = '';
      field('results').hidden = true;
      field('th-thumb').replaceChildren();
      field('group').value = '';
      field('preview-note').hidden = true;
      field('axe-note').hidden = true;
      setViewState('empty');
      for (const name of ['title', 'date', 'mode-pill', 'totals', 'quicknav', 'warnings', 'groups',
        'queue', 'completed', 'boost', 'costs', 'books', 'table', 'page']) field(name)?.replaceChildren();
      field('search').value = '';
      btn('save').disabled = true;
      const pip = document.getElementById('dock-village-pip');
      if (pip) { pip.hidden = true; pip.textContent = ''; }
      entry.open = true;
      accounts('', true);
      syncModeButtons();
      message(text, error);
    }
    function accept(raw, collapse, { syncStore = true, statusText = '', remote = false, publish = false } = {}) {
      importSequence++;
      const next = COCProgress.parse(raw);
      lastComputeAt = Math.floor(Date.now() / 1000);
      const preview = remote || next.tag === DEMO_TAG;
      const prefs = preview ? null : personalSettings;
      const { effective, advance, computed } = computeWithMode(next,
        { ...options(), ...prefs, inventory: {} }, lastComputeAt, prefs?.mode);
      if (preview && !personalSettings) {
        const { target, builders, helpers } = options();
        personalSettings = { target, builders, helpers, mode: timeMode };
      } else if (!preview) restoreSettings();
      if (!remote) transfer?.detach();
      remotePreview = remote; root.dataset.syncPreview = remote ? 'yes' : 'no';
      snapshot = next; effectiveSnapshot = effective; liveAdvance = advance;
      setViewState(remote ? 'preview' : next.tag === DEMO_TAG ? 'demo' : 'personal');
      transfer?.updateButtons();
      report = computed; inventory = {}; boostState = defaultBoosts(); page = 0;
      field('group').value = ''; field('search').value = '';
      field('results').hidden = false;
      btn('save').disabled = remote || !snapshot.tag || snapshot.tag === DEMO_TAG;
      accounts(snapshot.tag && snapshot.tag !== DEMO_TAG ? storageKey(snapshot.tag) : '', true);
      if (collapse) entry.open = false;
      if (snapshot.tag === DEMO_TAG) field('json').value = '';
      if (syncStore) {
        try { globalThis.COCVillageStore?.set(typeof raw === 'string' ? raw : next, { source: 'progress' }); }
        catch { /* Storage may be restricted. */ }
      }
      render();
      if (publish && snapshot.tag !== DEMO_TAG) void transfer?.publish(next);
      // 进度模式与完工数已经显示在报告中，短提示避免切换模式时挤动手机横幅。
      message(remote || statusText ? statusText : '村庄已载入 · 已关联外观图鉴。');
      if (publish) revealReport();
    }
    // 仅在主动导入或查看示例时定位结果，后台推演、存档恢复和跨页同步都不抢焦点。
    function revealReport() {
      if (root.closest?.('[hidden]')) return;
      field('title').focus?.({ preventScroll: true });
      if (globalThis.matchMedia?.('(max-width: 767px), (max-height: 540px)')?.matches) {
        field('totals').scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
    function importError(label, reason) {
      const shown = !snapshot ? '' : snapshot.tag === DEMO_TAG ? '下方仍为示例村庄。' : '下方仍显示上次成功导入的村庄。';
      message(label + '：' + reason + (shown ? ' ' + shown : ''), true);
      field('message').scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
    }
    function applyInput(collapse = true) {
      try { accept(field('json').value, collapse, { publish: true }); }
      catch (error) { importError('无法导入', error.message); }
    }
    async function importFromClipboard() {
      const store = globalThis.COCVillageStore;
      if (!store?.readClipboardText) {
        entry.open = true;
        field('json').focus();
        message('请直接按 Ctrl+V 或长按粘贴游戏导出的村庄 JSON。', true);
        return;
      }
      const sequence = ++importSequence;
      const res = await store.readClipboardText();
      if (sequence !== importSequence) return;
      if (!res.ok) {
        entry.open = true;
        field('json').focus();
        message(res.message, true);
        return;
      }
      try {
        accept(res.text, true, { publish: true });
        field('json').value = res.text;
      } catch (error) {
        entry.open = true;
        field('json').focus();
        importError('剪贴板内容无法导入', error.message);
      }
    }
    function refresh(preserveUi = false) {
      if (!snapshot) return;
      try {
        lastComputeAt = Math.floor(Date.now() / 1000);
        const { effective, advance, computed } = computeWithMode(snapshot, options(), lastComputeAt);
        const costsUnchanged = preserveUi && JSON.stringify(report.costs) === JSON.stringify(computed.costs) &&
          report.targetTownHall === computed.targetTownHall && report.targetBuilderHall === computed.targetBuilderHall;
        effectiveSnapshot = effective; liveAdvance = advance;
        report = computed;
        if (!preserveUi) page = 0;
        render(costsUnchanged, preserveUi);
      } catch (error) { message(error.message, true); }
    }

    function render(preserveCosts = false, preserveFocus = false) {
      syncModeButtons();
      const isLive = timeMode === 'live' && snapshot?.timestamp != null;
      const exportTs = snapshot?.timestamp ?? report.timestamp;
      const elapsedSec = isLive && liveAdvance ? liveAdvance.elapsedSeconds : 0;
      const modePill = isLive
        ? '<span class="pv-live-pill">● 实时推演' + (elapsedSec >= 60 ? ' · 已过 ' + esc(duration(elapsedSec)) : ' · 与导出同步') + '</span>'
        : '<span class="pv-snap-pill">导出快照 · 冻结于导出时刻</span>';

      const thThumb = field('th-thumb');
      if (thThumb) thThumb.innerHTML = entityImg('1000001', 54, '', report.townHall);
      field('title').textContent = '家乡 ' + (report.townHall ?? '—') + ' 本' + (report.builderHall ? ' · 夜世界 ' + report.builderHall + ' 本' : '');
      const modePillHost = field('mode-pill');
      if (modePillHost) modePillHost.innerHTML = modePill;
      field('date').innerHTML =
        (snapshot.tag ? '<span class="pv-tag-pill">' + (snapshot.tag === DEMO_TAG ? '示例村庄' : esc(snapshot.tag)) + '</span>' : '') +
        '<span>导出时间 ' + esc(stamp(exportTs)) + '</span>';

      const kpiCard = (tone, iconId, title, value, note) =>
        '<div class="pv-kpi ' + tone + '">' +
          '<div class="pv-kpi-top"><span class="pv-kpi-ico">' + entityImg(iconId, 34) + '</span><span class="pv-kpi-label">' + esc(title) + '</span></div>' +
          '<strong>' + esc(value) + '</strong>' +
          '<small>' + esc(note) + '</small>' +
        '</div>';

      const workerPartial = ['buildings', 'traps', 'heroes'].some(k => !Array.isArray(snapshot[k]));
      const labFields = ['units', 'siege_machines', 'spells'];
      const labsProvided = labFields.filter(k => Array.isArray(snapshot[k])).length;
      const petGroup = report.groups.find(g => g.village === 'home' && g.category === 'pet');

      const builderCount = Number(field('builders').value);
      const target = field('target').value === 'max' ? '满最高大本' : '满当前大本';
      field('config-summary').textContent = target + ' · ' + builderCount + ' 工人' + (field('helpers').checked ? ' · 含帮手' : '');
      const builderNoteEl = field('builder-note');
      builderNoteEl.hidden = builderCount !== 7;
      builderNoteEl.classList.toggle('is-active', builderCount === 7);
      const parallelNote = builderCount + ' 人并行' + (field('helpers').checked ? '（含帮手）' : '，未排顺序');

      field('totals').innerHTML =
        kpiCard('k-emerald', 'res:Builder', workerPartial ? '家乡已知工时小计' : '家乡工人总工时', days(report.builderSeconds), workerPartial ? '部分导出分组未提供' : '常驻建筑、陷阱与英雄') +
        kpiCard('k-blue', 'res:Clock', workerPartial ? '已知项目并行工期' : '理论并行工期', number(report.builderDays) + ' 天', parallelNote) +
        kpiCard('k-purple', '1000007', labsProvided > 0 && labsProvided < labFields.length ? '实验室已知工期' : '实验室剩余工期', labsProvided ? number(report.researchDays) + ' 天' : '未提供', labsProvided === labFields.length ? '兵种、小队、攻城与法术' : '部分或全部实验室分组缺失') +
        kpiCard('k-cyan', '1000068', '战宠剩余时间', Array.isArray(snapshot.pets) ? days(petGroup?.seconds ?? 0) : '未提供', '战宠小屋独立队列');

      const queueCount = itemCount(report.queue || []);
      const dockPip = document.getElementById('dock-village-pip');
      if (dockPip) {
        dockPip.hidden = false;
        dockPip.textContent = report.townHall ? report.townHall + '本' : (queueCount ? queueCount + '在建' : '已载入');
      }
      field('quicknav').innerHTML =
        '<button type="button" class="pv-jump-btn' + (queueCount ? ' is-primary' : '') + '" data-jump="pv-queue-section">' +
          resImg('Clock', 15) + '<span>在建队列' + (queueCount ? ' (' + queueCount + ')' : '') + '</span>' +
        '</button>' +
        '<button type="button" class="pv-jump-btn" data-jump="pv-costs-section">' + resImg('CommonOre', 15) + '<span>常驻成本与矿石</span></button>' +
        '<button type="button" class="pv-jump-btn" data-jump="pv-books-section"><span>魔法书建议</span></button>' +
        '<button type="button" class="pv-jump-btn" data-jump="pv-detail"><span>逐项明细</span></button>' +
        '<a class="pv-jump-btn pv-jump-appearance" href="#wiki/appearance"><span>已点亮外观</span></a>' +
        '<button type="button" class="pv-jump-btn pv-jump-share" data-do="share-progress"><span>生成进度图</span></button>';

      const warnings = report.warnings || [];
      const warningsOpen = field('warnings').querySelector('details')?.open;
      field('warnings').innerHTML = warnings.length
        ? '<details class="pv-card pv-warning"' + (warningsOpen ? ' open' : '') + '><summary>数据核对说明（' + warnings.length + ' 条）</summary><ul>' + warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></details>'
        : '';

      const typeSelect = field('group'), previous = typeSelect.value;
      typeSelect.replaceChildren(new Option('全部分类', ''));
      const groupSets = new Map();
      for (const g of report.groups) {
        const scope = g.village === 'builder' ? '夜世界进度' : g.permanent === false ? '家乡周期进度（限时/充能）' : '家乡常驻进度';
        if (!groupSets.has(scope)) groupSets.set(scope, []);
        groupSets.get(scope).push(g);
        typeSelect.add(new Option(scope.replace(/（.*）/, '') + ' · ' + g.name, g.key));
      }
      if (report.groups.some(g => g.key === previous)) typeSelect.value = previous;

      field('groups').innerHTML = [...groupSets].map(([scope, groups]) =>
        '<div class="pv-group-set">' +
          '<h4 class="pv-scope-title">' + esc(scope) + '</h4>' +
          '<div class="pv-group-grid">' + groups.map(g => {
            const pct = Number.isFinite(g.progress) ? Math.max(0, Math.min(100, g.progress)) : null;
            const tone = pctTone(pct);
            let detail = '剩余 ' + days(g.seconds);
            if (g.category === 'wall') detail = '满级 ' + intFmt(g.completeCount) + ' / ' + intFmt(g.count) + ' 块（进度按等级折算）';
            else if (g.category === 'squad' || (g.category === 'supercharge' && g.lockedSeconds)) {
              detail = '已解锁 ' + days(g.unlockedSeconds) + ' · 未解锁 ' + days(g.lockedSeconds);
            } else if (!g.totalSeconds && g.category !== 'wall') {
              detail = '已满 ' + intFmt(g.completeCount) + ' / ' + intFmt(g.count) + ' 项';
            }
            if (g.progress == null && ['seasonal', 'seasonalType'].includes(g.category)) {
              detail = '已建 / 已解锁 ' + intFmt(g.count) + ' 项';
            }
            const iconKey = groupIcons[g.key] || '1000001';
            const iconLevel = g.key === 'home:building' ? report.townHall : g.key === 'builder:building' ? report.builderHall : null;
            const activeCls = typeSelect.value === g.key ? ' active' : '';
            return '<button type="button" class="pv-group-row ' + tone + activeCls + '" data-group="' + esc(g.key) + '">' +
              '<div class="pv-gr-head">' +
                '<span class="pv-gr-ico">' + entityImg(iconKey, 30, '', iconLevel) + '</span>' +
                '<span class="pv-gr-name">' + esc(g.name) + '</span>' +
                '<span class="pv-num">' + (pct === null ? '—' : number(pct) + '%') + '</span>' +
              '</div>' +
              '<i><b style="width:' + (pct ?? 0) + '%"></b></i>' +
              '<small>' + esc(detail) + '</small>' +
            '</button>';
          }).join('') + '</div>' +
        '</div>'
      ).join('');

      field('preview-note').hidden = !report.rows.some(row => row.category === 'equipment') ||
        report.rows.some(row => row.id === 106000062);
      field('axe-note').hidden = !report.rows.some(row => row.id === 106000063 && row.targetLevel > 0);
      if (!preserveCosts) renderCosts(preserveFocus);
      renderQueue();
      renderBooks();
      renderRows(preserveFocus);
    }

    function renderCosts(preserveFocus) {
      const focusedStock = preserveFocus && field('costs').contains(document.activeElement) ? document.activeElement?.dataset.stock : null;
      const previousStock = focusedStock ? document.activeElement.value : '';
      const remaining = report.costs || {};
      const keys = new Set([...Object.keys(remaining), ...Object.keys(inventory)]);
      const equipment = report.groups.find(g => g.village === 'home' && g.category === 'equipment');
      function oreProgress(key) {
        if (!['CommonOre', 'RareOre', 'EpicOre'].includes(key) || !equipment?.totalCosts?.[key]) return '';
        const total = equipment.totalCosts[key], spent = total - (equipment.costs[key] || 0);
        const pct = Math.max(0, Math.min(100, spent / total * 100));
        return '<div class="pv-ore-bar">' +
          '<div class="pv-ore-meta"><span>已投入 ' + intFmt(spent) + ' / ' + intFmt(total) + '</span><b>' + number(pct) + '%</b></div>' +
          '<i><b style="width:' + pct.toFixed(1) + '%"></b></i>' +
        '</div>';
      }
      field('costs').innerHTML = [...keys].filter(k => remaining[k] > 0 || inventory[k] != null).map(k => {
        const accent = resourceThemes[k] || '#64748b';
        const gapVal = inventory[k] == null ? null : Math.max(0, (remaining[k] || 0) - inventory[k]);
        return '<div class="pv-resource" style="--res-c:' + accent + '">' +
          '<div class="pv-res-head">' +
            '<span class="pv-res-title">' + resImg(k, 22) + '<strong>' + esc(costName(k)) + '</strong></span>' +
            '<b class="pv-res-total">' + intFmt(remaining[k] || 0) + '</b>' +
          '</div>' +
          oreProgress(k) +
          '<label class="pv-stock-row"><span>已有库存</span><input type="number" min="0" step="1" inputmode="numeric" placeholder="选填" data-stock="' + esc(k) + '" value="' + esc(inventory[k] ?? '') + '"></label>' +
          '<div class="pv-gap-row" data-gap>' + (gapVal == null ? '还需筹集 <b>—</b>' : gapVal === 0 ? '<span class="pv-gap-ok">库存已足够</span>' : '还需筹集 <b>' + intFmt(gapVal) + '</b>') + '</div>' +
        '</div>';
      }).join('') || '<p class="pv-empty-note">当前范围内没有待支付的升级费用。</p>';
      if (focusedStock) {
        const input = Array.from(field('costs').querySelectorAll('[data-stock]')).find(el => el.dataset.stock === focusedStock);
        if (input) {
          input.value = previousStock;
          input.focus({ preventScroll: true });
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    }

    function renderEvents() {
      const host = field('events');
      const engine = globalThis.COCQueueBoost;
      if (!host || !engine?.getClanEvents) return;
      lastEventsAt = Math.floor(Date.now() / 1000);
      const events = engine.getClanEvents(Date.now());
      host.innerHTML = events.map(ev => {
        const cls = ev.status === 'signup' ? ' is-signup' : ev.status === 'active' ? ' is-active' : '';
        return '<div class="pv-ev-card' + cls + '" title="' + esc(ev.scheduleNote) + '">' +
          '<img class="pv-ev-ico" src="' + esc(assetUrl(ev.icon)) + '" width="30" height="30" alt="" aria-hidden="true" decoding="async">' +
          '<div class="pv-ev-body">' +
            '<div class="pv-ev-top"><strong>' + esc(ev.name) + '</strong><span class="pv-ev-badge">' + esc(ev.badgeText) + '</span></div>' +
            '<div class="pv-ev-time">' + esc(ev.dateText ?? duration(ev.remainingSeconds)) + '</div>' +
            '<small class="pv-ev-note">' + esc(ev.scheduleNote) + '</small>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    function renderBoostBar(queue, sim) {
      const host = field('boost');
      const engine = globalThis.COCQueueBoost;
      if (!host || !engine || !queue.length) {
        if (host) host.innerHTML = '';
        return;
      }
      const roles = new Set(sim.items.map(x => x.role));
      const relevant = engine.BOOST_DEFS.filter(def =>
        (def.scope === 'builder' && roles.has('builder')) ||
        (def.scope === 'lab' && roles.has('lab')) ||
        (def.scope === 'pet' && roles.has('pet')) ||
        (def.scope === 'labPet' && (roles.has('lab') || roles.has('pet'))) ||
        (def.scope === 'bb' && roles.has('bb'))
      );
      const bRate = Math.round((report.helpers?.builderSecondsPerDay || 0) / 3600);
      const lRate = Math.round((report.helpers?.researchSecondsPerDay || 0) / 3600);
      const showBHelper = roles.has('builder') && bRate > 0;
      const showLHelper = roles.has('lab') && lRate > 0;
      if (!relevant.length && !showBHelper && !showLHelper) {
        host.innerHTML = '';
        return;
      }
      const previous = host.querySelector('details');
      const wasOpen = previous ? previous.open : sim.hasAnyBoost;
      const active = previous?.contains(document.activeElement) ? document.activeElement : null;
      const summaryStatus = sim.hasAnyBoost
        ? '<span class="pv-boost-saved-pill">试算共省 ' + esc(duration(sim.totalSavedSeconds)) + '</span>'
        : '<small>预览加速后的完工时间，保留原进度</small>';

      const itemControls = relevant.map(def => {
        const val = boostState[def.id] || 0;
        return '<div class="pv-boost-chip' + (val ? ' is-on' : '') + '" title="' + esc(def.note) + '">' +
          '<img src="' + esc(assetUrl(def.icon)) + '" width="24" height="24" alt="" aria-hidden="true">' +
          '<div class="pv-boost-meta"><b>' + esc(def.short) + (def.cnOnly ? '<em>国服</em>' : '') + '</b><small>' + esc(def.sub || def.note.split('（')[0]) + '</small></div>' +
          '<div class="pv-stepper">' +
            '<button type="button" data-boost-step="' + esc(def.id) + '" data-delta="-1" aria-label="减少' + esc(def.name) + '"' + (val <= 0 ? ' disabled' : '') + '>−</button>' +
            '<span>' + val + '</span>' +
            '<button type="button" data-boost-step="' + esc(def.id) + '" data-delta="1" aria-label="增加' + esc(def.name) + '"' + (val >= def.max ? ' disabled' : '') + '>+</button>' +
          '</div>' +
        '</div>';
      }).join('');

      const helperControls =
        (showBHelper ? '<button type="button" class="pv-boost-toggle' + (boostState.builderHelper ? ' is-on' : '') + '" data-boost-helper="builderHelper" aria-pressed="' + Boolean(boostState.builderHelper) + '">' +
          entityImg('124000000', 22) + '<span>派建筑学徒 (-' + bRate + 'h)</span></button>' : '') +
        (showLHelper ? '<button type="button" class="pv-boost-toggle' + (boostState.labHelper ? ' is-on' : '') + '" data-boost-helper="labHelper" aria-pressed="' + Boolean(boostState.labHelper) + '">' +
          entityImg('124000001', 22) + '<span>派实验助手 (-' + lRate + 'h)</span></button>' : '');

      host.innerHTML =
        '<details class="pv-boost-box"' + (wasOpen ? ' open' : '') + '>' +
          '<summary>' +
            '<span class="pv-boost-title">⚡ 药水 / 零食加速试算</span>' +
            summaryStatus +
            '<span class="pv-boost-chevron" aria-hidden="true"></span>' +
          '</summary>' +
          '<div class="pv-boost-body">' +
            '<div class="pv-boost-grid">' + itemControls + '</div>' +
            (helperControls || sim.hasAnyBoost
              ? '<div class="pv-boost-foot">' +
                  '<div class="pv-boost-helpers">' + helperControls + '</div>' +
                  (sim.hasAnyBoost ? '<button type="button" class="pv-btn pv-boost-reset" data-boost-reset>清空试算</button>' : '') +
                '</div>'
              : '') +
          '</div>' +
        '</details>';
      if (active) {
        // 试算会重绘整个区域，保留正在操作的同一个步进按钮或开关。
        const { boostStep, delta, boostHelper } = active.dataset;
        const target = [...host.querySelectorAll('button:enabled')].find(b =>
          boostStep ? b.dataset.boostStep === boostStep && b.dataset.delta === delta :
          boostHelper ? b.dataset.boostHelper === boostHelper : false);
        const sibling = boostStep && [...host.querySelectorAll('button:enabled')].find(b => b.dataset.boostStep === boostStep);
        (target || sibling || host.querySelector('summary'))?.focus({ preventScroll: true });
      }
    }

    function renderQueue() {
      const isLive = timeMode === 'live' && snapshot?.timestamp != null;
      const doneList = isLive && liveAdvance?.completed ? liveAdvance.completed : [];
      const descEl = field('queue-desc');
      if (descEl) {
        descEl.textContent = isLive
          ? '根据导出时间推算完工进度，不含之后新开工的项目。'
          : snapshot.timestamp == null ? '未提供导出时间，仅显示原始队列。' : '工期与队列固定在导出时刻，可切换到「实时推演」查看预计进度。';
      }
      const compEl = field('completed');
      if (compEl) {
        const completedOpen = compEl.querySelector('details')?.open;
        compEl.innerHTML = doneList.length
          ? '<details class="pv-completed-box"' + (completedOpen ? ' open' : '') + '>' +
              '<summary><span>✓ 预计已完工 <b>' + itemCount(doneList) + '</b> 项，已计入进度</span><small class="pv-comp-toggle"></small></summary>' +
              '<ul class="pv-completed-list">' + doneList.map(item => {
                const isCharge = item.category === 'supercharge';
                const title = isCharge && item.baseLevel != null ? esc(item.baseLevel) + ' 级' + esc(item.name) : esc(item.name);
                const badge = isCharge
                  ? '<span class="pv-lv-pill pv-lv-charge">⚡ 超充 ' + esc(item.fromLevel) + ' → ' + esc(item.toLevel) + ' 阶</span>'
                  : '<span class="pv-lv-pill pv-lv-done">Lv.' + esc(item.fromLevel) + ' → Lv.' + esc(item.toLevel) + '</span>';
                return '<li>' +
                  '<span class="pv-comp-ico">' + entityImg(item.id, 28, '', isCharge ? item.baseLevel : item.toLevel) + '</span>' +
                  '<strong>' + title + (item.count > 1 ? ' ×' + intFmt(item.count) : '') + '</strong>' +
                  badge +
                  '<small>预计完工于 ' + esc(stamp(item.finishedAt)) + '</small>' +
                '</li>';
              }).join('') + '</ul>' +
            '</details>'
          : '';
      }

      const q = report.queue || [];
      if (!q.length) {
        if (field('boost')) field('boost').innerHTML = '';
        field('queue').innerHTML = doneList.length
          ? '<p class="pv-empty-note pv-empty-done">导出时的在建项目预计均已完工。后续开工的项目需要重新导入进度。</p>'
          : '<p class="pv-empty-note">本次导出没有正在升级的项目。</p>';
        return;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const simRefSec = isLive ? nowSec : (report.timestamp ?? nowSec);
      const sim = globalThis.COCQueueBoost?.simulateQueue
        ? globalThis.COCQueueBoost.simulateQueue(q, boostState, simRefSec, report.helpers)
        : { hasAnyBoost: false, totalSavedSeconds: 0, items: q.map((x, sourceIndex) => ({ sourceIndex, count: x.count ?? 1, savedSeconds: 0, newSeconds: x.seconds, newFinishAt: x.finishAt, helperApplied: '' })) };
      renderBoostBar(q, sim);

      field('queue').innerHTML = '<div class="pv-queue-grid">' + sim.items.map(s => {
        const x = q[s.sourceIndex];
        const boosted = s.savedSeconds > 0;
        const isCharge = x.category === 'supercharge';
        const baseLv = isCharge
          ? (x.baseLevel ?? ((effectiveSnapshot || snapshot)?.buildings || []).find(b => b.data === x.id && b.timer === x.seconds)?.lvl ?? null)
          : null;
        const heading = isCharge && baseLv != null
          ? esc(baseLv) + ' 级' + esc(x.name)
          : (x.uncertain && x.level != null ? esc(x.level) + ' 级' + esc(x.name) : esc(x.name));
        const pill = isCharge
          ? '<span class="pv-lv-pill pv-lv-charge">⚡ 超充 ' + esc(x.level) + ' → ' + esc(x.nextLevel) + ' 阶</span>'
          : (x.uncertain || x.nextLevel == null
            ? '<span class="pv-lv-pill pv-lv-warn">待确认</span>'
            : '<span class="pv-lv-pill">Lv.' + esc(x.level) + ' → Lv.' + esc(x.nextLevel) + '</span>');
        const boostLine = boosted
          ? '<span class="pv-q-boost-line">⚡ 加速后 <b>' + esc(stamp(s.newFinishAt)) + '</b>（提前 ' + esc(duration(s.savedSeconds)) + (s.helperApplied ? ' · 含' + esc(s.helperApplied) : '') + '）</span>'
          : '';
        return '<div class="pv-q-card' + (isCharge ? ' is-charge' : '') + (boosted ? ' is-boosted' : '') + '">' +
          '<span class="pv-q-ico">' + entityImg(x.id, 42, '', isCharge ? baseLv : (x.nextLevel ?? x.level)) + '</span>' +
          '<div class="pv-q-main">' +
            '<div class="pv-q-top">' +
              '<strong>' + heading + (s.count > 1 ? ' ×' + intFmt(s.count) : '') + '</strong>' +
              pill +
              (x.helperRecurrent && (s.count === (x.count ?? 1) || s.helperApplied) ? '<span class="pv-helper-pill">⚡ 帮手绑定</span>' : '') +
            '</div>' +
            '<div class="pv-q-meta">' +
              (!isLive ? '<span>导出时剩余 <b>' + esc(duration(x.seconds)) + '</b></span>' :
                boosted ? '<span>原剩余 <b data-finish="' + esc(x.finishAt ?? '') + '"></b></span>' : '') +
              (x.finishAt ? '<span>' + (boosted ? '原预计完工 ' : '预计完工 ') + esc(stamp(x.finishAt)) + '</span>' : '') +
              boostLine +
            '</div>' +
          '</div>' +
          (isLive
            ? '<div class="pv-q-clock">' +
                '<small>' + (boosted ? '加速后剩余' : '预计剩余') + '</small>' +
                (boosted
                  ? '<b class="pv-boost-clock" data-finish="' + esc(s.newFinishAt ?? '') + '"></b>'
                  : '<b data-finish="' + esc(x.finishAt ?? '') + '"></b>') +
              '</div>'
            : (boosted ? '<div class="pv-q-clock"><small>加速后剩余</small><b class="pv-boost-clock">' + esc(duration(s.newSeconds)) + '</b></div>' : '')) +
        '</div>';
      }).join('') + '</div>';
      updateClock();
    }

    function updateLiveReport(nowSec) {
      if (!snapshot || timeMode !== 'live' || snapshot.timestamp == null) return false;
      const crossed = (report.queue || []).some(item => item.finishAt > lastComputeAt && item.finishAt <= nowSec);
      if (!crossed && nowSec - lastComputeAt < 60) return false;
      refresh(true);
      return true;
    }

    function updateClock() {
      if (root.hidden || document.hidden) return;
      const nowSec = Math.floor(Date.now() / 1000);
      // Align refreshes to the clock so events switch at the announced minute.
      if (Math.floor(nowSec / 60) !== Math.floor(lastEventsAt / 60)) renderEvents();
      if (!snapshot || timeMode !== 'live' || snapshot.timestamp == null) return;
      if (updateLiveReport(nowSec)) return;
      for (const cell of root.querySelectorAll('[data-finish]')) {
        const end = Number(cell.dataset.finish), left = end - nowSec;
        cell.textContent = !end ? '—' : left <= 0 ? (cell.classList.contains('pv-boost-clock') ? '试算已完工' : '预计已完工') : duration(left);
        cell.classList.toggle('pv-done-clock', Boolean(end && left <= 0));
      }
    }

    function renderBooks() {
      const labels = { building: '建筑之书', hero: '英雄之书', fighting: '战斗之书', spell: '法术之书' };
      field('books').innerHTML = '<div class="pv-book-grid">' + Object.entries(labels).map(([k, label]) => {
        const b = report.bookSuggestions?.[k];
        return '<div class="pv-book-card' + (b ? '' : ' is-empty') + '">' +
          '<img class="pv-book-img" src="' + bookIcons[k] + '" width="40" height="48" alt="" aria-hidden="true">' +
          '<div class="pv-book-info">' +
            '<span class="pv-book-name">' + label + '</span>' +
            '<b>' + esc(b ? duration(b.seconds) : '暂无推荐') + '</b>' +
            (b ? '<small class="pv-book-target">' + entityImg(b.id, 18, '', b.nextLevel ?? b.level) + '<span>' + esc(b.name) + ' Lv.' + esc(b.level) + '→' + esc(b.nextLevel) + '</span></small>' : '<small>当前无可推荐升级</small>') +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }

    function renderRows(preserveScroll = false) {
      const previous = preserveScroll ? field('table').querySelector('.pv-scroll') : null;
      const scrollTop = previous?.scrollTop, scrollLeft = previous?.scrollLeft;
      const tableFocused = previous && document.activeElement === previous;
      const query = field('search').value.trim().toLowerCase(), group = field('group').value;
      root.querySelectorAll('.pv-group-row').forEach(el => {
        const selected = el.dataset.group === group;
        el.classList.toggle('active', selected);
        el.setAttribute('aria-pressed', String(selected));
      });
      const rows = report.rows.filter(r =>
        (!group || group === r.village + ':' + r.category) &&
        (!field('unfinished').checked || (!r.container && (r.level < r.targetLevel || r.missing || r.seconds > 0))) &&
        (!query || String(r.name).toLowerCase().includes(query) || String(r.key).toLowerCase().includes(query))
      );
      if (field('sort').value === 'time') rows.sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'zh-CN'));
      else rows.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
      const limit = 25, maxPage = Math.max(0, Math.ceil(rows.length / limit) - 1);
      page = Math.min(Math.max(page, 0), maxPage);

      btn('reset-rows').hidden = !query && !group && field('sort').value === 'time' && field('unfinished').checked;
      field('table').innerHTML = rows.length
        ? '<div class="pv-scroll" role="region" tabindex="0" aria-label="升级明细，可滚动查看更多项目"><table><thead><tr><th>升级项目</th><th>当前 → 目标</th><th>数量</th><th>剩余工时</th><th>待付资源</th></tr></thead><tbody>' +
          rows.slice(page * limit, (page + 1) * limit).map(r => {
            const isCharge = r.category === 'supercharge';
            const rowName = isCharge && r.baseLevel != null ? esc(r.baseLevel) + ' 级' + esc(r.name) : esc(r.name);
            const levelPill = r.container
              ? '<span class="pv-lv-pill">已建/已解锁</span>'
              : isCharge
                ? '<span class="pv-lv-pill pv-lv-charge">超充 ' + esc(r.level) + ' → ' + esc(r.targetLevel) + ' 阶</span>'
                : '<span class="pv-lv-pill">Lv.' + esc(r.level) + ' → Lv.' + esc(r.targetLevel) + '</span>';
            return '<tr class="' + (r.complete ? 'pv-row-done' : r.timer ? 'pv-row-active' : '') + '">' +
              '<th scope="row"><div class="pv-row-item">' +
                '<span class="pv-row-ico">' + entityImg(r.id, 30, '', isCharge ? r.baseLevel : (r.level > 0 ? r.level : 1)) + '</span>' +
                '<span class="pv-row-label"><b>' + rowName + '</b>' +
                  (r.missing ? '<span class="pv-badge b-miss">未建/未解锁</span>' : '') +
                  (!r.missing && r.locked && isCharge ? '<span class="pv-badge b-miss">需本体满级</span>' : '') +
                  (r.timer ? '<span class="pv-badge b-up">' + (isCharge ? '充能中' : '升级中') + '</span>' : '') +
                  (r.complete ? '<span class="pv-badge b-ok">已满</span>' : '') +
                '</span>' +
              '</div></th>' +
              '<td>' + levelPill + '</td>' +
              '<td class="pv-num-cell">×' + intFmt(r.count) + '</td>' +
              '<td class="pv-num-cell pv-row-time"><span class="pv-cell-label" aria-hidden="true">剩余工时</span>' + esc(duration(r.seconds)) + '</td>' +
              '<td class="pv-row-cost"><span class="pv-cell-label" aria-hidden="true">待付资源</span>' + resourceChips(r.costs, 15) + '</td>' +
            '</tr>';
          }).join('') + '</tbody></table></div>'
        : '<p class="pv-empty-note">当前筛选条件下没有匹配项目。</p>';

      if (previous && rows.length) {
        const scroller = field('table').querySelector('.pv-scroll');
        scroller.scrollTop = scrollTop;
        scroller.scrollLeft = scrollLeft;
        if (tableFocused) scroller.focus({ preventScroll: true });
      }
      field('page').textContent = '共 ' + rows.length + ' 条 · 第 ' + (page + 1) + ' / ' + (maxPage + 1) + ' 页';
      btn('prev').disabled = page === 0;
      btn('next').disabled = page === maxPage;
    }

    const toggle = field('config-toggle');
    toggle.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    });
    btn('clipboard').addEventListener('click', importFromClipboard);
    btn('clipboard-top').addEventListener('click', importFromClipboard);
    btn('compute').addEventListener('click', () => applyInput());
    btn('demo')?.addEventListener('click', () => {
      try {
        const sample = buildDemoVillage(catalog);
        accept(sample, true, { syncStore: false, statusText: '19 本示例 · 仅供本页体验' });
        revealReport();
      } catch (error) {
        message('示例村庄载入失败：' + error.message, true);
      }
    });
    btn('exit-demo').addEventListener('click', () => {
      const raw = globalThis.COCVillageStore?.getRaw?.();
      if (!raw) {
        resetView('');
        btn('clipboard').focus?.({ preventScroll: true });
        return;
      }
      try {
        accept(raw, true, { syncStore: false, statusText: '已返回本机村庄。' });
        field('json').value = raw;
        revealReport();
      } catch (error) { resetView('本机村庄无法载入：' + error.message, true); }
    });
    field('json').addEventListener('paste', () => {
      const sequence = ++importSequence;
      setTimeout(() => { if (sequence === importSequence && !remotePreview) applyInput(true); }, 0);
    });
    btn('file').addEventListener('click', () => field('file').click());
    field('file').addEventListener('change', async e => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      const sequence = ++importSequence;
      let text;
      try { text = await file.text(); }
      catch (error) {
        if (sequence === importSequence) importError('文件读取失败', error.message);
        return;
      }
      if (sequence !== importSequence) return;
      // accept 会递增导入序号。解析失败也要反馈，不能被异步读取的过期保护忽略。
      try {
        accept(text, true, { publish: true });
        field('json').value = text;
      } catch (error) { importError('文件内容无法导入', error.message); }
    });
    for (const modeBtn of root.querySelectorAll('[data-time-mode]')) {
      modeBtn.addEventListener('click', () => {
        const nextMode = modeBtn.dataset.timeMode;
        if (!nextMode || nextMode === timeMode) return;
        timeMode = nextMode;
        syncModeButtons();
        refresh();
        if (snapshot && !remotePreview) {
          if (timeMode === 'snapshot') {
            message('导出快照 · 显示导出时的原始进度。');
          } else {
            const completed = liveAdvance ? itemCount(liveAdvance.completed) : 0;
            message('实时推演 · ' + (completed ? '预计已完工 ' + completed + ' 项。' : '已更新至当前时间。'));
          }
        }
      });
    }
    field('accounts').addEventListener('change', () => { resetDelete(); btn('load').disabled = btn('forget').disabled = !field('accounts').value; });
    btn('save').addEventListener('click', () => {
      if (remotePreview || !snapshot?.tag || snapshot.tag === DEMO_TAG) return;
      try {
        if (!globalThis.COCVillageStore.save(snapshot, { source: 'progress' })) {
          message('本机已保留该账号更新的快照。当前导入仍可用于计算。'); return;
        }
        accounts(storageKey(snapshot.tag));
        message('已保存当前村庄的最新快照。');
      } catch (error) { message('保存失败：' + error.message, true); }
    });
    btn('load').addEventListener('click', () => {
      try {
        const key = field('accounts').value, raw = localStorage.getItem(key);
        if (!raw) throw new Error('找不到所选存档');
        accept(raw, true, { syncStore: false });
        globalThis.COCVillageStore.selectSaved(key, { source: 'progress' });
        field('json').value = raw;
        revealReport();
      } catch (error) { message('载入失败：' + error.message, true); }
    });
    btn('forget').addEventListener('click', () => {
      const key = field('accounts').value;
      if (!key?.startsWith(prefix)) return;
      if (confirmDelete !== key) { confirmDelete = key; btn('forget').textContent = '确认删除'; return; }
      try {
        globalThis.COCVillageStore.forget(key);
        accounts(snapshot?.tag ? storageKey(snapshot.tag) : '', true);
        message('已删除所选本机存档。');
      }
      catch (error) { message(error.message, true); }
    });
    addEventListener('coc:gold-pass-change', () => refresh());
    addEventListener('coc:village-change', e => {
      if (remotePreview || e.detail?.source === 'progress') return;
      const incoming = e.detail?.village;
      if (!incoming) { resetView('已清除当前村庄。'); return; }
      const raw = globalThis.COCVillageStore.getRaw();
      try {
        accept(raw, true, { syncStore: false, statusText: '已同步当前村庄。' });
        field('json').value = raw;
      } catch (error) {
        resetView('当前村庄无法计算进度：' + error.message, true);
        field('json').value = raw;
      }
    });
    for (const id of ['target', 'builders', 'helpers']) field(id).addEventListener('change', () => refresh());
    field('costs').addEventListener('input', e => {
      const input = e.target; if (!input.matches('[data-stock]')) return;
      const k = input.dataset.stock;
      if (input.value === '' || !input.validity.valid || !Number.isSafeInteger(input.valueAsNumber)) delete inventory[k];
      else inventory[k] = input.valueAsNumber;
      const gap = input.closest('.pv-resource').querySelector('[data-gap]');
      if (input.value !== '' && inventory[k] == null) {
        gap.innerHTML = '<span class="pv-gap-err">请输入非负整数</span>';
      } else if (inventory[k] == null) {
        gap.innerHTML = '还需筹集 <b>—</b>';
      } else {
        const diff = Math.max(0, (report.costs[k] || 0) - inventory[k]);
        gap.innerHTML = diff === 0 ? '<span class="pv-gap-ok">库存已足够</span>' : '还需筹集 <b>' + intFmt(diff) + '</b>';
      }
    });
    field('quicknav').addEventListener('click', e => {
      const shareBtn = e.target.closest('[data-do="share-progress"]');
      if (shareBtn) {
        if (!remotePreview && snapshot && report && globalThis.COCShareCard?.openProgressCard) {
          globalThis.COCShareCard.openProgressCard({
            snapshot, report, catalog,
            isLive: timeMode === 'live' && snapshot.timestamp != null,
            elapsedSeconds: liveAdvance?.elapsedSeconds || 0,
            builders: Number(field('builders').value),
            target: field('target').value,
            discount: globalThis.COCGoldPass?.get?.() ?? 0
          });
        }
        return;
      }
      const trigger = e.target.closest('[data-jump]'); if (!trigger) return;
      find('#' + trigger.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    field('boost').addEventListener('click', e => {
      const stepBtn = e.target.closest('[data-boost-step]');
      if (stepBtn) {
        const id = stepBtn.dataset.boostStep;
        const delta = Number(stepBtn.dataset.delta || 0);
        const def = globalThis.COCQueueBoost?.BOOST_DEFS?.find(d => d.id === id);
        if (!def) return;
        boostState[id] = Math.max(0, Math.min(def.max, (boostState[id] || 0) + delta));
        renderQueue();
        return;
      }
      const helperBtn = e.target.closest('[data-boost-helper]');
      if (helperBtn) {
        const key = helperBtn.dataset.boostHelper;
        if (key === 'builderHelper' || key === 'labHelper') {
          boostState[key] = !boostState[key];
          renderQueue();
        }
        return;
      }
      if (e.target.closest('[data-boost-reset]')) {
        boostState = defaultBoosts();
        renderQueue();
      }
    });
    field('groups').addEventListener('click', e => {
      const button = e.target.closest('[data-group]'); if (!button) return;
      const next = field('group').value === button.dataset.group ? '' : button.dataset.group;
      field('group').value = next;
      if (next) field('search').value = '';
      page = 0;
      renderRows();
      if (next) field('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    for (const id of ['group', 'sort', 'unfinished']) field(id).addEventListener('change', () => { page = 0; renderRows(); });
    field('search').addEventListener('input', () => { page = 0; renderRows(); });
    btn('reset-rows').addEventListener('click', () => {
      field('group').value = '';
      field('search').value = '';
      field('unfinished').checked = true;
      field('sort').value = 'time';
      page = 0;
      renderRows();
      field('search').focus({ preventScroll: true });
    });
    function turnPage(step) {
      page += step;
      renderRows();
      const table = field('table');
      if (table.getBoundingClientRect().top < 0) table.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    btn('prev').addEventListener('click', () => turnPage(-1));
    btn('next').addEventListener('click', () => turnPage(1));
    addEventListener('storage', e => { if (e.key === null || e.key.startsWith(prefix)) accounts(field('accounts').value, true); });
    readBookReport = () => {
      const now = Math.floor(Date.now() / 1000);
      if (!remotePreview && snapshot?.tag !== DEMO_TAG) {
        updateLiveReport(now);
        return report;
      }
      // The example belongs to this preview. Gift estimates follow the player's active village.
      const personal = globalThis.COCVillageStore?.get();
      if (!personal || personal.tag === DEMO_TAG) return null;
      return computeWithMode(personal, { ...options(), ...personalSettings, inventory: {} }, now, personalSettings?.mode).computed;
    };
    function resumeClock() { clearInterval(clockTimer); clockTimer = setInterval(updateClock, 1000); updateClock(); }
    document.addEventListener('visibilitychange', updateClock);
    new MutationObserver(updateClock).observe(root, { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('pagehide', () => clearInterval(clockTimer));
    addEventListener('pageshow', resumeClock);
    setViewState('empty');
    transfer = globalThis.COCVillageSync?.mount(root, {
      current: () => remotePreview || snapshot?.tag === DEMO_TAG ? null : snapshot,
      notice: message,
      cover() {
        resetView(''); remotePreview = true; root.dataset.syncPreview = 'yes'; transfer?.updateButtons();
      },
      preview(village) {
        accept(village, true, { syncStore: false, remote: true });
        field('json').value = '';
      },
      use(village, statusText) {
        accept(village, true, { statusText });
        field('json').value = JSON.stringify(village);
      },
      restore(statusText) {
        const raw = globalThis.COCVillageStore?.getRaw?.();
        if (raw) {
          accept(raw, true, { syncStore: false, statusText });
          field('json').value = raw;
        } else resetView(statusText);
      }
    });
    resumeClock();
    renderEvents();
    accounts();
    const initialRaw = globalThis.COCVillageStore?.getRaw?.();
    if (initialRaw) {
      try {
        field('json').value = initialRaw;
        accept(initialRaw, true, { syncStore: false });
      } catch (error) { message('当前村庄无法计算进度：' + error.message, true); }
    }
  }

  globalThis.COCVillage = Object.freeze({ mount, getBookAdvice });
})();
