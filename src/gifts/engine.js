// 金额以未舍入的人民币值计算。显示层负责最后的两位小数。
(() => {
  'use strict';

  const DAY = 1440;
  const SKIN_COUPONS = 300;
  const DEFAULT_NORMAL_BOOK_MINUTES = 12 * DAY;
  const DEFAULT_HERO_BOOK_MINUTES = (6 * 24 + 9) * 60;
  const EPSILON = 1e-8;
  const categoryColors = Object.freeze({
    '月度尊享礼包': '#d98a00',
    '双周狂欢礼包': '#c026a0',
    '黑商礼包': '#634a85',
    '每日特惠礼包': '#0d9488',
    '主题礼包': '#4566a6'
  });
  const runeTypes = ['goldRune', 'elixirRune', 'darkElixirRune'];
  const bookTypes = new Set(['heroBook', 'buildingBook', 'fightingBook', 'spellBook', 'universalBook', 'unknownBook']);
  const names = Object.freeze({
    timeWatch: '时光怀表', heroWatch: '英雄怀表',
    builderPotion: '普通工人药水', strongBuilderPotion: '强力工人药水', resourcePotion: '资源药水',
    goldRune: '金币符石', elixirRune: '圣水符石', darkElixirRune: '黑油符石',
    heroBook: '英雄之书', buildingBook: '建筑之书', fightingBook: '战斗之书', spellBook: '法术之书',
    universalBook: '万能之书', unknownBook: '魔法书（类型待确认）', unknownItem: '未知道具'
  });

  const decimalFormat = new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false
  });

  function formatDuration(minutes) {
    if (minutes == null || !Number.isFinite(minutes)) return '待确认';
    const days = Math.floor(minutes / DAY);
    const hours = Math.floor(minutes % DAY / 60);
    const rest = Number((minutes % 60).toFixed(4));
    return (days ? days + '天' : '') + (hours ? hours + '小时' : '') +
      (rest || (!days && !hours) ? rest + '分钟' : '');
  }

  function unitPrice(value) {
    // 显示精确到厘的药水价格，同时为自定义的小额估值保留有效数字。
    return '¥' + Number(value.toPrecision(10));
  }

  function getPotion(s, type) {
    const spec = s[type];
    const minutes = (spec.speedMultiplier - 1) * spec.durationMinutes * s.activeBuilders;
    return {minutes, value: minutes / DAY * s.normalWatchYuanPerDay};
  }

  function getBenchmark(s) {
    const c = s.combinedBenchmark;
    const b = s.speedBenchmark;
    const priceYuan = c.priceCoupons / s.couponsPerYuan;
    const accelValue = c.normalWatchMinutes / DAY * s.normalWatchYuanPerDay;
    const runeValue = runeTypes.reduce((sum, type) => sum + c[type] * s[type + 'Yuan'], 0);
    const totalValue = accelValue + runeValue;
    const normalSpeedValue = b.normalWatchMinutes / DAY * s.normalWatchYuanPerDay;
    const heroSpeedValue = b.heroWatchMinutes / DAY * s.heroWatchYuanPerDay;
    return {
      priceYuan, accelValue, runeValue, totalValue,
      combinedRatio: totalValue / priceYuan, speedRatio: normalSpeedValue / b.priceYuan,
      heroEquivalent: Math.abs(heroSpeedValue - normalSpeedValue) <=
        Number.EPSILON * 8 * Math.max(normalSpeedValue, heroSpeedValue)
    };
  }

  function bookTarget(item) {
    if (item.type === 'heroBook') return 'hero';
    if (item.type === 'unknownBook') return null;
    if (item.type === 'universalBook') return item.target || null;
    return 'normal';
  }

  function optionLine(item, s) {
    const type = item.type;
    const name = Object.hasOwn(names, type) && type !== 'unknownItem' ? names[type] : item.name || (type === 'skin' ? '皮肤' : '未知道具');
    const line = {item, type, name, quantityText: '', formula: '', value: null, minutes: 0, pending: false};
    if (type === 'timeWatch' || type === 'heroWatch') {
      const rate = type === 'heroWatch' ? s.heroWatchYuanPerDay : s.normalWatchYuanPerDay;
      line.quantityText = formatDuration(item.minutes);
      line.minutes = item.minutes;
      line.formula = unitPrice(rate) + '/天';
      line.value = item.minutes / DAY * rate;
    } else if (type === 'builderPotion' || type === 'strongBuilderPotion') {
      const unit = getPotion(s, type);
      line.quantityText = item.quantity + ' 瓶';
      line.formula = unitPrice(unit.value) + '/瓶';
      line.minutes = unit.minutes * item.quantity;
      line.value = unit.value * item.quantity;
    } else if (type === 'skin') {
      line.quantityText = item.quantity + ' 件';
      line.formula = SKIN_COUPONS + ' 点券/件';
      line.value = item.quantity * (SKIN_COUPONS / s.couponsPerYuan);
    } else if (bookTypes.has(type)) {
      line.quantityText = item.quantity + ' 本';
      const target = bookTarget(item);
      line.pending = item.quantity > 0 && (target == null || item.savedMinutesPerBook == null);
      if (line.pending) {
        line.formula = target == null ? '用途待确认' : '每本节省时间待填';
      } else {
        const rate = target === 'hero' ? s.heroWatchYuanPerDay : s.normalWatchYuanPerDay;
        line.minutes = (item.savedMinutesPerBook || 0) * item.quantity;
        line.value = line.minutes / DAY * rate;
        line.formula = formatDuration(item.savedMinutesPerBook || 0) + '/本 × ' + unitPrice(rate) + '/天';
      }
    } else {
      line.quantityText = item.quantity + (type === 'resourcePotion' ? ' 瓶' : ' 个');
      line.formula = '暂不计分';
    }
    return line;
  }

  function calculateOption(pkg, option, s) {
    const priceYuan = pkg.priceYuanOverride ?? pkg.priceCoupons / s.couponsPerYuan;
    const benchmark = getBenchmark(s);
    const lines = option.items.map(item => optionLine(item, s));
    const pending = lines.some(line => line.pending);
    const accelValue = pending ? null : lines.reduce((sum, line) => sum + (line.type === 'skin' ? 0 : (line.value ?? 0)), 0);
    const skinValue = lines.reduce((sum, line) => sum + (line.type === 'skin' ? line.value : 0), 0);
    let runeValue = 0;
    for (const type of runeTypes) {
      const quantity = pkg.sharedItems[type];
      const rate = s[type + 'Yuan'];
      const value = quantity * rate;
      runeValue += value;
      if (quantity > 0) {
        lines.push({
          item: {type, quantity}, type, name: names[type], quantityText: quantity + ' 个',
          formula: unitPrice(rate) + '/个', value, minutes: 0, pending: false
        });
      }
    }
    const totalValue = pending ? null : accelValue + runeValue + skinValue;
    return {
      key: encodeURIComponent(pkg.id) + '/' + encodeURIComponent(option.id), pkg, option, options: [option],
      priceYuan, accelValue, runeValue, skinValue, totalValue,
      speedScore: pending ? null : (accelValue / priceYuan) / benchmark.speedRatio * 100,
      combinedScore: pending ? null : (totalValue / priceYuan) / benchmark.combinedRatio * 100,
      lines, pending
    };
  }

  function isWatchOption(option) {
    return option.items.some(item => item.type === 'timeWatch' || item.type === 'heroWatch') &&
      !option.items.some(item => bookTypes.has(item.type) && item.quantity > 0);
  }

  function compareIds(a, b) {
    return a === b ? 0 : a < b ? -1 : 1;
  }

  function buildRanking(packages, settings, scoreType = 'combinedScore', category = '全部') {
    const rows = [];
    const pending = [];
    let rawCount = 0;
    for (const pkg of packages) {
      if (category && category !== '全部' && category !== 'all' &&
          category !== pkg.category && category !== pkg.category.replace(/礼包$/, '')) continue;
      const group = [];
      for (const option of pkg.options) {
        const row = calculateOption(pkg, option, settings);
        if (row.pending) {
          pending.push(row);
          continue;
        }
        rawCount++;
        const equal = isWatchOption(option) && group.find(other =>
          isWatchOption(other.option) &&
          Math.abs(other.speedScore - row.speedScore) <= EPSILON &&
          Math.abs(other.combinedScore - row.combinedScore) <= EPSILON);
        if (equal) equal.options.push(option);
        else group.push(row);
      }
      rows.push(...group);
    }
    const field = scoreType === 'speedScore' || scoreType === 'speed' ? 'speedScore' : 'combinedScore';
    rows.sort((a, b) => b[field] - a[field] || a.pkg.priceCoupons - b.pkg.priceCoupons ||
      compareIds(a.pkg.id, b.pkg.id) || compareIds(a.option.id, b.option.id));
    return {rows, pending, rawCount};
  }

  function object(value, label) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error(label + '格式错误');
  }

  function string(value, label) {
    if (typeof value !== 'string' || !value.trim()) throw new Error('请填写' + label);
    // lone UTF-16 surrogates cannot be encoded as row identifiers.
    try { encodeURIComponent(value); } catch { throw new Error(label + '含无效字符'); }
  }

  function number(value, label, {min = 0, max = Infinity, positive = false, integer = false} = {}) {
    if (!Number.isFinite(value) || value < min || value > max || (positive && value <= 0) ||
        (integer && !Number.isSafeInteger(value))) {
      const expectation = positive ? '正数' : min === 1 ? '不小于 1 的数' : '非负数';
      throw new Error(label + '须为' + (integer ? '整数，且为' : '') + expectation +
        (Number.isFinite(max) ? '（最大 ' + max + '）' : ''));
    }
  }

  const forgeUnits = Object.freeze({CommonOre: 1000, RareOre: 100, EpicOre: 10});

  // 铸造进度里的升 15 级矿石包含在全程总量中，分别估算，不能相加或作为礼包排名依据。
  function estimateForge(offer, prices, couponsPerYuan) {
    number(couponsPerYuan, '每元点券', {positive: true});
    let total = 0, upgrade = 0;
    for (const [type, unit] of Object.entries(forgeUnits)) {
      number(prices[type], '矿石估值');
      number(offer.total[type], '全程矿石数量', {integer: true});
      number(offer.upgrade[type], '升至 15 级矿石数量', {integer: true, max: offer.total[type]});
      total += offer.total[type] * prices[type] / unit;
      upgrade += offer.upgrade[type] * prices[type] / unit;
    }
    number(total, '矿石价值');
    number(total / couponsPerYuan, '矿石折算价值');
    return {total, upgrade, totalYuan: total / couponsPerYuan, upgradeYuan: upgrade / couponsPerYuan};
  }

  function validateSettings(s) {
    object(s, '估值设置');
    number(s.couponsPerYuan, '每元点券', {positive: true});
    number(s.normalWatchYuanPerDay, '时光怀表每日估值', {positive: true});
    number(s.heroWatchYuanPerDay, '英雄怀表每日估值');
    for (const type of runeTypes) number(s[type + 'Yuan'], names[type] + '估值');
    number(s.activeBuilders, '工人数', {integer: true, max: 7});
    for (const type of ['builderPotion', 'strongBuilderPotion']) {
      object(s[type], names[type]);
      number(s[type].durationMinutes, names[type] + '持续分钟', {integer: true});
      number(s[type].speedMultiplier, names[type] + '倍速', {min: 1});
      const unit = getPotion(s, type);
      number(unit.minutes, '单瓶药水净节省时间');
      number(unit.value, '单瓶药水折算价值');
    }
    const b = s.speedBenchmark;
    object(b, '纯加速基准');
    number(b.priceYuan, '纯加速基准价格', {positive: true});
    number(b.normalWatchMinutes, '纯加速基准时光怀表分钟', {integer: true, positive: true});
    number(b.heroWatchMinutes, '纯加速基准英雄怀表分钟', {integer: true});
    const c = s.combinedBenchmark;
    object(c, '综合基准');
    number(c.priceCoupons, '综合基准点券', {positive: true});
    number(c.normalWatchMinutes, '综合基准时光怀表分钟', {integer: true});
    for (const type of runeTypes) number(c[type], '基准' + names[type] + '数量', {integer: true});
    const result = getBenchmark(s);
    number(result.priceYuan, '综合基准人民币价格', {positive: true});
    number(result.combinedRatio, '综合基准总价值与售价之比', {positive: true});
    number(result.speedRatio, '纯加速基准价值与售价之比', {positive: true});
    number(b.heroWatchMinutes / DAY * s.heroWatchYuanPerDay, '英雄基准价值');
    return s;
  }

  function validateItem(item) {
    object(item, '道具');
    string(item.type, '道具类型');
    if (item.name !== undefined) string(item.name, '道具名称');
    if (item.type === 'timeWatch' || item.type === 'heroWatch') {
      number(item.minutes, '怀表分钟', {integer: true});
    } else {
      number(item.quantity, '道具数量', {integer: true});
      if (runeTypes.includes(item.type)) throw new Error('符石数量应填写在礼包的通用符石中');
      if (bookTypes.has(item.type) && item.savedMinutesPerBook != null) {
        number(item.savedMinutesPerBook, '每本节省分钟', {integer: true});
      }
      if (item.type === 'universalBook' && item.target != null && !['normal', 'hero'].includes(item.target)) {
        throw new Error('万能之书的用途须选择普通或英雄，亦可留空待确认');
      }
    }
  }

  function uniqueId(value, seen, label) {
    string(value, label);
    if (seen.has(value)) throw new Error(label + '重复');
    seen.add(value);
  }

  function validateData(data) {
    object(data, '数据');
    if (data.schemaVersion !== 1) throw new Error('仅支持第 1 版礼包数据');
    if (typeof data.dataAsOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.dataAsOf)) {
      throw new Error('数据日期须为 YYYY-MM-DD');
    }
    const date = new Date(data.dataAsOf + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== data.dataAsOf) {
      throw new Error('数据日期无效');
    }
    validateSettings(data.settings);
    if (!Array.isArray(data.packages)) throw new Error('缺少礼包列表');
    const ids = new Set();
    for (const pkg of data.packages) {
      object(pkg, '礼包');
      uniqueId(pkg.id, ids, '礼包 ID');
      if (!Object.hasOwn(categoryColors, pkg.category)) throw new Error('请选择有效的礼包类别');
      for (const field of ['name', 'source', 'notes']) {
        if (pkg[field] !== undefined && typeof pkg[field] !== 'string') throw new Error('礼包文字字段格式错误');
      }
      number(pkg.priceCoupons, '点券价格', {positive: true});
      if (pkg.priceYuanOverride != null) number(pkg.priceYuanOverride, '人民币价格', {positive: true});
      object(pkg.sharedItems, '通用符石');
      for (const type of runeTypes) number(pkg.sharedItems[type], names[type] + '数量', {integer: true});
      if (!Array.isArray(pkg.options) || !pkg.options.length) throw new Error('礼包至少需要一个方案');
      const optionIds = new Set();
      for (const option of pkg.options) {
        object(option, '方案');
        uniqueId(option.id, optionIds, '同一礼包内的方案 ID');
        string(option.label, '方案名称');
        if (!Array.isArray(option.items)) throw new Error('方案道具列表格式错误');
        option.items.forEach(validateItem);
        const row = calculateOption(pkg, option, data.settings);
        number(row.priceYuan, '实际售价', {positive: true});
        number(row.runeValue, '符石总值');
        number(row.skinValue, '皮肤总值');
        for (const line of row.lines) {
          number(line.minutes, '道具折算时间');
          if (line.value !== null) number(line.value, '道具折算价值');
        }
        if (!row.pending) {
          number(row.totalValue, '方案总值');
          number(row.speedScore, '纯加速评分');
          number(row.combinedScore, '综合评分');
        }
      }
    }
    return data;
  }

  function sameCatalogValue(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every(key => Object.hasOwn(b, key) && sameCatalogValue(a[key], b[key]));
  }

  // 同一份万能之书可按两种用途试算。识别实际奖励时忽略用途、估时和录入顺序。
  function watchBookChoice(options) {
    if (![3, 4].includes(options.length) || options.some(o => o.items.length !== 1)) return null;
    const items = options.map(o => o.items[0]);
    const time = items.find(i => i.type === 'timeWatch');
    const hero = items.find(i => i.type === 'heroWatch');
    const books = items.filter(i => i.type === 'universalBook');
    if (!time || !hero || books.length !== items.length - 2 || !books[0].quantity ||
        books.some(book => book.quantity !== books[0].quantity)) return null;
    return {timeMinutes: time.minutes, heroMinutes: hero.minutes, books: books[0].quantity};
  }

  // Upgrade older built-in entries while preserving user customizations.
  function readSnapshot(raw, defaults) {
    const copy = value => JSON.parse(JSON.stringify(value));
    const data = validateData(JSON.parse(raw));
    const revision = data.catalogRevision ?? 1;
    const latestRevision = defaults.catalogRevision;
    if (revision >= latestRevision) return {data, upgraded: false};
    const changes = [
      {
        id: 'biweekly-450', option: 'hero-book', kind: 'heroBook', since: 2,
        oldSource: '用户商城截图及用户说明',
        oldNotes: ['英雄之书实际节省时间待输入，不进入默认排行。']
      },
      {
        id: 'biweekly-980', option: 'unknown-book', kind: 'buildingBook', since: 3,
        oldSource: '用户文字提供',
        oldNotes: ['15本书的具体类型和节省时间未确认，不进入默认排行。', '用户确认这15本书都是建筑之书，按每本实际节省的建筑升级时间折算。']
      }
    ];
    for (const change of changes) {
      if (revision >= change.since) continue;
      const original = defaults.packages.find(p => p.id === change.id);
      const current = data.packages.find(p => p.id === change.id && p.category === original.category);
      const option = current?.options.find(o => o.id === change.option);
      if (!option) continue;
      const updated = original.options.find(o => o.id === change.option);
      const item = option.items.find(i => i.type === change.kind ||
        (revision < 2 && change.kind === 'buildingBook' && i.type === 'unknownBook'));
      if (!item) continue;
      item.type = change.kind;
      if (item.savedMinutesPerBook == null) item.savedMinutesPerBook = updated.items[0].savedMinutesPerBook;
      if (option.label === '15本魔法书（类型待确认）' || option.label === '15本建筑之书') {
        option.label = item.quantity + '本建筑之书';
      }
      if (current.source === change.oldSource) current.source = original.source;
      if (change.oldNotes.includes(current.notes)) current.notes = original.notes;
    }
    if (revision < 4) {
      for (const pkg of data.packages) {
        for (const option of pkg.options) {
          if (typeof option.label === 'string' && (option.label.includes('普通时光怀表') || option.label.includes('普通怀表'))) {
            option.label = option.label.replaceAll('普通时光怀表', '时光怀表').replaceAll('普通怀表', '时光怀表');
          }
        }
      }
    }
    const previousPackageCount = data.packages.length;
    const merchantOffer = defaults.packages.find(pkg => pkg.id === 'merchant-220');
    if (revision < 5 && merchantOffer) {
      const book = merchantOffer.options[0].items[0];
      const matchesOffer = pkg => pkg.id === merchantOffer.id || (
        pkg.category === merchantOffer.category && pkg.priceCoupons === merchantOffer.priceCoupons &&
        Object.keys(merchantOffer.sharedItems).every(type => pkg.sharedItems[type] === merchantOffer.sharedItems[type]) &&
        pkg.options.every(({items}) => items.every(item => item.type === book.type) &&
          items.reduce((quantity, item) => quantity + item.quantity, 0) === book.quantity)
      );
      if (!data.packages.some(matchesOffer)) data.packages.push(copy(merchantOffer));
    }
    const titanOffer = defaults.packages.find(pkg => pkg.id === 'titan-1280');
    if (revision < 6 && titanOffer && !data.packages.some(pkg => pkg.id === titanOffer.id ||
      (pkg.name?.trim() === titanOffer.name && pkg.priceCoupons === titanOffer.priceCoupons))) {
      data.packages.push(copy(titanOffer));
    }
    const biweekly = data.packages.find(pkg => pkg.id === 'biweekly-450');
    const standard = defaults.packages.find(pkg => pkg.id === 'biweekly-450');
    const heroBook = biweekly?.options.find(option => option.id === 'hero-book')?.items.find(item => item.type === 'heroBook');
    if (revision === 7 && heroBook?.savedMinutesPerBook === 9936) {
      const oldOptions = copy(standard.options);
      oldOptions.find(option => option.id === 'hero-book').items[0].savedMinutesPerBook = 9936;
      if (sameCatalogValue(biweekly, {...standard, options: oldOptions, notes: biweekly.notes})) {
        heroBook.savedMinutesPerBook = DEFAULT_HERO_BOOK_MINUTES;
      }
    }
    if (heroBook?.savedMinutesPerBook === DEFAULT_HERO_BOOK_MINUTES && [
      '英雄之书按用户给定的初始估值，每本节省6天9小时。',
      '英雄之书默认按每本 6天9小时（8天英雄经 20% 黄金令牌减免）估算，可在编辑礼包中改为实际剩余时间。',
      '英雄之书默认按每本 6.9 天估算，可在编辑礼包中改为实际剩余时间。'
    ].includes(biweekly.notes)) biweekly.notes = standard.notes;

    const merchant = data.packages.find(pkg => pkg.id === 'merchant-220');
    if (revision < 8 && merchant && merchantOffer) {
      const oldOption = {id: 'fixed', label: '3本万能之书', items: [
        {type: 'universalBook', quantity: 3, target: null, savedMinutesPerBook: null}
      ]};
      const oldMerchant = {...merchantOffer, options: [oldOption]};
      delete oldMerchant.notes;
      if (sameCatalogValue(merchant, oldMerchant)) {
        merchant.options = copy(merchantOffer.options);
        if (merchant.notes === undefined) merchant.notes = merchantOffer.notes;
      } else if (revision === 7) {
        const oldOptions = copy(merchantOffer.options);
        oldOptions.find(option => option.id === 'hero').items[0].savedMinutesPerBook = 9936;
        if (sameCatalogValue(merchant, {...merchantOffer, options: oldOptions, notes: merchant.notes})) {
          merchant.options = copy(merchantOffer.options);
          const oldNote = merchantOffer.notes.replace('6天9小时', '6.9天');
          if (merchant.notes === oldNote) merchant.notes = merchantOffer.notes;
        }
      }
    }
    if (revision < 10 && latestRevision >= 10) {
      // 两款固定礼包只含怀表和药水，按类型累计分钟或瓶数，兼容手动录入时的拆行和换序。
      const itemTotals = items => {
        const totals = Object.create(null);
        for (const item of items) {
          const amount = ['timeWatch', 'heroWatch'].includes(item.type) ? item.minutes : item.quantity;
          if (amount) totals[item.type] = (totals[item.type] || 0) + amount;
        }
        return totals;
      };
      for (const id of [
        'package-62416644-c7cb-4fef-a923-7421c700cd59',
        'package-e797e81f-52d6-44a1-b037-1b692e429dd9'
      ]) {
        const offer = defaults.packages.find(pkg => pkg.id === id);
        if (!offer) continue;
        const contents = itemTotals(offer.options[0].items);
        const exists = data.packages.some(pkg => pkg.id === id || (
          pkg.category === offer.category && pkg.priceCoupons === offer.priceCoupons &&
          runeTypes.every(type => pkg.sharedItems[type] === offer.sharedItems[type]) &&
          pkg.options.length === 1 && sameCatalogValue(itemTotals(pkg.options[0].items), contents)
        ));
        if (!exists) data.packages.push(copy(offer));
      }
    }
    if (revision < 11 && latestRevision >= 11) {
      for (const id of ['new-year-2027-300', 'new-year-2027-680']) {
        const offer = defaults.packages.find(pkg => pkg.id === id);
        if (!offer) continue;
        const rewards = watchBookChoice(offer.options);
        const exists = data.packages.some(pkg => pkg.id === id || (
          pkg.priceCoupons === offer.priceCoupons &&
          runeTypes.every(type => pkg.sharedItems[type] === offer.sharedItems[type]) &&
          sameCatalogValue(watchBookChoice(pkg.options), rewards)
        ));
        if (!exists) data.packages.push(copy(offer));
      }
    }
    if (data.packages.length > previousPackageCount && data.dataAsOf < defaults.dataAsOf) {
      data.dataAsOf = defaults.dataAsOf;
    }
    data.catalogRevision = latestRevision;
    return {data: validateData(data), upgraded: true};
  }

  globalThis.COCEngine = Object.freeze({
    SKIN_COUPONS, DEFAULT_NORMAL_BOOK_MINUTES, DEFAULT_HERO_BOOK_MINUTES, readSnapshot, watchBookChoice,
    forgeUnits, estimateForge, categoryColors, calculateOption, buildRanking, getBenchmark, getPotion, formatDuration, formatDecimal: decimalFormat.format, validateSettings, validateData
  });
})();
