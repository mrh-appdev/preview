/* js/pages/health.js — Family Health Overview */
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
    const settings = state.settings || {};
    const tempUnit = settings.tempUnit || 'C';
    root.innerHTML = '';

    const header = el('div', 'fc-page-header fc-full');
    header.appendChild(el('h1', 'fc-page-title', t('health.title')));
    const sub = el('p', 'fc-page-sub', t('health.sub') + ' · ' + FamCare.utils.todayLabel());
    header.appendChild(sub);
    root.appendChild(header);

    if (!family.length) {
      const empty = el('div', 'lg-glass fc-card-pastel fc-soft-butter fc-empty fc-full');
      const ill = el('div', 'fc-illustration is-lg');
      if (window.FamCare && FamCare.illustrations) ill.innerHTML = FamCare.illustrations.cloud();
      else ill.textContent = '👨‍👩‍👧‍👦';
      empty.appendChild(ill);
      empty.appendChild(el('div', 'fc-empty-title', t('empty.noMembers')));
      empty.appendChild(el('div', 'fc-empty-desc', t('empty.noMembersHint')));
      const btn = el('button', 'lg-btn lg-btn-primary', t('empty.goSettings'));
      btn.type = 'button';
      btn.addEventListener('click', function () { FamCare.router.go('settings'); });
      empty.appendChild(btn);
      root.appendChild(empty);
      return;
    }

    let feverCount = 0;
    let totalCases = 0;
    let totalDoses = 0;
    family.forEach(function (m, i) {
      const maxT = FamCare.data.todayMaxTemp(state, m.id);
      if (maxT != null && maxT >= 37.5) feverCount += 1;
      totalCases += FamCare.data.activeCasesForMember(state.cases || [], m.id).length;
      totalDoses += FamCare.data.pendingMedCountToday(state, m.id);
    });

    const summary = el('div', 'fc-health-summary fc-full fc-banner-row');
    summary.appendChild(illu('sun', 'is-sm'));
    if (feverCount > 0) {
      const ban = el('div', 'lg-glass fc-card-pastel fc-soft-blush fc-full');
      ban.textContent = '🔥 ' + t('health.feverAlert').replace(/N/g, String(feverCount)) + ' — ' + t('health.feverAlertDesc');
      summary.appendChild(ban);
    } else {
      const ban = el('div', 'lg-glass fc-card-pastel fc-soft-mint fc-full');
      ban.textContent = '✓ ' + t('health.allClear') + ' — ' + t('health.allClearDesc');
      summary.appendChild(ban);
    }

    const chips = el('div', 'fc-health-summary-chips');
    [
      { label: t('health.summaryFever').replace(/N/g, String(feverCount)), bad: feverCount > 0 },
      { label: t('health.summaryCases').replace(/N/g, String(totalCases)), bad: totalCases > 0 },
      { label: t('health.summaryDoses').replace(/N/g, String(totalDoses)), bad: totalDoses > 0 }
    ].forEach(function (c) {
      const chip = el('span', 'fc-health-badge ' + (c.bad ? 'warn' : 'ok'), c.label);
      chips.appendChild(chip);
    });
    summary.appendChild(chips);
    root.appendChild(summary);

    const grid = el('div', 'fc-health-grid fc-full');
    family.forEach(function (m) {
      const maxT = FamCare.data.todayMaxTemp(state, m.id);
      const cases = FamCare.data.activeCasesForMember(state.cases || [], m.id);
      const doses = FamCare.data.pendingMedCountToday(state, m.id);
      const age = FamCare.data.memberAgeYears(m);

      const card = el('div', 'fc-health-card fc-card-soft ' + (['fc-soft-sky','fc-soft-mint','fc-soft-butter','fc-soft-blush','fc-soft-lavender'][i % 5]));
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', m.name + ' — ' + t('health.viewHealth'));

      const openMember = function () {
        FamCare.router.go('member/' + m.id + '/health');
      };
      card.addEventListener('click', openMember);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openMember();
        }
      });

      const head = el('div', 'fc-health-head');
      const av = el('span', 'fc-health-avatar');
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      head.appendChild(av);
      const meta = el('div', 'fc-health-meta');
      meta.appendChild(el('div', 'fc-health-name', m.name || ''));
      const relKey = 'rel.' + (m.relation || 'other');
      const relLabel = t(relKey) !== relKey ? t(relKey) : (m.relation || '');
      const ageLabel = age != null ? (age + (FamCare.i18n.current === 'en' ? ' yrs' : ' 歲')) : '';
      meta.appendChild(el('div', 'fc-health-rel', [relLabel, ageLabel].filter(Boolean).join(' · ')));
      head.appendChild(meta);

      let tBadge;
      if (maxT == null) {
        tBadge = el('span', 'fc-health-badge muted', t('health.noTemp'));
      } else {
        const lv = FamCare.data.tempLevel(maxT);
        const cls = (lv.token === 'ok') ? 'ok' : (lv.token === 'warn' ? 'warn' : 'fever');
        tBadge = el('span', 'fc-health-badge ' + cls,
          FamCare.utils.formatTemp(maxT, tempUnit) + ' · ' + t('quickLog.temp.level.' + lv.token));
      }
      head.appendChild(tBadge);
      card.appendChild(head);

      const stats = el('div', 'fc-health-stats');

      const sCase = el('div', 'fc-health-stat');
      sCase.appendChild(el('div', 'val', String(cases.length)));
      sCase.appendChild(el('div', 'lbl', cases.length ? t('health.cases') : t('health.noCases')));
      stats.appendChild(sCase);

      const sDose = el('div', 'fc-health-stat');
      sDose.appendChild(el('div', 'val', String(doses)));
      sDose.appendChild(el('div', 'lbl', doses ? t('health.medsDue') : t('health.noMeds')));
      stats.appendChild(sDose);

      const sTemp = el('div', 'fc-health-stat');
      sTemp.appendChild(el('div', 'val', maxT == null ? '—' : FamCare.utils.formatTemp(maxT, tempUnit)));
      sTemp.appendChild(el('div', 'lbl', t('health.maxTemp')));
      stats.appendChild(sTemp);

      card.appendChild(stats);

      if (cases.length) {
        const caseLine = el('div', 'fc-health-case-line');
        caseLine.textContent = '📋 ' + (cases[0].title || t('health.cases')) +
          (cases.length > 1 ? ' +' + (cases.length - 1) : '');
        card.appendChild(caseLine);
      }

      const actions = el('div', 'fc-health-actions');
      const tempBtn = el('button', 'lg-btn', t('health.logTemp'));
      tempBtn.type = 'button';
      tempBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        FamCare.pages.quickLog.open(m.id, 'temp');
      });
      actions.appendChild(tempBtn);

      const detailBtn = el('button', 'lg-btn lg-btn-primary', t('health.viewHealth'));
      detailBtn.type = 'button';
      detailBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        openMember();
      });
      actions.appendChild(detailBtn);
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
