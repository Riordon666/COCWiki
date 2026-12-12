/* Cross-device progress. Reading, publishing and managing are explicit capabilities. */
(() => {
  'use strict';
  const prefix = 'coc-sync.v1.';
  const fallback = new Map();
  const tagOf = village => String(village?.tag || '').trim().toUpperCase();
  const time = ms => new Date(ms).toLocaleString('zh-CN', { hour12: false });
  let routeToShare;
  function normalize(input) {
    let value = String(input || '').trim();
    if (/^https?:\/\//i.test(value)) {
      const link = new URL(value);
      if (link.origin !== location.origin) throw new Error('请输入本站的进度链接。');
      value = link.hash;
    }
    if (value.startsWith('#progress/share/')) value = value.slice(16);
    const code = value.normalize('NFKC').replace(/[\s·—–-]/gu, '').toUpperCase();
    if (!/^(T[2-9A-HJKMNP-Z]{12}|S[2-9A-HJKMNP-Z]{16})$/.test(code)) throw new Error('请完整输入 T 开头的临时码或 S 开头的长期码。');
    return code[0] + '-' + code.slice(1).match(/.{4}/g).join('-');
  }
  function records() {
    const result = new Map();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        try { const r = JSON.parse(localStorage.getItem(key)); if (r && normalize(r.code) === key.slice(prefix.length)) result.set(r.code, r); }
        catch { /* Ignore malformed local entries. */ }
      }
    } catch { /* Session-only fallback for restricted browsers. */ }
    for (const [code, r] of fallback) { if (r) result.set(code, r); else result.delete(code); }
    return [...result.values()].filter(r => !r.expiresAt || r.expiresAt > Date.now());
  }
  function keep(record) {
    try { localStorage.setItem(prefix + record.code, JSON.stringify(record)); fallback.delete(record.code); return true; }
    catch { fallback.set(record.code, record); return false; }
  }
  function forget(code) {
    try { localStorage.removeItem(prefix + code); fallback.delete(code); return true; }
    catch { fallback.set(code, null); return false; }
  }
  function linkFor(code) {
    const url = new URL(location.pathname, location.origin);
    url.hash = 'progress/share/' + code;
    return url.href;
  }
  async function api(payload) {
    if (!/^https?:$/.test(location.protocol)) throw new Error('跨设备进度需要在线使用，请打开正式站的村庄进度页。');
    let response;
    try {
      response = await fetch(new URL('api/village-sync', document.baseURI), {
        method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: globalThis.AbortSignal?.timeout?.(18000)
      });
    } catch { throw new Error('无法连接同步服务，请检查网络后重试。'); }
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('此站点尚未启用进度同步服务。');
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || '暂时无法访问进度。'), { status: response.status });
    return data;
  }
  function button(label, action, primary = false) {
    const el = document.createElement('button');
    el.type = 'button'; el.textContent = label;
    el.className = primary ? 'clash-btn' : 'pv-btn';
    el.addEventListener('click', action);
    return el;
  }
  function mount(root, opts) {
    const pick = selector => root.querySelector(selector);
    const share = pick('[data-do="sync-create"]'), openRead = pick('[data-do="sync-read"]');
    const shortcuts = pick('[data-do="sync-saved"]'), banner = pick('#pv-sync-preview');
    const manage = pick('[data-do="sync-manage"]'), syncState = pick('#pv-sync-state');
    const dialog = document.createElement('dialog');
    dialog.className = 'vs-dialog';
    dialog.setAttribute('aria-labelledby', 'vs-title');
    dialog.innerHTML =
      '<header><h3 id="vs-title">跨设备进度</h3><button type="button" class="vs-close" aria-label="关闭">×</button></header>' +
      '<nav class="vs-tabs" aria-label="进度操作"><button type="button" data-pane="create">分享进度</button><button type="button" data-pane="read">用码导入</button><button type="button" data-pane="saved">我的同步码</button></nav>' +
      '<div class="vs-body"></div><p class="vs-status" role="status" aria-live="polite"></p>';
    root.append(dialog);
    const body = dialog.querySelector('.vs-body'), status = dialog.querySelector('.vs-status');
    const text = (msg, error = false) => { status.textContent = msg; status.classList.toggle('is-error', error); };
    let pane = '', view = null, timer = 0, requestId = 0, scene = 0, route = '';
    const pairedFor = (tag, list = records()) => list.filter(r => r.paired && !r.expiresAt && r.tag === tag);
    function updateButtons() {
      const village = opts.current(), saved = records();
      const paired = saved.filter(r => r.paired && !r.expiresAt);
      const linked = village ? pairedFor(tagOf(village), paired).length : 0;
      share.disabled = !village;
      manage.hidden = !saved.length;
      shortcuts.hidden = !paired.length;
      syncState.hidden = !paired.length;
      syncState.classList.remove('is-error');
      const count = new Set(paired.map(r => r.tag)).size;
      syncState.textContent = !paired.length ? '' : (linked && count === 1
        ? '当前村庄已绑定 ' + linked + ' 个长期码，导入新快照会自动上传。'
        : '本机有 ' + count + ' 个村庄已开启长期同步，导入匹配的村庄会自动上传。') + '可在「我的同步码」关闭。';
    }
    function detach() {
      requestId++; clearTimeout(timer); view = null; banner.hidden = true; banner.replaceChildren();
    }
    function clearLink() {
      if (location.hash.startsWith('#progress/share/')) history.replaceState(history.state, '', location.pathname + location.search + '#progress');
      route = '';
    }
    function leave(message) {
      const showing = !!view; detach(); clearLink();
      if (showing) opts.restore(message);
      updateButtons();
    }
    function covered(label) {
      opts.cover(label); view = { code: '', deadline: 0 }; banner.hidden = false;
      const note = document.createElement('span'); note.textContent = label;
      banner.replaceChildren(note, button('返回我的村庄', () => leave('已返回本机进度。')));
    }
    function expire() {
      if (view?.deadline && Date.now() >= view.deadline) covered('临时分享已到期。');
    }
    document.addEventListener('visibilitychange', expire);
    window.addEventListener('pageshow', expire);

    function close() { if (dialog.open) dialog.close(); }
    dialog.querySelector('.vs-close').addEventListener('click', close);
    dialog.addEventListener('close', () => { if (dialog.open) return; scene++; body.replaceChildren(); text(''); });
    function open(which) {
      if (!dialog.open) dialog.showModal();
      draw(which);
    }
    function draw(which) {
      pane = which; scene++; text(''); body.replaceChildren();
      for (const tab of dialog.querySelectorAll('[data-pane]')) {
        tab.setAttribute('aria-pressed', String(tab.dataset.pane === which));
        tab.disabled = tab.dataset.pane === 'create' && !opts.current();
      }
      if (location.protocol === 'file:' && which !== 'saved') {
        const hint = document.createElement('p');
        hint.className = 'vs-disclosure';
        hint.textContent = '本地文件仅支持本机计算。';
        const online = document.createElement('a');
        online.href = 'https://coc.riordon.xyz/#progress';
        online.textContent = '前往在线版使用跨设备同步';
        online.rel = 'noreferrer noopener';
        online.target = '_blank';
        hint.append(online);
        body.append(hint);
        return;
      }
      if (which === 'create') createForm();
      if (which === 'read') readForm();
      if (which === 'saved') savedList();
    }
    for (const tab of dialog.querySelectorAll('[data-pane]')) tab.addEventListener('click', () => draw(tab.dataset.pane));
    share.addEventListener('click', () => open('create'));
    openRead.addEventListener('click', () => open('read'));
    manage.addEventListener('click', () => open('saved'));
    shortcuts.addEventListener('click', () => {
      const all = records().filter(r => r.paired && !r.expiresAt);
      const mine = all.filter(r => r.tag === tagOf(opts.current()));
      const candidates = mine.length ? mine : all;
      // 在另一个村庄中操作时，先让用户选择要取回的村庄。
      if (candidates.length === 1 && (!opts.current() || mine.length)) load(candidates[0].code);
      else open('saved');
    });
    window.addEventListener('storage', e => {
      if (!e.key || e.key.startsWith(prefix)) { updateButtons(); if (dialog.open && pane === 'saved') draw('saved'); }
    });

    async function copy(value, el) {
      try { await navigator.clipboard.writeText(value); text('已复制。'); }
      catch {
        const field = document.createElement('textarea'); field.className = 'vs-copy-field'; field.readOnly = true; field.value = value;
        field.setAttribute('aria-label', '手动复制内容'); el.after(field); field.focus(); field.select();
        text('请选择已高亮的内容并复制。');
      }
    }
    function controls(r, box) {
      const copyCode = button('复制码', () => copy(r.code, copyCode));
      const copyLink = button('复制链接', () => copy(linkFor(r.code), copyLink));
      box.append(copyCode, copyLink);
    }
    function result(r, durable) {
      body.replaceChildren();
      const title = document.createElement('h4'); title.textContent = r.expiresAt ? '临时分享已就绪' : '长期同步已开启';
      const code = document.createElement('output'); code.className = 'vs-code'; code.textContent = r.code;
      const desc = document.createElement('p'); desc.textContent = r.expiresAt
        ? '可只读查看，到 ' + time(r.expiresAt) + ' 失效。'
        : '请只发给自己的设备。持有长期码或链接的人可以查看，并在绑定后更新这个村庄。';
      const actions = document.createElement('div'); actions.className = 'vs-buttons'; controls(r, actions);
      body.append(title, code, desc, actions);
      if (r.owner) {
        const backup = button('备份管理凭证', () => copy(r.code + '/' + r.owner, backup));
        actions.append(backup);
      }
      if (!durable) text('浏览器未允许本机保存，请在关闭前复制码和管理凭证。');
    }
    function createForm() {
      const village = opts.current();
      if (!village) { text('先导入自己的村庄进度。'); return; }
      body.innerHTML = '<form><p class="vs-caption"></p><fieldset><legend>在服务器上保留多久</legend><div class="vs-choices">' +
        [1, 3, 5, 'long'].map((v, i) => '<label><input type="radio" name="keep" value="' + v + '"' + (i === 0 ? ' checked' : '') + '><span>' + (v === 'long' ? '长期' : v + ' 小时') + '</span></label>').join('') +
        '</div></fieldset><p class="vs-disclosure"></p><button type="submit" class="clash-btn">同意上传并生成码</button></form>';
      body.querySelector('.vs-caption').textContent = '当前村庄 ' + (village.tag || '（无标签）') +
        (village.timestamp ? ' · 导出于 ' + time(village.timestamp * 1000) : '');
      const form = body.querySelector('form'), submit = form.querySelector('[type=submit]');
      const explain = () => {
        const long = form.elements.keep.value === 'long';
        body.querySelector('.vs-disclosure').textContent = long
          ? '完整村庄 JSON（含标签、升级和外观）会保存在本站服务器，直到你撤销。本机再次导入同一村庄时会自动上传。持有长期码或链接的人可以查看和更新进度，请只在自己的设备间使用。'
          : '将本次完整村庄 JSON（含标签、升级和外观）上传到本站。拿到临时码或链接的人可只读查看。到期后自动清理，也可在「我的同步码」提前撤销。';
      };
      form.addEventListener('change', explain); explain();
      form.addEventListener('submit', async e => {
        e.preventDefault(); if (submit.disabled) return;
        const duration = form.elements.keep.value === 'long' ? 'long' : Number(form.elements.keep.value);
        const current = opts.current();
        if (current !== village) { draw('create'); text('当前村庄已变更，请重新确认。'); return; }
        if (duration === 'long') {
          const [linked] = pairedFor(tagOf(village));
          if (linked) {
            const generation = scene;
            submit.disabled = true;
            try {
              await api({ action: 'update', code: linked.code, consent: true, village });
              if (generation === scene && dialog.open) result(linked, !fallback.has(linked.code));
            } catch (err) {
              if (err.status === 404) forget(linked.code);
              if (generation === scene) text(err.message, true);
            } finally { submit.disabled = false; updateButtons(); }
            return;
          }
        }
        const step = scene;
        submit.disabled = true; text('正在生成…');
        try {
          const data = await api({ action: 'create', duration, consent: true, village });
          const r = { ...data, tag: tagOf(village), paired: duration === 'long' };
          const durable = keep(r); updateButtons();
          if (step === scene && dialog.open) {
            text(''); result(r, durable);
            try { await navigator.clipboard.writeText(r.code); if (durable && step === scene) text('已复制，可在另一台设备输入。'); } catch { /* Keep the selectable code and explicit copy button. */ }
          }
          else opts.notice('分享已生成，可在「我的同步码」中查看。');
        } catch (err) { if (step === scene) text(err.message, true); }
        finally { submit.disabled = false; }
      });
    }
    function readForm() {
      body.innerHTML = '<form><label class="vs-label" for="vs-input">分享码或本站进度链接</label>' +
        '<input id="vs-input" placeholder="输入 T / S 开头的码或粘贴链接" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="500" required>' +
        '<p>临时码可只读查看。长期码由你选择是否记在这台设备。</p><button type="submit" class="clash-btn">查看进度</button></form>';
      const form = body.querySelector('form'), input = body.querySelector('input');
      input.focus();
      form.addEventListener('submit', e => { e.preventDefault(); load(input.value, true); });
    }
    function activate(village, info) {
      detach(); clearLink(); opts.use(village, info); updateButtons(); close();
    }
    function preview(data, code, newerLocal = false) {
      const village = data.village, expiresAt = data.expiresAt;
      const deadline = expiresAt ? Date.now() + Math.max(0, expiresAt - data.serverNow) : 0;
      if (deadline && deadline <= Date.now()) throw new Error('临时分享已到期。');
      // 新快照成功解析后才撤掉上一份临时预览的失效计时器。
      opts.preview(village);
      clearTimeout(timer);
      view = { code, deadline }; banner.replaceChildren(); banner.hidden = false;
      const note = document.createElement('span');
      note.textContent = expiresAt ? '只读分享 · 到 ' + time(expiresAt) + ' 结束' : '长期进度预览 · 绑定后可在本机同步此村庄';
      const buttons = document.createElement('div'); buttons.className = 'vs-buttons';
      banner.append(note, buttons);
      if (newerLocal) note.textContent = '本机有较新的进度，当前只读预览服务器上的旧快照。';
      if (!expiresAt && !newerLocal) buttons.append(button('记住并启用同步', () => {
        const localAhead = globalThis.COCVillageStore?.hasNewerSnapshot(village);
        const permitted = window.confirm((localAhead ? '本机快照更新，将保留本机进度。' : '') +
          '允许本机保存此长期码？以后在村庄页导入同一村庄的新快照时，会上传并替换服务器上的旧快照。');
        if (!permitted) return;
        const existing = records().find(r => r.code === code);
        const durable = keep({ ...existing, code, tag: tagOf(village), expiresAt: 0, paired: true });
        if (localAhead) {
          leave(durable ? '已启用长期同步，已保留较新的本机进度。' : '仅本次会话启用同步，已保留较新的本机进度。');
          return;
        }
        activate(village, durable ? '长期码已记在本机。可随时点「同步进度」获取最新快照。' : '本次会话已绑定。浏览器限制了长期码的本机保存。');
      }, true));
      buttons.append(button('退出预览', () => leave('已退出跨设备预览。')));
      if (expiresAt) { timer = setTimeout(expire, Math.max(1, deadline - Date.now()) + 20); expire(); }
    }
    async function load(input, fromDialog = false) {
      let code;
      try { code = normalize(input); }
      catch (err) { if (fromDialog) text(err.message, true); else if (route) covered(err.message); else opts.notice(err.message, true); return; }
      const token = ++requestId, step = scene;
      if (fromDialog) text('正在读取进度…'); else if (!route) opts.notice('正在读取分享进度…');
      try {
        const data = await api({ action: 'read', code });
        if (token !== requestId || (fromDialog && (step !== scene || !dialog.open))) return;
        const linked = !data.expiresAt && records().some(r => r.code === code && r.paired);
        const newerLocal = linked && globalThis.COCVillageStore?.hasNewerSnapshot(data.village);
        if (linked && !newerLocal) activate(data.village, '已取回服务器最新的游戏快照。');
        else {
          preview(data, code, newerLocal);
          if (fromDialog) clearLink();
          close();
        }
      } catch (err) {
        if (token !== requestId || (fromDialog && step !== scene)) return;
        if (err.status === 404) forget(code);
        updateButtons();
        if (fromDialog) text(err.message, true); else if (route) covered(err.message); else opts.notice(err.message, true);
      }
    }
    function savedList() {
      const list = records();
      if (!list.length) { const p = document.createElement('p'); p.textContent = '这台设备还没有保存任何同步码。'; body.append(p); }
      for (const r of list) {
        const row = document.createElement('section'); row.className = 'vs-record';
        const title = document.createElement('strong'); title.textContent = (r.expiresAt ? '临时分享' : '长期同步') + ' · ' + (r.tag || '当前村庄');
        const code = document.createElement('code'); code.textContent = r.code;
        const note = document.createElement('small'); note.textContent = r.expiresAt ? time(r.expiresAt) + ' 到期' : (r.paired ? '本机已绑定' : '本机同步已关闭');
        const actions = document.createElement('div'); actions.className = 'vs-buttons';
        row.append(title, code, note, actions); body.append(row);
        actions.append(button(r.expiresAt ? '查看' : '同步进度', () => load(r.code, true), !r.expiresAt));
        controls(r, actions);
        if (r.paired) actions.append(button('关闭本机同步', () => {
          const durable = r.owner ? keep({ ...r, paired: false }) : forget(r.code);
          const remaining = pairedFor(r.tag).length;
          draw('saved'); updateButtons();
          text((durable ? '本机已停止向此码自动上传。' : '仅当前页面关闭成功，刷新后请复查绑定。') +
            (remaining ? '此村庄仍有 ' + remaining + ' 个长期码会自动上传。' : ''), !durable);
        }));
        if (r.owner) {
          const backup = button('备份管理凭证', () => copy(r.code + '/' + r.owner, backup));
          actions.append(backup, button('撤销并删除', async () => {
            if (!window.confirm('撤销这个码并删除服务器上对应的村庄快照？其他设备将无法再用它读取或更新。')) return;
            try { await api({ action: 'remove', code: r.code, owner: r.owner }); }
            catch (err) { if (err.status !== 404) { text(err.message, true); return; } }
            forget(r.code); if (view?.code === r.code) leave('已撤销分享。');
            draw('saved'); updateButtons(); text('分享已撤销。');
          }));
        }
      }
      const more = document.createElement('details'); more.className = 'vs-recovery';
      more.innerHTML = '<summary>使用备份的管理凭证</summary><form><label class="vs-label">管理凭证<input type="password" autocomplete="off" required maxlength="160"></label><button type="submit" class="pv-btn">恢复撤销权限</button></form>';
      body.append(more);
      more.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        try {
          const [raw, owner] = more.querySelector('input').value.trim().split('/');
          const code = normalize(raw), info = await api({ action: 'manage', code, owner });
          const existing = records().find(r => r.code === code);
          const durable = keep({ ...existing, code, owner, expiresAt: info.expiresAt, tag: String(info.tag || '').toUpperCase(), paired: existing?.paired || false });
          draw('saved'); updateButtons(); text(durable ? '本机已恢复撤销权限。' : '本次会话已恢复撤销权限。');
        } catch (err) { text(err.message, true); }
      });
    }
    async function publish(village) {
      const tag = tagOf(village);
      const matches = pairedFor(tag);
      if (!matches.length) return;
      let error = '';
      syncState.textContent = '本机计算完成，正在同步这份村庄快照…';
      for (const r of matches) {
        // 等待上一个请求时，用户可能已在任一标签页解除其余绑定或切换村庄。
        if (opts.current() !== village) return;
        if (!pairedFor(tag).some(active => active.code === r.code)) continue;
        try { await api({ action: 'update', code: r.code, consent: true, village }); }
        catch (err) {
          if (err.status === 404) forget(r.code);
          error = '本机已载入，长期同步未完成。' + err.message;
        }
      }
      if (opts.current() !== village) return;
      updateButtons();
      if (error) {
        syncState.hidden = false;
        syncState.classList.add('is-error');
        syncState.textContent = error;
      } else if (pairedFor(tag).some(r => matches.some(m => m.code === r.code))) {
        syncState.textContent = '本次导入已同步。' + syncState.textContent;
      }
    }
    routeToShare = (input, leaving) => {
      if (!leaving && route === input) return;
      close();
      const showing = !!view; detach(); route = input;
      if (input) { covered('正在读取分享进度…'); load(input); }
      else if (showing) opts.restore('已退出跨设备预览。');
    };
    updateButtons();
    return { detach, publish, updateButtons };
  }
  globalThis.COCVillageSync = Object.freeze({ mount, navigate: (code, leaving) => routeToShare?.(code, leaving) });
})();
