/* js/pages/care.js */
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


  function t(k) { return FamCare.i18n.t(k); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function render(root) {
    const state = FamCare.store.get();
    const family = state.family || [];
    root.innerHTML = '';
    root.appendChild(el('div', 'fc-page-header fc-full')).appendChild(el('h1', 'fc-page-title', t('care.title')));

    if (!family.length) {
      root.appendChild(el('div', 'lg-glass fc-card-pastel fc-soft-sky fc-empty fc-full', t('empty.noMembers')));
      return;
    }

    let selectedId = family[0].id;
    let selectedDate = FamCare.utils.localDate();

    const memRow = el('div', 'lg-avatar-group fc-full');
    family.forEach(function (m) {
      const b = el('button', 'fc-ql-member' + (m.id === selectedId ? ' is-active' : ''));
      b.type = 'button';
      b.setAttribute('data-id', m.id);
      const av = el('span', 'fc-avatar fc-avatar-sm');
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      b.appendChild(av);
      b.appendChild(el('span', 'fc-ql-member-name', m.name));
      b.addEventListener('click', function () {
        selectedId = m.id;
        memRow.querySelectorAll('.fc-ql-member').forEach(function (x) {
          x.classList.toggle('is-active', x.getAttribute('data-id') === m.id);
        });
        refreshTimeline();
      });
      memRow.appendChild(b);
    });
    root.appendChild(memRow);

    const calCard = el('div', 'lg-glass fc-card-pastel fc-soft-mint fc-full');
    calCard.appendChild(el('h2', 'fc-section-title', t('care.date')));
    const cal = buildCalendar(selectedDate, function (ds) {
      selectedDate = ds;
      refreshTimeline();
    });
    calCard.appendChild(cal);
    root.appendChild(calCard);

    const actions = el('div', 'fc-bigaction fc-full');
    [
      { tab: 'feed', icon: '🍼', label: t('quickLog.tab.feed') },
      { tab: 'nappy', icon: '🧷', label: t('quickLog.tab.nappy') },
      { tab: 'sleep', icon: '😴', label: t('quickLog.tab.sleep') },
      { tab: 'temp', icon: '🌡️', label: t('quickLog.tab.temp') }
    ].forEach(function (a) {
      const b = el('button', 'fc-bigaction-btn fc-card-pastel');
      b.type = 'button';
      b.appendChild(el('span', 'fc-bigaction-icon', a.icon));
      b.appendChild(el('span', null, a.label));
      b.addEventListener('click', function () {
        FamCare.pages.quickLog.open(selectedId, a.tab);
      });
      actions.appendChild(b);
    });
    root.appendChild(actions);

    const tlCard = el('div', 'lg-glass fc-card-pastel fc-soft-mint fc-full');
    const tlTitle = el('h2', 'fc-section-title', t('care.title'));
    tlCard.appendChild(tlTitle);
    const tlBody = el('div', 'fc-care-tl');
    tlCard.appendChild(tlBody);
    root.appendChild(tlCard);

    function refreshTimeline() {
      const st = FamCare.store.get();
      tlBody.innerHTML = '';
      const events = (st.care || []).filter(function (e) {
        return e.memberId === selectedId && FamCare.data.localDateFromISO(e.at) === selectedDate;
      }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
      if (!events.length) {
        tlBody.appendChild(el('p', 'fc-page-sub', t('care.noEvents')));
        return;
      }
      const list = el('div', 'lg-timeline-view');
      events.forEach(function (e) {
        const row = el('div', 'lg-tl-row');
        const d = new Date(e.at);
        const time = FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes());
        row.appendChild(el('span', 'lg-tl-time', time));
        row.appendChild(el('span', 'lg-tl-body', FamCare.data.formatCareEvent(e, t)));
        const del = el('button', 'lg-btn', t('common.delete'));
        del.type = 'button';
        del.addEventListener('click', function () {
          const snapshot = Object.assign({}, e);
          FamCare.store.deleteCare(e.id);
          CoreUIKit.toast(t('common.deleted'), {
            onUndo: function () {
              FamCare.store.addCare(snapshot);
            },
            undoLabel: t('common.undo'),
            timeout: 5000
          });
        });
        row.appendChild(del);
        list.appendChild(row);
      });
      tlBody.appendChild(list);
    }
    refreshTimeline();
  }

  function buildCalendar(initial, onSelect) {
    let view = new Date(initial + 'T00:00:00');
    let selected = initial;
    const today = FamCare.utils.localDate();
    const wrap = el('div', 'lg-calendar');

    function paint() {
      wrap.innerHTML = '';
      const head = el('div', 'fc-cal-head');
      const prev = el('button', 'lg-btn lg-btn-square', '‹');
      prev.type = 'button';
      const next = el('button', 'lg-btn lg-btn-square', '›');
      next.type = 'button';
      const label = el('strong', null, view.getFullYear() + '-' + FamCare.utils.pad2(view.getMonth() + 1));
      const todayBtn = el('button', 'lg-btn', t('nav.today'));
      todayBtn.type = 'button';
      prev.addEventListener('click', function () {
        view.setMonth(view.getMonth() - 1);
        paint();
      });
      next.addEventListener('click', function () {
        view.setMonth(view.getMonth() + 1);
        paint();
      });
      todayBtn.addEventListener('click', function () {
        selected = today;
        view = new Date(today + 'T00:00:00');
        onSelect(selected);
        paint();
      });
      head.appendChild(prev);
      head.appendChild(label);
      head.appendChild(next);
      head.appendChild(todayBtn);
      wrap.appendChild(head);

      const grid = el('div', 'fc-cal-grid');
      ['日', '一', '二', '三', '四', '五', '六'].forEach(function (d) {
        grid.appendChild(el('span', 'fc-cal-dow', d));
      });
      const y = view.getFullYear();
      const m = view.getMonth();
      const first = new Date(y, m, 1);
      const startPad = first.getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      for (let i = 0; i < startPad; i++) grid.appendChild(el('span', 'fc-cal-day is-empty'));
      for (let d = 1; d <= daysInMonth; d++) {
        const ds = y + '-' + FamCare.utils.pad2(m + 1) + '-' + FamCare.utils.pad2(d);
        const btn = el('button', 'fc-cal-day');
        btn.type = 'button';
        btn.textContent = String(d);
        if (ds === today) btn.classList.add('is-today');
        if (ds === selected) btn.classList.add('is-selected');
        if (ds > today) {
          btn.disabled = true;
          btn.classList.add('is-future');
        } else {
          btn.addEventListener('click', function () {
            selected = ds;
            onSelect(selected);
            paint();
          });
        }
        grid.appendChild(btn);
      }
      wrap.appendChild(grid);
    }
    paint();
    return wrap;
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  function careEntry(root) { render(root); }
  careEntry.render = render;
  window.FamCare.pages.care = careEntry;
})();
