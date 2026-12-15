/**
 * FamCare data model migration (v6.8 → redesign)
 * - One-time snapshot backup before mutate
 * - Meds: stockRemaining, refillThreshold
 * - doseEvents from outcomes/intakes (no duplicates)
 * - settings: enabledVitals, notificationSettings, onboardingCompleted, firstSuccessfulLogAt
 */
(function (global) {
  "use strict";

  const DEFAULT_ENABLED_VITALS = ["temperature", "blood_pressure", "blood_glucose"];
  const DEFAULT_NOTIFICATION_SETTINGS = {
    escalationGraceMinutes: 60,
    caregiverContact: null,
    doseRemindersEnabled: true,
    abnormalVitalAlertsEnabled: true
  };

  function clone(v) {
    try {
      return JSON.parse(JSON.stringify(v));
    } catch (_) {
      return v;
    }
  }

  function makeDoseKey(dateStr, time) {
    const d = String(dateStr || "").slice(0, 10);
    const tm = time && String(time).trim() ? String(time).trim().slice(0, 5) : "daily";
    return d + "|" + tm;
  }

  function parseDoseKey(doseKey) {
    const parts = String(doseKey || "").split("|");
    return { date: parts[0] || "", time: parts[1] && parts[1] !== "daily" ? parts[1] : "" };
  }

  /** Build ISO-ish scheduledAt from date + HH:mm local */
  function scheduledAtFrom(date, time) {
    const t = time && /^\d{1,2}:\d{2}/.test(time) ? time.slice(0, 5) : "12:00";
    return date + "T" + t + ":00";
  }

  /**
   * Convert a medication's outcomes/intakes into doseEvents entries.
   */
  function doseEventsFromMed(med) {
    if (!med || !med.id) return [];
    const events = [];
    const seen = {};
    const memberId = med.memberId || null;

    (med.outcomes || []).forEach((o) => {
      if (!o || !o.doseKey) return;
      if (seen[o.doseKey]) return;
      seen[o.doseKey] = true;
      const { date, time } = parseDoseKey(o.doseKey);
      events.push({
        id: "de_" + med.id + "_" + o.doseKey.replace(/\|/g, "_"),
        medicationId: med.id,
        memberId,
        scheduledAt: scheduledAtFrom(date || (o.actedAt || "").slice(0, 10), time || o.time),
        takenAt: o.status === "taken" ? o.actedAt || null : null,
        status: o.status === "taken" ? "taken" : o.status === "skipped" ? "skipped" : "overdue",
        note: o.note || null,
        doseKey: o.doseKey
      });
    });

    (med.intakes || []).forEach((i) => {
      if (!i || !i.timestamp) return;
      if (i.status === "skipped") return;
      const date = String(i.timestamp).slice(0, 10);
      const timePart = String(i.timestamp).slice(11, 16);
      const doseKey = i.doseKey || makeDoseKey(date, timePart);
      if (seen[doseKey]) return;
      seen[doseKey] = true;
      events.push({
        id: "de_" + med.id + "_" + doseKey.replace(/\|/g, "_"),
        medicationId: med.id,
        memberId,
        scheduledAt: scheduledAtFrom(date, timePart),
        takenAt: i.timestamp,
        status: "taken",
        note: null,
        doseKey
      });
    });

    return events;
  }

  function migrateMedication(med) {
    if (!med || typeof med !== "object") return med;
    const next = { ...med };
    if (next.stockRemaining === undefined) next.stockRemaining = null;
    if (next.refillThreshold === undefined || next.refillThreshold === null) {
      next.refillThreshold = 5;
    }
    if (!Array.isArray(next.doseTimes) && next.schedule) {
      next.doseTimes = Array.isArray(next.schedule) ? next.schedule.slice() : [];
    }
    if (!next.doseUnit) next.doseUnit = "tablet";
    return next;
  }

  function migrateMedications(list) {
    return (list || []).map(migrateMedication);
  }

  function buildDoseEventsFromMedicines(medicines) {
    const all = [];
    const seenIds = {};
    (medicines || []).forEach((med) => {
      doseEventsFromMed(med).forEach((ev) => {
        if (seenIds[ev.id]) return;
        seenIds[ev.id] = true;
        all.push(ev);
      });
    });
    return all;
  }

  /**
   * Merge existing doseEvents with newly derived ones (prefer existing).
   */
  function mergeDoseEvents(existing, derived) {
    const map = {};
    (existing || []).forEach((e) => {
      if (e && e.id) map[e.id] = e;
    });
    (derived || []).forEach((e) => {
      if (!e || !e.id) return;
      if (!map[e.id]) map[e.id] = e;
    });
    return Object.values(map);
  }

  function migrateSettings(settings, opts) {
    const s = settings && typeof settings === "object" ? { ...settings } : {};
    if (!Array.isArray(s.enabledVitals) || s.enabledVitals.length === 0) {
      s.enabledVitals = DEFAULT_ENABLED_VITALS.slice();
    }
    if (!s.notificationSettings || typeof s.notificationSettings !== "object") {
      s.notificationSettings = { ...DEFAULT_NOTIFICATION_SETTINGS };
    } else {
      s.notificationSettings = {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        ...s.notificationSettings
      };
    }
    if (typeof s.onboardingCompleted !== "boolean") {
      s.onboardingCompleted = !!(opts && opts.onboarded);
    }
    if (s.firstSuccessfulLogAt === undefined) {
      s.firstSuccessfulLogAt = (opts && opts.firstSuccessfulLogAt) || null;
    }
    return s;
  }

  /**
   * Full migration pass. Pure; does not touch storage.
   * @returns {{ ok, medicines, doseEvents, settings, backup }}
   */
  function runMigration(input) {
    const backup = {
      family: clone(input.family),
      cases: clone(input.cases),
      logs: clone(input.logs),
      medicines: clone(input.medicines),
      doseEvents: clone(input.doseEvents),
      settings: clone(input.settings),
      babyEvents: clone(input.babyEvents),
      vaccines: clone(input.vaccines),
      moods: clone(input.moods)
    };

    try {
      const medicines = migrateMedications(input.medicines || []);
      const derived = buildDoseEventsFromMedicines(medicines);
      const doseEvents = mergeDoseEvents(input.doseEvents || [], derived);
      const settings = migrateSettings(input.settings, {
        onboarded: input.onboarded,
        firstSuccessfulLogAt: input.firstSuccessfulLogAt
      });
      return { ok: true, medicines, doseEvents, settings, backup };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err), backup };
    }
  }

  /** Apply stock decrement / restore for taken undo */
  function adjustStock(med, delta) {
    if (!med || med.stockRemaining == null || typeof med.stockRemaining !== "number") {
      return med;
    }
    const next = Math.max(0, med.stockRemaining + delta);
    return { ...med, stockRemaining: next };
  }

  function isRefillDue(med) {
    if (!med) return false;
    if (med.stockRemaining == null) return false;
    const th = med.refillThreshold != null ? med.refillThreshold : 5;
    return med.stockRemaining <= th;
  }

  global.FamCareMigration = {
    DEFAULT_ENABLED_VITALS,
    DEFAULT_NOTIFICATION_SETTINGS,
    makeDoseKey,
    parseDoseKey,
    doseEventsFromMed,
    migrateMedication,
    migrateMedications,
    buildDoseEventsFromMedicines,
    mergeDoseEvents,
    migrateSettings,
    runMigration,
    adjustStock,
    isRefillDue,
    scheduledAtFrom
  };
})(typeof window !== "undefined" ? window : globalThis);
