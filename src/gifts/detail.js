(() => {
  'use strict';

  const path = d => '<path d="' + d + '"/>';
  const shapes = {
    chart: path('M3 4v16h18M7 8h9M7 12h13M7 16h6'),
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/>' + path('M3 9h18M3 14h18M9 9v11'),
    scale: path('M12 3v16M7 21h10M4 7l15-2M5 7l-3 7h6l-3-7ZM18 6l-3 7h6l-3-7Z'),
    speed: path('M13.5 2 5 13h6l-.5 9L19 10h-6l.5-8Z'),
    compare: path('M7 4v16M7 4 4 7m3-3 3 3M17 20V4m0 16-3-3m3 3 3-3'),
    swap: path('M4 8h15m-3-3 3 3-3 3M20 16H5m3-3-3 3 3 3'),
    plus: path('M12 5v14M5 12h14'),
    minus: path('M5 12h14'),
    edit: path('m4 15-1 6 6-1L21 8l-5-5L4 15Zm9-9 5 5M4 15l5 5'),
    trash: path('M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/>' + path('M7 3v4m10-4v4M3 10h18M7 14h2m4 0h2'),
    upload: path('M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4'),
    download: path('M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4'),
    chevronDown: path('m6 9 6 6 6-6'),
    chevronRight: path('m9 5 7 7-7 7'),
    arrowRight: path('M4 12h15m-6-6 6 6-6 6'),
    close: path('m5 5 14 14M19 5 5 19'),
    check: path('m4 12 5 5L20 6'),
    checkCircle: '<circle cx="12" cy="12" r="9"/>' + path('m7.5 12 3 3 6-6'),
    info: '<circle cx="12" cy="12" r="9"/>' + path('M12 11v5M12 7h.01'),
    layers: path('m2 8 10-5 10 5-10 5-10-5Zm1 4.5 9 4.5 9-4.5m-18 4 9 4.5 9-4.5'),
    filter: path('M3 5h18l-7 8v6l-4 2v-8L3 5Z'),
    settings: path('M4 6h5m5 0h6M4 12h10m5 0h1M4 18h2m5 0h9M9 3v6m5 0v6m-8 0v6'),
    reset: path('M3 4v6h6M3.5 10A8.5 8.5 0 1 1 4.5 17'),
    box: path('m2 7 10-5 10 5v11l-10 5-10-5V7Zm0 0 10 5 10-5M12 12v11'),
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="9"/>' + path('M12 6.5V12l3.8 2'),
    ledger: path('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5h8m-8 4h8m-8 4h5'),
    crown: path('m3 8 4.5 3.5L12 5l4.5 6.5L21 8l-2 10H5L3 8Zm3 12h12'),
    book: path('M4 3h14l2 3v15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2Zm0 14h16M8 3v6l2-1 2 1V3'),
    pending: path('M5 3h14M5 21h14M7 3v3c0 3 3 4 5 6-2 2-5 3-5 6v3m10-18v3c0 3-3 4-5 6 2 2 5 3 5 6v3')
  };

  // Authentic Clash of Clans in-game item icons stored locally for offline use
  const gameIcons = Object.freeze({
    goldRune: 'assets/icons/gold-rune.png',
    elixirRune: 'assets/icons/elixir-rune.png',
    darkElixirRune: 'assets/icons/dark-elixir-rune.png',
    builderPotion: 'assets/icons/builder-potion.png',
    strongBuilderPotion: 'assets/icons/strong-builder-potion.png',
    resourcePotion: 'assets/icons/resource-potion.png',
    heroBook: 'assets/icons/book-heroes.png',
    buildingBook: 'assets/icons/book-building.png',
    fightingBook: 'assets/icons/book-fighting.png',
    spellBook: 'assets/icons/book-spells.png',
    universalBook: 'assets/icons/book-everything.png',
    unknownBook: 'assets/icons/book-everything.png',
    timeWatch: 'assets/icons/time-watch.png',
    heroWatch: 'assets/icons/hero-watch.png',
    ticket: 'assets/icons/ticket.png',
    trophy: 'assets/icons/trophy.png',
    gem: 'assets/icons/gem.png',
    shield: 'assets/icons/clash-shield.png'
  });

  const aliases = new Map(Object.entries({
    combined: 'scale', combinedScore: 'scale', speedScore: 'speed', ranking: 'chart', rank: 'chart',
    package: 'box', parcel: 'box', gift: 'box', add: 'plus', delete: 'trash', sliders: 'settings',
    export: 'download', import: 'upload', right: 'chevronRight', down: 'chevronDown',
    checkmark: 'check', status: 'checkCircle', x: 'close', detail: 'ledger', receipt: 'ledger',
    watch: 'timeWatch', normalWatch: 'timeWatch', hero: 'heroWatch', gold: 'goldRune',
    elixir: 'elixirRune', dark: 'darkElixirRune', potion: 'builderPotion', coupon: 'ticket',
    reference: 'target', skin: 'crown'
  }));

  function icon(key, size = 18) {
    const name = aliases.get(key) || key;
    const dim = Number.isFinite(+size) ? Math.max(1, +size) : 18;
    if (Object.hasOwn(gameIcons, name)) {
      return '<img class="coc-img-icon" src="' + gameIcons[name] + '" width="' + dim + '" height="' + dim + '" alt="" aria-hidden="true" decoding="async">';
    }
    const shape = Object.hasOwn(shapes, name) ? shapes[name] : shapes.box;
    return '<svg class="coc-icon" aria-hidden="true" focusable="false" width="' + dim + '" height="' + dim +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      shape + '</svg>';
  }

  function tierFor(score) {
    if (score == null || !Number.isFinite(score)) {
      return {id: 'pending', label: '待估价', color: '#64748b'};
    }
    if (score >= 110) return {id: 'super', label: '非常划算', color: '#0f8a5f'};
    if (score >= 100) return {id: 'good', label: '优先购买', color: '#16a36a'};
    if (score >= 95) return {id: 'consider', label: '值得考虑', color: '#3b82f6'};
    if (score >= 90) return {id: 'maybe', label: '可以考虑', color: '#d99b26'};
    if (score >= 80) return {id: 'need', label: '按需购买', color: '#d97736'};
    return {id: 'skip', label: '不推荐', color: '#d46363'};
  }

  globalThis.COCIcons = Object.freeze({icon});
  globalThis.COCTiers = Object.freeze({tierFor});

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  }
  const money = value => '¥' + COCEngine.formatDecimal(value);
  const scoreText = value => value == null ? '待估价' : COCEngine.formatDecimal(value);
  const signedScore = value => (value >= 0 ? '+' : '−') + COCEngine.formatDecimal(Math.abs(value));
  const signedMoney = value => (value >= 0 ? '+' : '−') + money(Math.abs(value));

  // Official Clash of Clans in-game gift boxes & Trader portrait per package category
  function chestArt(category) {
    const files = {
      '月度尊享礼包': 'assets/icons/chest-monthly.png',
      '双周狂欢礼包': 'assets/icons/chest-biweekly.png',
      '黑商礼包': 'assets/icons/chest-merchant.png',
      '每日特惠礼包': 'assets/icons/chest-daily.png',
      '主题礼包': 'assets/icons/chest-monthly.png'
    };
    const src = files[category];
    return src
      ? '<img class="dt-chest" src="' + src + '" alt="" aria-hidden="true" decoding="async">'
      : '<span class="dt-chest" aria-hidden="true">' + icon('box', 44) + '</span>';
  }

  const metricNames = {combinedScore: '综合评分', speedScore: '纯加速评分'};
  const catColors = COCEngine.categoryColors;

  function scoreBox(result, metric, mode) {
    const value = result[metric];
    const tier = tierFor(value);
    const delta = value == null ? '待补充数据' : signedScore(value - 100) + ' vs 基准';
    return '<div class="dt-score' + (metric === mode ? ' current' : '') + ' t-' + tier.id + '">' +
      '<span class="dt-score-label">' + icon(metric, 14) + metricNames[metric] + '</span>' +
      '<b class="dt-num' + (value == null ? ' pending' : '') + '">' + scoreText(value) + '</b>' +
      '<small class="dt-score-delta">' + delta + '</small>' +
      '</div>';
  }

  function optionIcon(option) {
    if (option.items.length === 1) return option.items[0].type;
    const book = option.items.find(item => item.type.endsWith('Book'));
    return book?.type || option.items[0]?.type || 'box';
  }

  function optionLabel(result) {
    if (result.option.items.length === 1) {
      const item = result.option.items[0];
      if (item.type === 'timeWatch' || item.type === 'heroWatch') {
        return COCEngine.formatDuration(item.minutes) + (item.type === 'timeWatch' ? '时光怀表' : '英雄怀表');
      }
    }
    return result.option.label;
  }

  function compositionBar(result) {
    if (result.pending || !result.totalValue) return '';
    const components = [
      ['accel', '加速价值', result.accelValue],
      ['rune', '符石价值', result.runeValue]
    ];
    if (result.skinValue > 0) components.push(['skin', '皮肤价值', result.skinValue]);
    const breakdown = components.map(([kind, label, value]) => ({
      kind, label, value, percent: value / result.totalValue * 100
    }));
    return '<div class="dt-mix">' +
      '<div class="dt-mix-head">' + breakdown.map(({kind, label, value, percent}) =>
        '<span><i class="mix-dot ' + kind + '"></i>' + label + ' <b>' + money(value) + '</b> <small>(' + percent.toFixed(1) + '%)</small></span>'
      ).join('') + '</div>' +
      '<div class="dt-mix-track" aria-hidden="true">' + breakdown.map(({kind, percent}) =>
        '<span class="dt-mix-' + kind + '" style="width:' + percent.toFixed(2) + '%"></span>'
      ).join('') + '</div></div>';
  }

  function bookThreshold(results, settings, mode) {
    const valueKey = mode === 'combinedScore' ? 'totalValue' : 'accelValue';
    const notes = [];
    for (const row of results) {
      const books = row.lines.filter(line =>
        line.type.endsWith('Book') && line.item.quantity > 0 && (line.pending || line.value != null));
      if (!books.length) continue;
      const reference = results.reduce((best, option) =>
        option !== row && !option.pending && (!best || option[valueKey] > best[valueKey]) ? option : best, null);
      for (const line of books) {
        const item = line.item;
        const assumed = item.savedMinutesPerBook == null ? '实际节省时间待填'
          : '按 <b>' + escape(COCEngine.formatDuration(item.savedMinutesPerBook)) + '</b> ' + (line.pending ? '估时，用途待确认' : '估价');
        const title = '<p class="dt-book-assumption">' + icon(line.type, 16) + '<span>每本' +
          escape(line.name) + assumed + '</span></p>';
        const otherItems = row.option.items.filter(other => other !== item);
        const base = COCEngine.calculateOption(row.pkg, {...row.option, items: otherItems}, settings);
        const comparison = [];
        if (!reference || base.pending) {
          if (results.length > 1) comparison.push('补全其他道具与对照方案的估值后，可比较持平所需的天数。');
        } else {
          const margin = reference[valueKey] - base[valueKey];
          const unknownTarget = item.type === 'unknownBook' || (item.type === 'universalBook' && !item.target);
          const hero = item.type === 'heroBook' || (item.type === 'universalBook' && item.target === 'hero');
          const targets = unknownTarget ? ['normal', 'hero'] : [hero ? 'hero' : 'normal'];
          const refName = '「' + escape(optionLabel(reference)) + '」';
          const watchOnly = reference.option.items.length === 1 &&
            ['timeWatch', 'heroWatch'].includes(reference.option.items[0].type);
          const upgrade = item.type === 'buildingBook' ? '你想升级的建筑' : item.type === 'heroBook' ? '你想升级的英雄' : '你的目标升级项目';
          const choice = watchOnly ? '选怀表' : '选对照方案';
          if (margin < 0) {
            comparison.push('只计本方案的其他道具，折算价值已经超过' + refName + '。');
          } else {
            let hasThreshold = false;
            for (const target of targets) {
              const rate = target === 'hero' ? settings.heroWatchYuanPerDay : settings.normalWatchYuanPerDay;
              const prefix = unknownTarget ? (target === 'hero' ? '按英雄用途，' : '按普通用途，') : '';
              if (rate === 0) {
                comparison.push(prefix + '每本书当前估值为零，' + (margin === 0 ? '两方案持平。' : refName + '更划算。'));
                continue;
              }
              const days = (margin / item.quantity) / rate;
              if (!Number.isFinite(days)) {
                comparison.push(prefix + '当前估值下，达到' + refName + '所需的时间超出计算范围。');
                continue;
              }
              const rounded = Number(COCEngine.formatDecimal(days));
              const approximate = Math.abs(days - rounded) > 1e-10 ? '约 ' : '';
              comparison.push(prefix + '与' + refName + '持平需 <b>' + approximate + rounded + ' 天/本</b>。');
              hasThreshold = true;
            }
            if (hasThreshold) {
              comparison.push('对照' + upgrade + '减免后的平均剩余时间：超过持平线选书' +
                (margin === 0 ? '。' : '，低于持平线' + choice + '。'));
            }
          }
        }
        notes.push('<div class="dt-book-guide">' + title + comparison.map(text => '<p>' + text + '</p>').join('') + '</div>');
      }
    }
    return notes.length ? '<div class="dt-book-note">' + notes.join('') +
      '<p class="dt-book-edit-hint">点击下方「编辑礼包」可调整每本实际节省时间。</p></div>' : '';
  }

  function choices(results, chosen, mode, settings) {
    if (results.length < 2) return bookThreshold(results, settings, mode);
    const choiceButton = (r, i, label = optionLabel(r), subtitle = '') => {
      const subline = subtitle ? '<small>' + escape(subtitle) + '</small>' : '';
      const active = r.option.id === chosen.option.id;
      const check = active ? icon('check', 11) : '';
      return '<button type="button" data-dt-option="' + i + '" class="dt-choice' + (active ? ' active' : '') + '" aria-pressed="' + active + '">' +
        '<span class="dt-choice-top">' + icon(optionIcon(r.option), 22) + '<span>' + escape(label) + subline + '</span></span>' +
        '<span class="dt-choice-score"><span>' + (r.pending ? '待估价' : scoreText(r[mode]) + ' 分') + '</span><i>' + check + '</i></span></button>';
    };
    const rewards = COCEngine.watchBookChoice(chosen.pkg.options);
    if (rewards) {
      const isBook = row => row.option.items[0].type === 'universalBook';
      const watches = results.filter(row => !isBook(row));
      const books = results.filter(isBook);
      const watchButtons = watches.map(row => {
        const item = row.option.items[0];
        const name = item.type === 'heroWatch' ? '英雄怀表' : '时光怀表';
        return choiceButton(row, results.indexOf(row), name, COCEngine.formatDuration(item.minutes));
      });
      const bookButtons = books.map(row => {
        const book = row.option.items[0];
        const target = book.target === 'hero' ? '英雄升级' : book.target === 'normal' ? '普通升级' : '用途待选';
        const duration = COCEngine.formatDuration(book.savedMinutesPerBook);
        return choiceButton(row, results.indexOf(row), target, duration + '/本');
      });
      const rate = settings.normalWatchYuanPerDay;
      const baseline = COCEngine.getBenchmark(settings).speedRatio / rate;
      const days = chosen.accelValue / chosen.priceYuan / rate;
      const efficiency = chosen.pending ? '' : '<p class="dt-verdict">' + icon('timeWatch', 16) +
        '纯加速折合时光怀表 ' + scoreText(days) + ' 天/元，基准 ' + scoreText(baseline) + ' 天/元</p>';
      // 只拿同一份书的当前用途与两种怀表中更优的一种比较。
      const hint = isBook(chosen) ? bookThreshold([...watches, chosen], settings, mode) : '';
      return '<section class="dt-section dt-options"><h3>奖励三选一<span>固定符石均已计入综合分</span></h3>' +
        '<div class="dt-choices">' + watchButtons.join('') + '</div>' +
        '<p class="dt-book-choice">或选 ' + rewards.books + ' 本万能之书<span>按用途试算</span></p>' +
        '<div class="dt-choices">' + bookButtons.join('') + '</div>' + efficiency + hint + '</section>';
    }
    const buttons = results.map((row, i) => choiceButton(row, i)).join('');
    let verdict = '';
    if (results.length === 2 && results.every(row => !row.pending)) {
      const [a, b] = results;
      const diff = Math.abs(a[mode] - b[mode]);
      verdict = diff < 1e-8 ? '两种方案在当前估值下同分' : escape(optionLabel(a[mode] > b[mode] ? a : b)) + '领先 ' + scoreText(diff) + ' 分';
    }
    return '<section class="dt-section dt-options"><h3>互斥方案<span>点击切换拆解</span></h3><div class="dt-choices">' + buttons + '</div>' +
      (verdict ? '<p class="dt-verdict">' + icon('scale', 13) + verdict + '</p>' : '') + bookThreshold(results, settings, mode) + '</section>';
  }

  function bill(result, settings) {
    const lines = result.lines.filter(line => !line.type.endsWith('Rune') || line.item?.quantity !== 0);
    const list = lines.map(line => {
      const amount = line.value == null ? (line.pending ? '待估价' : '不计分') : money(line.value);
      return '<tr><th scope="row"><span>' + icon(line.type, 22) + '<span>' + escape(line.name) + '</span></span></th><td>' +
        escape(line.quantityText) + '</td><td>' + escape(line.formula) + '</td><td>' + amount + '</td></tr>';
    }).join('');
    const potions = result.option.items.filter(item => ['builderPotion', 'strongBuilderPotion'].includes(item.type) && item.quantity > 0);
    const formulaNotes = potions.map(item => {
      const config = settings[item.type];
      const duration = COCEngine.formatDuration(COCEngine.getPotion(settings, item.type).minutes);
      return (item.type === 'builderPotion' ? '普通' : '强力') + '工人药水每瓶净省 ' + escape(duration) +
        ' <span class="dt-calc-term">（' + settings.activeBuilders + ' 工人 × ' + config.durationMinutes + ' 分钟 × (' + config.speedMultiplier + ' − 1)）</span>';
    });
    if (potions.length && !result.pending) {
      const minutes = result.option.items.reduce((sum, item) =>
        sum + (item.type === 'timeWatch' ? item.minutes : potions.includes(item) ? COCEngine.getPotion(settings, item.type).minutes * item.quantity : 0), 0);
      formulaNotes.push('工人药水与时光怀表合计 ' + escape(COCEngine.formatDuration(minutes)) + '。');
    }
    const diff = result.pending ? null : result.totalValue - result.priceYuan;
    return '<section class="dt-section dt-ledger"><h3>道具折算明细</h3>' +
      '<table><thead><tr><th scope="col">道具</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">价值</th></tr></thead><tbody>' + list + '</tbody></table>' +
      (formulaNotes.length ? '<div class="dt-calc-note">' + formulaNotes.map(note => '<p>' + note + '</p>').join('') + '</div>' : '') +
      '<div class="dt-summary-card">' +
        '<div class="dt-total-row"><span>折算总值</span><b class="dt-num">' + (result.pending ? '待估价' : money(result.totalValue)) + '</b></div>' +
        (result.pending ? '' : '<div class="dt-paid-row"><span>实付 ' + money(result.priceYuan) + '</span><span class="dt-diff' + (diff >= 0 ? ' pos' : ' neg') + '">估值差额 <b class="dt-num">' + signedMoney(diff) + '</b></span></div>') +
      '</div></section>';
  }

  const deleteTimers = new WeakMap();
  function bindActions(container, pkg, results, chosen) {
    container.querySelectorAll('[data-dt-option]').forEach(el => {
      el.addEventListener('click', () => {
        const id = results[Number(el.dataset.dtOption)].option.id;
        App.selectOption(pkg.id, id);
        const active = [...container.querySelectorAll('[data-dt-option]')].find(button => button.getAttribute('aria-pressed') === 'true');
        active?.focus({preventScroll: true});
      });
    });
    container.querySelector('[data-dt-edit]').addEventListener('click', () => App.editPackage(pkg));
    const cmpBtn = container.querySelector('[data-dt-compare]');
    if (cmpBtn) cmpBtn.addEventListener('click', () => App.compareWith(chosen.key));

    const area = container.querySelector('.dt-delete-area');
    function normal(focus = false) {
      clearTimeout(deleteTimers.get(container));
      area.innerHTML = '<button type="button" class="dt-delete">' + icon('trash', 14) + '删除</button>';
      const button = area.firstElementChild;
      button.addEventListener('click', request);
      if (focus) button.focus();
    }
    function request() {
      area.innerHTML = '<button type="button" class="dt-confirm-delete">确认删除？</button><button type="button" class="dt-cancel-delete" aria-label="取消删除">' + icon('close', 14) + '</button>';
      area.firstElementChild.addEventListener('click', () => {
        clearTimeout(deleteTimers.get(container));
        App.deletePackage(pkg.id);
      });
      area.lastElementChild.addEventListener('click', () => normal(true));
      area.firstElementChild.focus();
      deleteTimers.set(container, setTimeout(() => normal(area.contains(document.activeElement)), 3200));
    }
    normal();
  }

  function render(container, {pkg, optionId, mode = 'combinedScore', settings}) {
    clearTimeout(deleteTimers.get(container));
    if (!pkg || !pkg.options?.length) {
      container.innerHTML = '<div class="dt-empty">' + icon('box', 32) + '<p>在左侧点击任意礼包查看详细拆解</p></div>';
      return;
    }
    const results = pkg.options.map(option => COCEngine.calculateOption(pkg, option, settings));
    const chosen = results.find(row => row.option.id === optionId) || results.find(row => !row.pending) || results[0];
    const noteWasOpen = container.querySelector('.dt-card')?.dataset.package === pkg.id && container.querySelector('.dt-notes')?.open;
    const name = pkg.name || pkg.category;
    const tier = tierFor(chosen[mode]);
    const catColor = catColors[pkg.category] || '#475569';
    const notes = (pkg.notes || pkg.source) ? '<details class="dt-notes"' + (noteWasOpen ? ' open' : '') + '><summary>' + icon('info', 14) + '来源与备注' + icon('chevronDown', 13) + '</summary>' +
      (pkg.source ? '<p><b>数据来源</b> · ' + escape(pkg.source) + '</p>' : '') +
      (pkg.notes ? '<p>' + escape(pkg.notes) + '</p>' : '') + '</details>' : '';

    container.innerHTML = '<article class="dt-card" data-package="' + escape(pkg.id) + '">' +
      '<header class="dt-head">' +
        chestArt(pkg.category) +
        '<div class="dt-id-text">' +
          '<div class="dt-kicker">' + (name !== pkg.category ? '<span class="dt-cat-pill" style="--cat:' + catColor + '"><i></i>' + escape(pkg.category) + '</span>' : '') +
          '<span class="dt-tier-pill t-' + tier.id + '">' + escape(tier.label) + '</span></div>' +
          '<h2>' + escape(name) + '</h2>' +
          '<div class="dt-price"><b class="dt-num">' + money(chosen.priceYuan) + '</b><span>' + icon('ticket', 17) + escape(pkg.priceCoupons) + ' 点券</span></div>' +
        '</div>' +
      '</header>' +
      '<div class="dt-scores">' + scoreBox(chosen, 'combinedScore', mode) + scoreBox(chosen, 'speedScore', mode) + '</div>' +
      compositionBar(chosen) +
      choices(results, chosen, mode, settings) +
      bill(chosen, settings) +
      notes +
      '<footer class="dt-actions">' +
        '<div class="dt-actions-left"><button type="button" class="dt-edit" data-dt-edit>' + icon('edit', 14) + '编辑礼包</button>' +
        (!chosen.pending ? '<button type="button" class="dt-cmp-btn" data-dt-compare>' + icon('compare', 14) + '对比</button>' : '') + '</div>' +
        '<div class="dt-delete-area"></div>' +
      '</footer></article>';
    bindActions(container, pkg, results, chosen);
  }

  function optionWithBookTime(option) {
    const clean = option.label.replace(/（王书）/, '');
    const book = option.items.find(item => item.type.endsWith('Book') && item.quantity > 0);
    if (book && book.savedMinutesPerBook != null) {
      return clean + ' · 每本' + COCEngine.formatDuration(book.savedMinutesPerBook);
    }
    return clean;
  }

  function rowChoiceLabel(r) {
    const name = (r.pkg.name || r.pkg.category).replace(/礼包$/, '');
    const opt = r.options.length > 1 ? '时光/英雄同分' : optionWithBookTime(r.option);
    return name + ' ' + r.pkg.priceCoupons + '点券 · ' + opt;
  }

  function shortTargetName(r, samePackage) {
    const opt = r.options.length > 1 ? '时光/英雄怀表' : r.option.label.replace(/（王书）/, '');
    if (samePackage) return opt;
    const pkgLabel = (r.pkg.name || r.pkg.category).replace(/礼包$/, '') + ' ' + r.pkg.priceCoupons + '点券';
    return r.pkg.options.length > 1 && r.options.length === 1 ? pkgLabel + '（' + opt + '）' : pkgLabel;
  }

  function renderCompare(container, {rows, keyA, keyB, mode, onChange}) {
    if (!rows || rows.length < 2) {
      container.innerHTML = '<div class="dt-empty">' + icon('compare', 32) + '<p>至少需要 2 个可评分方案才能进行双包对比</p></div>';
      return;
    }
    const a = rows.find(r => r.key === keyA) || rows[0];
    const b = rows.find(r => r.key === keyB && r.key !== a.key) || rows.find(r => r.key !== a.key) || rows[1];

    const opts = selectedKey => rows.map(r =>
      '<option value="' + escape(r.key) + '"' + (r.key === selectedKey ? ' selected' : '') + '>' +
      escape(rowChoiceLabel(r)) + '（' + scoreText(r[mode]) + '分）</option>'
    ).join('');

    const metricDiff = a[mode] - b[mode];
    const samePackage = a.pkg.id === b.pkg.id;
    const winner = Math.abs(metricDiff) < 1e-8 ? null : (metricDiff > 0 ? a : b);
    const loser = winner === a ? b : a;
    let verdict;
    if (!winner) {
      verdict = samePackage
        ? '同礼包内，<strong>' + escape(shortTargetName(a, true)) + '</strong> 与 <strong>' + escape(shortTargetName(b, true)) + '</strong> 在' + metricNames[mode] + '下完全同分'
        : '两个方案在当前' + metricNames[mode] + '下完全同分';
    } else if (samePackage) {
      verdict = '<strong>' + escape(shortTargetName(winner, true)) + '</strong> 比 <strong>' + escape(shortTargetName(loser, true)) + '</strong> ' + metricNames[mode] + '高 <b>' + scoreText(Math.abs(metricDiff)) + '</b> 分';
    } else {
      verdict = '<strong>' + escape(shortTargetName(winner, false)) + '</strong> 比 <strong>' + escape(shortTargetName(loser, false)) + '</strong> ' + metricNames[mode] + '高 <b>' + scoreText(Math.abs(metricDiff)) + '</b> 分';
    }

    function cmpRow(label, valA, valB, numA, numB, higherBetter = true, highlight = false) {
      const tie = Math.abs(numA - numB) < 1e-8;
      const winA = !tie && (higherBetter ? numA > numB : numA < numB);
      const winB = !tie && (higherBetter ? numB > numA : numB < numA);
      return '<tr' + (highlight ? ' class="cmp-hi"' : '') + '>' +
        '<th scope="row">' + label + '</th>' +
        '<td class="dt-num' + (winA ? ' win' : '') + '">' + valA + '</td>' +
        '<td class="dt-num' + (winB ? ' win' : '') + '">' + valB + '</td>' +
      '</tr>';
    }

    const runeStr = r => {
      const u = r.pkg.sharedItems;
      return '<span class="cmp-runes">' +
        '<span>' + icon('goldRune', 16) + u.goldRune + '</span>' +
        '<span>' + icon('elixirRune', 16) + u.elixirRune + '</span>' +
        '<span>' + icon('darkElixirRune', 16) + u.darkElixirRune + '</span></span>';
    };

    const optText = r => r.options.map(optionWithBookTime).join(' / ');
    const skinA = a.skinValue ?? 0;
    const skinB = b.skinValue ?? 0;
    const netA = a.totalValue - a.priceYuan;
    const netB = b.totalValue - b.priceYuan;

    container.innerHTML = '<div class="cmp-wrap">' +
      '<div class="cmp-pickers">' +
        '<div class="cmp-selects">' +
          '<label><span>A</span><select data-cmp="a" aria-label="选择对比方案 A">' + opts(a.key) + '</select></label>' +
          '<label><span>B</span><select data-cmp="b" aria-label="选择对比方案 B">' + opts(b.key) + '</select></label>' +
        '</div>' +
        '<button type="button" class="cmp-swap" data-cmp-swap aria-label="交换对比双方" title="交换方案 A 与 B">' + icon('compare', 16) + '</button>' +
      '</div>' +
      '<div class="cmp-verdict">' + icon('trophy', 18) + '<span>' + verdict + '</span></div>' +
      '<div class="cmp-cards">' +
        '<div class="cmp-card' + (winner === a ? ' is-win' : '') + '">' +
          '<small>' + escape(a.pkg.name || a.pkg.category) + '<em>' + a.pkg.priceCoupons + ' 点券</em></small>' +
          '<b class="dt-num t-' + tierFor(a[mode]).id + '">' + scoreText(a[mode]) + '</b>' +
          '<span>' + escape(optText(a)) + '</span>' +
        '</div>' +
        '<div class="cmp-card' + (winner === b ? ' is-win' : '') + '">' +
          '<small>' + escape(b.pkg.name || b.pkg.category) + '<em>' + b.pkg.priceCoupons + ' 点券</em></small>' +
          '<b class="dt-num t-' + tierFor(b[mode]).id + '">' + scoreText(b[mode]) + '</b>' +
          '<span>' + escape(optText(b)) + '</span>' +
        '</div>' +
      '</div>' +
      '<table class="cmp-table"><thead><tr><th>指标</th><th>方案 A</th><th>方案 B</th></tr></thead><tbody>' +
        cmpRow('综合评分', scoreText(a.combinedScore), scoreText(b.combinedScore), a.combinedScore, b.combinedScore, true, mode === 'combinedScore') +
        cmpRow('纯加速评分', scoreText(a.speedScore), scoreText(b.speedScore), a.speedScore, b.speedScore, true, mode === 'speedScore') +
        cmpRow('实付金额', money(a.priceYuan), money(b.priceYuan), a.priceYuan, b.priceYuan, false) +
        cmpRow('加速价值', money(a.accelValue), money(b.accelValue), a.accelValue, b.accelValue, true) +
        cmpRow('符石价值', money(a.runeValue), money(b.runeValue), a.runeValue, b.runeValue, true) +
        (skinA || skinB ? cmpRow('皮肤价值', money(skinA), money(skinB), skinA, skinB) : '') +
        cmpRow('折算总值', money(a.totalValue), money(b.totalValue), a.totalValue, b.totalValue, true) +
        cmpRow('估值差额', signedMoney(netA), signedMoney(netB), netA, netB, true) +
        '<tr><th scope="row">计价用符石</th><td>' + runeStr(a) + '</td><td>' + runeStr(b) + '</td></tr>' +
      '</tbody></table>' +
      '<p class="cmp-hint">绿色数值表示该单项更优（实付金额以更低为优）。切换顶部评分模式或修改估值时自动同步。</p>' +
    '</div>';

    container.querySelector('[data-cmp="a"]').addEventListener('change', e => onChange(e.target.value, b.key));
    container.querySelector('[data-cmp="b"]').addEventListener('change', e => onChange(a.key, e.target.value));
    container.querySelector('[data-cmp-swap]').addEventListener('click', () => onChange(b.key, a.key));
  }

  globalThis.COCDetail = Object.freeze({render, renderCompare});
})();
