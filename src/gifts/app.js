(() => {
  'use strict';
  const E = COCEngine;
  const icon = COCIcons.icon;
  const tierFor = COCTiers.tierFor;
  const KEY = 'coc-ledger.v1';
  const $ = id => document.getElementById(id);
  const categories = E.categoryColors;
  const modes = {combinedScore: '综合评分', speedScore: '纯加速评分'};
  const shortModes = {combinedScore: '综合', speedScore: '纯加速'};
  const esc = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const score = E.formatDecimal;
  const compact = n => Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4)));
  const copy = value => JSON.parse(JSON.stringify(value));
  const nameOf = p => p.name || p.category;
  const otherMode = m => m === 'combinedScore' ? 'speedScore' : 'combinedScore';

  function optionSummary(option) {
    const [book] = option.items;
    if (option.items.length === 1 && book.type.endsWith('Book') && book.savedMinutesPerBook != null) {
      return option.label.replace(/（王书）/, '') + ' · 每本' + E.formatDuration(book.savedMinutesPerBook);
    }
    return option.label;
  }
  const allLabels = r => r.options.map(optionSummary).join(' / ');
  const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallQuery = matchMedia('(max-width:1023px)');
  const small = () => smallQuery.matches;

  let state, mode = 'combinedScore', category = '全部', view = 'chart', tab = 'detail';
  let pkgId, optionId, compareA, compareB, all, visible, importDraft, toastTimer, savedTimer, restoreTimer, returnFocus;
  const interpolations = new WeakMap();

  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('show');
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3600);
  }
  function storageStatus(ok, label) {
    const el = $('storage-status');
    el.classList.toggle('failed', !ok);
    el.innerHTML = '<i></i><span>' + esc(label) + '</span>';
  }
  function persist(showMessage = true) {
    clearTimeout(savedTimer);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      storageStatus(true, showMessage ? '已保存' : '本地存储');
      if (showMessage) savedTimer = setTimeout(() => storageStatus(true, '本地存储'), 1600);
    } catch {
      storageStatus(false, '未保存');
      toast('浏览器无法保存本地数据。请导出 JSON 备份本次修改。');
    }
  }

  function readInitial() {
    state = copy(COC_DEFAULT);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) {
        persist(false);
      } else {
        const snapshot = E.readSnapshot(raw, COC_DEFAULT);
        state = snapshot.data;
        if (snapshot.upgraded) persist(false);
      }
    } catch {
      storageStatus(false, '本地数据异常');
      toast('本地数据无法读取，已使用内置数据。');
    }
  }
  function update(next, reason) {
    E.validateData(next);
    state = next;
    persist();
    render(reason);
  }
  function previewPackage(pkg, requestedOption) {
    const proposed = state.packages.filter(p => p.id !== pkg.id).concat(pkg);
    E.validateData({...state, packages: proposed});
    const ranked = E.buildRanking(proposed, state.settings, mode).rows;
    const idx = ranked.findIndex(r => r.pkg.id === pkg.id && (!requestedOption || r.options.some(o => o.id === requestedOption)));
    return idx < 0 ? null : {...ranked[idx], rank: idx + 1};
  }
  function savePackage(pkg) {
    const packages = state.packages.slice();
    const index = packages.findIndex(p => p.id === pkg.id);
    if (index === -1) packages.push(pkg); else packages[index] = pkg;
    const next = {...state, dataAsOf: today(), packages};
    E.validateData(next);
    pkgId = pkg.id;
    if (!pkg.options.some(o => o.id === optionId)) optionId = pkg.options[0].id;
    if (category !== '全部') category = pkg.category;
    tab = 'detail';
    update(next, 'entries');
    return true;
  }
  function saveSettings(settings) {
    update({...state, settings}, 'settings');
    return true;
  }
  function deletePackage(id) {
    update({...state, dataAsOf: today(), packages: state.packages.filter(p => p.id !== id)}, 'entries');
    toast('礼包已删除');
  }
  function choose(id, option, openSide = true) {
    const changed = pkgId !== id;
    pkgId = id;
    optionId = option;
    tab = 'detail';
    if (small() && openSide) openSheet();
    render('select');
    if (changed) document.querySelector('.side-scroll').scrollTop = 0;
  }
  function compareWith(rowKey) {
    // 同分怀表在排行榜中共用一行，拆解页仍可选中第二种怀表。
    compareA = all.rows.find(r => r.key === rowKey)?.key ?? all.rows.find(currentRow)?.key;
    if (!compareB || compareB === compareA) compareB = all.rows.find(r => r.key !== compareA)?.key;
    showTab('compare');
  }

  function openForge() {
    const offer = globalThis.COCUpcomingCatalog?.forgeOffer;
    if (!offer) return toast('请刷新页面，重新加载铸造令牌奖励。');
    COCForms.openForge(offer);
  }

  globalThis.App = {
    get state() { return state; },
    get mode() { return mode; },
    icon, toast, openForge, savePackage, saveSettings, previewPackage, deletePackage,
    selectOption: choose, compareWith, editPackage: pkg => COCForms.openEditor(pkg)
  };

  function currentRow(r) {
    return r.pkg.id === pkgId && r.options.some(o => o.id === optionId);
  }
  function renderFilters() {
    for (const button of $('filters').children) {
      const value = button.dataset.category;
      const count = value === '全部' ? all.rows.length : all.rows.filter(r => r.pkg.category === value).length;
      button.querySelector('.filter-count').textContent = count;
      button.setAttribute('aria-pressed', String(value === category));
      if (value === category) {
        const picker = $('gift-category');
        picker.textContent = value === '全部' ? '全部分类' : value.replace(/礼包$/, '');
        picker.setAttribute('aria-label', '礼包分类，' + value + '，' + count + ' 项排行');
        picker.classList.toggle('filtered', value !== '全部');
      }
    }
  }
  function usesDefault(current, defaults) {
    return Object.keys(defaults).every(key => typeof defaults[key] === 'object'
      ? usesDefault(current[key], defaults[key]) : current[key] === defaults[key]);
  }
  function renderHeader() {
    $('summary').innerHTML =
      '<span><b>礼包性价比</b></span>' +
      '<span>收录 <b>' + state.packages.length + '</b> 档位</span>' +
      '<span><b>' + all.rows.length + '</b> 项排行</span>' +
      '<span>更新 <time>' + esc(state.dataAsOf) + '</time></span>';
    $('score-switch').classList.toggle('speed', mode === 'speedScore');
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    renderFilters();
    const s = state.settings, c = s.combinedBenchmark, b = s.speedBenchmark, ref = E.getBenchmark(s);
    const description = mode === 'combinedScore'
      ? '¥' + compact(ref.priceYuan) + ' 购 ' + E.formatDuration(c.normalWatchMinutes) + '时光怀表 + ' + c.goldRune + '金/' + c.elixirRune + '圣/' + c.darkElixirRune + '黑符石（折合 ¥' + score(ref.totalValue) + '）'
      : '¥' + compact(b.priceYuan) + ' 购 ' + E.formatDuration(b.normalWatchMinutes) + '时光怀表' + (ref.heroEquivalent ? ' 或 ' + E.formatDuration(b.heroWatchMinutes) + '英雄怀表' : '（两类怀表基准不等价，按时光怀表计算）') + ' · 不计符石';
    $('benchmark').innerHTML =
      '<div class="bench-main">' + icon('target', 15) + '<strong>100 分基准</strong><span>' + esc(description) + '</span></div>' +
      (!usesDefault(s, COC_DEFAULT.settings) ? '<small class="custom-label">自定义估值</small>' : '');
    if (globalThis.COCUpcomingCatalog?.forgeOffer) {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'forge-trial';
      button.setAttribute('aria-haspopup', 'dialog');
      button.innerHTML = '<img width="22" height="22" alt="" src="assets/wiki/106000063.webp">铸造令牌试算';
      button.addEventListener('click', openForge);
      $('benchmark').querySelector('.bench-main').append(button);
    }
  }

  function optionBadgeMeta(r) {
    if (r.options.length > 1) {
      const hasNormal = r.options.some(o => o.items.some(i => i.type === 'timeWatch'));
      const hasHero = r.options.some(o => o.items.some(i => i.type === 'heroWatch'));
      if (hasNormal && hasHero) return {cls: 'opt-both', iconKey: 'timeWatch', tag: '双表同分'};
    }
    const items = r.option.items;
    const book = items.find(i => i.type.endsWith('Book'));
    if (book) return {cls: 'opt-book', iconKey: book.type, tag: ''};
    if (items.some(i => i.type === 'builderPotion' || i.type === 'strongBuilderPotion')) {
      return {cls: 'opt-potion', iconKey: 'builderPotion', tag: ''};
    }
    if (items.some(i => i.type === 'heroWatch')) {
      const split = r.pkg.options.some(o => o.items.some(i => i.type === 'timeWatch'));
      return {cls: 'opt-hero', iconKey: 'heroWatch', tag: split ? '英雄表' : ''};
    }
    if (items.some(i => i.type === 'timeWatch')) {
      const split = r.pkg.options.some(o => o.items.some(i => i.type === 'heroWatch'));
      return {cls: 'opt-normal', iconKey: 'timeWatch', tag: split ? '时光表' : ''};
    }
    return {cls: 'opt-normal', iconKey: 'box', tag: ''};
  }

  function compactOption(r) {
    const items = r.option.items;
    if (r.options.length > 1 && r.options.every(o => o.items.length === 1)) {
      return r.options.map(o => {
        const it = o.items[0];
        return it.type === 'timeWatch' || it.type === 'heroWatch'
          ? E.formatDuration(it.minutes) + (it.type === 'timeWatch' ? '时光' : '英雄')
          : o.label;
      }).join(' / ');
    }
    if (items.length > 1) {
      return items.filter(i => i.type !== 'resourcePotion').map(i => {
        if (i.type === 'builderPotion') return i.quantity + '瓶工人药水';
        if (i.type === 'strongBuilderPotion') return i.quantity + '瓶强力药水';
        if (i.type === 'timeWatch') return E.formatDuration(i.minutes) + '时光怀表';
        if (i.type === 'heroWatch') return E.formatDuration(i.minutes) + '英雄怀表';
        return r.lines.find(l => l.item === i)?.name || r.option.label;
      }).join(' + ');
    }
    return optionSummary(r.option);
  }

  function rowDescription(r) {
    const u = r.pkg.sharedItems;
    const tier = tierFor(r[mode]);
    return nameOf(r.pkg) + ' · ' + r.pkg.priceCoupons + ' 点券（¥' + score(r.priceYuan) + '） · ' + allLabels(r) +
      '；金/圣/黑符石 ' + [u.goldRune, u.elixirRune, u.darkElixirRune].join('/') +
      '；综合 ' + score(r.combinedScore) + '，纯加速 ' + score(r.speedScore) + '（' + tier.label + '）' +
      '；加速 ¥' + score(r.accelValue) + '，符石 ¥' + score(r.runeValue) +
      (r.skinValue ? '，皮肤 ¥' + score(r.skinValue) : '');
  }

  function animateNumber(el, target, animate) {
    if (interpolations.has(el)) cancelAnimationFrame(interpolations.get(el));
    const start = Number(el.textContent);
    if (!animate || !motion() || !Number.isFinite(start) || start === target || !el.textContent) {
      el.textContent = score(target);
      return;
    }
    const time = performance.now();
    const frame = t => {
      const progress = Math.min(1, (t - time) / 220);
      el.textContent = score(start + (target - start) * progress);
      if (progress < 1) interpolations.set(el, requestAnimationFrame(frame));
    };
    interpolations.set(el, requestAnimationFrame(frame));
  }

  function newRow() {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML =
      '<span class="rank-pos"></span>' +
      '<span class="rank-id"><span class="name-line"></span><span class="price-line"></span></span>' +
      '<span class="plot-col"><span class="plot-meta"><span class="opt-chip"></span><span class="val-meta"></span></span>' +
      '<span class="plot"><span class="track"><span class="bar"><span class="base"></span><span class="premium-piece"></span></span></span></span></span>' +
      '<span class="reading"><span class="reading-top"><b></b><span class="tier-tag"></span></span><small class="reading-sub"></small></span>';
    b.addEventListener('click', () => choose(b._row.pkg.id, b._row.option.id));
    function relate(on) {
      for (const sibling of $('rank-list').children) {
        if (sibling !== b && sibling._row.pkg.id === b._row.pkg.id) sibling.classList.toggle('related', on);
      }
    }
    b.addEventListener('pointerenter', () => relate(true));
    b.addEventListener('pointerleave', () => relate(false));
    b.addEventListener('focus', () => relate(true));
    b.addEventListener('blur', () => relate(false));
    return b;
  }

  function chartScale(rows) {
    const peak = rows.reduce((n, r) => Math.max(n, r[mode]), 0);
    const rounded = Math.ceil(peak / 10) * 10;
    return Math.max(110, Number.isFinite(rounded) ? rounded : peak);
  }

  // 极高分把刻度挤在起点时，100 分仍应能读清，参考线的位置保持不变。
  function fitAxis() {
    const ruler = $('axis').querySelector('.ruler');
    if (!ruler?.clientWidth) return;
    const ticks = [...ruler.children].map(el => {
      const w = el.offsetWidth;
      const center = el.offsetLeft;
      const start = el.classList.contains('first'), end = el.classList.contains('last');
      let left = center - (start ? 0 : end ? w : w / 2);
      const priority = el.classList.contains('hundred') ? 0 : start || end ? 1 : 2;
      const shift = priority === 0 ? Math.max(-left, Math.min(ruler.clientWidth - w - left, 0)) : 0;
      left += shift;
      return { el, priority, left, right: left + w, shift };
    });
    const kept = [];
    for (const tick of ticks.sort((a, b) => a.priority - b.priority)) {
      const overlaps = kept.some(other => tick.left < other.right + 9 && tick.right + 9 > other.left);
      tick.el.style.visibility = overlaps ? 'hidden' : '';
      if (!tick.priority) tick.el.style.setProperty('--label-shift', tick.shift + 'px');
      if (!overlaps) kept.push(tick);
    }
  }

  function setAxis(scale) {
    const ticks = [0];
    if (scale <= 180) ticks.push(25, 50, 75);
    else {
      const step = Math.pow(10, Math.floor(Math.log10(scale)) - 1);
      for (const fraction of [.25, .5, .75]) ticks.push(Math.round(scale * fraction / step) * step);
    }
    const loc = (n, cls, label) => '<span class="' + cls + '" style="left:' + (n / scale * 100) + '%">' + label + '</span>';
    const middle = [...new Set(ticks)].filter(n => n > 0 && n !== 100 && n < scale);
    const html = loc(0, 'first', '0') +
      middle.map(n => loc(n, '', compact(n))).join('') +
      loc(100, 'hundred', '100') +
      loc(scale, 'last', compact(scale));
    $('axis').innerHTML = '<span>名次</span><span>礼包与符石折算</span><span class="ruler">' + html + '</span><span>' + modes[mode] + '</span>';
  }

  function renderChart(reason) {
    const list = $('rank-list'), rows = visible.rows, scale = chartScale(rows);
    const old = new Map(Array.from(list.children, b => [b._row.key, b]));
    const before = new Map();
    if ((reason === 'mode' || reason === 'settings') && motion()) {
      for (const [key, el] of old) before.set(key, el.getBoundingClientRect().top);
    }
    setAxis(scale);
    list.style.setProperty('--benchmark-at', (100 / scale * 100) + '%');
    const alt = otherMode(mode);

    rows.forEach((r, index) => {
      const value = r[mode];
      const tier = tierFor(value);
      const optMeta = optionBadgeMeta(r);
      const b = old.get(r.key) || newRow();
      old.delete(r.key);
      b._row = r;

      b.className = 'rank-layout rank-row t-' + tier.id + (currentRow(r) ? ' selected' : '');
      b.setAttribute('aria-pressed', String(currentRow(r)));
      b.title = rowDescription(r);
      b.setAttribute('aria-label', (index + 1) + '，' + b.title);
      b.style.setProperty('--cat', categories[r.pkg.category] || '#64748b');
      b.style.setProperty('--fill', Math.min(100, value / scale * 100) + '%');
      b.style.setProperty('--extra', (value > 100 ? (value - 100) / value * 100 : 0) + '%');

      const pos = b.querySelector('.rank-pos');
      pos.className = 'rank-pos' + (index < 3 ? ' medal m' + (index + 1) : '');
      pos.textContent = String(index + 1).padStart(2, '0');

      const markHtml = optMeta.tag ? '<span class="choice-mark ' + optMeta.cls + '">' + optMeta.tag + '</span>' : '';
      b.querySelector('.name-line').innerHTML = '<span class="pkg-name">' + esc(nameOf(r.pkg)) + '</span>' + markHtml;

      const runes = ['goldRune', 'elixirRune', 'darkElixirRune']
        .filter(k => r.pkg.sharedItems[k] > 0)
        .map(k => '<span class="r-item">' + icon(k, 16) + r.pkg.sharedItems[k] + '</span>')
        .join('');
      b.querySelector('.price-line').innerHTML =
        '<span class="coupon-txt">' + icon('ticket', 17) + '<b>' + esc(r.pkg.priceCoupons) + '</b></span>' +
        '<span class="cash">¥' + compact(r.priceYuan) + '</span>' +
        (runes ? '<span class="row-runes" aria-hidden="true">' + runes + '</span>' : '');

      const chip = b.querySelector('.opt-chip');
      chip.className = 'opt-chip ' + optMeta.cls;
      const chipIcon = optMeta.cls === 'opt-both'
        ? '<span class="dual-watch-icons">' + icon('timeWatch', 16) + icon('heroWatch', 17) + '</span>'
        : icon(optMeta.iconKey, 18);
      chip.innerHTML = chipIcon + '<span>' + esc(compactOption(r)) + '</span>';

      b.querySelector('.val-meta').innerHTML =
        '<span>加速 <b>¥' + score(r.accelValue) + '</b></span><span>符石 <b>¥' + score(r.runeValue) + '</b></span>' +
        (r.skinValue ? '<span class="skin-value">皮肤 <b>¥' + score(r.skinValue) + '</b></span>' : '');

      animateNumber(b.querySelector('.reading-top b'), value, reason === 'mode');
      const tag = b.querySelector('.tier-tag');
      tag.className = 'tier-tag t-' + tier.id;
      tag.textContent = tier.label;

      b.querySelector('.reading-sub').textContent = shortModes[alt] + ' ' + score(r[alt]);

      if (list.children[index] !== b) list.insertBefore(b, list.children[index] || null);
    });

    old.forEach(el => el.remove());
    if (before.size) {
      for (const b of list.children) {
        const was = before.get(b._row.key);
        for (const a of b.getAnimations()) a.cancel();
        const diff = was - b.getBoundingClientRect().top;
        if (Number.isFinite(diff) && Math.abs(diff) > .5) {
          b.animate([{transform: 'translateY(' + diff + 'px)'}, {transform: 'translateY(0)'}],
            {duration: 300, easing: 'cubic-bezier(.22,1,.36,1)'});
        }
      }
    }
  }

  function measureTable() {
    const box = $('table-view');
    $('table-hint').hidden = !box.clientWidth || box.scrollWidth <= box.clientWidth + 1;
  }

  function renderTable(reason) {
    // 选择某一行无需重建整张表，保留横向滚动位置和键盘焦点。
    if (reason === 'select' && !$('table-view').hidden) {
      $('table-view').querySelectorAll('tbody tr').forEach((tr, i) => {
        tr.classList.toggle('selected', currentRow(visible.rows[i]));
      });
      return;
    }
    const box = $('table-view');
    const showSkin = visible.rows.some(row => row.skinValue > 0);
    box.innerHTML =
      '<table class="data-table"><thead><tr><th>名次</th><th class="identity">礼包 / 方案</th><th>点券</th><th>实付 ¥</th>' +
      '<th>综合分</th><th>纯加速分</th><th>评价</th><th>金</th><th>圣</th><th>黑</th><th>加速 ¥</th><th>符石 ¥</th>' + (showSkin ? '<th>皮肤 ¥</th>' : '') + '<th>合计 ¥</th></tr></thead><tbody></tbody></table>';
    const tbody = box.querySelector('tbody');
    visible.rows.forEach((r, i) => {
      const tr = document.createElement('tr'), u = r.pkg.sharedItems, tier = tierFor(r[mode]);
      tr.classList.toggle('selected', currentRow(r));
      tr.tabIndex = 0;
      tr.setAttribute('aria-label', rowDescription(r));
      tr.innerHTML =
        '<td>' + String(i + 1).padStart(2, '0') + '</td>' +
        '<td class="identity"><b>' + esc(nameOf(r.pkg)) + '</b><span>' + esc(allLabels(r)) + '</span></td>' +
        '<td>' + r.pkg.priceCoupons + '</td><td>' + score(r.priceYuan) + '</td>' +
        ['combinedScore', 'speedScore'].map(k => '<td class="' + (k === mode ? 'active-score t-' + tierFor(r[k]).id : '') + '">' + score(r[k]) + '</td>').join('') +
        '<td class="tier-cell"><span class="tier-tag t-' + tier.id + '">' + tier.label + '</span></td>' +
        [u.goldRune, u.elixirRune, u.darkElixirRune, score(r.accelValue), score(r.runeValue), ...(showSkin ? [score(r.skinValue)] : []), score(r.totalValue)].map(n => '<td>' + n + '</td>').join('');
      tr.addEventListener('click', () => choose(r.pkg.id, r.option.id));
      tr.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(r.pkg.id, r.option.id); }
      });
      tbody.append(tr);
    });
  }

  function renderPending() {
    $('pending-count').textContent = visible.pending.length;
    $('pending-wrap').hidden = !visible.pending.length;
    const list = $('pending-list');
    list.replaceChildren();
    for (const r of visible.pending) {
      const b = document.createElement('button');
      b.className = 'pending-entry';
      b.type = 'button';
      b.innerHTML = '<b>' + esc(nameOf(r.pkg)) + ' · ' + esc(r.pkg.priceCoupons) + ' 点券</b><span>' + esc(r.option.label) + '</span><small>' +
        esc(r.lines.filter(l => l.pending).map(l => l.formula).join(' / ')) + '</small>' + icon('chevronRight', 14);
      b.addEventListener('click', () => choose(r.pkg.id, r.option.id));
      list.append(b);
    }
  }

  function renderSide() {
    const pkg = state.packages.find(p => p.id === pkgId);
    $('side').classList.toggle('settings-sheet', tab === 'settings');
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    $('detail-body').hidden = tab !== 'detail';
    $('compare-body').hidden = tab !== 'compare';
    $('settings-body').hidden = tab !== 'settings';
    if (tab === 'settings') {
      COCForms.renderSettings($('settings-body'));
    } else if (tab === 'compare') {
      COCDetail.renderCompare($('compare-body'), {
        rows: all.rows, keyA: compareA, keyB: compareB, mode,
        onChange: (nextA, nextB) => { compareA = nextA; compareB = nextB; renderSide(); }
      });
    } else if (pkg) {
      COCDetail.render($('detail-body'), {pkg, optionId, mode, settings: state.settings, rows: all.rows});
    } else {
      $('detail-body').innerHTML = '<div class="empty">选择礼包后可查看逐项折算明细。</div>';
    }
  }

  function renderRules() {
    const s = state.settings, b = E.getBenchmark(s);
    const pot = t => {
      const p = s[t], v = E.getPotion(s, t);
      return p.speedMultiplier + ' 倍 × ' + p.durationMinutes + ' 分钟，单瓶净省 ' + E.formatDuration(v.minutes) + '，折合 ¥' + compact(v.value);
    };
    $('rule-content').innerHTML =
      '<section><h3>两套 100 分基准</h3>' +
      '<p>综合分 =（总折算价值 ÷ 实付）÷ 基准性价比 × 100。当前虚拟参照礼包折合 <code>¥' + score(b.totalValue) + '</code>，实付 <code>¥' + score(b.priceYuan) + '</code>。</p>' +
      '<p>纯加速分 =（加速价值 ÷ 实付）÷ 时光怀表基准性价比 × 100。两套评分均可超过 100，不封顶。</p>' +
      (!b.heroEquivalent ? '<p class="rule-warn">时光与英雄怀表基准已不等价，纯加速分以时光怀表基准归一化。</p>' : '') + '</section>' +
      '<section><h3>个人道具估值</h3>' +
      '<p>时光怀表 <code>¥' + compact(s.normalWatchYuanPerDay) + '/天</code>，英雄怀表 <code>¥' + compact(s.heroWatchYuanPerDay) + '/天</code>。金 / 圣 / 黑符石分别折合 <code>¥' + compact(s.goldRuneYuan) + '</code> / <code>¥' + compact(s.elixirRuneYuan) + '</code> / <code>¥' + compact(s.darkElixirRuneYuan) + '</code>，仅计入综合分。</p>' +
      '<p>礼包附带的皮肤每件按 <code>' + E.SKIN_COUPONS + ' 点券</code> 折算，只计入综合分。</p>' +
      '<p>默认 1 元 = ' + compact(s.couponsPerYuan) + ' 点券。以上为个人发育估值，非官方售价，不可兑换现金。</p></section>' +
      '<section><h3>工人药水净收益</h3>' +
      '<p>单瓶净节省分钟 =（倍速 − 1）× 持续分钟 × 活跃工人数（当前 ' + s.activeBuilders + ' 名；仅在临时建筑工人月卡有效期内计入第 7 名工人），按合计工时计算且假设无提前完工浪费。</p>' +
      '<p>普通药水：' + pot('builderPotion') + '。<br>强力药水：' + pot('strongBuilderPotion') + '。</p></section>' +
      '<section><h3>互斥方案与魔法书</h3>' +
      '<p>同一礼包的互斥方案独立计分，附赠符石各自只计一次。同礼包内两项原始评分误差 ≤ 10⁻⁸ 的怀表方案自动合并；排序使用未舍入原值。</p>' +
      '<p>默认普通魔法书（建筑/战斗/法术/万能普通）按 <code>12 天/本</code>、英雄之书（及万能用于英雄）按 <code>6天9小时/本</code>估算，均可在编辑礼包中按实际剩余时间修改；未填时间或用途的方案归入待估价区。资源药水与未知道具保留数量，暂不计分。</p></section>';
  }

  function render(reason) {
    all = E.buildRanking(state.packages, state.settings, mode);
    visible = category === '全部' ? all : {
      rows: all.rows.filter(r => r.pkg.category === category),
      pending: all.pending.filter(r => r.pkg.category === category)
    };
    if (![...visible.rows, ...visible.pending].some(currentRow)) {
      const first = visible.rows[0] || visible.pending[0];
      pkgId = first?.pkg.id;
      optionId = first?.option.id;
    }
    if (!compareA || !all.rows.some(r => r.key === compareA)) compareA = all.rows[0]?.key;
    if (!compareB || !all.rows.some(r => r.key === compareB) || compareB === compareA) {
      compareB = all.rows.find(r => r.key !== compareA)?.key;
    }

    renderHeader();
    renderChart(reason);
    $('chart').hidden = view !== 'chart' || !visible.rows.length;
    $('table-view').hidden = view !== 'table' || !visible.rows.length;
    document.querySelector('.chart-foot').hidden = view !== 'chart' || !visible.rows.length;
    if (view === 'table') renderTable(reason);
    else fitAxis();
    measureTable();
    $('rank-empty').hidden = visible.rows.length > 0;
    if (!visible.rows.length) {
      $('rank-empty').innerHTML = visible.pending.length
        ? '此分类暂无可计分方案，可在下方补充魔法书节省时间。'
        : '当前分类暂无礼包。<button type="button" data-empty-add>新增礼包</button>';
    }
    renderPending();
    renderSide();
    renderRules();
  }

  function openSheet() {
    if ($('side').classList.contains('open')) return;
    returnFocus = document.activeElement;
    const sheet = $('gift-sheet');
    sheet.append($('side'));
    $('side').classList.add('open');
    sheet.showModal();
    document.body.classList.add('sheet-open');
    $('close-side').focus({preventScroll: true});
  }
  function closeSheet() {
    const sheet = $('gift-sheet');
    if (!$('side').classList.contains('open')) return;
    if (sheet.open) sheet.close();
    sheet.after($('side'));
    $('side').classList.remove('open');
    document.body.classList.remove('sheet-open');
    const back = returnFocus?.isConnected && returnFocus !== document.body
      ? returnFocus
      : (view === 'table' ? document.querySelector('.data-table tr.selected') : document.querySelector('.rank-row.selected'));
    back?.focus({preventScroll: true});
    returnFocus = null;
  }
  function showTab(next) {
    const changed = tab !== next;
    tab = next;
    if (small() && !$('side').classList.contains('open')) openSheet();
    renderSide();
    if (changed) document.querySelector('.side-scroll').scrollTop = 0;
  }
  function cancelRestore() {
    clearTimeout(restoreTimer);
    $('restore-confirm').hidden = true;
    $('restore-data').hidden = false;
  }

  function wire() {
    for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon, 16);
    const picker = $('gift-category');
    const togglePicker = expanded => picker.setAttribute('aria-expanded', String(expanded));
    picker.addEventListener('click', () => togglePicker(picker.getAttribute('aria-expanded') !== 'true'));
    $('workspace').addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !picker.offsetWidth || picker.getAttribute('aria-expanded') !== 'true') return;
      togglePicker(false);
      picker.focus({preventScroll:true});
    });
    function revealRanking() {
      const bar = $('workspace').querySelector('.ribbon-main');
      const bottom = Math.max(bar.getBoundingClientRect().bottom, $('workspace').getBoundingClientRect().bottom);
      const dy = $('benchmark').getBoundingClientRect().top - bottom - 6;
      if (dy < -1) window.scrollBy({top:dy,behavior:'instant'});
    }
    for (const c of ['全部', ...Object.keys(categories)]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.category = c;
      b.style.setProperty('--cat', categories[c] || '#64748b');
      b.innerHTML = (c === '全部' ? '' : '<i class="dot"></i>') + c.replace(/礼包$/, '') + ' <small class="filter-count"></small>';
      b.addEventListener('click', () => {
        category = c;
        togglePicker(false);
        render('filter');
        if (picker.offsetWidth) picker.focus({preventScroll:true});
        revealRanking();
      });
      $('filters').append(b);
    }
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
      if (mode !== b.dataset.mode) { mode = b.dataset.mode; render('mode'); revealRanking(); }
    }));
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      view = b.dataset.view; render('view'); revealRanking();
    }));
    document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
    $('mobile-settings').addEventListener('click', () => showTab('settings'));
    $('mobile-compare').addEventListener('click', () => showTab('compare'));
    $('close-side').addEventListener('click', closeSheet);

    const handle = document.querySelector('.sheet-handle');
    let y;
    handle.addEventListener('click', closeSheet);
    handle.addEventListener('pointerdown', e => { y = e.clientY; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener('pointerup', e => { if (e.clientY - y > 28) closeSheet(); });
    smallQuery.addEventListener('change', closeSheet);
    const sheet = $('gift-sheet');
    sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
    sheet.addEventListener('close', () => { if (!sheet.open) closeSheet(); });

    // 侧栏起始高度包含站头，吸顶后只剩筛选栏。两种状态都为页底导航留足空间。
    const sideScroll = $('side').querySelector('.side-scroll');
    function fitSide() {
      if (small() || $('gifts-page').hidden) return;
      const top = Math.ceil(sideScroll.getBoundingClientRect().top);
      if (top > 0 && sideScroll.style.getPropertyValue('--side-offset') !== top + 'px') {
        sideScroll.style.setProperty('--side-offset', top + 'px');
      }
    }
    window.addEventListener('scroll', fitSide, { passive: true });
    // 分类按钮、字体和缩放都会改变吸顶栏高度。
    function measureWorkspace() {
      const ribbon = $('workspace');
      if (ribbon.offsetHeight) $('gifts-page').style.setProperty('--ribbon-height', ribbon.offsetHeight + 'px');
      measureTable();
      fitAxis();
      fitSide();
    }
    if (globalThis.ResizeObserver) {
      const sizes = new ResizeObserver(measureWorkspace);
      sizes.observe($('axis'));
      sizes.observe($('top'));
      sizes.observe($('side').querySelector('.side-tabs'));
      sizes.observe($('workspace'));
      sizes.observe($('table-view'));
    } else window.addEventListener('resize', measureWorkspace);
    measureWorkspace();

    $('add').addEventListener('click', () => COCForms.openEditor(null));
    $('rank-empty').addEventListener('click', e => { if (e.target.closest('[data-empty-add]')) COCForms.openEditor(null); });
    $('rules-link').addEventListener('click', () => { $('rules').open = true; });

    $('export').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'}));
      const a = document.createElement('a');
      a.href = url;
      a.download = '部落冲突礼包性价比-' + state.dataAsOf + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    $('import').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const snapshot = E.readSnapshot((await file.text()).replace(/^\uFEFF/, ''), COC_DEFAULT);
        importDraft = snapshot.data;
        $('import-desc').textContent = '将使用文件中的 ' + importDraft.packages.length + ' 个礼包及估值设置覆盖当前数据。' +
          (snapshot.upgraded ? '已将旧版礼包快照升级到当前目录版本。' : '');
        $('import-dialog').showModal();
      } catch (err) {
        importDraft = null;
        toast('导入失败：' + (err instanceof SyntaxError ? 'JSON 格式错误' : err.message));
      }
    });
    const cancelImport = () => { importDraft = null; $('import-dialog').close(); };
    $('import-cancel').addEventListener('click', cancelImport);
    $('import-dialog').addEventListener('cancel', () => { importDraft = null; });
    $('import-yes').addEventListener('click', () => {
      if (importDraft) {
        category = '全部';
        const next = importDraft;
        importDraft = null;
        update(next, 'entries');
        $('import-dialog').close();
        toast('本地数据已导入');
      }
    });

    $('restore-data').addEventListener('click', () => {
      $('restore-data').hidden = true;
      $('restore-confirm').hidden = false;
      $('restore-yes').focus();
      restoreTimer = setTimeout(cancelRestore, 8000);
    });
    $('restore-no').addEventListener('click', cancelRestore);
    $('restore-yes').addEventListener('click', () => {
      category = '全部';
      update({...state, catalogRevision: COC_DEFAULT.catalogRevision, packages: copy(COC_DEFAULT.packages), dataAsOf: COC_DEFAULT.dataAsOf}, 'entries');
      cancelRestore();
      toast('已恢复内置礼包，当前估值已保留');
    });

    addEventListener('storage', e => {
      if (e.key !== KEY) return;
      try {
        const snapshot = e.newValue === null ? {data: copy(COC_DEFAULT), upgraded: false} : E.readSnapshot(e.newValue, COC_DEFAULT);
        state = snapshot.data;
        if (snapshot.upgraded) persist(false);
        render('entries');
        storageStatus(true, '本地存储');
        toast('已同步其他标签页的修改');
      } catch {
        toast('其他标签页写入的数据无效，保留当前数据');
      }
    });
  }

  readInitial();
  wire();
  render('load');
})();
