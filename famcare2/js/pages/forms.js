/* js/pages/forms.js — Phase 5 CRUD modals */
(function () {
  'use strict';

  function t(k) { return FamCare.i18n.t(k); }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function field(label, input) {
    const g = el('div', 'fc-field');
    g.appendChild(el('label', 'fc-label', label));
    g.appendChild(input);
    return g;
  }
  function input(type, value, attrs) {
    const i = document.createElement('input');
    i.type = type || 'text';
    i.className = 'fc-input';
    if (value != null) i.value = value;
    if (attrs) Object.keys(attrs).forEach(function (k) { i.setAttribute(k, attrs[k]); });
    return i;
  }

  function openCaseForm(opts) {
    opts = opts || {};
    const existing = opts.case || null;
    const memberId = opts.memberId || (existing && existing.memberId);
    const body = el('div', null);
    const titleIn = input('text', existing ? existing.title : '');
    body.appendChild(field(t('case.title'), titleIn));
    const startIn = input('date', existing ? existing.startDate : FamCare.utils.localDate());
    body.appendChild(field(t('case.startDate'), startIn));
    CoreUIKit.modal.open({
      title: existing ? t('case.edit') : t('case.new'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('case.save'),
          primary: true,
          onClick: function () {
            if (!titleIn.value.trim()) return;
            if (existing) {
              FamCare.store.updateCase(existing.id, {
                title: titleIn.value.trim(),
                startDate: startIn.value || existing.startDate
              });
            } else {
              FamCare.store.addCase({
                memberId: memberId,
                title: titleIn.value.trim(),
                startDate: startIn.value || FamCare.utils.localDate(),
                status: 'active'
              });
            }
            CoreUIKit.toast(t('case.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  function openMedForm(opts) {
    opts = opts || {};
    const existing = opts.med || null;
    const memberId = opts.memberId || (existing && existing.memberId);
    const body = el('div', null);
    const nameIn = input('text', existing ? existing.name : '');
    body.appendChild(field(t('med.name'), nameIn));
    const doseIn = input('text', existing ? existing.dosage : '');
    body.appendChild(field(t('med.dosage'), doseIn));
    const timesIn = input('text', existing && existing.doseTimes ? existing.doseTimes.join(', ') : '08:00, 20:00');
    body.appendChild(field(t('med.doseTimes'), timesIn));
    body.appendChild(el('p', 'fc-page-sub', t('med.doseTimesHint')));
    const startIn = input('date', existing ? existing.startDate : FamCare.utils.localDate());
    body.appendChild(field(t('med.startDate'), startIn));
    const durIn = input('number', existing && existing.durationDays != null ? String(existing.durationDays) : '7', { min: '1' });
    body.appendChild(field(t('med.durationDays'), durIn));
    const notesIn = input('text', existing ? existing.notes : '');
    body.appendChild(field(t('med.notes'), notesIn));

    // case select
    const state = FamCare.store.get();
    const caseSel = document.createElement('select');
    caseSel.className = 'fc-select';
    const opt0 = document.createElement('option');
    opt0.value = '';
    opt0.textContent = t('med.noCase');
    caseSel.appendChild(opt0);
    (state.cases || []).filter(function (c) {
      return !memberId || c.memberId === memberId;
    }).forEach(function (c) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = c.title + (c.status === 'closed' ? ' (' + t('case.status.closed') + ')' : '');
      if (existing && existing.caseId === c.id) o.selected = true;
      caseSel.appendChild(o);
    });
    body.appendChild(field(t('med.case'), caseSel));

    CoreUIKit.modal.open({
      title: existing ? t('med.edit') : t('med.new'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('med.save'),
          primary: true,
          onClick: function () {
            if (!nameIn.value.trim()) return;
            const times = timesIn.value.split(/[,，\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
            const payload = {
              name: nameIn.value.trim(),
              dosage: doseIn.value.trim(),
              doseTimes: times.length ? times : ['08:00'],
              startDate: startIn.value || FamCare.utils.localDate(),
              durationDays: parseInt(durIn.value, 10) || 7,
              notes: notesIn.value.trim(),
              caseId: caseSel.value || null,
              memberId: memberId || null
            };
            if (existing) FamCare.store.updateMed(existing.id, payload);
            else FamCare.store.addMed(payload);
            CoreUIKit.toast(t('med.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  function openVaccineForm(opts) {
    opts = opts || {};
    const existing = opts.vaccine || null;
    const memberId = opts.memberId || (existing && existing.memberId);
    const body = el('div', null);
    const nameIn = input('text', existing ? existing.name : '');
    body.appendChild(field(t('vaccine.name'), nameIn));
    const dateIn = input('date', existing ? existing.date : FamCare.utils.localDate());
    body.appendChild(field(t('vaccine.date'), dateIn));
    const doseIn = input('number', existing && existing.doseNo != null ? String(existing.doseNo) : '1', { min: '1' });
    body.appendChild(field(t('vaccine.doseNo'), doseIn));
    const notesIn = input('text', existing ? existing.notes : '');
    body.appendChild(field(t('vaccine.notes'), notesIn));
    CoreUIKit.modal.open({
      title: existing ? t('common.edit') : t('vaccine.new'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('vaccine.save'),
          primary: true,
          onClick: function () {
            if (!nameIn.value.trim()) return;
            const payload = {
              memberId: memberId,
              name: nameIn.value.trim(),
              date: dateIn.value || FamCare.utils.localDate(),
              doseNo: parseInt(doseIn.value, 10) || 1,
              notes: notesIn.value.trim()
            };
            if (existing) FamCare.store.updateVaccine(existing.id, payload);
            else FamCare.store.addVaccine(payload);
            CoreUIKit.toast(t('vaccine.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  function openLogForm(opts) {
    opts = opts || {};
    const memberId = opts.memberId;
    const body = el('div', null);
    const symptoms = ['fever', 'cough', 'runnyNose', 'rash', 'vomit', 'diarrhea', 'other'];
    const checks = {};
    const row = el('div', 'fc-pill-row');
    body.appendChild(el('div', 'fc-label', t('log.symptoms')));
    symptoms.forEach(function (s) {
      const btn = el('button', 'lg-chip', t('log.symptom.' + s));
      btn.type = 'button';
      checks[s] = false;
      btn.addEventListener('click', function () {
        checks[s] = !checks[s];
        btn.classList.toggle('is-active', checks[s]);
      });
      row.appendChild(btn);
    });
    body.appendChild(row);
    const tempIn = input('number', '', { step: '0.1', min: '34', max: '43' });
    body.appendChild(field(t('quickLog.temp.value') || 'Temp °C', tempIn));
    const notesIn = input('text', '');
    body.appendChild(field(t('log.notes'), notesIn));
    const atIn = input('datetime-local', FamCare.utils.toLocalInput(new Date()));
    body.appendChild(field(t('quickLog.timeLabel') || 'Time', atIn));
    CoreUIKit.modal.open({
      title: t('log.new'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('log.save'),
          primary: true,
          onClick: function () {
            const selected = Object.keys(checks).filter(function (k) { return checks[k]; });
            const temp = tempIn.value ? parseFloat(tempIn.value) : null;
            FamCare.store.addLog({
              memberId: memberId,
              at: FamCare.utils.fromLocalInput ? FamCare.utils.fromLocalInput(atIn.value) : (atIn.value || new Date().toISOString()),
              tempC: isNaN(temp) ? null : temp,
              symptoms: selected,
              notes: notesIn.value.trim()
            });
            CoreUIKit.toast(t('log.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  function openGrowthForm(opts) {
    opts = opts || {};
    const memberId = opts.memberId;
    const body = el('div', null);
    const w = input('number', '', { step: '0.01', min: '0' });
    body.appendChild(field(t('growth.weight'), w));
    const h = input('number', '', { step: '0.1', min: '0' });
    body.appendChild(field(t('growth.height'), h));
    const head = input('number', '', { step: '0.1', min: '0' });
    body.appendChild(field(t('growth.head'), head));
    const atIn = input('datetime-local', FamCare.utils.toLocalInput(new Date()));
    body.appendChild(field(t('quickLog.timeLabel') || 'Time', atIn));
    CoreUIKit.modal.open({
      title: t('quickLog.tab.growth'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('growth.save'),
          primary: true,
          onClick: function () {
            FamCare.store.addCare({
              memberId: memberId,
              type: 'growth',
              at: FamCare.utils.fromLocalInput ? FamCare.utils.fromLocalInput(atIn.value) : new Date().toISOString(),
              weight: w.value ? parseFloat(w.value) : null,
              height: h.value ? parseFloat(h.value) : null,
              head: head.value ? parseFloat(head.value) : null
            });
            CoreUIKit.toast(t('growth.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  function openBathForm(opts) {
    opts = opts || {};
    const memberId = opts.memberId;
    const body = el('div', null);
    const dur = input('number', '15', { min: '1' });
    body.appendChild(field(t('bath.duration'), dur));
    const notes = input('text', '');
    body.appendChild(field(t('bath.notes'), notes));
    const atIn = input('datetime-local', FamCare.utils.toLocalInput(new Date()));
    body.appendChild(field(t('quickLog.timeLabel') || 'Time', atIn));
    CoreUIKit.modal.open({
      title: t('quickLog.tab.bath'),
      body: body,
      actions: [
        { label: t('common.cancel'), onClick: function () { CoreUIKit.modal.close(); } },
        {
          label: t('bath.save'),
          primary: true,
          onClick: function () {
            FamCare.store.addCare({
              memberId: memberId,
              type: 'bath',
              at: FamCare.utils.fromLocalInput ? FamCare.utils.fromLocalInput(atIn.value) : new Date().toISOString(),
              durationMin: parseInt(dur.value, 10) || 0,
              notes: notes.value.trim()
            });
            CoreUIKit.toast(t('bath.saved'));
            CoreUIKit.modal.close();
            if (opts.onDone) opts.onDone();
          }
        }
      ]
    });
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.forms = {
    openCaseForm: openCaseForm,
    openMedForm: openMedForm,
    openVaccineForm: openVaccineForm,
    openLogForm: openLogForm,
    openGrowthForm: openGrowthForm,
    openBathForm: openBathForm
  };
})();
