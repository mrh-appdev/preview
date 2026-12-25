/* js/data.js — domain pure functions */
(function () {
  'use strict';

  function localDateFromISO(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return FamCare.utils.localDate(d);
  }

  function parseTimeToMinutes(time) {
    if (!time || typeof time !== 'string') return null;
    const parts = time.split(':');
    if (parts.length < 2) return null;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  function memberAgeYears(member) {
    if (!member || !member.dob) return null;
    const dob = new Date(member.dob);
    if (isNaN(dob.getTime())) return null;
    const now = new Date();
    let y = now.getFullYear() - dob.getFullYear();
    const md = now.getMonth() - dob.getMonth();
    if (md < 0 || (md === 0 && now.getDate() < dob.getDate())) y -= 1;
    return y < 0 ? 0 : y;
  }

  function ageGroup(member) {
    const y = memberAgeYears(member);
    if (y == null) return 'child';
    if (y < 1) return 'infant';
    if (y < 4) return 'toddler';
    return 'child';
  }

  function tempLevel(tempC) {
    const t = parseFloat(tempC);
    if (isNaN(t) || t < 30 || t > 45) return { level: 0, token: 'none' };
    if (t < 37.5) return { level: 1, token: 'ok' };
    if (t < 38) return { level: 2, token: 'warn' };
    if (t < 39) return { level: 3, token: 'fever' };
    return { level: 4, token: 'high' };
  }

  function inCourse(med, dateStr) {
    if (!med || med.archived) return false;
    if (!med.startDate) return true;
    if (dateStr < med.startDate) return false;
    const days = parseInt(med.durationDays, 10);
    if (!days || isNaN(days) || days <= 0) return true;
    const start = new Date(med.startDate + 'T00:00:00');
    if (isNaN(start.getTime())) return true;
    const end = new Date(start.getTime());
    end.setDate(end.getDate() + days - 1);
    const endStr = FamCare.utils.localDate(end);
    return dateStr <= endStr;
  }

  function doseSlots(med, dateStr) {
    if (!med || med.archived || !inCourse(med, dateStr)) return [];
    const times = (med.doseTimes && med.doseTimes.length) ? med.doseTimes.slice() : [''];
    const outcomes = med.outcomes || [];
    const today = FamCare.utils.localDate();
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

    const slots = times.map(function (time) {
      const t = time || '';
      const doseKey = dateStr + '|' + (t || 'daily');
      const outcome = outcomes.find(function (o) { return o.doseKey === doseKey; });
      let status = 'pending';
      let actedAt = null;
      if (outcome) {
        status = outcome.status === 'skipped' ? 'skipped' : 'taken';
        actedAt = outcome.actedAt || null;
      }
      const isPRN = !t;
      let isLate = false;
      if (status === 'pending') {
        if (dateStr < today) isLate = true;
        else if (dateStr === today && t) {
          const tm = parseTimeToMinutes(t);
          if (tm != null && tm < nowMin) isLate = true;
        }
      }
      return {
        doseKey: doseKey,
        date: dateStr,
        time: t,
        status: status,
        actedAt: actedAt,
        isLate: isLate,
        isPRN: isPRN
      };
    });

    slots.sort(function (a, b) {
      if (a.isPRN && !b.isPRN) return 1;
      if (!a.isPRN && b.isPRN) return -1;
      return (a.time || '').localeCompare(b.time || '');
    });
    return slots;
  }

  function applyDoseAction(med, doseKey, action, opts) {
    opts = opts || {};
    const actedAt = opts.actedAt || new Date().toISOString();
    const outcomes = (med.outcomes || []).slice();
    const idx = outcomes.findIndex(function (o) { return o.doseKey === doseKey; });

    if (action === 'undo') {
      if (idx !== -1) outcomes.splice(idx, 1);
    } else if (action === 'taken' || action === 'skipped') {
      const rec = { doseKey: doseKey, status: action === 'skipped' ? 'skipped' : 'taken', actedAt: actedAt };
      if (idx === -1) outcomes.push(rec);
      else outcomes[idx] = rec;
    }

    return Object.assign({}, med, { outcomes: outcomes });
  }

  function careSummary(member, events, dateStr) {
    const list = (events || []).filter(function (e) {
      return e.memberId === member.id && localDateFromISO(e.at) === dateStr;
    });
    let feedCount = 0, milkMl = 0, waterMl = 0, nappyCount = 0, sleepMin = 0;
    list.forEach(function (e) {
      const p = e.payload || {};
      if (e.type === 'feed') {
        const ml = parseFloat(p.amountMl) || 0;
        if (p.feedKind === 'water') {
          waterMl += ml;
        } else {
          feedCount += 1;
          milkMl += ml;
        }
      } else if (e.type === 'nappy') {
        nappyCount += 1;
      } else if (e.type === 'sleep') {
        const start = p.sleepStart ? new Date(p.sleepStart) : null;
        const end = p.sleepEnd ? new Date(p.sleepEnd) : null;
        if (start && end && !isNaN(start) && !isNaN(end) && end > start) {
          sleepMin += Math.round((end - start) / 60000);
        }
      }
    });
    return {
      feedCount: feedCount,
      milkMl: milkMl,
      waterMl: waterMl,
      nappyCount: nappyCount,
      sleepMin: sleepMin,
      ageGroup: ageGroup(member)
    };
  }

  function formatCareEvent(e, t) {
    t = t || function (k) { return k; };
    const p = e.payload || {};
    if (e.type === 'feed') {
      const kind = p.feedKind || 'formula';
      const ml = p.amountMl != null ? p.amountMl + 'ml' : '';
      const key = 'quickLog.feed.type.' + kind;
      const label = t(key);
      return (label !== key ? label : kind) + (ml ? ' · ' + ml : '');
    }
    if (e.type === 'nappy') {
      const bits = [];
      if (p.wet) bits.push(t('quickLog.nappy.wet'));
      if (p.dirty) bits.push(t('quickLog.nappy.dirty'));
      return bits.join(' · ') || t('quickLog.tab.nappy');
    }
    if (e.type === 'sleep') {
      const start = p.sleepStart ? new Date(p.sleepStart) : null;
      const end = p.sleepEnd ? new Date(p.sleepEnd) : null;
      if (start && end && end > start) {
        const min = Math.round((end - start) / 60000);
        const h = Math.floor(min / 60);
        const m = min % 60;
        return h + 'h ' + m + 'm';
      }
      return t('quickLog.tab.sleep');
    }
    if (e.type === 'temp') {
      return (p.tempC != null ? p.tempC + '°C' : '') + (p.notes ? ' · ' + p.notes : '');
    }
    if (e.type === 'mood') {
      return (p.emoji || '') + (p.notes ? ' ' + p.notes : '');
    }
    if (e.type === 'growth') {
      const bits = [];
      const w = p.weightKg != null ? p.weightKg : (e.weight != null ? e.weight : null);
      const h = p.heightCm != null ? p.heightCm : (e.height != null ? e.height : null);
      const hd = p.headCm != null ? p.headCm : (e.head != null ? e.head : null);
      if (w != null) bits.push(w + 'kg');
      if (h != null) bits.push(h + 'cm');
      if (hd != null) bits.push('⌀' + hd + 'cm');
      return (t('quickLog.tab.growth') || 'Growth') + (bits.length ? ' · ' + bits.join(' · ') : '');
    }
    if (e.type === 'bath') {
      const dur = p.durationMin != null ? p.durationMin : (e.durationMin != null ? e.durationMin : null);
      return (t('quickLog.tab.bath') || 'Bath') + (dur != null ? ' · ' + dur + 'm' : '');
    }
    return e.type || '';
  }

  function activeCasesForMember(cases, memberId) {
    return (cases || []).filter(function (c) {
      return c.memberId === memberId && c.status !== 'closed' && c.status !== 'archived';
    });
  }

  function pendingMedCountToday(state, memberId) {
    const today = FamCare.utils.localDate();
    const activeCaseIds = {};
    (state.cases || []).forEach(function (c) {
      if (c.memberId === memberId && c.status !== 'closed' && c.status !== 'archived') {
        activeCaseIds[c.id] = true;
      }
    });
    let n = 0;
    (state.meds || []).forEach(function (med) {
      if (med.archived) return;
      if (med.caseId && !activeCaseIds[med.caseId]) return;
      // if med has memberId directly
      if (med.memberId && med.memberId !== memberId) return;
      if (med.caseId) {
        const cs = (state.cases || []).find(function (c) { return c.id === med.caseId; });
        if (cs && cs.memberId !== memberId) return;
      }
      doseSlots(med, today).forEach(function (s) {
        if (s.status === 'pending') n += 1;
      });
    });
    return n;
  }

  function todayMaxTemp(state, memberId) {
    const today = FamCare.utils.localDate();
    let max = null;
    (state.logs || []).forEach(function (log) {
      if (log.tempC == null) return;
      if (localDateFromISO(log.at) !== today) return;
      if (log.memberId && log.memberId !== memberId) return;
      if (log.caseId) {
        const cs = (state.cases || []).find(function (c) { return c.id === log.caseId; });
        if (cs && cs.memberId !== memberId) return;
      }
      const t = parseFloat(log.tempC);
      if (!isNaN(t) && (max == null || t > max)) max = t;
    });
    // also care temp events
    (state.care || []).forEach(function (e) {
      if (e.type !== 'temp' || e.memberId !== memberId) return;
      if (localDateFromISO(e.at) !== today) return;
      const t = parseFloat((e.payload || {}).tempC);
      if (!isNaN(t) && (max == null || t > max)) max = t;
    });
    return max;
  }


  function ageInMonths(member) {
    if (!member || !member.dob) return null;
    const dob = new Date(member.dob + 'T00:00:00');
    if (isNaN(dob.getTime())) return null;
    const now = new Date();
    let months = (now.getFullYear() - dob.getFullYear()) * 12 + (now.getMonth() - dob.getMonth());
    if (now.getDate() < dob.getDate()) months -= 1;
    return months < 0 ? 0 : months;
  }

  function casesForMember(state, memberId, includeClosed) {
    return (state.cases || []).filter(function (c) {
      if (c.memberId !== memberId) return false;
      if (includeClosed) return true;
      return c.status !== 'closed';
    });
  }

  function latestGrowth(member, state) {
    if (!member) return null;
    const list = (state.care || []).filter(function (e) {
      return e.memberId === member.id && e.type === 'growth';
    }).sort(function (a, b) {
      return new Date(b.at) - new Date(a.at);
    });
    return list[0] || null;
  }

  function growthDelta(member, state) {
    if (!member) return null;
    const list = (state.care || []).filter(function (e) {
      return e.memberId === member.id && e.type === 'growth';
    }).sort(function (a, b) {
      return new Date(b.at) - new Date(a.at);
    });
    if (list.length < 2) return null;
    const a = list[0];
    const b = list[1];
    return {
      weight: (a.weight != null && b.weight != null) ? +(a.weight - b.weight).toFixed(2) : null,
      height: (a.height != null && b.height != null) ? +(a.height - b.height).toFixed(1) : null,
      head: (a.head != null && b.head != null) ? +(a.head - b.head).toFixed(1) : null,
      fromDate: String(b.at || '').slice(0, 10)
    };
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.data = {
    doseSlots: doseSlots,
    applyDoseAction: applyDoseAction,
    careSummary: careSummary,
    memberAgeYears: memberAgeYears,
    ageGroup: ageGroup,
    ageInMonths: ageInMonths,
    tempLevel: tempLevel,
    formatCareEvent: formatCareEvent,
    localDateFromISO: localDateFromISO,
    activeCasesForMember: activeCasesForMember,
    casesForMember: casesForMember,
    pendingMedCountToday: pendingMedCountToday,
    todayMaxTemp: todayMaxTemp,
    inCourse: inCourse,
    latestGrowth: latestGrowth,
    growthDelta: growthDelta
  };
})();
