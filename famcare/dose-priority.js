/**
 * Step 5 — Priority dose selection + 7-day adherence (pure helpers).
 * Reuses app doseKey / outcomes; does not rename storage keys.
 */
(function (global) {
  "use strict";

  const DUE_NOW_WINDOW_MIN = 30; // minutes around scheduled time

  function parseMins(t) {
    const p = String(t || "").split(":").map((n) => parseInt(n, 10));
    if (p.length < 2 || isNaN(p[0]) || isNaN(p[1])) return null;
    return p[0] * 60 + p[1];
  }

  function todayStr(d) {
    const x = d || new Date();
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, "0");
    const day = String(x.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function addDays(ymd, delta) {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return todayStr(dt);
  }

  /**
   * Map slot → display status: taken | skipped | overdue | due_now | pending
   */
  function displayStatus(slot, nowMins) {
    if (!slot) return "pending";
    if (slot.status === "taken") return "taken";
    if (slot.status === "skipped") return "skipped";
    if (slot.status === "pending" && slot.isLate) return "overdue";
    if (slot.status === "pending") {
      const mins = parseMins(slot.time);
      if (mins == null) return "due_now";
      const diff = Math.abs((nowMins != null ? nowMins : 0) - mins);
      if (diff <= DUE_NOW_WINDOW_MIN) return "due_now";
      return "pending";
    }
    return slot.status || "pending";
  }

  function statusMeta(status, lang) {
    const zh = lang === "zh";
    switch (status) {
      case "taken":
        return { status, label: zh ? "已服" : "Taken", icon: "CheckCircle2", badgeClass: "is-done" };
      case "skipped":
        return { status, label: zh ? "已略過" : "Skipped", icon: "X", badgeClass: "is-offline" };
      case "overdue":
        return { status, label: zh ? "已過期" : "Overdue", icon: "AlertTriangle", badgeClass: "is-overdue" };
      case "due_now":
        return { status, label: zh ? "現在到期" : "Due now", icon: "Clock", badgeClass: "is-due-now" };
      default:
        return { status: "pending", label: zh ? "待服" : "Upcoming", icon: "Clock", badgeClass: "is-due-now" };
    }
  }

  /**
   * Priority: overdue first, then due_now, then soonest pending today.
   * Returns one card model or null.
   */
  function pickPriorityCard(medicines, family, opts) {
    const getSlots = (global.getTodayDoseSlots || opts && opts.getTodayDoseSlots);
    if (!getSlots) return null;
    const today = (opts && opts.today) || todayStr();
    const nowMins =
      opts && opts.nowMins != null
        ? opts.nowMins
        : new Date().getHours() * 60 + new Date().getMinutes();
    const members = {};
    (family || []).forEach((f) => {
      if (f && f.id) members[f.id] = f;
    });
    // Meds often only store caseId — map case → member for display names
    const caseMember = {};
    ((opts && opts.cases) || []).forEach((c) => {
      if (c && c.id && c.memberId) caseMember[c.id] = c.memberId;
    });
    function resolveMember(med) {
      if (!med) return null;
      if (med.memberId && members[med.memberId]) return members[med.memberId];
      const mid = med.caseId ? caseMember[med.caseId] : null;
      return mid && members[mid] ? members[mid] : null;
    }

    const candidates = [];
    (medicines || []).forEach((med) => {
      if (!med || med.archived) return;
      const slots = getSlots(med, today) || [];
      slots.forEach((slot) => {
        if (slot.status === "taken" || slot.status === "skipped") return;
        const ds = displayStatus(slot, nowMins);
        // overdue first, then due_now, then upcoming; within rank, earlier time first
        const rank = ds === "overdue" ? 0 : ds === "due_now" ? 1 : 2;
        const tmin = parseMins(slot.time);
        candidates.push({
          rank,
          tmin: tmin == null ? 24 * 60 : tmin,
          med,
          slot,
          displayStatus: ds,
          member: resolveMember(med)
        });
      });
    });

    if (!candidates.length) return null;
    candidates.sort((a, b) => a.rank - b.rank || a.tmin - b.tmin);
    const top = candidates[0];
    const refillDue =
      global.FamCareMigration && global.FamCareMigration.isRefillDue
        ? global.FamCareMigration.isRefillDue(top.med)
        : top.med.stockRemaining != null &&
          top.med.stockRemaining <= (top.med.refillThreshold != null ? top.med.refillThreshold : 5);
    const mem = top.member;
    const memberId = (mem && mem.id) || top.med.memberId || (top.med.caseId && caseMember[top.med.caseId]) || null;

    return {
      medicationId: top.med.id,
      memberId: memberId,
      memberName: (mem && (global.formatMemberDisplay ? global.formatMemberDisplay(mem) : mem.name)) || (opts && opts.unknownMember) || "—",
      medName: top.med.name || "—",
      dosage: top.med.dosage || "",
      time: top.slot.time || "",
      doseKey: top.slot.doseKey,
      displayStatus: top.displayStatus,
      meta: statusMeta(top.displayStatus, (opts && opts.lang) || "zh"),
      refillDue,
      stockRemaining: top.med.stockRemaining
    };
  }

  /**
   * Plain-language 7-day adherence for one med morning-style count.
   * Counts scheduled slots in last 7 days (including today) vs taken.
   */
  function sevenDayAdherence(med, opts) {
    const getSlots =
      (opts && opts.getSlotsForDate) ||
      global.getDoseSlotsForDate ||
      function (m, day) {
        return global.getTodayDoseSlots ? global.getTodayDoseSlots(m, day) : [];
      };
    const end = (opts && opts.today) || todayStr();
    let total = 0;
    let taken = 0;
    for (let i = 6; i >= 0; i--) {
      const day = addDays(end, -i);
      const slots = getSlots(med, day) || [];
      slots.forEach((s) => {
        total += 1;
        if (s.status === "taken") taken += 1;
      });
    }
    return { taken, total, pct: total ? Math.round((taken / total) * 100) : 100 };
  }

  function adherenceSentence(adherence, lang) {
    const zh = lang === "zh";
    if (!adherence || !adherence.total) {
      return zh ? "近 7 日暫未見服藥記錄" : "No dose records in the last 7 days";
    }
    if (!adherence.taken) {
      return zh ? "近 7 日暫未見服藥記錄" : "No dose records in the last 7 days";
    }
    if (zh) {
      return "近 7 日已記錄 " + adherence.taken + " / " + adherence.total + " 次劑量";
    }
    return adherence.taken + " of " + adherence.total + " doses logged in the last 7 days";
  }

  function dayProgress(medicines, opts) {
    const getSlots = global.getTodayDoseSlots || (opts && opts.getTodayDoseSlots);
    const today = (opts && opts.today) || todayStr();
    let total = 0;
    let done = 0;
    (medicines || []).forEach((med) => {
      if (!med || med.archived) return;
      const slots = getSlots ? getSlots(med, today) || [] : [];
      slots.forEach((s) => {
        total += 1;
        if (s.status === "taken" || s.status === "skipped") done += 1;
      });
    });
    return { completed: done, total };
  }

  global.FamCareDosePriority = {
    DUE_NOW_WINDOW_MIN,
    displayStatus,
    statusMeta,
    pickPriorityCard,
    sevenDayAdherence,
    adherenceSentence,
    dayProgress,
    todayStr,
    addDays
  };
})(typeof window !== "undefined" ? window : globalThis);
