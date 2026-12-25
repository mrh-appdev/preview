/* js/pages/unlock.js */
(function () {
  'use strict';

  function t(k) { return FamCare.i18n.t(k); }

  function needsUnlock() {
    const s = FamCare.store.get();
    return !!(s && s.settings && s.settings.pinHash);
  }

  function clearAllData() {
    return CoreUIKit.IDB.del('famcare_state').then(function () {
      return FamCare.store.hydrate();
    });
  }

  function render(root) {
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'fc-unlock lg-glass fc-card-soft fc-soft-blush';

    const title = document.createElement('h1');
    title.className = 'fc-page-title';
    title.textContent = t('unlock.title');
    const ill = document.createElement('div');
    ill.className = 'fc-illustration is-sm';
    if (window.FamCare && FamCare.illustrations) ill.innerHTML = FamCare.illustrations.star();
    wrap.appendChild(ill);
    wrap.appendChild(title);

    const desc = document.createElement('p');
    desc.className = 'fc-page-sub';
    desc.textContent = t('unlock.desc');
    wrap.appendChild(desc);

    const input = document.createElement('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.pattern = '[0-9]*';
    input.maxLength = 6;
    input.className = 'fc-input fc-unlock-input';
    input.autocomplete = 'one-time-code';
    input.setAttribute('aria-label', t('unlock.title'));
    wrap.appendChild(input);

    const err = document.createElement('p');
    err.className = 'fc-unlock-err';
    err.setAttribute('role', 'alert');
    err.setAttribute('aria-live', 'assertive');
    err.hidden = true;
    wrap.appendChild(err);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lg-btn lg-btn-primary';
    btn.textContent = t('unlock.submit');
    wrap.appendChild(btn);

    const forgot = document.createElement('button');
    forgot.type = 'button';
    forgot.className = 'lg-btn lg-btn-ghost';
    forgot.textContent = t('unlock.forgot');
    wrap.appendChild(forgot);

    let fails = 0;
    let lockedUntil = 0;

    function showErr(msg) {
      err.textContent = msg;
      err.hidden = !msg;
    }

    function tryUnlock() {
      const now = Date.now();
      if (now < lockedUntil) {
        const sec = Math.ceil((lockedUntil - now) / 1000);
        showErr(t('unlock.locked').replace(/N/g, String(sec)));
        return;
      }
      const pin = input.value.trim();
      if (!pin || pin.length < 4) {
        showErr(t('unlock.invalid'));
        return;
      }
      const record = FamCare.store.get().settings.pinHash;
      CoreUIKit.Crypto.verifyPIN(pin, record).then(function (ok) {
        if (ok) {
          showErr('');
          if (FamCare.app && FamCare.app.enterMain) FamCare.app.enterMain();
        } else {
          fails += 1;
          input.value = '';
          input.focus();
          if (fails >= 3) {
            lockedUntil = Date.now() + 30000;
            fails = 0;
            showErr(t('unlock.locked').replace(/N/g, '30'));
          } else {
            showErr(t('unlock.wrong'));
          }
        }
      }).catch(function () {
        showErr(t('unlock.wrong'));
      });
    }

    btn.addEventListener('click', tryUnlock);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') tryUnlock();
    });

    forgot.addEventListener('click', function () {
      const body = document.createElement('div');
      body.className = 'fc-field';
      const p = document.createElement('p');
      p.textContent = t('unlock.resetWarn');
      body.appendChild(p);
      CoreUIKit.modal.open({
        title: t('unlock.forgot'),
        body: body,
        actions: [
          { label: t('common.cancel'), close: true },
          {
            label: t('unlock.resetConfirm'),
            primary: true,
            close: true,
            onClick: function () {
              clearAllData().then(function () {
                CoreUIKit.toast(t('unlock.resetDone'));
                if (FamCare.app && FamCare.app.enterMain) FamCare.app.enterMain();
              });
            }
          }
        ]
      });
    });

    root.appendChild(wrap);
    setTimeout(function () { input.focus(); }, 50);
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.unlock = { needsUnlock: needsUnlock, render: render };
})();
