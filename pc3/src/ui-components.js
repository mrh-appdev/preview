/* PocketCards Unified UI Component Factory (Framework-free, MIT)
 * Provides consistent, accessible (WCAG 2.2 AA), keyboard & touch-friendly
 * primitives reused across Today, Hubs, Flows, Settings, and Onboarding.
 */
(function (global) {
  'use strict';

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function isLowEndDevice() {
    /* Removed: no low-end hardware path. Always false. */
    return false;
  }

  function applyDeviceCapabilities() {
    /* Clear legacy attribute if present from older builds */
    try { delete document.documentElement.dataset.lowEnd; } catch (_) {}
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function withViewTransition(fn) {
    if (typeof document.startViewTransition === 'function' && !prefersReducedMotion()) {
      try {
        var vt = document.startViewTransition(fn);
        if (vt) {
          if (vt.ready && vt.ready.catch) vt.ready.catch(function () {});
          if (vt.finished && vt.finished.catch) vt.finished.catch(function () {});
          if (vt.updateCallbackDone && vt.updateCallbackDone.catch) vt.updateCallbackDone.catch(function () {});
        }
        return vt;
      } catch (_) {
        return fn();
      }
    }
    return fn();
  }

  function button(opts) {
    var o = opts || {};
    var variant = o.variant || 'secondary'; // primary | secondary | ghost | destructive
    var size = o.size === 'sm' ? ' pc-btn--sm' : '';
    var attrs = o.attrs ? ' ' + o.attrs : '';
    var id = o.id ? ' id="' + escHtml(o.id) + '"' : '';
    var aria = o.ariaLabel ? ' aria-label="' + escHtml(o.ariaLabel) + '"' : '';
    var disabled = o.disabled ? ' disabled' : '';
    var icon = o.icon ? '<span aria-hidden="true">' + o.icon + '</span>' : '';
    return '<button type="button" class="pc-btn pc-btn--' + escHtml(variant) + size + (o.className ? ' ' + escHtml(o.className) : '') + '"' + id + aria + disabled + attrs + '>' + icon + '<span>' + escHtml(o.label || '') + '</span></button>';
  }

  function iconButton(opts) {
    var o = opts || {};
    var id = o.id ? ' id="' + escHtml(o.id) + '"' : '';
    var title = o.title ? ' title="' + escHtml(o.title) + '"' : '';
    var aria = ' aria-label="' + escHtml(o.ariaLabel || o.title || 'Action') + '"';
    var attrs = o.attrs ? ' ' + o.attrs : '';
    return '<button type="button" class="pc-btn pc-btn--ghost pc-icon-btn' + (o.className ? ' ' + escHtml(o.className) : '') + '"' + id + title + aria + attrs + '>' + (o.icon || '') + '</button>';
  }

  function statusChip(opts) {
    var o = opts || {};
    var tone = o.tone || 'neutral'; // brand | sage | amber | clay | iris | neutral
    var icon = o.icon ? '<span aria-hidden="true">' + o.icon + '</span>' : '';
    return '<span class="pc-status-chip" data-tone="' + escHtml(tone) + '">' + icon + '<span>' + escHtml(o.label || '') + '</span></span>';
  }

  var SVG_EMPTY = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10h8"/><path d="M8 14h5"/></svg>';
  var SVG_ALERT = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
  var SVG_INFO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';

  function emptyState(opts) {
    var o = opts || {};
    var ico = (o.icon && String(o.icon).indexOf('<svg') >= 0) ? o.icon : SVG_EMPTY;
    var actionHtml = o.actionLabel
      ? button({ id: o.actionId, label: o.actionLabel, variant: 'primary', attrs: o.actionAttrs || '' })
      : '';
    return (
      '<div class="pc-empty" role="status">' +
        '<div class="pc-empty__icon" aria-hidden="true">' + ico + '</div>' +
        '<h3 class="pc-empty__title">' + escHtml(o.title || 'Nothing here yet') + '</h3>' +
        (o.description ? '<p class="pc-empty__desc">' + escHtml(o.description) + '</p>' : '') +
        (actionHtml ? '<div>' + actionHtml + '</div>' : '') +
      '</div>'
    );
  }

  // Unified ErrorState template: What happened + Data status + Next step
  function errorState(opts) {
    var o = opts || {};
    var dataStatus = o.dataStatus || 'Your local workspace data is untouched.';
    var nextStep = o.nextStep || 'Try again or export a backup from Settings.';
    var actions = '';
    if (o.retryLabel) {
      actions += button({ id: o.retryId, label: o.retryLabel, variant: 'primary', attrs: o.retryAttrs || '' });
    }
    if (o.secondaryLabel) {
      actions += button({ id: o.secondaryId, label: o.secondaryLabel, variant: 'secondary', attrs: o.secondaryAttrs || '' });
    }
    return (
      '<div class="pc-error" role="alert">' +
        '<div class="pc-error__icon" aria-hidden="true">' + SVG_ALERT + '</div>' +
        '<h3 class="pc-error__title">' + escHtml(o.whatHappened || 'Something went wrong') + '</h3>' +
        '<div class="pc-error__meta">' + escHtml(dataStatus) + '</div>' +
        '<p class="pc-error__desc">' + escHtml(nextStep) + '</p>' +
        (actions ? '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' + actions + '</div>' : '') +
      '</div>'
    );
  }

  function inlineHint(opts) {
    var o = opts || {};
    var dismissId = o.dismissId ? ' id="' + escHtml(o.dismissId) + '"' : '';
    return (
      '<div class="pc-inline-hint" role="note"' + (o.id ? ' id="' + escHtml(o.id) + '"' : '') + '>' +
        '<span aria-hidden="true" style="display:inline-flex;flex-shrink:0">' + SVG_INFO + '</span>' +
        '<span style="flex:1">' + escHtml(o.text || '') + '</span>' +
        '<button type="button" class="pc-btn pc-btn--ghost pc-btn--sm"' + dismissId + ' aria-label="Dismiss hint">Got it</button>' +
      '</div>'
    );
  }

  function progressState(opts) {
    var o = opts || {};
    var state = o.state || 'running'; // running | success | error | cancelled
    var pct = Math.max(0, Math.min(100, Number(o.percent || 0)));
    var tone = state === 'success' ? 'sage' : state === 'error' ? 'clay' : state === 'cancelled' ? 'amber' : 'brand';
    var stateLabel = state === 'success' ? 'Completed' : state === 'error' ? 'Failed' : state === 'cancelled' ? 'Cancelled' : 'In Progress';
    var actions = '';
    if (state === 'running' && o.canCancel !== false) {
      actions += button({ id: o.cancelId || 'pc-prog-cancel', label: 'Cancel', variant: 'secondary', size: 'sm' });
    }
    if (state === 'error' && o.retryId) {
      actions += button({ id: o.retryId, label: o.retryLabel || 'Retry', variant: 'primary', size: 'sm' });
    }
    if (state === 'error' && o.rollbackId) {
      actions += button({ id: o.rollbackId, label: o.rollbackLabel || 'Keep Original Workspace', variant: 'ghost', size: 'sm' });
    }
    return (
      '<div class="pc-progress-state" data-state="' + escHtml(state) + '" role="status" aria-live="polite">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
          statusChip({ tone: tone, label: stateLabel }) +
          '<span style="font:600 var(--pc-text-xs)/1.3 var(--pc-font-mono);color:var(--pc-ink-2)">' + escHtml(o.counterText || (pct + '%')) + '</span>' +
        '</div>' +
        '<div style="font:600 var(--pc-text-sm)/1.4 var(--pc-font-sans);color:var(--pc-ink)">' + escHtml(o.message || '') + '</div>' +
        '<div class="pc-progress-bar" aria-hidden="true"><div class="pc-progress-bar__fill" style="width:' + pct + '%"></div></div>' +
        (o.detail ? '<div style="font:400 var(--pc-text-xs)/1.45 var(--pc-font-sans);color:var(--pc-ink-2)">' + escHtml(o.detail) + '</div>' : '') +
        (actions ? '<div style="display:flex;gap:8px;flex-wrap:wrap">' + actions + '</div>' : '') +
      '</div>'
    );
  }

  // Offline / weak-network resilient write queue
  var QUEUE_KEY = 'pc_offline_write_queue_v1';
  var offlineQueue = {
    list: function () {
      try {
        var raw = localStorage.getItem(QUEUE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (_) {
        return [];
      }
    },
    enqueue: function (op) {
      try {
        var q = offlineQueue.list();
        q.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), ts: new Date().toISOString(), op: op });
        localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-200)));
        return true;
      } catch (_) {
        return false;
      }
    },
    clear: function () {
      try { localStorage.removeItem(QUEUE_KEY); } catch (_) {}
    },
    replay: async function (handler) {
      var q = offlineQueue.list();
      if (!q.length || typeof handler !== 'function') return 0;
      var remaining = [];
      var replayed = 0;
      for (var i = 0; i < q.length; i++) {
        try {
          await handler(q[i].op);
          replayed++;
        } catch (_) {
          remaining.push(q[i]);
        }
      }
      try { localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining)); } catch (_) {}
      return replayed;
    }
  };

  applyDeviceCapabilities();


  /* v7.0.7 — 4-set responsive UI (local preference only, never mutates IDB entities) */
  var UI_SET_KEY = 'pc_ui_set_v1';
  function computeUiSet(w, h) {
    w = w || window.innerWidth || 0;
    if (w <= 767) return 'compact';
    if (w <= 959) return 'folio-sm';
    if (w <= 1199) return 'folio-lg';
    return 'desk';
  }
  function getUiSetOverride() {
    try { return localStorage.getItem(UI_SET_KEY) || ''; } catch (_) { return ''; }
  }
  function setUiSetOverride(set) {
    try {
      if (!set) localStorage.removeItem(UI_SET_KEY);
      else localStorage.setItem(UI_SET_KEY, set);
    } catch (_) {}
  }
  function syncUiSet() {
    var override = getUiSetOverride();
    var set = override || computeUiSet();
    var root = document.documentElement;
    if (root.getAttribute('data-ui-set') !== set) {
      root.setAttribute('data-ui-set', set);
    }
    root.setAttribute('data-ui-auto', override ? '0' : '1');
    return set;
  }
  var _uiSetTimer = null;
  function bindUiSetSync() {
    if (bindUiSetSync._bound) return;
    bindUiSetSync._bound = true;
    var kick = function () {
      clearTimeout(_uiSetTimer);
      _uiSetTimer = setTimeout(function () { syncUiSet(); }, 120);
    };
    window.addEventListener('resize', kick, { passive: true });
    window.addEventListener('orientationchange', kick, { passive: true });
  }

  /* v7.6.19 — Unified Helper Dialog Shell (backdrop, Escape/Tab trap, validation, focus-return) */
  var SVG_CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  function openHelperDialog(opts) {
    var o = opts || {};
    var prevFocus = document.activeElement;
    var m = document.getElementById(o.hostId || 'modal');
    if (!m) return { m: null, sheet: null, close: function () {} };
    if (typeof m._pcClose === 'function') {
      try { m._pcClose(true); } catch (_) {}
    }
    var closeIco = o.closeIconHtml || SVG_CLOSE;
    var saveLbl = o.saveLabel != null ? o.saveLabel : 'Save';
    var cancelLbl = o.cancelLabel != null ? o.cancelLabel : 'Cancel';
    var hideSave = !!o.hideSave;
    m.classList.toggle('center', !!o.center);
    m.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pc-modal-title" tabindex="-1">' +
        '<div class="sheet-h">' +
          '<h3 id="pc-modal-title">' + escHtml(o.title || '') + '</h3>' +
          '<button type="button" class="pc-btn pc-btn--ghost pc-icon-btn" id="mx" aria-label="Close">' + closeIco + '</button>' +
        '</div>' +
        '<div class="sheet-b">' + (o.bodyHtml || '') + '</div>' +
        '<div class="sheet-f">' +
          '<button type="button" class="pc-btn pc-btn--secondary" id="mc">' + escHtml(cancelLbl) + '</button>' +
          (hideSave ? '' : '<button type="button" class="pc-btn pc-btn--primary pc-btn--lg" id="ms">' + escHtml(saveLbl) + '</button>') +
        '</div>' +
      '</div>';
    m.hidden = false;
    var sheet = m.querySelector('.sheet');
    var saved = false;
    var closed = false;
    var getFocusable = function () {
      if (!sheet) return [];
      return [].slice.call(
        sheet.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')
      ).filter(function (el) { return el.offsetParent !== null || el.getClientRects().length; });
    };
    var restoreFocus = function () {
      var target = o.returnFocusEl && document.contains(o.returnFocusEl) ? o.returnFocusEl : prevFocus;
      if (target && target !== document.body && typeof target.focus === 'function' && document.contains(target) && (target.offsetParent !== null || target.getClientRects().length)) {
        try { target.focus(); } catch (_) {}
      }
    };
    var onKey = function (e) {
      if (m.hidden || closed) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(false);
        return;
      }
      if (e.key === 'Tab') {
        var f = getFocusable();
        if (!f.length) { e.preventDefault(); if (sheet) sheet.focus(); return; }
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    };
    var close = function (silent) {
      if (closed) return;
      closed = true;
      m._pcClose = null;
      document.removeEventListener('keydown', onKey, true);
      m.hidden = true;
      m.classList.remove('center');
      m.innerHTML = '';
      if (typeof o.onCleanup === 'function') { try { o.onCleanup(); } catch (_) {} }
      if (!silent) {
        restoreFocus();
        if (!saved && typeof o.onCancel === 'function') { try { o.onCancel(); } catch (_) {} }
      }
    };
    m._pcClose = close;
    document.addEventListener('keydown', onKey, true);
    var mx = m.querySelector('#mx');
    var mc = m.querySelector('#mc');
    if (mx) mx.onclick = function () { close(false); };
    if (mc) mc.onclick = function () { close(false); };
    m.onclick = function (e) { if (e.target === m) close(false); };
    var submitHandler = o.onSubmit || o.onSave;
    var ms = m.querySelector('#ms');
    if (!hideSave && ms) {
      ms.onclick = async function () {
        if (typeof o.validate === 'function') {
          var v = o.validate(m);
          if (v === false || typeof v === 'string' || (v && typeof v === 'object' && v.ok === false)) {
            var msg = typeof v === 'string' ? v : (v && v.message ? v.message : '');
            var errSel = (v && v.errorSelector) || o.errorSelector;
            if (errSel) {
              var errEl = m.querySelector(errSel);
              if (errEl) errEl.textContent = msg;
            }
            if (msg && typeof o.onValidationError === 'function') {
              try { o.onValidationError(msg); } catch (_) {}
            }
            var focusSel = (v && v.focusSelector) || o.initialFocus;
            if (focusSel) {
              var fel = m.querySelector(focusSel);
              if (fel && typeof fel.focus === 'function') fel.focus();
            }
            return;
          }
          if (o.errorSelector) {
            var clrEl = m.querySelector(o.errorSelector);
            if (clrEl) clrEl.textContent = '';
          }
        }
        var markAndClose = function () { saved = true; close(false); };
        if (typeof submitHandler === 'function') await submitHandler(m, markAndClose);
        else markAndClose();
      };
    }
    var shHead = sheet ? sheet.querySelector('.sheet-h') : null;
    if (shHead && o.enableSwipeDismiss) {
      var sx = 0, sy = 0, dy = 0, tracking = false;
      var resetSwipe = function () { if (sheet) sheet.style.transform = ''; dy = 0; tracking = false; };
      shHead.addEventListener('touchstart', function (ev) {
        if (ev.touches.length !== 1 || (ev.target.closest && ev.target.closest('button,input,select,a'))) return;
        var bodyEl = sheet.querySelector('.sheet-b');
        if (bodyEl && bodyEl.scrollTop > 0) return;
        sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; dy = 0; tracking = true;
      }, { passive: true });
      shHead.addEventListener('touchmove', function (ev) {
        if (!tracking || ev.touches.length !== 1) return;
        var cdy = ev.touches[0].clientY - sy, cdx = Math.abs(ev.touches[0].clientX - sx);
        if (cdy > 12 && cdy > cdx * 1.5) { dy = cdy; sheet.style.transform = 'translateY(' + Math.min(dy, 140) + 'px)'; }
        else if (cdx > 16 && cdx > cdy) { resetSwipe(); }
      }, { passive: true });
      shHead.addEventListener('touchend', function () { var ok = tracking && dy >= 72; resetSwipe(); if (ok) close(false); }, { passive: true });
      shHead.addEventListener('touchcancel', resetSwipe, { passive: true });
    }
    if (typeof o.onOpen === 'function') { try { o.onOpen(m, sheet); } catch (_) {} }
    requestAnimationFrame(function () {
      if (closed || m.hidden) return;
      var initEl = o.initialFocus ? m.querySelector(o.initialFocus) : null;
      if (initEl && typeof initEl.focus === 'function') {
        initEl.focus();
        if (o.selectInitial && typeof initEl.select === 'function') { try { initEl.select(); } catch (_) {} }
        return;
      }
      var f = getFocusable().filter(function (el) { return el.id !== 'mx'; });
      var target = f[0] || sheet;
      if (target && typeof target.focus === 'function') target.focus();
    });
    return { m: m, sheet: sheet, close: function () { close(false); } };
  }

  global.PCUI = {
    escHtml: escHtml,
    isLowEndDevice: isLowEndDevice,
    applyDeviceCapabilities: applyDeviceCapabilities,
    prefersReducedMotion: prefersReducedMotion,
    withViewTransition: withViewTransition,
    button: button,
    iconButton: iconButton,
    statusChip: statusChip,
    emptyState: emptyState,
    errorState: errorState,
    inlineHint: inlineHint,
    progressState: progressState,
    offlineQueue: offlineQueue,
    computeUiSet: computeUiSet,
    getUiSetOverride: getUiSetOverride,
    setUiSetOverride: setUiSetOverride,
    syncUiSet: syncUiSet,
    bindUiSetSync: bindUiSetSync,
    openHelperDialog: openHelperDialog
  };
})(window);
