(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const version = new URL(document.currentScript.src).searchParams.get('v');
  const assetUrl = path => version ? path + '?v=' + encodeURIComponent(version) : path;
  globalThis.COCAssetUrl = assetUrl;
  const names = { gifts: '礼包性价比', wiki: '国服 Wiki', progress: '村庄进度' };
  const sections = {
    upgrade: { label: '升级图鉴', root: 'wiki-upgrade', summary: '建筑、兵种与装备的升级数据' },
    appearance: { label: '外观图鉴', root: 'wiki-appearance', summary: '英雄皮肤、村庄场景与其他装扮' },
    items: { label: '道具图鉴', root: 'wiki-items', summary: '魔法物品、零食、资源与机制速查' },
    legacy: { label: '历史遗留', root: 'wiki-legacy', summary: '历代装饰原图与两服版本记录' },
    upcoming: { label: '未来前瞻', root: 'wiki-upcoming', summary: '年度路线图、双服公告与版本前瞻' }
  };
  const resources = new Map();
  const initialization = new Map();
  const ready = new Set();
  const mountedSections = new Set();
  let current;
  let turn = 0;

  function load(path) {
    if (resources.has(path)) return resources.get(path);
    const pending = new Promise((resolve, reject) => {
      const style = path.endsWith('.css');
      const el = document.createElement(style ? 'link' : 'script');
      if (style) { el.rel = 'stylesheet'; el.href = assetUrl(path); }
      else el.src = assetUrl(path);
      el.onload = resolve;
      el.onerror = () => {
        el.remove();
        resources.delete(path);
        reject(new Error('无法读取本地文件 ' + path));
      };
      document.head.append(el);
    });
    resources.set(path, pending);
    return pending;
  }

  // Keep shared links to retired previews useful without adding a history step.
  const archivedRoutes = new Map([
    ['wiki/upcoming/unconfirmed-props', 'props'],
    ['wiki/upcoming/unconfirmed-farm', 'farm'],
    ['wiki/upcoming/unconfirmed-throne', 'past'],
    ['wiki/upcoming/upcoming-league-statues', 'league']
  ]);
  function readRoute() {
    let hash = location.hash.slice(1);
    if (hash === 'wiki/upcoming/intl-193218-interface') {
      hash = 'wiki/upcoming';
      history.replaceState(null, '', '#' + hash);
    }
    if (archivedRoutes.has(hash)) {
      hash = 'wiki/legacy/' + archivedRoutes.get(hash);
      history.replaceState(null, '', '#' + hash);
    }
    const [sectionName, subpage, entry] = hash.split('/');
    if (sectionName === 'progress' && subpage === 'share') {
      return { hash, module: 'progress', key: 'progress', shareCode: entry || 'invalid' };
    }
    if (sectionName !== 'wiki') {
      const module = Object.hasOwn(names, hash) ? hash : 'gifts';
      return { hash, module, key: module };
    }
    const section = Object.hasOwn(sections, subpage) ? subpage : 'upgrade';
    let id = '';
    if (subpage === section && entry) {
      try { id = decodeURIComponent(entry); }
      catch { id = entry; }
    }
    return { hash, module: 'wiki', section, id, key: 'wiki/' + section };
  }

  async function loadUpgradeCatalog() {
    await load('data/meta.js');
    await Promise.all(['buildings.js', 'lab.js', 'heroes.js', 'wiki-icons.js', 'wiki-level-icons.js'].map(file => load('data/' + file)));
    const catalog = globalThis.COCCatalog;
    if (!catalog?.meta?.buildId || !['meta', 'buildings', 'lab', 'heroes'].every(name => catalog.loadedShards?.[name])) {
      throw new Error('国服数据分片不完整或版本不一致。请确认 data 目录来自同一次构建后刷新。');
    }
    catalog.entities.sort((a, b) => a.id - b.id);
    return catalog;
  }

  async function initialize({ module, section }) {
    if (module === 'gifts') {
      await Promise.all([load('data/upcoming.js'), ...['detail.css', 'forms.css', 'data.js', 'engine.js'].map(file => load('src/gifts/' + file))]);
      await Promise.all(['detail.js', 'forms.js'].map(file => load('src/gifts/' + file)));
      await load('src/gifts/app.js');
      if (!globalThis.App) throw new Error('礼包模块初始化失败');
      $('trial').addEventListener('click', () => globalThis.COCForms?.openTrial());
      return;
    }

    if (section === 'appearance') {
      await Promise.all([
        load('data/cosmetics.js'), load('data/cosmetics-game-ids.js'), load('src/wiki/cosmetics.css'),
        load('src/progress/progress-engine.js'), load('src/site/share-card.js'), load('src/site/share-card.css')
      ]);
      await load('src/wiki/cosmetics.js');
      if (!globalThis.COCCosmetics?.mount || !Array.isArray(globalThis.COCCosmeticCatalog?.items)) {
        throw new Error('外观图鉴数据未就绪');
      }
      return;
    }

    if (section === 'items') {
      await Promise.all([load('data/items.js'), load('src/wiki/cosmetics.css'), load('src/wiki/items.css')]);
      await load('src/wiki/items.js');
      if (!globalThis.COCItems?.mount || !Array.isArray(globalThis.COCItemsCatalog?.tables)) {
        throw new Error('道具图鉴数据未就绪');
      }
      return;
    }

    if (section === 'upcoming' || section === 'legacy') {
      await Promise.all([load('data/' + section + '.js'), load('src/wiki/cosmetics.css'), load('src/wiki/upcoming.css')]);
      await load('src/wiki/upcoming.js');
      const legacy = section === 'legacy';
      const view = legacy ? globalThis.COCLegacy : globalThis.COCUpcoming;
      const catalog = legacy ? globalThis.COCLegacyCatalog : globalThis.COCUpcomingCatalog;
      if (!view?.mount || !Array.isArray(catalog?.items)) throw new Error(sections[section].label + '数据未就绪');
      return;
    }

    const view = module === 'wiki' ? 'src/wiki/wiki' : 'src/progress/progress-view';
    const [catalog] = await Promise.all([
      loadUpgradeCatalog(), load('src/progress/progress-engine.js'), load(view + '.css'),
      ...(module === 'progress' ? [load('data/upcoming.js'), load('src/progress/queue-boost.js'), load('src/progress/village-sync.js'), load('src/progress/village-sync.css'), load('src/site/share-card.js'), load('src/site/share-card.css')] : []),
      ...(module === 'wiki' ? [load('src/wiki/cosmetics.css'), load('data/temp-troops.js'), load('data/crafted-defenses.js'), load('data/super-troops.js'), load('data/temp-extras.js'), load('data/wiki-releases.js'), load('data/upcoming.js')] : [])
    ]);
    await load(view + '.js');
    const component = module === 'wiki' ? globalThis.COCWiki : globalThis.COCVillage;
    if (!component?.mount) throw new Error('数据或视图未就绪');
    if (module === 'progress') component.mount($('progress-page'), catalog);
  }

  function init(route) {
    if (!initialization.has(route.key)) {
      const pending = initialize(route).then(() => ready.add(route.key)).catch(error => {
        initialization.delete(route.key);
        throw error;
      });
      initialization.set(route.key, pending);
    }
    return initialization.get(route.key);
  }

  function showStatus(message, failed) {
    const container = $('route-status');
    container.hidden = !message;
    container.replaceChildren();
    if (!message) return;
    container.append(document.createTextNode(message));
    if (failed) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '重新加载';
      retry.addEventListener('click', () => location.reload());
      container.append(retry);
    }
  }

  // 各图鉴共用窄屏分类入口，按钮与计数仍由各图鉴维护。
  function installDirectory(root, section) {
    const controls = root.querySelector('.cc-look-controls');
    const nav = root.querySelector('.cc-look-nav, .ci-nav, .cu-chips');
    if (!controls || !nav) return;
    const compact = matchMedia('(max-width: 767px)');
    const stickyOffset = () => {
      const style = getComputedStyle(controls);
      return style.position === 'sticky' ? (parseFloat(style.top) || 0) + controls.offsetHeight : 0;
    };
    const measure = () => {
      if (controls.offsetHeight) root.style.setProperty('--wiki-shelf', stickyOffset() + 'px');
    };
    if (globalThis.ResizeObserver) new ResizeObserver(measure).observe(controls);
    window.addEventListener('resize', measure);
    measure();

    const panel = document.createElement('div');
    panel.className = 'wiki-nav-panel';
    nav.before(panel);
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'wiki-nav-more';
    nav.id ||= 'wiki-category-' + section;
    more.setAttribute('aria-controls', nav.id);
    function expand(open) {
      panel.classList.toggle('is-open', open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? '收起' : '分类';
      more.setAttribute('aria-label', open ? '收起分类' : '展开全部分类');
    }
    panel.append(nav, more);
    expand(false);
    more.addEventListener('click', () => expand(more.getAttribute('aria-expanded') !== 'true'));
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !compact.matches || !panel.classList.contains('is-open')) return;
      expand(false);
      more.focus({ preventScroll: true });
    });
    const shortcuts = () => {
      if (!compact.matches) return;
      const buttons = [...nav.querySelectorAll(':scope > button:not([hidden])')];
      const selected = buttons.find(b => b.matches('[aria-pressed="true"], [data-current-branch]'));
      const quick = new Set([selected || buttons[0]]);
      for (const button of buttons) {
        if (quick.size < 2) quick.add(button);
        button.classList.toggle('is-quick', quick.has(button));
      }
      more.hidden = buttons.length <= 2;
      if (more.hidden) expand(false);
    };
    new MutationObserver(shortcuts).observe(nav, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden', 'data-current-branch']
    });
    compact.addEventListener('change', () => { expand(false); shortcuts(); });
    shortcuts();

    // 只在用户改动检索条件时对齐结果，浏览器返回或关闭详情时保留原滚动位置。
    function revealResults() {
      const anchor = compact.matches ? panel : root.querySelector('.cc-look-content, .ci-content, .cu-banner');
      if (!anchor?.getClientRects().length) return;
      const delta = anchor.getBoundingClientRect().top - stickyOffset() - 12;
      if (delta < -1) window.scrollBy({ top: delta, behavior: 'instant' });
    }
    root.addEventListener('input', event => {
      if (event.target.matches('input[type="search"]') && controls.contains(event.target)) revealResults();
    });
    root.addEventListener('change', event => {
      if (event.target.matches('select, input[type="checkbox"]') && controls.contains(event.target)) revealResults();
    });
    root.addEventListener('click', event => {
      const category = event.target.closest('.cc-look-nav-button, .ci-nav-btn, .cu-chip');
      if (!category) {
        if (event.target.closest('.cc-look-reset-chip, .cc-look-empty button, .cc-look-searcher button, [data-village], [data-own-filter]')) revealResults();
        return;
      }
      expand(false);
      shortcuts();
      revealResults();
      if (event.composedPath().includes(nav) && !category.isConnected) {
        nav.querySelector('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      }
    });

    if (section === 'appearance') {
      const filters = document.createElement('button');
      filters.type = 'button';
      filters.className = 'wiki-filter-toggle';
      filters.setAttribute('aria-expanded', 'false');
      filters.setAttribute('aria-controls', 'appearance-sort appearance-region appearance-images');
      controls.querySelector('[data-has-image]').id = 'appearance-images';
      controls.querySelector('.cc-look-searcher').after(filters);
      filters.addEventListener('click', () => {
        filters.setAttribute('aria-expanded', String(filters.getAttribute('aria-expanded') !== 'true'));
      });
      const display = () => {
        const count = Number(controls.querySelector('[data-sort]').value !== 'time-desc') +
          Number(Boolean(controls.querySelector('[data-region]').value)) +
          Number(controls.querySelector('[data-has-image]').checked);
        filters.classList.toggle('is-set', count > 0);
        filters.textContent = count ? '筛选 ' + count : '筛选';
      };
      controls.addEventListener('change', display);
      root.addEventListener('click', e => { if (e.target.closest('[data-reset-inline], [data-reset]')) display(); });
      display();
    }
  }

  function showWiki({ section, id }) {
    for (const [name, config] of Object.entries(sections)) $(config.root).hidden = name !== section;
    for (const link of document.querySelectorAll('[data-wiki-section]')) {
      if (link.dataset.wikiSection === section) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const components = { upgrade: globalThis.COCWiki, appearance: globalThis.COCCosmetics, items: globalThis.COCItems, upcoming: globalThis.COCUpcoming, legacy: globalThis.COCLegacy };
    const component = components[section];
    const root = $(sections[section].root);
    if (mountedSections.has(section)) component.navigate(id);
    else {
      if (section === 'upgrade') component.mount(root, globalThis.COCCatalog, id);
      else component.mount(root, id);
      const stats = root.querySelector('.cc-look-header > p');
      if (stats) {
        stats.id = 'wiki-stats-' + section;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'cc-stats-toggle';
        toggle.textContent = stats.textContent.split('·')[0].trim();
        toggle.setAttribute('aria-label', sections[section].label + '统计，' + toggle.textContent);
        toggle.setAttribute('aria-controls', stats.id);
        toggle.setAttribute('aria-expanded', 'false');
        toggle.addEventListener('click', () => {
          toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
        });
        stats.before(toggle);
      }
      installDirectory(root, section);
      mountedSections.add(section);
    }
  }

  async function renderRoute() {
    const route = readRoute();
    const { hash, module, key, section } = route;
    const ticket = ++turn;
    const different = current?.key !== key;
    if (different) {
      if (current?.module === 'progress') globalThis.COCVillageSync?.navigate('', true);
      if (current?.section === 'items') globalThis.COCItems?.navigate('');
      if (current?.section === 'appearance') globalThis.COCCosmetics?.navigate('');
      if (current?.section === 'legacy') globalThis.COCLegacy?.navigate('');
      if (current?.section === 'upcoming') globalThis.COCUpcoming?.navigate('');
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    }
    current = route;
    const wikiSection = sections[section];
    if (module !== 'gifts' && $('side').classList.contains('open')) $('close-side').click();
    document.documentElement.dataset.module = module;
    document.title = (wikiSection?.label || names[module]) + ' · 部落冲突国服工具站';
    $('page-title').textContent = '部落冲突国服工具站';
    $('summary').hidden = module !== 'gifts';
    $('module-summary').hidden = module === 'gifts';
    $('module-summary').textContent = wikiSection?.summary || '村庄进度 · 默认本机计算';
    $('gift-actions').hidden = module !== 'gifts';
    const passBar = $('site-pass-bar');
    if (passBar) passBar.hidden = !(module === 'progress' || section === 'upgrade');

    globalThis.COCSelect?.close?.();
    document.querySelectorAll('.module-nav a').forEach(link => {
      if (link.dataset.route === module) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const page = $(module + '-page');
    for (const name of Object.keys(names)) {
      const el = $(name + '-page');
      const keepWikiShell = name === 'wiki' && module === 'wiki';
      const hide = name !== module || (!ready.has(key) && !keepWikiShell);
      el.hidden = hide;
      el.inert = hide;
      if (hide) el.setAttribute('aria-hidden', 'true');
      else el.removeAttribute('aria-hidden');
    }
    if (module === 'wiki' && !ready.has(key)) {
      for (const [secName, cfg] of Object.entries(sections)) $(cfg.root).hidden = true;
      for (const link of document.querySelectorAll('[data-wiki-section]')) {
        if (link.dataset.wikiSection === section) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    }
    const skip = document.querySelector('.skip-link');
    skip.href = module === 'gifts' ? '#workspace' : '#' + module;
    showStatus(ready.has(key) ? '' : '正在加载' + (wikiSection?.label || names[module]) + '…');

    try {
      await init(route);
      if (turn !== ticket) return;
      page.hidden = false;
      page.inert = false;
      page.removeAttribute('aria-hidden');
      if (module === 'wiki') showWiki(route);
      if (module === 'progress') globalThis.COCVillageSync?.navigate(route.shareCode || '');
      showStatus('');
      if (different) window.scrollTo(0, 0);
      if (hash === 'gifts/forge') {
        history.replaceState(null, '', '#gifts');
        globalThis.App.openForge();
      }
      if (module === 'gifts' && (hash === 'rules' || hash === 'workspace')) {
        if (hash === 'rules') $('rules').open = true;
        requestAnimationFrame(() => $(hash).scrollIntoView());
      }
    } catch (error) {
      if (turn !== ticket) return;
      if (module !== 'wiki') {
        page.hidden = true;
        page.inert = true;
        page.setAttribute('aria-hidden', 'true');
      }
      showStatus(error.message || '模块加载失败', true);
    }
  }

  document.querySelector('.skip-link').addEventListener('click', e => {
    if (current?.module && current.module !== 'gifts') {
      e.preventDefault();
      $(current.module + '-page').focus();
    }
  });

  async function goModule(mod, subpage) {
    const hash = '#' + mod + (subpage ? '/' + subpage : '');
    if (location.hash !== hash) history.pushState(null, '', hash);
    await renderRoute();
  }

  function focusActiveSearch() {
    let input = null;
    if (current?.module === 'wiki') {
      const search = { upgrade: '[data-wiki="search"]', appearance: '[data-search]', items: '[data-items="search"]', upcoming: '[data-upcoming="search"]', legacy: '[data-upcoming="search"]' };
      input = $(sections[current.section].root).querySelector(search[current.section]);
    } else if (current?.module === 'progress') {
      const res = $('pv-results');
      if (res && !res.hidden) input = $('pv-search');
    }
    if (!input || !input.getClientRects().length) return false;
    const rect = input.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    input.focus({ preventScroll: true });
    input.select?.();
    return true;
  }

  document.querySelector('.coc-wing-right')?.addEventListener('click', async e => {
    const btn = e.target.closest('[data-quick]');
    if (!btn) return;
    const action = btn.dataset.quick;
    if (action === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (action === 'trial') {
      await goModule('gifts');
      globalThis.COCForms?.openTrial?.();
    } else if (action === 'wiki-search') {
      if (current?.module === 'wiki' && current.section !== 'upgrade') {
        focusActiveSearch();
        return;
      }
      await goModule('wiki', 'upgrade');
      focusActiveSearch();
    } else if (action === 'ores') {
      await goModule('progress');
      const res = $('pv-results');
      const target = res && !res.hidden ? $('pv-costs-section') : $('pv-json');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  const scrollFab = $('coc-scroll-top');
  const wingTopBtn = document.querySelector('.coc-wing-top');
  scrollFab?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }));
  const syncScrollIndicators = () => {
    const y = window.scrollY || 0;
    if (scrollFab) scrollFab.disabled = y < 4;
    wingTopBtn?.classList.toggle('is-scrolled', y > 220);
  };
  addEventListener('scroll', syncScrollIndicators, { passive: true });
  syncScrollIndicators();

  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (document.querySelector('dialog[open]')) return;
    if (focusActiveSearch()) e.preventDefault();
  });

  addEventListener('hashchange', renderRoute);
  renderRoute();
})();
