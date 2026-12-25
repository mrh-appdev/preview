/* js/pages/member.js — Member detail with tabs */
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

  function render(root, memberId, initialTab) {
    const state = FamCare.store.get();
    const member = (state.family || []).find(function (m) { return m.id === memberId; });
    root.innerHTML = '';

    const back = el('button', 'fc-back fc-full');
    back.type = 'button';
    back.textContent = '← ' + t('member.back');
    back.addEventListener('click', function () { FamCare.router.go('today'); });
    root.appendChild(back);

    if (!member) {
      const empty = el('div', 'lg-glass fc-card-pastel fc-card fc-empty fc-full', t('member.notFound'));
      root.appendChild(empty);
      return;
    }

    const head = el('div', 'lg-glass fc-card-pastel fc-soft-lavender fc-card fc-member-detail fc-full');
    head.appendChild(illu('baby', 'is-sm'));
    // head

    const av = el('div', 'fc-avatar');
    av.style.background = member.color || 'var(--primary)';
    av.textContent = member.avatar || (member.name ? member.name.charAt(0) : '?');
    head.appendChild(av);
    head.appendChild(el('h1', 'fc-page-title', member.name || ''));
    const relKey = 'rel.' + (member.relation || 'other');
    head.appendChild(el('p', 'fc-page-sub', t(relKey) !== relKey ? t(relKey) : (member.relation || '')));
    root.appendChild(head);

    const validTabs = ['overview', 'care', 'health', 'profile'];
    const age = FamCare.data.memberAgeYears(member);
    const defaultTab = (initialTab && validTabs.indexOf(initialTab) !== -1)
      ? initialTab
      : ((age != null && age < 1) ? 'care' : 'overview');

    const tabBar = el('div', 'lg-tabs-bar fc-full');
    tabBar.setAttribute('role', 'tablist');
    tabBar.setAttribute('aria-label', t('member.tabs'));
    const tabs = [
      { id: 'overview', label: t('member.tab.overview') },
      { id: 'care', label: t('member.tab.care') },
      { id: 'health', label: t('member.tab.health') },
      { id: 'profile', label: t('member.tab.profile') }
    ];
    const panels = {};
    tabs.forEach(function (tb) {
      const btn = el('button', 'lg-tab-btn' + (tb.id === defaultTab ? ' is-active' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', tb.id === defaultTab ? 'true' : 'false');
      btn.setAttribute('aria-controls', 'panel-' + tb.id);
      btn.id = 'tab-' + tb.id;
      btn.setAttribute('data-tab', tb.id);
      btn.textContent = tb.label;
      btn.addEventListener('click', function () {
        tabBar.querySelectorAll('.lg-tab-btn').forEach(function (b) {
          const on = b.getAttribute('data-tab') === tb.id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== tb.id; });
        if (tb.id === 'health') drawTempChart(panels.health, member, state);
      });
      tabBar.appendChild(btn);
    });
    root.appendChild(tabBar);

    panels.overview = buildOverview(member, state);
    panels.care = buildCare(member, state);
    panels.health = buildHealth(member, state);
    panels.profile = buildProfile(member, state);
    Object.keys(panels).forEach(function (k) {
      panels[k].hidden = k !== defaultTab;
      panels[k].classList.add('fc-full');
      panels[k].setAttribute('role', 'tabpanel');
      panels[k].setAttribute('aria-labelledby', 'tab-' + k);
      panels[k].id = 'panel-' + k;
      root.appendChild(panels[k]);
    });
    if (defaultTab === 'health') drawTempChart(panels.health, member, state);
  }

  function buildOverview(member, state) {
    const box = el('div', 'lg-tab-panel');
    const today = FamCare.utils.localDate();
    const sum = FamCare.data.careSummary(member, state.care, today);
    const card = el('div', 'lg-glass fc-card-pastel fc-soft-butter');
    card.appendChild(illu('heart', 'is-sm'));
    card.appendChild(el('h2', 'fc-section-title', t('member.todaySummary')));
    const grid = el('div', 'fc-summary-grid');
    [
      ['🍼', sum.feedCount],
      ['🥛', sum.milkMl + 'ml'],
      ['🧷', sum.nappyCount],
      ['😴', Math.floor(sum.sleepMin / 60) + 'h' + (sum.sleepMin % 60) + 'm']
    ].forEach(function (row) {
      const cell = el('div', 'fc-summary-cell');
      cell.appendChild(el('span', null, row[0]));
      cell.appendChild(el('strong', null, String(row[1])));
      grid.appendChild(cell);
    });
    card.appendChild(grid);
    box.appendChild(card);

    const maxT = FamCare.data.todayMaxTemp(state, member.id);
    if (maxT != null && maxT >= 37.5) {
      const ban = el('div', 'fc-banner fc-banner-danger');
      const unit = (state.settings && state.settings.tempUnit) || 'C';
      ban.textContent = '🔥 ' + FamCare.utils.formatTemp(maxT, unit) + ' — ' + t('today.status.fever');
      box.appendChild(ban);
    }

    const cases = FamCare.data.activeCasesForMember(state.cases, member.id);
    if (cases.length) {
      cases.forEach(function (c) {
        const cc = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
        cc.appendChild(el('strong', null, c.title || 'Case'));
        cc.appendChild(el('p', 'fc-page-sub', c.status || 'active'));
        box.appendChild(cc);
      });
    }
    return box;
  }

  function buildCare(member, state) {
    const box = el('div', 'lg-tab-panel');
    const group = FamCare.data.ageGroup(member);
    let actions = [];
    if (group === 'infant') {
      actions = [
        { tab: 'feed', label: t('quickLog.tab.feed'), soft: 'fc-soft-butter', ill: 'bottle' },
        { tab: 'nappy', label: t('quickLog.tab.nappy'), soft: 'fc-soft-mint', ill: 'stars' },
        { tab: 'sleep', label: t('quickLog.tab.sleep'), soft: 'fc-soft-sky', ill: 'moon' },
        { tab: 'temp', label: t('quickLog.tab.temp'), soft: 'fc-soft-lavender', ill: 'thermometer' },
        { tab: 'mood', label: t('quickLog.tab.mood'), soft: 'fc-soft-blush', ill: 'heart' }
      ];
    } else if (group === 'toddler') {
      actions = [
        { tab: 'feed', label: t('quickLog.tab.feed'), soft: 'fc-soft-butter', ill: 'bottle' },
        { tab: 'nappy', label: t('quickLog.tab.nappy'), soft: 'fc-soft-mint', ill: 'stars' },
        { tab: 'sleep', label: t('quickLog.tab.sleep'), soft: 'fc-soft-sky', ill: 'moon' },
        { tab: 'temp', label: t('quickLog.tab.temp'), soft: 'fc-soft-lavender', ill: 'thermometer' },
        { tab: 'mood', label: t('quickLog.tab.mood'), soft: 'fc-soft-blush', ill: 'heart' }
      ];
    } else {
      actions = [
        { tab: 'feed', label: t('quickLog.tab.feed'), soft: 'fc-soft-butter', ill: 'bottle' },
        { tab: 'sleep', label: t('quickLog.tab.sleep'), soft: 'fc-soft-sky', ill: 'moon' },
        { tab: 'temp', label: t('quickLog.tab.temp'), soft: 'fc-soft-lavender', ill: 'thermometer' },
        { tab: 'mood', label: t('quickLog.tab.mood'), soft: 'fc-soft-blush', ill: 'heart' }
      ];
    }
    const grid = el('div', 'fc-bigaction');
    actions.forEach(function (a) {
      const b = el('button', 'fc-bigaction-btn fc-card-pastel');
      b.type = 'button';
      b.appendChild(el('span', 'fc-bigaction-icon', a.icon));
      b.appendChild(el('span', null, a.label));
      b.addEventListener('click', function () {
        FamCare.pages.quickLog.open(member.id, a.tab);
      });
      grid.appendChild(b);
    });
    box.appendChild(grid);

    const today = FamCare.utils.localDate();
    const events = (state.care || []).filter(function (e) {
      return e.memberId === member.id && FamCare.data.localDateFromISO(e.at) === today;
    }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); });

    const tl = el('div', 'lg-glass fc-card-pastel fc-soft-mint');
    tl.appendChild(el('h2', 'fc-section-title', t('member.tab.care')));
    if (!events.length) {
      tl.appendChild(el('p', 'fc-page-sub', t('member.noCare')));
    } else {
      const list = el('div', 'lg-timeline-view');
      events.forEach(function (e) {
        const row = el('div', 'lg-tl-row');
        const d = new Date(e.at);
        const time = FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes());
        row.appendChild(el('span', 'lg-tl-time', time));
        row.appendChild(el('span', 'lg-tl-body', FamCare.data.formatCareEvent(e, t)));
        list.appendChild(row);
      });
      tl.appendChild(list);
    }
    box.appendChild(tl);
    return box;
  }

  function buildHealth(member, state) {
    const box = el('div', 'lg-tab-panel');
    const bar = el('div', 'fc-settings-actions');
    function hb(label, primary, fn) {
      const b = el('button', primary ? 'lg-btn lg-btn-primary' : 'lg-btn', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      bar.appendChild(b);
    }
    hb(t('health.logTemp'), false, function () {
      FamCare.pages.quickLog.open(member.id, 'temp');
    });
    hb(t('log.new'), false, function () {
      if (FamCare.pages.forms) FamCare.pages.forms.openLogForm({
        memberId: member.id,
        onDone: function () { FamCare.router.go('member/' + member.id + '/health'); }
      });
    });
    hb(t('case.new'), true, function () {
      if (FamCare.pages.forms) FamCare.pages.forms.openCaseForm({
        memberId: member.id,
        onDone: function () { FamCare.router.go('member/' + member.id + '/health'); }
      });
    });
    box.appendChild(bar);
    const chartCard = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
    chartCard.appendChild(illu('thermometer', 'is-sm'));
    chartCard.appendChild(el('h2', 'fc-section-title', t('quickLog.tab.temp')));
    const chartBox = el('div', 'lg-chart-box');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-temp-chart', '1');
    chartBox.appendChild(canvas);
    chartCard.appendChild(chartBox);
    box.appendChild(chartCard);

    const today = FamCare.utils.localDate();
    const medsCard = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
    medsCard.appendChild(el('h2', 'fc-section-title', t('meds.title')));
    const list = el('div', 'lg-todo-list');
    let count = 0;
    (state.meds || []).forEach(function (med) {
      if (med.archived) return;
      if (!med.caseId && !med.memberId) return;
      if (med.caseId) {
        const cs = (state.cases || []).find(function (c) { return c.id === med.caseId; });
        if (cs && cs.memberId !== member.id) return;
      }
      if (med.memberId && med.memberId !== member.id) return;
      FamCare.data.doseSlots(med, today).forEach(function (slot) {
        if (slot.status !== 'pending') return;
        count += 1;
        const row = el('div', 'lg-todo-row');
        row.textContent = med.name + (med.dosage ? ' · ' + med.dosage : '') + ' · ' + (slot.time || 'PRN');
        list.appendChild(row);
      });
    });
    if (!count) medsCard.appendChild(el('p', 'fc-page-sub', t('member.noMeds')));
    else medsCard.appendChild(list);
    box.appendChild(medsCard);
    return box;
  }

  function drawTempChart(panel, member, state) {
    const canvas = panel.querySelector('canvas[data-temp-chart]');
    if (!canvas || typeof Chart === 'undefined') return;
    if (canvas._chart) { canvas._chart.destroy(); canvas._chart = null; }

    const points = [];
    (state.logs || []).forEach(function (log) {
      if (log.tempC == null) return;
      if (log.memberId && log.memberId !== member.id) return;
      if (log.caseId) {
        const cs = (state.cases || []).find(function (c) { return c.id === log.caseId; });
        if (cs && cs.memberId !== member.id) return;
      }
      points.push({ at: log.at, temp: parseFloat(log.tempC) });
    });
    (state.care || []).forEach(function (e) {
      if (e.type !== 'temp' || e.memberId !== member.id) return;
      const tc = parseFloat((e.payload || {}).tempC);
      if (!isNaN(tc)) points.push({ at: e.at, temp: tc });
    });
    points.sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
    const last = points.slice(-20);
    if (!last.length) return;

    const labels = last.map(function (p) {
      const d = new Date(p.at);
      return FamCare.utils.pad2(d.getMonth() + 1) + '/' + FamCare.utils.pad2(d.getDate()) + ' ' +
        FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes());
    });
    const data = last.map(function (p) { return p.temp; });
    const colors = last.map(function (p) {
      const tok = FamCare.data.tempLevel(p.temp).token;
      return { ok: '#15803d', warn: '#d97706', fever: '#ea580c', high: '#dc2626', none: '#64748b' }[tok] || '#64748b';
    });

    canvas._chart = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: '°C',
          data: data,
          borderColor: (getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#A78BFA'),
          backgroundColor: 'transparent',
          pointBackgroundColor: colors,
          pointRadius: 5,
          tension: 0.25
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const unit = (state.settings && state.settings.tempUnit) || 'C';
                return FamCare.utils.formatTemp(ctx.parsed.y, unit);
              }
            }
          }
        },
        scales: {
          y: {
            min: 35,
            max: 41,
            ticks: {
              callback: function (v) {
                return v + '°C';
              }
            },
            grid: {
              color: function (ctx) {
                const v = ctx.tick.value;
                if (v === 37.5) return 'rgba(217,119,6,0.5)';
                if (v === 38) return 'rgba(234,88,12,0.5)';
                if (v === 39) return 'rgba(220,38,38,0.5)';
                return 'rgba(0,0,0,0.06)';
              }
            }
          }
        }
      }
    });
  }

  function buildProfile(member, state) {
    const box = el('div', 'lg-tab-panel');
    const card = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
    card.appendChild(el('h2', 'fc-section-title', t('member.allergy')));
    card.appendChild(el('p', null, member.allergies || '—'));
    card.appendChild(el('h2', 'fc-section-title', t('member.history')));
    card.appendChild(el('p', null, member.history || '—'));
    card.appendChild(el('h2', 'fc-section-title', t('member.vaccines')));
    const vax = (state.vaccines || []).filter(function (v) { return v.memberId === member.id; });
    if (!vax.length) card.appendChild(el('p', 'fc-page-sub', '—'));
    else {
      vax.forEach(function (v) {
        const row = el('div', 'lg-tl-row');
        row.textContent = (v.name || 'Vaccine') + (v.date ? ' · ' + v.date : '');
        card.appendChild(row);
      });
    }
    box.appendChild(card);
    
    // Phase 5 profile actions + lists
    const p5 = el('div', 'lg-glass fc-card-pastel fc-soft-lavender');
    p5.appendChild(el('h3', 'fc-section-title', t('member.editProfile')));
    const months = FamCare.data.ageInMonths(member);
    if (months != null) p5.appendChild(el('p', 'fc-page-sub', t('member.age.months').replace('N', String(months))));
    p5.appendChild(el('p', 'fc-page-sub', t('member.dob') + ': ' + (member.dob || '—')));
    p5.appendChild(el('p', 'fc-page-sub', t('member.allergies') + ': ' + (member.allergies || '—')));
    p5.appendChild(el('p', 'fc-page-sub', t('member.history') + ': ' + (member.history || '—')));
    const actions = el('div', 'fc-pill-row');
    function addBtn(label, fn) {
      const b = el('button', 'lg-btn', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      actions.appendChild(b);
    }
    addBtn(t('case.new'), function () {
      FamCare.pages.forms.openCaseForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/profile'); } });
    });
    addBtn(t('med.new'), function () {
      FamCare.pages.forms.openMedForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/profile'); } });
    });
    addBtn(t('vaccine.new'), function () {
      FamCare.pages.forms.openVaccineForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/profile'); } });
    });
    addBtn(t('log.new'), function () {
      FamCare.pages.forms.openLogForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/health'); } });
    });
    addBtn(t('quickLog.tab.growth'), function () {
      FamCare.pages.forms.openGrowthForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/care'); } });
    });
    addBtn(t('quickLog.tab.bath'), function () {
      FamCare.pages.forms.openBathForm({ memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/care'); } });
    });
    p5.appendChild(actions);
    box.appendChild(p5);

    const cases = FamCare.data.casesForMember(state, member.id, true);
    const caseBox = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
    caseBox.appendChild(el('h3', 'fc-section-title', t('case.title')));
    if (!cases.length) caseBox.appendChild(el('p', 'fc-page-sub', t('case.none')));
    else cases.forEach(function (c) {
      const row = el('div', 'lg-todo-row');
      row.appendChild(el('strong', null, c.title));
      row.appendChild(el('span', 'fc-page-sub', t('case.status.' + (c.status || 'active'))));
      const edit = el('button', 'lg-btn', t('common.edit'));
      edit.type = 'button';
      edit.addEventListener('click', function () {
        FamCare.pages.forms.openCaseForm({ case: c, memberId: member.id, onDone: function () { FamCare.router.go('member/' + member.id + '/profile'); } });
      });
      const close = el('button', 'lg-btn', c.status === 'closed' ? t('case.reopen') : t('case.close'));
      close.type = 'button';
      close.addEventListener('click', function () {
        FamCare.store.updateCase(c.id, {
          status: c.status === 'closed' ? 'active' : 'closed',
          endDate: c.status === 'closed' ? '' : FamCare.utils.localDate()
        });
        FamCare.router.go('member/' + member.id + '/profile');
      });
      row.appendChild(edit);
      row.appendChild(close);
      caseBox.appendChild(row);
    });
    box.appendChild(caseBox);

    const vaxList = (state.vaccines || []).filter(function (v) { return v.memberId === member.id; });
    const vBox = el('div', 'lg-glass fc-card-pastel fc-soft-mint');
    vBox.appendChild(el('h3', 'fc-section-title', t('member.vaccines')));
    if (!vaxList.length) vBox.appendChild(el('p', 'fc-page-sub', t('vaccine.none')));
    else vaxList.forEach(function (v) {
      const row = el('div', 'lg-todo-row');
      row.appendChild(el('strong', null, v.name));
      row.appendChild(el('span', 'fc-page-sub', (v.date || '') + ' · #' + (v.doseNo || 1)));
      const del = el('button', 'lg-btn', t('common.delete'));
      del.type = 'button';
      del.addEventListener('click', function () {
        FamCare.store.deleteVaccine(v.id);
        CoreUIKit.toast(t('common.deleted'));
        FamCare.router.go('member/' + member.id + '/profile');
      });
      row.appendChild(del);
      vBox.appendChild(row);
    });
    box.appendChild(vBox);


    return box;
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  // Override Phase 1 stub: support both .render and direct call
  function memberEntry(root, id, tab) { render(root, id, tab); }
  memberEntry.render = render;
  window.FamCare.pages.member = memberEntry;
})();
