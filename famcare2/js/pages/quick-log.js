/* js/pages/quick-log.js — Quick Log bottom sheet / modal */
(function () {
  'use strict';

  function illu(name, sizeClass) {
    const d = document.createElement('div');
    d.className = 'fc-illustration' + (sizeClass ? ' ' + sizeClass : '');
    if (window.FamCare && FamCare.illustrations && FamCare.illustrations[name]) {
      d.innerHTML = FamCare.illustrations[name]();
    }
    return d;
  }


  function getFocusables(container) {
    return container.querySelectorAll(
      'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'
    );
  }
  let _focusTrapHandler = null;
  function trapFocus(container) {
    _focusTrapHandler = function (e) {
      if (e.key !== 'Tab') return;
      const list = getFocusables(container);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    container.addEventListener('keydown', _focusTrapHandler);
  }
  function releaseFocus(container) {
    if (_focusTrapHandler && container) container.removeEventListener('keydown', _focusTrapHandler);
    _focusTrapHandler = null;
  }

  let open = false;
  let _prevFocus = null;
  let selectedMemberId = null;
  let activeTab = 'feed';
  let rootEl = null;

  const MOODS = [
    { emoji: '😊', key: 'happy' },
    { emoji: '😌', key: 'calm' },
    { emoji: '😴', key: 'sleepy' },
    { emoji: '😣', key: 'fussy' },
    { emoji: '🤒', key: 'sick' },
    { emoji: '😟', key: 'worried' }
  ];

  function t(k) { return FamCare.i18n.t(k); }

  function close() {
    if (!rootEl) return;
    const sheet = rootEl.querySelector('.fc-ql-panel');
    if (sheet && sheet._release) sheet._release();
    rootEl.innerHTML = '';
    open = false;
    if (_prevFocus && typeof _prevFocus.focus === 'function') {
      try { _prevFocus.focus(); } catch (_) {}
    }
    _prevFocus = null;
  }

  function nowLocal() {
    return FamCare.utils.toLocalInput(new Date());
  }

  function minutesAgoLocal(min) {
    const d = new Date(Date.now() - min * 60000);
    return FamCare.utils.toLocalInput(d);
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildSheet(prefillMemberId, prefillTab) {
    const state = FamCare.store.get();
    const family = state.family || [];
    if (!family.length) {
      CoreUIKit.toast(t('empty.noMembers'));
      return;
    }
    selectedMemberId = prefillMemberId || family[0].id;
    activeTab = prefillTab || 'feed';

    const overlayRoot = document.getElementById('fc-overlay-root');
    if (!overlayRoot) return;
    rootEl = overlayRoot;
    rootEl.innerHTML = '';

    const backdrop = el('div', 'fc-backdrop fc-ql-backdrop');
    const panel = el('div', 'fc-ql-panel lg-glass');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('tabindex', '-1');

    // header
    const head = el('div', 'fc-ql-head');
    head.appendChild(el('h2', 'fc-ql-title', t('quickLog.title')));
    const closeBtn = el('button', 'lg-btn lg-btn-square fc-ql-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('quickLog.close'));
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', close);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    // members + panelMap early (member switch rebuilds temp banner)
    const memRow = el('div', 'lg-avatar-group fc-ql-members');
    const panels = el('div', 'fc-ql-panels');
    const panelMap = {};
    family.forEach(function (m) {
      const b = el('button', 'fc-ql-member' + (m.id === selectedMemberId ? ' is-active' : ''));
      b.type = 'button';
      b.setAttribute('data-id', m.id);
      b.setAttribute('aria-label', m.name);
      const av = el('span', 'fc-avatar fc-avatar-sm');
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      b.appendChild(av);
      b.appendChild(el('span', 'fc-ql-member-name', m.name));
      b.addEventListener('click', function () {
        selectedMemberId = m.id;
        memRow.querySelectorAll('.fc-ql-member').forEach(function (x) {
          x.classList.toggle('is-active', x.getAttribute('data-id') === m.id);
        });
        const oldTemp = panelMap.temp;
        if (oldTemp) {
          const newTemp = buildTabPanel('temp');
          newTemp.hidden = activeTab !== 'temp';
          newTemp.setAttribute('role', 'tabpanel');
          newTemp.setAttribute('aria-labelledby', 'ql-tab-temp');
          newTemp.id = 'ql-panel-temp';
          panels.replaceChild(newTemp, oldTemp);
          panelMap.temp = newTemp;
        }
      });
      memRow.appendChild(b);
    });
    panel.appendChild(memRow);

    // tabs
    const tabs = el('div', 'lg-segmented fc-ql-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', t('quickLog.title'));
    const tabDefs = [
      { id: 'feed', label: t('quickLog.tab.feed') },
      { id: 'nappy', label: t('quickLog.tab.nappy') },
      { id: 'sleep', label: t('quickLog.tab.sleep') },
      { id: 'temp', label: t('quickLog.tab.temp') },
      { id: 'mood', label: t('quickLog.tab.mood') },
      { id: 'growth', label: t('quickLog.tab.growth') },
      { id: 'bath', label: t('quickLog.tab.bath') }
    ];

    tabDefs.forEach(function (td) {
      const btn = el('button', 'lg-seg-btn' + (td.id === activeTab ? ' is-active' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('data-tab', td.id);
      btn.setAttribute('aria-selected', td.id === activeTab ? 'true' : 'false');
      btn.setAttribute('aria-controls', 'ql-panel-' + td.id);
      btn.id = 'ql-tab-' + td.id;
      btn.textContent = td.label;
      btn.addEventListener('click', function () {
        activeTab = td.id;
        tabs.querySelectorAll('.lg-seg-btn').forEach(function (b) {
          const on = b.getAttribute('data-tab') === td.id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        Object.keys(panelMap).forEach(function (k) {
          panelMap[k].hidden = k !== td.id;
        });
      });
      tabs.appendChild(btn);
      const p = buildTabPanel(td.id);
      p.hidden = td.id !== activeTab;
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', 'ql-tab-' + td.id);
      p.id = 'ql-panel-' + td.id;
      panelMap[td.id] = p;
      panels.appendChild(p);
    });
    panel.appendChild(tabs);
    panel.appendChild(panels);

    // save
    const foot = el('div', 'fc-ql-foot');
    const saveBtn = el('button', 'lg-btn lg-btn-primary', t('quickLog.save'));
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      saveCurrent(panelMap);
    });
    foot.appendChild(saveBtn);
    panel.appendChild(foot);

    backdrop.appendChild(panel);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) close();
    });
    _prevFocus = document.activeElement;
    rootEl.appendChild(backdrop);
    open = true;

    // focus trap (simple)
    panel.focus();
    trapFocus(panel);
    document.addEventListener('keydown', onEsc);
    panel._release = function () {
      document.removeEventListener('keydown', onEsc);
      releaseFocus(panel);
    };
  }

  function onEsc(e) {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    }
  }

  function field(labelText, inputEl) {
    const g = el('div', 'fc-field');
    g.appendChild(el('label', 'fc-label', labelText));
    g.appendChild(inputEl);
    return g;
  }

  function buildTabPanel(tabId) {
    const box = el('div', 'fc-ql-panel-body');
    const tabIllu = { feed: 'bottle', nappy: 'stars', sleep: 'moon', temp: 'thermometer', mood: 'heart', growth: 'star', bath: 'cloud' };
    box.appendChild(illu(tabIllu[tabId] || 'star', 'is-sm'));
    box.setAttribute('data-tab-panel', tabId);

    if (tabId === 'feed') {
      const kinds = [
        { id: 'breast', label: t('quickLog.feed.type.breast') },
        { id: 'formula', label: t('quickLog.feed.type.formula') },
        { id: 'solid', label: t('quickLog.feed.type.solid') },
        { id: 'water', label: t('quickLog.feed.type.water') }
      ];
      const kindRow = el('div', 'lg-chip-group');
      let selectedKind = 'formula';
      kinds.forEach(function (k) {
        const c = el('button', 'lg-chip' + (k.id === selectedKind ? ' is-active' : ''), k.label);
        c.type = 'button';
        c.setAttribute('data-kind', k.id);
        c.addEventListener('click', function () {
          selectedKind = k.id;
          kindRow.querySelectorAll('.lg-chip').forEach(function (x) {
            x.classList.toggle('is-active', x.getAttribute('data-kind') === k.id);
          });
          amountWrap.hidden = !(k.id === 'formula' || k.id === 'water');
        });
        kindRow.appendChild(c);
      });
      box.appendChild(el('div', 'fc-label', t('quickLog.tab.feed')));
      box.appendChild(kindRow);

      const amountWrap = el('div', 'fc-field');
      amountWrap.appendChild(el('label', 'fc-label', t('quickLog.feed.amount')));
      const stepper = el('div', 'lg-stepper fc-stepper');
      const minus = el('button', 'lg-btn lg-btn-square', '−');
      minus.type = 'button';
      const amount = document.createElement('input');
      amount.type = 'number';
      amount.className = 'fc-input fc-stepper-val';
      amount.min = '0';
      amount.max = '500';
      amount.step = '10';
      amount.value = '120';
      amount.setAttribute('data-field', 'amountMl');
      const plus = el('button', 'lg-btn lg-btn-square', '+');
      plus.type = 'button';
      minus.addEventListener('click', function () {
        amount.value = String(Math.max(0, (parseInt(amount.value, 10) || 0) - 10));
      });
      plus.addEventListener('click', function () {
        amount.value = String(Math.min(500, (parseInt(amount.value, 10) || 0) + 10));
      });
      stepper.appendChild(minus);
      stepper.appendChild(amount);
      stepper.appendChild(plus);
      amountWrap.appendChild(stepper);
      box.appendChild(amountWrap);

      const notes = document.createElement('input');
      notes.type = 'text';
      notes.className = 'fc-input';
      notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('quickLog.feed.notes'), notes));

      const at = document.createElement('input');
      at.type = 'datetime-local';
      at.className = 'fc-input';
      at.setAttribute('data-field', 'at');
      at.value = nowLocal();
      box.appendChild(field(t('quickLog.timeLabel'), at));
      box.appendChild(el('p', 'fc-page-sub', t('quickLog.timeHint')));

      box._collect = function () {
        const kindBtn = kindRow.querySelector('.lg-chip.is-active');
        return {
          type: 'feed',
          payload: {
            feedKind: kindBtn ? kindBtn.getAttribute('data-kind') : 'formula',
            amountMl: parseInt(amount.value, 10) || 0,
            notes: notes.value.trim()
          },
          at: at.value
        };
      };
    }

    if (tabId === 'nappy') {
      const wet = document.createElement('input');
      wet.type = 'checkbox';
      wet.id = 'ql-wet';
      wet.setAttribute('data-field', 'wet');
      const dirty = document.createElement('input');
      dirty.type = 'checkbox';
      dirty.id = 'ql-dirty';
      dirty.setAttribute('data-field', 'dirty');
      const row = el('div', 'fc-ql-checks');
      const l1 = el('label', 'fc-check-label');
      l1.appendChild(wet);
      l1.appendChild(document.createTextNode(' ' + t('quickLog.nappy.wet')));
      const l2 = el('label', 'fc-check-label');
      l2.appendChild(dirty);
      l2.appendChild(document.createTextNode(' ' + t('quickLog.nappy.dirty')));
      row.appendChild(l1);
      row.appendChild(l2);
      box.appendChild(row);
      const notes = document.createElement('input');
      notes.type = 'text';
      notes.className = 'fc-input';
      notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('quickLog.nappy.notes'), notes));
      const at = document.createElement('input');
      at.type = 'datetime-local';
      at.className = 'fc-input';
      at.setAttribute('data-field', 'at');
      at.value = nowLocal();
      box.appendChild(field(t('quickLog.timeLabel'), at));
      box._collect = function () {
        return {
          type: 'nappy',
          payload: { wet: wet.checked, dirty: dirty.checked, notes: notes.value.trim() },
          at: at.value
        };
      };
    }

    if (tabId === 'sleep') {
      const start = document.createElement('input');
      start.type = 'datetime-local';
      start.className = 'fc-input';
      start.setAttribute('data-field', 'sleepStart');
      start.value = minutesAgoLocal(30);
      const end = document.createElement('input');
      end.type = 'datetime-local';
      end.className = 'fc-input';
      end.setAttribute('data-field', 'sleepEnd');
      end.value = nowLocal();
      const dur = el('p', 'fc-page-sub', '');
      function updateDur() {
        const s = FamCare.utils.fromLocalInput(start.value);
        const e = FamCare.utils.fromLocalInput(end.value);
        if (e > s) {
          const min = Math.round((e - s) / 60000);
          const h = Math.floor(min / 60);
          const m = min % 60;
          dur.textContent = t('quickLog.sleep.duration') + ': ' + h + 'h ' + m + 'm';
        } else dur.textContent = '';
      }
      start.addEventListener('change', updateDur);
      end.addEventListener('change', updateDur);
      updateDur();
      box.appendChild(field(t('quickLog.sleep.start'), start));
      box.appendChild(field(t('quickLog.sleep.end'), end));
      box.appendChild(dur);
      box._collect = function () {
        return {
          type: 'sleep',
          payload: {
            sleepStart: FamCare.utils.fromLocalInput(start.value).toISOString(),
            sleepEnd: FamCare.utils.fromLocalInput(end.value).toISOString()
          },
          at: start.value
        };
      };
    }

    if (tabId === 'temp') {
      const state = FamCare.store.get();
      const activeCases = FamCare.data.activeCasesForMember(state.cases || [], selectedMemberId);
      if (!activeCases.length) {
        const notice = el('div', 'fc-banner fc-banner-warn');
        notice.textContent = t('quickLog.temp.noCase');
        box.appendChild(notice);
      }
      
      const symRow = el('div', 'fc-pill-row');
      const symKeys = ['fever','cough','runnyNose','rash','vomit','diarrhea','other'];
      const symState = {};
      symRow.appendChild(el('div', 'fc-label', t('log.symptoms')));
      symKeys.forEach(function (sk) {
        const chip = el('button', 'lg-chip', t('log.symptom.' + sk));
        chip.type = 'button';
        chip.setAttribute('data-sym', sk);
        symState[sk] = false;
        chip.addEventListener('click', function () {
          symState[sk] = !symState[sk];
          chip.classList.toggle('is-active', symState[sk]);
        });
        symRow.appendChild(chip);
      });
      box.appendChild(symRow);
      box._symState = symState;

      const temp = document.createElement('input');
      temp.type = 'number';
      temp.className = 'fc-input';
      temp.step = '0.1';
      temp.min = '34';
      temp.max = '43';
      temp.setAttribute('data-field', 'tempC');
      temp.placeholder = '36.5';
      const levelEl = el('p', 'fc-temp-level', '');
      temp.addEventListener('input', function () {
        const lv = FamCare.data.tempLevel(temp.value);
        const map = {
          ok: t('quickLog.temp.level.ok'),
          warn: t('quickLog.temp.level.warn'),
          fever: t('quickLog.temp.level.fever'),
          high: t('quickLog.temp.level.high'),
          none: ''
        };
        levelEl.textContent = map[lv.token] || '';
        levelEl.setAttribute('data-level', lv.token);
      });
      box.appendChild(field(t('quickLog.temp.value'), temp));
      box.appendChild(levelEl);
      const notes = document.createElement('input');
      notes.type = 'text';
      notes.className = 'fc-input';
      notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('quickLog.feed.notes'), notes));
      const at = document.createElement('input');
      at.type = 'datetime-local';
      at.className = 'fc-input';
      at.setAttribute('data-field', 'at');
      at.value = nowLocal();
      box.appendChild(field(t('quickLog.timeLabel'), at));
      box._collect = function () {
        const symptoms = Object.keys(box._symState || {}).filter(function (k) { return box._symState[k]; });
        return {
          type: 'temp',
          payload: { symptoms: symptoms,
          tempC: parseFloat(temp.value), notes: notes.value.trim() },
          at: at.value,
          alsoLog: true
        };
      };
    }

    if (tabId === 'mood') {
      const row = el('div', 'fc-ql-moods');
      let selected = MOODS[0];
      MOODS.forEach(function (m) {
        const b = el('button', 'fc-mood-btn' + (m === selected ? ' is-active' : ''), m.emoji);
        b.type = 'button';
        b.setAttribute('aria-label', m.key);
        b.addEventListener('click', function () {
          selected = m;
          row.querySelectorAll('.fc-mood-btn').forEach(function (x) {
            x.classList.toggle('is-active', x === b);
          });
        });
        row.appendChild(b);
      });
      box.appendChild(row);
      const notes = document.createElement('input');
      notes.type = 'text';
      notes.className = 'fc-input';
      notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('quickLog.mood.notes'), notes));
      const at = document.createElement('input');
      at.type = 'datetime-local';
      at.className = 'fc-input';
      at.setAttribute('data-field', 'at');
      at.value = nowLocal();
      box.appendChild(field(t('quickLog.timeLabel'), at));
      box._collect = function () {
        return {
          type: 'mood',
          payload: { emoji: selected.emoji, mood: selected.key, notes: notes.value.trim() },
          at: at.value,
          alsoMood: true
        };
      };
    }

    
    if (tabId === 'growth') {
      const w = document.createElement('input');
      w.type = 'number'; w.className = 'fc-input'; w.step = '0.01'; w.min = '0'; w.setAttribute('data-field', 'weightKg');
      box.appendChild(field(t('growth.weight'), w));
      const h = document.createElement('input');
      h.type = 'number'; h.className = 'fc-input'; h.step = '0.1'; h.min = '0'; h.setAttribute('data-field', 'heightCm');
      box.appendChild(field(t('growth.height'), h));
      const hd = document.createElement('input');
      hd.type = 'number'; hd.className = 'fc-input'; hd.step = '0.1'; hd.min = '0'; hd.setAttribute('data-field', 'headCm');
      box.appendChild(field(t('growth.head'), hd));
      const notes = document.createElement('input');
      notes.type = 'text'; notes.className = 'fc-input'; notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('bath.notes'), notes));
      const at = document.createElement('input');
      at.type = 'datetime-local'; at.className = 'fc-input'; at.setAttribute('data-field', 'at');
      at.value = FamCare.utils.toLocalInput(new Date());
      box.appendChild(field(t('quickLog.timeLabel') || 'Time', at));
      box._collect = function () {
        const val = function (f) { const el = box.querySelector('[data-field="' + f + '"]'); return el ? el.value : ''; };
        return {
          type: 'growth',
          at: val('at') || FamCare.utils.toLocalInput(new Date()),
          payload: {
            weightKg: val('weightKg') ? parseFloat(val('weightKg')) : null,
            heightCm: val('heightCm') ? parseFloat(val('heightCm')) : null,
            headCm: val('headCm') ? parseFloat(val('headCm')) : null,
            notes: val('notes')
          }
        };
      };
    }

    if (tabId === 'bath') {
      const dur = document.createElement('input');
      dur.type = 'number'; dur.className = 'fc-input'; dur.min = '1'; dur.value = '15'; dur.setAttribute('data-field', 'durationMin');
      box.appendChild(field(t('bath.duration'), dur));
      const notes = document.createElement('input');
      notes.type = 'text'; notes.className = 'fc-input'; notes.setAttribute('data-field', 'notes');
      box.appendChild(field(t('bath.notes'), notes));
      const at = document.createElement('input');
      at.type = 'datetime-local'; at.className = 'fc-input'; at.setAttribute('data-field', 'at');
      at.value = FamCare.utils.toLocalInput(new Date());
      box.appendChild(field(t('quickLog.timeLabel') || 'Time', at));
      box._collect = function () {
        const val = function (f) { const el = box.querySelector('[data-field="' + f + '"]'); return el ? el.value : ''; };
        return {
          type: 'bath',
          at: val('at') || FamCare.utils.toLocalInput(new Date()),
          payload: {
            durationMin: parseInt(val('durationMin'), 10) || 0,
            notes: val('notes')
          }
        };
      };
    }

    return box;
  }

  function saveCurrent(panelMap) {
    const panel = panelMap[activeTab];
    if (!panel || !panel._collect) return;
    const data = panel._collect();
    if (!data.at) {
      CoreUIKit.toast(t('quickLog.timeLabel'));
      return;
    }
    if (activeTab === 'temp') {
      if (!FamCare.utils.hasValidTemp(data.payload.tempC)) {
        CoreUIKit.toast(t('quickLog.temp.value'));
        return;
      }
    }
    if (activeTab === 'nappy' && !data.payload.wet && !data.payload.dirty) {
      CoreUIKit.toast(t('quickLog.nappy.wet') + ' / ' + t('quickLog.nappy.dirty'));
      return;
    }

    const atDate = FamCare.utils.fromLocalInput(data.at);
    const atISO = atDate.toISOString();
    const id = FamCare.utils.uid();

    FamCare.store.update(function (s) {
      if (data.type === 'mood' || data.alsoMood) {
        s.moods.push({
          id: id,
          memberId: selectedMemberId,
          at: atISO,
          mood: data.payload.mood,
          emoji: data.payload.emoji,
          notes: data.payload.notes || ''
        });
      }
      if (data.type === 'temp' || data.alsoLog) {
        const activeCases = FamCare.data.activeCasesForMember(s.cases || [], selectedMemberId);
        const caseId = activeCases.length ? activeCases[0].id : null;
        s.logs.push({
          id: FamCare.utils.uid(),
          memberId: selectedMemberId,
          caseId: caseId,
          at: atISO,
          tempC: data.payload.tempC,
          symptoms: Array.isArray(data.payload.symptoms) ? data.payload.symptoms : [],
          notes: data.payload.notes || ''
        });
      }
      // care event for feed/nappy/sleep/temp/mood
      s.care.push({
        id: id + '-care',
        memberId: selectedMemberId,
        type: data.type === 'mood' ? 'mood' : data.type,
        at: atISO,
        payload: data.payload
      });
    });

    CoreUIKit.toast(t('quickLog.saved'));
    close();
  }

  function openQuickLog(memberId, tab) {
    if (open) close();
    buildSheet(memberId, tab);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.quickLog = { open: openQuickLog, close: close };
})();
