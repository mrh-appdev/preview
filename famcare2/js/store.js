(function () {
  'use strict';

  const IDB_KEY = 'famcare_state';
  const DEBOUNCE_MS = 120;

  const DEFAULT_STATE = {
    version: 1,
    family: [],
    cases: [],
    logs: [],
    meds: [],
    care: [],
    moods: [],
    vaccines: [],
    goals: {},
    settings: {
      lang: 'zh',
      tempUnit: 'C',
      fontScale: 'standard'
    }
  };

  let state = null;
  let hydrated = false;
  let saveTimer = null;
  let _saveWarned = false;
  const listeners = [];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function get() {
    if (!state) state = deepClone(DEFAULT_STATE);
    return state;
  }

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      if (window.CoreUIKit && window.CoreUIKit.IDB) {
        CoreUIKit.IDB.set(IDB_KEY, deepClone(state)).catch(function (err) {
          console.warn('IDB save failed', err);
          if (!_saveWarned && window.CoreUIKit && CoreUIKit.toast) {
            _saveWarned = true;
            CoreUIKit.toast(FamCare.i18n.t('error.idbSave'));
          }
        });
      }
    }, DEBOUNCE_MS);
  }

  function update(mutator) {
    if (typeof mutator !== 'function') return;
    mutator(get());
    scheduleSave();
    notify();
  }

  function hydrate() {
    if (!window.CoreUIKit || !window.CoreUIKit.IDB) {
      state = deepClone(DEFAULT_STATE);
      hydrated = true;
      notify();
      return Promise.resolve(state);
    }
    return CoreUIKit.IDB.get(IDB_KEY).then(function (saved) {
      if (saved && typeof saved === 'object' && saved.version) {
        state = Object.assign(deepClone(DEFAULT_STATE), saved);
        state.settings = Object.assign(deepClone(DEFAULT_STATE.settings), saved.settings || {});
        if (!Array.isArray(state.family)) state.family = [];
      } else {
        state = deepClone(DEFAULT_STATE);
      }
      hydrated = true;
      if (state.settings.lang) {
        FamCare.i18n.setLang(state.settings.lang, { silent: true });
      }
      notify();
      return state;
    }).catch(function (err) {
      console.warn('IDB hydrate failed', err);
      state = deepClone(DEFAULT_STATE);
      hydrated = true;
      notify();
      if (window.CoreUIKit && CoreUIKit.toast) {
        CoreUIKit.toast(FamCare.i18n.t('error.idbLoad'));
      }
      return state;
    });
  }

  function hydratedFlag() {
    return hydrated;
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.push(fn);
    return function () {
      const i = listeners.indexOf(fn);
      if (i !== -1) listeners.splice(i, 1);
    };
  }

  function addMember(member) {
    update(function (s) {
      s.family.push({
        id: member.id || FamCare.utils.uid(),
        name: member.name || '',
        relation: member.relation || 'other',
        avatar: member.avatar || '👤',
        color: member.color || pickColor(s.family.length)
      });
    });
  }

  function removeMember(id) {
    update(function (s) {
      s.family = s.family.filter(function (m) { return m.id !== id; });
    });
  }

  const COLORS = ['#4f46e5', '#be123c', '#1d4ed8', '#15803d', '#dc2626', '#0f766e', '#6366f1', '#ca8a04'];
  function pickColor(idx) {
    return COLORS[idx % COLORS.length];
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.store = {
    DEFAULT: DEFAULT_STATE,
    get: get,
    hydrate: hydrate,
    hydratedFlag: hydratedFlag,
    subscribe: subscribe,
    update: update,
    addMember: addMember,
    removeMember: removeMember
  };
})();
