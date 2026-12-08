(() => {
  'use strict';

  const mounted = new WeakMap();
  const assetUrl = globalThis.COCAssetUrl ?? (path => path);

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function norm(value) {
    return String(value ?? '').normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
  }

  function mount(container) {
    if (mounted.has(container)) return;
    const catalog = globalThis.COCUpcomingCatalog || { items: [] };
    const items = Array.isArray(catalog.items) ? catalog.items : [];
    const categories = catalog.categories?.length
      ? catalog.categories
      : Array.from(new Set(items.map(item => item.category).filter(Boolean)));
    const s = { category: '', query: '' };

    const searchIndex = new Map(items.map(item => [
      item.id,
      norm([
        item.title, item.english, item.category, item.status, item.versionHint,
        item.summary, catalog.cnEventSchedules?.[item.cnScheduleFor]?.expectedStart, ...(item.facts || []).flat(), ...(item.bullets || [])
      ].join(' '))
    ]));

    container.innerHTML =
      '<section class="cu-upcoming cc-look">' +
        '<header class="cc-look-header cu-header">' +
          '<h2>未来前瞻</h2>' +
          '<p>' + items.length + ' 项追踪 <span aria-hidden="true">·</span> ' + escape(catalog.clientBase || '拆包与预埋情报') +
          (catalog.asOf ? ' <span aria-hidden="true">·</span> 更新于 ' + escape(catalog.asOf) : '') + '</p>' +
        '</header>' +
        '<div class="cu-banner" role="note">' +
          '<span class="cu-banner-tag">前瞻说明</span>' +
          '<p>' + escape(catalog.disclaimer || '以下为尚未正式实装或尚未开放获取的前瞻情报，不计入常驻图鉴与村庄进度。') + '</p>' +
        '</div>' +
        '<div class="cc-look-controls cu-controls">' +
          '<div class="cc-look-searcher" role="search">' +
            '<svg class="cc-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input data-upcoming="search" type="search" aria-label="搜索前瞻情报" placeholder="搜索矿石、暴雪战斧、精工防御、狂角公羊…" autocomplete="off">' +
            '<kbd class="cc-search-kbd" aria-hidden="true">/</kbd>' +
            '<button type="button" data-upcoming="clear" aria-label="清空搜索" hidden><svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg></button>' +
          '</div>' +
          '<div class="cu-chips" data-upcoming="cats" role="group" aria-label="前瞻分类筛选"></div>' +
          '<div class="cu-meta"><button type="button" class="cc-look-reset-chip" data-upcoming="reset" hidden>重置筛选</button><span data-upcoming="count" aria-live="polite"></span></div>' +
        '</div>' +
        '<div class="cu-grid" data-upcoming="list" aria-label="未来前瞻条目"></div>' +
      '</section>';

    const node = key => container.querySelector('[data-upcoming="' + key + '"]');

    function renderMedia(item) {
      if (item.art) {
        return '<div class="cu-thumb"><img src="' + escape(assetUrl(item.art)) + '" alt="' + escape(item.title) + '" loading="lazy" decoding="async"></div>';
      }
      return '<div class="cu-thumb is-placeholder" aria-hidden="true"><b>' + escape(item.artBadge || '待定') + '</b>' +
        (item.artSub ? '<small>' + escape(item.artSub) + '</small>' : '') + '</div>';
    }

    function renderCard(item) {
      const tone = item.statusTone || 'datamine';
      const cnEvent = catalog.cnEventSchedules?.[item.cnScheduleFor];
      const status = cnEvent ? '国服预计 ' + cnEvent.expectedStart + ' 开启' : item.status;
      const factsHtml = (item.facts || []).length
        ? '<dl class="cu-facts">' + item.facts.map(([k, v]) =>
            '<div><dt>' + escape(k) + '</dt><dd>' + escape(v) + '</dd></div>'
          ).join('') + '</dl>'
        : '';
      const bulletsHtml = (item.bullets || []).length
        ? '<ul class="cu-bullets">' + item.bullets.map(b => '<li>' + escape(b) + '</li>').join('') + '</ul>'
        : '';
      const links = [];
      if (cnEvent) links.push('<a class="cu-jump" href="' + escape(cnEvent.noticeUrl) + '" target="_blank" rel="noopener noreferrer">国服延期公告</a>');
      if (item.linkHash) links.push('<a class="cu-jump" href="' + escape(item.linkHash) + '">' + escape(item.linkLabel || '查看关联条目') + ' →</a>');
      const linkHtml = links.length ? '<div class="cu-card-foot">' + links.join('') + '</div>' : '';
      return '<article class="cu-card is-tone-' + escape(tone) + '" data-upcoming-id="' + escape(item.id) + '">' +
        '<div class="cu-card-head">' +
          renderMedia(item) +
          '<div class="cu-head-copy">' +
            '<div class="cu-pills">' +
              '<span class="cu-status is-' + escape(tone) + '">' + escape(status) + '</span>' +
              '<span class="cu-cat">' + escape(item.category) + '</span>' +
            '</div>' +
            '<h3>' + escape(item.title) + '</h3>' +
            (item.english ? '<p class="cu-en" lang="en">' + escape(item.english) + '</p>' : '') +
            (item.versionHint ? '<p class="cu-ver">' + escape(item.versionHint) + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<p class="cu-summary">' + escape(item.summary) + '</p>' +
        factsHtml +
        bulletsHtml +
        linkHtml +
      '</article>';
    }

    function paint() {
      const terms = norm(s.query).split(/\s+/).filter(Boolean);
      const searched = terms.length
        ? items.filter(item => terms.every(t => searchIndex.get(item.id).includes(t)))
        : items;
      const counts = new Map();
      for (const item of searched) counts.set(item.category, (counts.get(item.category) || 0) + 1);
      const chip = (val, label, count) =>
        '<button type="button" class="cu-chip" data-upcoming-cat="' + escape(val) + '" aria-pressed="' + (s.category === val) + '">' +
        '<span>' + escape(label) + '</span><em>' + count + '</em></button>';
      node('cats').innerHTML = chip('', '全部前瞻', searched.length) +
        categories.map(cat => chip(cat, cat, counts.get(cat) || 0)).join('');

      const visible = s.category ? searched.filter(item => item.category === s.category) : searched;
      node('count').textContent = '共 ' + visible.length + ' 项';
      node('clear').hidden = !s.query;
      node('reset').hidden = !(s.query || s.category);
      if (!visible.length) {
        node('list').innerHTML = '<div class="cc-look-empty"><p>未找到匹配的前瞻条目，可更换关键词或重置筛选。</p>' +
          '<button type="button" data-upcoming="reset">清除筛选</button></div>';
        return;
      }
      node('list').innerHTML = visible.map(renderCard).join('');
    }

    container.addEventListener('input', e => {
      if (e.target.dataset.upcoming === 'search') {
        s.query = e.target.value;
        paint();
      }
    });
    container.addEventListener('click', e => {
      if (e.target.closest('[data-upcoming="clear"]')) {
        s.query = '';
        node('search').value = '';
        paint();
        node('search').focus();
        return;
      }
      if (e.target.closest('[data-upcoming="reset"]')) {
        s.query = '';
        s.category = '';
        node('search').value = '';
        paint();
        return;
      }
      const catBtn = e.target.closest('[data-upcoming-cat]');
      if (catBtn) {
        s.category = catBtn.dataset.upcomingCat;
        paint();
      }
    });

    paint();
    mounted.set(container, true);
  }

  const api = Object.freeze({ mount, navigate() {} });
  globalThis.COCUpcoming = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
