(function () {
  'use strict';

  function renderToday(root) {
    const t = FamCare.i18n.t;
    const state = FamCare.store.get();
    const family = state.family || [];
    root.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'fc-page-header fc-full';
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
    header.appendChild(title);
    header.appendChild(sub);
    root.appendChild(header);

    if (!family.length) {
      const empty = document.createElement('div');
      empty.className = 'lg-glass fc-card fc-empty fc-full';
      const emoji = document.createElement('div');
      emoji.className = 'fc-empty-emoji';
      emoji.textContent = '👨‍👩‍👧‍👦';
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
    family.forEach(function (m) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'fc-member-card lg-glass';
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
      card.appendChild(av);
      card.appendChild(name);
      card.appendChild(rel);
      card.addEventListener('click', function () {
        FamCare.router.go('member/' + m.id);
      });
      grid.appendChild(card);
    });
    root.appendChild(grid);

    const timeline = document.createElement('div');
    timeline.className = 'lg-glass fc-card fc-full';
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

  function renderMember(root, id) {
    const t = FamCare.i18n.t;
    const state = FamCare.store.get();
    const member = (state.family || []).find(function (m) { return m.id === id; });
    root.innerHTML = '';

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'fc-back fc-full';
    const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chev.setAttribute('class', 'fc-icon');
    chev.setAttribute('viewBox', '0 0 24 24');
    chev.setAttribute('fill', 'none');
    chev.setAttribute('stroke', 'currentColor');
    chev.setAttribute('stroke-width', '2');
    chev.setAttribute('stroke-linecap', 'round');
    chev.setAttribute('stroke-linejoin', 'round');
    const chevPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    chevPath.setAttribute('d', 'm15 18-6-6 6-6');
    chev.appendChild(chevPath);
    back.appendChild(chev);
    const backText = document.createElement('span');
    backText.textContent = t('member.back');
    back.appendChild(backText);
    back.addEventListener('click', function () { FamCare.router.go('today'); });
    root.appendChild(back);

    if (!member) {
      const empty = document.createElement('div');
      empty.className = 'lg-glass fc-card fc-empty fc-full';
      empty.textContent = 'Member not found';
      root.appendChild(empty);
      return;
    }

    const detail = document.createElement('div');
    detail.className = 'lg-glass fc-card fc-member-detail fc-full';
    const av = document.createElement('div');
    av.className = 'fc-avatar';
    av.style.background = member.color || 'var(--primary)';
    av.textContent = member.avatar || (member.name ? member.name.charAt(0) : '?');
    const name = document.createElement('h1');
    name.className = 'fc-page-title';
    name.textContent = member.name || '';
    const rel = document.createElement('p');
    rel.className = 'fc-page-sub';
    const relKey = 'rel.' + (member.relation || 'other');
    rel.textContent = t(relKey) !== relKey ? t(relKey) : (member.relation || '');
    detail.appendChild(av);
    detail.appendChild(name);
    detail.appendChild(rel);
    root.appendChild(detail);
  }

  function renderStub(root) {
    const t = FamCare.i18n.t;
    root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'lg-glass fc-card fc-empty fc-full';
    const emoji = document.createElement('div');
    emoji.className = 'fc-empty-emoji';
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
  window.FamCare.pages.member = renderMember;
  window.FamCare.pages.stub = renderStub;
})();
