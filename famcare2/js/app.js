(function () {
  'use strict';

  function setActiveNav(routeName) {
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      const nav = el.getAttribute('data-nav');
      const on = nav === routeName;
      el.classList.toggle('is-active', on);
      el.classList.toggle('active', on);
    });
  }

  function render() {
    const root = document.getElementById('app-root');
    if (!root) return;
    const route = FamCare.router.current();
    const name = route.name || 'today';
    setActiveNav(name === 'member' ? 'today' : name);

    if (name === 'today') FamCare.pages.today(root);
    else if (name === 'settings') FamCare.pages.settings(root);
    else if (name === 'member') FamCare.pages.member(root, route.params.id);
    else if (name === 'health' || name === 'care' || name === 'meds') FamCare.pages.stub(root);
    else FamCare.pages.today(root);
  }

  function mount() {
    if (CoreUIKit.init) CoreUIKit.init();
    CoreUIKit.registerSW('./sw.js');

    FamCare.router.parse();

    document.getElementById('btn-settings').addEventListener('click', function () {
      FamCare.router.go('settings');
    });
    document.getElementById('btn-fab').addEventListener('click', function () {
      CoreUIKit.toast(FamCare.i18n.t('fab.toast'));
    });

    FamCare.router.onChange(function () { render(); });
    FamCare.store.subscribe(function () {
      const route = FamCare.router.current();
      if (route.name === 'today' || route.name === 'settings' || route.name === 'member') render();
    });

    FamCare.store.hydrate().then(function () { render(); });
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.app = { mount: mount };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
