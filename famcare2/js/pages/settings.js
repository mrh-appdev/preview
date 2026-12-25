/* js/pages/settings.js */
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

  function applyFontScale(scale) {
    if (scale === 'large' || scale === 'xl') {
      document.documentElement.setAttribute('data-font', scale);
    } else {
      document.documentElement.removeAttribute('data-font');
    }
  }

  function renderSettings(root) {
    const state = FamCare.store.get();
    const settings = state.settings || {};
    root.innerHTML = '';

    const header = el('div', 'fc-page-header fc-full');
    header.appendChild(el('h1', 'fc-page-title', t('settings.title')));
    root.appendChild(header);

    // —— Add member ——
    const formCard = el('div', 'lg-glass fc-card-pastel fc-soft-sky fc-full fc-settings-section');
    formCard.appendChild(illu('baby', 'is-sm'));
    formCard.appendChild(el('h2', 'fc-section-title', t('settings.addMember')));
    const form = document.createElement('form');
    form.setAttribute('data-form', 'add-member');

    function field(label, control) {
      const g = el('div', 'fc-field');
      const lbl = el('label', 'fc-label', label);
      g.appendChild(lbl);
      g.appendChild(control);
      return g;
    }

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'member-name';
    nameInput.name = 'name';
    nameInput.className = 'fc-input';
    nameInput.required = true;
    nameInput.autocomplete = 'name';
    form.appendChild(field(t('settings.name'), nameInput));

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
    form.appendChild(field(t('settings.relation'), relSelect));

    const avInput = document.createElement('input');
    avInput.type = 'text';
    avInput.id = 'member-avatar';
    avInput.name = 'avatar';
    avInput.className = 'fc-input';
    avInput.maxLength = 4;
    avInput.placeholder = '👶';
    form.appendChild(field(t('settings.avatar'), avInput));

    const dobInput = document.createElement('input');
    dobInput.type = 'date';
    dobInput.id = 'member-dob';
    dobInput.name = 'dob';
    dobInput.className = 'fc-input';
    form.appendChild(field(t('member.dob'), dobInput));

    const allergyInput = document.createElement('input');
    allergyInput.type = 'text';
    allergyInput.id = 'member-allergies';
    allergyInput.name = 'allergies';
    allergyInput.className = 'fc-input';
    form.appendChild(field(t('member.allergies'), allergyInput));

    const historyInput = document.createElement('input');
    historyInput.type = 'text';
    historyInput.id = 'member-history';
    historyInput.name = 'history';
    historyInput.className = 'fc-input';
    form.appendChild(field(t('member.history'), historyInput));


    const submit = el('button', 'lg-btn lg-btn-primary', t('settings.saveMember'));
    submit.type = 'submit';
    form.appendChild(submit);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = nameInput.value.trim();
      if (!name) return;
      FamCare.store.addMember({
        name: nameInput.value.trim(),
        relation: relSelect.value,
        avatar: avInput.value.trim() || '👤',
        dob: dobInput.value || '',
        allergies: allergyInput.value.trim(),
        history: historyInput.value.trim()
      });
      nameInput.value = '';
      avInput.value = '';
      CoreUIKit.toast(t('settings.memberAdded'));
    });
    formCard.appendChild(form);
    root.appendChild(formCard);

    // —— Appearance ——
    const appCard = el('div', 'lg-glass fc-card-pastel fc-soft-butter fc-full fc-settings-section');
    appCard.appendChild(illu('sun', 'is-sm'));
    appCard.appendChild(el('h2', 'fc-section-title', t('settings.appearance')));

    // palette
    appCard.appendChild(el('div', 'fc-label', t('settings.palette')));
    const palRow = el('div', 'lg-chip-group');
    palRow.setAttribute('role', 'group');
    palRow.setAttribute('aria-label', t('settings.palette'));
    ['indigo', 'rouge', 'slate', 'moss'].forEach(function (p) {
      const c = el('button', 'lg-chip' + ((CoreUIKit.palette.get() === p) ? ' is-active' : ''), t('palette.' + p) || p);
      c.type = 'button';
      c.addEventListener('click', function () {
        CoreUIKit.palette.set(p);
        palRow.querySelectorAll('.lg-chip').forEach(function (x) {
          x.classList.toggle('is-active', x === c);
        });
      });
      palRow.appendChild(c);
    });
    appCard.appendChild(palRow);

    // theme
    appCard.appendChild(el('div', 'fc-label', t('settings.theme')));
    const thRow = el('div', 'lg-chip-group');
    thRow.setAttribute('role', 'group');
    thRow.setAttribute('aria-label', t('settings.theme'));
    ['light', 'dark'].forEach(function (th) {
      const c = el('button', 'lg-chip' + ((CoreUIKit.theme.get() === th) ? ' is-active' : ''), t('theme.' + th));
      c.type = 'button';
      c.addEventListener('click', function () {
        CoreUIKit.theme.set(th);
        thRow.querySelectorAll('.lg-chip').forEach(function (x) {
          x.classList.toggle('is-active', x === c);
        });
      });
      thRow.appendChild(c);
    });
    appCard.appendChild(thRow);

    // lang
    appCard.appendChild(el('div', 'fc-label', t('settings.lang')));
    const langRow = el('div', 'lg-chip-group');
    langRow.setAttribute('role', 'group');
    langRow.setAttribute('aria-label', t('settings.lang'));
    [['zh', '繁體中文'], ['en', 'English']].forEach(function (pair) {
      const c = el('button', 'lg-chip' + (FamCare.i18n.current === pair[0] ? ' is-active' : ''), pair[1]);
      c.type = 'button';
      c.addEventListener('click', function () {
        FamCare.i18n.setLang(pair[0]);
        renderSettings(root);
      });
      langRow.appendChild(c);
    });
    appCard.appendChild(langRow);

    // temp unit
    appCard.appendChild(el('div', 'fc-label', t('settings.tempUnit')));
    const tempRow = el('div', 'lg-chip-group');
    tempRow.setAttribute('role', 'group');
    tempRow.setAttribute('aria-label', t('settings.tempUnit'));
    [['C', '°C'], ['F', '°F']].forEach(function (pair) {
      const cur = settings.tempUnit || 'C';
      const c = el('button', 'lg-chip' + (cur === pair[0] ? ' is-active' : ''), pair[1]);
      c.type = 'button';
      c.addEventListener('click', function () {
        FamCare.store.update(function (s) { s.settings.tempUnit = pair[0]; });
      });
      tempRow.appendChild(c);
    });
    appCard.appendChild(tempRow);

    // font scale
    appCard.appendChild(el('div', 'fc-label', t('settings.fontScale')));
    const fontRow = el('div', 'lg-chip-group');
    fontRow.setAttribute('role', 'group');
    fontRow.setAttribute('aria-label', t('settings.fontScale'));
    [['standard', t('settings.font.standard')], ['large', t('settings.font.large')], ['xl', t('settings.font.xl')]].forEach(function (pair) {
      const cur = settings.fontScale || 'standard';
      const c = el('button', 'lg-chip' + (cur === pair[0] ? ' is-active' : ''), pair[1]);
      c.type = 'button';
      c.addEventListener('click', function () {
        FamCare.store.update(function (s) { s.settings.fontScale = pair[0]; });
        applyFontScale(pair[0]);
      });
      fontRow.appendChild(c);
    });
    appCard.appendChild(fontRow);
    root.appendChild(appCard);

    // —— Security ——
    const secCard = el('div', 'lg-glass fc-card-pastel fc-soft-blush fc-full fc-settings-section');
    secCard.appendChild(illu('heart', 'is-sm'));
    secCard.appendChild(el('h2', 'fc-section-title', t('settings.security')));
    const hasPin = !!(settings.pinHash);
    const pinStatus = el('p', 'fc-page-sub', hasPin ? t('settings.pinOn') : t('settings.pinOff'));
    secCard.appendChild(pinStatus);
    const secActions = el('div', 'fc-settings-actions');

    const setPinBtn = el('button', 'lg-btn', hasPin ? t('settings.changePin') : t('settings.setPin'));
    setPinBtn.type = 'button';
    setPinBtn.addEventListener('click', openSetPin);
    secActions.appendChild(setPinBtn);

    if (hasPin) {
      const rmPin = el('button', 'lg-btn', t('settings.removePin'));
      rmPin.type = 'button';
      rmPin.addEventListener('click', function () {
        const body = el('div', 'fc-field');
        const lbl = el('label', 'fc-label', t('settings.pinLabel'));
        const input = document.createElement('input');
        input.type = 'password';
        input.inputMode = 'numeric';
        input.maxLength = 6;
        input.className = 'fc-input';
        body.appendChild(lbl);
        body.appendChild(input);

        CoreUIKit.modal.open({
          title: t('settings.removePin'),
          body: body,
          actions: [
            { label: t('common.cancel'), close: true },
            {
              label: t('settings.removePin'),
              primary: true,
              close: true,
              onClick: function () {
                const pin = input.value.trim();
                if (!pin) return;
                const record = FamCare.store.get().settings.pinHash;
                CoreUIKit.Crypto.verifyPIN(pin, record).then(function (ok) {
                  if (!ok) { CoreUIKit.toast(t('unlock.wrong')); return; }
                  FamCare.store.update(function (s) { delete s.settings.pinHash; });
                  CoreUIKit.toast(t('settings.pinRemoved'));
                  renderSettings(root);
                }).catch(function () { CoreUIKit.toast(t('unlock.wrong')); });
              }
            }
          ]
        });
      });
      secActions.appendChild(rmPin);
    }
    secCard.appendChild(secActions);
    root.appendChild(secCard);

    // —— Data ——
    const dataCard = el('div', 'lg-glass fc-card-pastel fc-soft-mint fc-full fc-settings-section');
    dataCard.appendChild(illu('cloud', 'is-sm'));
    dataCard.appendChild(el('h2', 'fc-section-title', t('settings.data')));
    const dataActions = el('div', 'fc-settings-actions');

    const expBtn = el('button', 'lg-btn', t('backup.export'));
    expBtn.type = 'button';
    expBtn.addEventListener('click', function () {
      FamCare.pages.backup.openExport();
    });
    dataActions.appendChild(expBtn);

    const impBtn = el('button', 'lg-btn', t('backup.import'));
    impBtn.type = 'button';
    impBtn.addEventListener('click', function () {
      FamCare.pages.backup.openImport();
    });
    dataActions.appendChild(impBtn);
    const qiBtn = el('button', 'lg-btn', t('quickImport.title'));
    qiBtn.type = 'button';
    qiBtn.addEventListener('click', function () {
      if (FamCare.pages.backup && FamCare.pages.backup.openImport) FamCare.pages.backup.openImport();
    });
    dataActions.appendChild(qiBtn);

    const printBtn = el('button', 'lg-btn', t('print.action'));
    printBtn.type = 'button';
    printBtn.addEventListener('click', function () {
      FamCare.pages.print.open();
    });
    dataActions.appendChild(printBtn);

    const clearBtn = el('button', 'lg-btn', t('settings.clearData'));
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', function () {
      const body = el('div', 'fc-field');
      body.appendChild(el('p', null, t('settings.clearWarn')));
      CoreUIKit.modal.open({
        title: t('settings.clearData'),
        body: body,
        actions: [
          { label: t('common.cancel'), close: true },
          {
            label: t('settings.clearConfirm'),
            primary: true,
            close: true,
            onClick: function () {
              CoreUIKit.IDB.del('famcare_state').then(function () {
                return FamCare.store.hydrate();
              }).then(function () {
                CoreUIKit.toast(t('settings.cleared'));
                renderSettings(root);
              });
            }
          }
        ]
      });
    });
    dataActions.appendChild(clearBtn);
    dataCard.appendChild(dataActions);
    root.appendChild(dataCard);

    // members list
    const listCard = el('div', 'lg-glass fc-card-pastel fc-soft-lavender fc-full fc-settings-section');
    listCard.appendChild(illu('star', 'is-sm'));
    listCard.appendChild(el('h2', 'fc-section-title', t('settings.members')));
    const family = state.family || [];
    if (!family.length) {
      listCard.appendChild(el('p', 'fc-page-sub', t('empty.noMembers')));
    } else {
      family.forEach(function (m) {
        const row = el('div', 'lg-todo-row');
        const left = el('div', 'fc-med-left');
        const av = el('span', 'fc-avatar fc-avatar-sm');
        av.style.background = m.color || 'var(--primary)';
        av.textContent = m.avatar || (m.name ? m.name.charAt(0) : '?');
        left.appendChild(av);
        left.appendChild(el('strong', null, m.name));
        left.appendChild(el('span', 'fc-page-sub', t('rel.' + (m.relation || 'other'))));
        row.appendChild(left);
        const actions = el('div', 'fc-settings-actions');
        const edit = el('button', 'lg-btn', t('common.edit'));
        edit.type = 'button';
        edit.addEventListener('click', function () {
          openEditMember(m, root);
        });
        const del = el('button', 'lg-btn', t('settings.remove'));
        del.type = 'button';
        del.addEventListener('click', function () {
          FamCare.store.removeMember(m.id);
          CoreUIKit.toast(t('settings.memberRemoved'), {
            onUndo: function () {
              FamCare.store.addMember(m);
            },
            undoLabel: t('common.undo'),
            timeout: 5000
          });
          renderSettings(root);
        });
        actions.appendChild(edit);
        actions.appendChild(del);
        row.appendChild(actions);
        listCard.appendChild(row);
      });
    }
    root.appendChild(listCard);
  }


  function openEditMember(m, root) {
    const t = FamCare.i18n.t;
    const body = el('div', null);
    function field(label, input) {
      const g = el('div', 'fc-field');
      g.appendChild(el('label', 'fc-label', label));
      g.appendChild(input);
      return g;
    }
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'fc-input';
    nameInput.value = m.name || '';
    body.appendChild(field(t('settings.name'), nameInput));

    const relSelect = document.createElement('select');
    relSelect.className = 'fc-select';
    ['baby','child','parent','spouse','self','other'].forEach(function (r) {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = t('rel.' + r);
      if ((m.relation || 'other') === r) opt.selected = true;
      relSelect.appendChild(opt);
    });
    body.appendChild(field(t('settings.relation'), relSelect));

    const avInput = document.createElement('input');
    avInput.type = 'text';
    avInput.className = 'fc-input';
    avInput.maxLength = 4;
    avInput.value = m.avatar || '';
    body.appendChild(field(t('settings.avatar'), avInput));

    const dobInput = document.createElement('input');
    dobInput.type = 'date';
    dobInput.className = 'fc-input';
    dobInput.value = m.dob || '';
    body.appendChild(field(t('member.dob'), dobInput));

    const allergyInput = document.createElement('input');
    allergyInput.type = 'text';
    allergyInput.className = 'fc-input';
    allergyInput.value = m.allergies || '';
    body.appendChild(field(t('member.allergies'), allergyInput));

    const historyInput = document.createElement('input');
    historyInput.type = 'text';
    historyInput.className = 'fc-input';
    historyInput.value = m.history || '';
    body.appendChild(field(t('member.history'), historyInput));

    CoreUIKit.modal.open({
      title: t('member.editProfile'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('common.save'),
          primary: true,
          onClick: function () {
            FamCare.store.updateMember(m.id, {
              name: nameInput.value.trim() || m.name,
              relation: relSelect.value,
              avatar: avInput.value.trim() || m.avatar,
              dob: dobInput.value || '',
              allergies: allergyInput.value.trim(),
              history: historyInput.value.trim()
            });
            CoreUIKit.toast(t('member.savedProfile'));
            CoreUIKit.modal.close();
            renderSettings(root);
          }
        }
      ]
    });
  }

  function openSetPin() {
    const body = el('div', 'fc-field');
    const input = document.createElement('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.maxLength = 6;
    input.className = 'fc-input';
    input.placeholder = '••••••';
    body.appendChild(el('label', 'fc-label', t('settings.pinLabel')));
    body.appendChild(input);
    const input2 = document.createElement('input');
    input2.type = 'password';
    input2.inputMode = 'numeric';
    input2.maxLength = 6;
    input2.className = 'fc-input';
    body.appendChild(el('label', 'fc-label', t('settings.pinConfirm')));
    body.appendChild(input2);

    CoreUIKit.modal.open({
      title: t('settings.setPin'),
      body: body,
      actions: [
        { label: t('common.cancel'), close: true },
        {
          label: t('settings.savePin'),
          primary: true,
          close: true,
          onClick: function () {
            const p1 = input.value.trim();
            const p2 = input2.value.trim();
            if (p1.length < 4 || p1 !== p2) {
              CoreUIKit.toast(t('settings.pinMismatch'));
              return;
            }
            CoreUIKit.Crypto.hashPIN(p1).then(function (record) {
              FamCare.store.update(function (s) {
                s.settings.pinHash = record;
              });
              CoreUIKit.toast(t('settings.pinSaved'));
              // re-render if still on settings
              const root = document.getElementById('app-root');
              if (root && FamCare.router.current().name === 'settings') {
                renderSettings(root);
              }
            }).catch(function () {
              CoreUIKit.toast(t('settings.pinFail'));
            });
          }
        }
      ]
    });
  }

  // apply font on load
  function initFont() {
    try {
      const s = FamCare.store.get();
      if (s && s.settings) applyFontScale(s.settings.fontScale);
    } catch (_) {}
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.settings = renderSettings;
  window.FamCare.pages.settings.applyFontScale = applyFontScale;
  window.FamCare.pages.settings.initFont = initFont;
})();
