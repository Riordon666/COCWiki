(() => {
  'use strict';

  const mounted = new WeakMap();
  // The two catalogs share interaction code, but keep their own filters and modal state.
  const activeViews = new Map();
  const assetUrl = globalThis.COCAssetUrl ?? (path => path);

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function norm(value) {
    return String(value ?? '').normalize('NFKC').toLocaleLowerCase('zh-CN').trim()
      .replace(/(\d)\s+(?=年|月|日|件|本|宝石|天|分)/g, '$1')
      .replace(/(\d),(?=\d{3}\b)/g, '$1');
  }

  function mount(container, initialId, legacy) {
    if (mounted.has(container)) {
      const view = mounted.get(container);
      activeViews.set(legacy, view);
      view.navigate(initialId);
      return;
    }
    const catalog = (legacy ? globalThis.COCLegacyCatalog : globalThis.COCUpcomingCatalog) || { items: [] };
    const title = legacy ? '历史遗留' : '未来前瞻';
    const modalTitle = legacy ? 'legacy-modal-title' : 'cu-modal-title';
    const items = Array.isArray(catalog.items) ? catalog.items : [];
    // Keep reference links readable without counting them as upcoming releases.
    const inDirectory = (item, now = Date.now()) => !item.reference &&
      (!item.hideFrom || now < Date.parse(item.hideFrom));
    const categories = catalog.categories?.length
      ? catalog.categories
      : Array.from(new Set(items.map(item => item.category).filter(Boolean)));
    const s = { category: '', query: '', visible: [], openId: '', opener: null };
    const byId = new Map(items.map(item => [item.id, item]));
    const indexHash = legacy ? '#wiki/legacy' : '#wiki/upcoming';
    const groups = legacy ? catalog.groups : {};
    const groupKeys = new Map(Object.entries(groups).map(([key, name]) => [name, key]));
    const itemHash = id => indexHash + '/' + encodeURIComponent(id);

    // Schedules are stored in China Standard Time, not the browser's local time.
    const stamp = value => value.slice(0, 16).replace('T', ' ');
    function scheduleFacts(item) {
      const cn = catalog.cnEventSchedules?.[item.cnScheduleFor];
      const intl = catalog.internationalEventSchedules?.[item.cnScheduleFor];
      return [['国服铸造活动', cn], ['国际服铸造活动', intl]]
        .filter(([, event]) => event?.start && event.end)
        .map(([label, event]) => [label, '开始 ' + stamp(event.start) + '\n结束 ' + stamp(event.end)]);
    }

    function roadmapTerms(plan) {
      if (!plan) return [];
      return [
        '官方确认 海外爆料 玩家预测', plan.note,
        ...plan.official.flatMap(row => [row.title, row.detail]),
        ...plan.rumors.flatMap(row => [row.when, row.text]),
        plan.equipment.title, plan.equipment.text,
        ...[...plan.officialSources, ...plan.rumorSources, plan.equipment.source].map(([, label]) => label)
      ];
    }

    const searchIndex = new Map(items.map(item => [
      item.id,
      norm([
        item.title, item.english, item.category, item.status, item.versionHint,
        ...(legacy ? [item.id, item.month] : []),
        // Legacy notes compare nearby designs. Searching them would conflate e.g. corn and beets.
        ...(legacy ? [] : [item.summary, item.sourceLabel, item.secondarySourceLabel,
          ...(item.moreSources || []).map(([, label]) => label)]),
        ...scheduleFacts(item).flat(),
        ...(item.squadRows || []).flatMap(([, name, effect, low, high]) => [name + '小队', effect, low, high]),
        item.preview?.alt, item.preview?.caption, ...(item.showcase || []).flat(), ...[...(item.gallery || []), ...(item.extraGallery || [])].flatMap(([, name, english]) => [name, english]),
        ...(legacy ? [] : (item.facts || []).flat()), ...(item.bullets || []), ...roadmapTerms(item.roadmap)
      ].join(' '))
    ]));

    container.innerHTML =
      '<section class="cu-upcoming cc-look">' +
        '<header class="cc-look-header cu-header">' +
          '<h2>' + title + '</h2>' +
          '<p><span data-upcoming="total"></span>' + (legacy ? ' 件装饰 · 独立存档，不计入外观收藏' : ' 项追踪 · 年度路线图、双服公告与客户端配置') +
          (catalog.asOf ? ' <span aria-hidden="true">·</span> 更新于 ' + escape(catalog.asOf) : '') + '</p>' +
        '</header>' +
        '<div class="cc-look-controls cu-controls">' +
          '<div class="cc-look-searcher" role="search">' +
            '<svg class="cc-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input data-upcoming="search" type="search" aria-label="搜索' + title + '" placeholder="' +
              (legacy ? '搜索装饰、年份、版本或编号' : '搜索年份、活动、道具或建筑') + '" autocomplete="off">' +
            '<kbd class="cc-search-kbd" aria-hidden="true">/</kbd>' +
            '<button type="button" data-upcoming="clear" aria-label="清空搜索" hidden><svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg></button>' +
          '</div>' +
          '<div class="cu-chips" data-upcoming="cats" role="group" aria-label="' + title + '分类筛选"></div>' +
          '<div class="cu-meta"><button type="button" class="cc-look-reset-chip" data-upcoming="reset" hidden>重置筛选</button><span data-upcoming="count" aria-live="polite"></span></div>' +
        '</div>' +
        '<details class="cu-banner"><summary><span class="cu-banner-tag">' + (legacy ? '日期说明' : '前瞻说明') + '</span>' +
          '<span>' + (legacy ? '国际服最早查到的月份' : '双服日程以各自公告为准') + '</span></summary>' +
          '<p>' + escape(catalog.disclaimer || '以下为尚未正式实装或尚未开放获取的前瞻情报，不计入常驻图鉴与村庄进度。') + '</p>' +
        '</details>' +
        '<div class="cu-grid" data-upcoming="list" aria-label="' + title + '条目"></div>' +
        '<dialog class="cc-look-modal cc-modal cu-modal" data-upcoming="detail" aria-labelledby="' + modalTitle + '"></dialog>' +
      '</section>';

    const node = key => container.querySelector('[data-upcoming="' + key + '"]');

    const modal = node('detail');
    const doc = container.ownerDocument;

    function renderMedia(item) {
      if (item.art) {
        return '<div class="cu-thumb"><img src="' + escape(assetUrl(item.art)) + '" alt="" loading="lazy" decoding="async"></div>';
      }
      return '<div class="cu-thumb is-placeholder" aria-hidden="true"><b>' + escape(item.artBadge || '待定') + '</b>' +
        (item.artSub ? '<small>' + escape(item.artSub) + '</small>' : '') + '</div>';
    }

    function badges(item) {
      if (item.roadmap) {
        return '<div class="cu-pills"><span class="cu-status is-soon">官方确认</span>' +
          '<span class="cu-status is-index">海外爆料</span></div>';
      }
      return '<div class="cu-pills"><span class="cu-status is-' + escape(item.statusTone || 'datamine') + '">' +
        escape(item.status) + '</span><span class="cu-cat">' + escape(item.category) + '</span></div>';
    }

    function legacyCard(item) {
      return '<a class="cu-card cl-tile" href="' + itemHash(item.id) + '" data-legacy-id="' + escape(item.id) + '">' +
        renderMedia(item) + '<h3>' + escape(item.title) + '</h3>' +
        '<div><time datetime="' + item.month + '">' + item.month.replace('-', '.') + '</time>' +
        '<small>' + escape(item.category) + '</small></div></a>';
    }

    function renderCard(item) {
      const cn = catalog.cnEventSchedules?.[item.cnScheduleFor];
      const meta = item.roadmap ? item.status : cn?.start && cn.end ? '国服 ' + cn.start.slice(5, 10) + ' 至 ' + cn.end.slice(5, 10) :
        item.versionHint?.split(' · ')[0] || '共 ' + (item.facts?.length || 0) + ' 项数据对照';
      return '<a class="cu-card is-tone-' + escape(item.statusTone || 'datamine') + '" href="' +
        itemHash(item.id) + '" data-upcoming-id="' + escape(item.id) + '">' +
        '<div class="cu-card-head">' + renderMedia(item) + '<div class="cu-head-copy">' +
        badges(item) + '<h3>' + escape(item.title) + '</h3></div></div>' +
        '<p class="cu-summary">' + escape(item.summary) + '</p>' +
        '<div class="cu-card-foot"><span>' + escape(meta) + '</span><b>' +
        (item.roadmap ? '查看路线图' : item.preview || item.gallery ? '查看原图' : item.squadRows ? '查看对比' : '查看详情') + ' →</b></div></a>';
    }

    function factRows(rows) {
      return rows.map(([label, text]) => '<div><dt>' + escape(label) + '</dt><dd>' +
        escape(text).replace(/\n/g, '<br>') + '</dd></div>').join('');
    }

    function sourceLink([url, label]) {
      return '<a class="cu-jump" href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' +
        escape(label || '查看来源') + '</a>';
    }

    function roadmapContent(item) {
      const plan = item.roadmap;
      const directions = plan.official.map(row =>
        '<li><img src="' + escape(assetUrl(row.icon)) + '" width="44" height="44" alt="">' +
        '<div><b>' + escape(row.title) + '</b><small>' + escape(row.detail) + '</small></div></li>').join('');
      const timeline = plan.rumors.map(row => '<li><b>' + escape(row.when) + '</b><span>' +
        escape(row.text) + '</span></li>').join('');
      return '<div class="cu-roadmap">' +
        '<header class="cu-road-head"><h3 id="cu-modal-title" tabindex="-1">' + escape(item.title) + '</h3>' +
        '<p>' + escape(plan.note) + '</p></header>' +
        '<section class="cu-road-official"><h4>官方确认<span>开发方向</span></h4>' +
        '<ul>' + directions + '</ul><div class="cu-links">' + plan.officialSources.map(sourceLink).join('') + '</div></section>' +
        '<section class="cu-road-rumors"><h4>海外爆料<span>时间与内容均待核实</span></h4>' +
        '<ol>' + timeline + '</ol><div class="cu-links">' + plan.rumorSources.map(sourceLink).join('') + '</div></section>' +
        '<section class="cu-road-estimate"><h4>玩家预测<span>' + escape(plan.equipment.title) + '</span></h4>' +
        '<p>' + escape(plan.equipment.text) + '</p>' + sourceLink(plan.equipment.source) + '</section></div>';
    }

    function squadTable(rows) {
      if (!rows?.length) return '';
      const lines = rows.map(([id, name, effect, low, high]) =>
        '<tr><th scope="row"><a data-cu-leave href="#wiki/upgrade/' + encodeURIComponent(id) + '">' +
        '<img src="' + escape(assetUrl('assets/wiki/' + id + '.webp')) + '" width="31" height="31" alt="">' +
        '<span>' + escape(name) + '<small>' + escape(effect) + '</small></span></a></th>' +
        '<td>' + escape(low) + '</td><td>' + escape(high) + '</td></tr>').join('');
      return '<section class="cu-squad"><table aria-label="小队等级与技能效果"><thead><tr>' +
        '<th scope="col">小队与技能</th><th scope="col">小队 2 级</th><th scope="col">小队 3 级</th>' +
        '</tr></thead><tbody>' + lines + '</tbody></table></section>';
    }

    function galleryMarkup(rows, portraits = false) {
      const style = portraits ? ' cu-portraits' : rows.length === 1 ? ' cu-single' : '';
      return '<nav class="cu-showcase' + style + '" aria-label="打开独立原图">' + rows.map(([path, name]) => {
        const url = escape(assetUrl(path));
        return '<a href="' + url + '" target="_blank" rel="noopener noreferrer"><img src="' + url +
          '" alt="" decoding="async"><span>' + escape(name) + ' ↗</span></a>';
      }).join('') + '</nav>';
    }

    function previewContent(item) {
      const art = item.preview;
      if (art) {
        const original = art.original ? '<a href="' + escape(assetUrl(art.original)) +
          '" target="_blank" rel="noopener noreferrer">打开原始图集 ↗</a>' : '';
        return '<figure class="cu-art"><img src="' + escape(assetUrl(art.image)) + '" alt="' +
          escape(art.alt) + '"><figcaption>' + escape(art.caption) + original + '</figcaption></figure>';
      }
      if (item.gallery) {
        const main = galleryMarkup(item.gallery, item.galleryLayout === 'portraits');
        if (!item.extraGallery?.length) return main;
        return main + '<details class="cu-more-art"><summary>更多原图 · ' + item.extraGallery.length +
          ' 张</summary>' + galleryMarkup(item.extraGallery) + '</details>';
      }
      if (!item.showcase) return '';
      return '<nav class="cu-showcase" aria-label="查看各项升级数据">' + item.showcase.map(([id, name]) =>
        '<a data-cu-leave href="#wiki/upgrade/' + encodeURIComponent(id) + '"><img src="' +
        escape(assetUrl('assets/wiki/' + id + '.webp')) + '" alt=""><span>' + escape(name) + ' →</span></a>'
      ).join('') + '</nav>';
    }

    function legacyDetail(item) {
      return '<div class="cl-display">' +
        '<a class="cl-art" target="_blank" rel="noopener noreferrer" href="' + escape(assetUrl(item.art)) + '">' +
        '<img src="' + escape(assetUrl(item.art)) + '" alt="' + escape(item.title) + '"><span>打开原图 ↗</span></a>' +
        '<div class="cu-head-copy">' + badges(item) + '<h3 id="' + modalTitle + '" tabindex="-1">' + escape(item.title) +
        '</h3><p class="cu-en" lang="en">' + escape(item.english) + '</p><p class="cl-date">' + escape(item.versionHint) +
        '</p><p class="cu-detail-summary">' + escape(item.summary) + '</p></div></div>' +
        '<dl class="cu-modal-facts">' + factRows(item.facts) + '</dl>' +
        '<p class="cl-note">首次查到配置的时间可能晚于实际入包时间。两服均未核实开放领取。</p>' +
        '<div class="cu-links">' + [[item.sourceUrl, item.sourceLabel], ...item.moreSources].map(sourceLink).join('') + '</div>';
    }

    function detailContent(item) {
      if (legacy) return legacyDetail(item);
      if (item.roadmap) return roadmapContent(item);
      const cn = catalog.cnEventSchedules?.[item.cnScheduleFor];
      const intl = catalog.internationalEventSchedules?.[item.cnScheduleFor];
      const scheduleCards = scheduleFacts(item).map(row =>
        '<dl class="cu-modal-facts cu-schedule">' + factRows([row]) + '</dl>').join('');
      const sources = [
        [cn?.noticeUrl, '国服铸造公告'], [intl?.noticeUrl, '国际服铸造公告'],
        [intl?.calendarUrl, '国际服原活动日历'], [item.sourceUrl, item.sourceLabel],
        [item.secondarySourceUrl, item.secondarySourceLabel], ...(item.moreSources || [])
      ];
      const links = sources.filter(([url], i) => url && sources.findIndex(([u]) => u === url) === i).map(sourceLink);
      for (const [hash, label] of [[item.linkHash, item.linkLabel], [item.secondaryLinkHash, item.secondaryLinkLabel], ...(item.moreLinks || [])]) {
        if (hash) links.push('<a class="cu-jump" data-cu-leave href="' + escape(hash) + '">' + escape(label || '查看关联条目') + ' →</a>');
      }
      return '<div class="cu-detail-head">' + renderMedia(item) + '<div class="cu-head-copy">' + badges(item) +
        '<h3 id="cu-modal-title" tabindex="-1">' + escape(item.title) + '</h3>' +
        (item.english ? '<p class="cu-en" lang="en">' + escape(item.english) + '</p>' : '') +
        (item.versionHint ? '<p class="cu-ver">' + escape(item.versionHint) + '</p>' : '') + '</div></div>' +
        '<p class="cu-detail-summary">' + escape(item.summary) + '</p>' +
        previewContent(item) + squadTable(item.squadRows) +
        (scheduleCards ? '<section><h4>双服日程 · 北京时间</h4><div class="cu-schedules">' + scheduleCards + '</div></section>' : '') +
        (item.facts?.length ? '<section><h4>' + escape(item.factsTitle || '数据对照') + '</h4><dl class="cu-modal-facts">' + factRows(item.facts) + '</dl></section>' : '') +
        (item.bullets?.length ? '<section><h4>情报要点与说明</h4><ul class="cu-bullets">' +
          item.bullets.map(text => '<li>' + escape(text) + '</li>').join('') + '</ul></section>' : '') +
        (links.length ? '<div class="cu-links">' + links.join('') + '</div>' : '');
    }

    function neighbor(step) {
      const index = s.visible.findIndex(item => item.id === s.openId);
      return index < 0 || s.visible.length < 2 ? null : s.visible[(index + step + s.visible.length) % s.visible.length];
    }

    function pageButton(step, label) {
      const item = neighbor(step);
      if (!item) return '';
      return '<button type="button" class="cc-modal-step' + (step > 0 ? ' is-next' : '') +
        '" data-cu-jump="' + escape(item.id) + '"><span><small>' + label + '</small><b>' + escape(item.title) + '</b></span></button>';
    }

    function openItem(id, syncHash, opener = null) {
      const item = byId.get(id);
      if (item && inDirectory(item) && !s.visible.includes(item)) {
        s.query = '';
        s.category = '';
        node('search').value = '';
        paint();
      }
      const opening = !modal.open;
      if (opening) s.opener = opener;
      s.openId = id;
      const index = s.visible.indexOf(item);
      const position = index >= 0
        ? '第 ' + (index + 1) + ' / ' + s.visible.length + ' 项<span class="cu-pos-label"> · ' + title + '</span>'
        : item ? escape(item.reference || '往期活动') : title;
      const pages = pageButton(-1, '← 上一条') + pageButton(1, '下一条 →');
      modal.innerHTML = '<div class="cc-modal-dialog"><div class="cc-modal-topbar"><span class="cc-modal-pos">' + position +
        '</span><div class="cc-modal-actions"><span class="cc-modal-kbd-hint">' + (pages ? '← / → 切换 · ' : '') + 'Esc 关闭</span>' +
        '<button type="button" data-cu-copy class="cc-modal-copy">复制链接</button>' +
        '<button type="button" data-cu-close class="cc-modal-close" aria-label="关闭详情">✕</button></div></div>' +
        '<div class="cc-modal-body">' + (item ? detailContent(item) : '<h3 id="' + modalTitle + '" tabindex="-1">未找到这个条目</h3>') +
        (pages ? '<nav class="cc-modal-stepbar" aria-label="' + title + '翻页">' + pages + '</nav>' : '') + '</div></div>';
      if (opening) modal.showModal();
      doc.body.classList.add('cc-modal-open');
      if (syncHash && location.hash !== itemHash(id)) {
        if (opening) history.pushState({ ...history.state, wikiLibraryModal: indexHash }, '', itemHash(id));
        else history.replaceState(history.state, '', itemHash(id));
      }
      modal.querySelector('#' + modalTitle)?.focus({ preventScroll: true });
    }

    function closeModal(syncHash, restoreFocus) {
      if (!s.openId) return;
      s.openId = '';
      if (modal.open) modal.close();
      modal.replaceChildren();
      doc.body.classList.remove('cc-modal-open');
      if (syncHash && location.hash.startsWith(indexHash + '/')) {
        if (history.state?.wikiLibraryModal === indexHash) history.back();
        else history.replaceState(history.state, '', indexHash);
      }
      if (restoreFocus && !container.closest('[hidden]')) {
        const target = s.opener?.isConnected ? s.opener : node('search');
        target.focus({ preventScroll: true });
      }
      s.opener = null;
    }

    function paint() {
      const terms = norm(s.query).split(/\s+/).filter(Boolean);
      const now = Date.now();
      const active = items.filter(item => inDirectory(item, now));
      node('total').textContent = active.length;
      if (s.category && !active.some(item => item.category === s.category)) s.category = '';
      const searched = terms.length
        ? active.filter(item => terms.every(t => searchIndex.get(item.id).includes(t)))
        : active;
      const counts = new Map();
      for (const item of searched) counts.set(item.category, (counts.get(item.category) || 0) + 1);
      const chip = (val, label, count) =>
        '<button type="button" class="cu-chip" data-upcoming-cat="' + escape(val) + '" aria-pressed="' + (s.category === val) + '">' +
        '<span>' + escape(label) + '</span><em>' + count + '</em></button>';
      node('cats').innerHTML = chip('', legacy ? '全部' : '全部前瞻', searched.length) +
        categories.filter(cat => active.some(item => item.category === cat)).map(cat => chip(cat, cat, counts.get(cat) || 0)).join('');

      const visible = s.category ? searched.filter(item => item.category === s.category) : searched;
      s.visible = visible;
      node('count').textContent = '共 ' + visible.length + ' 项';
      node('clear').hidden = !s.query;
      node('reset').hidden = !(s.query || s.category);
      if (!visible.length) {
        node('list').innerHTML = '<div class="cc-look-empty"><p>未找到匹配的条目，可更换关键词或重置筛选。</p>' +
          '<button type="button" data-upcoming="reset">清除筛选</button></div>';
        return;
      }
      node('list').innerHTML = visible.map(legacy ? legacyCard : renderCard).join('');
    }

    // Category links can be bookmarked. Leave the live search intact on modal back/forward.
    let directoryId = null;
    function syncDirectory() {
      if (!legacy) return;
      directoryId = groupKeys.get(s.category) || '';
      const hash = directoryId ? itemHash(directoryId) : indexHash;
      if (location.hash !== hash) history.replaceState(null, '', hash);
    }
    container.addEventListener('input', e => {
      if (e.target.dataset.upcoming === 'search') {
        s.query = e.target.value;
        syncDirectory();
        paint();
      }
    });
    const plainClick = e => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
    container.addEventListener('click', e => {
      const card = e.target.closest(legacy ? 'a[data-legacy-id]' : 'a[data-upcoming-id]');
      if (card && plainClick(e)) {
        e.preventDefault();
        openItem(legacy ? card.dataset.legacyId : card.dataset.upcomingId, true, card);
        return;
      }
      if (e.target.closest('[data-upcoming="clear"]')) {
        s.query = '';
        node('search').value = '';
        syncDirectory();
        paint();
        node('search').focus();
        return;
      }
      if (e.target.closest('[data-upcoming="reset"]')) {
        s.query = '';
        s.category = '';
        node('search').value = '';
        syncDirectory();
        paint();
        return;
      }
      const catBtn = e.target.closest('[data-upcoming-cat]');
      if (catBtn) {
        s.category = catBtn.dataset.upcomingCat;
        syncDirectory();
        paint();
      }
    });

    modal.addEventListener('click', async event => {
      if (event.target === modal || event.target.closest('[data-cu-close]')) {
        closeModal(true, true);
        return;
      }
      if (event.target.closest('[data-cu-leave]') && plainClick(event)) {
        closeModal(false, false);
        return;
      }
      const jump = event.target.closest('[data-cu-jump]');
      if (jump) openItem(jump.dataset.cuJump, true);
      const copy = event.target.closest('[data-cu-copy]');
      if (!copy) return;
      try {
        await navigator.clipboard.writeText(location.href);
        copy.textContent = '已复制 ✓';
      } catch {
        copy.textContent = '请从地址栏复制';
      }
    });
    modal.addEventListener('cancel', event => {
      event.preventDefault();
      closeModal(true, true);
    });
    doc.addEventListener('keydown', event => {
      if (!modal.open || !location.hash.startsWith(indexHash + '/') || container.closest('[hidden]') ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing ||
          event.target?.isContentEditable || event.target?.closest?.('input, textarea, select, [role="textbox"]')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const item = neighbor(event.key === 'ArrowLeft' ? -1 : 1);
      if (item) {
        event.preventDefault();
        openItem(item.id, true);
      }
    });

    // Check both a long-lived tab and a tab restored from the background.
    let checkTimer;
    function refreshSchedule() {
      if (legacy || typeof window === 'undefined') return;
      clearTimeout(checkTimer);
      const now = Date.now();
      const next = Math.min(...items.filter(item => item.hideFrom).map(item => Date.parse(item.hideFrom)).filter(t => t > now));
      paint();
      if (s.openId && byId.get(s.openId) && !inDirectory(byId.get(s.openId))) openItem(s.openId, false);
      if (Number.isFinite(next)) checkTimer = setTimeout(refreshSchedule, Math.min(next - now + 10, 2147483647));
    }
    if (!legacy && typeof window !== 'undefined') {
      doc.addEventListener('visibilitychange', () => { if (!doc.hidden) refreshSchedule(); });
      refreshSchedule();
    }

    function navigate(id) {
      if (!id || (legacy && (Object.hasOwn(groups, id) || id === 'league'))) {
        const inDirectory = location.hash === (id ? itemHash(id) : indexHash);
        closeModal(false, inDirectory);
        if (legacy && inDirectory && id !== directoryId) {
          directoryId = id;
          s.category = groups[id] || (id === 'league' ? groups.props : '');
          s.query = id === 'league' ? '联赛' : '';
          node('search').value = s.query;
          paint();
        }
      } else if (s.openId !== id) openItem(id, false);
    }

    if (legacy || typeof window === 'undefined') paint();
    const view = { navigate };
    activeViews.set(legacy, view);
    mounted.set(container, view);
    navigate(initialId);
  }

  function library(legacy) {
    return Object.freeze({
      mount(container, id = '') { mount(container, id, legacy); },
      navigate(id = '') { activeViews.get(legacy)?.navigate(id); }
    });
  }
  globalThis.COCUpcoming = library(false);
  globalThis.COCLegacy = library(true);
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.COCUpcoming;
})();
