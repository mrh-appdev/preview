(function () {
  'use strict';

  function renderSettings(root) {
    const t = FamCare.i18n.t;
    root.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'fc-page-header fc-full';
    const title = document.createElement('h1');
    title.className = 'fc-page-title';
    title.textContent = t('settings.title');
    header.appendChild(title);
    root.appendChild(header);

    const formCard = document.createElement('div');
    formCard.className = 'lg-glass fc-card fc-full';
    const formTitle = document.createElement('h2');
    formTitle.className = 'fc-section-title';
    formTitle.textContent = t('settings.addMember');
    formCard.appendChild(formTitle);

    const form = document.createElement('form');
    form.setAttribute('data-form', 'add-member');

    const nameGroup = document.createElement('div');
    nameGroup.className = 'fc-field';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'fc-label';
    nameLabel.setAttribute('for', 'member-name');
    nameLabel.textContent = t('settings.name');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'member-name';
    nameInput.name = 'name';
    nameInput.className = 'fc-input';
    nameInput.required = true;
    nameInput.autocomplete = 'name';
    nameGroup.appendChild(nameLabel);
    nameGroup.appendChild(nameInput);
    form.appendChild(nameGroup);

    const relGroup = document.createElement('div');
    relGroup.className = 'fc-field';
    const relLabel = document.createElement('label');
    relLabel.className = 'fc-label';
    relLabel.setAttribute('for', 'member-relation');
    relLabel.textContent = t('settings.relation');
    const relSelect = document.createElement('select');
    relSelect.id = 'member-relation';
    relSelect.name = 'relation';
    relSelect.className = 'fc-select';
    ['baby', 'child', 'parent', 'spouse', 'self', 'other'].forEach(function (r) {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = t('rel.' + r);
      relSelect.appendChild(opt);
    });
    relGroup.appendChild(relLabel);
    relGroup.appendChild(relSelect);
    form.appendChild(relGroup);

    const avGroup = document.createElement('div');
    avGroup.className = 'fc-field';
    const avLabel = document.createElement('label');
    avLabel.className = 'fc-label';
    avLabel.setAttribute('for', 'member-avatar');
    avLabel.textContent = t('settings.avatar');
    const avInput = document.createElement('input');
    avInput.type = 'text';
    avInput.id = 'member-avatar';
    avInput.name = 'avatar';
    avInput.className = 'fc-input';
    avInput.placeholder = '👶';
    avInput.maxLength = 4;
    avGroup.appendChild(avLabel);
    avGroup.appendChild(avInput);
    form.appendChild(avGroup);

    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'lg-btn lg-btn-primary';
    submit.textContent = t('settings.submit');
    form.appendChild(submit);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = nameInput.value.trim();
      if (!name) return;
      FamCare.store.addMember({
        name: name,
        relation: relSelect.value,
        avatar: avInput.value.trim() || '👤'
      });
      nameInput.value = '';
      avInput.value = '';
      CoreUIKit.toast(t('settings.memberAdded'));
    });

    formCard.appendChild(form);
    root.appendChild(formCard);

    // Palette
    const paletteCard = document.createElement('div');
    paletteCard.className = 'lg-glass fc-card fc-full';
    const pTitle = document.createElement('h2');
    pTitle.className = 'fc-section-title';
    pTitle.textContent = t('settings.palette');
    paletteCard.appendChild(pTitle);
    const pGroup = document.createElement('div');
    pGroup.className = 'lg-chip-group';
    const currentPalette = CoreUIKit.palette.get();
    CoreUIKit._palettes.forEach(function (p) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'lg-chip' + (p === currentPalette ? ' is-active' : '');
      chip.textContent = p;
      chip.setAttribute('data-palette', p);
      chip.addEventListener('click', function () {
        CoreUIKit.palette.set(p);
        pGroup.querySelectorAll('.lg-chip').forEach(function (c) {
          c.classList.toggle('is-active', c.getAttribute('data-palette') === p);
        });
      });
      pGroup.appendChild(chip);
    });
    paletteCard.appendChild(pGroup);
    root.appendChild(paletteCard);

    // Theme
    const themeCard = document.createElement('div');
    themeCard.className = 'lg-glass fc-card fc-full';
    const thTitle = document.createElement('h2');
    thTitle.className = 'fc-section-title';
    thTitle.textContent = t('settings.theme');
    themeCard.appendChild(thTitle);
    const thGroup = document.createElement('div');
    thGroup.className = 'lg-chip-group';
    const currentTheme = CoreUIKit.theme.get();
    [
      { id: 'light', label: t('settings.themeLight') },
      { id: 'dark', label: t('settings.themeDark') }
    ].forEach(function (th) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'lg-chip' + (th.id === currentTheme ? ' is-active' : '');
      chip.textContent = th.label;
      chip.setAttribute('data-theme', th.id);
      chip.addEventListener('click', function () {
        CoreUIKit.theme.set(th.id);
        thGroup.querySelectorAll('.lg-chip').forEach(function (c) {
          c.classList.toggle('is-active', c.getAttribute('data-theme') === th.id);
        });
      });
      thGroup.appendChild(chip);
    });
    themeCard.appendChild(thGroup);
    root.appendChild(themeCard);

    // Lang
    const langCard = document.createElement('div');
    langCard.className = 'lg-glass fc-card fc-full';
    const lTitle = document.createElement('h2');
    lTitle.className = 'fc-section-title';
    lTitle.textContent = t('settings.lang');
    langCard.appendChild(lTitle);
    const lGroup = document.createElement('div');
    lGroup.className = 'lg-chip-group';
    const currentLang = FamCare.i18n.current;
    [
      { id: 'zh', label: t('settings.langZh') },
      { id: 'en', label: t('settings.langEn') }
    ].forEach(function (l) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'lg-chip' + (l.id === currentLang ? ' is-active' : '');
      chip.textContent = l.label;
      chip.setAttribute('data-lang', l.id);
      chip.addEventListener('click', function () {
        FamCare.i18n.setLang(l.id);
        lGroup.querySelectorAll('.lg-chip').forEach(function (c) {
          c.classList.toggle('is-active', c.getAttribute('data-lang') === l.id);
        });
        renderSettings(root);
        document.querySelectorAll('[data-i18n]').forEach(function (el) {
          const k = el.getAttribute('data-i18n');
          if (k) el.textContent = FamCare.i18n.t(k);
        });
      });
      lGroup.appendChild(chip);
    });
    langCard.appendChild(lGroup);
    root.appendChild(langCard);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.settings = renderSettings;
})();
