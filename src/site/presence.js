(() => {
  'use strict';

  const badge = document.getElementById('site-presence');
  const count = document.getElementById('presence-count');
  if (!badge || !count || !/^https?:$/.test(location.protocol) ||
      !globalThis.fetch || !globalThis.crypto?.getRandomValues || !globalThis.AbortController) return;

  const storageKey = 'coc-presence.v1';
  const interval = 25_000;
  const ttl = 75_000;
  const maxAge = 4 * 60 * 60_000;
  let session;
  let timer;
  let request;

  // Reuse an active browser ID across tabs. Never send a village tag or a route.
  function browserId() {
    const now = Date.now();
    try {
      session = JSON.parse(localStorage.getItem(storageKey)) || session;
    } catch { /* Storage disabled: keep only this page's temporary ID. */ }
    if (!session || typeof session.id !== 'string' || !/^[a-f0-9]{32}$/.test(session.id) ||
        !Number.isSafeInteger(session.start) || !Number.isSafeInteger(session.last) ||
        session.start > session.last || now < session.last ||
        now - session.start >= maxAge || now - session.last >= ttl) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      session = { id, start: now };
    }
    session.last = now;
    try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch { /* Memory only. */ }
    return session.id;
  }

  async function refresh() {
    if (request) return;
    const current = new AbortController();
    request = current;
    const timeout = setTimeout(() => current.abort(), 8_000);
    try {
      // Serialize simultaneous first visits without locking during the network request.
      const id = navigator.locks
        ? await navigator.locks.request(storageKey, { signal: current.signal }, browserId)
        : browserId();
      if (current.signal.aborted) return;
      const response = await fetch('api/presence', {
        method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error',
        cache: 'no-store', referrerPolicy: 'strict-origin', signal: current.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
      });
      if (!response.ok) throw new Error();
      const { online } = await response.json();
      if (!Number.isSafeInteger(online) || online < 1) throw new Error();
      if (current.signal.aborted) return;
      count.textContent = String(online);
      badge.hidden = false;
    } catch {
      if (request === current) badge.hidden = true;
    } finally {
      clearTimeout(timeout);
      if (request === current) request = undefined;
    }
  }

  function pause() {
    clearInterval(timer);
    timer = undefined;
    request?.abort();
    request = undefined;
    badge.hidden = true;
  }

  function resume() {
    if (document.visibilityState !== 'visible' || navigator.onLine === false) return pause();
    if (timer !== undefined) return;
    timer = setInterval(refresh, interval);
    refresh();
  }

  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  window.addEventListener('offline', pause);
  window.addEventListener('online', resume);
  resume();
})();
