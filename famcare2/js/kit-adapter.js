/* Extends official CoreUIKit with Phase 1 helpers (palette/theme get-set, modal, cmd, Esc) */
(function () {
  'use strict';
  if (!window.CoreUIKit) {
    console.error('CoreUIKit missing — load dist/coreui-liquid-glass.bundle.js first');
    return;
  }

  const kit = window.CoreUIKit;
  let modalOpen = false;
  let cmdOpen = false;

  function paletteGet() {
    return document.documentElement.getAttribute('data-palette') || 'indigo';
  }
  function themeGet() {
    return document.documentElement.getAttribute('data-theme') || 'light';
  }
  function paletteSet(name) {
    kit.applyThemeState({ palette: name });
  }
  function themeSet(name) {
    kit.applyThemeState({ theme: name });
  }

  function modalOpenFn(opts) {
    opts = opts || {};
    const root = document.getElementById('fc-overlay-root');
    if (!root) return;
    root.innerHTML = '';
    const backdrop = document.createElement('div');
    backdrop.className = 'fc-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    const modal = document.createElement('div');
    modal.className = 'fc-modal lg-glass';
    if (opts.title) {
      const h = document.createElement('h2');
      h.className = 'fc-modal-title';
      h.textContent = opts.title;
      modal.appendChild(h);
    }
    if (opts.body) {
      const body = document.createElement('div');
      if (typeof opts.body === 'string') body.textContent = opts.body;
      else if (opts.body instanceof Node) body.appendChild(opts.body);
      modal.appendChild(body);
    }
    if (opts.actions && opts.actions.length) {
      const actions = document.createElement('div');
      actions.className = 'fc-modal-actions';
      opts.actions.forEach(function (a) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lg-btn ' + (a.primary ? 'lg-btn-primary' : 'lg-btn-ghost');
        btn.textContent = a.label || '';
        btn.addEventListener('click', function () {
          if (typeof a.onClick === 'function') a.onClick();
          if (a.close !== false) modalCloseFn();
        });
        actions.appendChild(btn);
      });
      modal.appendChild(actions);
    }
    backdrop.appendChild(modal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) modalCloseFn();
    });
    root.appendChild(backdrop);
    modalOpen = true;
    backdrop._onClose = opts.onClose;
  }

  function modalCloseFn() {
    const root = document.getElementById('fc-overlay-root');
    if (!root) return;
    const backdrop = root.querySelector('.fc-backdrop');
    if (backdrop && typeof backdrop._onClose === 'function') backdrop._onClose();
    root.innerHTML = '';
    modalOpen = false;
  }

  function cmdOpenFn() {
    const root = document.getElementById('fc-overlay-root');
    if (!root) return;
    root.innerHTML = '';
    const backdrop = document.createElement('div');
    backdrop.className = 'fc-backdrop';
    backdrop.style.alignItems = 'flex-start';
    backdrop.style.paddingTop = '12vh';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    const cmd = document.createElement('div');
    cmd.className = 'fc-cmd lg-glass';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'fc-cmd-input';
    input.placeholder = 'Search… / 搜尋';
    input.setAttribute('aria-label', 'Command palette');
    const list = document.createElement('div');
    list.className = 'fc-cmd-list';
    const items = [
      { label: '今日 / Today', path: '#/today' },
      { label: '健康 / Health', path: '#/health' },
      { label: '照護 / Care', path: '#/care' },
      { label: '藥物 / Meds', path: '#/meds' },
      { label: '設定 / Settings', path: '#/settings' }
    ];
    items.forEach(function (item) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'fc-cmd-item';
      el.textContent = item.label;
      el.addEventListener('click', function () {
        window.location.hash = item.path;
        cmdCloseFn();
      });
      list.appendChild(el);
    });
    input.addEventListener('input', function () {
      const q = input.value.toLowerCase();
      Array.prototype.forEach.call(list.children, function (el) {
        el.style.display = el.textContent.toLowerCase().indexOf(q) !== -1 ? '' : 'none';
      });
    });
    cmd.appendChild(input);
    cmd.appendChild(list);
    backdrop.appendChild(cmd);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) cmdCloseFn();
    });
    root.appendChild(backdrop);
    cmdOpen = true;
    input.focus();
  }

  function cmdCloseFn() {
    const root = document.getElementById('fc-overlay-root');
    if (!root) return;
    root.innerHTML = '';
    cmdOpen = false;
  }

  function escapeCloseAll() {
    if (cmdOpen) { cmdCloseFn(); return true; }
    if (modalOpen) { modalCloseFn(); return true; }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (cmdOpen) cmdCloseFn();
      else cmdOpenFn();
      return;
    }
    if (e.key === 'Escape') {
      if (escapeCloseAll()) e.preventDefault();
    }
  });

  // Compatible aliases for Phase 1 API surface
  kit.palette = { set: paletteSet, get: paletteGet };
  kit.theme = { set: themeSet, get: themeGet };
  kit.modal = { open: modalOpenFn, close: modalCloseFn };
  kit.cmdPalette = { open: cmdOpenFn, close: cmdCloseFn };
  kit.escapeCloseAll = escapeCloseAll;
  kit._palettes = ['indigo', 'rouge', 'slate', 'moss'];
  kit._themes = ['light', 'dark'];
  kit.init = function () {
    // Official kit already applies initial state on load
  };
})();
