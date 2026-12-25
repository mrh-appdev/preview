/* js/pages/meds.js */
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

  function memberOfMed(state, med) {
    if (med.memberId) return (state.family || []).find(function (m) { return m.id === med.memberId; });
    if (med.caseId) {
      const cs = (state.cases || []).find(function (c) { return c.id === med.caseId; });
      if (cs) return (state.family || []).find(function (m) { return m.id === cs.memberId; });
    }
    return null;
  }

  function isMedRelevant(state, med) {
    if (med.archived) return false;
    if (med.caseId) {
      const cs = (state.cases || []).find(function (c) { return c.id === med.caseId; });
      if (cs && (cs.status === 'closed' || cs.status === 'archived')) return false;
    }
    return true;
  }

  function render(root) {
    const state = FamCare.store.get();
    root.innerHTML = '';
    const header = el('div', 'fc-page-header fc-full');
    header.appendChild(el('h1', 'fc-page-title', t('meds.title')));
    const addMedBtn = el('button', 'lg-btn lg-btn-primary', t('med.new'));
    addMedBtn.type = 'button';
    addMedBtn.addEventListener('click', function () {
      const fam = (FamCare.store.get().family || []);
      if (FamCare.pages.forms) FamCare.pages.forms.openMedForm({
        memberId: fam[0] ? fam[0].id : null,
        onDone: function () { FamCare.router.go('meds'); }
      });
    });
    header.appendChild(addMedBtn);
    root.appendChild(header);

    const seg = el('div', 'lg-segmented fc-full');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', t('meds.title'));
    let mode = 'today';
    const panels = {};
    ['today', 'all', 'history'].forEach(function (m) {
      const btn = el('button', 'lg-seg-btn' + (m === mode ? ' is-active' : ''));
      btn.type = 'button';
      btn.setAttribute('data-mode', m);
      btn.setAttribute('aria-selected', m === mode ? 'true' : 'false');
      btn.textContent = t('meds.tab.' + m);
      btn.addEventListener('click', function () {
        mode = m;
        seg.querySelectorAll('.lg-seg-btn').forEach(function (b) {
          const on = b.getAttribute('data-mode') === m;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== m; });
      });
      seg.appendChild(btn);
    });
    root.appendChild(seg);

    panels.today = buildToday(state);
    panels.all = buildAll(state);
    panels.history = buildHistory(state);
    Object.keys(panels).forEach(function (k) {
      panels[k].hidden = k !== 'today';
      panels[k].classList.add('fc-full');
      root.appendChild(panels[k]);
    });
  }

  function buildAdherenceCircle(state, today) {
    let taken = 0, total = 0;
    (state.meds || []).forEach(function (med) {
      if (!isMedRelevant(state, med)) return;
      FamCare.data.doseSlots(med, today).forEach(function (slot) {
        total += 1;
        if (slot.status === 'taken') taken += 1;
      });
    });
    const pct = total > 0 ? Math.round((taken / total) * 100) : 100;
    const level = pct >= 80 ? 'ok' : (pct >= 50 ? 'warn' : 'bad');
    const wrap = el('div', 'fc-circle-wrap fc-ring-wrap');
    const circle = el('div', 'fc-circle');
    const r = 42;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - pct / 100);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    track.setAttribute('class', 'fc-circle-track');
    track.setAttribute('cx', '50');
    track.setAttribute('cy', '50');
    track.setAttribute('r', String(r));
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bar.setAttribute('class', 'fc-circle-bar is-' + level);
    bar.setAttribute('cx', '50');
    bar.setAttribute('cy', '50');
    bar.setAttribute('r', String(r));
    bar.setAttribute('stroke-dasharray', String(c));
    bar.setAttribute('stroke-dashoffset', String(offset));
    svg.appendChild(track);
    svg.appendChild(bar);
    circle.appendChild(svg);
    const label = el('div', 'fc-circle-label', pct + '%');
    circle.appendChild(label);
    wrap.appendChild(circle);
    wrap.appendChild(el('div', 'fc-circle-caption', t('meds.adherence')));
    return wrap;
  }

  function buildToday(state) {
    const box = el('div', 'lg-tab-panel');
    const today = FamCare.utils.localDate();
    box.appendChild(buildAdherenceCircle(state, today));
    const list = el('div', 'lg-todo-list');
    let count = 0;

    (state.meds || []).forEach(function (med) {
      if (!isMedRelevant(state, med)) return;
      const slots = FamCare.data.doseSlots(med, today);
      const member = memberOfMed(state, med);
      slots.forEach(function (slot) {
        count += 1;
        const row = el('div', 'lg-todo-row fc-card-pastel fc-soft-butter');
        const left = el('div', 'fc-med-left');
        left.appendChild(el('strong', null, med.name || 'Med'));
        const bits = [];
        if (med.dosage) bits.push(med.dosage);
        bits.push(slot.time || 'PRN');
        left.appendChild(el('span', 'fc-page-sub', bits.join(' · ')));
        if (member) {
          const av = el('span', 'fc-avatar fc-avatar-xs');
          av.style.background = member.color || 'var(--primary)';
          av.textContent = member.avatar || (member.name ? member.name.charAt(0) : '?');
          left.appendChild(av);
          left.appendChild(el('span', 'fc-page-sub', member.name));
        }
        row.appendChild(illu('pill', 'is-sm'));
      row.appendChild(left);

        let statusLabel = t('meds.pending');
        if (slot.status === 'taken') statusLabel = t('meds.taken');
        else if (slot.status === 'skipped') statusLabel = t('meds.skipped');
        else if (slot.isLate) statusLabel = t('meds.late');
        row.appendChild(el('span', 'fc-med-status', statusLabel));

        if (slot.status === 'pending') {
          const btns = el('div', 'lg-btn-group');
          const take = el('button', 'lg-btn', t('meds.take'));
          take.type = 'button';
          take.addEventListener('click', function () { doseAction(med.id, slot.doseKey, 'taken'); });
          const edit = el('button', 'lg-btn', t('meds.editTime'));
          edit.type = 'button';
          edit.addEventListener('click', function () { openEditTimeModal(med.id, slot.doseKey, slot.time); });
          const skip = el('button', 'lg-btn', t('meds.skip'));
          skip.type = 'button';
          skip.addEventListener('click', function () { doseAction(med.id, slot.doseKey, 'skipped'); });
          btns.appendChild(take);
          btns.appendChild(edit);
          btns.appendChild(skip);
          const editMed = el('button', 'lg-btn', t('med.edit'));
          editMed.type = 'button';
          editMed.addEventListener('click', function () {
            if (FamCare.pages.forms) FamCare.pages.forms.openMedForm({
              med: med,
              memberId: med.memberId,
              onDone: function () { FamCare.router.go('meds'); }
            });
          });
          const arch = el('button', 'lg-btn', med.archived ? t('med.unarchive') : t('med.archive'));
          arch.type = 'button';
          arch.addEventListener('click', function () {
            if (med.archived) FamCare.store.unarchiveMed(med.id);
            else FamCare.store.archiveMed(med.id);
            FamCare.router.go('meds');
          });
          const delM = el('button', 'lg-btn', t('med.delete'));
          delM.type = 'button';
          delM.addEventListener('click', function () {
            const snap = Object.assign({}, med);
            FamCare.store.deleteMed(med.id);
            CoreUIKit.toast(t('common.deleted'), {
              onUndo: function () { FamCare.store.addMed(snap); },
              undoLabel: t('common.undo'),
              timeout: 5000
            });
            FamCare.router.go('meds');
          });
          btns.appendChild(editMed);
          btns.appendChild(arch);
          btns.appendChild(delM);
          row.appendChild(btns);
        }
        list.appendChild(row);
      });
    });

    if (!count) box.appendChild(el('p', 'fc-page-sub', t('meds.noMedsToday')));
    else box.appendChild(list);
    return box;
  }


  function openEditTimeModal(medId, doseKey, currentTime) {
    const input = document.createElement('input');
    input.type = 'time';
    input.className = 'fc-input';
    input.value = currentTime || '08:00';
    const wrap = document.createElement('div');
    wrap.className = 'fc-field';
    const lbl = document.createElement('label');
    lbl.className = 'fc-label';
    lbl.textContent = t('meds.editTime');
    wrap.appendChild(lbl);
    wrap.appendChild(input);

    CoreUIKit.modal.open({
      title: t('meds.editTime'),
      body: wrap,
      actions: [
        { label: t('quickLog.close'), close: true },
        {
          label: t('meds.take'),
          primary: true,
          close: true,
          onClick: function () {
            const newTime = input.value;
            if (!newTime) return;
            const parts = doseKey.split('|');
            const datePart = parts[0];
            const newDoseKey = datePart + '|' + newTime;
            FamCare.store.update(function (s) {
              s.meds = (s.meds || []).map(function (m) {
                if (m.id !== medId) return m;
                const outcomes = (m.outcomes || []).filter(function (o) { return o.doseKey !== doseKey; });
                outcomes.push({ doseKey: newDoseKey, status: 'taken', actedAt: new Date().toISOString() });
                return Object.assign({}, m, { outcomes: outcomes });
              });
            });
            CoreUIKit.toast(t('meds.taken'));
          }
        }
      ]
    });
  }

  function doseAction(medId, doseKey, action) {
    FamCare.store.update(function (s) {
      s.meds = (s.meds || []).map(function (m) {
        if (m.id !== medId) return m;
        return FamCare.data.applyDoseAction(m, doseKey, action);
      });
    });
    const msg = action === 'taken' ? t('meds.taken') : t('meds.skipped');
    CoreUIKit.toast(msg, {
      onUndo: function () {
        FamCare.store.update(function (s) {
          s.meds = (s.meds || []).map(function (m) {
            if (m.id !== medId) return m;
            return FamCare.data.applyDoseAction(m, doseKey, 'undo');
          });
        });
        CoreUIKit.toast(t('meds.undone'));
      },
      undoLabel: t('meds.undo'),
      timeout: 5000
    });
  }

  function buildAll(state) {
    const box = el('div', 'lg-tab-panel');
    const byMember = {};
    (state.meds || []).forEach(function (med) {
      if (!isMedRelevant(state, med)) return;
      const m = memberOfMed(state, med);
      const key = m ? m.id : '_none';
      if (!byMember[key]) byMember[key] = { member: m, meds: [] };
      byMember[key].meds.push(med);
    });
    const keys = Object.keys(byMember);
    if (!keys.length) {
      box.appendChild(el('p', 'fc-page-sub', t('meds.noMedsToday')));
      return box;
    }
    keys.forEach(function (k) {
      const group = byMember[k];
      const card = el('div', 'lg-glass fc-card-pastel fc-soft-sky');
      card.appendChild(el('h3', 'fc-section-title', group.member ? group.member.name : '—'));
      group.meds.forEach(function (med) {
        const row = el('div', 'lg-tl-row');
        row.textContent = med.name + (med.dosage ? ' · ' + med.dosage : '') +
          (med.startDate ? ' · ' + med.startDate : '') +
          (med.durationDays ? ' ×' + med.durationDays + 'd' : '');
        card.appendChild(row);
      });
      box.appendChild(card);
    });
    return box;
  }

  function buildHistory(state) {
    const box = el('div', 'lg-tab-panel');
    const rows = [];
    (state.meds || []).forEach(function (med) {
      const member = memberOfMed(state, med);
      (med.outcomes || []).forEach(function (o) {
        rows.push({
          actedAt: o.actedAt,
          name: med.name,
          status: o.status,
          member: member
        });
      });
    });
    rows.sort(function (a, b) { return new Date(b.actedAt || 0) - new Date(a.actedAt || 0); });
    if (!rows.length) {
      box.appendChild(el('p', 'fc-page-sub', t('meds.noMedsToday')));
      return box;
    }
    const list = el('div', 'lg-todo-list');
    rows.forEach(function (r) {
      const row = el('div', 'lg-todo-row');
      const d = r.actedAt ? new Date(r.actedAt) : null;
      const time = d && !isNaN(d) ?
        FamCare.utils.localDate(d) + ' ' + FamCare.utils.pad2(d.getHours()) + ':' + FamCare.utils.pad2(d.getMinutes()) : '—';
      row.textContent = time + ' · ' + (r.name || '') + ' · ' +
        (r.member ? r.member.name + ' · ' : '') +
        (r.status === 'skipped' ? t('meds.skipped') : t('meds.taken'));
      list.appendChild(row);
    });
    box.appendChild(list);
    return box;
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.meds = { render: render };
})();
