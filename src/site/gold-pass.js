(() => {
  'use strict';

  const rates = [0, 10, 15, 20];
  const key = 'coc-gold-pass.v1';
  const slider = document.getElementById('gold-pass');
  const output = document.getElementById('gold-pass-value');
  const pillButtons = typeof document.querySelectorAll === 'function'
    ? Array.from(document.querySelectorAll('[data-gold-pass-rate]'))
    : [];
  let storage;
  try { storage = window.localStorage; } catch { /* Keep the selection in memory when storage is unavailable. */ }

  function read() {
    try {
      const raw = storage?.getItem(key);
      return rates.find(rate => String(rate) === raw) ?? 0;
    } catch { return 0; }
  }

  let rate = read();
  function paint() {
    slider.value = String(rates.indexOf(rate));
    slider.setAttribute('aria-valuetext', rate ? '减免 ' + rate + '%' : '无减免');
    output.textContent = rate + '%';
    for (const btn of pillButtons) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.goldPassRate) === rate));
    }
  }

  function apply(next, save) {
    if (!rates.includes(next) || next === rate) return;
    rate = next;
    if (save) {
      try { storage?.setItem(key, String(rate)); } catch { /* The current tab can still calculate. */ }
    }
    paint();
    window.dispatchEvent(new CustomEvent('coc:gold-pass-change', { detail: rate }));
  }

  globalThis.COCGoldPass = Object.freeze({ get: () => rate, set: next => apply(next, true) });
  const selectRate = () => apply(rates[Number(slider.value)], true);
  slider.addEventListener('input', selectRate);
  slider.addEventListener('change', selectRate);
  for (const btn of pillButtons) {
    btn.addEventListener('click', () => apply(Number(btn.dataset.goldPassRate), true));
  }
  window.addEventListener('storage', event => {
    if (event.storageArea === storage && (event.key === key || event.key === null)) apply(read(), false);
  });
  paint();
})();
