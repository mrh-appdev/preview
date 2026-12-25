/* js/pages/today.js — Soft Pastel Bento home */
(function () {
  'use strict';

  function memberStatusLine(m, state, t) {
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

  function illu(name, sizeClass) {
    const d = document.createElement('div');
    d.className = 'fc-illustration' + (sizeClass ? ' ' + sizeClass : '');
    if (window.FamCare && FamCare.illustrations && FamCare.illustrations[name]) {
      d.innerHTML = FamCare.illustrations[name]();
    }
    return d;
  }

  function renderToday(root) {
    const t = FamCare.i18n.t;
    const state = FamCare.store.get();
    const family = state.family || [];
    root.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'fc-page-header fc-full fc-greeting-row';
    const hour = new Date().getHours();
    header.appendChild(illu(hour >= 6 && hour < 18 ? 'sun' : 'moon', 'is-sm'));
    const headText = document.createElement('div');
    const title = document.createElement('h1');
    title.className = 'fc-page-title';
    const greet = document.createElement('span');
    greet.textContent = t(FamCare.utils.greetKey()) + '，';
    const familyLabel = document.createElement('strong');
    familyLabel.textContent = t('today.family');
    title.appendChild(greet);
    title.appendChild(document.createTextNode(' '));
    title.appendChild(familyLabel);
    const sub = document.createElement('p');
    sub.className = 'fc-page-sub';
    sub.textContent = FamCare.utils.todayLabel();
    headText.appendChild(title);
    headText.appendChild(sub);
    header.appendChild(headText);
    root.appendChild(header);

    if (!family.length) {
      const empty = document.createElement('div');
      empty.className = 'lg-glass fc-card-pastel fc-soft-butter fc-empty fc-full';
      empty.appendChild(illu('baby', 'is-lg'));
      const et = document.createElement('div');
      et.className = 'fc-empty-title';
      et.textContent = t('empty.noMembers');
      const ed = document.createElement('div');
      ed.className = 'fc-empty-desc';
      ed.textContent = t('empty.noMembersHint');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lg-btn lg-btn-primary';
      btn.textContent = t('empty.goSettings');
      btn.addEventListener('click', function () { FamCare.router.go('settings'); });
      empty.appendChild(et);
      empty.appendChild(ed);
      empty.appendChild(btn);
      root.appendChild(empty);
      return;
    }

    // Aggregate today stats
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

    // Hero banner
    const banner = document.createElement('div');
    banner.className = 'fc-banner fc-full ' + (feverCount > 0 ? 'fc-banner-danger' : '');
    banner.style.display = 'flex';
    banner.style.alignItems = 'center';
    banner.style.gap = '12px';
    banner.appendChild(illu(feverCount > 0 ? 'cloud' : 'sun', 'is-sm'));
    const banTxt = document.createElement('div');
    banTxt.style.fontWeight = '700';
    banTxt.textContent = feverCount > 0
      ? ('🔥 ' + t('health.feverAlert').replace(/N/g, String(feverCount)))
      : ('✓ ' + t('health.allClear'));
    banner.appendChild(banTxt);
    root.appendChild(banner);

    // Bento stats
    const bento = document.createElement('div');
    bento.className = 'fc-bento fc-full';

    function bentoCard(soft, illName, value, label, onClick) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'lg-glass fc-bento-card ' + soft;
      card.appendChild(illu(illName, 'is-sm'));
      const big = document.createElement('div');
      big.className = 'fc-stat-big';
      big.textContent = String(value);
      const lab = document.createElement('div');
      lab.className = 'fc-stat-label';
      lab.textContent = label;
      card.appendChild(big);
      card.appendChild(lab);
      if (onClick) card.addEventListener('click', onClick);
      return card;
    }

    const sleepH = Math.floor(sleepMin / 60);
    const sleepM = Math.round(sleepMin % 60);
    const sleepLabel = sleepMin > 0 ? (sleepH + 'h ' + sleepM + 'm') : '0';

    bento.appendChild(bentoCard('fc-soft-butter', 'bottle', feedTotal, t('quickLog.tab.feed'), function () {
      FamCare.pages.quickLog.open(null, 'feed');
    }));
    bento.appendChild(bentoCard('fc-soft-mint', 'stars', nappyTotal, t('quickLog.tab.nappy'), function () {
      FamCare.pages.quickLog.open(null, 'nappy');
    }));
    bento.appendChild(bentoCard('fc-soft-sky', 'moon', sleepLabel, t('quickLog.tab.sleep'), function () {
      FamCare.pages.quickLog.open(null, 'sleep');
    }));
    bento.appendChild(bentoCard('fc-soft-lavender', 'pill', pendingAll, t('nav.meds') || t('meds.title'), function () {
      FamCare.router.go('meds');
    }));
    root.appendChild(bento);

    // Members
    const grid = document.createElement('div');
    grid.className = 'fc-member-grid fc-full';
    const softs = ['fc-soft-sky', 'fc-soft-mint', 'fc-soft-butter', 'fc-soft-blush', 'fc-soft-lavender'];
    family.forEach(function (m, i) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'fc-member-card fc-card-pastel ' + softs[i % softs.length];
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '12px';
      const av = document.createElement('div');
      av.className = 'fc-avatar-circle';
      av.style.background = m.color || '#A78BFA';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      const meta = document.createElement('div');
      meta.style.minWidth = '0';
      meta.style.flex = '1';
      const name = document.createElement('div');
      name.className = 'fc-member-name';
      name.style.fontWeight = '800';
      name.textContent = m.name || '';
      const status = document.createElement('div');
      status.className = 'fc-member-status';
      status.style.fontSize = '0.78rem';
      status.style.color = 'var(--fc-muted)';
      status.textContent = memberStatusLine(m, state, t);
      meta.appendChild(name);
      meta.appendChild(status);
      row.appendChild(av);
      row.appendChild(meta);
      card.appendChild(row);
      card.addEventListener('click', function () {
        FamCare.router.go('member/' + m.id);
      });
      grid.appendChild(card);
    });
    root.appendChild(grid);

    // Timeline soft card
    const timeline = document.createElement('div');
    timeline.className = 'lg-glass fc-card-pastel fc-soft-mint fc-full';
    const tlTitle = document.createElement('h2');
    tlTitle.className = 'fc-section-title';
    tlTitle.textContent = t('today.timeline') || t('care.title') || 'Today';
    timeline.appendChild(tlTitle);

    const events = (state.care || []).filter(function (e) {
      return String(e.at || '').slice(0, 10) === today;
    }).sort(function (a, b) {
      return new Date(b.at) - new Date(a.at);
    }).slice(0, 8);

    if (!events.length) {
      const emptyTl = document.createElement('p');
      emptyTl.className = 'fc-page-sub';
      emptyTl.textContent = t('today.status.noRecords');
      timeline.appendChild(emptyTl);
    } else {
      const list = document.createElement('div');
      list.className = 'fc-pill-row';
      events.forEach(function (e) {
        const pill = document.createElement('span');
        pill.className = 'fc-pill';
        const d = new Date(e.at);
        const time = isNaN(d) ? '' : FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes());
        const label = FamCare.data.formatCareEvent
          ? FamCare.data.formatCareEvent(e, t)
          : (e.type || '');
        pill.textContent = time + ' · ' + label;
        list.appendChild(pill);
      });
      timeline.appendChild(list);
    }
    root.appendChild(timeline);
  }

  function renderStub(root) {
    const t = FamCare.i18n.t;
    root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'lg-glass fc-card-pastel fc-soft-lavender fc-full';
    card.appendChild(illu('cloud', 'is-lg'));
    const et = document.createElement('div');
    et.className = 'fc-empty-title';
    et.textContent = t('stub.coming');
    const ed = document.createElement('div');
    ed.className = 'fc-empty-desc';
    ed.textContent = t('stub.desc');
    card.appendChild(et);
    card.appendChild(ed);
    root.appendChild(card);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.today = renderToday;
  window.FamCare.pages.stub = renderStub;
})();
