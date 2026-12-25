/* js/pages/today.js — Liquid Glass home (2026/27) */
(function () {
  'use strict';

  function t(k) { return FamCare.i18n.t(k); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function memberStatusLine(m, state) {
    const maxT = FamCare.data.todayMaxTemp(state, m.id);
    if (maxT != null && maxT >= 37.5) return '🔥 ' + t('today.status.fever');
    const pending = FamCare.data.pendingMedCountToday(state, m.id);
    if (pending > 0) return '💊 ' + t('today.status.medsDue').replace(/N/g, String(pending));
    const today = FamCare.utils.localDate();
    const sum = FamCare.data.careSummary(m, state.care || [], today);
    if (sum.feedCount || sum.nappyCount || sum.sleepMin) {
      const bits = [];
      if (sum.feedCount) bits.push(sum.feedCount + ' ' + t('today.status.feedsUnit'));
      if (sum.nappyCount) bits.push(sum.nappyCount + ' ' + t('today.status.nappiesUnit'));
      return bits.join(' · ') || t('today.status.noRecords');
    }
    return t('today.status.noRecords');
  }

  function renderToday(root) {
    const state = FamCare.store.get();
    const family = state.family || [];
    root.innerHTML = '';

    const header = el('div', 'fc-page-header fc-full');
    const headText = el('div', null);
    const title = el('h1', 'fc-page-title');
    title.appendChild(document.createTextNode(t(FamCare.utils.greetKey()) + ' · '));
    const strong = document.createElement('strong');
    strong.textContent = t('today.family');
    title.appendChild(strong);
    headText.appendChild(title);
    headText.appendChild(el('p', 'fc-page-sub', FamCare.utils.todayLabel()));
    header.appendChild(headText);
    root.appendChild(header);

    if (!family.length) {
      const empty = el('div', 'lg-glass fc-empty fc-full');
      empty.appendChild(el('div', 'fc-empty-title', t('empty.noMembers')));
      empty.appendChild(el('div', 'fc-empty-desc', t('empty.noMembersHint')));
      const btn = el('button', 'lg-btn lg-btn-primary', t('empty.goSettings'));
      btn.type = 'button';
      btn.addEventListener('click', function () { FamCare.router.go('settings'); });
      empty.appendChild(btn);
      root.appendChild(empty);
      return;
    }

    const today = FamCare.utils.localDate();
    let feedTotal = 0, nappyTotal = 0, sleepMin = 0, pendingAll = 0, feverCount = 0;
    family.forEach(function (m) {
      const sum = FamCare.data.careSummary(m, state.care || [], today);
      feedTotal += sum.feedCount || 0;
      nappyTotal += sum.nappyCount || 0;
      sleepMin += sum.sleepMin || 0;
      pendingAll += FamCare.data.pendingMedCountToday(state, m.id);
      const maxT = FamCare.data.todayMaxTemp(state, m.id);
      if (maxT != null && maxT >= 37.5) feverCount += 1;
    });

    const banner = el('div', 'lg-glass fc-banner fc-full' + (feverCount > 0 ? ' fc-banner-danger' : ''));
    banner.textContent = feverCount > 0
      ? ('🔥 ' + t('health.feverAlert').replace(/N/g, String(feverCount)))
      : ('✓ ' + t('health.allClear'));
    root.appendChild(banner);

    const bento = el('div', 'fc-bento fc-full');
    function tile(value, label, onClick) {
      const card = el('button', 'lg-glass fc-bento-card');
      card.type = 'button';
      card.appendChild(el('div', 'fc-stat-big', String(value)));
      card.appendChild(el('div', 'fc-stat-label', label));
      if (onClick) card.addEventListener('click', onClick);
      return card;
    }
    const sleepH = Math.floor(sleepMin / 60);
    const sleepM = Math.round(sleepMin % 60);
    const sleepLabel = sleepMin > 0 ? (sleepH + 'h ' + sleepM + 'm') : '0';
    bento.appendChild(tile(feedTotal, t('quickLog.tab.feed'), function () {
      FamCare.pages.quickLog.open(null, 'feed');
    }));
    bento.appendChild(tile(nappyTotal, t('quickLog.tab.nappy'), function () {
      FamCare.pages.quickLog.open(null, 'nappy');
    }));
    bento.appendChild(tile(sleepLabel, t('quickLog.tab.sleep'), function () {
      FamCare.pages.quickLog.open(null, 'sleep');
    }));
    bento.appendChild(tile(pendingAll, t('meds.title') || t('nav.meds'), function () {
      FamCare.router.go('meds');
    }));
    root.appendChild(bento);

    const grid = el('div', 'fc-member-grid fc-full');
    family.forEach(function (m) {
      const card = el('button', 'lg-glass fc-member-card');
      card.type = 'button';
      const row = el('div', 'fc-member-row');
      const av = el('div', 'fc-avatar-circle');
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      const meta = el('div', null);
      meta.style.flex = '1';
      meta.appendChild(el('div', 'fc-member-name', m.name || ''));
      meta.appendChild(el('div', 'fc-page-sub', memberStatusLine(m, state)));
      row.appendChild(av);
      row.appendChild(meta);
      card.appendChild(row);
      card.addEventListener('click', function () {
        FamCare.router.go('member/' + m.id);
      });
      grid.appendChild(card);
    });
    root.appendChild(grid);

    const timeline = el('div', 'lg-glass fc-card fc-full');
    timeline.appendChild(el('h2', 'fc-section-title', t('today.timeline') || t('care.title') || 'Today'));
    const events = (state.care || []).filter(function (e) {
      return String(e.at || '').slice(0, 10) === today;
    }).sort(function (a, b) {
      return new Date(b.at) - new Date(a.at);
    }).slice(0, 10);

    if (!events.length) {
      timeline.appendChild(el('p', 'fc-page-sub', t('today.status.noRecords')));
    } else {
      const list = el('div', 'lg-timeline-view');
      events.forEach(function (e) {
        const row = el('div', 'lg-tl-row');
        const d = new Date(e.at);
        const time = isNaN(d) ? '' : FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes());
        row.appendChild(el('span', 'lg-tl-time', time));
        row.appendChild(el('span', 'lg-tl-body', FamCare.data.formatCareEvent(e, t)));
        list.appendChild(row);
      });
      timeline.appendChild(list);
    }
    root.appendChild(timeline);
  }

  function renderStub(root) {
    root.innerHTML = '';
    const card = el('div', 'lg-glass fc-empty fc-full');
    card.appendChild(el('div', 'fc-empty-title', t('stub.coming')));
    card.appendChild(el('div', 'fc-empty-desc', t('stub.desc')));
    root.appendChild(card);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.today = renderToday;
  window.FamCare.pages.stub = renderStub;
})();
