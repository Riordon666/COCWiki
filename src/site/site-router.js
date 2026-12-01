(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const version = new URL(document.currentScript.src).searchParams.get('v');
  const assetUrl = path => version ? path + '?v=' + encodeURIComponent(version) : path;
  globalThis.COCAssetUrl = assetUrl;
  const names = { gifts: '礼包性价比', wiki: '国服 Wiki', progress: '村庄进度' };
  const sections = {
    upgrade: { label: '升级图鉴', root: 'wiki-upgrade', summary: '建筑、兵种与装备的升级数据' },
    appearance: { label: '外观图鉴', root: 'wiki-appearance', summary: '英雄皮肤、村庄场景与其他装扮' }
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

  function readRoute() {
    const hash = location.hash.slice(1);
    const [sectionName, subpage, entry] = hash.split('/');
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
    await Promise.all(['buildings.js', 'lab.js', 'heroes.js', 'wiki-icons.js'].map(file => load('data/' + file)));
    const catalog = globalThis.COCCatalog;
    if (!catalog?.meta?.buildId || !['meta', 'buildings', 'lab', 'heroes'].every(name => catalog.loadedShards?.[name])) {
      throw new Error('国服数据分片不完整或版本不一致。请确认 data 目录来自同一次构建后刷新。');
    }
    catalog.entities.sort((a, b) => a.id - b.id);
    return catalog;
  }

  async function initialize({ module, section }) {
    if (module === 'gifts') {
      await Promise.all(['detail.css', 'forms.css', 'data.js', 'engine.js'].map(file => load('src/gifts/' + file)));
      await Promise.all(['detail.js', 'forms.js'].map(file => load('src/gifts/' + file)));
      await load('src/gifts/app.js');
      if (!globalThis.App) throw new Error('礼包模块初始化失败');
      $('trial').addEventListener('click', () => globalThis.COCForms?.openTrial());
      return;
    }

    if (section === 'appearance') {
      await Promise.all([load('data/cosmetics.js'), load('src/wiki/cosmetics.css')]);
      await load('src/wiki/cosmetics.js');
      if (!globalThis.COCCosmetics?.mount || !Array.isArray(globalThis.COCCosmeticCatalog?.items)) {
        throw new Error('外观图鉴数据未就绪');
      }
      return;
    }

    const view = module === 'wiki' ? 'src/wiki/wiki' : 'src/progress/progress-view';
    const [catalog] = await Promise.all([
      loadUpgradeCatalog(), load('src/progress/progress-engine.js'), load(view + '.css'),
      ...(module === 'wiki' ? [load('src/wiki/cosmetics.css')] : [])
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

  function showWiki({ section, id }) {
    const upgrade = section === 'upgrade';
    for (const [name, config] of Object.entries(sections)) $(config.root).hidden = name !== section;
    for (const link of document.querySelectorAll('[data-wiki-section]')) {
      if (link.dataset.wikiSection === section) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const component = upgrade ? globalThis.COCWiki : globalThis.COCCosmetics;
    const root = $(sections[section].root);
    if (mountedSections.has(section)) component.navigate(id);
    else {
      if (upgrade) component.mount(root, globalThis.COCCatalog, id);
      else component.mount(root, id);
      mountedSections.add(section);
    }
  }

  async function renderRoute() {
    const route = readRoute();
    const { hash, module, key, section } = route;
    const ticket = ++turn;
    const different = current?.key !== key;
    current = route;
    const wikiSection = sections[section];
    if (different && module !== 'gifts') {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    }
    if (module !== 'gifts' && $('side').classList.contains('open')) $('close-side').click();
    document.documentElement.dataset.module = module;
    document.title = (wikiSection?.label || names[module]) + ' · 部落冲突国服工具站';
    $('page-title').textContent = module === 'gifts' ? '部落冲突国服礼包性价比' : '部落冲突国服工具站';
    $('summary').hidden = module !== 'gifts';
    $('module-summary').hidden = module === 'gifts';
    $('module-summary').textContent = wikiSection?.summary || '村庄导出数据 · 本机计算';
    $('gift-actions').hidden = module !== 'gifts';
    const passBar = $('site-pass-bar');
    if (passBar) passBar.hidden = !(module === 'progress' || section === 'upgrade');
    const crest = $('module-crest');
    if (crest) {
      crest.hidden = module === 'gifts';
      if (wikiSection) {
        $('crest-icon').src = assetUrl(wikiSection === sections.upgrade ? 'assets/wiki/1000001.webp' : 'assets/wiki/28000001.webp');
        $('crest-title').textContent = '国服 19.100.1';
        $('crest-sub').textContent = wikiSection === sections.upgrade ? '本地离线升级库' : '全站本地图鉴';
      } else if (module === 'progress') {
        $('crest-icon').src = assetUrl('assets/wiki/res-CommonOre.webp');
        $('crest-title').textContent = '纯本机测算';
        $('crest-sub').textContent = '账号数据零上传';
      }
    }

    globalThis.COCSelect?.close?.();
    document.querySelectorAll('.module-nav a').forEach(link => {
      if (link.dataset.route === module) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const page = $(module + '-page');
    for (const name of Object.keys(names)) $(name + '-page').hidden = name !== module || !ready.has(key);
    const skip = document.querySelector('.skip-link');
    skip.href = module === 'gifts' ? '#workspace' : '#' + module;
    showStatus(ready.has(key) ? '' : '正在加载' + (wikiSection?.label || names[module]) + '…');

    try {
      await init(route);
      if (turn !== ticket) return;
      page.hidden = false;
      if (module === 'wiki') showWiki(route);
      showStatus('');
      if (different) window.scrollTo(0, 0);
      if (module === 'gifts' && (hash === 'rules' || hash === 'workspace')) {
        if (hash === 'rules') $('rules').open = true;
        requestAnimationFrame(() => $(hash).scrollIntoView());
      }
    } catch (error) {
      if (turn !== ticket) return;
      page.hidden = true;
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
      input = current.section === 'appearance'
        ? document.querySelector('#wiki-appearance [data-search]')
        : document.querySelector('#wiki-upgrade [data-wiki="search"]');
    } else if (current?.module === 'progress') {
      const res = $('pv-results');
      if (res && !res.hidden) input = $('pv-search');
    }
    if (!input) return false;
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
      if (current?.module === 'wiki' && current.section === 'appearance') {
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
  scrollFab?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  const syncScrollIndicators = () => {
    const y = window.scrollY || 0;
    scrollFab?.classList.toggle('is-visible', y > 440);
    wingTopBtn?.classList.toggle('is-scrolled', y > 220);
  };
  addEventListener('scroll', syncScrollIndicators, { passive: true });
  syncScrollIndicators();

  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (document.querySelector('dialog[open]')) return;
    if (focusActiveSearch()) e.preventDefault();
  });

  addEventListener('hashchange', renderRoute);
  renderRoute();
})();
