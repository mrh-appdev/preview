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
        ['cases','logs','meds','care','moods','vaccines'].forEach(function (k) {
          if (!Array.isArray(state[k])) state[k] = [];
        });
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
        dob: member.dob || '',
        allergies: member.allergies || '',
        history: member.history || '',
        color: member.color || pickColor(s.family.length)
      });
    });
  }

  function updateMember(id, patch) {
    update(function (s) {
      s.family = s.family.map(function (m) {
        if (m.id !== id) return m;
        return Object.assign({}, m, patch || {});
      });
    });
  }

  function removeMember(id) {
    update(function (s) {
      s.family = s.family.filter(function (m) { return m.id !== id; });
    });
  }

  function ensureArr(s, key) {
    if (!Array.isArray(s[key])) s[key] = [];
  }

  function addCase(caseObj) {
    update(function (s) {
      ensureArr(s, 'cases');
      s.cases.push({
        id: caseObj.id || FamCare.utils.uid(),
        memberId: caseObj.memberId,
        title: caseObj.title || '',
        status: caseObj.status || 'active',
        startDate: caseObj.startDate || FamCare.utils.localDate(),
        endDate: caseObj.endDate || '',
        pinned: !!caseObj.pinned
      });
    });
  }

  function updateCase(id, patch) {
    update(function (s) {
      ensureArr(s, 'cases');
      s.cases = s.cases.map(function (c) {
        if (c.id !== id) return c;
        return Object.assign({}, c, patch || {});
      });
    });
  }

  function deleteCase(id) {
    update(function (s) {
      ensureArr(s, 'cases');
      s.cases = s.cases.filter(function (c) { return c.id !== id; });
    });
  }

  function addMed(medObj) {
    update(function (s) {
      ensureArr(s, 'meds');
      s.meds.push({
        id: medObj.id || FamCare.utils.uid(),
        caseId: medObj.caseId || null,
        memberId: medObj.memberId || null,
        name: medObj.name || '',
        dosage: medObj.dosage || '',
        doseTimes: Array.isArray(medObj.doseTimes) ? medObj.doseTimes.slice() : [],
        startDate: medObj.startDate || FamCare.utils.localDate(),
        durationDays: medObj.durationDays != null ? medObj.durationDays : 7,
        archived: !!medObj.archived,
        notes: medObj.notes || '',
        outcomes: Array.isArray(medObj.outcomes) ? medObj.outcomes.slice() : []
      });
    });
  }

  function updateMed(id, patch) {
    update(function (s) {
      ensureArr(s, 'meds');
      s.meds = s.meds.map(function (m) {
        if (m.id !== id) return m;
        const next = Object.assign({}, m, patch || {});
        if (Array.isArray(patch && patch.doseTimes)) next.doseTimes = patch.doseTimes.slice();
        return next;
      });
    });
  }

  function archiveMed(id) {
    updateMed(id, { archived: true });
  }

  function unarchiveMed(id) {
    updateMed(id, { archived: false });
  }

  function deleteMed(id) {
    update(function (s) {
      ensureArr(s, 'meds');
      s.meds = s.meds.filter(function (m) { return m.id !== id; });
    });
  }

  function addVaccine(v) {
    update(function (s) {
      ensureArr(s, 'vaccines');
      s.vaccines.push({
        id: v.id || FamCare.utils.uid(),
        memberId: v.memberId,
        name: v.name || '',
        date: v.date || FamCare.utils.localDate(),
        doseNo: v.doseNo || 1,
        notes: v.notes || ''
      });
    });
  }

  function updateVaccine(id, patch) {
    update(function (s) {
      ensureArr(s, 'vaccines');
      s.vaccines = s.vaccines.map(function (v) {
        if (v.id !== id) return v;
        return Object.assign({}, v, patch || {});
      });
    });
  }

  function deleteVaccine(id) {
    update(function (s) {
      ensureArr(s, 'vaccines');
      s.vaccines = s.vaccines.filter(function (v) { return v.id !== id; });
    });
  }

  function addLog(logObj) {
    update(function (s) {
      ensureArr(s, 'logs');
      s.logs.push({
        id: logObj.id || FamCare.utils.uid(),
        caseId: logObj.caseId || null,
        memberId: logObj.memberId || null,
        at: logObj.at || new Date().toISOString(),
        tempC: logObj.tempC != null ? logObj.tempC : null,
        symptoms: Array.isArray(logObj.symptoms) ? logObj.symptoms.slice() : [],
        notes: logObj.notes || ''
      });
    });
  }

  function updateLog(id, patch) {
    update(function (s) {
      ensureArr(s, 'logs');
      s.logs = s.logs.map(function (l) {
        if (l.id !== id) return l;
        const next = Object.assign({}, l, patch || {});
        if (Array.isArray(patch && patch.symptoms)) next.symptoms = patch.symptoms.slice();
        return next;
      });
    });
  }

  function deleteLog(id) {
    update(function (s) {
      ensureArr(s, 'logs');
      s.logs = s.logs.filter(function (l) { return l.id !== id; });
    });
  }

  function addMood(moodObj) {
    update(function (s) {
      ensureArr(s, 'moods');
      s.moods.push({
        id: moodObj.id || FamCare.utils.uid(),
        memberId: moodObj.memberId,
        at: moodObj.at || new Date().toISOString(),
        mood: moodObj.mood || '',
        notes: moodObj.notes || ''
      });
    });
  }

  function deleteMood(id) {
    update(function (s) {
      ensureArr(s, 'moods');
      s.moods = s.moods.filter(function (m) { return m.id !== id; });
    });
  }

  function deleteCare(id) {
    update(function (s) {
      ensureArr(s, 'care');
      s.care = s.care.filter(function (c) { return c.id !== id; });
    });
  }

  function addCare(careObj) {
    update(function (s) {
      ensureArr(s, 'care');
      s.care.push(Object.assign({
        id: careObj.id || FamCare.utils.uid(),
        memberId: careObj.memberId,
        at: careObj.at || new Date().toISOString(),
        type: careObj.type || 'feed'
      }, careObj));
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
    updateMember: updateMember,
    removeMember: removeMember,
    addCase: addCase,
    updateCase: updateCase,
    deleteCase: deleteCase,
    addMed: addMed,
    updateMed: updateMed,
    archiveMed: archiveMed,
    unarchiveMed: unarchiveMed,
    deleteMed: deleteMed,
    addVaccine: addVaccine,
    updateVaccine: updateVaccine,
    deleteVaccine: deleteVaccine,
    addLog: addLog,
    updateLog: updateLog,
    deleteLog: deleteLog,
    addMood: addMood,
    deleteMood: deleteMood,
    deleteCare: deleteCare,
    addCare: addCare
  };
})();
