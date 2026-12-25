/* js/pages/health.js — Family Health Overview (usable) */
(function () {
  'use strict';

  function t(k) { return FamCare.i18n.t(k); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function illu(name, sizeClass) {
    const d = el('div', 'fc-illustration' + (sizeClass ? ' ' + sizeClass : ''));
    if (window.FamCare && FamCare.illustrations && FamCare.illustrations[name]) {
      d.innerHTML = FamCare.illustrations[name]();
    }
    return d;
  }

  function render(root) {
    const state = FamCare.store.get();
    const family = state.family || [];
    const tempUnit = (state.settings && state.settings.tempUnit) || 'C';
    root.innerHTML = '';

    // Header + global actions
    const header = el('div', 'fc-page-header fc-full');
    const titles = el('div', null);
    titles.appendChild(el('h1', 'fc-page-title', t('health.title')));
    titles.appendChild(el('p', 'fc-page-sub', t('health.sub') + ' · ' + FamCare.utils.todayLabel()));
    header.appendChild(titles);

    const globalActions = el('div', 'fc-settings-actions');
    function gBtn(label, cls, fn) {
      const b = el('button', cls || 'lg-btn', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      globalActions.appendChild(b);
      return b;
    }
    if (family.length) {
      gBtn(t('health.logTemp'), 'lg-btn', function () {
        FamCare.pages.quickLog.open(family[0].id, 'temp');
      });
      gBtn(t('log.new'), 'lg-btn', function () {
        if (FamCare.pages.forms) {
          FamCare.pages.forms.openLogForm({
            memberId: family[0].id,
            onDone: function () { FamCare.router.go('health'); }
          });
        }
      });
      gBtn(t('case.new'), 'lg-btn lg-btn-primary', function () {
        if (FamCare.pages.forms) {
          FamCare.pages.forms.openCaseForm({
            memberId: family[0].id,
            onDone: function () { FamCare.router.go('health'); }
          });
        }
      });
    }
    header.appendChild(globalActions);
    root.appendChild(header);

    if (!family.length) {
      const empty = el('div', 'lg-glass fc-empty fc-full');
      empty.appendChild(illu('cloud', 'is-lg'));
      empty.appendChild(el('div', 'fc-empty-title', t('empty.noMembers')));
      empty.appendChild(el('div', 'fc-empty-desc', t('empty.noMembersHint')));
      const btn = el('button', 'lg-btn lg-btn-primary', t('empty.goSettings'));
      btn.type = 'button';
      btn.addEventListener('click', function () { FamCare.router.go('settings'); });
      empty.appendChild(btn);
      root.appendChild(empty);
      return;
    }

    // Summary
    let feverCount = 0, totalCases = 0, totalDoses = 0;
    family.forEach(function (m) {
      const maxT = FamCare.data.todayMaxTemp(state, m.id);
      if (maxT != null && maxT >= 37.5) feverCount += 1;
      totalCases += FamCare.data.activeCasesForMember(state.cases || [], m.id).length;
      totalDoses += FamCare.data.pendingMedCountToday(state, m.id);
    });

    const summary = el('div', 'lg-glass fc-banner fc-full' + (feverCount > 0 ? ' fc-banner-danger' : ''));
    summary.appendChild(illu(feverCount > 0 ? 'cloud' : 'sun', 'is-sm'));
    const sumText = el('div', null);
    sumText.appendChild(el('div', null, feverCount > 0
      ? ('🔥 ' + t('health.feverAlert').replace(/N/g, String(feverCount)))
      : ('✓ ' + t('health.allClear'))));
    sumText.appendChild(el('div', 'fc-page-sub', feverCount > 0 ? t('health.feverAlertDesc') : t('health.allClearDesc')));
    summary.appendChild(sumText);
    root.appendChild(summary);

    const chips = el('div', 'fc-pill-row fc-full');
    [
      t('health.summaryFever').replace(/N/g, String(feverCount)),
      t('health.summaryCases').replace(/N/g, String(totalCases)),
      t('health.summaryDoses').replace(/N/g, String(totalDoses))
    ].forEach(function (label) {
      chips.appendChild(el('span', 'fc-pill lg-glass', label));
    });
    root.appendChild(chips);

    // Member cards
    const softs = ['fc-soft-sky', 'fc-soft-mint', 'fc-soft-butter', 'fc-soft-blush', 'fc-soft-lavender'];
    const grid = el('div', 'fc-health-grid fc-full');

    family.forEach(function (m, i) {
      const maxT = FamCare.data.todayMaxTemp(state, m.id);
      const cases = FamCare.data.activeCasesForMember(state.cases || [], m.id);
      const doses = FamCare.data.pendingMedCountToday(state, m.id);
      const age = FamCare.data.memberAgeYears(m);

      const card = el('div', 'lg-glass fc-health-card ' + softs[i % softs.length]);
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', m.name || '');

      const head = el('div', 'fc-member-row');
      const av = el('div', 'fc-avatar-circle');
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      head.appendChild(av);
      const meta = el('div', null);
      meta.style.flex = '1';
      meta.appendChild(el('div', 'fc-health-name', m.name || ''));
      const relKey = 'rel.' + (m.relation || 'other');
      const relLabel = t(relKey) !== relKey ? t(relKey) : (m.relation || '');
      const ageLabel = age != null ? (age + (FamCare.i18n.current === 'en' ? ' yrs' : ' 歲')) : '';
      meta.appendChild(el('div', 'fc-page-sub', [relLabel, ageLabel].filter(Boolean).join(' · ')));
      head.appendChild(meta);

      if (maxT == null) {
        head.appendChild(el('span', 'fc-pill', t('health.noTemp')));
      } else {
        const lv = FamCare.data.tempLevel(maxT);
        const token = (lv && lv.token) || 'ok';
        head.appendChild(el('span', 'fc-pill', FamCare.utils.formatTemp(maxT, tempUnit) + ' · ' + token));
      }
      card.appendChild(head);

      // stats row
      const stats = el('div', 'fc-health-stats');
      [
        [String(cases.length), cases.length ? t('health.cases') : t('health.noCases')],
        [String(doses), doses ? t('health.medsDue') : t('health.noMeds')],
        [maxT == null ? '—' : FamCare.utils.formatTemp(maxT, tempUnit), t('health.maxTemp')]
      ].forEach(function (pair) {
        const s = el('div', 'fc-health-stat lg-glass');
        s.appendChild(el('div', 'fc-stat-big', pair[0]));
        s.appendChild(el('div', 'fc-stat-label', pair[1]));
        stats.appendChild(s);
      });
      card.appendChild(stats);

      if (cases.length) {
        card.appendChild(el('div', 'fc-page-sub', '📋 ' + (cases[0].title || '') + (cases.length > 1 ? ' +' + (cases.length - 1) : '')));
      }

      // Actions — always visible, stopPropagation so card doesn't steal
      const actions = el('div', 'fc-health-actions');
      function act(label, primary, fn) {
        const b = el('button', primary ? 'lg-btn lg-btn-primary' : 'lg-btn', label);
        b.type = 'button';
        b.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          fn();
        });
        actions.appendChild(b);
      }
      act(t('health.logTemp'), false, function () {
        FamCare.pages.quickLog.open(m.id, 'temp');
      });
      act(t('log.new'), false, function () {
        if (FamCare.pages.forms) {
          FamCare.pages.forms.openLogForm({
            memberId: m.id,
            onDone: function () { FamCare.router.go('health'); }
          });
        }
      });
      act(t('case.new'), false, function () {
        if (FamCare.pages.forms) {
          FamCare.pages.forms.openCaseForm({
            memberId: m.id,
            onDone: function () { FamCare.router.go('health'); }
          });
        }
      });
      act(t('health.viewHealth'), true, function () {
        FamCare.router.go('member/' + m.id + '/health');
      });
      card.appendChild(actions);
      grid.appendChild(card);
    });
    root.appendChild(grid);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  function healthEntry(root) { render(root); }
  healthEntry.render = render;
  window.FamCare.pages.health = healthEntry;
})();
