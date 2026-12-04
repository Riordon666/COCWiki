(() => {
  'use strict';

  const groups = {
    magicItems: '魔法物品', magicSnacks: '魔法零食', resources: '资源与货币',
    chests: '随机宝箱', tables: '机制速查'
  };
  const cardCategories = ['magicItems', 'magicSnacks', 'resources', 'chests'];
  const subGroupOrder = {
    magicItems: ['魔法书', '魔法锤', '符石', '药水', '怀表', '其他'],
    magicSnacks: ['常驻零食', '活动专属'],
    resources: ['常规资源', '装备矿石', '特殊与部落货币', '活动专属材料'],
    chests: ['主宝箱', '矿石宝箱']
  };
  const groupTones = {
    '魔法书': 'book', '魔法锤': 'hammer', '符石': 'rune', '药水': 'potion', '怀表': 'watch', '其他': 'other',
    '常驻零食': 'snack-core', '活动专属': 'snack-event',
    '常规资源': 'res-core', '装备矿石': 'res-ore', '特殊与部落货币': 'res-special', '活动专属材料': 'res-event',
    '主宝箱': 'chest', '矿石宝箱': 'chest-ore'
  };
  const chestTones = {
    commonchest: 'chest-common', rarechest: 'chest-rare',
    epicchest: 'chest-epic', legendarychest: 'chest-legendary'
  };
  const colIcons = {
    '金币': 'assets/wiki/res-Gold.webp',
    '圣水': 'assets/wiki/res-Elixir.webp',
    '暗黑重油': 'assets/wiki/res-DarkElixir.webp',
    '闪亮矿石': 'assets/wiki/res-CommonOre.webp',
    '璀璨矿石': 'assets/wiki/res-RareOre.webp',
    '星辉矿石': 'assets/wiki/res-EpicOre.webp',
    '累计宝石': 'assets/wiki/res-Diamonds.webp'
  };
  const villageTone = { '家乡': 'home', '夜世界': 'builder', '部落都城': 'capital' };
  const closeSvg = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';
  const prevSvg = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const nextSvg = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const assetUrl = globalThis.COCAssetUrl ?? (path => path);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const integer = new Intl.NumberFormat('zh-CN');
  const display = value => typeof value === 'number' ? integer.format(value) : value;
  const norm = value => String(value ?? '').normalize('NFKC').replace(/(\d)[,，](?=\d{3}(?:\D|$))/g, '$1').toLowerCase().trim();
  const validIcon = path => typeof path === 'string' && /^assets\/(?:wiki|icons)\/[\w/-]+\.(?:webp|png)$/.test(path);
  const miniIcon = (path, cls = 'ci-mini-ico') => '<img class="' + cls + '" src="' + escape(assetUrl(path)) + '" width="14" height="14" alt="" aria-hidden="true" decoding="async">';
  const itemRoute = id => '#wiki/items/' + encodeURIComponent(id);

  function button(action, value, label, selected) {
    return '<button type="button" data-action="' + action + '" data-value="' + escape(value) +
      '" aria-pressed="' + Boolean(selected) + '">' + escape(label) + '</button>';
  }

  function tagHtml(text) {
    let tone = '';
    if (text === '国服专属') tone = ' is-cn';
    else if (text === '家乡') tone = ' is-home';
    else if (text === '夜世界') tone = ' is-builder';
    else if (text === '部落都城') tone = ' is-capital';
    return '<span class="ci-tag' + tone + '">' + escape(text) + '</span>';
  }

  function factMap(item) {
    return new Map((item.facts || []).map(([k, v]) => [k, String(v ?? '')]));
  }

  function tileSummaryHtml(item, catKey) {
    const fm = factMap(item);
    if (catKey === 'magicItems') {
      const mult = fm.get('加速倍率');
      const dur = fm.get('生效时间');
      if (mult && dur) return escape(mult.replace(/\s+/g, '') + ' · ' + dur);
      if (dur && item.sellGems) return escape(dur) + ' · ' + miniIcon('assets/wiki/res-Diamonds.webp') + escape(item.sellGems);
      if (item.maxCount && item.sellGems) return '上限 ' + escape(item.maxCount) + ' · ' + miniIcon('assets/wiki/res-Diamonds.webp') + escape(item.sellGems);
      if (fm.get('使用单位')) return escape(fm.get('使用单位'));
      return escape(item.scope || '');
    }
    if (catKey === 'magicSnacks') {
      const mult = fm.get('加速倍率');
      const dur = fm.get('生效时间');
      const battles = fm.get('生效战斗');
      const loot = fm.get('进攻可得资源');
      const defLoot = fm.get('资源车资源');
      const defUses = fm.get('生效防御');
      const extraStar = fm.get('额外胜利之星奖励');
      if (mult && dur) return escape(mult.replace(/\s+/g, '') + ' · ' + dur);
      if (loot) return escape('进攻资源 ' + loot);
      if (defLoot) return escape((defUses ? defUses.replace(/\s+/g, '') + ' · ' : '') + defLoot);
      if (extraStar) return escape('+' + extraStar.replace(/\s+/g, '') + '胜利之星');
      if (dur && battles) return escape(dur + ' · ' + battles.replace(/\s+/g, ''));
      if (battles) return escape(battles.replace(/\s+/g, '') + '生效');
      if (dur) return escape('持续 ' + dur);
      return escape(item.subGroup || '即时生效');
    }
    if (catKey === 'chests') {
      const pool = fm.get('奖励种类') || '';
      const count = pool ? pool.split('、').filter(Boolean).length : 0;
      if (item.subGroup === '矿石宝箱') return escape(pool || '矿石宝箱');
      return count ? escape('可开出 ' + count + ' 类奖励') : escape(item.subGroup || '');
    }
    if (fm.get('持有上限')) return escape('上限 ' + fm.get('持有上限').replace(/\s+/g, ''));
    return escape(item.scope || item.subGroup || '');
  }

  function factValueHtml(label, value) {
    const str = String(value ?? '');
    if (label === '出售可得' && str.includes('宝石')) {
      return '<span class="ci-val-ico">' + miniIcon('assets/wiki/res-Diamonds.webp') + escape(str) + '</span>';
    }
    if ((label === '生效时间' || label === '使用期限') && str) {
      return '<span class="ci-val-ico">' + miniIcon('assets/wiki/res-Clock.webp') + escape(str) + '</span>';
    }
    return escape(str);
  }

  let activeNavigate = () => {};

  function mount(root, initialId = '') {
    const catalog = globalThis.COCItemsCatalog;
    const allItemsById = new Map();
    for (const catKey of cardCategories) {
      for (const item of catalog[catKey] || []) {
        allItemsById.set(item.id, { item, catKey });
      }
    }

    const state = {
      category: 'magicItems', query: '', everywhere: false,
      table: catalog.tables[0].id, village: '', sort: 'desc', section: '',
      openId: '', visibleIds: [], lastFocus: null
    };
    const categories = Object.keys(groups);
    const categoryButtons = categories.map(key =>
      '<button type="button" class="ci-nav-btn" data-action="category" data-value="' + key + '"><span>' +
      groups[key] + '</span><span class="ci-nav-count">' + catalog[key].length + '</span></button>').join('');

    const totalCards = cardCategories.reduce((sum, key) => sum + (catalog[key]?.length || 0), 0);
    root.innerHTML = '<section class="ci-library cc-look" aria-labelledby="ci-title">' +
      '<header class="cc-look-header"><h2 id="ci-title">道具与机制图鉴</h2>' +
      '<p>' + totalCards + ' 项道具与宝箱 <span aria-hidden="true">·</span> ' + catalog.tables.length + ' 份机制速查 <span aria-hidden="true">·</span> 国际服 ' + escape(catalog.version) + '</p></header>' +
      '<div class="cc-look-controls ci-searchbar"><div class="cc-look-searcher" role="search">' +
      '<svg class="cc-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" autocomplete="off" data-items="search" aria-label="搜索道具与机制" placeholder="搜索道具、零食、资源或表内数值…">' +
      '<kbd class="cc-search-kbd" aria-hidden="true">/</kbd><button type="button" data-action="clear" aria-label="清空搜索" hidden>' + closeSvg + '</button></div>' +
      '<div class="ci-bar-meta"><span class="ci-count" data-count role="status"></span><button class="cc-look-reset-chip" data-action="reset" type="button" hidden>重置筛选</button></div></div>' +
      '<div class="ci-layout"><nav class="ci-nav" aria-label="道具与机制分类">' +
      '<button type="button" class="ci-nav-btn" data-action="category" data-value="all" hidden><span>全部结果</span></button>' + categoryButtons +
      '</nav><div data-results class="ci-content"></div></div>' +
      '<dialog class="cc-look-modal ci-modal" data-items-modal aria-labelledby="ci-modal-title"></dialog></section>';

    const search = root.querySelector('[data-items="search"]');
    const results = root.querySelector('[data-results]');
    const count = root.querySelector('[data-count]');
    const reset = root.querySelector('[data-action="reset"]');
    const clear = root.querySelector('[data-action="clear"]');
    const navButtons = Array.from(root.querySelectorAll('[data-action="category"]'));
    const modal = root.querySelector('[data-items-modal]');

    function matches(query, values) {
      const key = norm(values.join(' '));
      return query.every(term => key.includes(term));
    }

    function tableParts(guide, terms) {
      const guideWords = [guide.name, guide.id, guide.description];
      return guide.sections.map(section => {
        const context = [...guideWords, section.name, ...section.columns];
        let rows = section.rows.filter(row => matches(terms, [...context, ...row]));
        if (state.village && Number.isInteger(section.villageColumn)) {
          rows = rows.filter(row => row[section.villageColumn] === state.village);
        }
        if (Number.isInteger(section.gemColumn)) {
          const gems = row => Number(String(row[section.gemColumn]).replace(/,/g, ''));
          rows.sort((a, b) => state.sort === 'asc' ? gems(a) - gems(b) : gems(b) - gems(a));
        }
        return { ...section, rows };
      }).filter(section => section.rows.length);
    }

    function isNumericColumn(section, colIndex) {
      if (colIndex === 0) return false;
      const colName = section.columns[colIndex] || '';
      if (['村庄', '完成条件', '阶段宝石'].includes(colName)) return false;
      if (colIndex === section.gemColumn) return true;
      return section.rows.some(row => typeof row[colIndex] === 'number' || /^[+\-]?\d[\d,.%]*$/.test(String(row[colIndex] ?? '').trim()));
    }

    function renderCell(section, value, colIndex, numeric) {
      const colName = section.columns[colIndex] || '';
      if (colIndex === 0) {
        const text = display(value);
        if (colName === '大本等级' && typeof value === 'number') {
          return '<th scope="row"><span class="ci-th-pill">大本 ' + escape(text) + '</span></th>';
        }
        if (colName === '部落等级' && typeof value === 'number') {
          return '<th scope="row"><span class="ci-th-pill">Lv.' + escape(text) + '</span></th>';
        }
        return '<th scope="row">' + escape(text) + '</th>';
      }
      if (colIndex === section.villageColumn) {
        const vText = String(value ?? '');
        const vTone = villageTone[vText] || 'home';
        return '<td class="ci-cell-nowrap"><span class="ci-vil-pill is-' + vTone + '">' + escape(vText) + '</span></td>';
      }
      if (colIndex === section.gemColumn) {
        return '<td class="ci-cell-num ci-cell-gem">' + miniIcon('assets/wiki/res-Diamonds.webp') + '<b>' + escape(display(value)) + '</b></td>';
      }
      if (colName === '阶段宝石') {
        const formatted = String(value ?? '').split(/\s*\/\s*/).map(part => /^\d+$/.test(part) ? integer.format(Number(part)) : part).join(' / ');
        return '<td class="ci-cell-nowrap ci-cell-stages">' + escape(formatted) + '</td>';
      }
      if (colName === '完成条件') {
        return '<td class="ci-cell-desc">' + escape(display(value)) + '</td>';
      }
      if (numeric) {
        return '<td class="ci-cell-num">' + escape(display(value)) + '</td>';
      }
      return '<td>' + escape(display(value)) + '</td>';
    }

    function renderTable(section) {
      const hint = section.columns.length > 3 ? '<p class="ci-swipe-hint">左右滑动查看全部列</p>' : '';
      const numeric = section.columns.map((_, idx) => isNumericColumn(section, idx));
      const headCells = section.columns.map((col, idx) => {
        const icon = colIcons[col] ? miniIcon(colIcons[col]) : '';
        const cls = numeric[idx] ? ' class="ci-th-num"' : '';
        return '<th scope="col"' + cls + '>' + icon + '<span>' + escape(col) + '</span></th>';
      }).join('');
      return '<div class="ci-table-block"><div class="ci-table-head"><h4>' + escape(section.name) + '</h4>' +
        '<span class="ci-row-badge">共 ' + section.rows.length + ' 行</span></div>' + hint +
        '<div class="ci-scroll" role="region" tabindex="0" aria-label="' + escape(section.name) + '，可横向滚动">' +
        '<table><thead><tr>' + headCells + '</tr></thead><tbody>' +
        section.rows.map(row => '<tr>' + row.map((v, i) => renderCell(section, v, i, numeric[i])).join('') + '</tr>').join('') +
        '</tbody></table></div></div>';
    }

    function guideView(guide, sections, available, across) {
      const scoped = guide.sections.find(x => Number.isInteger(x.villageColumn));
      const villages = scoped ? [...new Set(scoped.rows.map(row => row[scoped.villageColumn]))] : [];
      const sortable = guide.sections.some(x => Number.isInteger(x.gemColumn));
      const controls = [];
      if (!across && guide.sections.length > 1 && available.length) {
        const chosen = sections[0];
        controls.push('<div class="ci-pill-group ci-section-tabs" role="group" aria-label="选择数据表">' +
          available.map(s => button('section', s.id, s.name, s.id === chosen?.id)).join('') + '</div>');
      }
      if (scoped) {
        controls.push('<div class="ci-pill-group" role="group" aria-label="筛选成就村庄">' +
          button('village', '', '全部村庄', !state.village) + villages.map(v => button('village', v, v, state.village === v)).join('') + '</div>');
      }
      if (sortable) {
        controls.push('<div class="ci-pill-group is-sort" role="group" aria-label="宝石收益排序">' +
          button('sort', 'desc', '宝石 高→低', state.sort === 'desc') + button('sort', 'asc', '宝石 低→高', state.sort === 'asc') + '</div>');
      }
      const toolbar = controls.length ? '<div class="ci-toolbar">' + controls.join('') + '</div>' : '';
      return '<article class="ci-guide"><header class="ci-guide-head"><h3>' + escape(guide.name) + '</h3>' +
        (guide.description ? '<p>' + escape(guide.description) + '</p>' : '') + '</header>' + toolbar +
        (sections.length ? sections.map(renderTable).join('') : '<p class="ci-empty-inline">当前条件下没有匹配的行。</p>') + '</article>';
    }

    function tileCard(item, catKey) {
      const tone = chestTones[item.id] || groupTones[item.subGroup] || 'default';
      const cornerBadge = item.region === '国服专属'
        ? '<span class="ci-tile-badge is-cn">国服</span>'
        : item.subGroup === '活动专属' || item.subGroup === '活动专属材料'
          ? '<span class="ci-tile-badge is-event">活动</span>'
          : '';
      const img = validIcon(item.icon)
        ? '<img alt="" decoding="async" loading="lazy" src="' + escape(assetUrl(item.icon)) + '">'
        : '';
      return '<a class="cc-look-card ci-tile is-' + tone + '" href="' + itemRoute(item.id) + '" data-item="' + escape(item.id) + '">' +
        '<span class="ci-tile-media">' + img + cornerBadge + '</span>' +
        '<span class="ci-tile-name">' + escape(item.name) + '</span>' +
        '<small class="ci-tile-sub">' + tileSummaryHtml(item, catKey) + '</small>' +
      '</a>';
    }

    function orderedBuckets(key, buckets) {
      const order = subGroupOrder[key] || [];
      return Array.from(buckets.entries()).sort(([a], [b]) => {
        const ia = order.indexOf(a), ib = order.indexOf(b);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }

    function render() {
      const terms = norm(state.query).split(/\s+/).filter(Boolean);
      const across = state.everywhere && terms.length > 0;
      const parts = [], keys = across ? categories : [state.category];
      const flatVisible = [];
      let num = 0;
      for (const key of keys) {
        const body = [];
        if (key === 'tables') {
          if (!across) body.push('<div class="ci-table-tabs" role="group" aria-label="速查表">' +
            catalog.tables.map(guide => button('table', guide.id, guide.name, guide.id === state.table)).join('') + '</div>');
          for (const guide of catalog.tables) {
            if (!across && guide.id !== state.table) continue;
            const available = tableParts(guide, terms);
            const selected = available.find(s => s.id === state.section) || available[0];
            const sections = !across && selected ? [selected] : available;
            if (across && !sections.length) continue;
            num += sections.reduce((n, s) => n + s.rows.length, 0);
            body.push(guideView(guide, sections, available, across));
          }
        } else {
          const buckets = new Map();
          for (const item of catalog[key]) {
            const values = [groups[key], item.name, item.key, item.subGroup, item.region, item.scope, item.description, ...(item.facts || []).flat()];
            if (item.sections) for (const s of item.sections) values.push(s.name, ...s.rows.flat());
            if (!matches(terms, values)) continue;
            const group = item.subGroup || groups[key];
            if (!buckets.has(group)) buckets.set(group, []);
            buckets.get(group).push(item);
            num++;
          }
          for (const [label, cards] of orderedBuckets(key, buckets)) {
            for (const c of cards) flatVisible.push(c.id);
            body.push('<section class="ci-group"><h3 class="ci-group-title">' + escape(label) + '<span class="ci-group-count">' + cards.length + '</span></h3>' +
              '<div class="ci-tile-grid">' + cards.map(item => tileCard(item, key)).join('') + '</div></section>');
          }
        }
        if (body.length) parts.push((across ? '<h2 class="ci-section-label">' + groups[key] + '</h2>' : '') + body.join(''));
      }
      state.visibleIds = flatVisible;
      const active = root.ownerDocument.activeElement;
      const oldButton = results.contains(active) ? active?.closest('button[data-action]') : null;
      results.innerHTML = parts.join('') || '<div class="ci-empty"><h3>没有找到匹配的条目</h3><p>试试更换关键词或清除当前筛选条件。</p><button type="button" class="cc-look-reset-chip" data-action="reset">清除筛选</button></div>';
      if (oldButton) Array.from(results.querySelectorAll('button[data-action]')).find(b =>
        b.dataset.action === oldButton.dataset.action && b.dataset.value === oldButton.dataset.value)?.focus({ preventScroll: true });
      for (const b of navButtons) {
        b.hidden = b.dataset.value === 'all' && !terms.length;
        b.setAttribute('aria-pressed', String(b.dataset.value === (across ? 'all' : state.category)));
      }
      count.textContent = across ? '共匹配 ' + num + ' 项' :
        groups[state.category] + ' · ' + num + (state.category === 'tables' ? ' 行' : ' 项');
      clear.hidden = !state.query;
      reset.hidden = !state.query && !state.village && state.sort === 'desc' && state.category === 'magicItems';
    }

    function getNeighbors(id, catKey) {
      const pool = state.visibleIds.includes(id)
        ? state.visibleIds
        : (catalog[catKey] || []).map(x => x.id);
      const idx = pool.indexOf(id);
      if (idx === -1 || pool.length <= 1) return { prev: null, next: null, index: idx, total: pool.length };
      return {
        prev: allItemsById.get(pool[(idx - 1 + pool.length) % pool.length])?.item || null,
        next: allItemsById.get(pool[(idx + 1) % pool.length])?.item || null,
        index: idx,
        total: pool.length
      };
    }

    function renderModal(id) {
      const found = allItemsById.get(id);
      if (!found) {
        modal.innerHTML = '<div class="cc-modal-dialog is-empty">' +
          '<div class="cc-modal-topbar"><span class="cc-modal-pos">未找到道具</span>' +
          '<button type="button" class="cc-modal-close" data-modal-close aria-label="关闭展台">' + closeSvg + '</button></div>' +
          '<div class="cc-look-empty"><h3 id="ci-modal-title" tabindex="-1">未找到该道具条目</h3><p>该条目不存在于当前道具图鉴中。</p>' +
          '<button type="button" data-modal-close>返回道具图鉴</button></div></div>';
        return;
      }
      const { item, catKey } = found;
      const nav = getNeighbors(item.id, catKey);
      const tone = chestTones[item.id] || groupTones[item.subGroup] || 'default';
      const posText = groups[catKey] + ' · ' + (item.subGroup || '') + (nav.index >= 0 ? ' · ' + (nav.index + 1) + ' / ' + nav.total : '');

      // Filter out redundant 客户端名称 when identical to item.name, and separate chest 奖励种类
      const rawFacts = item.facts || [];
      const rewardFact = catKey === 'chests' ? rawFacts.find(([label]) => label === '奖励种类') : null;
      const cleanFacts = rawFacts.filter(([label, value]) => {
        if (rewardFact && label === '奖励种类') return false;
        if (label === '客户端名称' && String(value).trim() === String(item.name).trim()) return false;
        return true;
      });

      const factsHtml = cleanFacts.length
        ? '<dl class="ci-modal-facts">' + cleanFacts.map(([label, value]) =>
            '<div><dt>' + escape(label) + '</dt><dd>' + factValueHtml(label, value) + '</dd></div>').join('') + '</dl>'
        : '';
      const rewardChipsHtml = rewardFact
        ? '<section class="ci-modal-pool" aria-label="可能开出奖励"><h4>可能开出奖励 <small>(' +
            String(rewardFact[1] || '').split('、').filter(Boolean).length + ' 类)</small></h4><div class="ci-reward-chips">' +
            String(rewardFact[1] || '').split('、').filter(Boolean).map(name => '<span>' + escape(name) + '</span>').join('') +
          '</div></section>'
        : '';
      const tablesHtml = item.sections?.length
        ? '<section class="ci-modal-tables" aria-label="奖励与大本门槛">' + item.sections.map(renderTable).join('') + '</section>'
        : '';
      let ctaHtml = '';
      if (item.href === '#gifts') ctaHtml = '<div class="ci-modal-cta"><a class="ci-link" href="#gifts" data-modal-leave>前往礼包性价比估值 →</a></div>';
      if (item.href?.startsWith('#wiki/upcoming')) ctaHtml = '<div class="ci-modal-cta"><a class="ci-link" href="#wiki/upcoming" data-modal-leave>前往未来前瞻追踪 →</a></div>';

      // Same sub-group quick switcher strip
      const peers = (catalog[catKey] || []).filter(other => other.subGroup === item.subGroup);
      const relatedHtml = peers.length > 1
        ? '<section class="ci-modal-peers" aria-label="同组条目快切">' +
            '<div class="ci-peers-head"><h4>同组' + escape(item.subGroup || groups[catKey]) + '</h4><span>' + peers.length + ' 项</span></div>' +
            '<div class="ci-peers-grid">' + peers.map(peer =>
              '<button type="button" class="ci-peer-chip' + (peer.id === item.id ? ' is-current' : '') + '" data-modal-jump="' + escape(peer.id) + '">' +
                (validIcon(peer.icon) ? '<img src="' + escape(assetUrl(peer.icon)) + '" width="24" height="24" alt="" aria-hidden="true">' : '') +
                '<span>' + escape(peer.name) + '</span>' +
              '</button>'
            ).join('') + '</div></section>'
        : '';

      const stageArrows = (nav.prev ? '<button type="button" class="ci-stage-nav is-prev" data-modal-jump="' + escape(nav.prev.id) + '" aria-label="上一项：' + escape(nav.prev.name) + '">' + prevSvg + '</button>' : '') +
        (nav.next ? '<button type="button" class="ci-stage-nav is-next" data-modal-jump="' + escape(nav.next.id) + '" aria-label="下一项：' + escape(nav.next.name) + '">' + nextSvg + '</button>' : '');

      const footerNav = (nav.prev || nav.next)
        ? '<div class="ci-modal-foot">' +
            (nav.prev ? '<button type="button" class="ci-foot-btn" data-modal-jump="' + escape(nav.prev.id) + '">' + prevSvg + '<span>上一项：' + escape(nav.prev.name) + '</span></button>' : '<span></span>') +
            (nav.next ? '<button type="button" class="ci-foot-btn" data-modal-jump="' + escape(nav.next.id) + '"><span>下一项：' + escape(nav.next.name) + '</span>' + nextSvg + '</button>' : '<span></span>') +
          '</div>'
        : '';

      modal.innerHTML = '<div class="cc-modal-dialog ci-dialog is-' + tone + '">' +
        '<div class="cc-modal-topbar">' +
          '<span class="cc-modal-pos">' + escape(posText) + '</span>' +
          '<div class="cc-modal-actions">' +
            '<span class="cc-modal-kbd-hint">← / → 切换 · Esc 关闭</span>' +
            '<button type="button" class="cc-modal-copy" data-modal-copy>复制链接</button>' +
            '<button type="button" class="cc-modal-close" data-modal-close aria-label="关闭展台">' + closeSvg + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="cc-modal-body">' +
          '<div class="ci-modal-hero">' +
            '<div class="ci-modal-stage is-' + tone + '">' +
              stageArrows +
              (validIcon(item.icon) ? '<img src="' + escape(assetUrl(item.icon)) + '" alt="' + escape(item.name) + '" decoding="async">' : '') +
            '</div>' +
            '<div class="ci-modal-info">' +
              '<div class="ci-tags">' +
                '<span class="ci-tag is-group">' + escape(item.subGroup || groups[catKey]) + '</span>' +
                [item.region, item.scope].filter(Boolean).map(tagHtml).join('') +
              '</div>' +
              '<h3 id="ci-modal-title" tabindex="-1">' + escape(item.name) + (item.key ? ' <small lang="en">' + escape(item.key) + '</small>' : '') + '</h3>' +
              (item.description ? '<p class="ci-modal-desc">' + escape(item.description) + '</p>' : '') +
              factsHtml + ctaHtml +
            '</div>' +
          '</div>' +
          rewardChipsHtml + tablesHtml + relatedHtml + footerNav +
        '</div>' +
      '</div>';
    }

    function openItem(id, syncHash = true) {
      if (!id) {
        closeModal(false);
        return;
      }
      const found = allItemsById.get(id);
      if (found && !state.everywhere && state.category !== found.catKey) {
        state.category = found.catKey;
        render();
      }
      const opening = !state.openId;
      if (opening) state.lastFocus = root.ownerDocument.activeElement;
      state.openId = id;
      renderModal(id);
      if (!modal.open) {
        if (typeof modal.showModal === 'function') modal.showModal();
        else modal.setAttribute('open', '');
      }
      if (syncHash) {
        const targetHash = itemRoute(id);
        if (location.hash !== targetHash) {
          if (opening) history.pushState({ ...history.state, wikiItemModal: true }, '', targetHash);
          else history.replaceState(history.state, '', targetHash);
        }
      }
      modal.querySelector('#ci-modal-title')?.focus({ preventScroll: true });
    }

    function closeModal(syncHash = true) {
      if (!state.openId && !modal.open) return;
      state.openId = '';
      if (modal.open) {
        if (typeof modal.close === 'function') modal.close();
        else modal.removeAttribute('open');
      }
      if (syncHash && location.hash.startsWith('#wiki/items/')) {
        if (history.state?.wikiItemModal) history.back();
        else history.replaceState(history.state, '', '#wiki/items');
      }
      if (state.lastFocus && typeof state.lastFocus.focus === 'function' && root.contains(state.lastFocus)) {
        state.lastFocus.focus({ preventScroll: true });
      }
      state.lastFocus = null;
    }

    activeNavigate = id => {
      if (id) openItem(String(id), false);
      else closeModal(false);
    };

    search.addEventListener('input', () => {
      if (!state.query.trim() && search.value.trim()) state.everywhere = true;
      state.query = search.value;
      render();
    });

    root.addEventListener('click', event => {
      const tile = event.target.closest('a.ci-tile[data-item]');
      if (tile && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        openItem(tile.dataset.item, true);
        return;
      }
      const target = event.target.closest('button[data-action]');
      if (!target) return;
      const { action, value } = target.dataset;
      switch (action) {
        case 'category':
          state.everywhere = value === 'all';
          if (!state.everywhere) state.category = value;
          break;
        case 'table': state.table = value; state.section = ''; break;
        case 'section': state.section = value; break;
        case 'village': state.village = value; break;
        case 'sort': state.sort = value; break;
        case 'reset':
          Object.assign(state, { category: 'magicItems', table: catalog.tables[0].id, village: '', sort: 'desc', section: '' });
        case 'clear':
          search.value = ''; state.query = ''; state.everywhere = false; search.focus(); break;
        default: return;
      }
      render();
    });

    modal.addEventListener('click', event => {
      if (event.target === modal) {
        closeModal(true);
        return;
      }
      if (event.target.closest('[data-modal-close]')) {
        closeModal(true);
        return;
      }
      if (event.target.closest('[data-modal-leave]')) {
        closeModal(false);
        return;
      }
      const jump = event.target.closest('[data-modal-jump]');
      if (jump) {
        openItem(jump.dataset.modalJump, true);
        return;
      }
      const copyBtn = event.target.closest('[data-modal-copy]');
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
          }, 1500);
        }).catch(() => { copyBtn.textContent = '请从地址栏复制'; });
      }
    });

    modal.addEventListener('cancel', event => {
      event.preventDefault();
      closeModal(true);
    });

    root.ownerDocument.addEventListener('keydown', event => {
      if (!modal.open || !state.openId || !location.hash.startsWith('#wiki/items/') ||
          root.closest('[hidden]') || event.altKey || event.metaKey || event.ctrlKey ||
          event.target?.closest?.('[role="region"]')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const found = allItemsById.get(state.openId);
        if (!found) return;
        const nav = getNeighbors(state.openId, found.catKey);
        const nextItem = event.key === 'ArrowLeft' ? nav.prev : nav.next;
        if (nextItem) {
          event.preventDefault();
          openItem(nextItem.id, true);
        }
      }
    });

    render();
    if (initialId) openItem(String(initialId), false);
  }

  globalThis.COCItems = Object.freeze({ mount, navigate: id => activeNavigate(id) });
})();
