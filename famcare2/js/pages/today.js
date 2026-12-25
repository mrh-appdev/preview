(function () {
  'use strict';


  function memberStatusLine(m, state, t) {
    const maxT = FamCare.data.todayMaxTemp(state, m.id);
    if (maxT != null && maxT >= 37.5) return '🔥 ' + t('today.status.fever');
    const pending = FamCare.data.pendingMedCountToday(state, m.id);
    if (pending > 0) return '💊 ' + t('today.status.medsDue').replace(/N/g, String(pending));
    const today = FamCare.utils.localDate();
    const sum = FamCare.data.careSummary(m, state.care, today);
    if (sum.feedCount || sum.nappyCount || sum.sleepMin) {
      const bits = [];
      if (sum.feedCount) bits.push(sum.feedCount + ' ' + t('today.status.feedsUnit'));
      if (sum.nappyCount) bits.push(sum.nappyCount + ' ' + t('today.status.nappiesUnit'));
      return bits.join(' · ') || t('today.status.noRecords');
    }
    return t('today.status.noRecords');
  }

  function renderToday(root) {
    const t = FamCare.i18n.t;
    const state = FamCare.store.get();
    const family = state.family || [];
    root.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'fc-page-header fc-full fc-greeting-row';
    const title = document.createElement('h1');
    title.className = 'fc-page-title';
    const greet = document.createElement('span');
    greet.textContent = t(FamCare.utils.greetKey()) + '，';
    const familyLabel = document.createElement('strong');
    familyLabel.textContent = t('today.family');
    title.appendChild(greet);
    title.appendChild(familyLabel);
    const sub = document.createElement('p');
    sub.className = 'fc-page-sub';
    sub.textContent = FamCare.utils.todayLabel();
    const ill = document.createElement('div');
    ill.className = 'fc-illustration is-sm';
    if (window.FamCare && FamCare.illustrations) {
      const h = new Date().getHours();
      ill.innerHTML = (h >= 6 && h < 18) ? FamCare.illustrations.sun() : FamCare.illustrations.moon();
    }
    header.appendChild(ill);
    const headText = document.createElement('div');
    headText.appendChild(title);
    headText.appendChild(sub);
    header.appendChild(headText);
    root.appendChild(header);

    if (!family.length) {
      const empty = document.createElement('div');
      empty.className = 'fc-card-soft fc-soft-butter fc-empty fc-full';
      const emoji = document.createElement('div');
      emoji.className = 'fc-illustration is-lg';
      if (window.FamCare && FamCare.illustrations) { emoji.innerHTML = FamCare.illustrations.baby(); } else { emoji.textContent = '👶'; }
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
      empty.appendChild(emoji);
      empty.appendChild(et);
      empty.appendChild(ed);
      empty.appendChild(btn);
      root.appendChild(empty);
      return;
    }

    const banner = document.createElement('div');
    banner.className = 'fc-banner fc-full';
    const checkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    checkSvg.setAttribute('class', 'fc-icon');
    checkSvg.setAttribute('viewBox', '0 0 24 24');
    checkSvg.setAttribute('fill', 'none');
    checkSvg.setAttribute('stroke', 'currentColor');
    checkSvg.setAttribute('stroke-width', '2');
    checkSvg.setAttribute('stroke-linecap', 'round');
    checkSvg.setAttribute('stroke-linejoin', 'round');
    const checkPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    checkPath.setAttribute('d', 'M20 6 9 17l-5-5');
    checkSvg.appendChild(checkPath);
    banner.appendChild(checkSvg);
    const bannerText = document.createElement('span');
    bannerText.textContent = t('today.allClear');
    banner.appendChild(bannerText);
    root.appendChild(banner);

    const grid = document.createElement('div');
    grid.className = 'fc-member-grid fc-full';
    family.forEach(function (m, i) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'fc-member-card fc-card-soft ' + (['fc-soft-sky','fc-soft-mint','fc-soft-butter','fc-soft-blush','fc-soft-lavender'][i % 5]);
      card.setAttribute('data-member-id', m.id);
      const av = document.createElement('div');
      av.className = 'fc-avatar';
      av.style.background = m.color || 'var(--primary)';
      av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
      const name = document.createElement('div');
      name.className = 'fc-member-name';
      name.textContent = m.name || '';
      const rel = document.createElement('div');
      rel.className = 'fc-member-rel';
      const relKey = 'rel.' + (m.relation || 'other');
      rel.textContent = t(relKey) !== relKey ? t(relKey) : (m.relation || '');
      const status = document.createElement('div');
      status.className = 'fc-member-status';
      status.textContent = memberStatusLine(m, state, t);
      card.appendChild(av);
      card.appendChild(name);
      card.appendChild(rel);
      card.appendChild(status);
      card.addEventListener('click', function () {
        FamCare.router.go('member/' + m.id);
      });
      grid.appendChild(card);
    });
    root.appendChild(grid);

    const timeline = document.createElement('div');
    timeline.className = 'fc-card-soft fc-soft-mint fc-full';
    const tlTitle = document.createElement('h2');
    tlTitle.className = 'fc-section-title';
    tlTitle.textContent = t('today.timelineEmpty');
    const tlHint = document.createElement('p');
    tlHint.className = 'fc-page-sub';
    tlHint.textContent = t('today.timelineHint');
    timeline.appendChild(tlTitle);
    timeline.appendChild(tlHint);
    root.appendChild(timeline);
  }


  function renderStub(root) {
    const t = FamCare.i18n.t;
    root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'fc-card-pastel fc-card fc-empty fc-full';
    const emoji = document.createElement('div');
    emoji.className = 'fc-illustration is-lg';
    emoji.textContent = '🚧';
    const et = document.createElement('div');
    et.className = 'fc-empty-title';
    et.textContent = t('stub.coming');
    const ed = document.createElement('div');
    ed.className = 'fc-empty-desc';
    ed.textContent = t('stub.desc');
    const sk1 = document.createElement('div');
    sk1.className = 'lg-skeleton';
    sk1.style.width = '80%';
    sk1.style.minHeight = '48px';
    sk1.style.marginTop = '16px';
    const sk2 = document.createElement('div');
    sk2.className = 'lg-skeleton';
    sk2.style.width = '60%';
    card.appendChild(emoji);
    card.appendChild(et);
    card.appendChild(ed);
    card.appendChild(sk1);
    card.appendChild(sk2);
    root.appendChild(card);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.today = renderToday;
  window.FamCare.pages.stub = renderStub;
})();
