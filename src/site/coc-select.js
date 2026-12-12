/* Clash of Clans Custom Tactical Select — zero-dependency progressive enhancement for all <select> elements */
(() => {
  'use strict';

  const registry = new WeakMap();
  const observedSelects = new WeakSet();
  let uidCounter = 0;
  let active = null; // { select, trigger, menu, options, focusIndex }

  const chevronSVG =
    '<svg class="coc-dd-chevron" viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">' +
      '<path d="M5.25 7.75 10 12.5l4.75-4.75" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  const checkSVG =
    '<svg class="coc-dd-check" viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">' +
      '<path d="M4.5 10.5 8.2 14.2 15.8 6.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  const lockSVG =
    '<svg class="coc-dd-lock" viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">' +
      '<rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M5.4 7.2V5.3a2.6 2.6 0 1 1 5.2 0v1.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
    '</svg>';

  function getSelectedOption(select) {
    if (!select.options || !select.options.length) return null;
    if (select.selectedIndex >= 0 && select.options[select.selectedIndex]) {
      return select.options[select.selectedIndex];
    }
    return select.options[0];
  }

  function computeLabel(select) {
    const explicit = select.getAttribute('aria-label');
    if (explicit) return explicit;
    if (select.id) {
      const ext = document.querySelector('label[for="' + CSS.escape(select.id) + '"]');
      if (ext) return ext.textContent.trim();
    }
    const parentLabel = select.closest('label');
    if (parentLabel) {
      const span = parentLabel.querySelector(':scope > span');
      if (span) return span.textContent.trim();
    }
    return '下拉选择';
  }

  function syncTrigger(select) {
    const entry = registry.get(select);
    if (!entry) return;
    const { trigger, labelEl } = entry;
    const opt = getSelectedOption(select);
    const text = opt ? opt.textContent.trim() : '';
    labelEl.textContent = opt?.dataset.caption || text || '请选择';
    trigger.title = text;
    const isDisabled = select.disabled || !select.options.length;
    trigger.disabled = isDisabled;
    trigger.classList.toggle('is-disabled', isDisabled);
    trigger.classList.toggle('is-placeholder', Boolean(opt && opt.value === ''));
    trigger.classList.toggle('is-dark', Boolean(select.closest('.pv-banner')));
    trigger.hidden = select.hidden;
    if (isDisabled && active?.select === select) closeMenu(false);
    if (active?.select === select) renderMenuOptions();
  }

  function closeMenu(returnFocus = false) {
    if (!active) return;
    const { trigger, menu } = active;
    active = null;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.remove('is-open');
    menu.remove();
    if (returnFocus && trigger.isConnected && !trigger.disabled) {
      trigger.focus({ preventScroll: true });
    }
  }

  function positionMenu() {
    if (!active) return;
    const { trigger, menu } = active;
    if (!trigger.isConnected) { closeMenu(false); return; }
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.bottom < -4 || rect.top > vh + 4) { closeMenu(false); return; }
    const margin = 10;
    const gap = 6;
    const minW = Math.min(vw - margin * 2, Math.max(rect.width, 152));
    const maxW = Math.min(360, vw - margin * 2);

    menu.style.minWidth = Math.round(minW) + 'px';
    menu.style.maxWidth = Math.round(maxW) + 'px';

    const menuRect = menu.getBoundingClientRect();
    const naturalHeight = Math.min(menu.scrollHeight + 12, 300);
    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUp = spaceBelow < Math.min(naturalHeight, 180) && spaceAbove > spaceBelow;

    const maxH = Math.max(110, Math.min(300, openUp ? spaceAbove : spaceBelow));
    menu.style.maxHeight = Math.round(maxH) + 'px';
    menu.classList.toggle('is-up', openUp);

    const renderedH = Math.min(menu.scrollHeight + 4, maxH);
    const top = openUp
      ? Math.max(margin, rect.top - gap - renderedH)
      : Math.min(vh - margin - renderedH, rect.bottom + gap);

    const width = Math.max(menuRect.width, minW);
    let left = rect.left;
    if (left + width > vw - margin) left = vw - margin - width;
    if (left < margin) left = margin;

    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';
  }

  function setFocusIndex(idx) {
    if (!active) return;
    const { options, menu } = active;
    if (!options.length) return;
    const prev = menu.querySelector('.coc-dd-opt.is-focused');
    if (prev) prev.classList.remove('is-focused');
    active.focusIndex = idx;
    const target = options[idx];
    if (target) {
      target.classList.add('is-focused');
      target.scrollIntoView({ block: 'nearest' });
    }
  }

  function findNextEnabled(start, delta) {
    if (!active) return -1;
    const { options } = active;
    const len = options.length;
    if (!len) return -1;
    let i = start;
    for (let step = 0; step < len; step++) {
      i = (i + delta + len) % len;
      if (!options[i].disabled) return i;
    }
    return -1;
  }

  function captureLocator(select) {
    if (select.id) return { scope: document, selector: '#' + CSS.escape(select.id) };
    const scopeEl = select.closest('dialog, #compare-body, #detail-body, #settings-body, #wiki-page, #progress-page, #gifts-page') || document;
    const itemWrap = select.closest('[data-index]');
    const prefix = itemWrap ? '[data-index="' + CSS.escape(itemWrap.getAttribute('data-index')) + '"] ' : '';
    for (const attr of ['data-cmp', 'data-wiki', 'data-field', 'name']) {
      const val = select.getAttribute(attr);
      if (val != null) {
        return { scope: scopeEl, selector: prefix + 'select[' + attr + '="' + CSS.escape(val) + '"]' };
      }
    }
    const aria = select.getAttribute('aria-label');
    if (aria) return { scope: scopeEl, selector: prefix + 'select[aria-label="' + CSS.escape(aria) + '"]' };
    return null;
  }

  function restoreFocusAfterRedraw(locator) {
    if (!locator) return;
    const root = locator.scope === document || locator.scope?.isConnected ? locator.scope : document;
    scan(root);
    const replacement = root.querySelector(locator.selector);
    if (!replacement) return;
    const nextTrigger = registry.get(replacement)?.trigger;
    if (nextTrigger && nextTrigger.isConnected && !nextTrigger.disabled) {
      nextTrigger.focus({ preventScroll: true });
    }
  }

  function commitSelection(index) {
    if (!active) return;
    const { select, trigger } = active;
    const opt = select.options[index];
    if (!opt || opt.disabled) return;
    const locator = captureLocator(select);
    const changed = select.selectedIndex !== index || select.value !== opt.value;
    closeMenu(false);
    select.selectedIndex = index;
    select.value = opt.value;
    syncTrigger(select);
    if (changed) {
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (trigger.isConnected && !trigger.disabled) {
      trigger.focus({ preventScroll: true });
    } else {
      restoreFocusAfterRedraw(locator);
    }
  }

  function renderMenuOptions() {
    if (!active) return;
    const { select, menu } = active;
    const list = menu.querySelector('.coc-dd-list');
    list.replaceChildren();
    const buttons = [];
    let selectedIdx = -1;

    Array.from(select.options).forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      btn.className = 'coc-dd-opt';
      btn.dataset.index = String(idx);
      const isSelected = idx === select.selectedIndex;
      btn.setAttribute('aria-selected', String(isSelected));
      if (isSelected) {
        btn.classList.add('is-selected');
        selectedIdx = idx;
      }
      if (opt.disabled) {
        btn.disabled = true;
        btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', 'true');
      }

      const txt = document.createElement('span');
      txt.className = 'coc-dd-opt-text';
      txt.textContent = opt.textContent.trim();
      btn.append(txt);

      if (opt.disabled) {
        const icon = document.createElement('span');
        icon.className = 'coc-dd-opt-meta';
        icon.innerHTML = lockSVG;
        btn.append(icon);
      } else if (isSelected) {
        const icon = document.createElement('span');
        icon.className = 'coc-dd-opt-meta';
        icon.innerHTML = checkSVG;
        btn.append(icon);
      }

      btn.addEventListener('pointerenter', () => {
        if (!btn.disabled) setFocusIndex(idx);
      });
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        commitSelection(idx);
      });
      list.append(btn);
      buttons.push(btn);
    });

    active.options = buttons;
    const startIdx = selectedIdx >= 0 && !buttons[selectedIdx]?.disabled
      ? selectedIdx
      : buttons.findIndex(b => !b.disabled);
    if (startIdx >= 0) setFocusIndex(startIdx);
    positionMenu();
  }

  function openMenu(select) {
    const entry = registry.get(select);
    if (!entry) return;
    const { trigger } = entry;
    if (select.disabled || !select.options.length) return;
    if (active?.select === select) {
      closeMenu(true);
      return;
    }
    closeMenu(false);

    const menuId = 'coc-dd-menu-' + (++uidCounter);
    const menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'coc-dd-menu';
    if (select.closest('.pv-banner')) menu.classList.add('from-dark');
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', computeLabel(select));

    const list = document.createElement('div');
    list.className = 'coc-dd-list';
    menu.append(list);

    const host = select.closest('dialog[open]') || document.body;
    host.append(menu);

    trigger.setAttribute('aria-controls', menuId);
    trigger.setAttribute('aria-expanded', 'true');
    trigger.classList.add('is-open');

    active = { select, trigger, menu, options: [], focusIndex: -1 };
    renderMenuOptions();

    requestAnimationFrame(() => {
      positionMenu();
      const sel = menu.querySelector('.coc-dd-opt.is-selected');
      if (sel) sel.scrollIntoView({ block: 'nearest' });
    });
  }

  function enhanceSelect(select) {
    if (!(select instanceof HTMLSelectElement)) return;
    if (select.multiple || select.size > 1 || select.dataset.nativeSelect === 'true') return;
    if (registry.has(select)) {
      syncTrigger(select);
      return;
    }

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'coc-dd-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', computeLabel(select));

    const labelEl = document.createElement('span');
    labelEl.className = 'coc-dd-value';
    const arrowEl = document.createElement('span');
    arrowEl.className = 'coc-dd-arrow';
    arrowEl.innerHTML = chevronSVG;
    trigger.append(labelEl, arrowEl);

    select.classList.add('coc-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.inert = true;
    select.insertAdjacentElement('afterend', trigger);

    registry.set(select, { trigger, labelEl });
    syncTrigger(select);

    let lastKeyToggle = 0;
    trigger.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() - lastKeyToggle < 60) return;
      openMenu(select);
    });

    trigger.addEventListener('keydown', e => {
      if (trigger.disabled) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (active?.select !== select) {
          openMenu(select);
        } else {
          const next = findNextEnabled(active.focusIndex, e.key === 'ArrowDown' ? 1 : -1);
          if (next >= 0) setFocusIndex(next);
        }
      } else if (e.key === 'Home' && active?.select === select) {
        e.preventDefault();
        const first = active.options.findIndex(b => !b.disabled);
        if (first >= 0) setFocusIndex(first);
      } else if (e.key === 'End' && active?.select === select) {
        e.preventDefault();
        for (let i = active.options.length - 1; i >= 0; i--) {
          if (!active.options[i].disabled) { setFocusIndex(i); break; }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        lastKeyToggle = Date.now();
        if (active?.select === select && active.focusIndex >= 0) {
          commitSelection(active.focusIndex);
        } else {
          openMenu(select);
        }
      } else if (e.key === 'Escape' && active?.select === select) {
        e.preventDefault();
        closeMenu(true);
      } else if (e.key === 'Tab' && active?.select === select) {
        closeMenu(false);
      }
    });

    select.addEventListener('change', () => syncTrigger(select));
    select.addEventListener('focus', () => {
      if (trigger.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true });
    });
    select.addEventListener('mousedown', e => {
      e.preventDefault();
      openMenu(select);
    });
    select.addEventListener('click', e => {
      e.preventDefault();
      openMenu(select);
    });

    if (!observedSelects.has(select)) {
      observedSelects.add(select);
      const localObs = new MutationObserver(() => syncTrigger(select));
      localObs.observe(select, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'hidden', 'selected']
      });
    }
  }

  function scan(root = document) {
    if (!root || !root.querySelectorAll) return;
    if (root instanceof HTMLSelectElement) enhanceSelect(root);
    else root.querySelectorAll('select').forEach(enhanceSelect);
  }

  // Patch value / selectedIndex setters once so programmatic updates sync triggers instantly
  for (const prop of ['value', 'selectedIndex']) {
    const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    if (desc?.set && desc?.get) {
      Object.defineProperty(HTMLSelectElement.prototype, prop, {
        configurable: true,
        get() { return desc.get.call(this); },
        set(val) {
          desc.set.call(this, val);
          if (registry.has(this)) syncTrigger(this);
        }
      });
    }
  }

  document.addEventListener('pointerdown', e => {
    if (!active) return;
    if (active.menu.contains(e.target) || active.trigger.contains(e.target)) return;
    const parentLabel = active.select.closest('label');
    if (parentLabel && parentLabel.contains(e.target)) return;
    if (active.select.id && e.target instanceof Element && e.target.closest('label[for="' + CSS.escape(active.select.id) + '"]')) return;
    closeMenu(false);
  }, true);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active) {
      e.preventDefault();
      closeMenu(true);
    }
  });

  window.addEventListener('resize', () => { if (active) positionMenu(); });
  window.addEventListener('scroll', e => {
    if (!active) return;
    if (e.target instanceof Node && active.menu.contains(e.target)) return;
    positionMenu();
  }, true);
  window.addEventListener('hashchange', () => closeMenu(false));

  function boot() {
    scan(document.body);
    const bodyObs = new MutationObserver(mutations => {
      if (active && !active.select.isConnected) closeMenu(false);
      for (const m of mutations) {
        if (m.type === 'childList') {
          for (const node of m.addedNodes) {
            if (node instanceof Element) scan(node);
          }
        }
      }
    });
    bodyObs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  globalThis.COCSelect = Object.freeze({ scan, sync: syncTrigger, close: () => closeMenu(false) });
})();
