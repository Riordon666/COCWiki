(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const names = {gifts:'礼包性价比', wiki:'国服 Wiki', progress:'村庄进度'};
  const resources = new Map();
  const initialized = new Set();
  let current, turn = 0;

  function load(path) {
    if (resources.has(path)) return resources.get(path);
    const pending = new Promise((resolve, reject) => {
      const style = path.endsWith('.css');
      const el = document.createElement(style ? 'link' : 'script');
      if (style) { el.rel = 'stylesheet'; el.href = path; }
      else el.src = path;
      el.onload = resolve;
      el.onerror = () => {
        el.remove();
        resources.delete(path);
        reject(new Error('无法读取本地文件 ' + path));
      };
      document.head.append(el);
    });
    resources.set(path,pending);
    return pending;
  }

  async function init(module) {
    if (initialized.has(module)) return;
    if (module === 'gifts') {
      await Promise.all(['detail.css','forms.css','data.js','engine.js'].map(file => load('src/gifts/' + file)));
      await Promise.all(['detail.js','forms.js'].map(file => load('src/gifts/' + file)));
      await load('src/gifts/app.js');
      if (!window.App) throw new Error('礼包模块初始化失败');
      if (!initialized.has(module)) $('trial').addEventListener('click', () => COCForms.openTrial());
    } else {
      await load('data/meta.js');
      const view = module === 'wiki' ? 'src/wiki/wiki' : 'src/progress/progress-view';
      await Promise.all(['data/buildings.js','data/lab.js','data/heroes.js','data/wiki-icons.js','src/progress/progress-engine.js',view+'.css'].map(load));
      const catalog=window.COCCatalog;
      if (!catalog?.meta?.buildId || !['meta','buildings','lab','heroes'].every(name=>catalog.loadedShards?.[name])) {
        throw new Error('国服数据分片不完整或版本不一致。请确认 data 目录来自同一次构建后刷新。');
      }
      catalog.entities.sort((a,b)=>a.id-b.id);
      await load(view+'.js');
      if (!initialized.has(module)) {
        const component = module === 'wiki' ? window.COCWiki : window.COCVillage;
        if (!component?.mount || !window.COCCatalog?.meta) throw new Error('数据或视图未就绪');
        component.mount($(module+'-page'),window.COCCatalog);
      }
    }
    initialized.add(module);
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

  async function renderRoute() {
    const hash = location.hash.slice(1);
    const module = Object.hasOwn(names,hash) ? hash : 'gifts';
    const ticket = ++turn;
    const different = module !== current;
    current = module;
    if (different && module !== 'gifts') {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    }
    if (module !== 'gifts' && $('side').classList.contains('open')) $('close-side').click();
    document.documentElement.dataset.module = module;
    document.title = names[module] + ' · 部落冲突国服工具站';
    $('page-title').textContent = module === 'gifts' ? '部落冲突国服礼包性价比' : '部落冲突国服工具站';
    $('summary').hidden = module !== 'gifts';
    $('module-summary').hidden = module === 'gifts';
    $('module-summary').textContent = module === 'wiki' ? '国服升级数据与属性查询' : '村庄导出数据 · 本机计算';
    $('gift-actions').hidden = module !== 'gifts';
    const crest = $('module-crest');
    if (crest) {
      crest.hidden = module === 'gifts';
      if (module === 'wiki') {
        $('crest-icon').src = 'assets/wiki/1000001.webp';
        $('crest-title').textContent = '国服 19.100.1';
        $('crest-sub').textContent = '257 条目 · 实机图标';
      } else if (module === 'progress') {
        $('crest-icon').src = 'assets/wiki/res-CommonOre.webp';
        $('crest-title').textContent = '纯本机测算';
        $('crest-sub').textContent = '账号数据零上传';
      }
    }
    globalThis.COCSelect?.close?.();
    document.querySelectorAll('.module-nav a').forEach(link => {
      if (link.dataset.route === module) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    const page = $(module+'-page');
    for (const id of Object.keys(names)) $(id+'-page').hidden = (module !== id || !initialized.has(id));
    const skip = document.querySelector('.skip-link');
    skip.href = module === 'gifts' ? '#workspace' : '#'+module;
    if (!initialized.has(module)) showStatus('正在加载'+names[module]+'…');
    try {
      await init(module);
      if (turn !== ticket) return;
      page.hidden = false;
      showStatus('');
      if (different) window.scrollTo(0,0);
      if (module === 'gifts' && (hash === 'rules' || hash === 'workspace')) {
        if (hash === 'rules') $('rules').open = true;
        requestAnimationFrame(() => $(hash).scrollIntoView());
      }
    } catch (error) {
      if (turn === ticket) showStatus(error.message || '模块加载失败', true);
    }
  }
  document.querySelector('.skip-link').addEventListener('click', e => {
    if (current !== 'gifts') { e.preventDefault(); $(current+'-page').focus(); }
  });

  async function goModule(mod) {
    if (current !== mod) {
      location.hash = '#' + mod;
      await renderRoute();
    } else if (!initialized.has(mod)) {
      await renderRoute();
    }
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
      await goModule('wiki');
      const input = document.querySelector('#wiki-page [data-wiki="search"]');
      if (input) { input.scrollIntoView({ behavior: 'smooth', block: 'center' }); input.focus({ preventScroll: true }); }
    } else if (action === 'ores') {
      await goModule('progress');
      const res = document.getElementById('pv-results');
      const target = res && !res.hidden ? document.getElementById('pv-costs-section') : document.getElementById('pv-json');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  addEventListener('hashchange',renderRoute);
  renderRoute();
})();
