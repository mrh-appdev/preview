/* js/app.js */
(function () {
  'use strict';

  let unlocked = false;

  function setActiveNav(routeName) {
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      const nav = el.getAttribute('data-nav');
      const on = nav === routeName;
      el.classList.toggle('is-active', on);
      el.classList.toggle('active', on);
      if (on) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  function callPage(page, root, arg1, arg2) {
    if (!page) return;
    const fn = typeof page === 'function'
      ? page
      : (typeof page.render === 'function' ? page.render : null);
    if (!fn) return;
    if (arg2 !== undefined) fn(root, arg1, arg2);
    else if (arg1 !== undefined) fn(root, arg1);
    else fn(root);
  }

  function render() {
    const root = document.getElementById('app-root');
    if (!root) return;

    if (!unlocked && FamCare.pages.unlock && FamCare.pages.unlock.needsUnlock()) {
      document.body.classList.add('fc-locked');
      callPage(FamCare.pages.unlock, root);
      return;
    }
    document.body.classList.remove('fc-locked');

    const route = FamCare.router.current();
    const name = route.name || 'today';
    const navName = name === 'member'
      ? (route.params && route.params.tab === 'health' ? 'health' : 'today')
      : name;
    setActiveNav(navName);

    if (name === 'today') callPage(FamCare.pages.today, root);
    else if (name === 'settings') callPage(FamCare.pages.settings, root);
    else if (name === 'member') callPage(FamCare.pages.member, root, route.params.id, route.params.tab);
    else if (name === 'meds') callPage(FamCare.pages.meds, root);
    else if (name === 'care') callPage(FamCare.pages.care, root);
    else if (name === 'health') callPage(FamCare.pages.health, root);
    else callPage(FamCare.pages.today, root);
  }

  function enterMain() {
    unlocked = true;
    document.body.classList.remove('fc-locked');
    if (FamCare.pages.settings && FamCare.pages.settings.initFont) {
      FamCare.pages.settings.initFont();
    }
    render();
  }

  function mount() {
    if (CoreUIKit.init) CoreUIKit.init();
    CoreUIKit.registerSW('./sw.js').catch(function (err) {
      console.warn('[FamCare] SW register failed:', err);
    });

    FamCare.router.parse();

    document.getElementById('btn-settings').addEventListener('click', function () {
      if (!unlocked && FamCare.pages.unlock && FamCare.pages.unlock.needsUnlock()) return;
      FamCare.router.go('settings');
    });

    document.getElementById('btn-fab').addEventListener('click', function () {
      if (!unlocked && FamCare.pages.unlock && FamCare.pages.unlock.needsUnlock()) return;
      if (FamCare.pages.quickLog && FamCare.pages.quickLog.open) {
        FamCare.pages.quickLog.open();
      } else {
        CoreUIKit.toast(FamCare.i18n.t('fab.toast'));
      }
    });

    FamCare.router.onChange(function () {
      if (!unlocked && FamCare.pages.unlock && FamCare.pages.unlock.needsUnlock()) {
        render();
        return;
      }
      render();
    });

    FamCare.store.subscribe(function () {
      if (!unlocked) return;
      const route = FamCare.router.current();
      if (route.name === 'today' || route.name === 'settings' || route.name === 'member' || route.name === 'meds' || route.name === 'care' || route.name === 'health') {
        render();
      }
    });

    const rootEarly = document.getElementById('app-root');
    if (rootEarly) {
      rootEarly.innerHTML = '';
      const loading = document.createElement('div');
      loading.className = 'fc-loading';
      loading.setAttribute('role', 'status');
      const spin = document.createElement('div');
      spin.className = 'fc-loading-spinner';
      spin.setAttribute('aria-hidden', 'true');
      const msg = document.createElement('p');
      msg.textContent = (FamCare.i18n && FamCare.i18n.t) ? FamCare.i18n.t('app.loading') : 'Loading…';
      loading.appendChild(spin);
      loading.appendChild(msg);
      rootEarly.appendChild(loading);
    }

    FamCare.store.hydrate().then(function () {
      if (FamCare.pages.settings && FamCare.pages.settings.initFont) {
        FamCare.pages.settings.initFont();
      }
      if (FamCare.pages.unlock && FamCare.pages.unlock.needsUnlock()) {
        unlocked = false;
      } else {
        unlocked = true;
      }
      render();
    });
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.app = { mount: mount, enterMain: enterMain, render: render };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
