const { useState, useEffect, useMemo, Component, useRef } = React;
const APP_VERSION = "v2.0.0-polish.18"; // audit fixes: quicklog memberId, temp without case, display names
const BUG_REPORT_FORM_URL = "https://forms.gle/F6GQaBneSXsLqEKs8";
const APP_RELEASE_DATE = "2026-12-16";
const APP_BUILD_ID = "bld-20261217-p18";
function hasValidTemp(val) {
  return val !== null && val !== void 0 && val !== "" && !isNaN(Number(val));
}
/** 4-level temperature styling (Celsius). Levels: 1=normal, 2=elevated, 3=fever, 4=high fever */
function getTempLevel(tempC) {
  if (!hasValidTemp(tempC)) return { level: 0, text: "text-slate-500", bg: "bg-[#FAF5EB]", border: "border-slate-200", ring: "ring-slate-200", bar: "bg-slate-300", box: "bg-[#FAF5EB] border-slate-200 text-slate-600", labelEn: "", labelZh: "" };
  const t = Number(tempC);
  // 4-level: Normal / Elevated / Fever / High — box uses same logic as text color
  if (t < 37.5) return { level: 1, text: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-300", ring: "ring-emerald-200", bar: "bg-emerald-400", box: "bg-emerald-50 border-emerald-300 text-emerald-700", labelEn: "Normal", labelZh: "正常" };
  if (t < 38.0) return { level: 2, text: "text-amber-700", bg: "bg-amber-50", border: "border-amber-300", ring: "ring-amber-200", bar: "bg-amber-400", box: "bg-amber-50 border-amber-300 text-amber-700", labelEn: "Elevated", labelZh: "偏高" };
  if (t < 39.0) return { level: 3, text: "text-orange-700", bg: "bg-orange-50", border: "border-orange-300", ring: "ring-orange-200", bar: "bg-orange-500", box: "bg-orange-50 border-orange-300 text-orange-700", labelEn: "Fever", labelZh: "發燒" };
  return { level: 4, text: "text-red-700", bg: "bg-red-50", border: "border-red-300", ring: "ring-red-200", bar: "bg-red-500", box: "bg-red-50 border-red-300 text-red-700", labelEn: "High fever", labelZh: "高燒" };
}
function getTempTextClass(tempC) {
  return getTempLevel(tempC).text;
}

/** Adult vital classifiers — prefer FamCareVitalInsights when loaded (polish.9) */
function classifyBP(sys, dia) {
  if (window.FamCareVitalInsights && window.FamCareVitalInsights.classifyBP) return window.FamCareVitalInsights.classifyBP(sys, dia);
  const s = Number(sys), d = Number(dia);
  if (!s || !d || isNaN(s) || isNaN(d)) return { key: "na", labelZh: "—", labelEn: "—", icon: "Activity", cls: "text-slate-500 bg-slate-50 border-slate-200" };
  if (s >= 180 || d >= 120) return { key: "crisis", labelZh: "緊急", labelEn: "Crisis", icon: "AlertCircle", cls: "text-red-800 bg-red-100 border-red-400" };
  if (s >= 140 || d >= 90) return { key: "high", labelZh: "偏高", labelEn: "High", icon: "AlertCircle", cls: "text-orange-700 bg-orange-50 border-orange-300" };
  if (s >= 130 || d >= 80) return { key: "elevated", labelZh: "略高", labelEn: "Elevated", icon: "Activity", cls: "text-amber-700 bg-amber-50 border-amber-300" };
  if (s < 90 || d < 60) return { key: "low", labelZh: "偏低", labelEn: "Low", icon: "Activity", cls: "text-sky-700 bg-sky-50 border-sky-300" };
  return { key: "normal", labelZh: "正常", labelEn: "Normal", icon: "CheckCircle2", cls: "text-emerald-700 bg-emerald-50 border-emerald-300" };
}
function classifyHR(bpm) {
  if (window.FamCareVitalInsights && window.FamCareVitalInsights.classifyHR) return window.FamCareVitalInsights.classifyHR(bpm);
  const n = Number(bpm);
  if (!n || isNaN(n)) return { key: "na", labelZh: "—", labelEn: "—", icon: "HeartPulse", cls: "text-slate-500 bg-slate-50 border-slate-200" };
  if (n > 120 || n < 40) return { key: "attention", labelZh: "需注意", labelEn: "Seek care", icon: "AlertCircle", cls: "text-red-700 bg-red-50 border-red-300" };
  if (n > 100) return { key: "high", labelZh: "偏高", labelEn: "High", icon: "Activity", cls: "text-orange-700 bg-orange-50 border-orange-300" };
  if (n < 50) return { key: "low", labelZh: "偏低", labelEn: "Low", icon: "Activity", cls: "text-sky-700 bg-sky-50 border-sky-300" };
  return { key: "normal", labelZh: "正常", labelEn: "Normal", icon: "CheckCircle2", cls: "text-emerald-700 bg-emerald-50 border-emerald-300" };
}
function classifyGlucose(mmol, context) {
  if (window.FamCareVitalInsights && window.FamCareVitalInsights.classifyGlucose) return window.FamCareVitalInsights.classifyGlucose(mmol, context);
  const n = Number(mmol);
  if (!n || isNaN(n)) return { key: "na", labelZh: "—", labelEn: "—", icon: "Activity", cls: "text-slate-500 bg-slate-50 border-slate-200" };
  const fasting = context === "fasting";
  if (fasting) {
    if (n >= 7.0) return { key: "high", labelZh: "偏高", labelEn: "High", icon: "AlertCircle", cls: "text-orange-700 bg-orange-50 border-orange-300" };
    if (n < 3.9) return { key: "low", labelZh: "偏低", labelEn: "Low", icon: "AlertCircle", cls: "text-sky-700 bg-sky-50 border-sky-300" };
    return { key: "normal", labelZh: "正常", labelEn: "Normal", icon: "CheckCircle2", cls: "text-emerald-700 bg-emerald-50 border-emerald-300" };
  }
  if (n >= 11.1) return { key: "high", labelZh: "偏高", labelEn: "High", icon: "AlertCircle", cls: "text-orange-700 bg-orange-50 border-orange-300" };
  if (n < 3.9) return { key: "low", labelZh: "偏低", labelEn: "Low", icon: "AlertCircle", cls: "text-sky-700 bg-sky-50 border-sky-300" };
  return { key: "normal", labelZh: "正常", labelEn: "Normal", icon: "CheckCircle2", cls: "text-emerald-700 bg-emerald-50 border-emerald-300" };
}
function classifySpO2(pct) {
  if (window.FamCareVitalInsights && window.FamCareVitalInsights.classifySpO2) return window.FamCareVitalInsights.classifySpO2(pct);
  const n = Number(pct);
  if (!n || isNaN(n)) return { key: "na", labelZh: "—", labelEn: "—", icon: "Activity", cls: "text-slate-500 bg-slate-50 border-slate-200" };
  if (n < 90) return { key: "attention", labelZh: "需注意", labelEn: "Seek care", icon: "AlertCircle", cls: "text-red-700 bg-red-50 border-red-300" };
  if (n < 95) return { key: "low", labelZh: "偏低", labelEn: "Low", icon: "Activity", cls: "text-amber-700 bg-amber-50 border-amber-300" };
  return { key: "normal", labelZh: "正常", labelEn: "Normal", icon: "CheckCircle2", cls: "text-emerald-700 bg-emerald-50 border-emerald-300" };
}

function TimeQuickChips({ value, onChange, lang }) {
  const apply = (deltaMin) => {
    const base = deltaMin === 0 ? new Date() : new Date(Date.now() + deltaMin * 60000);
    const off = base.getTimezoneOffset() * 60000;
    const local = new Date(base.getTime() - off).toISOString().slice(0, 16);
    onChange(local);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "time-chips" },
    /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => apply(0) }, lang === "zh" ? "現在" : "Now"),
    /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => apply(-15) }, lang === "zh" ? "−15 分" : "−15 min"),
    /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => apply(-30) }, lang === "zh" ? "−30 分" : "−30 min"),
    /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => apply(-60) }, lang === "zh" ? "−1 小時" : "−1 h")
  );
}
function TempLegend({ lang }) {
  const items = [
    { c: "#10b981", en: "<37.5 Normal", zh: "<37.5 正常" },
    { c: "#f59e0b", en: "37.5–38 Elevated", zh: "37.5–38 偏高" },
    { c: "#f97316", en: "38–39 Fever", zh: "38–39 發燒" },
    { c: "#ef4444", en: "≥39 High", zh: "≥39 高燒" }
  ];
  return /* @__PURE__ */ React.createElement("div", { className: "temp-legend", "aria-label": lang === "zh" ? "體溫色階" : "Temperature colour scale" },
    items.map((it) => /* @__PURE__ */ React.createElement("span", { key: it.en },
      /* @__PURE__ */ React.createElement("i", { style: { background: it.c } }),
      lang === "zh" ? it.zh : it.en
    ))
  );
}

/** Compact CSS/HTML5 temperature trend bars for a list of logs (newest last preferred). */
function TempTrendGraphic({ logs, formatTemp, lang, maxPoints = 8 }) {
  const points = (logs || []).filter((l) => hasValidTemp(l.tempC)).slice(-maxPoints);
  if (points.length < 2) return null;
  const vals = points.map((l) => Number(l.tempC));
  const minV = Math.min(...vals, 36.5);
  const maxV = Math.max(...vals, 39.5);
  const span = Math.max(maxV - minV, 0.5);
  return /* @__PURE__ */ React.createElement("div", { className: "mt-2 pt-2 border-t border-slate-100/80" },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-end gap-0.5 h-10 w-full" },
      points.map((l, i) => {
        const v = Number(l.tempC);
        const h = Math.max(12, Math.round(((v - minV) / span) * 100));
        const st = getTempLevel(v);
        return /* @__PURE__ */ React.createElement("div", {
          key: l.id || i,
          className: "flex-1 flex flex-col items-center justify-end h-full gap-0.5 min-w-0",
          title: `${formatTemp(v)} · ${new Date(l.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
        },
          /* @__PURE__ */ React.createElement("span", { className: `text-[8px] font-bold leading-none ${st.text}` }, v.toFixed(1)),
          /* @__PURE__ */ React.createElement("div", { className: `w-full max-w-[14px] mx-auto rounded-t-sm ${st.bar}`, style: { height: `${h}%` } })
        );
      })
    ),
    /* @__PURE__ */ React.createElement("div", { className: "flex justify-between mt-0.5 text-[9px] text-slate-400" },
      /* @__PURE__ */ React.createElement("span", null, new Date(points[0].timestamp).toLocaleDateString([], { month: "short", day: "numeric" })),
      /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "體溫趨勢" : "Temp trend"),
      /* @__PURE__ */ React.createElement("span", null, new Date(points[points.length - 1].timestamp).toLocaleDateString([], { month: "short", day: "numeric" }))
    )
  );
}

/** List-friendly date: 2026年11月28日 (zh) or 28 Nov 2026; full ISO in title/tooltip */
function formatListDate(value, lang) {
  if (value == null || value === "") return "—";
  const s = String(value);
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  let y, mo, d;
  if (m) {
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]);
  } else {
    const dt = new Date(s);
    if (isNaN(dt.getTime())) return s;
    y = dt.getFullYear(); mo = dt.getMonth() + 1; d = dt.getDate();
  }
  if (lang === "zh") return y + "年" + mo + "月" + d + "日";
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return d + " " + months[mo - 1] + " " + y;
}
function formatListDateAttr(value) {
  if (value == null || value === "") return "";
  const s = String(value);
  const m = s.match(/(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const dt = new Date(s);
  if (isNaN(dt.getTime())) return s;
  return dt.toISOString();
}
function getLocalDateString(ts) {
  if (typeof ts === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ts.trim())) {
    return ts.trim();
  }
  const d = ts ? ts instanceof Date ? ts : new Date(ts) : /* @__PURE__ */ new Date();
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sortCasesPinnedFirst(list) {
  return [...(list || [])].sort((a, b) => {
    const ap = a && a.pinned ? 1 : 0;
    const bp = b && b.pinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    const an = String((a && (a.title || a.name || a.illness || a.diagnosis)) || "").toLowerCase();
    const bn = String((b && (b.title || b.name || b.illness || b.diagnosis)) || "").toLowerCase();
    if (an && bn && an !== bn) return an.localeCompare(bn);
    return String(b.createdAt || b.startDate || "").localeCompare(String(a.createdAt || a.startDate || ""));
  });
}
function canPinMoreCases(casesList, excludeId) {
  const n = (casesList || []).filter((c) => c && c.pinned && c.id !== excludeId).length;
  return n < 3;
}
function isMedInactive(med, todayStr) {
  if (!med) return true;
  if (med.archived) return true;
  const today = todayStr || getLocalDateString();
  if (med.startDate) {
    const start = String(med.startDate).trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(start) && today < start) return true;
  }
  if (med.startDate && med.durationDays) {
    const days = parseInt(med.durationDays, 10);
    if (!isNaN(days) && days > 0) {
      const parts = String(med.startDate).split("-").map(Number);
      if (parts.length === 3 && !parts.some(isNaN)) {
        const lastActive = new Date(parts[0], parts[1] - 1, parts[2] + days - 1);
        const lastActiveStr = getLocalDateString(lastActive);
        if (today > lastActiveStr) return true;
      }
    }
  }
  return false;
}
function parseDoseMins(t) {
  const p = String(t || "").split(":").map((n) => parseInt(n, 10));
  if (p.length < 2 || isNaN(p[0]) || isNaN(p[1])) return null;
  return p[0] * 60 + p[1];
}
function nowLocalMins() {
  const n = /* @__PURE__ */ new Date();
  return n.getHours() * 60 + n.getMinutes();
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
function nearestScheduledTime(med, localMins) {
  const times = (med.doseTimes || []).map((t) => String(t).trim()).filter(Boolean);
  if (!times.length) return "";
  let best = times[0];
  let bestDiff = Infinity;
  times.forEach((tm) => {
    const m = parseDoseMins(tm);
    if (m == null) return;
    const diff = Math.abs(m - localMins);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = tm;
    }
  });
  return best;
}
function ensureMedOutcomes(med) {
  if (!med) return med;
  if (Array.isArray(med.outcomes) && med.outcomes.length > 0) {
    const map2 = {};
    med.outcomes.forEach((o) => {
      if (!o || !o.doseKey) return;
      const prev = map2[o.doseKey];
      if (!prev || String(o.actedAt || "") > String(prev.actedAt || "")) map2[o.doseKey] = o;
    });
    return { ...med, outcomes: Object.values(map2) };
  }
  const map = {};
  (med.intakes || []).forEach((i) => {
    if (!i || !i.timestamp) return;
    if (i.status === "skipped") return;
    const date = getLocalDateString(i.timestamp);
    if (!date) return;
    const d = new Date(i.timestamp);
    const mins = isNaN(d.getTime()) ? 12 * 60 : d.getHours() * 60 + d.getMinutes();
    const time = nearestScheduledTime(med, mins);
    const doseKey = makeDoseKey(date, time);
    map[doseKey] = {
      doseKey,
      date,
      time,
      status: "taken",
      actedAt: i.timestamp
    };
  });
  (med.skips || []).forEach((sk) => {
    if (!sk || !sk.timestamp) return;
    const date = getLocalDateString(sk.timestamp);
    if (!date) return;
    const d = new Date(sk.timestamp);
    const mins = isNaN(d.getTime()) ? 12 * 60 : d.getHours() * 60 + d.getMinutes();
    const time = nearestScheduledTime(med, mins);
    const doseKey = makeDoseKey(date, time);
    if (map[doseKey] && map[doseKey].status === "taken") return;
    map[doseKey] = {
      doseKey,
      date,
      time,
      status: "skipped",
      actedAt: sk.timestamp
    };
  });
  (med.intakes || []).forEach((i) => {
    if (!i || i.status !== "skipped" || !i.timestamp) return;
    const date = getLocalDateString(i.timestamp);
    if (!date) return;
    const d = new Date(i.timestamp);
    const mins = isNaN(d.getTime()) ? 12 * 60 : d.getHours() * 60 + d.getMinutes();
    const time = nearestScheduledTime(med, mins);
    const doseKey = makeDoseKey(date, time);
    if (map[doseKey] && map[doseKey].status === "taken") return;
    map[doseKey] = { doseKey, date, time, status: "skipped", actedAt: i.timestamp };
  });
  return { ...med, outcomes: Object.values(map) };
}
function getOutcomeMap(med) {
  const m = ensureMedOutcomes(med);
  const map = {};
  (m.outcomes || []).forEach((o) => {
    if (o && o.doseKey) map[o.doseKey] = o;
  });
  return map;
}
function getDoseSlotsForDate(med, dateStr) {
  if (!med || isMedInactive(med, dateStr)) return [];
  const times = (med.doseTimes || []).map((t) => String(t).trim()).filter(Boolean);
  const slotsSpec = times.length ? times : [""];
  const omap = getOutcomeMap(med);
  const today = getLocalDateString();
  const nowMins = nowLocalMins();
  return slotsSpec.map((time) => {
    const doseKey = makeDoseKey(dateStr, time);
    const outcome = omap[doseKey];
    const status = outcome ? outcome.status : "pending";
    const mins = time ? parseDoseMins(time) : null;
    let isLate = false;
    if (status === "pending" && dateStr < today) isLate = true;
    else if (status === "pending" && dateStr === today) {
      if (mins != null) isLate = nowMins > mins;
      else isLate = nowMins >= 20 * 60;
    }
    return {
      doseKey,
      date: dateStr,
      time,
      status,
      // pending | taken | skipped
      actedAt: outcome ? outcome.actedAt : null,
      isLate,
      isPRN: !time
    };
  }).sort((a, b) => (parseDoseMins(a.time) || 0) - (parseDoseMins(b.time) || 0));
}
function getTodayDoseSlots(med, todayStr) {
  return getDoseSlotsForDate(med, todayStr || getLocalDateString());
}
// Expose dose helpers for modular PriorityCard / adherence modules (dose-priority.js)
if (typeof window !== "undefined") {
  window.getTodayDoseSlots = getTodayDoseSlots;
  window.getDoseSlotsForDate = getDoseSlotsForDate;
}
function isMedTakenToday(med, todayStr) {
  const slots = getTodayDoseSlots(med, todayStr);
  if (!slots.length) return false;
  return slots.every((s) => s.status === "taken");
}
function isMedSkippedToday(med, todayStr) {
  const slots = getTodayDoseSlots(med, todayStr);
  return slots.some((s) => s.status === "skipped") && slots.every((s) => s.status === "skipped" || s.status === "taken");
}
function isMedHandledToday(med, todayStr) {
  const slots = getTodayDoseSlots(med, todayStr);
  if (!slots.length) return true;
  return slots.every((s) => s.status !== "pending");
}
function isMedDueToday(med, todayStr) {
  return getTodayDoseSlots(med, todayStr).some((s) => s.status === "pending");
}
function isMedLateToday(med, todayStr) {
  return getTodayDoseSlots(med, todayStr).some((s) => s.status === "pending" && s.isLate);
}
function nextPendingDoseSlot(med, todayStr) {
  const day = todayStr || getLocalDateString();
  const slots = getTodayDoseSlots(med, day).filter((s) => s.status === "pending");
  if (!slots.length) return null;
  const now = nowLocalMins();
  const upcoming = slots.filter((s) => !s.time || parseDoseMins(s.time) != null && parseDoseMins(s.time) >= now);
  return upcoming[0] || slots[0];
}
function nextDoseTimeToday(med) {
  const slot = nextPendingDoseSlot(med);
  return slot ? slot.time || "" : "";
}
function applyDoseAction(med, doseKey, action, opts) {
  const base = ensureMedOutcomes(med);
  const { date, time } = parseDoseKey(doseKey);
  let outcomes = (base.outcomes || []).filter((o) => o.doseKey !== doseKey);
  const actedAt = opts && opts.actedAt ? String(opts.actedAt) : (/* @__PURE__ */ new Date()).toISOString();
  if (action === "taken" || action === "skipped") {
    outcomes = [{
      doseKey,
      date,
      time,
      status: action === "taken" ? "taken" : "skipped",
      actedAt
    }, ...outcomes];
  } else if (action === "setTime") {
    const prev = (base.outcomes || []).find((o) => o && o.doseKey === doseKey);
    if (prev && (prev.status === "taken" || prev.status === "skipped")) {
      outcomes = [{
        doseKey,
        date: prev.date || date,
        time: prev.time != null ? prev.time : time,
        status: prev.status,
        actedAt
      }, ...outcomes];
    } else {
      outcomes = (base.outcomes || []).slice();
    }
  }
  const intakes = [];
  const skips = [];
  outcomes.forEach((o) => {
    if (o.status === "taken") intakes.push({ timestamp: o.actedAt, status: "taken", doseKey: o.doseKey });
    if (o.status === "skipped") skips.push({ timestamp: o.actedAt, doseKey: o.doseKey });
  });
  return { ...base, outcomes, intakes, skips };
}
function formatActedAtLabel(iso, opts) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const time = hh + ":" + mm;
  if (opts && opts.withDate) {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    return y + "-" + mo + "-" + da + " " + time;
  }
  return time;
}
function formatLastModified(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return y + "-" + mo + "-" + da + " " + hh + ":" + mm + ":" + ss;
}
function collectMedOutcomes(meds) {
  const items = [];
  (meds || []).forEach((m) => {
    const med = ensureMedOutcomes(m);
    (med.outcomes || []).forEach((o) => {
      if (!o || !o.doseKey) return;
      items.push({
        id: med.id + "|" + o.doseKey,
        medId: med.id,
        medName: med.name,
        dosage: med.dosage,
        doseKey: o.doseKey,
        date: o.date || parseDoseKey(o.doseKey).date,
        time: o.time != null ? o.time : parseDoseKey(o.doseKey).time,
        status: o.status,
        actedAt: o.actedAt
      });
    });
  });
  items.sort((a, b) => {
    const ta = a.actedAt ? new Date(a.actedAt).getTime() : 0;
    const tb = b.actedAt ? new Date(b.actedAt).getTime() : 0;
    if (tb !== ta) return tb - ta;
    return String(b.doseKey).localeCompare(String(a.doseKey));
  });
  return items;
}
function parseLocalYearMonth(dateStr) {
  if (!dateStr) return { year: 0, month: 0 };
  const m = String(dateStr).match(/^(\d{4})-(\d{2})/);
  if (m) return { year: parseInt(m[1], 10), month: Math.max(0, Math.min(11, parseInt(m[2], 10) - 1)) };
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return { year: d.getFullYear(), month: d.getMonth() };
  return { year: 0, month: 0 };
}
function calcAgeFromDob(dobStr, onDate) {
  if (!dobStr) return null;
  const raw = String(dobStr).trim();
  const parts = raw.split("-").map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
  const y = parts[0];
  const m = parts[1];
  const d = parts.length >= 3 && !isNaN(parts[2]) ? parts[2] : null;
  const ref = onDate ? new Date(onDate) : /* @__PURE__ */ new Date();
  if (isNaN(ref.getTime()) || !y || y < 1900) return null;
  let age = ref.getFullYear() - y;
  const rm = ref.getMonth() + 1;
  const rd = ref.getDate();
  if (d != null) {
    if (rm < m || rm === m && rd < d) age -= 1;
  } else {
    if (rm < m) age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return age;
}

function formatMemberDisplay(member) {
  if (!member) return "—";
  let name = (member.name || "—").trim();
  const rel = member.relation ? String(member.relation).trim() : "";
  // polish.8: strip relation already embedded in name e.g. "Alex (Son)" + relation Son → avoid "Alex (Son) (Son)"
  if (rel) {
    const esc = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const reEn = new RegExp("\\s*[\\(（]\\s*" + esc + "\\s*[\\)）]\\s*$", "i");
    name = name.replace(reEn, "").trim() || name;
  }
  if (rel && name && rel !== name) {
    const zhRole = /父|母|爸|媽|子|女|爺|奶|公|婆|兒/.test(rel);
    if (zhRole) return rel + "（" + name + "）";
    return name + " (" + rel + ")";
  }
  return name;
}
function getMemberAge(mem) {
  if (!mem) return null;
  const fromDob = calcAgeFromDob(mem.dob);
  if (fromDob != null) return fromDob;
  const n = parseInt(mem.age, 10);
  return !isNaN(n) && n >= 0 && n <= 130 ? n : null;
}
function getMemberCareMode(mem) {
  try {
    if (!mem || typeof mem !== "object") return "unknown";
    const age = getMemberAge(mem);
    if (age != null && Number.isFinite(age) && age >= 0 && age <= 130) {
      return age >= 20 ? "adult" : "childcare";
    }
    const role = typeof mem.role === "string" ? mem.role.trim().toLowerCase() : "";
    if (role === "adult" || role === "elder") return "adult";
    if (role === "baby" || role === "infant" || role === "child") return "childcare";
    return "unknown";
  } catch (_) {
    return "unknown";
  }
}
function isAdultMember(mem) {
  return getMemberCareMode(mem) === "adult";
}
function isChildcareMember(mem) {
  return getMemberCareMode(mem) === "childcare";
}
const isBabyMember = isChildcareMember;
try {
  window.getMemberAge = getMemberAge;
  window.getMemberCareMode = getMemberCareMode;
  window.isAdultMember = isAdultMember;
  window.isChildcareMember = isChildcareMember;
  window.formatMemberDisplay = formatMemberDisplay;
} catch (_) {}
function getChildcareTodaySummary(member, allEvents, lang) {
  const today = getLocalDateString();
  const age = getMemberAge(member);
  const isOlder = age != null && age >= 4;
  const evs = (allEvents || []).filter((e) => e && e.memberId === member.id && babyEventDay(e) === today);
  if (!evs.length) {
    return { text: lang === "zh" ? "\u4ECA\u65E5\u5C1A\u7121\u7D00\u9304" : "No events today", isOlder, empty: true };
  }
  const mealOrFeed = evs.filter((e) => e.type === "feed" && e.feedKind !== "water");
  const waters = evs.filter((e) => e.type === "feed" && e.feedKind === "water");
  const nappies = evs.filter((e) => e.type === "nappy");
  const sleeps = evs.filter((e) => e.type === "sleep");
  const milkMl = mealOrFeed.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
  const waterMl = waters.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
  let sleepMin = 0;
  sleeps.forEach((e) => {
    if (e.sleepStart && e.sleepEnd) {
      const a = new Date(e.sleepStart).getTime();
      const b = new Date(e.sleepEnd).getTime();
      if (!isNaN(a) && !isNaN(b) && b > a) sleepMin += Math.round((b - a) / 6e4);
    }
  });
  const sleepLabel = sleepMin > 0 ? Math.floor(sleepMin / 60) + "h" + (sleepMin % 60 ? String(sleepMin % 60).padStart(2, "0") + "m" : "") : sleeps.length ? String(sleeps.length) : null;
  const bits = [];
  if (isOlder) {
    if (mealOrFeed.length) bits.push(lang === "zh" ? `${mealOrFeed.length} \u98F2\u98DF` : `${mealOrFeed.length} meals`);
    if (waterMl > 0 || waters.length) bits.push(lang === "zh" ? `\u6C34 ${waterMl || 0} ml` : `water ${waterMl || 0} ml`);
    if (nappies.length) bits.push(lang === "zh" ? `${nappies.length} \u6392\u6CC4` : `${nappies.length} excretion`);
    if (sleepLabel) bits.push(lang === "zh" ? `\u7761\u7720 ${sleepLabel}` : `sleep ${sleepLabel}`);
  } else {
    if (mealOrFeed.length) bits.push(lang === "zh" ? `${mealOrFeed.length} \u9935\u98DF` : `${mealOrFeed.length} feeds`);
    if (milkMl > 0) bits.push(lang === "zh" ? `\u5976 ${milkMl} ml` : `milk ${milkMl} ml`);
    if (waterMl > 0 || waters.length) bits.push(lang === "zh" ? `\u6C34 ${waterMl} ml` : `water ${waterMl} ml`);
    if (nappies.length) bits.push(lang === "zh" ? `${nappies.length} \u63DB\u7247` : `${nappies.length} nappies`);
    if (sleepLabel) bits.push(lang === "zh" ? `\u7761\u7720 ${sleepLabel}` : `sleep ${sleepLabel}`);
  }
  return { text: bits.join(" \xB7 ") || (lang === "zh" ? "\u4ECA\u65E5\u6709\u7D00\u9304" : "Logged today"), isOlder, empty: false };
}
function formatMemberAgeLabel(mem, lang) {
  const age = getMemberAge(mem);
  if (age == null) return "";
  return age + (lang === "zh" ? " \u6B72" : " yrs");
}
function babyEventDay(ev) {
  return getLocalDateString(ev && ev.at);
}
function formatBabyEventTitle(ev, lang, age) {
  if (!ev) return "";
  const isOlder = age != null && age >= 4;
  if (ev.type === "feed") {
    const kindMap = {
      breast: lang === "zh" ? "\u6BCD\u4E73" : "Breast milk",
      formula: lang === "zh" ? "\u914D\u65B9\u5976" : "Formula",
      solid: lang === "zh" ? "\u56FA\u9AD4\u98DF\u7269" : "Solid food",
      breakfast: lang === "zh" ? "\u65E9\u9910" : "Breakfast",
      lunch: lang === "zh" ? "\u5348\u9910" : "Lunch",
      dinner: lang === "zh" ? "\u665A\u9910" : "Dinner",
      snack: lang === "zh" ? "\u9EDE\u5FC3/\u5C0F\u98DF" : "Snack",
      water: lang === "zh" ? "\u98F2\u6C34/\u6C34\u5206" : "Water/Hydration",
      mixed: lang === "zh" ? "\u6DF7\u5408" : "Mixed",
      other: lang === "zh" ? "\u5176\u4ED6" : "Other"
    };
    const kind = kindMap[ev.feedKind] || kindMap.other;
    const bits = [kind];
    if (ev.calories) bits.push(ev.calories + (lang === "zh" ? " \u5361\u8DEF\u91CC" : " kcal"));
    if (ev.amountMl) bits.push(ev.amountMl + " ml");
    if (ev.durationMin) bits.push(ev.durationMin + (lang === "zh" ? " \u5206\u9418" : " min"));
    if (ev.foodNote) bits.push(ev.foodNote);
    const prefix = isOlder ? lang === "zh" ? "\u98F2\u98DF \xB7 " : "Meal \xB7 " : lang === "zh" ? "\u9935\u98DF \xB7 " : "Feed \xB7 ";
    return prefix + bits.join(" \xB7 ");
  }
  if (ev.type === "nappy") {
    const parts = [];
    if (ev.wet) parts.push(isOlder ? lang === "zh" ? "\u5C0F\u4FBF" : "Urine" : lang === "zh" ? "\u5C0F\u4FBF" : "Wet");
    if (ev.dirty) parts.push(isOlder ? lang === "zh" ? "\u5927\u4FBF" : "Stool" : lang === "zh" ? "\u5927\u4FBF" : "Dirty");
    if (!parts.length) parts.push(isOlder ? lang === "zh" ? "\u6392\u6CC4\u8A18\u9304" : "Log" : lang === "zh" ? "\u63DB\u7247" : "Change");
    const tags = (ev.statusTags || []).slice(0, 2);
    const prefix = isOlder ? lang === "zh" ? "\u6392\u6CC4 \xB7 " : "Excretion \xB7 " : lang === "zh" ? "\u5C3F\u7247 \xB7 " : "Nappy \xB7 ";
    return prefix + parts.join(" + ") + (tags.length ? " \xB7 " + tags.join(", ") : "");
  }
  if (ev.type === "sleep") {
    let dur = "";
    if (ev.sleepStart && ev.sleepEnd) {
      const a = new Date(ev.sleepStart).getTime();
      const b = new Date(ev.sleepEnd).getTime();
      if (!isNaN(a) && !isNaN(b) && b > a) {
        const mins = Math.round((b - a) / 6e4);
        dur = mins >= 60 ? Math.floor(mins / 60) + "h " + mins % 60 + "m" : mins + " min";
      }
    }
    return (lang === "zh" ? "\u7761\u7720" : "Sleep") + (dur ? " \xB7 " + dur : "");
  }
  if (ev.type === "growth") {
    const bits = [];
    if (ev.weightKg != null && ev.weightKg !== "") bits.push(ev.weightKg + " kg");
    if (ev.heightCm != null && ev.heightCm !== "") bits.push(ev.heightCm + " cm");
    if (ev.headCm != null && ev.headCm !== "") bits.push((lang === "zh" ? "\u982D\u570D " : "HC ") + ev.headCm + " cm");
    return (lang === "zh" ? "\u751F\u9577 \xB7 " : "Growth \xB7 ") + (bits.join(" \xB7 ") || "\u2014");
  }
  if (ev.type === "bath") {
    const bits = [];
    if (ev.durationMin) bits.push(ev.durationMin + (lang === "zh" ? " \u5206\u9418" : " min"));
    if (ev.notes) bits.push(ev.notes);
    return (lang === "zh" ? "\u6D17\u6FA1" : "Bath") + (bits.length ? " \xB7 " + bits.join(" \xB7 ") : "");
  }
  return lang === "zh" ? "\u5152\u7AE5\u7167\u9867" : "Childcare";
}
function toSafeEventTime(raw, defaultTime = "08:00:00") {
  if (!raw) return "";
  const s = String(raw).trim();
  if (!s) return "";
  if (s.includes("T")) return s;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T${defaultTime}`;
  return s;
}
function toDatetimeLocalValue(ts) {
  if (!ts) {
    const n = /* @__PURE__ */ new Date();
    const off2 = n.getTimezoneOffset() * 6e4;
    return new Date(n.getTime() - off2).toISOString().slice(0, 16);
  }
  const d = new Date(ts);
  if (isNaN(d.getTime())) {
    const s = String(ts).replace(" ", "T").slice(0, 16);
    return s.length >= 16 ? s : s;
  }
  const off = d.getTimezoneOffset() * 6e4;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}
function fromDatetimeLocalValue(val) {
  if (!val) return (/* @__PURE__ */ new Date()).toISOString();
  const d = new Date(val);
  if (isNaN(d.getTime())) return (/* @__PURE__ */ new Date()).toISOString();
  return d.toISOString();
}
const IDB_NAME = "FamCareDB";
const IDB_VER = 1;
const STORE_DATA = "appData";
let _idbPromise = null;
function openFamCareDB() {
  if (_idbPromise) return _idbPromise;
  _idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VER);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_DATA)) {
        db.createObjectStore(STORE_DATA, { keyPath: "key" });
      }
    };
    req.onblocked = () => {
      _idbPromise = null;
      reject(new Error("IndexedDB blocked"));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try { db.close(); } catch (_) {}
        _idbPromise = null;
      };
      db.onclose = () => {
        _idbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      _idbPromise = null;
      reject(req.error);
    };
  });
  return _idbPromise;
}
const FAMCARE_SENSITIVE_KEYS = new Set([
  "fam_health_family",
  "fam_health_cases",
  "fam_health_logs",
  "fam_health_meds",
  "fam_health_baby_events",
  "fam_health_vaccines",
  "fam_health_moods"
]);
async function idbGetRaw(key) {
  try {
    const db = await openFamCareDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATA, "readonly");
      const req = tx.objectStore(STORE_DATA).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : void 0);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn("idbGet", key, e);
    return void 0;
  }
}
async function idbSetRaw(key, value) {
  try {
    const db = await openFamCareDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATA, "readwrite");
      tx.objectStore(STORE_DATA).put({ key, value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn("idbSet", key, e);
    return false;
  }
}
async function idbGet(key) {
  const value = await idbGetRaw(key);
  if (value == null) return value;
  try {
    if (window.FamCareCrypto && window.FamCareCrypto.isIdbEnvelope(value)) {
      if (!window.FamCareCrypto.hasDataKey()) return void 0;
      return await window.FamCareCrypto.decryptFromIdb(value);
    }
  } catch (e) {
    console.warn("idbGet decrypt", key, e);
    return void 0;
  }
  return value;
}
async function idbSet(key, value) {
  let toStore = value;
  try {
    if (window.FamCareCrypto && FAMCARE_SENSITIVE_KEYS.has(key) && window.FamCareCrypto.hasDataKey()) {
      toStore = await window.FamCareCrypto.encryptForIdb(value);
    }
  } catch (e) {
    console.warn("idbSet encrypt", key, e);
  }
  return idbSetRaw(key, toStore);
}
async function reencryptAllSensitiveIdb() {
  if (!window.FamCareCrypto || !window.FamCareCrypto.hasDataKey()) return;
  for (const key of FAMCARE_SENSITIVE_KEYS) {
    const raw = await idbGetRaw(key);
    if (raw == null) continue;
    let plain = raw;
    try {
      if (window.FamCareCrypto.isIdbEnvelope(raw)) {
        plain = await window.FamCareCrypto.decryptFromIdb(raw);
      }
    } catch (_) { continue; }
    await idbSet(key, plain);
  }
}
/** Write sensitive keys as plaintext (requires DEK if currently encrypted). */
async function decryptAllSensitiveIdbToPlain() {
  for (const key of FAMCARE_SENSITIVE_KEYS) {
    const raw = await idbGetRaw(key);
    if (raw == null) continue;
    let plain = raw;
    try {
      if (window.FamCareCrypto && window.FamCareCrypto.isIdbEnvelope(raw)) {
        if (!window.FamCareCrypto.hasDataKey()) continue;
        plain = await window.FamCareCrypto.decryptFromIdb(raw);
      }
    } catch (_) { continue; }
    await idbSetRaw(key, plain);
  }
}
async function idbDelete(key) {
  try {
    const db = await openFamCareDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATA, "readwrite");
      tx.objectStore(STORE_DATA).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    return false;
  }
}
async function idbClearAll() {
  try {
    const db = await openFamCareDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATA, "readwrite");
      tx.objectStore(STORE_DATA).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    return false;
  }
}
async function migrateLocalStorageToIDB() {
  const migrated = await idbGet("_migrated_from_ls");
  if (migrated) return;
  const keys = [
    "fam_health_family",
    "fam_health_cases",
    "fam_health_logs",
    "fam_health_meds",
    "fam_health_baby_events",
    "fam_health_pin",
    "fam_health_selected_mem",
    "fam_health_temp_unit",
    "fam_health_lang",
    "fam_health_autobackup",
    "fam_health_autocheck",
    "fam_health_onboarded",
    "fam_health_last_onboard_ver",
    "fam_health_version"
  ];
  let any = false;
  for (const k of keys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw !== null) {
        let val = raw;
        try {
          val = JSON.parse(raw);
        } catch (_) {
        }
        await idbSet(k, val);
        any = true;
      }
    } catch (_) {
    }
  }
  await idbSet("_migrated_from_ls", true);
  if (any) console.log("FamCare: migrated localStorage \u2192 IndexedDB");
}
const SW_VERSION = "famcare-v2.0.0-p18";
function registerFamCareServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js?v=2.0.0-p5", { scope: "./" }).then((reg) => {
    console.log("FamCare SW registered", reg.scope);
    try { reg.update(); } catch (_) {}
  }).catch((err) => {
    console.warn("sw.js register failed, trying blob SW:", err.message);
    try {
      const swCode = `const CACHE='${SW_VERSION}';self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./']).catch(()=>{})).then(()=>self.skipWaiting()))});self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())});self.addEventListener('fetch',e=>{e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request).catch(()=>c)))});`;
      const url = URL.createObjectURL(new Blob([swCode], { type: "application/javascript" }));
      navigator.serviceWorker.register(url, { scope: "./" }).catch((e2) => console.warn("Blob SW failed", e2.message));
    } catch (e) {
    }
  });
}
if (typeof window !== "undefined") {
  window.addEventListener("load", () => registerFamCareServiceWorker());

}
const MATERIAL_LOGO_URI = "./icon/icon-192.png";
const AppLogo = ({ className = "w-8 h-8 rounded-2xl" }) => /* @__PURE__ */ React.createElement(
  "svg",
  {
    viewBox: "0 0 48 48",
    className: `${className} select-none ring-1 ring-[#C89B6E]/35 shadow-sm bg-gradient-to-br from-[#FFF8F2] to-[#F3E6D8]`,
    role: "img",
    "aria-label": "FamCare"
  },
  /* @__PURE__ */ React.createElement("rect", { width: "48", height: "48", rx: "14", fill: "url(#fcg)" }),
  /* @__PURE__ */ React.createElement("defs", null,
    /* @__PURE__ */ React.createElement("linearGradient", { id: "fcg", x1: "8", y1: "6", x2: "40", y2: "42" },
      /* @__PURE__ */ React.createElement("stop", { offset: "0%", stopColor: "#FFF8F2" }),
      /* @__PURE__ */ React.createElement("stop", { offset: "100%", stopColor: "#E8D4BE" })
    )
  ),
  /* house */
  /* @__PURE__ */ React.createElement("path", { d: "M14 22 L24 14 L34 22 V34 H14 Z", fill: "none", stroke: "#8B6914", strokeWidth: "2.2", strokeLinejoin: "round" }),
  /* heart */
  /* @__PURE__ */ React.createElement("path", { d: "M24 30.5c-3.2-2.8-5-4.4-5-6.2 0-1.5 1.1-2.6 2.5-2.6 1 0 1.9.5 2.5 1.3.6-.8 1.5-1.3 2.5-1.3 1.4 0 2.5 1.1 2.5 2.6 0 1.8-1.8 3.4-5 6.2z", fill: "#C89B6E" })
);
const Icon = ({ name, className = "w-5 h-5", onClick }) => {
  const icons = {
    HeartPulse: /* @__PURE__ */ React.createElement("path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z M12 5v14 M5 12h14", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }),
    ListPlus: /* @__PURE__ */ React.createElement("path", { d: "M11 12H3 M16 6H3 M16 18H3 M18 9v6 M21 12h-6", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }),
    Globe: /* @__PURE__ */ React.createElement("path", { d: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 0a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10zM2 12h20", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Thermometer: /* @__PURE__ */ React.createElement("path", { d: "M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Plus: /* @__PURE__ */ React.createElement("path", { d: "M5 12h14M12 5v14", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Activity: /* @__PURE__ */ React.createElement("path", { d: "M22 12h-4l-3 9L9 3l-3 9H2", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    FileText: /* @__PURE__ */ React.createElement("path", { d: "M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Pill: /* @__PURE__ */ React.createElement("path", { d: "m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z M8.5 8.5l7 7", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Settings: /* @__PURE__ */ React.createElement("path", { d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    CheckCircle2: /* @__PURE__ */ React.createElement("path", { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M9 12l2 2 4-4", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    X: /* @__PURE__ */ React.createElement("path", { d: "M18 6 6 18 M6 6l12 12", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Eye: /* @__PURE__ */ React.createElement("path", { d: "M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ImageIcon: /* @__PURE__ */ React.createElement("path", { d: "M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 21", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Clock: /* @__PURE__ */ React.createElement("path", { d: "M12 6v6l4 2 M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Check: /* @__PURE__ */ React.createElement("path", { d: "M20 6 9 17l-5-5", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    AlertCircle: /* @__PURE__ */ React.createElement("path", { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 8v4 M12 16h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ChevronRight: /* @__PURE__ */ React.createElement("path", { d: "m9 18 6-6-6-6", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ArrowLeft: /* @__PURE__ */ React.createElement("path", { d: "m12 19-7-7 7-7 M19 12H5", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Trash2: /* @__PURE__ */ React.createElement("path", { d: "M3 6h18 M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6 M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2 M10 11v6 M14 11v6", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ShieldCheck: /* @__PURE__ */ React.createElement("path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M9 12l2 2 4-4", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    KeyRound: /* @__PURE__ */ React.createElement("path", { d: "M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4L2 18z M16.5 7.5h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Download: /* @__PURE__ */ React.createElement("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Upload: /* @__PURE__ */ React.createElement("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    RefreshCw: /* @__PURE__ */ React.createElement("path", { d: "M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5 M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16 M16 16h5v5", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Bell: /* @__PURE__ */ React.createElement("path", { d: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.94 1.94 0 0 0 3.4 0", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Lock: /* @__PURE__ */ React.createElement("path", { d: "M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z M7 11V7a5 5 0 0 1 10 0v4", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ShieldAlert: /* @__PURE__ */ React.createElement("path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M12 8v4 M12 16h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Info: /* @__PURE__ */ React.createElement("path", { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 16v-4 M12 8h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    AlertTriangle: /* @__PURE__ */ React.createElement("path", { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z M12 9v4 M12 17h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Copy: /* @__PURE__ */ React.createElement("path", { d: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M15 2H9a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    User: /* @__PURE__ */ React.createElement("path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Edit3: /* @__PURE__ */ React.createElement("path", { d: "M12 20h9 M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Sparkles: /* @__PURE__ */ React.createElement("path", { d: "m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Archive: /* @__PURE__ */ React.createElement("path", { d: "M21 8v13H3V8 M1 3h22v5H1z M10 12h4", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    RotateCcw: /* @__PURE__ */ React.createElement("path", { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ChevronLeft: /* @__PURE__ */ React.createElement("path", { d: "m15 18-6-6 6-6", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Droplets: /* @__PURE__ */ React.createElement("path", { d: "M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Baby: /* @__PURE__ */ React.createElement("path", { d: "M9 12h.01 M15 12h.01 M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5 M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Stethoscope: /* @__PURE__ */ React.createElement("path", { d: "M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3 M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4 M20 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Moon: /* @__PURE__ */ React.createElement("path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Sun: /* @__PURE__ */ React.createElement("path", { d: "M12 3v2 M12 19v2 M5.6 5.6l1.4 1.4 M17 17l1.4 1.4 M3 12h2 M19 12h2 M5.6 18.4l1.4-1.4 M17 7l1.4-1.4 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Utensils: /* @__PURE__ */ React.createElement("path", { d: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2 M7 2v20 M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Droplet: /* @__PURE__ */ React.createElement("path", { d: "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Bath: /* @__PURE__ */ React.createElement("path", { d: "M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.7 3 4 3.7 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5 M4 12h16 M10 5l2 2", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Search: /* @__PURE__ */ React.createElement("path", { d: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ArrowRight: /* @__PURE__ */ React.createElement("path", { d: "M5 12h14 M12 5l7 7-7 7", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Home: /* @__PURE__ */ React.createElement("path", { d: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Calendar: /* @__PURE__ */ React.createElement("path", { d: "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Users: /* @__PURE__ */ React.createElement("path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    ClipboardList: /* @__PURE__ */ React.createElement("path", { d: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M9 12h6 M9 16h6 M9 8h6 M8 2h8v4H8z", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    AlertTriangle: /* @__PURE__ */ React.createElement("path", { d: "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    CheckCircle2: /* @__PURE__ */ React.createElement("path", { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M9 12l2 2 4-4", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    Clock: /* @__PURE__ */ React.createElement("path", { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 6v6l4 2", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),
    WifiOff: /* @__PURE__ */ React.createElement("path", { d: "M12 20h.01 M8.5 16.429a5 5 0 0 1 7 0 M5 12.859a10 10 0 0 1 5.17-2.69 M19 12.859a10 10 0 0 0-2.16-1.46 M2 8.82a15 15 0 0 1 4.18-2.65 M22 8.82a15 15 0 0 0-4.18-2.65 M1 1l22 22", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }),

  };
  return /* @__PURE__ */ React.createElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      className,
      onClick
    },
    icons[name] || null
  );
};
if (typeof window !== "undefined") window.Icon = Icon;
const TRANSLATIONS = {
  en: {
    appTitle: "FamCare",
    appSub: "Your family's health helper",
    dashboard: "Today",
    cases: "Family",
    medicines: "Medicines",
    settings: "Settings",
    family: "Family",
    records: "History",
    today: "Today",
    tempUnit: "\xB0C / \xB0F",
    langToggle: "\u4E2D",
    addMember: "Add Member",
    editMember: "Edit",
    deleteMember: "Delete Member",
    memberProfile: "Member Health Profile",
    viewProfile: "Health Profile",
    healthyState: "No active sickness recorded. Currently healthy.",
    activeIllnessCount: "Currently monitoring {count} active sickness case(s)",
    logNewIllness: "Log New Illness",
    todaysCare: "Today's Care",
    healthStory: "Health Story",
    personStatusHealthy: "Feeling well",
    personStatusMonitoring: "Under care",
    latestTempLabel: "Latest temperature",
    noMedsToday: "No medicine scheduled for today",
    quickLogTemp: "Log Temp",
    viewTimeline: "View Timeline",
    careFor: "Care for",
    nextDue: "Next due",
    allTakenToday: "All medicines taken today",
    startCare: "Start a care record",
    warmHealthyMsg: "Everyone is healthy today. Take a moment to rest.",
    // Onboarding
    onboardWelcome: "Welcome to FamCare",
    onboardSubtitle: "A warm place to care for your family's health",
    onboardNewUser: "I'm new here",
    onboardReturning: "I have data / Returning",
    onboardTrial: "Try with sample data",
    onboardContinue: "Continue with my data",
    onboardUpdates: "What's new in this version",
    onboardLimits: "Important notes & limitations",
    onboardSetupTitle: "Quick Setup",
    onboardAddFirstMember: "Add your first family member",
    onboardPinOptional: "Family lock (optional — you can set this later in Settings)",
    onboardSkipPin: "Skip for now",
    onboardDone: "Start using FamCare",
    onboardRecover: "Restore from backup",
    onboardForgotPin: "Forgot PIN / Reset protection",
    onboardStartFresh: "Start completely fresh",
    onboardClose: "Close & continue",
    // Childcare (matcha theme, supports ages 0 to 18)
    babyCare: "Childcare",
    babyCareSub: "Diet, excretion & growth log",
    babyCareOpen: "Open Childcare",
    babyTodaySummary: "Today",
    babyFeeds: "Diet / Feeds",
    babyNappies: "Excretion / Nappies",
    babyAddFeed: "Log meal",
    babyAddFeedBaby: "Log feed",
    babyAddNappy: "Log excretion",
    babyAddNappyBaby: "Log nappy",
    babyFeed: "Diet / Feed",
    babyNappy: "Excretion / Nappy",
    babyNoEvents: "No childcare events for this day.",
    babyPickDate: "Choose date",
    babyPrevDay: "Previous day",
    babyNextDay: "Next day",
    babyFeedKind: "Intake type",
    babyBreast: "Breast milk",
    babyFormula: "Formula",
    babySolid: "Solid food",
    babyMixed: "Mixed",
    babyOther: "Other",
    babyAmountMl: "Amount (ml)",
    babyDurationMin: "Duration (min)",
    babyFoodNote: "Food / notes",
    babySide: "Side",
    babySideL: "Left",
    babySideR: "Right",
    babySideBoth: "Both",
    babyWet: "Urine (wet)",
    babyDirty: "Stool (dirty)",
    babyStoolNote: "Excretion notes",
    babyEventTime: "Time",
    babySaveEvent: "Save",
    babyDeleteEvent: "Delete event",
    babyEditEvent: "Edit event",
    babyDetail: "Event detail",
    babyLegendFeed: "Diet / Feed",
    babyLegendWet: "Urine / Wet",
    babyLegendDirty: "Stool / Dirty",
    babyLegendBoth: "Urine + Stool",
    babyBack: "Back",
    babyPreviewLabel: "Preview",
    babyMonthView: "Month",
    babyDayView: "Day",
    babySummaryStrip: "Today at a glance",
    babyTotalMl: "Total milk / fluid",
    babyLastFeed: "Last meal / feed",
    babyWetCount: "Urine / Wet",
    babyDirtyCount: "Stool / Dirty",
    babyQuickTemplates: "Quick add",
    babyTplFormula120: "Formula 120 ml",
    babyTplFormula150: "Formula 150 ml",
    babyTplBreast15: "Breast 15 min",
    babyTplBreastBoth: "Breast both sides",
    babyTplSolid: "Regular meal",
    babyTplNappyWet: "Urine log",
    babyTplNappyDirty: "Stool log",
    babyTplNappyBoth: "Urine + stool",
    babyNappyStatus: "Excretion / stool status",
    babyNappyStatusHint: "Tap tags (multi-select). Add your own below.",
    babyCustomTag: "Custom tag",
    babyAddTag: "Add",
    babyNoTagYet: "No status tags selected",
    babyDaysWithData: "Days logged",
    babyJumpToday: "Today",
    babySleep: "Sleep",
    babyAddSleep: "Log sleep",
    babyGrowth: "Growth",
    babyAddGrowth: "Log growth",
    babyBath: "Bath",
    babyAddBath: "Log bath",
    babyLegendBath: "Bath",
    babyBathDuration: "Duration (min)",
    babyBathNotes: "Notes (optional)",
    babyQuickImport: "Quick import",
    babyImportSuccess: "Imported {n} events",
    babyImportFail: "Could not import file",
    babyImportPreview: "Preview",
    babyImportConfirm: "Import these events",
    babyImportEmpty: "No valid events found in the file",
    babyImportHint: "Import a file of feed / nappy / sleep events",
    babySleepStart: "Fell asleep",
    babySleepEnd: "Woke up",
    babyWeightKg: "Weight (kg)",
    babyHeightCm: "Height (cm)",
    babyHeadCm: "Head (cm)",
    babyLegendSleep: "Sleep",
    babyLegendGrowth: "Growth",
    babyTplSleepNap: "Nap ~1 hr",
    babySleepDuration: "Duration",
    babyCalendarToday: "Jump to today",
    babyOpenCalendar: "Pick date",
    caloriesLabel: "Calories (kcal)",
    childcareHistory: "All History",
    childcareDayView: "Day View",
    onboardLang: "Language",
    medReminders: "Medication Reminders Due Today",
    nextMedicine: "Next Scheduled Medicine",
    noUpcomingMed: "No upcoming medicine scheduled for today.",
    take: "Take",
    took: "Took",
    activeCasesTitle: "Active Sickness Cases",
    noActiveCases: "No Active Sickness Logged",
    symptomsLogged: "Symptoms Logged",
    remarks: "Remarks",
    onset: "Onset",
    recovered: "Recovered",
    doctor: "Doctor",
    diagnosis: "Diagnosis",
    doctorComments: "Doctor Advice / Notes",
    medicalJourney: "Care journey",
    addVisit: "Add visit / advice",
    visitConsultation: "Consultation",
    visitFollowup: "Follow-up",
    visitAdvice: "Advice / outcome",
    visitOutcome: "Outcome",
    noVisitsYet: "No clinic visits recorded yet",
    editVisit: "Edit visit",
    deleteVisit: "Delete visit",
    todayMedsStrip: "Today's medicines",
    exportIcs: "Export dose times (.ics)",
    printReport: "Print",
    attachVisitPhoto: "Attach photo (optional)",
    prescribedMeds: "Prescribed Medicines",
    takeNow: "Take Now",
    timelineTitle: "Symptoms & Temperature Timeline",
    logVitals: "Log Symptoms / Temp",
    generateReport: "Report",
    pinRequiredTitle: "Family lock",
    enterPinDesc: "Enter your 6-digit family lock code to continue.",
    invalidPin: "Incorrect code.",
    pinSetSuccess: "Family lock updated.",
    pinClearSuccess: "Family lock removed.",
    setPin: "Set family lock",
    changePin: "Change family lock",
    removePin: "Remove family lock",
    pinStatusProtected: "Family lock is on",
    pinStatusUnprotected: "Family lock is off",
    backupRestore: "Data",
    exportData: "Back up family data",
    importData: "Restore family data",
    resetDemo: "Clear All Data (Reset App)",
    setupWizard: "Setup Wizard / Onboarding",
    setupWizardDesc: "Re-open the welcome & setup guide",
    systemNotice: "System Notification",
    reminderQuestionTitle: "Are automated alarm alerts provided?",
    reminderQuestionAnswer: "Note: This offline app does not send automated background push alarm notifications. Please refer to the 'Next Scheduled Medicine' banner on the cover page and medicine tab to check intake schedules.",
    doseTimesLabel: "Scheduled Times",
    medStartDate: "Start Date",
    medDuration: "Duration (Days)",
    medDurationHint: "Leave blank if ongoing",
    lastTaken: "Last Taken",
    clinicalReport: "Doctor",
    caregiverReport: "School",
    fullReport: "Other / Full",
    copyReport: "Copy Report Text",
    reportCopied: "Report copied to clipboard!",
    close: "Close",
    cancel: "Cancel",
    confirm: "Confirm",
    save: "Save",
    back: "Back",
    editCase: "Edit",
    editLog: "Edit",
    editMed: "Edit",
    deleteLog: "Delete Log",
    deleteMed: "Delete Medicine",
    attachImages: "Attach Medical Photos / Prescriptions",
    attachedPhotos: "Attached Photos",
    selectImagePrompt: "Click or drop photos here (Rx, receipts, lab results)",
    phCaseTitle: "e.g. Seasonal Flu, High Fever, Food Poisoning",
    phDoctor: "e.g. Dr. Sarah Smith",
    phDiagnosis: "e.g. Acute Pharyngitis",
    phDoctorComments: "Advice, follow-up notes, special precautions...",
    phRemarks: "Additional case remarks...",
    phCustomSymptom: "Add custom symptom tag...",
    phLogNotes: "e.g. Took fever syrup 30m ago",
    phMedName: "e.g. Paracetamol Syrup",
    phDosage: "e.g. 5ml or 1 pill",
    phFrequency: "e.g. 3 times daily",
    phDoseTimes: "08:00, 14:00, 20:00",
    phMedNotes: "e.g. Take after meal when temp > 38\xB0C",
    phMemberName: "e.g. Lucas",
    autoDownloadBackup: "Remind me to back up when records change",
    sex: "Sex",
    male: "Male",
    female: "Female",
    age: "Age",
    dateOfBirth: "Birth Year & Month",
    ageFromDob: "Approximate Age",
    ageManualHint: "Birth year and month provides privacy-safe approximate age. You can also edit age manually if needed.",
    bloodType: "Blood Type",
    allergies: "Allergies",
    medicalHistory: "Known Medical History",
    noAllergies: "No known allergies recorded.",
    noMedicalHistory: "No known medical history recorded.",
    phAllergies: "e.g. Penicillin, Peanuts, Aspirin",
    phMedicalHistory: "e.g. Asthma, G6PD Deficiency, Hypertension",
    relSon: "Son",
    relDaughter: "Daughter",
    relFather: "Father",
    relMother: "Mother",
    relSpouse: "Spouse",
    relGrandparent: "Grandparent",
    relOther: "Other",
    disclaimer: "FamCare is a personal utility built for the author’s own workflow. It is not designed for professional, medical, clinical, or commercial use. It is not a medical product or device and does not provide diagnosis, treatment, or medical advice — only private family care notes on this device. For any medical advice or health issues, please consult your doctor. Provided as-is with no support or warranty. The author is not liable for any loss or damages from use of this application. Data stays on this device (IndexedDB) unless you export a backup or use Local Network Sync with devices you pair. © 2026 Mr H. Licensed under MIT (see LICENSE). Bundled React & Tailwind: MIT (see third-party notices).",
    credits: "© 2026 Mr H · FamCare · MIT · Personal utility · Not a medical product · Consult your doctor · As-is, no warranty",
    noMembersYet: "No Family Members Found",
    noMembersDesc: "Click 'Add Member' above to create your first family health profile.",
    versionControls: "Version & Updates",
    reportBug: "Report a bug",
    reportBugDesc: "Tell us if something is not working. A feedback form will open in your browser.",
    reportBugSoon: "Feedback form link coming soon. Please check back after the next update.",
    reportBugOpen: "Open feedback form",
    tutorialTitle: "Quick start guide",
    tutorialSkip: "Skip guide",
    tutorialNext: "Next",
    tutorialBack: "Back",
    tutorialDone: "Got it",
    tutorialProgress: "Step {n} of {total}",
    tutorialReplay: "Replay app guide",
    tutorialReplayBaby: "Replay baby care guide",
    tutorialReplayHint: "You can open these guides again any time.",
    tut1Title: "Welcome",
    tut1Body: "This guide covers Today (PriorityCard), Family (cases & members), Quick Log tabs, and Settings. Reopen anytime from Settings → User manual.",
    tut2Title: "Family dashboard",
    tut2Body: "Home shows every family member. Cards highlight active illness, age-aware childcare summaries, and the next medicine still due. Tap a card to open care page.",
    tut3Title: "Member care page",
    tut3Body: "Member page: Today\u2019s Care (due medicines and age-based childcare summary), active cases, and Health Story timeline. Log illness or open profile here.",
    tut4Title: "Members",
    tut4Body: "Add people in Settings or from the family overview. Include date of birth so age stays accurate. Open a profile to edit details or remove a member (PIN may be required).",
    tut5Title: "Illness cases",
    tut5Body: "Cases lists illness records. Open a case for Care Journey: visits, vitals, symptoms, and dose outcomes with actual taken times.",
    tut6Title: "Add & edit records",
    tut6Body: "From a case you can add temperature or symptom logs, clinic visits, and medicines. Swipe or use edit/delete where available. Sensitive deletes may ask for your PIN.",
    tut7Title: "Medicines",
    tut7Body: "Medicines: Today for Take Now, set actual time, or Skip. History to review past doses by date and edit times. Undo if needed.",
    tut8Title: "Settings & backup",
    tut8Body: "Settings: install to home screen, members, text size, family lock, updates, and data backup/restore. FamCare works offline. Changes are saved on this device and can be backed up. Local Network Sync is also here.",
    tut9Title: "Local network sync",
    tut9Body: "Settings → Local Network Sync: enter the same room code on both devices (same Wi‑Fi), tap Join. When data arrives, choose Merge (keep both) or Overwrite (use the other device, including deletes). Pairing is encrypted peer-to-peer (Trystero); no FamCare server stores your health data. Wait until status shows paired before expecting a transfer.",
    tut10Title: "You're ready",
    tut10Body: "You are ready. Personal non-commercial record-keeping only — not a medical device. Reopen guides from Settings → User manual. Use Local Network Sync when two devices should share logs.",
    
    babyTutTitle: "Baby care guide",
    babyTut1Title: "Baby care",
    babyTut1Body: "Childcare ages about 0\u201319: modes 0\u20133 (feeds, nappies) and 4\u201319 (meals, excretion). Log water, sleep, growth offline.",
    babyTut2Title: "Pick a day",
    babyTut2Body: "Use date row or calendar. Summary adapts by age (milk vs water for 0\u20133; meals and excretion for older).",
    babyTut3Title: "Add records",
    babyTut3Body: "Use actions or quick templates for feed/meal, water, nappy/excretion, sleep, or growth. Tags and notes optional.",
    babyTut4Title: "Timeline",
    babyTut4Body: "Events on day timeline and All History. Tap to edit or delete. Growth table and weight trend when enough points exist.",
    babyTut5Title: "All set",
    babyTut5Body: "You can reopen this short guide from Settings \u2192 User manual whenever you need it.",
    installedVersion: "Installed Version",
    releaseDate: "Release Date",
    buildId: "Build ID",
    checkUpdates: "Check for Updates",
    checking: "Checking...",
    latestVersionNotice: "You are running the latest version! No update needed.",
    updateAvailableNotice: "An update is available ({ver}). Update now to get the newest fixes.",
    applyUpdate: "Refresh & Update Now",
    autoCheckLabel: "Auto-check for updates on launch"
  },
  zh: {
    appTitle: "FamCare",
    appSub: "\u4E00\u5BB6\u4EBA\u5605\u5065\u5EB7\u5C0F\u52A9\u624B",
    dashboard: "\u4ECA\u65E5",
    cases: "\u5BB6\u5EAD",
    medicines: "\u7D00\u9304",
    settings: "\u8A2D\u5B9A",
    family: "\u5BB6\u5EAD",
    records: "\u7D00\u9304",
    today: "\u4ECA\u65E5",
    tempUnit: "\xB0C / \xB0F",
    langToggle: "EN",
    addMember: "\u65B0\u589E\u6210\u54E1",
    editMember: "\u7DE8\u8F2F",
    deleteMember: "\u522A\u9664\u6210\u54E1",
    memberProfile: "\u6210\u54E1\u5065\u5EB7\u6A94\u6848",
    viewProfile: "\u5065\u5EB7\u6A94\u6848",
    healthyState: "\u76EE\u524D\u6C92\u6709\u8A18\u9304\u4E2D\u7684\u60A3\u75C5\u60C5\u6CC1\uFF0C\u8EAB\u9AD4\u5065\u5EB7\u3002",
    activeIllnessCount: "\u6B63\u5728\u76E3\u6E2C {count} \u500B\u60A3\u75C5\u500B\u6848",
    logNewIllness: "\u7D00\u9304\u65B0\u75C5\u60C5",
    todaysCare: "\u4ECA\u65E5\u7167\u9867",
    healthStory: "\u5065\u5EB7\u6545\u4E8B",
    personStatusHealthy: "\u76EE\u524D\u5065\u5EB7",
    personStatusMonitoring: "\u7167\u9867\u4E2D",
    latestTempLabel: "\u6700\u65B0\u9AD4\u6EAB",
    noMedsToday: "\u4ECA\u65E5\u66AB\u7121\u670D\u85E5\u5B89\u6392",
    quickLogTemp: "\u8A18\u9304\u9AD4\u6EAB",
    viewTimeline: "\u67E5\u770B\u6642\u9593\u8EF8",
    careFor: "\u7167\u9867",
    nextDue: "\u4E0B\u6B21\u6642\u9593",
    allTakenToday: "\u4ECA\u65E5\u85E5\u7269\u5DF2\u5168\u90E8\u670D\u7528",
    startCare: "\u958B\u59CB\u5EFA\u7ACB\u7167\u9867\u7D00\u9304",
    warmHealthyMsg: "\u4ECA\u5929\u5927\u5BB6\u90FD\u5065\u5EB7\u3002\u597D\u597D\u4F11\u606F\u4E00\u4E0B\u3002",
    // Onboarding
    onboardWelcome: "\u6B61\u8FCE\u4F7F\u7528 FamCare",
    onboardSubtitle: "\u6EAB\u6696\u5B88\u8B77\u5BB6\u4EBA\u5065\u5EB7\u7684\u5730\u65B9",
    onboardNewUser: "\u6211\u662F\u65B0\u7528\u6236",
    onboardReturning: "\u6211\u6709\u8CC7\u6599 / \u56DE\u8A2A\u7528\u6236",
    onboardTrial: "\u4F7F\u7528\u7BC4\u4F8B\u8CC7\u6599\u8A66\u7528",
    onboardContinue: "\u7E7C\u7E8C\u4F7F\u7528\u73FE\u6709\u8CC7\u6599",
    onboardUpdates: "\u672C\u7248\u672C\u65B0\u529F\u80FD",
    onboardLimits: "\u91CD\u8981\u8AAA\u660E\u8207\u9650\u5236",
    onboardSetupTitle: "\u5FEB\u901F\u8A2D\u5B9A",
    onboardAddFirstMember: "\u65B0\u589E\u7B2C\u4E00\u4F4D\u5BB6\u5EAD\u6210\u54E1",
    onboardPinOptional: "家庭鎖（可稍後於設定開啟）",
    onboardSkipPin: "\u7A0D\u5F8C\u518D\u8A2D",
    onboardDone: "\u958B\u59CB\u4F7F\u7528 FamCare",
    onboardRecover: "\u5F9E\u5099\u4EFD\u9084\u539F\u8CC7\u6599",
    onboardForgotPin: "\u5FD8\u8A18 PIN / \u89E3\u9664\u4FDD\u8B77",
    onboardStartFresh: "\u5B8C\u5168\u91CD\u65B0\u958B\u59CB",
    onboardClose: "\u95DC\u9589\u4E26\u7E7C\u7E8C",
    babyCare: "\u5152\u7AE5\u7167\u9867",
    babyCareSub: "\u98F2\u98DF\u3001\u6392\u6CC4\u8207\u6210\u9577\u7D00\u9304",
    babyCareOpen: "\u958B\u555F\u5152\u7AE5\u7167\u9867",
    babyTodaySummary: "\u4ECA\u65E5",
    babyFeeds: "\u98F2\u98DF / \u9935\u54FA",
    babyNappies: "\u6392\u6CC4 / \u63DB\u7247",
    babyAddFeed: "\u8A18\u9304\u98F2\u98DF",
    babyAddFeedBaby: "\u8A18\u9304\u9935\u54FA",
    babyAddNappy: "\u8A18\u9304\u6392\u6CC4",
    babyAddNappyBaby: "\u8A18\u9304\u63DB\u7247",
    babyFeed: "\u98F2\u98DF / \u9935\u54FA",
    babyNappy: "\u6392\u6CC4 / \u63DB\u7247",
    babyNoEvents: "\u9019\u4E00\u5929\u5C1A\u672A\u6709\u7167\u9867\u7D00\u9304\u3002",
    babyPickDate: "\u9078\u64C7\u65E5\u671F",
    babyPrevDay: "\u524D\u4E00\u5929",
    babyNextDay: "\u5F8C\u4E00\u5929",
    babyFeedKind: "\u651D\u53D6\u985E\u578B",
    babyBreast: "\u6BCD\u4E73",
    babyFormula: "\u914D\u65B9\u5976",
    babySolid: "\u56FA\u9AD4\u98DF\u7269",
    babyMixed: "\u6DF7\u5408\u9935\u54FA",
    babyOther: "\u5176\u4ED6",
    babyAmountMl: "\u5976\u91CF/\u6C34\u5206 (\u6BEB\u5347)",
    babyDurationMin: "\u6642\u9593 (\u5206\u9418)",
    babyFoodNote: "\u98DF\u7269 / \u5099\u8A3B",
    babySide: "\u908A",
    babySideL: "\u5DE6",
    babySideR: "\u53F3",
    babySideBoth: "\u96D9\u908A",
    babyWet: "\u5C0F\u4FBF",
    babyDirty: "\u5927\u4FBF",
    babyStoolNote: "\u6392\u6CC4\u60C5\u6CC1\u5099\u8A3B",
    babyEventTime: "\u6642\u9593",
    babySaveEvent: "\u5132\u5B58",
    babyDeleteEvent: "\u522A\u9664\u7D00\u9304",
    babyEditEvent: "\u7DE8\u8F2F\u7D00\u9304",
    babyDetail: "\u7D00\u9304\u8A73\u60C5",
    babyLegendFeed: "\u98F2\u98DF/\u9935\u54FA",
    babyLegendWet: "\u5C0F\u4FBF",
    babyLegendDirty: "\u5927\u4FBF",
    babyLegendBoth: "\u5927\u5C0F\u4FBF",
    babyBack: "\u8FD4\u56DE",
    babyPreviewLabel: "\u9810\u89BD",
    babyMonthView: "\u6708\u66C6",
    babyDayView: "\u65E5",
    babySummaryStrip: "\u4ECA\u65E5\u6982\u89BD",
    babyTotalMl: "\u7E3D\u5976\u91CF/\u98F2\u6C34\u91CF",
    babyLastFeed: "\u4E0A\u6B21\u7528\u9910/\u9935\u54FA",
    babyWetCount: "\u5C0F\u4FBF",
    babyDirtyCount: "\u5927\u4FBF",
    babyQuickTemplates: "\u5FEB\u901F\u65B0\u589E",
    babyTplFormula120: "\u914D\u65B9\u5976 120 ml",
    babyTplFormula150: "\u914D\u65B9\u5976 150 ml",
    babyTplBreast15: "\u6BCD\u4E73 15 \u5206\u9418",
    babyTplBreastBoth: "\u6BCD\u4E73\u96D9\u908A",
    babyTplSolid: "\u6B63\u9910",
    babyTplNappyWet: "\u5C0F\u4FBF\u7D00\u9304",
    babyTplNappyDirty: "\u5927\u4FBF\u7D00\u9304",
    babyTplNappyBoth: "\u5927\u5C0F\u4FBF\u7D00\u9304",
    babyNappyStatus: "\u6392\u6CC4 / \u6D88\u5316\u72C0\u614B",
    babyNappyStatusHint: "\u53EF\u591A\u9078\u6A19\u7C64\uFF0C\u4EA6\u53EF\u65B0\u589E\u81EA\u8A02\u3002",
    babyCustomTag: "\u81EA\u8A02\u6A19\u7C64",
    babyAddTag: "\u65B0\u589E",
    babyNoTagYet: "\u5C1A\u672A\u9078\u64C7\u60C5\u6CC1\u6A19\u7C64",
    babyDaysWithData: "\u6709\u7D00\u9304\u65E5\u6578",
    babyJumpToday: "\u4ECA\u5929",
    babySleep: "\u7761\u7720",
    babyAddSleep: "\u8A18\u9304\u7761\u7720",
    babyGrowth: "\u751F\u9577",
    babyAddGrowth: "\u8A18\u9304\u751F\u9577",
    babyBath: "\u6D17\u6FA1",
    babyAddBath: "\u8A18\u9304\u6D17\u6FA1",
    babyLegendBath: "\u6D17\u6FA1",
    babyBathDuration: "\u6642\u9577\uFF08\u5206\u9418\uFF09",
    babyBathNotes: "\u5099\u8A3B\uFF08\u9078\u586B\uFF09",
    babyQuickImport: "\u5FEB\u901F\u532F\u5165",
    babyImportSuccess: "\u5DF2\u532F\u5165 {n} \u7B46\u7D00\u9304",
    babyImportFail: "\u7121\u6CD5\u532F\u5165\u6A94\u6848",
    babyImportPreview: "\u9810\u89BD",
    babyImportConfirm: "\u78BA\u8A8D\u532F\u5165",
    babyImportEmpty: "\u6A94\u6848\u4E2D\u6C92\u6709\u6709\u6548\u7D00\u9304",
    babyImportHint: "\u532F\u5165\u9935\u98DF / \u63DB\u7247 / \u7761\u7720\u8A18\u9304\u6A94\u6848",
    babySleepStart: "\u5165\u7761\u6642\u9593",
    babySleepEnd: "\u9192\u4F86\u6642\u9593",
    babyWeightKg: "\u9AD4\u91CD (kg)",
    babyHeightCm: "\u8EAB\u9AD8 (cm)",
    babyHeadCm: "\u982D\u570D (cm)",
    babyLegendSleep: "\u7761\u7720",
    babyLegendGrowth: "\u751F\u9577",
    babyTplSleepNap: "\u5C0F\u7761\u7D04 1 \u5C0F\u6642",
    babySleepDuration: "\u6642\u9577",
    babyCalendarToday: "\u8DF3\u5230\u4ECA\u5929",
    babyOpenCalendar: "\u9078\u64C7\u65E5\u671F",
    caloriesLabel: "\u5361\u8DEF\u91CC (kcal)",
    childcareHistory: "\u5168\u90E8\u6B77\u7A0B",
    childcareDayView: "\u7576\u65E5\u6AA2\u8996",
    onboardLang: "\u8A9E\u8A00",
    medReminders: "\u4ECA\u65E5\u9700\u670D\u7528\u85E5\u7269\u63D0\u9192",
    nextMedicine: "\u4E0B\u4E00\u6B21\u670D\u85E5\u63D0\u9192",
    noUpcomingMed: "\u4ECA\u65E5\u66AB\u7121\u6392\u5B9A\u7684\u4E0B\u4E00\u6B21\u670D\u85E5\u6642\u9593\u3002",
    take: "\u670D\u85E5",
    took: "\u5DF2\u670D\u85E5",
    activeCasesTitle: "\u60A3\u75C5\u4E2D\u7684\u500B\u6848",
    noActiveCases: "\u76EE\u524D\u6C92\u6709\u6D3B\u8E8D\u7684\u60A3\u75C5\u8A18\u9304",
    symptomsLogged: "\u5DF2\u8A18\u9304\u75C7\u72C0",
    remarks: "\u5099\u8A3B\u8AAA\u660E",
    onset: "\u767C\u75C5\u65E5\u671F",
    recovered: "\u5EB7\u5FA9\u65E5\u671F",
    doctor: "\u4E3B\u6CBB\u91AB\u751F",
    diagnosis: "\u91AB\u751F\u8A3A\u65B7",
    doctorComments: "\u91AB\u56D1\u8207\u6CE8\u610F\u4E8B\u9805",
    medicalJourney: "\u75C5\u7A0B\u6B77\u7A0B",
    addVisit: "\u65B0\u589E\u8A3A\u75C7 / \u91AB\u56D1",
    visitConsultation: "\u8A3A\u75C7",
    visitFollowup: "\u8986\u8A3A",
    visitAdvice: "\u91AB\u56D1 / \u7D50\u679C",
    visitOutcome: "\u7D50\u679C",
    noVisitsYet: "\u5C1A\u672A\u8A18\u9304\u8A3A\u75C7",
    editVisit: "\u7DE8\u8F2F\u8A3A\u75C7",
    deleteVisit: "\u522A\u9664\u8A3A\u75C7",
    todayMedsStrip: "\u4ECA\u65E5\u85E5\u7269",
    exportIcs: "\u532F\u51FA\u670D\u85E5\u6642\u9593 (.ics)",
    printReport: "\u5217\u5370",
    attachVisitPhoto: "\u9644\u52A0\u76F8\u7247\uFF08\u53EF\u9078\uFF09",
    prescribedMeds: "\u8655\u65B9\u85E5\u7269\u6E05\u55AE",
    takeNow: "\u670D\u85E5\u6A19\u8A18",
    timelineTitle: "\u9AD4\u6EAB\u8207\u75C7\u72C0\u6642\u9593\u8EF8",
    logVitals: "\u8A18\u9304\u75C7\u72C0 / \u9AD4\u6EAB",
    generateReport: "\u5831\u544A",
    pinRequiredTitle: "\u9700\u8981\u8F38\u5165\u5B89\u5168 PIN \u78BC",
    enterPinDesc: "\u8ACB\u8F38\u5165\u60A8\u7684 6 \u4F4D\u6578 PIN \u78BC\u4EE5\u9032\u884C\u8CC7\u6599\u5C0E\u51FA/\u5C0E\u5165\u6216\u522A\u9664/\u4FEE\u6539\u64CD\u4F5C\u3002",
    invalidPin: "PIN \u78BC\u4E0D\u6B63\u78BA\uFF01",
    pinSetSuccess: "\u5B89\u5168 PIN \u78BC\u5DF2\u6210\u529F\u66F4\u65B0\uFF01",
    pinClearSuccess: "\u5DF2\u89E3\u9664 PIN \u78BC\u4FDD\u8B77\u3002",
    setPin: "\u8A2D\u5B9A\u5BB6\u5EAD\u9396",
    changePin: "\u4FEE\u6539 6 \u4F4D\u6578 PIN \u78BC",
    removePin: "\u6E05\u9664 PIN \u78BC",
    pinStatusProtected: "\u5BB6\u5EAD\u9396\u5DF2\u958B\u555F",
    pinStatusUnprotected: "\u5BB6\u5EAD\u9396\u672A\u8A2D\u5B9A",
    backupRestore: "\u8CC7\u6599\u5099\u4EFD\u8207\u9084\u539F",
    exportData: "\u5099\u4EFD\u5BB6\u5EAD\u8CC7\u6599",
    importData: "\u9084\u539F\u5BB6\u5EAD\u8CC7\u6599",
    resetDemo: "\u6E05\u7A7A\u6240\u6709\u8CC7\u6599 (\u91CD\u7F6E App)",
    setupWizard: "\u8A2D\u5B9A\u7CBE\u9748 / \u6B61\u8FCE\u5C0E\u89BD",
    setupWizardDesc: "\u91CD\u65B0\u958B\u555F\u6B61\u8FCE\u8207\u8A2D\u5B9A\u5C0E\u89BD",
    systemNotice: "\u7CFB\u7D71\u8A0A\u606F\u901A\u77E5",
    reminderQuestionTitle: "\u9019\u6B3E App \u662F\u5426\u63D0\u4F9B\u81EA\u52D5\u8B66\u5831\u63D0\u9192\uFF1F",
    reminderQuestionAnswer: "\u6CE8\u610F\uFF1A\u672C\u96E2\u7DDA App \u4E0D\u63D0\u4F9B\u80CC\u666F\u81EA\u52D5\u63A8\u64AD\u8B66\u5831\u63D0\u9192\u3002\u8ACB\u67E5\u95B1\u4E3B\u9801\u4E0A\u7684\u300C\u4E0B\u4E00\u6B21\u670D\u85E5\u63D0\u9192\u300D\u6A6B\u5E45\u8207\u7528\u85E5\u5206\u9801\u4EE5\u78BA\u8A8D\u670D\u85E5\u6642\u9593\u3002",
    doseTimesLabel: "\u670D\u85E5\u6642\u9593\u9EDE",
    medStartDate: "\u958B\u59CB\u65E5\u671F",
    medDuration: "\u6301\u7E8C\u5929\u6578",
    medDurationHint: "\u6301\u7E8C\u7528\u85E5\u8ACB\u7559\u7A7A",
    lastTaken: "\u4E0A\u6B21\u670D\u85E5\u6642\u9593",
    clinicalReport: "\u91AB\u751F",
    caregiverReport: "\u5B78\u6821",
    fullReport: "\u5176\u4ED6 / \u5B8C\u6574",
    copyReport: "\u8907\u88FD\u5831\u544A\u6587\u5B57",
    reportCopied: "\u5831\u544A\u6587\u5B57\u5DF2\u6210\u529F\u8907\u88FD\u5230\u526A\u8CBC\u7C3F\uFF01",
    close: "\u95DC\u9589",
    cancel: "\u53D6\u6D88",
    confirm: "\u78BA\u8A8D",
    save: "\u5132\u5B58",
    back: "\u8FD4\u56DE",
    editCase: "\u7DE8\u8F2F",
    editLog: "\u7DE8\u8F2F",
    editMed: "\u7DE8\u8F2F",
    deleteLog: "\u522A\u9664\u7D00\u9304",
    deleteMed: "\u522A\u9664\u8655\u65B9\u85E5",
    attachImages: "\u9644\u52A0\u91AB\u7642\u7167\u7247 / \u91AB\u751F\u55AE\u64DA",
    attachedPhotos: "\u5DF2\u9644\u52A0\u7167\u7247",
    selectImagePrompt: "\u9EDE\u64CA\u6216\u9078\u64C7\u4E0A\u50B3\u7167\u7247 (\u91AB\u751F\u7D19/\u85E5\u5305/\u6AA2\u67E5\u5831\u544A)",
    phCaseTitle: "\u4F8B\uFF1A\u5B63\u7BC0\u6027\u6D41\u611F\u3001\u9AD8\u71D2\u3001\u8178\u80C3\u708E",
    phDoctor: "\u4F8B\uFF1A\u9EC3\u91AB\u751F",
    phDiagnosis: "\u4F8B\uFF1A\u6025\u6027\u54BD\u5589\u708E",
    phDoctorComments: "\u91AB\u56D1\u53EE\u5680\u3001\u8907\u8A3A\u6642\u9593\u3001\u6CE8\u610F\u4E8B\u9805...",
    phRemarks: "\u5176\u4ED6\u6848\u4EF6\u5099\u8A3B\u8AAA\u660E...",
    phCustomSymptom: "\u65B0\u589E\u81EA\u8A02\u75C7\u72C0\u6A19\u7C64...",
    phLogNotes: "\u4F8B\uFF1A30\u5206\u9418\u524D\u5DF2\u670D\u9000\u71D2\u6C34",
    phMedName: "\u4F8B\uFF1A\u9000\u71D2\u6B62\u75DB\u6C34",
    phDosage: "\u4F8B\uFF1A5\u6BEB\u5347 \u6216 1\u7C92",
    phFrequency: "\u4F8B\uFF1A\u6BCF\u65E53\u6B21",
    phDoseTimes: "08:00, 14:00, 20:00",
    phMedNotes: "\u4F8B\uFF1A\u9AD4\u6EAB\u9AD8\u65BC38\xB0C\u6642\u98EF\u5F8C\u670D\u7528",
    phMemberName: "\u4F8B\uFF1A\u5C0F\u660E",
    autoDownloadBackup: "\u7D00\u9304\u8B8A\u66F4\u6642\u63D0\u9192\u5099\u4EFD",
    sex: "\u6027\u5225",
    male: "\u7537",
    female: "\u5973",
    age: "\u5E74\u9F61",
    dateOfBirth: "\u51FA\u751F\u5E74\u6708",
    ageFromDob: "\u6982\u7B97\u5E74\u9F61",
    ageManualHint: "\u586B\u5BEB\u51FA\u751F\u5E74\u6708\u5373\u53EF\u4FDD\u8B77\u96B1\u79C1\u4E26\u6982\u7B97\u5E74\u9F61\uFF0C\u4EA6\u53EF\u96A8\u6642\u624B\u52D5\u6307\u5B9A\u5E74\u9F61\u3002",
    bloodType: "\u8840\u578B",
    allergies: "\u904E\u654F\u53F2",
    medicalHistory: "\u65E2\u5F80\u75C5\u53F2 / \u6162\u6027\u75C5\u7D00\u9304",
    noAllergies: "\u7121\u5DF2\u77E5\u904E\u654F\u53F2",
    noMedicalHistory: "\u7121\u5DF2\u77E5\u7279\u6B8A\u75C5\u53F2",
    phAllergies: "\u4F8B\uFF1A\u9752\u9EF4\u7D20(\u76E4\u5C3C\u897F\u6797)\u3001\u82B1\u751F\u3001\u963F\u65AF\u5339\u9748",
    phMedicalHistory: "\u4F8B\uFF1A\u54EE\u5598\u3001G6PD (\u8836\u8C46\u75C7)\u3001\u9AD8\u8840\u58D3",
    relSon: "\u5152\u5B50",
    relDaughter: "\u5973\u5152",
    relFather: "\u7236\u89AA",
    relMother: "\u6BCD\u89AA",
    relSpouse: "\u914D\u5076",
    relGrandparent: "\u7956\u7236\u6BCD",
    relOther: "\u5176\u4ED6",
    disclaimer: "FamCare 是作者為個人工作流程設計的私人工具，並非為專業、醫療、臨床或商業用途而設。它不是醫療產品或器材，不提供診斷、治療或醫療建議，只在本機保存家庭照護筆記。如有任何健康問題或需要醫療建議，請諮詢醫生。本應用程式按「現況」提供，不附支援或保證。作者對因使用本應用而引致的任何損失或損害不承擔責任。資料存於本機（IndexedDB）；除非您匯出備份或使用自行配對的裝置進行本機網絡同步。© 2026 Mr H。以 MIT 授權（見 LICENSE）；內附 React、Tailwind 為 MIT（見第三方聲明）。",
    credits: "© 2026 Mr H · FamCare · MIT · 個人工具 · 非醫療產品 · 請諮詢醫生 · 現況提供、無保證",
    noMembersYet: "\u5C1A\u7121\u6210\u54E1\u8CC7\u6599",
    noMembersDesc: "\u8ACB\u9EDE\u64CA\u4E0A\u65B9\u300C\u65B0\u589E\u6210\u54E1\u300D\u6309\u9215\u958B\u59CB\u5EFA\u7ACB\u5BB6\u5EAD\u6210\u54E1\u5065\u5EB7\u6A94\u6848\u3002",
    versionControls: "\u7248\u672C\u8CC7\u8A0A\u8207\u66F4\u65B0",
    reportBug: "\u56DE\u5831\u554F\u984C",
    reportBugDesc: "\u5982\u767C\u73FE\u932F\u8AA4\u6216\u7570\u5E38\uFF0C\u6B61\u8FCE\u900F\u904E\u8868\u55AE\u544A\u8A34\u6211\u5011\uFF08\u5C07\u5728\u700F\u89BD\u5668\u958B\u555F\uFF09\u3002",
    reportBugSoon: "\u610F\u898B\u56DE\u5831\u8868\u55AE\u9023\u7D50\u5373\u5C07\u63D0\u4F9B\uFF0C\u8ACB\u7559\u610F\u5F8C\u7E8C\u66F4\u65B0\u3002",
    reportBugOpen: "\u958B\u555F\u56DE\u5831\u8868\u55AE",
    tutorialTitle: "\u5FEB\u901F\u5165\u9580\u5C0E\u89BD",
    tutorialSkip: "\u7565\u904E\u5C0E\u89BD",
    tutorialNext: "\u4E0B\u4E00\u6B65",
    tutorialBack: "\u4E0A\u4E00\u6B65",
    tutorialDone: "\u5B8C\u6210",
    tutorialProgress: "\u7B2C {n} / {total} \u6B65",
    tutorialReplay: "\u91CD\u64AD\u61C9\u7528\u7A0B\u5F0F\u5C0E\u89BD",
    tutorialReplayBaby: "\u91CD\u64AD\u5B30\u5152\u7167\u9867\u5C0E\u89BD",
    tutorialReplayHint: "\u4E4B\u5F8C\u53EF\u5728\u8A2D\u5B9A \u2192 \u4F7F\u7528\u8AAA\u660E\u518D\u6B21\u958B\u555F\u3002",
    tut1Title: "\u6B61\u8FCE",
    tut1Body: "本導覽涵蓋 Today（優先用藥卡）、Family（個案與成員）、快速記錄四頁籤，以及設定。可隨時在「設定 → 使用說明」重看。",
    tut2Title: "\u5BB6\u5EAD\u7E3D\u89BD",
    tut2Body: "\u4E3B\u9801\u986F\u793A\u6BCF\u4F4D\u6210\u54E1\u3002\u9EDE\u5361\u7247\u9032\u5165\u500B\u4EBA\u7167\u9867\u9801\u3002\u5361\u7247\u6703\u63D0\u793A\u6D3B\u8E8D\u75C5\u60C5\uFF0C\u4EE5\u53CA\u4ECA\u65E5\u5C1A\u672A\u670D\u7528\u7684\u4E0B\u4E00\u5291\u85E5\u7269\u3002",
    tut3Title: "\u500B\u4EBA\u7167\u9867\u9801",
    tut3Body: "\u5167\u6709\u300C\u4ECA\u65E5\u7167\u9867\u300D\uFF08\u5C1A\u9918\u85E5\u7269\uFF09\u3001\u6D3B\u8E8D\u500B\u6848\u8207\u8FD1\u671F\u52D5\u614B\u3002\u53EF\u65B0\u589E\u75C5\u60C5\u6216\u67E5\u770B\u500B\u4EBA\u6A94\u6848\u3002",
    tut4Title: "\u6210\u54E1\u7BA1\u7406",
    tut4Body: "\u5728\u8A2D\u5B9A\u6216\u5BB6\u5EAD\u7E3D\u89BD\u65B0\u589E\u6210\u54E1\u3002\u5EFA\u8B70\u586B\u5BEB\u51FA\u751F\u65E5\u671F\u4EE5\u81EA\u52D5\u8A08\u7B97\u5E74\u9F61\u3002\u53EF\u5728\u6A94\u6848\u4E2D\u7DE8\u8F2F\u6216\u522A\u9664\uFF08\u654F\u611F\u64CD\u4F5C\u53EF\u80FD\u9700 PIN\uFF09\u3002",
    tut5Title: "\u75C5\u60C5\u500B\u6848",
    tut5Body: "\u300C\u60A3\u75C5\u8A18\u9304\u300D\u5206\u9801\u5217\u51FA\u500B\u6848\uFF0C\u53EF\u4F9D\u6210\u54E1\u6216\u72C0\u614B\u7BE9\u9078\u3002\u958B\u555F\u500B\u6848\u53EF\u67E5\u770B\u8A3A\u75C7\u3001\u9AD4\u6EAB\uFF0F\u75C7\u72C0\u8207\u8655\u65B9\u85E5\u6642\u9593\u8EF8\u3002",
    tut6Title: "\u65B0\u589E\u8207\u7DE8\u8F2F\u7D00\u9304",
    tut6Body: "\u5728\u500B\u6848\u4E2D\u53EF\u52A0\u5165\u9AD4\u6EAB\u6216\u75C7\u72C0\u3001\u8A3A\u75C7\u8207\u85E5\u7269\u3002\u652F\u63F4\u7DE8\u8F2F\uFF0F\u522A\u9664\uFF1B\u522A\u9664\u7B49\u64CD\u4F5C\u53EF\u80FD\u9700\u8F38\u5165 PIN\u3002",
    tut7Title: "\u85E5\u7269",
    tut7Body: "\u300C\u7528\u85E5\u63D0\u9192\u300D\u986F\u793A\u8655\u65B9\u3002\u6BCF\u4E00\u5291\u6709\u7368\u7ACB\u6642\u9593\uFF1B\u53EF\u6A19\u8A18\u5DF2\u670D\u3001\u7565\u904E\u6216\u64A4\u92B7\u3002\u672A\u8655\u7406\u7684\u5291\u6B21\u6703\u986F\u793A\u5F85\u670D\u6216\u9072\u5230\u3002",
    tut8Title: "\u8A2D\u5B9A\u8207\u5099\u4EFD",
    tut8Body: "設定頁可管理成員、文字大小、家庭鎖、檢查更新，以及備份／還原家庭資料。資料只存在本機——請定期備份。本機網絡同步也在此（見下一步）。",
    tut9Title: "本機網絡同步",
    tut9Body: "設定 → 本機網絡同步：兩部裝置輸入相同房間代碼（建議同一 Wi‑Fi），按「加入」。收到資料時可選「合併」（兩邊保留）或「覆寫」（以對方為準，含刪除效果）。配對為加密點對點（Trystero），FamCare 伺服器不會存放健康資料。請等到狀態顯示已配對再等待傳輸。",
    tut10Title: "可以開始了",
    tut10Body: "以上是核心流程。之後可隨時在「設定 → 使用說明」重看本導覽。需要兩部裝置分享記錄時，請使用本機網絡同步。",
    
    babyTutTitle: "\u5B30\u5152\u7167\u9867\u5C0E\u89BD",
    babyTut1Title: "\u5B30\u5152\u7167\u9867",
    babyTut1Body: "\u672C\u9801\u4F9B\u7D04 6 \u6B72\u4EE5\u4E0B\u4F7F\u7528\uFF0C\u53EF\u8A18\u9304\u9935\u98DF\u3001\u63DB\u7247\u3001\u7761\u7720\u8207\u751F\u9577\u3002\u8CC7\u6599\u96E2\u7DDA\u4FDD\u5B58\u5728\u672C\u6A5F\u3002",
    babyTut2Title: "\u9078\u64C7\u65E5\u671F",
    babyTut2Body: "\u7528\u65E5\u671F\u5217\u6216\u6708\u66C6\u5207\u63DB\u65E5\u5B50\u3002\u4ECA\u65E5\u6982\u89BD\u986F\u793A\u9935\u98DF\u6B21\u6578\u3001\u7E3D\u5976\u91CF\u3001\u63DB\u7247\u8207\u4E0A\u6B21\u9935\u98DF\u6642\u9593\u3002",
    babyTut3Title: "\u65B0\u589E\u7D00\u9304",
    babyTut3Body: "\u7528\u56DB\u500B\u6309\u9215\u6216\u5FEB\u901F\u6A21\u677F\u8A18\u9304\u9935\u98DF\u3001\u63DB\u7247\u3001\u7761\u7720\u6216\u751F\u9577\u3002\u63DB\u7247\u53EF\u9078\u60C5\u6CC1\u6A19\u7C64\u8207\u5099\u8A3B\u3002",
    babyTut4Title: "\u6642\u9593\u8EF8",
    babyTut4Body: "\u7576\u65E5\u4E8B\u4EF6\u986F\u793A\u5728\u6642\u9593\u8EF8\u3002\u9EDE\u9078\u53EF\u67E5\u770B\u8A73\u60C5\u3001\u7DE8\u8F2F\u6216\u522A\u9664\u3002\u751F\u9577\u8CC7\u6599\u6703\u4EE5\u8868\u683C\u986F\u793A\uFF0C\u9AD4\u91CD\u9EDE\u8DB3\u5920\u6642\u6709\u7C21\u55AE\u8DA8\u52E2\u3002",
    babyTut5Title: "\u5B8C\u6210",
    babyTut5Body: "\u4E4B\u5F8C\u53EF\u5728\u300C\u8A2D\u5B9A \u2192 \u4F7F\u7528\u8AAA\u660E\u300D\u518D\u6B21\u958B\u555F\u6B64\u77ED\u5C0E\u89BD\u3002",
    installedVersion: "\u76EE\u524D\u5B89\u88DD\u7248\u672C",
    releaseDate: "\u767C\u4F48\u65E5\u671F",
    buildId: "\u7248\u672C\u7DE8\u865F",
    checkUpdates: "\u6AA2\u67E5\u66F4\u65B0",
    checking: "\u6AA2\u67E5\u4E2D...",
    latestVersionNotice: "\u76EE\u524D\u4F7F\u7528\u7684\u662F\u6700\u65B0\u7248\u672C\uFF01\u7121\u9700\u66F4\u65B0\u3002",
    updateAvailableNotice: "\u767C\u73FE\u65B0\u7248\u672C ({ver})\uFF01\u9EDE\u64CA\u7ACB\u5373\u66F4\u65B0\u3002",
    applyUpdate: "\u5E73\u6ED1\u91CD\u65B0\u8F09\u5165\u4E26\u66F4\u65B0",
    autoCheckLabel: "\u555F\u52D5\u6642\u81EA\u52D5\u6AA2\u67E5\u65B0\u7248\u672C"
  }
};
const PREDEFINED_SYMPTOMS_EN = ["Fever", "High Fever", "Cough", "Dry Cough", "Sore Throat", "Runny Nose", "Nasal Congestion", "Headache", "Chills", "Body Aches", "Fatigue / Lethargy", "Nausea", "Vomiting", "Diarrhea", "Stomach Pain", "Loss of Appetite", "Dizziness", "Rash"];
const PREDEFINED_SYMPTOMS_ZH = ["\u767C\u71D2", "\u9AD8\u71D2", "\u54B3\u55FD", "\u4E7E\u54B3", "\u5589\u56A8\u75DB", "\u6D41\u9F3B\u6C34", "\u9F3B\u585E", "\u982D\u75DB", "\u767C\u51B7/\u5BD2\u986B", "\u808C\u8089\u75E0\u75DB", "\u75B2\u5026/\u75B2\u4E4F", "\u5641\u5FC3", "\u5614\u5410", "\u8179\u7009/\u62C9\u809A\u5B50", "\u80C3\u75DB/\u8179\u75DB", "\u98DF\u617E\u4E0D\u632F", "\u982D\u6688", "\u76AE\u75B9/\u51FA\u75B9"];
const INITIAL_FAMILY = [
  { id: "f1", name: "Alex", relation: "Son", sex: "Male", age: 8, bloodType: "A+", allergies: "Penicillin", medicalHistory: "G6PD Deficiency", avatarBg: "bg-sakura-500", avatarEmoji: "\u{1F466}" },
  { id: "f2", name: "Emma", relation: "Daughter", sex: "Female", age: 5, bloodType: "O+", allergies: "Peanuts", medicalHistory: "Mild Asthma", avatarBg: "bg-pink-200", avatarEmoji: "\u{1F467}" },
  { id: "f3", name: "David", relation: "Father", sex: "Male", age: 38, bloodType: "B+", allergies: "None", medicalHistory: "Hypertension", avatarBg: "bg-emerald-400" }
];
const INITIAL_CASES = [
  {
    id: "c1",
    memberId: "f1",
    title: "Seasonal Flu & Fever",
    startDate: "2026-11-24",
    status: "Active",
    doctorName: "Dr. Sarah Smith",
    diagnosis: "Acute Upper Respiratory Infection",
    doctorComments: "Rest well, drink warm water. Return if fever > 39\xB0C persists.",
    visits: [{ id: "v1", date: "2026-11-24", type: "consultation", doctorName: "Dr Chan", diagnosis: "Upper respiratory infection", advice: "Rest well, drink warm water. Return if fever > 39\xB0C persists.", outcome: "Prescribed antipyretic" }],
    symptoms: ["Fever", "Cough", "Runny Nose"],
    remarks: "Fever started suddenly after school.",
    images: []
  }
];
const INITIAL_LOGS = [
  { id: "l1", caseId: "c1", timestamp: "2026-11-24T08:30", tempC: 38.5, symptoms: ["Fever", "Chills"], notes: "Feeling cold and lethargic" },
  { id: "l2", caseId: "c1", timestamp: "2026-11-24T14:00", tempC: 38.8, symptoms: ["High Fever", "Cough"], notes: "Gave Paracetamol" }
];
const INITIAL_MEDICINES = [
  {
    id: "m1",
    caseId: "c1",
    name: "Paracetamol Syrup",
    dosage: "5 ml",
    frequency: "Every 6 hours",
    doseTimes: ["08:00", "14:00", "20:00"],
    notes: "Take after meal when temp > 38\xB0C",
    intakes: [{ timestamp: "2026-11-24T14:15" }]
  }
];
const compressImage = (file, maxWidth = 640, maxHeight = 640, quality = 0.65) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round(height * maxWidth / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round(width * maxHeight / height);
            height = maxHeight;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
};
const safeSetLocalStorage = (key, value) => {
  try {
    localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`LocalStorage write error on key: ${key}`, e);
    return false;
  }
};
function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dataHydrated, setDataHydrated] = useState(false);
  const [family, setFamily] = useState([]);
  const [cases, setCases] = useState([]);
  const [logs, setLogs] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [doseEvents, setDoseEvents] = useState([]);
  const [appSettings, setAppSettings] = useState(() => (window.FamCareMigration ? window.FamCareMigration.migrateSettings({}) : { enabledVitals: ["temperature", "blood_pressure", "blood_glucose"], notificationSettings: { escalationGraceMinutes: 60, caregiverContact: null, doseRemindersEnabled: true, abnormalVitalAlertsEnabled: true }, onboardingCompleted: false, firstSuccessfulLogAt: null }));
  const [babyEvents, setBabyEvents] = useState([]);
  const [vaccines, setVaccines] = useState([]);
  const [moods, setMoods] = useState([]);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [lastDataModified, setLastDataModified] = useState(null);
  const [showBabyCare, setShowBabyCare] = useState(false);
  const [babyCareMemberId, setBabyCareMemberId] = useState(null);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const [dashboardFocus, setDashboardFocus] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [homeFocus, setHomeFocus] = useState(() => {
    try { return localStorage.getItem("fam_home_focus") || "all"; } catch (_) { return "all"; }
  });
  const updateHomeFocus = (mode) => {
    setHomeFocus(mode);
    try { localStorage.setItem("fam_home_focus", mode); } catch (_) {}
  };
  const [tempUnit, setTempUnit] = useState("C");
  const [lang, setLang] = useState("zh"); // ADR-006: HK Traditional Chinese default for new installs
  const [fontScale, setFontScale] = useState("standard");
  const [uiMode, setUiMode] = useState("parent"); // parent | elder — ADR-004
  // polish.6: day/night theme — default prefers-color-scheme; manual override persisted
  const [colorScheme, setColorScheme] = useState(() => {
    try {
      const stored = localStorage.getItem("fam_color_scheme");
      if (stored === "light" || stored === "dark") return stored;
    } catch (_) {}
    try {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
    } catch (_) {}
    return "light";
  });
  const [toastMessage, setToastMessage] = useState(null);
  const [toastUndo, setToastUndo] = useState(null);
  const toastTimerRef = useRef(null);
  const [deferredInstall, setDeferredInstall] = useState(null);
  const [installStatus, setInstallStatus] = useState("idle");
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  // Onboarding state must be declared before any effect/dep that reads showOnboarding (avoid TDZ)
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardStep, setOnboardStep] = useState(() => {
    try {
      const d = localStorage.getItem("fam_onboard_draft_step");
      if (d && ["welcome","wizard_member","track_choice","guided_add","wizard_complete","returning","limits"].includes(d)) return d;
    } catch (_) {}
    return "welcome";
  });
  useEffect(() => {
    if (!showOnboarding) return;
    try { localStorage.setItem("fam_onboard_draft_step", onboardStep); } catch (_) {}
  }, [onboardStep, showOnboarding]);
  const [showEmergency, setShowEmergency] = useState(false);
  const [showBabyQuickLog, setShowBabyQuickLog] = useState(false);
  const [babyQuickMemberId, setBabyQuickMemberId] = useState(null);
  const [firstSuccessfulLog, setFirstSuccessfulLog] = useState(() => {
    try { return localStorage.getItem("fam_first_successful_log") === "1"; } catch (_) { return false; }
  });
  const canShowInstallPrompt = () => {
    if (!firstSuccessfulLog && !(appSettings && appSettings.firstSuccessfulLogAt)) return false;
    try {
      const raw = localStorage.getItem("fam_install_dismissed_at");
      if (!raw) return true;
      const t = parseInt(raw, 10);
      if (!t) return true;
      return Date.now() - t > 7 * 24 * 60 * 60 * 1000;
    } catch (_) { return true; }
  };
  
  const openBabyQuickLog = (memberId) => {
    const babies = (family || []).filter((m) => isChildcareMember(m));
    let target = memberId ? (family || []).find((m) => m.id === memberId) : null;
    if (target && !isChildcareMember(target)) target = null;
    if (!target) target = babies[0] || null;
    if (!target) {
      showToast(lang === "zh" ? "請先設定嬰兒／兒童成員" : "No infant/child member configured");
      return;
    }
    setBabyQuickMemberId(target.id);
    setShowBabyQuickLog(true);
  };

  const dismissInstallPrompt = () => {
    setShowInstallGuide(false);
    setShowInstallBanner(false);
    try { localStorage.setItem("fam_install_dismissed_at", String(Date.now())); } catch (_) {}
  };

  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine !== false : true);
  const [pendingLocalChanges, setPendingLocalChanges] = useState(0);
  useEffect(() => {
    try {
      const n = parseInt(localStorage.getItem("fam_pending_local_changes") || "0", 10);
      if (!isNaN(n) && n > 0) setPendingLocalChanges(n);
    } catch (_) {}
    const persistPending = (n) => {
      try { localStorage.setItem("fam_pending_local_changes", String(Math.max(0, n))); } catch (_) {}
    };
    const onOnline = () => {
      setIsOnline(true);
      // After reconnect, keep count until next write cycle but do not invent network sync clears here
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.__famcarePersistPending = persistPending;
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  useEffect(() => {
    try { localStorage.setItem("fam_pending_local_changes", String(Math.max(0, pendingLocalChanges || 0))); } catch (_) {}
  }, [pendingLocalChanges]);
  useEffect(() => {
    try {
      const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
      if (isStandalone) { setInstallStatus("installed"); return; }
    } catch (e) {}
    // Defer install prompt capture: still capture event, but only surface UI after first successful log
    const onBip = (e) => { e.preventDefault(); setDeferredInstall(e); setInstallStatus("available"); };
    window.addEventListener("beforeinstallprompt", onBip);
    const onInstalled = () => { setDeferredInstall(null); setInstallStatus("installed"); };
    window.addEventListener("appinstalled", onInstalled);
    try {
      const ua = navigator.userAgent || "";
      if (/iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)) {
        setInstallStatus((s) => s === "idle" ? "ios" : s);
      }
    } catch (e) {}
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  // Step 9: surface install only after firstSuccessfulLogAt, never during onboarding
  useEffect(() => {
    if (showOnboarding) { setShowInstallBanner(false); return; }
    if (installStatus === "installed") { setShowInstallBanner(false); return; }
    if (!canShowInstallPrompt()) { setShowInstallBanner(false); return; }
    if (deferredInstall || installStatus === "ios" || installStatus === "available") {
      setShowInstallBanner(true);
    }
  }, [showOnboarding, deferredInstall, installStatus, firstSuccessfulLog, appSettings && appSettings.firstSuccessfulLogAt]);

  const [previewImage, setPreviewImage] = useState(null);
  const [securityPin, setSecurityPin] = useState("");
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [updateStatus, setUpdateStatus] = useState("idle");
  const [availableVersion, setAvailableVersion] = useState(null);
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLocalStorageToIDB();
        const [
          fam,
          cas,
          lg,
          med,
          babyEv,
          vax,
          moodList,
          notifPref,
          pin,
          memId,
          unit,
          language,
          autobackup,
          autocheck,
          fontScaleStored,
          ver,
          lastMod
        ] = await Promise.all([
          idbGet("fam_health_family"),
          idbGet("fam_health_cases"),
          idbGet("fam_health_logs"),
          idbGet("fam_health_meds"),
          idbGet("fam_health_baby_events"),
          idbGet("fam_health_vaccines"),
          idbGet("fam_health_moods"),
          idbGet("fam_health_notif_enabled"),
          idbGet("fam_health_pin"),
          idbGet("fam_health_selected_mem"),
          idbGet("fam_health_temp_unit"),
          idbGet("fam_health_lang"),
          idbGet("fam_health_autobackup"),
          idbGet("fam_health_autocheck"),
          idbGet("fam_health_font_scale"),
          idbGet("fam_health_version"),
          idbGet("fam_health_last_modified")
        ]);
        if (cancelled) return;
        const pinRequired = !!(pin && (typeof pin === "string" ? pin.length > 0 : pin.hash));
        if (pinRequired) setSecurityPin(pin);
        // Sensitive collections stay unloaded until PIN unlock (encrypted at rest)
        if (!pinRequired) {
          if (Array.isArray(fam)) setFamily(fam);
          if (Array.isArray(cas)) setCases(cas);
          if (Array.isArray(lg)) setLogs(lg);
          if (Array.isArray(med)) setMedicines(med.map((m) => ensureMedOutcomes(m)));
          if (Array.isArray(babyEv)) setBabyEvents(babyEv);
          if (Array.isArray(vax)) setVaccines(vax);
          if (Array.isArray(moodList)) setMoods(moodList);
        }
        if (notifPref === true || notifPref === "true") setNotifEnabled(true);
        if (typeof lastMod === "string" && lastMod) setLastDataModified(lastMod);
        if (unit === "C" || unit === "F") setTempUnit(unit);
        if (language === "en" || language === "zh") setLang(language);
        if (fontScaleStored === "big" || fontScaleStored === "large" || fontScaleStored === "standard") {
          setFontScale(fontScaleStored);
          try {
            document.documentElement.setAttribute("data-font", fontScaleStored);
          } catch (_) {
          }
        }
        if (autobackup === true || autobackup === "true") setAutoBackupEnabled(true);
        if (autocheck === false || autocheck === "false") setAutoCheckUpdates(false);
        if (!pinRequired) {
          const list = Array.isArray(fam) ? fam : [];
          if (memId && list.some((f) => f.id === memId)) setSelectedMemberId(memId);
          else if (list.length) setSelectedMemberId(list[0].id);
        }
        try {
          if (navigator.storage && typeof navigator.storage.persist === "function") {
            navigator.storage.persist().catch(() => {});
          }
        } catch (_) {}
        await idbSet("fam_health_version", APP_VERSION);
        await idbSet("fam_health_last_migrated", (/* @__PURE__ */ new Date()).toISOString());
        if (!cancelled) {
          setDbReady(true);
          // CRITICAL: when PIN is required, sensitive collections are still empty in React state.
          // Marking dataHydrated=true here would let persist effects overwrite IndexedDB with [].
          // Only mark fully hydrated when there is no PIN, or after successful unlock.
          if (!pinRequired) {
            setDataHydrated(true);
            setSessionUnlocked(true);
          } else {
            // Prefs are loaded; sensitive data waits for unlock.
            setDataHydrated(false);
          }
        }
      } catch (e) {
        console.warn("IDB boot error", e);
        if (!cancelled) {
          setDbReady(true);
          // Never mark dataHydrated=true on IDB boot failure — doing so would overwrite stored data with []
          setDataHydrated(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const [isAddCaseOpen, setIsAddCaseOpen] = useState(false);
  const [editingCase, setEditingCase] = useState(null);
  const [isAddLogOpen, setIsAddLogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [isAddMedOpen, setIsAddMedOpen] = useState(false);
  const [addMedCaseId, setAddMedCaseId] = useState(null);
  const [editingMed, setEditingMed] = useState(null);
  const didAutoCheckRef = useRef(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [viewingProfileMember, setViewingProfileMember] = useState(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isAddVisitOpen, setIsAddVisitOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [isPinSetupOpen, setIsPinSetupOpen] = useState(false);
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);
  const [showForgotConfirm, setShowForgotConfirm] = useState(false);
  const [pinPromptConfig, setPinPromptConfig] = useState(null);
  const [passphraseModal, setPassphraseModal] = useState(null);
  const [idleLockMinutes] = useState(15);
  const [dialogConfig, setDialogConfig] = useState(null);
  const [showAppTutorial, setShowAppTutorial] = useState(false);
  const [showBabyTutorial, setShowBabyTutorial] = useState(false);
  const [showDashboardTip, setShowDashboardTip] = useState(() => {
    try {
      return localStorage.getItem("famcare_dashboard_tip") !== "dismissed";
    } catch (e) {
      return true;
    }
  });
  const dismissDashboardTip = () => {
    setShowDashboardTip(false);
    try {
      localStorage.setItem("famcare_dashboard_tip", "dismissed");
    } catch (e) {
    }
  };
  const [showChildcareTip, setShowChildcareTip] = useState(() => {
    try {
      return localStorage.getItem("famcare_childcare_tip") !== "dismissed";
    } catch (e) {
      return true;
    }
  });
  const dismissChildcareTip = () => {
    setShowChildcareTip(false);
    try {
      localStorage.setItem("famcare_childcare_tip", "dismissed");
    } catch (e) {
    }
  };
  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const onboarded = await idbGet("fam_health_onboarded");
      const lastVer = await idbGet("fam_health_last_onboard_ver");
      // Only show full onboarding for true first-run. Version bumps must NOT reset the
      // user into a "start fresh" flow — that was a common cause of perceived data loss.
      if (!onboarded) {
        setShowOnboarding(true);
      } else if (lastVer !== APP_VERSION) {
        try { await idbSet("fam_health_last_onboard_ver", APP_VERSION); } catch (_) {}
      }
    })();
  }, [dbReady]);
  const completeAppTutorial = async () => {
    setShowAppTutorial(false);
    try {
      await idbSet("fam_health_tutorial_done", true);
    } catch (_) {
    }
  };
  const completeBabyTutorial = async () => {
    setShowBabyTutorial(false);
    try {
      await idbSet("fam_health_baby_tutorial_done", true);
    } catch (_) {
    }
  };

  // Redesign migration (one-time): backup snapshot, enrich meds, doseEvents, settings
  const migrationRan = useRef(false);
  useEffect(() => {
    if (!dbReady || !dataHydrated || migrationRan.current) return;
    if (!window.FamCareMigration) return;
    migrationRan.current = true;
    (async () => {
      try {
        const already = await idbGet("fam_health_migrate_v681");
        if (already === "done") {
          const storedEvents = await idbGet("fam_health_dose_events");
          if (Array.isArray(storedEvents)) setDoseEvents(storedEvents);
          const storedSettings = await idbGet("fam_health_app_settings");
          if (storedSettings && typeof storedSettings === "object") setAppSettings(window.FamCareMigration.migrateSettings(storedSettings));
          return;
        }
        const onboarded = await idbGet("fam_health_onboarded");
        let firstAt = null;
        try {
          if (localStorage.getItem("fam_first_successful_log") === "1") firstAt = new Date().toISOString();
        } catch (_) {}
        const result = window.FamCareMigration.runMigration({
          family, cases, logs, medicines, doseEvents: [], settings: appSettings,
          onboarded: !!onboarded, firstSuccessfulLogAt: firstAt
        });
        if (!result.ok) {
          console.warn("FamCare migration failed", result.error);
          try {
            const bak = await idbGetRaw("fam_health_pre_migrate_v681");
            if (bak) {
              const snap = typeof bak === "string" ? JSON.parse(bak) : bak;
              if (snap && snap.medicines) setMedicines(snap.medicines);
              if (snap && snap.family) setFamily(snap.family);
              if (snap && snap.cases) setCases(snap.cases);
              if (snap && snap.logs) setLogs(snap.logs);
            }
          } catch (re) { console.warn("migration restore failed", re); }
          return;
        }
        // One-time backup of pre-migration meds
        try {
          await idbSetRaw("fam_health_pre_migrate_v681", JSON.stringify(result.backup));
        } catch (e) {
          console.warn("pre-migrate backup failed", e);
        }
        setMedicines(result.medicines);
        setDoseEvents(result.doseEvents);
        setAppSettings(result.settings);
        await idbSet("fam_health_meds", result.medicines);
        await idbSet("fam_health_dose_events", result.doseEvents);
        await idbSet("fam_health_app_settings", result.settings);
        await idbSet("fam_health_migrate_v681", "done");
      } catch (e) {
        console.warn("migration effect", e);
      }
    })();
  }, [dbReady, dataHydrated]);

  const openAppTutorial = () => setShowAppTutorial(true);
  const openBabyTutorial = () => setShowBabyTutorial(true);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  useEffect(() => {
    if (securityPin && !sessionUnlocked) return;
    if (!family || family.length === 0) {
      if (selectedMemberId !== "") setSelectedMemberId("");
    } else {
      const exists = family.some((f) => f.id === selectedMemberId);
      if (!exists) {
        setSelectedMemberId(family[0].id);
      }
    }
  }, [family, selectedMemberId, securityPin, sessionUnlocked]);
  // Per-collection IDB persistence (avoids re-encrypting large stores on preference changes)
  // Persist sensitive collections only after a real unlock/hydrate. Never write while PIN-locked
  // with empty React state — that used to wipe encrypted IndexedDB on every cold start / update.
  const canPersistSensitive = dbReady && dataHydrated && (!securityPin || sessionUnlocked);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_family", family); }, [canPersistSensitive, family]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_cases", cases); }, [canPersistSensitive, cases]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_logs", logs); }, [canPersistSensitive, logs]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_meds", medicines); }, [canPersistSensitive, medicines]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_dose_events", doseEvents); }, [canPersistSensitive, doseEvents]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_app_settings", appSettings); }, [dbReady, dataHydrated, appSettings]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_baby_events", babyEvents); }, [canPersistSensitive, babyEvents]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_vaccines", vaccines); }, [canPersistSensitive, vaccines]);
  useEffect(() => { if (canPersistSensitive) idbSet("fam_health_moods", moods); }, [canPersistSensitive, moods]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_notif_enabled", notifEnabled); }, [dbReady, dataHydrated, notifEnabled]);
  useEffect(() => { if (dbReady && dataHydrated) idbSetRaw("fam_health_pin", securityPin); }, [dbReady, dataHydrated, securityPin]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_selected_mem", selectedMemberId); }, [dbReady, dataHydrated, selectedMemberId]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_temp_unit", tempUnit); }, [dbReady, dataHydrated, tempUnit]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_lang", lang); }, [dbReady, dataHydrated, lang]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_font_scale", fontScale); }, [dbReady, dataHydrated, fontScale]);
  useEffect(() => { if (dbReady && dataHydrated) idbSet("fam_health_ui_mode", uiMode); }, [dbReady, dataHydrated, uiMode]);
  useEffect(() => {
    try {
      document.documentElement.setAttribute("data-ui-mode", uiMode === "elder" ? "elder" : "parent");
      if (uiMode === "elder" && fontScale === "standard") {
        document.documentElement.setAttribute("data-font", "large");
      }
    } catch (_) {}
  }, [uiMode, fontScale]);
  // polish.6: apply day/night theme without reload
  useEffect(() => {
    try {
      document.documentElement.setAttribute("data-theme", colorScheme === "dark" ? "dark" : "light");
      localStorage.setItem("fam_color_scheme", colorScheme);
    } catch (_) {}
  }, [colorScheme]);
  const toggleColorScheme = () => {
    setColorScheme((prev) => (prev === "dark" ? "light" : "dark"));
  };
  
function famcareRecordTime(rec) {
  if (!rec || typeof rec !== "object") return 0;
  const keys = ["updatedAt", "editedAt", "actedAt", "at", "timestamp", "sleepEnd", "sleepStart", "exportDate", "createdAt", "date", "startDate"];
  for (let i = 0; i < keys.length; i++) {
    const v = rec[keys[i]];
    if (!v) continue;
    const t = new Date(v).getTime();
    if (!isNaN(t)) return t;
  }
  if (rec.id != null) {
    const m = String(rec.id).match(/(\d{10,})/);
    if (m) return parseInt(m[1], 10) || 0;
  }
  return 0;
}
function famcareMergeById(localArr, remoteArr, itemMerge) {
  const map = /* @__PURE__ */ new Map();
  (Array.isArray(localArr) ? localArr : []).forEach((item) => {
    if (item && item.id != null) map.set(String(item.id), item);
  });
  (Array.isArray(remoteArr) ? remoteArr : []).forEach((item) => {
    if (!item || item.id == null) return;
    const id = String(item.id);
    const existing = map.get(id);
    if (!existing) {
      map.set(id, item);
      return;
    }
    const tL = famcareRecordTime(existing);
    const tR = famcareRecordTime(item);
    let winner = tR >= tL ? { ...existing, ...item } : { ...item, ...existing };
    // Prefer non-empty fields from both
    const merged = { ...winner };
    const keys = /* @__PURE__ */ new Set([...Object.keys(existing), ...Object.keys(item)]);
    keys.forEach((k) => {
      const a = existing[k];
      const b = item[k];
      if (b == null || b === "") merged[k] = a;
      else if (a == null || a === "") merged[k] = b;
      else if (tR >= tL) merged[k] = b;
      else merged[k] = a;
    });
    if (typeof itemMerge === "function") {
      map.set(id, itemMerge(existing, item, merged));
    } else {
      map.set(id, merged);
    }
  });
  return Array.from(map.values());
}
function famcareMergeMeds(localArr, remoteArr) {
  return famcareMergeById(localArr, remoteArr, (local, remote, base) => {
    const mergeKeyed = (a, b, keyFn) => {
      const m = /* @__PURE__ */ new Map();
      (Array.isArray(a) ? a : []).forEach((x) => {
        if (!x) return;
        m.set(keyFn(x), x);
      });
      (Array.isArray(b) ? b : []).forEach((x) => {
        if (!x) return;
        const k = keyFn(x);
        const prev = m.get(k);
        if (!prev || famcareRecordTime(x) >= famcareRecordTime(prev)) m.set(k, x);
      });
      return Array.from(m.values());
    };
    const doseKey = (x) => x.doseKey || `${x.date || ""}|${x.time || ""}|${x.timestamp || x.actedAt || ""}`;
    return {
      ...base,
      intakes: mergeKeyed(local.intakes, remote.intakes, doseKey),
      skips: mergeKeyed(local.skips, remote.skips, doseKey),
      outcomes: mergeKeyed(local.outcomes, remote.outcomes, doseKey)
    };
  });
}
function famcareMergeCases(localArr, remoteArr) {
  return famcareMergeById(localArr, remoteArr, (local, remote, base) => {
    const visits = famcareMergeById(local.visits || [], remote.visits || []);
    const symptoms = Array.from(new Set([...(local.symptoms || []), ...(remote.symptoms || [])]));
    return { ...base, visits, symptoms };
  });
}
/** Merge per-member care goals: union members; for each metric key, remote wins on conflict. */
function famcareMergeCareGoals(local, remote) {
  const out = { ...(local && typeof local === "object" ? local : {}) };
  const rem = remote && typeof remote === "object" ? remote : {};
  Object.keys(rem).forEach((memId) => {
    const l = out[memId] && typeof out[memId] === "object" ? out[memId] : {};
    const r = rem[memId] && typeof rem[memId] === "object" ? rem[memId] : {};
    out[memId] = { ...l, ...r };
  });
  return out;
}
function famcareMergeSyncData(local, remote) {
  return {
    family: famcareMergeById(local.family, remote.family).map((m) => ({
      ...m,
      avatarEmoji: m.avatarEmoji || "👤",
      avatarBg: m.avatarBg || "bg-sakura-500"
    })),
    cases: famcareMergeCases(local.cases, remote.cases),
    logs: famcareMergeById(local.logs, remote.logs),
    medicines: famcareMergeMeds(local.medicines, remote.medicines),
    babyEvents: famcareMergeById(local.babyEvents, remote.babyEvents),
    vaccines: famcareMergeById(local.vaccines, remote.vaccines),
    moods: famcareMergeById(local.moods, remote.moods),
    careGoals: famcareMergeCareGoals(local.careGoals, remote.careGoals)
  };
}
function famcareBuildSyncSnapshot(extra) {
  const snap = window.__famcareSyncLocal || {};
  return {
    family: snap.family || [],
    cases: snap.cases || [],
    logs: snap.logs || [],
    medicines: snap.medicines || [],
    babyEvents: snap.babyEvents || [],
    vaccines: snap.vaccines || [],
    moods: snap.moods || [],
    careGoals: snap.careGoals || window.__famcareCareGoals || {},
    exportDate: new Date().toISOString(),
    source: "famcare-sync",
    syncOrigin: window.__famcareSyncOrigin || "",
    ...(extra || {})
  };
}
// Expose for Settings / ConfigView (outside App lexical scope)
try { window.famcareBuildSyncSnapshot = famcareBuildSyncSnapshot; } catch (_) {}

useEffect(() => {
    const handler = async (ev) => {
      const remote = ev.detail;
      if (!remote || !Array.isArray(remote.family)) return;
      // Skip our own echoed payload regardless of relay latency
      if (remote.source === "famcare-sync" && remote.syncOrigin && remote.syncOrigin === (window.__famcareSyncOrigin || "")) {
        return;
      }
      const localSnapPre = {
        family: (window.__famcareSyncLocal && window.__famcareSyncLocal.family) || [],
        cases: (window.__famcareSyncLocal && window.__famcareSyncLocal.cases) || [],
        logs: (window.__famcareSyncLocal && window.__famcareSyncLocal.logs) || [],
        medicines: (window.__famcareSyncLocal && window.__famcareSyncLocal.medicines) || [],
        babyEvents: (window.__famcareSyncLocal && window.__famcareSyncLocal.babyEvents) || [],
        vaccines: (window.__famcareSyncLocal && window.__famcareSyncLocal.vaccines) || [],
        moods: (window.__famcareSyncLocal && window.__famcareSyncLocal.moods) || [],
        careGoals: (window.__famcareSyncLocal && window.__famcareSyncLocal.careGoals) || window.__famcareCareGoals || {}
      };
      const countDiff = (loc, rem) => {
        const lIds = new Set((loc || []).filter((x) => x && x.id != null).map((x) => String(x.id)));
        const rArr = Array.isArray(rem) ? rem : [];
        let added = 0;
        rArr.forEach((x) => { if (x && x.id != null && !lIds.has(String(x.id))) added++; });
        return { local: (loc || []).length, remote: rArr.length, added };
      };
      const dfFam = countDiff(localSnapPre.family, remote.family);
      const dfCase = countDiff(localSnapPre.cases, remote.cases);
      const dfLog = countDiff(localSnapPre.logs, remote.logs);
      const dfMed = countDiff(localSnapPre.medicines, remote.medicines);
      const dfBaby = countDiff(localSnapPre.babyEvents, remote.babyEvents);
      const dfVax = countDiff(localSnapPre.vaccines, remote.vaccines);
      const dfMood = countDiff(localSnapPre.moods, remote.moods);
      const diffLine = lang === "zh"
        ? `對方資料：成員 ${dfFam.remote}（+${dfFam.added}）、個案 ${dfCase.remote}（+${dfCase.added}）、記錄 ${dfLog.remote}（+${dfLog.added}）、藥物 ${dfMed.remote}（+${dfMed.added}）、照護 ${dfBaby.remote}（+${dfBaby.added}）、疫苗 ${dfVax.remote}（+${dfVax.added}）、心情 ${dfMood.remote}（+${dfMood.added}）`
        : `Incoming: ${dfFam.remote} member(s) (+${dfFam.added}), ${dfCase.remote} case(s) (+${dfCase.added}), ${dfLog.remote} log(s) (+${dfLog.added}), ${dfMed.remote} med(s) (+${dfMed.added}), ${dfBaby.remote} childcare (+${dfBaby.added}), ${dfVax.remote} vaccine(s) (+${dfVax.added}), ${dfMood.remote} mood(s) (+${dfMood.added})`;
      // Ask every time via in-app dialog: Merge / Overwrite / Cancel
      const preferred = (window.__famcareSyncMode === "overwrite") ? "overwrite" : "merge";
      const mode = await new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          setDialogConfig(null);
          resolve(val);
        };
        setDialogConfig({
          title: lang === "zh" ? "收到對方同步資料" : "Data received from peer",
          message: (lang === "zh"
            ? "請選擇這一次要如何套用本機資料。\n（設定頁的選項只是預設提示）\n\n"
            : "Choose how to apply this data on this device.\n(Settings only sets the default preference.)\n\n") + diffLine,
          type: "sync",
          onClose: () => finish(null),
          actions: [
            {
              id: "merge",
              label: lang === "zh" ? "合併（保留兩邊）" : "Merge (keep both)",
              primary: preferred === "merge",
              className: preferred === "merge"
                ? "w-full py-2.5 rounded-xl font-semibold text-xs transition bg-emerald-600 hover:bg-emerald-700 text-white"
                : "neo-btn w-full py-2.5 text-emerald-800 rounded-xl font-semibold text-xs border border-emerald-200 bg-emerald-50",
              onClick: () => finish("merge")
            },
            {
              id: "overwrite",
              label: lang === "zh" ? "覆寫（以對方為準）" : "Overwrite (use theirs)",
              primary: preferred === "overwrite",
              danger: preferred === "overwrite",
              className: preferred === "overwrite"
                ? "w-full py-2.5 rounded-xl font-semibold text-xs transition bg-amber-600 hover:bg-amber-700 text-white"
                : "neo-btn w-full py-2.5 text-amber-900 rounded-xl font-semibold text-xs border border-amber-200 bg-amber-50",
              onClick: () => finish("overwrite")
            },
            {
              id: "cancel",
              label: lang === "zh" ? "取消" : "Cancel",
              className: "neo-btn w-full py-2.5 text-slate-600 rounded-xl font-semibold text-xs",
              onClick: () => finish(null)
            }
          ]
        });
      });
      if (!mode) return;
      const remoteSnap = {
        family: remote.family,
        cases: Array.isArray(remote.cases) ? remote.cases : [],
        logs: Array.isArray(remote.logs) ? remote.logs : [],
        medicines: Array.isArray(remote.medicines) ? remote.medicines : [],
        babyEvents: Array.isArray(remote.babyEvents) ? remote.babyEvents : [],
        vaccines: Array.isArray(remote.vaccines) ? remote.vaccines : [],
        moods: Array.isArray(remote.moods) ? remote.moods : [],
        careGoals: remote.careGoals && typeof remote.careGoals === "object" ? remote.careGoals : {}
      };
      let result;
      if (mode === "overwrite") {
        result = {
          family: (remoteSnap.family || []).map((m) => ({
            ...m,
            avatarEmoji: m.avatarEmoji || "👤",
            avatarBg: m.avatarBg || "bg-sakura-500"
          })),
          cases: remoteSnap.cases || [],
          logs: remoteSnap.logs || [],
          medicines: remoteSnap.medicines || [],
          babyEvents: remoteSnap.babyEvents || [],
          vaccines: remoteSnap.vaccines || [],
          moods: remoteSnap.moods || [],
          careGoals: remoteSnap.careGoals || {}
        };
      } else {
        const localSnap = {
          family: window.__famcareSyncLocal && window.__famcareSyncLocal.family || [],
          cases: window.__famcareSyncLocal && window.__famcareSyncLocal.cases || [],
          logs: window.__famcareSyncLocal && window.__famcareSyncLocal.logs || [],
          medicines: window.__famcareSyncLocal && window.__famcareSyncLocal.medicines || [],
          babyEvents: window.__famcareSyncLocal && window.__famcareSyncLocal.babyEvents || [],
          vaccines: window.__famcareSyncLocal && window.__famcareSyncLocal.vaccines || [],
          moods: window.__famcareSyncLocal && window.__famcareSyncLocal.moods || [],
          careGoals: (window.__famcareSyncLocal && window.__famcareSyncLocal.careGoals) || window.__famcareCareGoals || {}
        };
        result = famcareMergeSyncData(localSnap, remoteSnap);
      }
      setFamily(result.family);
      setCases(result.cases);
      setLogs(result.logs);
      setMedicines(result.medicines);
      setBabyEvents(result.babyEvents);
      setVaccines(Array.isArray(result.vaccines) ? result.vaccines : []);
      setMoods(Array.isArray(result.moods) ? result.moods : []);
      try {
        const goals = result.careGoals && typeof result.careGoals === "object" ? result.careGoals : {};
        window.__famcareCareGoals = goals;
        idbSet("fam_health_care_goals", goals);
        window.dispatchEvent(new CustomEvent("famcare-care-goals", { detail: goals }));
      } catch (_) {}
      showToast(lang === "zh"
        ? (mode === "overwrite" ? "覆寫同步完成" : "合併同步完成（兩邊資料已合併）")
        : (mode === "overwrite" ? "Overwrite sync complete" : "Merge sync complete (both sides kept)"));
      try {
        window.dispatchEvent(new CustomEvent("famcare-sync-status", {
          detail: {
            connected: !!(window.FamCareSync && window.FamCareSync.isConnected && window.FamCareSync.isConnected()),
            peers: (window.FamCareSync && window.FamCareSync.getStatus) ? (window.FamCareSync.getStatus().peers || 0) : 0,
            error: null,
            phase: "completed"
          }
        }));
      } catch (_) {}
      // Push merged snapshot back so the other device can converge (tagged to avoid echo loop)
      try {
        if (!window.__famcareSyncOrigin) {
          window.__famcareSyncOrigin = "dev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
        }
        const payload = famcareBuildSyncSnapshot({
          family: result.family,
          cases: result.cases,
          logs: result.logs,
          medicines: result.medicines,
          babyEvents: result.babyEvents,
          vaccines: result.vaccines || [],
          moods: result.moods || [],
          careGoals: result.careGoals || {}
        });
        window.__famcareSyncLocal = {
          family: result.family,
          cases: result.cases,
          logs: result.logs,
          medicines: result.medicines,
          babyEvents: result.babyEvents,
          vaccines: result.vaccines || [],
          moods: result.moods || [],
          careGoals: result.careGoals || {}
        };
        setTimeout(() => {
          try {
            if (window.FamCareSync && typeof window.FamCareSync.push === "function") {
              window.FamCareSync.push(payload);
            }
          } catch (_) {}
        }, 400);
      } catch (_) {}
    };
    window.addEventListener("famcare-sync-data", handler);
    return () => window.removeEventListener("famcare-sync-data", handler);
  }, [lang]);
  // Keep a live snapshot for merge (avoids stale closure when peer data arrives)
  useEffect(() => {
    window.__famcareSyncLocal = {
      family: family || [],
      cases: cases || [],
      logs: logs || [],
      medicines: medicines || [],
      babyEvents: babyEvents || [],
      vaccines: vaccines || [],
      moods: moods || [],
      careGoals: window.__famcareCareGoals || (window.__famcareSyncLocal && window.__famcareSyncLocal.careGoals) || {}
    };
  }, [family, cases, logs, medicines, babyEvents, vaccines, moods]);
  // Load care goals into sync snapshot (prefs; not PIN-gated)
  useEffect(() => {
    if (!dbReady) return;
    let cancelled = false;
    (async () => {
      try {
        const g = await idbGet("fam_health_care_goals");
        if (cancelled) return;
        if (g && typeof g === "object") {
          window.__famcareCareGoals = g;
          if (window.__famcareSyncLocal) window.__famcareSyncLocal.careGoals = g;
        }
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [dbReady]);
  useEffect(() => {
    if (!window.__famcareSyncOrigin) {
      window.__famcareSyncOrigin = "dev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    }
  }, []);

  // Track last modification time of core user health data (skip the initial hydrate pass)
  const lastModSkipRef = useRef(true);
  useEffect(() => {
    if (!dbReady || !dataHydrated) return;
    if (lastModSkipRef.current) {
      lastModSkipRef.current = false;
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    setLastDataModified(nowIso);
    idbSet("fam_health_last_modified", nowIso);
  }, [dbReady, dataHydrated, family, cases, logs, medicines, babyEvents, vaccines, moods]);
  useEffect(() => {
    if (!dbReady || !dataHydrated) return;
    idbSet("fam_health_autobackup", autoBackupEnabled);
  }, [dbReady, dataHydrated, autoBackupEnabled]);
  useEffect(() => {
    if (!dbReady || !dataHydrated) return;
    idbSet("fam_health_autocheck", autoCheckUpdates);
  }, [dbReady, dataHydrated, autoCheckUpdates]);
  useEffect(() => {
    const v = fontScale === "big" || fontScale === "large" ? fontScale : "standard";
    try {
      document.documentElement.setAttribute("data-font", v);
    } catch (_) {
    }
  }, [fontScale]);
  const showToast = (msg, opts) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(msg);
    setToastUndo(opts && typeof opts.onUndo === "function" ? opts : null);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      setToastUndo(null);
      toastTimerRef.current = null;
    }, opts && opts.onUndo ? 10000 : 3200);
  };
  useEffect(() => {
    const isVisibleOverlay = (n) => {
      if (!n || !n.getBoundingClientRect) return false;
      const st = window.getComputedStyle(n);
      if (st.display === "none" || st.visibility === "hidden" || st.pointerEvents === "none") return false;
      if (parseFloat(st.opacity || "1") < 0.05) return false;
      const z = parseInt(st.zIndex || "0", 10);
      if (z < 70) return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const check = () => {
      // Prefer explicit modal backdrops; fall back to full-screen fixed layers
      let any = false;
      document.querySelectorAll(".modal-backdrop, .fixed.inset-0").forEach((n) => {
        if (isVisibleOverlay(n)) any = true;
      });
      document.body.classList.toggle("modal-open", any);
    };
    check();
    const obs = new MutationObserver(() => {
      // Defer to next frame so layout is settled
      requestAnimationFrame(check);
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("resize", check);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", check);
      document.body.classList.remove("modal-open");
    };
  }, []);

  const checkForUpdates = async (isSilent = false) => {
    setUpdateStatus("checking");
    setAvailableVersion(null);
    const finishLatest = () => {
      setUpdateStatus("latest");
      if (!isSilent) {
        showToast(lang === "zh" ? "\u76EE\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C (" + APP_VERSION + ")" : "You are on the latest version (" + APP_VERSION + ")");
      }
    };
    const finishOffline = () => {
      setUpdateStatus("offline");
      if (!isSilent) {
        showToast(lang === "zh" ? "目前離線或為本機檔案模式，無法檢查更新" : "Offline or local file mode — unable to check for updates");
      }
    };
    if (window.location.protocol === "file:" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
      finishOffline();
      return;
    }
    const pokeServiceWorker = async () => {
      try {
        if (!("serviceWorker" in navigator)) return false;
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting || reg.installing) return true;
        }
      } catch (_) {
      }
      return false;
    };
    try {
      const swHasUpdate = await pokeServiceWorker();
      let networkOk = false;
      try {
        const base = new URL("./app.js", window.location.href);
        base.searchParams.set("update_check", "1");
        base.searchParams.set("_", String(Date.now()));
        base.searchParams.set("v", APP_VERSION);
        const res = await fetch(base.toString(), {
          method: "GET",
          cache: "no-store",
          headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
        });
        const isOfflineHdr = res.headers && res.headers.get("X-FamCare-Offline") === "1";
        networkOk = res.ok && !isOfflineHdr;
        if (networkOk) {
          const text = await res.text();
          const verMatch = text.match(/const APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
          const bldMatch = text.match(/const APP_BUILD_ID\s*=\s*['"]([^'"]+)['"]/);
          const remoteVer = verMatch ? verMatch[1] : null;
          const remoteBld = bldMatch ? bldMatch[1] : null;
          if (swHasUpdate || (remoteVer && remoteVer !== APP_VERSION) || (remoteBld && remoteBld !== APP_BUILD_ID)) {
            const label = (remoteVer && remoteVer !== APP_VERSION ? remoteVer : null) || (remoteBld && remoteBld !== APP_BUILD_ID ? remoteBld : null) || (lang === "zh" ? "新版本" : "New");
            setAvailableVersion(label);
            setUpdateStatus("available");
            if (!isSilent) {
              showToast(lang === "zh" ? "\u767C\u73FE\u65B0\u7248\u672C " + label : "Update available: " + label);
            }
            return;
          }
        }
      } catch (netErr) {
        networkOk = false;
      }
      if (!networkOk) {
        if (swHasUpdate) {
          setAvailableVersion(lang === "zh" ? "新版本" : "New");
          setUpdateStatus("available");
          return;
        }
        finishOffline();
        return;
      }
      setTimeout(finishLatest, 350);
    } catch (e) {
      console.warn("Update check error", e);
      finishOffline();
    }
  };
  useEffect(() => {
    if (!dbReady || didAutoCheckRef.current) return;
    didAutoCheckRef.current = true;
    if (autoCheckUpdates) {
      const timer = setTimeout(() => checkForUpdates(true), 1e3);
      return () => clearTimeout(timer);
    }
  }, [dbReady, autoCheckUpdates]);
  const handleApplyUpdate = () => {
    showToast(lang === "zh" ? "正在清除快取並重新載入…" : "Clearing cache and reloading…");
    (async () => {
      try {
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const reg of regs) {
            try {
              if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
              if (reg.active) reg.active.postMessage({ type: "CLEAR_ALL_CACHES" });
            } catch (_) {}
            try { await reg.unregister(); } catch (_) {}
          }
        }
      } catch (_) {}
      try {
        if ("caches" in window) {
          const names = await caches.keys();
          await Promise.all(names.map((name) => caches.delete(name)));
        }
      } catch (_) {}
      setTimeout(() => {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set("_v", String(Date.now()));
          url.hash = "";
          window.location.replace(url.toString());
        } catch (e) {
          window.location.reload();
        }
      }, 400);
    })();
  };
  const triggerAutoFileBackup = () => {
    // Security: never auto-download health JSON. Toggle only tracks reminder preference.
    if (!autoBackupEnabled) return;
    try {
      const key = "famcare_backup_nudge_" + getLocalDateString();
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      // Soft in-app cue only — no file write
      if (typeof setDialogConfig === "function") {
        /* skip modal spam; optional console for debug */
      }
    } catch (e) {}
  };
  const isMobileOrTablet = () => {
    try {
      const ua = navigator.userAgent || "";
      const touch = navigator.maxTouchPoints > 0 || "ontouchstart" in window;
      const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      const narrow = window.matchMedia && window.matchMedia("(max-width: 1024px)").matches;
      if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
      if (touch && (coarse || narrow)) return true;
      return false;
    } catch (e) {
      return true;
    }
  };

  const handleInstallApp = async () => {
    if (installStatus === "installed") {
      showToast(lang === "zh" ? "已安裝在主畫面" : "Already on your home screen");
      return;
    }
    // Mobile / tablet: always show step-by-step guide
    if (isMobileOrTablet()) {
      setShowInstallGuide(true);
      return;
    }
    // Desktop: try native install prompt when available
    if (deferredInstall) {
      try {
        deferredInstall.prompt();
        const choice = await deferredInstall.userChoice;
        if (choice && choice.outcome === "accepted") {
          setInstallStatus("installed");
          showToast(lang === "zh" ? "已開始安裝" : "Install started");
        }
      } catch (e) {}
      setDeferredInstall(null);
      return;
    }
    setShowInstallGuide(true);
  };

  const handleDoseAction = (medId, doseKey, action, opts) => {
    if (!medId || !doseKey) return;
    if (action === "snooze") {
      const mins = (opts && opts.minutes) || 30;
      const med = medicines.find((m) => m.id === medId);
      try {
        if (med && window.FamCareExtra && window.FamCareExtra.scheduleLocalReminder) {
          window.FamCareExtra.scheduleLocalReminder(
            "snooze-" + medId + "-" + doseKey,
            Date.now() + mins * 60000,
            lang === "zh" ? "用藥提醒（延後）" : "Medicine Reminder (Snoozed)",
            med.name + (med.dosage ? " · " + med.dosage : "")
          );
        }
      } catch (_) {}
      showToast(lang === "zh" ? `已延後 ${mins} 分鐘提醒` : `Snoozed for ${mins} min`);
      return;
    }
    const updatedMeds = medicines.map((m) => {
      if (m.id !== medId) return m;
      return applyDoseAction(m, doseKey, action, opts);
    });
    const msgs = {
      taken: lang === "zh" ? "已記錄此劑服藥" : "Dose recorded",
      skipped: lang === "zh" ? "已略過此劑" : "Dose skipped",
      undo: lang === "zh" ? "已取消標記" : "Undone",
      setTime: lang === "zh" ? "已更新實際服用時間" : "Taken time updated"
    };
    const medsBefore = medicines;
    if (action === "taken") {
      updatedMeds = updatedMeds.map((m) => {
        if (m.id !== medId) return m;
        return window.FamCareMigration ? window.FamCareMigration.adjustStock(m, -1) : m;
      });
    }
    showToast(msgs[action] || msgs.taken, (action === "taken" || action === "skipped") ? {
      onUndo: () => {
        setMedicines(medsBefore);
        if (window.FamCareMigration) {
          try {
            const derived = window.FamCareMigration.buildDoseEventsFromMedicines(medsBefore);
            setDoseEvents((prev) => window.FamCareMigration.mergeDoseEvents([], derived));
          } catch (_) {}
        }
      }
    } : null);
    if (action === "taken") {
      try {
        if (localStorage.getItem("fam_first_successful_log") !== "1") {
          localStorage.setItem("fam_first_successful_log", "1");
          setFirstSuccessfulLog(true);
        }
      } catch (_) {}
      if (!isOnline) setPendingLocalChanges((n) => n + 1);
      setAppSettings((prev) => (prev && prev.firstSuccessfulLogAt ? prev : { ...prev, firstSuccessfulLogAt: new Date().toISOString() }));
    }
    setMedicines(updatedMeds);
    if (window.FamCareMigration) {
      try {
        const derived = window.FamCareMigration.buildDoseEventsFromMedicines(updatedMeds);
        setDoseEvents((prev) => window.FamCareMigration.mergeDoseEvents(prev, derived));
      } catch (_) {}
    }
    triggerAutoFileBackup(null, null, updatedMeds);
  };
  const handleToggleIntake = (medId) => {
    const todayStr = getLocalDateString();
    const med = medicines.find((m) => m.id === medId);
    if (!med) return;
    const slots = getTodayDoseSlots(med, todayStr);
    const pending = slots.find((s) => s.status === "pending");
    if (pending) {
      handleDoseAction(medId, pending.doseKey, "taken");
      return;
    }
    const taken = [...slots].reverse().find((s) => s.status === "taken");
    if (taken) handleDoseAction(medId, taken.doseKey, "undo");
  };
  const handleSkipMed = (medId) => {
    const todayStr = getLocalDateString();
    const med = medicines.find((m) => m.id === medId);
    if (!med) return;
    const slots = getTodayDoseSlots(med, todayStr);
    const pending = slots.find((s) => s.status === "pending");
    if (pending) {
      handleDoseAction(medId, pending.doseKey, "skipped");
      return;
    }
    const skipped = [...slots].reverse().find((s) => s.status === "skipped");
    if (skipped) handleDoseAction(medId, skipped.doseKey, "undo");
  };
  const openBabyCare = (memberId) => {
    setBabyCareMemberId(memberId);
    setShowBabyCare(true);
    setSelectedCaseId(null);
  };
  const handleSaveBabyEvent = (ev) => {
    if (!ev || !ev.memberId) return;
    const withId = {
      ...ev,
      id: ev.id || "baby_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      at: ev.at || (/* @__PURE__ */ new Date()).toISOString()
    };
    setBabyEvents((prev) => {
      const exists = prev.some((x) => x.id === withId.id);
      const next = exists ? prev.map((x) => x.id === withId.id ? withId : x) : [withId, ...prev];
      return next;
    });
    showToast(lang === "zh" ? "\u5B30\u5152\u7167\u9867\u7D00\u9304\u5DF2\u5132\u5B58" : "Baby care event saved");
  };
  const handleDeleteBabyEvent = (id) => {
    let removed = null;
    setBabyEvents((prev) => {
      removed = prev.find((x) => x.id === id) || null;
      return prev.filter((x) => x.id !== id);
    });
    showToast(lang === "zh" ? "\u5DF2\u522A\u9664\u7D00\u9304" : "Event deleted", {
      onUndo: () => {
        if (removed) setBabyEvents((prev) => prev.some((x) => x.id === removed.id) ? prev : [...prev, removed]);
      }
    });
  };
  const handleSaveVaccine = (rec) => {
    if (!rec || !rec.memberId) return;
    setVaccines((prev) => {
      const exists = prev.some((x) => x.id === rec.id);
      return exists ? prev.map((x) => x.id === rec.id ? rec : x) : [rec, ...prev];
    });
    showToast(lang === "zh" ? "疫苗記錄已儲存" : "Vaccination record saved");
  };
  const handleDeleteVaccine = (id) => {
    setVaccines((prev) => prev.filter((x) => x.id !== id));
    showToast(lang === "zh" ? "已刪除疫苗記錄" : "Vaccination record deleted");
  };
  const handleSaveMood = (rec) => {
    if (!rec || !rec.memberId) return;
    setMoods((prev) => [rec, ...prev]);
    showToast(lang === "zh" ? "心情記錄已儲存" : "Mood log saved");
  };
  const handleDeleteMood = (id) => {
    setMoods((prev) => prev.filter((x) => x.id !== id));
  };
  useEffect(() => {
    if (!notifEnabled || !dataHydrated) return;
    try {
      if (window.FamCareExtra && window.FamCareExtra.refreshMedicineReminders) {
        window.FamCareExtra.refreshMedicineReminders(medicines, lang);
      }
    } catch (_) {}
    return () => {
      try {
        if (window.FamCareExtra && window.FamCareExtra.clearAllLocalReminders) {
          window.FamCareExtra.clearAllLocalReminders();
        }
      } catch (_) {}
    };
  }, [notifEnabled, medicines, lang, dataHydrated]);
  const executeWithPinProtection = (onSuccessAction) => {
    if (!securityPin) onSuccessAction();
    else setPinPromptConfig({ onSuccess: onSuccessAction });
  };
  const lockSession = () => {
    try {
      if (window.FamCareCrypto) window.FamCareCrypto.lockDataKey();
    } catch (_) {}
    setFamily([]);
    setCases([]);
    setLogs([]);
    setMedicines([]);
    setBabyEvents([]);
    try { setVaccines([]); } catch (_) {}
    try { setMoods([]); } catch (_) {}
    setSessionUnlocked(false);
  };
  useEffect(() => {
    if (!securityPin || !sessionUnlocked) return;
    const ms = Math.max(1, idleLockMinutes) * 60 * 1000;
    let timer = null;
    const bump = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { lockSession(); }, ms);
    };
    const onVis = () => { bump(); };
    bump();
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump, { passive: true });
    window.addEventListener("touchstart", bump, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("touchstart", bump);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [securityPin, sessionUnlocked, idleLockMinutes]);
  const formatTemp = (tempC) => {
    if (!hasValidTemp(tempC)) return "--";
    const n = Number(tempC);
    if (tempUnit === "F") return `${(n * 9 / 5 + 32).toFixed(1)}\xB0F`;
    return `${n.toFixed(1)}\xB0C`;
  };
  const currentMember = useMemo(() => {
    if (!family || family.length === 0) return null;
    return family.find((f) => f.id === selectedMemberId) || family[0] || null;
  }, [family, selectedMemberId]);
  const memberCases = useMemo(() => {
    if (!currentMember) return [];
    return cases.filter((c) => c.memberId === currentMember.id);
  }, [cases, currentMember]);
  const activeCases = useMemo(() => memberCases.filter((c) => c.status === "Active"), [memberCases]);
  const currentCase = useMemo(() => cases.find((c) => c.id === selectedCaseId) || null, [cases, selectedCaseId]);
  const memberMeds = useMemo(() => {
    if (!currentMember) return [];
    const memberCaseIds = memberCases.map((c) => c.id);
    return medicines.filter((m) => memberCaseIds.includes(m.caseId));
  }, [medicines, memberCases]);
  const generateReportText = (cId, templateType = "clinical", options = { includeTemp: true, includeMeds: true, includeNotes: true }) => {
    const c = cases.find((item) => item.id === cId);
    if (!c) return "";
    const mem = family.find((f) => f.id === c.memberId);
    const cLogs = logs.filter((l) => l.caseId === cId).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const cMeds = medicines.filter((m) => m.caseId === cId);
    const isZh = lang === "zh";
    const patient = mem ? mem.name : isZh ? "\uFF08\u672A\u547D\u540D\uFF09" : "(Unknown)";
    const relation = mem ? mem.relation : "";
    const ageStr = mem && getMemberAge(mem) != null ? isZh ? `${getMemberAge(mem)}\u6B72` : `${getMemberAge(mem)} yrs` : "";
    const symptoms = c.symptoms && c.symptoms.length ? c.symptoms.join(isZh ? "\u3001" : ", ") : isZh ? "\u7121" : "None";
    const latestTempLog = [...cLogs].reverse().find((l) => hasValidTemp(l.tempC)) || null;
    const today = (/* @__PURE__ */ new Date()).toLocaleDateString();
    if (templateType === "caregiver") {
      if (isZh) {
        return `\u3010\u8ACB\u5047 / \u5065\u5EB7\u901A\u77E5 \u2014 \u81F4\u5B78\u6821\u3011
\u65E5\u671F\uFF1A${today}

\u656C\u555F\u8005\uFF1A

\u672C\u4EBA\u4E4B${relation || "\u5B50\u5973"} ${patient}${ageStr ? "\uFF08" + ageStr + "\uFF09" : ""} \u81EA ${formatListDate(c.startDate, lang)} \u8D77\u51FA\u73FE\u4E0D\u9069\uFF08${c.title}\uFF09\u3002
\u4E3B\u8981\u75C7\u72C0\uFF1A${symptoms}
\u76EE\u524D\u72C0\u6CC1\uFF1A${c.status === "Active" ? "\u4ECD\u5728\u4F11\u990A / \u89C0\u5BDF\u4E2D" : "\u5DF2\u9010\u6F38\u5EB7\u5FA9"}
${latestTempLog ? `\u6700\u8FD1\u9AD4\u6EAB\uFF1A${formatTemp(latestTempLog.tempC)}\uFF08${new Date(latestTempLog.timestamp).toLocaleString()}\uFF09` : ""}

\u70BA\u514D\u4EA4\u53C9\u611F\u67D3\u53CA\u8B93\u5B69\u5B50\u5145\u5206\u4F11\u606F\uFF0C\u61C7\u8ACB\u6279\u51C6\u8ACB\u5047 / \u76F8\u95DC\u5B89\u6392\u3002
\u5982\u6709\u9700\u8981\u53EF\u8207\u5BB6\u9577\u806F\u7D61\u3002

\u6B64\u81F4
\u5B78\u6821\u8001\u5E2B / \u6821\u8B77
\u5BB6\u9577\u8B39\u555F
\uFF08\u7531 FamCare \u7522\u751F\uFF0C\u50C5\u4F9B\u53C3\u8003\uFF09
`;
      }
      return `[School Health / Absence Note]
Date: ${today}

Dear Teacher / School Nurse,

My ${relation || "child"}, ${patient}${ageStr ? ` (${ageStr})` : ""}, has been unwell since ${formatListDate(c.startDate, lang)} (${c.title}).
Main symptoms: ${symptoms}
Current status: ${c.status === "Active" ? "Still resting / under observation" : "Recovering"}
${latestTempLog ? `Latest temperature: ${formatTemp(latestTempLog.tempC)} (${new Date(latestTempLog.timestamp).toLocaleString()})` : ""}

Please excuse absence / allow rest as needed to support recovery and reduce spread of illness.

Thank you.
Parent / Guardian
(Generated by FamCare \u2014 for personal use only)
`;
    }
    if (templateType === "clinical") {
      let t2 = isZh ? `\u3010\u81F4\u91AB\u751F \u2014 \u75C5\u6CC1\u6458\u8981\u3011
\u65E5\u671F\uFF1A${today}

\u60A3\u8005\uFF1A${patient}\uFF08${relation}${ageStr ? "\uFF0C" + ageStr : ""}\uFF09
` : `[For Doctor \u2014 Clinical Summary]
Date: ${today}

Patient: ${patient} (${relation}${ageStr ? ", " + ageStr : ""})
`;
      if (mem && mem.allergies) t2 += isZh ? `\u904E\u654F\u53F2\uFF1A${mem.allergies}
` : `Allergies: ${mem.allergies}
`;
      if (mem && mem.medicalHistory) t2 += isZh ? `\u65E2\u5F80\u75C5\u53F2\uFF1A${mem.medicalHistory}
` : `Medical history: ${mem.medicalHistory}
`;
      if (mem && mem.bloodType && mem.bloodType !== "N/A") t2 += isZh ? `\u8840\u578B\uFF1A${mem.bloodType}
` : `Blood type: ${mem.bloodType}
`;
      t2 += isZh ? `
\u4E3B\u8A34 / \u500B\u6848\uFF1A${c.title}
\u767C\u75C5\u65E5\u671F\uFF1A${formatListDate(c.startDate, lang)}
\u72C0\u614B\uFF1A${c.status}
\u75C7\u72C0\uFF1A${symptoms}
` : `
Chief complaint / case: ${c.title}
Onset: ${formatListDate(c.startDate, lang)}
Status: ${c.status}
Symptoms: ${symptoms}
`;
      if (c.diagnosis) t2 += isZh ? `\u65E2\u6709\u8A3A\u65B7\uFF1A${c.diagnosis}
` : `Existing diagnosis: ${c.diagnosis}
`;
      if (c.doctorName) t2 += isZh ? `\u66FE\u8A3A\u91AB\u751F\uFF1A${c.doctorName}
` : `Previous clinician: ${c.doctorName}
`;
      if (options.includeNotes && c.doctorComments) t2 += isZh ? `
\u91AB\u56D1 / \u5099\u8A3B\uFF1A
${c.doctorComments}
` : `
Advice / notes:
${c.doctorComments}
`;
      if (options.includeMeds) {
        t2 += isZh ? `
\u76EE\u524D\u7528\u85E5\uFF1A
` : `
Current medicines:
`;
        if (!cMeds.length) t2 += isZh ? "\uFF08\u7121\uFF09\n" : "(None)\n";
        cMeds.forEach((m) => {
          t2 += `\u2022 ${m.name} \u2014 ${m.dosage} (${m.frequency})`;
          if (m.doseTimes && m.doseTimes.length) t2 += ` @ ${m.doseTimes.join(", ")}`;
          t2 += "\n";
        });
      }
      if (options.includeTemp) {
        t2 += isZh ? `
\u9AD4\u6EAB / \u75C7\u72C0\u6642\u9593\u8EF8\uFF1A
` : `
Temperature / symptoms timeline:
`;
        if (!cLogs.length) t2 += isZh ? "\uFF08\u7121\uFF09\n" : "(None)\n";
        cLogs.forEach((l) => {
          const sy = l.symptoms && l.symptoms.length ? l.symptoms.join(isZh ? "\u3001" : ", ") : "";
          const parts = [];
          if (hasValidTemp(l.tempC)) parts.push(formatTemp(l.tempC));
          if (sy) parts.push(sy);
          if (l.notes) parts.push(l.notes);
          t2 += `\u2022 ${new Date(l.timestamp).toLocaleString()} \u2014 ${parts.length ? parts.join(" | ") : isZh ? "\u89C0\u5BDF\u7D00\u9304" : "Check-in"}
`;
        });
      }
      t2 += isZh ? `
\uFF08FamCare \u7522\u751F\uFF0C\u50C5\u4F9B\u81E8\u5E8A\u53C3\u8003\uFF0C\u975E\u6B63\u5F0F\u75C5\u6B77\uFF09
` : `
(Generated by FamCare \u2014 for clinical reference only, not an official medical record)
`;
      return t2;
    }
    let text = isZh ? `\u3010FamCare \u5B8C\u6574\u7D00\u9304\u3011
\u7522\u751F\u65E5\u671F\uFF1A${today}
\u7BC4\u672C\uFF1A\u5176\u4ED6 / \u5B8C\u6574

` : `[FamCare Full Record]
Generated: ${today}
Template: Other / Full

`;
    text += isZh ? `\u60A3\u8005\uFF1A${patient}
\u95DC\u4FC2\uFF1A${relation}
${ageStr ? "\u5E74\u9F61\uFF1A" + ageStr + "\n" : ""}` : `Patient: ${patient}
Relation: ${relation}
${ageStr ? "Age: " + ageStr + "\n" : ""}`;
    if (mem && mem.sex) text += isZh ? `\u6027\u5225\uFF1A${mem.sex === "Female" ? "\u5973" : "\u7537"}
` : `Sex: ${mem.sex}
`;
    if (mem && mem.bloodType) text += isZh ? `\u8840\u578B\uFF1A${mem.bloodType}
` : `Blood type: ${mem.bloodType}
`;
    if (mem && mem.allergies) text += isZh ? `\u904E\u654F\uFF1A${mem.allergies}
` : `Allergies: ${mem.allergies}
`;
    if (mem && mem.medicalHistory) text += isZh ? `\u75C5\u53F2\uFF1A${mem.medicalHistory}
` : `History: ${mem.medicalHistory}
`;
    text += isZh ? `
\u2014\u2014 \u500B\u6848 \u2014\u2014
\u540D\u7A31\uFF1A${c.title}
\u767C\u75C5\uFF1A${formatListDate(c.startDate, lang)}
\u72C0\u614B\uFF1A${c.status}
\u75C7\u72C0\uFF1A${symptoms}
` : `
\u2014\u2014 Case \u2014\u2014
Title: ${c.title}
Onset: ${formatListDate(c.startDate, lang)}
Status: ${c.status}
Symptoms: ${symptoms}
`;
    if (c.diagnosis) text += isZh ? `\u8A3A\u65B7\uFF1A${c.diagnosis}
` : `Diagnosis: ${c.diagnosis}
`;
    if (c.doctorName) text += isZh ? `\u91AB\u751F\uFF1A${c.doctorName}
` : `Doctor: ${c.doctorName}
`;
    if (c.remarks) text += isZh ? `\u5099\u8A3B\uFF1A${c.remarks}
` : `Remarks: ${c.remarks}
`;
    if (options.includeNotes && c.doctorComments) text += isZh ? `
\u91AB\u56D1\uFF1A
${c.doctorComments}
` : `
Doctor advice:
${c.doctorComments}
`;
    if (options.includeMeds) {
      text += isZh ? `
\u2014\u2014 \u85E5\u7269 \u2014\u2014
` : `
\u2014\u2014 Medicines \u2014\u2014
`;
      if (!cMeds.length) text += isZh ? "\uFF08\u7121\uFF09\n" : "(None)\n";
      cMeds.forEach((m) => {
        text += `\u2022 ${m.name} | ${m.dosage} | ${m.frequency}`;
        if (m.doseTimes && m.doseTimes.length) text += ` | ${m.doseTimes.join(", ")}`;
        if (m.notes) text += ` | ${m.notes}`;
        text += "\n";
      });
    }
    if (options.includeTemp) {
      text += isZh ? `
\u2014\u2014 \u9AD4\u6EAB\u6642\u9593\u8EF8 \u2014\u2014
` : `
\u2014\u2014 Vitals timeline \u2014\u2014
`;
      if (!cLogs.length) text += isZh ? "\uFF08\u7121\uFF09\n" : "(None)\n";
      cLogs.forEach((l) => {
        const sy = l.symptoms && l.symptoms.length ? l.symptoms.join(isZh ? "\u3001" : ", ") : "";
        const parts = [];
        if (hasValidTemp(l.tempC)) parts.push(formatTemp(l.tempC));
        if (sy) parts.push(sy);
        if (l.notes) parts.push(l.notes);
        text += `\u2022 ${new Date(l.timestamp).toLocaleString()} | ${parts.length ? parts.join(" | ") : isZh ? "\u89C0\u5BDF\u7D00\u9304" : "Check-in"}
`;
      });
    }
    text += isZh ? `
\uFF08FamCare \u500B\u4EBA\u7D00\u9304\uFF0C\u975E\u6B63\u5F0F\u91AB\u7642\u6587\u4EF6\uFF09
` : `
(FamCare personal record \u2014 not an official medical document)
`;
    return text;
  };
  const runEncryptedExport = async (passphrase) => {
    let careGoalsExport = {};
    try {
      const g = await idbGet("fam_health_care_goals");
      if (g && typeof g === "object") careGoalsExport = g;
    } catch (_) {}
    const fullData = {
      app: "FamCare Tracker",
      version: APP_VERSION,
      family,
      cases,
      logs,
      medicines,
      babyEvents,
      vaccines,
      moods,
      careGoals: careGoalsExport,
      exportDate: (/* @__PURE__ */ new Date()).toISOString(),
      encrypted: true
    };
    const scrubbed = window.FamCareCrypto
      ? window.FamCareCrypto.scrubExportObject(fullData)
      : fullData;
    delete scrubbed.securityPin;
    delete scrubbed.pin;
    let payload = scrubbed;
    let filename = `famcare_backup_${getLocalDateString()}.json`;
    if (window.FamCareCrypto) {
      payload = await window.FamCareCrypto.encryptJsonForExport(scrubbed, passphrase);
      filename = `famcare_backup_${getLocalDateString()}.famcare`;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  const handleProtectedExport = () => {
    executeWithPinProtection(() => {
      setPassphraseModal({
        mode: "export",
        title: lang === "zh" ? "設定備份加密密碼" : "Set backup encryption passphrase",
        message: lang === "zh"
          ? "請設定至少 8 個字元的密碼並妥善保存。密碼遺失將無法解密此備份。PIN 與金鑰不會寫入檔案。"
          : "Choose a passphrase of at least 8 characters and store it safely. If you lose it, this backup cannot be decrypted. PIN and keys are never written to the file.",
        confirmLabel: lang === "zh" ? "加密並下載" : "Encrypt & download",
        minLength: 8,
        onConfirm: async (passphrase) => {
          await runEncryptedExport(passphrase);
          setPassphraseModal(null);
          setDialogConfig({
            title: lang === "zh" ? "匯出成功" : "Export Successful",
            message: lang === "zh" ? "已匯出加密備份。請保存您的加密密碼。" : "Encrypted backup downloaded. Keep your passphrase safe.",
            type: "success"
          });
        }
      });
    });
  };
  const handleProtectedImport = (event) => {
    const inputEl = event.target;
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    inputEl.value = "";
    executeWithPinProtection(() => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          let imported = JSON.parse(e.target.result);
          const finishImport = async (data) => {
            if (data && (data.securityPin || data.pin || data.fam_health_pin)) {
              delete data.securityPin;
              delete data.pin;
              delete data.fam_health_pin;
            }
            await applyImportedBackup(data, { fromOnboarding: false });
          };
          if (window.FamCareCrypto && window.FamCareCrypto.isEncryptedExport(imported)) {
            setPassphraseModal({
              mode: "import",
              title: lang === "zh" ? "輸入備份加密密碼" : "Enter backup passphrase",
              message: lang === "zh" ? "此檔案已加密，請輸入匯出時設定的密碼。" : "This file is encrypted. Enter the passphrase used when exporting.",
              confirmLabel: lang === "zh" ? "解密並匯入" : "Decrypt & import",
              minLength: 1,
              onConfirm: async (passphrase) => {
                const data = await window.FamCareCrypto.decryptJsonFromExport(imported, passphrase);
                setPassphraseModal(null);
                await finishImport(data);
              }
            });
            return;
          }
          await finishImport(imported);
        } catch (e2) {
          setDialogConfig({
            title: lang === "zh" ? "匯入失敗" : "Import Failed",
            message: lang === "zh"
              ? "備份無效、密碼錯誤，或檔案已損毀。"
              : "Invalid backup, wrong passphrase, or damaged file.",
            type: "error"
          });
        }
      };
      reader.readAsText(file);
    });
  };
  const applyImportedBackup = async (imported, { fromOnboarding = false } = {}) => {
    if (!(imported && Array.isArray(imported.family) && Array.isArray(imported.cases) && Array.isArray(imported.logs))) {
      setDialogConfig({
        title: lang === "zh" ? "導入失敗" : "Import Failed",
        message: lang === "zh" ? "備份檔案格式無效。" : "Invalid backup file format.",
        type: "error"
      });
      return false;
    }
    const normFamily = imported.family.map((m) => {
      const dob = m.dob || "";
      const ageFromDob = calcAgeFromDob(dob);
      return {
        ...m,
        dob,
        age: ageFromDob != null ? ageFromDob : m.age,
        avatarEmoji: m.avatarEmoji || "\u{1F9D1}",
        avatarBg: m.avatarBg || "bg-sakura-500"
      };
    });
    const normCases = imported.cases.map((c) => ({
      ...c,
      visits: Array.isArray(c.visits) ? c.visits : [],
      symptoms: Array.isArray(c.symptoms) ? c.symptoms : []
    }));
    const normLogs = imported.logs.map((l) => ({
      ...l,
      symptoms: Array.isArray(l.symptoms) ? l.symptoms : []
    }));
    const normMeds = Array.isArray(imported.medicines) ? imported.medicines.map((m) => ensureMedOutcomes({
      ...m,
      doseTimes: Array.isArray(m.doseTimes) ? m.doseTimes : m.doseTimesStr ? String(m.doseTimesStr).split(",").map((s) => s.trim()).filter(Boolean) : []
    })) : [];
    const normBaby = Array.isArray(imported.babyEvents) ? imported.babyEvents : [];
    const normVaccines = Array.isArray(imported.vaccines) ? imported.vaccines : [];
    const normMoods = Array.isArray(imported.moods) ? imported.moods : [];
    const normCareGoals = imported.careGoals && typeof imported.careGoals === "object" && !Array.isArray(imported.careGoals)
      ? imported.careGoals
      : {};
    const firstMemId = normFamily[0] && normFamily[0].id || "";
    setFamily(normFamily);
    setCases(normCases);
    setLogs(normLogs);
    setMedicines(normMeds);
    setBabyEvents(normBaby);
    setVaccines(normVaccines);
    setMoods(normMoods);
    setSelectedMemberId(firstMemId);
    setSelectedCaseId(null);
    setSessionUnlocked(true);
    try {
      await Promise.all([
        idbSet("fam_health_family", normFamily),
        idbSet("fam_health_cases", normCases),
        idbSet("fam_health_logs", normLogs),
        idbSet("fam_health_meds", normMeds),
        idbSet("fam_health_baby_events", normBaby),
        idbSet("fam_health_vaccines", normVaccines),
        idbSet("fam_health_moods", normMoods),
        idbSet("fam_health_care_goals", normCareGoals),
        idbSet("fam_health_selected_mem", firstMemId),
        idbSet("fam_health_onboarded", true),
        idbSet("fam_health_last_onboard_ver", APP_VERSION)
      ]);
    } catch (_) {}
    setShowOnboarding(false);
    setDialogConfig({
      title: lang === "zh" ? "資料還原成功" : "Restore Successful",
      message: lang === "zh" ? "資料已成功還原！按下「確認」後頁面將會自動重新載入以完成更新。" : "Data restored successfully! The page will now refresh to apply changes.",
      type: "success",
      onConfirm: () => {
        window.location.reload();
      }
    });
    return true;
  };

  const handleOnboardingImport = (event) => {
    const inputEl = event && event.target;
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    if (inputEl) inputEl.value = "";
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        await applyImportedBackup(imported, { fromOnboarding: true });
      } catch (err) {
        setDialogConfig({ title: "Error", message: "Invalid backup file.", type: "error" });
      }
    };
    reader.readAsText(file);
  };

  const openOnboardingFilePicker = () => {
    try {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.style.display = "none";
      input.onchange = (ev) => {
        handleOnboardingImport(ev);
        try { document.body.removeChild(input); } catch (_) {}
      };
      document.body.appendChild(input);
      input.click();
    } catch (err) {
      showToast(lang === "zh" ? "無法開啟檔案選擇器" : "Could not open file picker");
    }
  };

  const fullResetApp = (showMessage = true) => {
    const clearStorage = async () => {
      try {
        if (window.FamCareCrypto) window.FamCareCrypto.lockDataKey();
      } catch (_) {}
      try {
        await idbClearAll();
      } catch (e) {
        console.warn("IDB clear error", e);
      }
      try {
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("fam_health_")) keysToRemove.push(k);
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
        [
          "fam_health_family",
          "fam_health_cases",
          "fam_health_logs",
          "fam_health_meds",
          "fam_health_baby_events",
          "fam_health_pin",
          "fam_health_autobackup",
          "fam_health_selected_mem",
          "fam_health_temp_unit",
          "fam_health_lang",
          "fam_health_version",
          "fam_health_onboarded",
          "fam_health_last_onboard_ver",
          "fam_health_autocheck",
          "fam_health_last_migrated"
        ].forEach((k) => {
          try {
            localStorage.removeItem(k);
          } catch (e) {
          }
        });
      } catch (e) {
        console.warn("localStorage clear error", e);
      }
    };
    setFamily([]);
    setCases([]);
    setLogs([]);
    setMedicines([]);
    setBabyEvents([]);
    setSecurityPin("");
    setAutoBackupEnabled(false);
    setSelectedMemberId("");
    setSelectedCaseId(null);
    const runClearAndReload = async () => {
      await clearStorage();
      window.location.reload();
    };
    if (showMessage) {
      setDialogConfig({
        title: lang === "zh" ? "\u8CC7\u6599\u5DF2\u5168\u6578\u6E05\u9664" : "All Data Erased",
        message: lang === "zh" ? "\u6240\u6709\u5BB6\u5EAD\u6210\u54E1\u3001\u75C5\u60C5\u7D00\u9304\u3001PIN \u53CA\u8A2D\u5B9A\u5DF2\u5B8C\u5168\u6E05\u9664\u3002\u9801\u9762\u5373\u5C07\u91CD\u65B0\u8F09\u5165\u3002" : "All family members, records, PIN and settings have been cleared. The app will now reload.",
        type: "info",
        onConfirm: () => {
          runClearAndReload();
        }
      });
      clearStorage();
    } else {
      runClearAndReload();
    }
  };
  const handleProtectedReset = () => {
    executeWithPinProtection(() => {
      fullResetApp(true);
    });
  };
  const dueMedCount = useMemo(() => {
    const today = getLocalDateString();
    const activeCaseIds = new Set(cases.filter((c) => c && c.status === "Active").map((c) => c.id));
    let n = 0;
    medicines.forEach((m) => {
      if (!m || m.archived) return;
      if (!activeCaseIds.has(m.caseId)) return;
      n += getTodayDoseSlots(m, today).filter((s) => s.status === "pending").length;
    });
    return n;
  }, [medicines, cases]);
  const activeCaseCount = useMemo(() => cases.filter((c) => c.status === "Active").length, [cases]);
  if (!dbReady) {
    return /* @__PURE__ */ React.createElement("div", { className: "min-h-screen bg-[#FAF5EB] flex items-center justify-center" },
      /* @__PURE__ */ React.createElement("div", { className: "text-center space-y-3 flex flex-col items-center" },
        /* @__PURE__ */ React.createElement(AppLogo, { className: "w-16 h-16 rounded-2xl shadow-md mx-auto" }),
        /* @__PURE__ */ React.createElement("svg", { className: "m3-spinner", viewBox: "25 25 50 50", "aria-label": "Loading" },
          /* @__PURE__ */ React.createElement("circle", { cx: "50", cy: "50", r: "20", fill: "none", strokeWidth: "4" })
        ),
        /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146]" }, "FamCare")
      )
    );
  }
  if (securityPin && !sessionUnlocked) {
    return /* @__PURE__ */ React.createElement(
      LoginScreen,
      {
        correctPin: securityPin,
        lang,
        t,
        onSuccess: async (plainPin) => {
          try {
            if (!window.FamCareCrypto) {
              for (const k of ["fam_health_family", "fam_health_cases", "fam_health_logs", "fam_health_meds", "fam_health_baby_events"]) {
                const raw = await idbGetRaw(k);
                if (raw && typeof raw === "object" && raw.__famcare_enc) {
                  throw new Error("CRYPTO_UNAVAILABLE");
                }
              }
            }
            if (window.FamCareCrypto && plainPin) {
              const wrap = await idbGetRaw("fam_health_dek");
              // Detect existing encrypted envelopes so we never mint a fresh DEK over them
              let hasEncrypted = false;
              try {
                for (const k of ["fam_health_family", "fam_health_cases", "fam_health_logs", "fam_health_meds", "fam_health_baby_events"]) {
                  const raw = await idbGetRaw(k);
                  if (window.FamCareCrypto.isIdbEnvelope(raw)) { hasEncrypted = true; break; }
                }
              } catch (_) {}
              if (!wrap && hasEncrypted) {
                console.error("FamCare: encrypted data present but DEK wrap missing — refusing to create a new key (would lose data)");
                throw new Error("DEK_MISSING");
              }
              const unlockedWrap = await window.FamCareCrypto.unlockDataKeyFromPin(plainPin, wrap || null);
              // migrate plaintext PIN → hash once
              if (typeof securityPin === "string" && securityPin.length > 0) {
                const hashed = await window.FamCareCrypto.hashPin(plainPin);
                setSecurityPin(hashed);
                await idbSetRaw("fam_health_pin", hashed);
                if (!wrap && unlockedWrap) {
                  await idbSetRaw("fam_health_dek", unlockedWrap);
                }
                // Only re-encrypt when we have a working key and (ideally) just migrated
                try { await reencryptAllSensitiveIdb(); } catch (re) { console.warn("reencrypt", re); }
              } else if (!wrap && unlockedWrap) {
                // First-time DEK for already-hashed PIN with plaintext data
                await idbSetRaw("fam_health_dek", unlockedWrap);
                try { await reencryptAllSensitiveIdb(); } catch (re) { console.warn("reencrypt", re); }
              }
            }
            // Always load sensitive collections after unlock
            const [fam, cas, lg, med, babyEv, vax, moodList, savedMemId] = await Promise.all([
              idbGet("fam_health_family"),
              idbGet("fam_health_cases"),
              idbGet("fam_health_logs"),
              idbGet("fam_health_meds"),
              idbGet("fam_health_baby_events"),
              idbGet("fam_health_vaccines"),
              idbGet("fam_health_moods"),
              idbGet("fam_health_selected_mem")
            ]);
            if (Array.isArray(fam)) {
              setFamily(fam);
              if (savedMemId && fam.some((f) => f.id === savedMemId)) setSelectedMemberId(savedMemId);
              else if (fam.length) setSelectedMemberId(fam[0].id);
            }
            if (Array.isArray(cas)) setCases(cas);
            if (Array.isArray(lg)) setLogs(lg);
            if (Array.isArray(med)) setMedicines(med.map((m) => ensureMedOutcomes(m)));
            if (Array.isArray(babyEv)) setBabyEvents(babyEv);
            if (Array.isArray(vax)) setVaccines(vax);
            if (Array.isArray(moodList)) setMoods(moodList);
            setSessionUnlocked(true);
            setDataHydrated(true);
          } catch (e) {
            console.warn("unlock", e);
            setSessionUnlocked(false);
            setDataHydrated(false);
            setDialogConfig({
              title: lang === "zh" ? "無法解鎖本機加密資料" : "Unable to unlock encrypted data",
              message: lang === "zh" ? "解密本機資料失敗，已鎖定寫入以保護現有記錄。請重試 PIN 碼或從備份還原。" : "Failed to decrypt local storage. Writing was paused to protect your existing records. Please retry your PIN or restore from backup.",
              type: "error"
            });
          }
        },
        onForgot: () => setShowForgotConfirm(true),
        showForgotConfirm,
        onCancelForgot: () => setShowForgotConfirm(false),
        onConfirmReset: () => {
          setShowForgotConfirm(false);
          fullResetApp(false);
          setSessionUnlocked(true);
        }
      }
    );
  }
  const showMemberSelector = false;
  const hasChildcareNav = (family || []).length > 0;
  const openChildcareFromNav = () => {
    const target = family.find((m) => m.id === (dashboardFocus || selectedMemberId)) || (family || []).find((m) => {
      const age = typeof getMemberAge === "function" ? getMemberAge(m) : m && m.age;
      return age != null && Number(age) < 19;
    }) || (family || [])[0];
    if (!target) return;
    setSelectedMemberId(target.id);
    setDashboardFocus(target.id);
    setSelectedCaseId(null);
    setShowBabyCare(true);
    setBabyCareMemberId(target.id);
    setActiveTab("dashboard");
  };
  const navItems = [
    { id: "dashboard", icon: "Home", label: t.dashboard || t.today || "Today" },
    { id: "cases", icon: "Users", label: t.cases || t.family || "Family", badge: (dueMedCount || 0) > 0 ? (dueMedCount || 0) : 0, badgeKind: (dueMedCount || 0) > 0 ? "due" : null }
  ];
  // Records tab removed (R5). Medication history lives under Family / member detail; backup under Settings → Data.
  // reminders tab id still used internally when deep-linking from PriorityCard "see all meds".
  const handleNavClick = (id) => {
    if (id === "childcare") { openChildcareFromNav(); return; }
    setActiveTab(id);
    setSelectedCaseId(null);
    setShowBabyCare(false);
    setBabyCareMemberId(null);
    if (id === "dashboard") setDashboardFocus(null);
  };
  const isNavActive = (id) => (id === "childcare" ? showBabyCare : activeTab === id && !selectedCaseId && !showBabyCare);
  const showRightRail = !showBabyCare && activeTab !== "config";
    const installBannerEl = showInstallBanner && !showOnboarding && canShowInstallPrompt() && installStatus !== "installed" ? /* @__PURE__ */ React.createElement("div", {
    className: "mx-3 mb-2 rounded-2xl border border-[#EADBC6] bg-white p-3 shadow-sm",
    role: "region",
    "aria-label": lang === "zh" ? "安裝提示" : "Install prompt"
  },
    /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#2C241E]" },
      lang === "zh" ? "將 FamCare 加到主畫面？" : "Add FamCare to your home screen?"),
    /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-1 leading-relaxed" },
      lang === "zh" ? "方便離線開啟，資料仍然只存在本機。" : "Open offline more easily. Data still stays on this device."),
    /* @__PURE__ */ React.createElement("div", { className: "mt-2 flex flex-wrap gap-2" },
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        className: "fc-large-action fc-btn-primary",
        onClick: async () => {
          if (deferredInstall && deferredInstall.prompt) {
            try {
              deferredInstall.prompt();
              const choice = await deferredInstall.userChoice;
              setDeferredInstall(null);
              if (choice && choice.outcome === "accepted") setInstallStatus("installed");
              else dismissInstallPrompt();
            } catch (_) { setShowInstallGuide(true); }
          } else {
            setShowInstallGuide(true);
          }
        }
      }, lang === "zh" ? "安裝" : "Install"),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        className: "fc-large-action bg-white border border-slate-200 text-slate-700",
        onClick: dismissInstallPrompt
      }, lang === "zh" ? "唔好住" : "Not now")
    )
  ) : null;

  const offlineStripEl = !isOnline ? /* @__PURE__ */ React.createElement("div", {
    className: "fc-offline-strip",
    role: "status",
    "aria-live": "polite",
    "aria-label": lang === "zh" ? "離線狀態" : "Offline status"
  },
    /* @__PURE__ */ React.createElement(Icon, { name: "WifiOff", className: "fc-offline-icon w-5 h-5", "aria-hidden": true }),
    /* @__PURE__ */ React.createElement("span", null,
      lang === "zh"
        ? ("離線 — " + (pendingLocalChanges || 0) + " 個變更已儲存喺本機")
        : ("Offline — " + (pendingLocalChanges || 0) + " changes saved on this device")
    )
  ) : null;

  return /* @__PURE__ */ React.createElement("div", { className: "m3-shell" },
  offlineStripEl,
  installBannerEl,
  /* 1. Desktop Harmonized M3 Navigation Drawer (1280px+) */
  /* @__PURE__ */ React.createElement("aside", { className: "m3-nav-drawer", "aria-label": "Main navigation" },
    /* @__PURE__ */ React.createElement("div", { className: "space-y-5" },
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3 px-2" },
        /* @__PURE__ */ React.createElement(AppLogo, { className: "w-9 h-9 rounded-2xl" }),
        /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
          /* @__PURE__ */ React.createElement("p", { className: "text-base font-extrabold tracking-tight text-[#3B3146] leading-none" }, "FamCare"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#6B5E55] mt-1 font-medium" }, t.appSub || (lang === "zh" ? "一家人嘅健康小助手" : "Your family's health helper"))
        )
      ),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setIsQuickLogOpen(true),
        className: "w-full py-2.5 px-4 rounded-2xl fc-btn-primary text-xs font-extrabold flex items-center justify-center gap-2 transition shadow-sm"
      }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }), lang === "zh" ? "快速記錄" : "Quick Log"),
      /* @__PURE__ */ React.createElement("div", { className: "space-y-1" },
        /* @__PURE__ */ React.createElement("p", { className: "px-3 text-[10px] font-bold uppercase tracking-wider text-[#5E526A] mb-1.5" }, lang === "zh" ? "一般" : "General"),
        navItems.filter((i) => i.id !== "config").map((item) => /* @__PURE__ */ React.createElement("button", {
          key: item.id,
          type: "button",
          onClick: () => handleNavClick(item.id),
          className: `m3-drawer-item ${isNavActive(item.id) ? "is-active" : ""}`
        },
          /* @__PURE__ */ React.createElement(Icon, { name: item.icon, className: "w-4 h-4 shrink-0" }),
          /* @__PURE__ */ React.createElement("span", { className: "truncate" }, item.label),
          item.badge > 0 && /* @__PURE__ */ React.createElement("span", { className: "m3-drawer-badge", "aria-label": item.badgeKind === "due" ? (lang === "zh" ? "待服 " + item.badge + " 劑" : item.badge + " doses due") : (lang === "zh" ? "進行中個案 " + item.badge : item.badge + " active cases"), title: item.badgeKind === "due" ? (lang === "zh" ? "待服劑量" : "Doses due") : (lang === "zh" ? "進行中個案" : "Active cases") }, item.badge)
        ))
      ),
      /* @__PURE__ */ React.createElement("div", { className: "space-y-1" },
        /* @__PURE__ */ React.createElement("p", { className: "px-3 text-[10px] font-bold uppercase tracking-wider text-[#5E526A] mb-1.5" }, lang === "zh" ? "工具" : "Tools"),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => handleNavClick("config"),
          className: `m3-drawer-item ${isNavActive("config") ? "is-active" : ""}`
        },
          /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-4 h-4 shrink-0" }),
          /* @__PURE__ */ React.createElement("span", null, t.settings)
        )
      )
    ),
    /* @__PURE__ */ React.createElement("div", { className: "space-y-2 pt-3 border-t border-[rgba(59,49,70,0.11)]" },
      /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-1.5" },
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => setLang(lang === "en" ? "zh" : "en"),
          className: "py-1.5 rounded-full bg-white/80 hover:bg-white text-[#3B3146] border border-[#D5C6E0] text-[11px] font-bold transition"
        }, lang === "en" ? "EN / 中" : "中 / EN"),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => setTempUnit(tempUnit === "C" ? "F" : "C"),
          className: "py-1.5 rounded-full bg-white/80 hover:bg-white text-[#3B3146] border border-[#D5C6E0] text-[11px] font-bold transition"
        }, "°" + tempUnit)
      ),
      securityPin && /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: lockSession,
        className: "m3-drawer-item text-xs"
      }, /* @__PURE__ */ React.createElement(Icon, { name: "Lock", className: "w-4 h-4" }), lang === "zh" ? "鎖定螢幕" : "Lock App")
    )
  ),

  /* 2. Tablet M3 Navigation Rail (768px - 1279px) */
  /* @__PURE__ */ React.createElement("aside", { className: "m3-nav-rail", "aria-label": "Navigation rail" },
    /* @__PURE__ */ React.createElement("div", { className: "flex flex-col items-center gap-2 w-full" },
      /* @__PURE__ */ React.createElement(AppLogo, { className: "w-9 h-9 rounded-2xl mb-1" }),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setIsQuickLogOpen(true),
        title: lang === "zh" ? "快速記錄" : "Quick Log",
        className: "w-12 h-12 rounded-2xl fc-btn-primary flex items-center justify-center shadow-sm transition mb-1"
      }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-5 h-5" })),
      navItems.map((item) => /* @__PURE__ */ React.createElement("button", {
        key: item.id,
        type: "button",
        onClick: () => handleNavClick(item.id),
        className: `m3-nav-item w-full ${isNavActive(item.id) ? "is-active" : ""}`
      },
        /* @__PURE__ */ React.createElement("span", { className: "m3-nav-pill" },
          /* @__PURE__ */ React.createElement(Icon, { name: item.icon, className: "w-5 h-5" }),
          item.badge > 0 && /* @__PURE__ */ React.createElement("span", { className: "absolute -top-1 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8B6914] text-white text-[9px] font-bold flex items-center justify-center", "aria-label": item.badgeKind === "due" ? (lang === "zh" ? "待服 " + item.badge + " 劑" : item.badge + " doses due") : (lang === "zh" ? "進行中個案 " + item.badge : item.badge + " active cases"), title: item.badgeKind === "due" ? (lang === "zh" ? "待服劑量" : "Doses due") : (lang === "zh" ? "進行中個案" : "Active cases") }, item.badge)
        ),
        /* @__PURE__ */ React.createElement("span", { className: "truncate max-w-full" }, item.label)
      ))
    ),
    /* @__PURE__ */ React.createElement("div", { className: "flex flex-col items-center gap-1.5 w-full" },
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setLang(lang === "en" ? "zh" : "en"),
        className: "w-12 py-1 rounded-full bg-white text-[#3B3146] text-[10px] font-bold border border-[#D5C6E0]"
      }, lang === "en" ? "EN" : "中"),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setTempUnit(tempUnit === "C" ? "F" : "C"),
        className: "w-12 py-1 rounded-full bg-white text-[#3B3146] text-[10px] font-bold border border-[#D5C6E0]"
      }, "°" + tempUnit)
    )
  ),

  /* 3. Main Content + Right Calendar Rail Wrapper */
  /* @__PURE__ */ React.createElement("div", { className: "m3-main-wrap" },
    /* Mobile Compact Top App Bar */
    /* @__PURE__ */ React.createElement("header", { className: "app-header md:hidden" },
      /* @__PURE__ */ React.createElement("div", { className: "px-4 py-2.5 flex items-center justify-between gap-2" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2.5 min-w-0" },
          /* @__PURE__ */ React.createElement(AppLogo, { className: "w-8 h-8 rounded-xl" }),
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
            /* @__PURE__ */ React.createElement("h1", { className: "font-extrabold text-base leading-tight text-[#3B3146]" }, t.appTitle),
            /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#6B5E55] font-medium leading-tight truncate" }, t.appSub)
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
          /* polish.6: day/night theme toggle — ≥44px (elder ≥60px via CSS) */
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            onClick: toggleColorScheme,
            "aria-label": colorScheme === "dark"
              ? (lang === "zh" ? "切換至日間模式" : "Switch to light mode")
              : (lang === "zh" ? "切換至夜間模式" : "Switch to dark mode"),
            title: colorScheme === "dark"
              ? (lang === "zh" ? "日間" : "Light")
              : (lang === "zh" ? "夜間" : "Dark"),
            className: "m3-icon-btn is-tonal m3-theme-toggle !min-w-[44px] !min-h-[44px] !w-11 !h-11"
          }, /* @__PURE__ */ React.createElement(Icon, { name: colorScheme === "dark" ? "Sun" : "Moon", className: "w-5 h-5" })),
          /* Lang / temp kept compact; primary theme + settings stay large */
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            onClick: () => setLang(lang === "en" ? "zh" : "en"),
            "aria-label": "Language",
            className: "h-8 min-w-[36px] px-2 rounded-full bg-[#E7F2EC] text-[#3B3146] text-[11px] font-bold"
          }, lang === "en" ? "EN" : "中"),
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            onClick: () => setTempUnit(tempUnit === "C" ? "F" : "C"),
            "aria-label": "Temperature unit",
            className: "h-8 min-w-[36px] px-2 rounded-full bg-[#EFE7F5] text-[#3B3146] text-[11px] font-bold"
          }, "°" + tempUnit),
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            onClick: () => handleNavClick("config"),
            "aria-label": lang === "zh" ? "設定" : "Settings",
            title: lang === "zh" ? "設定" : "Settings",
            className: "m3-icon-btn is-tonal !min-w-[44px] !min-h-[44px] !w-11 !h-11"
          }, /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-5 h-5" }),
            uiMode === "elder" ? /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-bold ml-0.5" }, lang === "zh" ? "設定" : "Set") : null
          )
        )
      )
    ), showBabyQuickLog && window.FamCareBabyQuickLog && window.FamCareBabyQuickLog.BabyQuickLogSheet && React.createElement(window.FamCareBabyQuickLog.BabyQuickLogSheet, {
    open: showBabyQuickLog,
    onClose: () => setShowBabyQuickLog(false),
    member: (family || []).find((m) => m.id === babyQuickMemberId) || null,
    babyEvents,
    lang,
    Icon,
    onSave: (ev) => {
      if (!ev) return;
      setBabyEvents((prev) => [ev, ...(prev || [])]);
      if (!isOnline) setPendingLocalChanges((n) => n + 1);
      showToast(lang === "zh" ? "已記錄嬰兒護理" : "Baby care logged");
      try {
        if (localStorage.getItem("fam_first_successful_log") !== "1") {
          localStorage.setItem("fam_first_successful_log", "1");
          setFirstSuccessfulLog(true);
        }
      } catch (_) {}
    }
  }), showEmergency && window.FamCareEmergency && window.FamCareEmergency.EmergencyResourcesPanel && /* @__PURE__ */ React.createElement(window.FamCareEmergency.EmergencyResourcesPanel, {
    lang,
    onClose: () => setShowEmergency(false),
    Icon
  }), showInstallGuide && /* @__PURE__ */ React.createElement("div", {
    className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9000] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop",
    onClick: dismissInstallPrompt
  }, /* @__PURE__ */ React.createElement("div", {
    className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet p-5 space-y-4",
    onClick: (e) => e.stopPropagation()
  }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-3" }, /* @__PURE__ */ React.createElement("img", {
    src: "./icon/icon-192.png",
    alt: "FamCare",
    className: "w-12 h-12 rounded-xl shadow-sm shrink-0 object-cover"
  }), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, lang === "zh" ? "安裝 FamCare 至主畫面" : "Install FamCare on your home screen"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5 leading-snug" }, lang === "zh" ? "安裝後可像一般應用一樣離線開啟，並在書籤／主畫面顯示愛心圖示。" : "After install you can open it offline like a normal app, with the care icon on your home screen and bookmarks."))), /* @__PURE__ */ React.createElement("div", { className: "space-y-2.5 text-[12px] text-slate-700 leading-relaxed" }, /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-slate-800" }, lang === "zh" ? "iPhone / iPad（Safari）" : "iPhone / iPad (Safari)"), /* @__PURE__ */ React.createElement("ol", { className: "list-decimal pl-4 space-y-1 text-slate-600" }, /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "點底部（或頂部）的「分享」按鈕 □↑" : "Tap the Share button □↑ at the bottom (or top)"), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "向下滑動選單，選擇「加入主畫面」" : "Scroll the menu and choose Add to Home Screen"), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "確認名稱後按「加入」" : "Confirm the name, then tap Add")), /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-slate-800 pt-1" }, lang === "zh" ? "Android（Chrome 等）" : "Android (Chrome and similar)"), /* @__PURE__ */ React.createElement("ol", { className: "list-decimal pl-4 space-y-1 text-slate-600" }, /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "點瀏覽器右上角「⋮」選單" : "Tap the browser menu ⋮"), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "選擇「安裝應用程式」或「加到主畫面」" : "Choose Install app or Add to Home screen"), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "依畫面提示完成安裝" : "Follow the on-screen prompts to finish")), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 bg-[#FAF5EB] border border-[#D5C6E0] rounded-xl px-3 py-2" }, lang === "zh" ? "提示：必須以 https 或本機伺服器開啟；純 file:// 檔案模式通常無法安裝。" : "Note: Open via https (or a local server). Opening as a raw file:// page usually cannot install.")), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-1" }, deferredInstall ? /* @__PURE__ */ React.createElement("button", {
    type: "button",
    className: "flex-1 min-h-[44px] rounded-xl bg-[#D5C6E0] text-white text-xs font-semibold",
    onClick: async () => {
      try {
        deferredInstall.prompt();
        const choice = await deferredInstall.userChoice;
        if (choice && choice.outcome === "accepted") {
          setInstallStatus("installed");
          setShowInstallGuide(false);
          showToast(lang === "zh" ? "已開始安裝" : "Install started");
        }
      } catch (e) {}
      setDeferredInstall(null);
    }
  }, lang === "zh" ? "使用系統安裝提示" : "Use system install prompt") : null, /* @__PURE__ */ React.createElement("button", {
    type: "button",
    className: "flex-1 min-h-[44px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white",
    onClick: () => setShowInstallGuide(false)
  }, lang === "zh" ? "知道了" : "Got it")))),
toastMessage && /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "toast-undo",
      role: "status",
      "aria-live": "polite"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "CheckCircle2", className: "w-4 h-4 text-sakura-500 shrink-0" }),
    /* @__PURE__ */ React.createElement("span", { className: "leading-snug flex-1" }, toastMessage),
    toastUndo && toastUndo.onUndo ? /* @__PURE__ */ React.createElement("button", {
      type: "button",
      onClick: () => {
        try { toastUndo.onUndo(); } catch (_) {}
        setToastMessage(null);
        setToastUndo(null);
        if (toastTimerRef.current) { clearTimeout(toastTimerRef.current); toastTimerRef.current = null; }
      }
    }, lang === "zh" ? "復原" : "Undo") : null
  ), previewImage && /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-950/90 z-[70] flex items-center justify-center p-4", onClick: () => setPreviewImage(null) }, /* @__PURE__ */ React.createElement("div", { className: "relative max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl" }, /* @__PURE__ */ React.createElement("img", { src: previewImage, alt: "Enlarged medical document", className: "max-w-full max-h-[85vh] object-contain rounded-xl" }), /* @__PURE__ */ React.createElement("button", { onClick: () => setPreviewImage(null), className: "absolute top-3 right-3 bg-slate-900/80 text-white p-2 rounded-full hover:bg-slate-800" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" })))), /* @__PURE__ */ React.createElement("div", { className: `m3-workspace ${showRightRail ? "has-right-rail" : ""}` }, /* @__PURE__ */ React.createElement("main", { className: "m3-center-pane" }, !showBabyCare && activeTab === "dashboard" && showDashboardTip && /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl border border-sakura-200 bg-gradient-to-r from-sakura-50 via-white to-sakura-50/70 p-3.5 flex items-start gap-3 shadow-sm mb-4" }, /* @__PURE__ */ React.createElement("div", { className: "w-10 h-10 rounded-xl bg-sakura-100 text-sakura-600 flex items-center justify-center shrink-0 text-lg" }, "\u{1F4A1}"), /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-800" }, lang === "zh" ? "\u4F7F\u7528\u63D0\u793A\u8207\u5C0E\u89BD" : "User Guide & Tips"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5 leading-relaxed" }, lang === "zh" ? "\u60F3\u4E86\u89E3\u65B0\u529F\u80FD\u6216\u64CD\u4F5C\u6280\u5DE7\uFF1F\u53EF\u96A8\u6642\u524D\u5F80\u300C\u7CFB\u7D71\u8A2D\u5B9A\u300D\u4E2D\u7684\u4F7F\u7528\u8AAA\u660E\u67E5\u770B\u5B8C\u6574\u5C0E\u89BD\u6559\u5B78\u3002" : "Looking for a walkthrough of features and updates? Check out the user manual and guides in Settings."), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        setSelectedCaseId(null);
        setDashboardFocus(null);
        setActiveTab("config");
      },
      className: "mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-sakura-700 hover:text-sakura-800 underline underline-offset-2"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-3.5 h-3.5" }),
    /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u524D\u5F80\u8A2D\u5B9A\u67E5\u770B\u5C0E\u89BD" : "Go to Settings for guides")
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: dismissDashboardTip,
      className: "text-slate-400 hover:text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center -mr-1 -mt-1",
      "aria-label": "Dismiss"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" })
  )), selectedCaseId && currentCase ? /* @__PURE__ */ React.createElement(
    CaseDetailView,
    {
      caseItem: currentCase,
      logs: logs.filter((l) => l.caseId === selectedCaseId),
      medicines: medicines.filter((m) => m.caseId === selectedCaseId),
      member: currentMember,
      family,
      cases,
      onSelectMember: (id) => {
        setSelectedMemberId(id);
        setSelectedCaseId(null);
        setDashboardFocus(id);
      },
      onBack: () => setSelectedCaseId(null),
      onOpenAddLog: () => {
        setEditingLog(null);
        setIsAddLogOpen(true);
      },
      onEditLog: (logObj) => {
        setEditingLog(logObj);
        setIsAddLogOpen(true);
      },
      onDeleteLog: (logId) => {
        executeWithPinProtection(() => {
          const removed = logs.find((l) => l.id === logId) || null;
          const updatedLogs = logs.filter((l) => l.id !== logId);
          setLogs(updatedLogs);
          showToast(lang === "zh" ? "\u7D00\u9304\u5DF2\u522A\u9664" : "Log entry deleted", {
            onUndo: () => {
              if (removed) setLogs((prev) => prev.some((l) => l.id === removed.id) ? prev : [...prev, removed]);
            }
          });
        });
      },
      onOpenAddMed: () => {
        setEditingMed(null);
        setIsAddMedOpen(true);
      },
      onEditMed: (medObj) => {
        setEditingMed(medObj);
        setIsAddMedOpen(true);
      },
      onDeleteMed: (medId) => {
        executeWithPinProtection(() => {
          const updatedMeds = medicines.filter((m) => m.id !== medId);
          setMedicines(updatedMeds);
          showToast(lang === "zh" ? "\u8655\u65B9\u85E5\u7269\u5DF2\u522A\u9664" : "Medicine deleted");
        });
      },
      onEditCase: (cObj) => {
        setEditingCase(cObj);
        setIsAddCaseOpen(true);
      },
      onOpenReport: () => setIsReportModalOpen(true),
      onOpenAddVisit: () => {
        setEditingVisit(null);
        setIsAddVisitOpen(true);
      },
      onEditVisit: (v) => {
        setEditingVisit(v);
        setIsAddVisitOpen(true);
      },
      onDeleteVisit: (visitId) => {
        executeWithPinProtection(() => {
          setCases((prev) => prev.map((c) => c.id !== selectedCaseId ? c : { ...c, visits: (c.visits || []).filter((v) => v.id !== visitId) }));
          showToast(lang === "zh" ? "\u8A3A\u75C7\u7D00\u9304\u5DF2\u522A\u9664" : "Visit deleted");
        });
      },
      onRecordIntake: handleToggleIntake,
      onSkipMed: handleSkipMed,
      onDoseAction: handleDoseAction,
      onPreviewImage: setPreviewImage,
      
      onTogglePinCase: (caseId) => {
        setCases((prev) => {
          const target = prev.find((c) => c.id === caseId);
          if (!target) return prev;
          if (!target.pinned && !canPinMoreCases(prev, caseId)) {
            showToast(lang === "zh" ? "最多只能釘選 3 個個案" : "You can pin up to 3 cases only");
            return prev;
          }
          return prev.map((c) => c.id === caseId ? { ...c, pinned: !c.pinned, pinnedAt: !c.pinned ? Date.now() : null } : c);
        });
      },
      onUpdateCaseStatus: (st) => {
        const targetId = selectedCaseId;
        setCases((prev) => prev.map((c) => c.id === targetId ? {
          ...c,
          status: st,
          recoveredAt: st === "Recovered" ? (/* @__PURE__ */ new Date()).toISOString() : st === "Active" ? null : c.recoveredAt || null
        } : c));
        // When recovered: archive linked medicines so they stop all reminders/due counts.
        // When reopened to Active: restore those medicines to active (un-archive).
        if (st === "Recovered") {
          setMedicines((prev) => prev.map((m) => m.caseId === targetId ? { ...m, archived: true, archivedReason: "case_recovered" } : m));
          showToast(lang === "zh" ? "已標示康復，相關藥物已封存並停止提醒" : "Marked recovered — linked medicines archived, reminders stopped");
        } else if (st === "Active") {
          setMedicines((prev) => prev.map((m) => m.caseId === targetId && m.archivedReason === "case_recovered" ? { ...m, archived: false, archivedReason: null } : m));
          showToast(lang === "zh" ? `狀態已更新為 ${st}` : `Status updated to ${st}`);
        } else {
          showToast(lang === "zh" ? `狀態已更新為 ${st}` : `Status updated to ${st}`);
        }
      },
      onDeleteCase: () => {
        executeWithPinProtection(() => {
          const targetCaseId = selectedCaseId;
          setCases((prev) => prev.filter((c) => c.id !== targetCaseId));
          setLogs((prev) => prev.filter((l) => l.caseId !== targetCaseId));
          setMedicines((prev) => prev.filter((m) => m.caseId !== targetCaseId));
          setSelectedCaseId(null);
          setDialogConfig({
            title: lang === "zh" ? "\u5DF2\u522A\u9664" : "Deleted",
            message: lang === "zh" ? "\u500B\u6848\u8A18\u9304\u5DF2\u6210\u529F\u522A\u9664\u3002" : "Case record deleted.",
            type: "info"
          });
        });
      },
      formatTemp,
      t,
      lang
    }
  ) : /* @__PURE__ */ React.createElement(React.Fragment, null, showBabyCare && babyCareMemberId && /* @__PURE__ */ React.createElement(
    BabyCareView,
    {
      member: family.find((f) => f.id === babyCareMemberId) || currentMember,
      events: babyEvents,
      family,
      showChildcareTip,
      onDismissChildcareTip: dismissChildcareTip,
      onGoToSettings: () => {
        setShowBabyCare(false);
        setBabyCareMemberId(null);
        setSelectedCaseId(null);
        setActiveTab("config");
      },
      onSelectMember: (id) => {
        setBabyCareMemberId(id);
        setSelectedMemberId(id);
        setDashboardFocus(id);
      },
      onBack: () => {
        setShowBabyCare(false);
        setBabyCareMemberId(null);
      },
      onSave: handleSaveBabyEvent,
      onDelete: handleDeleteBabyEvent,
      onSaveVital: (log) => {
        if (!log) return;
        const updatedLogs = [log, ...(logs || [])];
        setLogs(updatedLogs);
        if (!isOnline) setPendingLocalChanges((n) => n + 1);
        showToast(lang === "zh" ? "已記錄生命徵象" : "Vitals saved");
        try {
          if (localStorage.getItem("fam_first_successful_log") !== "1") {
            localStorage.setItem("fam_first_successful_log", "1");
            setFirstSuccessfulLog(true);
          }
        } catch (_) {}
        triggerAutoFileBackup(null, updatedLogs, null);
      },
      logs,
      cases,
      formatTemp,
      t,
      lang,
      vaccines,
      moods,
      onSaveVaccine: handleSaveVaccine,
      onDeleteVaccine: handleDeleteVaccine,
      onSaveMood: handleSaveMood,
      onDeleteMood: handleDeleteMood
    }
  ), 

  !showBabyCare && activeTab === "dashboard" && !dashboardFocus && React.createElement("div", { className: "mb-3 px-0.5" },
    React.createElement("p", { className: "text-sm font-extrabold text-[#2C241E]" },
      (function() {
        const hr = new Date().getHours();
        const g = lang === "zh"
          ? (hr < 12 ? "早晨" : hr < 18 ? "午安" : "晚安")
          : (hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening");
        const greetMem = (family || []).find((m) => m && (m.id === selectedMemberId || m.id === dashboardFocus))
          || (family || [])[0]
          || null;
        const first = (greetMem && formatMemberDisplay(greetMem)) || (lang === "zh" ? "家人" : "family");
        return lang === "zh" ? (g + "，" + first) : (g + ", " + first);
      })()
    ),
    React.createElement("p", { className: "text-[11px] text-[#6B5E55] mt-0.5" },
      (function() {
        const now = new Date();
        if (lang === "zh") {
          const wd = ["日","一","二","三","四","五","六"][now.getDay()];
          return (now.getMonth()+1) + "月" + now.getDate() + "日 · 星期" + wd + " · 今日要做嘅事";
        }
        return now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }) + " · Today\'s priorities";
      })()
    )
  ),
  !showBabyCare && activeTab === "dashboard" && !dashboardFocus && window.FamCareDosePriority && (() => {
    const pri = window.FamCareDosePriority.pickPriorityCard(medicines, family, { lang, cases });
    const prog = window.FamCareDosePriority.dayProgress(medicines);
    const topMed = pri ? medicines.find((m) => m.id === pri.medicationId) : null;
    const adh = topMed ? window.FamCareDosePriority.sevenDayAdherence(topMed) : null;
    const adhText = adh && adh.total > 0 ? window.FamCareDosePriority.adherenceSentence(adh, lang) : (lang === "zh" ? "今日暫無待服藥物，休息一下" : "Nothing due today — take a breath");
    const dosageLabel = topMed && topMed.dosage ? String(topMed.dosage) : "";
    // Other pending slots today (exclude the priority doseKey) for collapsible UpcomingList
    const todayStrLocal = getLocalDateString();
    const upcoming = [];
    (medicines || []).forEach((m) => {
      if (!m || m.archived || isMedInactive(m, todayStrLocal)) return;
      const slots = getTodayDoseSlots(m, todayStrLocal) || [];
      slots.forEach((s) => {
        if (s.status !== "pending") return;
        if (pri && m.id === pri.medicationId && s.doseKey === pri.doseKey) return;
        const parentCase = (cases || []).find((c) => c.id === m.caseId);
        const mem = (family || []).find((f) => f.id === (parentCase ? parentCase.memberId : m.memberId));
        upcoming.push({
          medicationId: m.id,
          doseKey: s.doseKey,
          time: s.time || "",
          medName: m.name || "—",
          dosage: m.dosage || "",
          memberName: (mem && formatMemberDisplay(mem)) || "—",
          isLate: !!s.isLate
        });
      });
    });
    upcoming.sort((a, b) => (parseDoseMins(a.time) || 0) - (parseDoseMins(b.time) || 0));
    const hasBaby = (family || []).some((m) => isChildcareMember(m));
    return React.createElement("div", { className: "space-y-3 mb-4", "aria-live": "polite" },
      // 1) Single PriorityCard
      pri ? React.createElement("div", {
        className: "fc-priority-card " + (pri.displayStatus === "overdue" ? "is-overdue" : pri.displayStatus === "due_now" ? "is-due-now" : ""),
        role: "group",
        "aria-label": [pri.memberName, pri.medName, dosageLabel, pri.time, pri.meta && pri.meta.label].filter(Boolean).join(" ")
      },
        React.createElement("div", { className: "flex items-start justify-between gap-2" },
          React.createElement("div", { className: "min-w-0" },
            React.createElement("p", { className: "text-xs font-bold text-slate-500 uppercase tracking-wide" }, lang === "zh" ? "而家最緊要" : "Top priority"),
            React.createElement("p", { className: "text-base font-extrabold text-[#2C241E] mt-0.5" }, pri.memberName || "—"),
            React.createElement("p", { className: "text-sm text-slate-700 mt-0.5" },
              (pri.medName || "—") + (dosageLabel ? " · " + dosageLabel : "") + (pri.time ? " · " + pri.time : "")
            )
          ),
          React.createElement("span", { className: "fc-status-badge " + ((pri.meta && pri.meta.badgeClass) || "") },
            React.createElement(Icon, { name: (pri.meta && pri.meta.icon) || "Clock", className: "w-3.5 h-3.5" }),
            React.createElement("span", null, (pri.meta && pri.meta.label) || "")
          )
        ),
        pri.refillDue ? React.createElement("p", { className: "text-xs text-amber-800 mt-2" }, lang === "zh" ? "庫存偏低，記得補貨" : "Stock is low — plan a refill") : null,
        adhText ? React.createElement("p", { className: "text-[11px] text-slate-500 mt-1" }, adhText) : null,
        React.createElement("div", { className: "mt-3 flex flex-wrap gap-2" },
          React.createElement("button", { type: "button", className: "fc-large-action fc-btn-primary", onClick: () => handleDoseAction(pri.medicationId, pri.doseKey, "taken") }, lang === "zh" ? "已服" : "Taken"),
          React.createElement("button", { type: "button", className: "fc-large-action bg-white border border-slate-200 text-slate-700", onClick: () => handleDoseAction(pri.medicationId, pri.doseKey, "snooze", { minutes: 15 }) }, lang === "zh" ? "延後 15 分" : "Snooze 15"),
          React.createElement("button", { type: "button", className: "fc-large-action bg-white border border-slate-200 text-slate-600", onClick: () => handleDoseAction(pri.medicationId, pri.doseKey, "skipped") }, lang === "zh" ? "略過" : "Skip")
        )
      ) : React.createElement("div", {
        className: "fc-priority-card is-done fc-priority-empty",
        role: "status",
        "aria-label": lang === "zh" ? "今日暫無待服藥物" : "Nothing due today"
      },
        React.createElement("div", { className: "flex items-start gap-3" },
          React.createElement("div", {
            className: "w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E7F2EC] to-[#D8EDE0] text-[#2F6B45] flex items-center justify-center shrink-0 shadow-sm"
          },
            React.createElement(Icon, { name: "CheckCircle2", className: "w-6 h-6" })
          ),
          React.createElement("div", { className: "min-w-0 flex-1" },
            React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-[#4A8B5C]" },
              lang === "zh" ? "今日藥物" : "Today’s medicines"),
            React.createElement("p", { className: "text-base font-extrabold text-[#2C241E] mt-0.5 leading-snug" },
              lang === "zh" ? "暫無待服藥物" : "Nothing due right now"),
            React.createElement("p", { className: "text-[12px] text-[#5E6B63] mt-1 leading-relaxed" },
              lang === "zh"
                ? "你可以休息一下。若稍後有劑量，會顯示在這裡。"
                : "You’re clear for now. When a dose is due, it will show here.")
          )
        ),
        React.createElement("div", { className: "mt-3 flex flex-wrap gap-2" },
          React.createElement("button", {
            type: "button",
            className: "fc-large-action bg-white border border-[#C5D9CC] text-[#2F6B45] font-bold",
            onClick: () => setIsQuickLogOpen(true)
          }, lang === "zh" ? "快速記錄" : "Quick log"),
          React.createElement("button", {
            type: "button",
            className: "fc-large-action bg-white border border-slate-200 text-slate-600",
            onClick: () => { setActiveTab("reminders"); }
          }, lang === "zh" ? "查看全部藥物" : "All medicines")
        )
      ),
      // 1b) polish.9 soft adult vital alert — never outranks PriorityCard
      (() => {
        const VI = window.FamCareVitalInsights;
        if (!VI || !VI.memberAbnormalSummary) return null;
        const adultLogs = (logs || []).filter((l) => {
          if (!l) return false;
          if (l.bpSys != null || l.bpDia != null || l.heartRate != null || l.glucose != null || l.spo2 != null) return true;
          if (hasValidTemp(l.tempC) && Number(l.tempC) >= 38) return true;
          return false;
        });
        const sum = VI.memberAbnormalSummary(adultLogs, lang);
        if (!sum.hasAbnormal || !sum.items.length) return null;
        const top = sum.items[0];
        return React.createElement("div", {
          className: "rounded-2xl border border-amber-200 bg-amber-50/90 px-3 py-2.5 flex items-start gap-2",
          role: "status"
        },
          React.createElement(Icon, { name: (top.classification && top.classification.icon) || "AlertCircle", className: "w-4 h-4 text-amber-800 shrink-0 mt-0.5" }),
          React.createElement("div", { className: "min-w-0" },
            React.createElement("p", { className: "text-[11px] font-extrabold text-amber-900" }, lang === "zh" ? "生命徵象提示" : "Vitals note"),
            React.createElement("p", { className: "text-[11px] text-amber-900/90 leading-snug" }, top.insight || ""),
            React.createElement("p", { className: "text-[10px] text-amber-800/80 mt-0.5" }, sum.disclaimer || "")
          )
        );
      })(),
      // 2) DayProgress
      React.createElement("div", { className: "fc-day-progress" },
        React.createElement("div", { className: "fc-day-progress-track" },
          React.createElement("div", { className: "fc-day-progress-fill", style: { width: (prog.total ? Math.round(100 * prog.completed / prog.total) : 0) + "%" } })
        ),
        React.createElement("span", null,
          prog.total > 0
            ? (lang === "zh" ? ("今日 " + prog.completed + " / " + prog.total + " 項已完成（用藥）") : ("Today " + prog.completed + " / " + prog.total + " doses done"))
            : (lang === "zh" ? "今日暫無排程用藥" : "No medicine scheduled today")
        )
      ),
      // 2b) polish.8: unified day overview summary strip
      (() => {
        const dueN = Math.max(0, (prog.total || 0) - (prog.completed || 0));
        const activeN = (cases || []).filter((c) => c && c.status === "Active").length;
        let latestTempLabel = lang === "zh" ? "未記錄" : "Not logged";
        const withTemp = (logs || []).filter((l) => l && hasValidTemp(l.tempC)).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        if (withTemp[0]) latestTempLabel = formatTemp(withTemp[0].tempC);
        return React.createElement("div", {
          className: "fc-today-summary flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 rounded-2xl border border-[#EADBC6] bg-[#FDF8F2] text-[12px] font-semibold text-[#2C241E]",
          role: "group",
          "aria-label": lang === "zh" ? "今日概覽" : "Today overview"
        },
          React.createElement("button", { type: "button", className: "inline-flex items-center gap-1 hover:underline", onClick: () => handleNavClick("dashboard") },
            React.createElement(Icon, { name: "Pill", className: "w-3.5 h-3.5 text-[#8B6914]" }),
            lang === "zh" ? ("待服 " + dueN) : (dueN + " due")
          ),
          React.createElement("span", { className: "text-[#C9BDB0]", "aria-hidden": true }, "·"),
          React.createElement("button", { type: "button", className: "inline-flex items-center gap-1 hover:underline", onClick: () => handleNavClick("cases") },
            React.createElement(Icon, { name: "Activity", className: "w-3.5 h-3.5 text-[#7E6896]" }),
            lang === "zh" ? ("進行中個案 " + activeN) : (activeN + " active")
          ),
          React.createElement("span", { className: "text-[#C9BDB0]", "aria-hidden": true }, "·"),
          React.createElement("button", { type: "button", className: "inline-flex items-center gap-1 hover:underline", onClick: () => setIsQuickLogOpen(true) },
            React.createElement(Icon, { name: "Thermometer", className: "w-3.5 h-3.5 text-[#C89B6E]" }),
            lang === "zh" ? ("最新體溫 " + latestTempLabel) : ("Latest temp " + latestTempLabel)
          )
        );
      })(),
      // 3) Remaining today items section
      upcoming.length > 0 ? React.createElement("div", { className: "rounded-2xl border border-[#EADBC6] bg-white overflow-hidden" },
        React.createElement("details", { className: "fc-upcoming-list group", open: upcoming.length <= 3 },
          React.createElement("summary", { className: "px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none list-none" },
            React.createElement("span", { className: "text-xs font-extrabold text-[#2C241E]" }, lang === "zh" ? "今日其餘項目" : "Rest of today"),
            React.createElement("span", { className: "text-[11px] font-bold text-[#8B6914]" }, lang === "zh" ? ("查看全部 " + upcoming.length + " 項") : ("View all " + upcoming.length))
          ),
          React.createElement("ul", { className: "px-3 pb-3 space-y-1" },
            upcoming.map((u) => React.createElement("li", {
              key: u.medicationId + "_" + u.doseKey,
              className: "flex items-center gap-2 text-xs text-[#2C241E] py-2 border-t border-[#F3ECE0]"
            },
              React.createElement("span", { className: "w-7 h-7 rounded-lg bg-[#F3ECE0] flex items-center justify-center shrink-0" },
                React.createElement(Icon, { name: "Pill", className: "w-3.5 h-3.5 text-[#8B6914]" })
              ),
              React.createElement("span", { className: "min-w-0 flex-1 truncate font-semibold" },
                (u.memberName || "—") + " · " + (u.medName || "—") + (u.dosage ? " · " + u.dosage : "")
              ),
              React.createElement("span", { className: "shrink-0 font-mono text-[11px] text-slate-500" },
                (u.time || (lang === "zh" ? "全日" : "Day")) + (u.isLate ? (lang === "zh" ? " · 遲" : " · late") : "")
              )
            ))
          )
        )
      ) : null,
      // 4) Family snapshot — compact horizontal capsules
      (family || []).length > 0 ? React.createElement("div", { className: "space-y-1.5" },
        React.createElement("p", { className: "text-[11px] font-extrabold text-[#6B5E55] px-0.5" }, lang === "zh" ? "家庭快照" : "Family snapshot"),
        React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-0.5", role: "list" },
          (family || []).map((m) => {
            const activeForM = (cases || []).filter((c) => c && c.memberId === m.id && c.status === "Active").length;
            const badge = activeForM > 0
              ? (lang === "zh" ? activeForM + " 個案" : activeForM + " case")
              : (lang === "zh" ? "安好" : "OK");
            return React.createElement("button", {
              key: m.id,
              type: "button",
              role: "listitem",
              onClick: () => {
                setSelectedMemberId(m.id);
                setDashboardFocus(m.id);
              },
              className: "shrink-0 inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-full border border-[#EADBC6] bg-white shadow-sm hover:bg-[#FDF8F2] transition"
            },
              React.createElement("span", { className: "w-7 h-7 rounded-full " + (m.avatarBg || "bg-sakura-500") + " flex items-center justify-center text-sm" }, m.avatarEmoji || "👤"),
              React.createElement("span", { className: "text-[11px] font-bold text-[#2C241E] max-w-[5.5rem] truncate" }, formatMemberDisplay(m)),
              React.createElement("span", { className: "text-[10px] font-semibold px-1.5 py-0.5 rounded-full " + (activeForM > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700") }, badge)
            );
          })
        )
      ) : null,
      // 5) polish.8 formal Quick Care block — age-routed shortcuts
      (() => {
        // Prefer focused / selected member; else first configured adult or childcare member
        const focusMem = (family || []).find((m) => m && m.id && (m.id === dashboardFocus || m.id === selectedMemberId))
          || (family || []).find((m) => isAdultMember(m) || isChildcareMember(m))
          || (family || [])[0]
          || null;
        const age = focusMem ? getMemberAge(focusMem) : null;
        const role = focusMem && typeof focusMem.role === "string" ? focusMem.role.trim().toLowerCase() : "";
        const isChildcare = isChildcareMember(focusMem);
        const isAdult = isAdultMember(focusMem);
        const isInfant = isChildcare && (age != null ? age <= 3 : (role === "baby" || role === "infant"));
        const isChild = isChildcare && !isInfant;
        let actions = [];
        if (isInfant) {
          actions = [
            { id: "feed", zh: "餵奶", en: "Feed", icon: "Baby", bg: "bg-[#E7F2EC]" },
            { id: "nappy", zh: "尿片", en: "Nappy", icon: "Bath", bg: "bg-[#EFE7F5]" },
            { id: "sleep", zh: "睡眠", en: "Sleep", icon: "Moon", bg: "bg-[#F3ECE0]" },
            { id: "temp", zh: "體溫", en: "Temp", icon: "Thermometer", bg: "bg-[#FDF2E9]" }
          ];
        } else if (isChild) {
          actions = [
            { id: "meal", zh: "餐食", en: "Meal", icon: "Utensils", bg: "bg-[#E7F2EC]" },
            { id: "water", zh: "喝水", en: "Water", icon: "Droplet", bg: "bg-[#EAF3F5]" },
            { id: "toilet", zh: "排泄", en: "Toilet", icon: "Bath", bg: "bg-[#EFE7F5]" },
            { id: "temp", zh: "體溫", en: "Temp", icon: "Thermometer", bg: "bg-[#FDF2E9]" }
          ];
        } else if (isAdult) {
          actions = [
            { id: "bp", zh: "血壓", en: "BP", icon: "HeartPulse", bg: "bg-[#EFE7F5]" },
            { id: "hr", zh: "心跳", en: "Heart", icon: "Activity", bg: "bg-[#F3ECE0]" },
            { id: "glucose", zh: "血糖", en: "Glucose", icon: "Droplet", bg: "bg-[#E7F2EC]" },
            { id: "temp", zh: "體溫", en: "Temp", icon: "Thermometer", bg: "bg-[#FDF2E9]" }
          ];
        } else {
          actions = [
            { id: "temp", zh: "體溫", en: "Temp", icon: "Thermometer", bg: "bg-[#FDF2E9]" }
          ];
        }
        const openCare = () => {
          if (focusMem && (isAdult || isChildcare)) openBabyCare(focusMem.id);
          else showToast(lang === "zh" ? "請先設定成員年齡或角色" : "Set member age or role first");
        };
        return React.createElement("div", { className: "rounded-2xl border border-[#C3DDD1] bg-gradient-to-br from-[#F7FBF8] to-white p-3 space-y-2.5" },
          React.createElement("div", { className: "flex items-center justify-between gap-2" },
            React.createElement("div", { className: "min-w-0" },
              React.createElement("p", { className: "text-xs font-extrabold text-[#2C241E]" }, lang === "zh" ? "快速照護" : "Quick Care"),
              focusMem ? React.createElement("p", { className: "text-[10px] text-[#6B5E55] truncate" },
                (lang === "zh" ? "對象：" : "For: ") + formatMemberDisplay(focusMem)
              ) : null
            ),
            (isAdult || isChildcare) && React.createElement("button", {
              type: "button",
              onClick: openCare,
              className: "text-[11px] font-bold text-[#5C8A76] hover:underline inline-flex items-center gap-0.5 min-h-[44px] shrink-0"
            }, lang === "zh" ? "照護中心 →" : "Care Center →")
          ),
          React.createElement("div", { className: "grid grid-cols-4 gap-2" },
            actions.map((a) => React.createElement("button", {
              key: a.id,
              type: "button",
              onClick: () => {
                if (a.id === "temp" || a.id === "bp" || a.id === "hr" || a.id === "glucose") {
                  if (isAdult && a.id !== "temp") openCare();
                  else setIsQuickLogOpen(true);
                } else if (isInfant || isChild) {
                  openBabyQuickLog(focusMem && focusMem.id);
                }
              },
              className: "flex flex-col items-center gap-1 px-1.5 py-2.5 rounded-xl border border-[#EADBC6]/20 " + a.bg + " hover:brightness-[0.98] transition min-h-[56px]"
            },
              React.createElement("span", { className: "w-8 h-8 rounded-xl bg-white/80 flex items-center justify-center shadow-sm" },
                React.createElement(Icon, { name: a.icon, className: "w-4 h-4 text-[#5E462C]" })
              ),
              React.createElement("span", { className: "text-[10px] font-bold text-[#2C241E] leading-tight text-center" }, lang === "zh" ? a.zh : a.en)
            ))
          )
        );
      })()
    );
  })(),
  !showBabyCare && activeTab === "dashboard" && !dashboardFocus && /* @__PURE__ */ React.createElement(
    (window.FamCareM3 && window.FamCareM3.M3FamilyOverview) || FamilyOverview,
    {
      family,
      cases,
      medicines,
      logs,
      babyEvents,
      vaccines,
      moods,
      lastDataModified,
      homeFocus,
      todayMinimal: true,
      onHomeFocusChange: updateHomeFocus,
      onOpenMember: (id) => {
        setSelectedMemberId(id);
        setDashboardFocus(id);
      },
      onOpenAddMember: () => {
        setEditingMember(null);
        setIsAddMemberOpen(true);
      },
      onOpenBabyCare: (id) => openBabyCare(id),
      onOpenCase: (caseId) => setSelectedCaseId(caseId),
      onOpenCreateCase: (memberId) => {
        if (memberId) setSelectedMemberId(memberId);
        setEditingCase(null);
        setIsAddCaseOpen(true);
      },
      onOpenMemberProfile: (mem) => setViewingProfileMember(mem),
      onOpenQuickLog: () => setIsQuickLogOpen(true),
      onSaveMood: handleSaveMood,
      onRecordIntake: handleToggleIntake,
      onSkipMed: handleSkipMed,
      onDoseAction: handleDoseAction,
      formatTemp,
      t,
      lang
    }
  ), !showBabyCare && activeTab === "dashboard" && dashboardFocus && /* @__PURE__ */ React.createElement(
    DashboardView,
    {
      member: family.find((f) => f.id === dashboardFocus) || currentMember,
      memberCases: cases.filter((c) => c.memberId === dashboardFocus),
      activeCases: cases.filter((c) => c.memberId === dashboardFocus && c.status === "Active"),
      memberMeds: medicines.filter((m) => { const cs = cases.filter((c) => c.memberId === dashboardFocus); const ids = cs.filter((c) => c.status === "Active").map((c) => c.id); return ids.includes(m.caseId) && !m.archived && !isMedInactive(m); }),
      cases,
      logs,
      babyEvents,
      vaccines,
      family,
      onSelectMember: (id) => {
        setSelectedMemberId(id);
        setDashboardFocus(id);
        setSelectedCaseId(null);
      },
      onBackToFamily: () => setDashboardFocus(null),
      onSelectCase: setSelectedCaseId,
      onOpenCreateCase: () => {
        const mid = dashboardFocus || selectedMemberId;
        if (mid) setSelectedMemberId(mid);
        setEditingCase(null);
        setIsAddCaseOpen(true);
      },
      onOpenAddMember: () => {
        setEditingMember(null);
        setIsAddMemberOpen(true);
      },
      onOpenMemberProfile: (mem) => setViewingProfileMember(mem),
      onOpenBabyCare: () => openBabyCare(dashboardFocus),
      onOpenBabyQuickLog: (id) => openBabyQuickLog(id || dashboardFocus),
      onSaveBabyEvent: handleSaveBabyEvent,
      onDeleteBabyEvent: handleDeleteBabyEvent,
      onSaveVaccine: handleSaveVaccine,
      onDeleteVaccine: handleDeleteVaccine,
      onRecordIntake: handleToggleIntake,
      onSkipMed: handleSkipMed,
      onDoseAction: handleDoseAction,
      formatTemp,
      t,
      lang
    }
  ), !showBabyCare && activeTab === "cases" && (!showBabyCare && activeTab === "cases" && !selectedCaseId && React.createElement("p", { className: "text-[11px] text-[#6B5E55] mb-2 px-0.5" },
    lang === "zh" ? "屋企成員同健康記錄" : "Family members and health notes"
  )) && /* @__PURE__ */ React.createElement(
    CasesListView,
    {
      member: currentMember,
      cases: memberCases,
      logs,
      family,
      onSelectMember: (id) => {
        setSelectedMemberId(id);
        setSelectedCaseId(null);
        setDashboardFocus(id);
      },
      onSelectCase: setSelectedCaseId,
      onTogglePinCase: (caseId) => {
        setCases((prev) => {
          const target = prev.find((c) => c.id === caseId);
          if (!target) return prev;
          if (!target.pinned && !canPinMoreCases(prev, caseId)) {
            showToast(lang === "zh" ? "最多只能釘選 3 個個案" : "You can pin up to 3 cases only");
            return prev;
          }
          return prev.map((c) => c.id === caseId ? { ...c, pinned: !c.pinned, pinnedAt: !c.pinned ? Date.now() : null } : c);
        });
      },
      onOpenCreateCase: () => {
        if (!currentMember) {
          setEditingMember(null);
          setIsAddMemberOpen(true);
        } else {
          setEditingCase(null);
          setIsAddCaseOpen(true);
        }
      },
      onOpenAddMember: () => {
        setEditingMember(null);
        setIsAddMemberOpen(true);
      },
      onOpenCareCenter: (memberId) => {
        const id = memberId || selectedMemberId || (family && family[0] && family[0].id);
        if (id) openBabyCare(id);
        else showToast(lang === "zh" ? "請先加入家庭成員" : "Add a family member first");
      },
      formatTemp,
      t,
      lang
    }
  ), !showBabyCare && activeTab === "reminders" && /* @__PURE__ */ React.createElement(
    RemindersView,
    {
      member: currentMember,
      memberMeds,
      cases: memberCases,
      family,
      onSelectMember: (id) => {
        setSelectedMemberId(id);
        setSelectedCaseId(null);
        setDashboardFocus(id);
      },
      onRecordIntake: handleToggleIntake,
      onSkipMed: handleSkipMed,
      onDoseAction: handleDoseAction,
      onToggleArchive: (med) => {
        setMedicines((prev) => prev.map((m) => m.id === med.id ? { ...m, archived: !m.archived } : m));
        showToast(med.archived ? lang === "zh" ? "\u5DF2\u9084\u539F\u70BA\u9032\u884C\u4E2D" : "Restored to active" : lang === "zh" ? "\u5DF2\u6A19\u8A18\u70BA\u5DF2\u7D50\u675F" : "Marked as archived");
      },
      onOpenAddMed: () => {
        if (!currentMember) {
          setEditingMember(null);
          setIsAddMemberOpen(true);
          return;
        }
        if (activeCases.length === 0) {
          showToast(lang === "zh" ? "\u8ACB\u5148\u65B0\u589E\u4E00\u500B\u60A3\u75C5\u500B\u6848\uFF01" : "Please create an active sickness case first!");
          setEditingCase(null);
          setIsAddCaseOpen(true);
        } else {
          setAddMedCaseId(activeCases[0].id);
          setEditingMed(null);
          setIsAddMedOpen(true);
        }
      },
      onOpenAddMember: () => {
        setEditingMember(null);
        setIsAddMemberOpen(true);
      },
      onEditMed: (medObj) => {
        setEditingMed(medObj);
        setIsAddMedOpen(true);
      },
      onDeleteMed: (medId) => {
        executeWithPinProtection(() => {
          setMedicines(medicines.filter((m) => m.id !== medId));
          showToast(lang === "zh" ? "\u8655\u65B9\u85E5\u7269\u5DF2\u522A\u9664" : "Medicine deleted");
        });
      },
      t,
      lang
    }
  ), !showBabyCare && activeTab === "config" && /* @__PURE__ */ React.createElement(
    ConfigView,
    {
      family,
      cases,
      logs,
      medicines,
      babyEvents,
      securityPin,
      autoBackupEnabled,
      onToggleAutoBackup: (val) => {
        setAutoBackupEnabled(val);
        idbSet("fam_health_autobackup", !!val);
        showToast(
          val ? lang === "zh" ? "\u5DF2\u958B\u555F\u65B0\u589E\u7D00\u9304\u6642\u81EA\u52D5\u4E0B\u8F09\u5099\u4EFD" : "Auto-file download backup enabled!" : lang === "zh" ? "\u5DF2\u95DC\u9589\u81EA\u52D5\u4E0B\u8F09\u5099\u4EFD" : "Auto-file download backup disabled."
        );
      },
      onExport: handleProtectedExport,
      onImport: handleProtectedImport,
      onReset: handleProtectedReset,
      onOpenPinSetup: () => setIsPinSetupOpen(true),
      onLockSession: lockSession,
      onOpenSetupWizard: () => {
        setOnboardStep("welcome");
        setShowOnboarding(true);
      },
      onOpenAddMember: () => {
        setEditingMember(null);
        setIsAddMemberOpen(true);
      },
      onOpenMemberProfile: (mem) => setViewingProfileMember(mem),
      onEditMember: (mem) => {
        setEditingMember(mem);
        setIsAddMemberOpen(true);
      },
      appVersion: APP_VERSION,
      releaseDate: APP_RELEASE_DATE,
      buildId: APP_BUILD_ID,
      updateStatus,
      availableVersion,
      onCheckUpdates: () => checkForUpdates(false),
      onApplyUpdate: handleApplyUpdate,
      autoCheckUpdates,
      onToggleAutoCheck: (val) => {
        setAutoCheckUpdates(val);
        idbSet("fam_health_autocheck", !!val);
      },
      onNotify: showToast,
      onOpenAppTutorial: openAppTutorial,
      onOpenBabyTutorial: openBabyTutorial,
      onOpenEmergency: () => setShowEmergency(true),
      uiMode,
      onUiModeChange: (mode) => {
        const next = mode === "elder" ? "elder" : "parent";
        setUiMode(next);
        // polish.6: instant switch, no reload; toast confirms
        showToast(
          next === "elder"
            ? (lang === "zh" ? "已切換至長者模式（大字與大按鈕）" : "Switched to Elder mode (larger text & buttons)")
            : (lang === "zh" ? "已切換至父母模式" : "Switched to Parent mode")
        );
      },
      onInstallApp: handleInstallApp,
      installStatus,
      canInstall: !!deferredInstall || installStatus === "ios" || installStatus === "available",
      onOpenBabyTutorial: openBabyTutorial,
      fontScale,
      onFontScaleChange: (v) => {
        const next = v === "big" || v === "large" ? v : "standard";
        setFontScale(next);
        try {
          document.documentElement.setAttribute("data-font", next);
        } catch (_) {
        }
        idbSet("fam_health_font_scale", next);
      },
      t,
      lang,
      medicines,
      notifEnabled,
      onRequestInstall: () => {
        setShowInstallBanner(true);
        setShowInstallGuide(true);
      },
      onToggleNotif: (val) => {
        setNotifEnabled(!!val);
        idbSet("fam_health_notif_enabled", !!val);
        showToast(
          val
            ? (lang === "zh" ? "本機用藥提醒已開啟（應用程式開啟時）" : "Local medicine reminders on (while app is open)")
            : (lang === "zh" ? "本機提醒已關閉" : "Local reminders off")
        );
      }
    }
  ))),
  /* Right Calendar & Today's Schedule Rail (Tablet Landscape / Desktop 1024px+) */
  showRightRail && window.FamCareM3 && window.FamCareM3.M3CalendarRail && /* @__PURE__ */ React.createElement("aside", { className: "m3-right-rail", "aria-label": lang === "zh" ? "行事曆與排程" : "Calendar and Schedule" },
    /* @__PURE__ */ React.createElement(window.FamCareM3.M3CalendarRail, {
      family,
      cases,
      medicines,
      logs,
      babyEvents,
      vaccines,
      onDoseAction: handleDoseAction,
      onOpenCase: (caseId) => setSelectedCaseId(caseId),
      onOpenQuickLog: () => setIsQuickLogOpen(true),
      formatTemp,
      lang
    })
  ))),
  /* Mobile bottom nav: Today | FAB (新增/Quick Log) | Family — polish.6 order */
  /* @__PURE__ */ React.createElement("nav", {
    className: "m3-bottom-nav md:hidden",
    "aria-label": lang === "zh" ? "主導航" : "Main navigation"
  }, /* @__PURE__ */ React.createElement("div", { className: "m3-bottom-nav-inner" },
    /* Left: Today */
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      onClick: () => handleNavClick("dashboard"),
      className: `m3-nav-item ${isNavActive("dashboard") ? "is-active" : ""}`,
      "aria-label": t.dashboard || (lang === "zh" ? "今日" : "Today"),
      "aria-current": isNavActive("dashboard") ? "page" : undefined
    },
      /* @__PURE__ */ React.createElement("span", { className: "m3-nav-pill" },
        /* @__PURE__ */ React.createElement(Icon, { name: "Home", className: "w-5 h-5" }),
        dueMedCount > 0 && /* @__PURE__ */ React.createElement("span", { className: "absolute -top-1 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8B6914] text-white text-[9px] font-bold flex items-center justify-center", "aria-label": (lang === "zh" ? "待服 " : "Doses due ") + dueMedCount }, dueMedCount)
      ),
      /* @__PURE__ */ React.createElement("span", null, t.dashboard || (lang === "zh" ? "今日" : "Today"))
    ),
    /* Center: Quick Log FAB (新增) */
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      onClick: () => setIsQuickLogOpen(true),
      className: "m3-nav-fab",
      "aria-label": lang === "zh" ? "新增・快速記錄" : "Add · Quick Log"
    }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-6 h-6" })),
    /* Right: Family */
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      onClick: () => handleNavClick("cases"),
      className: `m3-nav-item ${isNavActive("cases") ? "is-active" : ""}`,
      "aria-label": t.cases || (lang === "zh" ? "家庭" : "Family"),
      "aria-current": isNavActive("cases") ? "page" : undefined
    },
      /* @__PURE__ */ React.createElement("span", { className: "m3-nav-pill" },
        /* @__PURE__ */ React.createElement(Icon, { name: "Users", className: "w-5 h-5" })
      ),
      /* @__PURE__ */ React.createElement("span", null, t.cases || (lang === "zh" ? "家庭" : "Family"))
    )
  )),
  isQuickLogOpen && window.FamCareM3 && window.FamCareM3.M3QuickLogSheet && /* @__PURE__ */ React.createElement(window.FamCareM3.M3QuickLogSheet, {
    family,
    cases,
    medicines,
    selectedMemberId: dashboardFocus || selectedMemberId,
    onClose: () => setIsQuickLogOpen(false),
    onDoseAction: handleDoseAction,
    onQuickSaveLog: ({ caseId, memberId, tempC, notes, symptoms }) => {
      const savedLog = {
        id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        caseId: caseId || null,
        memberId: memberId || null,
        timestamp: new Date().toISOString(),
        tempC,
        symptoms: symptoms || [],
        notes: notes || ""
      };
      const updatedLogs = [savedLog, ...logs];
      setLogs(updatedLogs);
      if (!isOnline) setPendingLocalChanges((n) => n + 1);
      showToast(lang === "zh" ? "已記錄，謝謝你嘅細心。" : "Saved — thank you for taking care.");
      try {
        if (localStorage.getItem("fam_first_successful_log") !== "1") {
          localStorage.setItem("fam_first_successful_log", "1");
          setFirstSuccessfulLog(true);
        }
      } catch (_) {}
      triggerAutoFileBackup(null, updatedLogs, null);
    },
    onQuickSaveMood: handleSaveMood,
    onQuickSaveCare: handleSaveBabyEvent,
    onOpenBabyCare: (id) => openBabyCare(id),
    onOpenCreateCase: (memberId) => {
      if (memberId) setSelectedMemberId(memberId);
      setEditingCase(null);
      setIsAddCaseOpen(true);
    },
    lang
  }), (isAddCaseOpen || editingCase) && /* @__PURE__ */ React.createElement(
    AddCaseModal,
    {
      member: (family.find((f) => f.id === selectedMemberId) || currentMember),
      caseToEdit: editingCase,
      onClose: () => {
        setIsAddCaseOpen(false);
        setEditingCase(null);
      },
      onSave: (savedCase) => {
        if (editingCase) {
          const updatedCases = cases.map((c) => c.id === savedCase.id ? savedCase : c);
          setCases(updatedCases);
          showToast(lang === "zh" ? "\u500B\u6848\u8CC7\u6599\u5DF2\u66F4\u65B0\uFF01" : "Case updated!");
          triggerAutoFileBackup(updatedCases, null, null);
        } else {
          const updatedCases = [savedCase, ...cases];
          setCases(updatedCases);
          setSelectedCaseId(savedCase.id);
          showToast(lang === "zh" ? "\u65B0\u75C5\u60C5\u7D00\u9304\u5DF2\u5EFA\u7ACB\uFF01" : "New case logged!");
          triggerAutoFileBackup(updatedCases, null, null);
        }
        setIsAddCaseOpen(false);
        setEditingCase(null);
      },
      t,
      lang
    }
  ), (isAddLogOpen || editingLog) && (selectedCaseId || (editingLog == null ? void 0 : editingLog.caseId)) && /* @__PURE__ */ React.createElement(
    AddLogModal,
    {
      key: editingLog ? editingLog.id : "log-new",
      caseId: editingLog ? editingLog.caseId : selectedCaseId,
      logToEdit: editingLog,
      onClose: () => {
        setIsAddLogOpen(false);
        setEditingLog(null);
      },
      onSave: (savedLog) => {
        let updatedLogs;
        if (editingLog) {
          updatedLogs = logs.map((l) => l.id === savedLog.id ? savedLog : l);
          showToast(lang === "zh" ? "\u7D00\u9304\u5DF2\u66F4\u65B0\uFF01" : "Log updated!");
        } else {
          updatedLogs = [savedLog, ...logs];
          showToast(lang === "zh" ? "\u75C7\u72C0\uFF0F\u9AD4\u6EAB\u5DF2\u8A18\u9304\uFF01" : "Entry logged!");
        }
        setLogs(updatedLogs);
        setIsAddLogOpen(false);
        setEditingLog(null);
        triggerAutoFileBackup(null, updatedLogs, null);
      },
      tempUnit,
      t,
      lang
    }
  ), (isAddMedOpen || editingMed) && ((editingMed == null ? void 0 : editingMed.caseId) || addMedCaseId || selectedCaseId) && /* @__PURE__ */ React.createElement(
    AddMultiMedModal,
    {
      key: editingMed ? editingMed.id : "med-new",
      caseId: editingMed ? editingMed.caseId : addMedCaseId || selectedCaseId,
      medToEdit: editingMed,
      onClose: () => {
        setIsAddMedOpen(false);
        setAddMedCaseId(null);
        setEditingMed(null);
      },
      onSaveBatch: (newMeds) => {
        if (editingMed) {
          const updatedMeds = medicines.map((m) => m.id === newMeds[0].id ? newMeds[0] : m);
          setMedicines(updatedMeds);
          showToast(lang === "zh" ? "\u8655\u65B9\u85E5\u7269\u5DF2\u66F4\u65B0\uFF01" : "Medicine updated!");
          triggerAutoFileBackup(null, null, updatedMeds);
        } else {
          const updatedMeds = [...newMeds, ...medicines];
          setMedicines(updatedMeds);
          showToast(lang === "zh" ? "\u8655\u65B9\u85E5\u7269\u5DF2\u65B0\u589E\uFF01" : "Medicines added!");
          triggerAutoFileBackup(null, null, updatedMeds);
        }
        setIsAddMedOpen(false);
        setAddMedCaseId(null);
        setEditingMed(null);
      },
      t,
      lang
    }
  ), (isAddMemberOpen || editingMember) && /* @__PURE__ */ React.createElement(
    AddEditMemberModal,
    {
      memberToEdit: editingMember,
      onClose: () => {
        setIsAddMemberOpen(false);
        setEditingMember(null);
      },
      onSave: (savedMem) => {
        let updatedFamily;
        if (editingMember) {
          updatedFamily = family.map((f) => f.id === savedMem.id ? savedMem : f);
          showToast(lang === "zh" ? "\u6210\u54E1\u5065\u5EB7\u6A94\u6848\u5DF2\u66F4\u65B0\uFF01" : "Member profile updated!");
        } else {
          updatedFamily = [...family, savedMem];
          setSelectedMemberId(savedMem.id);
          showToast(lang === "zh" ? `\u5DF2\u65B0\u589E\u5BB6\u5EAD\u6210\u54E1 ${savedMem.name}` : `Member ${savedMem.name} added!`);
        }
        setFamily(updatedFamily);
        setIsAddMemberOpen(false);
        setEditingMember(null);
      },
      t,
      lang
    }
  ), viewingProfileMember && /* @__PURE__ */ React.createElement(
    MemberProfileModal,
    {
      member: viewingProfileMember,
      onClose: () => setViewingProfileMember(null),
      onEditMember: (mem) => {
        executeWithPinProtection(() => {
          setViewingProfileMember(null);
          setEditingMember(mem);
          setIsAddMemberOpen(true);
        });
      },
      onDeleteMember: (memOrId) => {
        const memId = memOrId && typeof memOrId === "object" ? memOrId.id : memOrId;
        if (!memId) return;
        const memName = memOrId && typeof memOrId === "object" ? (memOrId.name || "") : "";
        const label = memName || String(memId);
        setDialogConfig({
          title: lang === "zh" ? "刪除成員" : "Delete member",
          message: lang === "zh"
            ? "確定刪除成員「" + label + "」？\n相關個案、記錄、藥物與兒童照護資料也會一併移除。"
            : "Delete member \"" + label + "\"?\nRelated cases, logs, medicines and childcare data will also be removed.",
          type: "confirm",
          onConfirm: () => {
            setDialogConfig(null);
            executeWithPinProtection(() => {
              const memberCaseIds = cases.filter((c) => c.memberId === memId).map((c) => c.id);
              const updated = family.filter((f) => f.id !== memId);
              setFamily(updated);
              setCases((prev) => prev.filter((c) => c.memberId !== memId));
              setLogs((prev) => prev.filter((l) => l.memberId !== memId && !memberCaseIds.includes(l.caseId)));
              setMedicines((prev) => prev.filter((m) => m.memberId !== memId && !memberCaseIds.includes(m.caseId)));
              setBabyEvents((prev) => prev.filter((e) => e.memberId !== memId));
              if (dashboardFocus === memId) setDashboardFocus(null);
              if (selectedCaseId && memberCaseIds.includes(selectedCaseId)) setSelectedCaseId(null);
              if (updated.length > 0) setSelectedMemberId(updated[0].id);
              else setSelectedMemberId("");
              setViewingProfileMember(null);
              showToast(lang === "zh" ? "\u5DF2\u522A\u9664\u6210\u54E1\u6A94\u6848" : "Member deleted");
            });
          }
        });
      },
      t,
      lang
    }
  ), isReportModalOpen && selectedCaseId && /* @__PURE__ */ React.createElement(
    ReportModal,
    {
      caseId: selectedCaseId,
      generateReportText,
      onClose: () => setIsReportModalOpen(false),
      showToast,
      t,
      lang
    }
  ), isAddVisitOpen && selectedCaseId && /* @__PURE__ */ React.createElement(
    AddVisitModal,
    {
      key: editingVisit ? editingVisit.id : "visit-new",
      caseId: selectedCaseId,
      visitToEdit: editingVisit,
      onClose: () => {
        setIsAddVisitOpen(false);
        setEditingVisit(null);
      },
      onSave: (visit) => {
        const isEdit = !!(editingVisit && editingVisit.id);
        setCases((prev) => prev.map((c) => {
          if (c.id !== selectedCaseId) return c;
          let visits = [...c.visits || []];
          if (isEdit) visits = visits.map((v) => v.id === visit.id ? visit : v);
          else visits = [...visits, visit];
          return { ...c, visits, doctorComments: c.doctorComments || visit.advice };
        }));
        setIsAddVisitOpen(false);
        setEditingVisit(null);
        showToast(isEdit ? lang === "zh" ? "\u8A3A\u75C7\u5DF2\u66F4\u65B0" : "Visit updated" : lang === "zh" ? "\u8A3A\u75C7\u7D00\u9304\u5DF2\u65B0\u589E" : "Visit recorded");
        if (!isEdit) {
          setDialogConfig({
            title: lang === "zh" ? "\u66F4\u65B0\u85E5\u7269\uFF1F" : "Update medicines?",
            message: lang === "zh" ? "\u8A3A\u75C7\u5F8C\u5E38\u6703\u6539\u85E5\u6216\u52A0\u85E5\u3002\u8981\u73FE\u5728\u65B0\u589E / \u7DE8\u8F2F\u6B64\u500B\u6848\u7684\u8655\u65B9\u85E5\u7269\u55CE\uFF1F" : "After a visit you may need new or changed medicines. Add or edit prescriptions for this case now?",
            type: "confirm",
            onConfirm: () => {
              setDialogConfig(null);
              setIsAddMedOpen(true);
            }
          });
        }
      },
      t,
      lang
    }
  ), isPinSetupOpen && /* @__PURE__ */ React.createElement(
    PinSetupModal,
    {
      securityPin,
      onClose: () => setIsPinSetupOpen(false),
      onSavePin: async (newPin) => {
        try {
          if (!newPin) {
            // Remove PIN: decrypt IDB to plaintext, drop DEK wrap + pin hash
            try {
              await decryptAllSensitiveIdbToPlain();
            } catch (e) { console.warn("decrypt plain", e); }
            try {
              if (window.FamCareCrypto) window.FamCareCrypto.lockDataKey();
            } catch (_) {}
            await idbSetRaw("fam_health_pin", "");
            try { await idbDelete("fam_health_dek"); } catch (_) {}
            setSecurityPin("");
            setSessionUnlocked(true);
            setIsPinSetupOpen(false);
            setDialogConfig({
              title: lang === "zh" ? "PIN 已移除" : "PIN removed",
              message: lang === "zh" ? "保護已關閉。本機資料改回未加密儲存。" : "Protection off. Local data is stored unencrypted again.",
              type: "success"
            });
            return;
          }
          let record = newPin;
          if (window.FamCareCrypto) {
            record = await window.FamCareCrypto.hashPin(newPin);
            const wrap = await window.FamCareCrypto.rewrapDataKeyWithPin(newPin);
            await idbSetRaw("fam_health_dek", wrap);
            await reencryptAllSensitiveIdb();
          }
          setSecurityPin(record);
          await idbSetRaw("fam_health_pin", record);
          setSessionUnlocked(true);
        } catch (err) {
          console.warn("PIN save/encrypt", err);
          setIsPinSetupOpen(false);
          setDialogConfig({
            title: lang === "zh" ? "PIN 儲存失敗" : "Failed to save PIN",
            message: lang === "zh" ? "加密金鑰更新失敗，原本的 PIN 設定維持不變。" : "Could not update encryption key. Your previous PIN remains unchanged.",
            type: "error"
          });
          return;
        }
        setIsPinSetupOpen(false);
        setDialogConfig({
          title: lang === "zh" ? "PIN \u78BC\u5DF2\u8A2D\u5B9A" : "PIN Saved",
          message: newPin ? t.pinSetSuccess : t.pinClearSuccess,
          type: "success"
        });
      },
      t,
      lang
    }
  ), pinPromptConfig && /* @__PURE__ */ React.createElement(
    PinVerifyModal,
    {
      correctPin: securityPin,
      onClose: () => setPinPromptConfig(null),
      onSuccess: () => {
        const action = pinPromptConfig.onSuccess;
        setPinPromptConfig(null);
        action();
      },
      t,
      lang
    }
  ), passphraseModal && /* @__PURE__ */ React.createElement(
    PassphraseModal,
    {
      title: passphraseModal.title,
      message: passphraseModal.message,
      confirmLabel: passphraseModal.confirmLabel,
      minLength: passphraseModal.minLength,
      mode: passphraseModal.mode,
      lang,
      t,
      onClose: () => setPassphraseModal(null),
      onConfirm: passphraseModal.onConfirm
    }
  ), dialogConfig && /* @__PURE__ */ React.createElement(
    SystemMessageDialog,
    {
      title: dialogConfig.title,
      message: dialogConfig.message,
      type: dialogConfig.type,
      onConfirm: dialogConfig.onConfirm,
      actions: dialogConfig.actions,
      onClose: () => {
        if (typeof dialogConfig.onClose === "function") dialogConfig.onClose();
        setDialogConfig(null);
      },
      t
    }
  ), showAppTutorial && !showOnboarding && /* @__PURE__ */ React.createElement(TutorialOverlay, { kind: "app", t, lang, onClose: completeAppTutorial }), showBabyTutorial && /* @__PURE__ */ React.createElement(TutorialOverlay, { kind: "baby", t, lang, onClose: completeBabyTutorial }), showOnboarding && /* @__PURE__ */ React.createElement(
    OnboardingModal,
    {
      step: onboardStep,
      setStep: setOnboardStep,
      lang,
      setLang,
      t,
      hasExistingData: family.length > 0 || cases.length > 0 || Boolean(securityPin),
      securityPin,
      onClose: () => setShowOnboarding(false),
      onStartAppTutorial: async () => {
        try {
          const done = await idbGet("fam_health_tutorial_done");
          if (done) return;
        } catch (_) {
        }
        setTimeout(() => setShowAppTutorial(true), 300);
      },
      onWipeAndStartNew: async () => {
        setFamily([]);
        setCases([]);
        setLogs([]);
        setMedicines([]);
        setBabyEvents([]);
        setSecurityPin("");
        setAutoBackupEnabled(false);
        setAutoCheckUpdates(true);
        setTempUnit("C");
        setSelectedMemberId("");
        setSelectedCaseId(null);
        setDashboardFocus(null);
        setActiveTab("dashboard");
        setSessionUnlocked(true);
        try {
          await idbClearAll();
        } catch (e) {
        }
        try {
          const toDel = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith("fam_health_") || k.startsWith("famcare_"))) toDel.push(k);
          }
          toDel.forEach((k) => localStorage.removeItem(k));
        } catch (e) {
        }
        await idbSet("fam_health_lang", lang);
        await idbSet("fam_health_version", APP_VERSION);
      },
      onSaveWizardMember: (savedMem) => {
        setFamily((prev) => {
          const exists = prev.some((f) => f.id === savedMem.id);
          return exists ? prev.map((f) => f.id === savedMem.id ? savedMem : f) : [...prev, savedMem];
        });
        setSelectedMemberId(savedMem.id);
      },
      onOnboardingFlags: ({ onboardingCompleted }) => {
        setAppSettings((prev) => ({ ...prev, onboardingCompleted: !!onboardingCompleted }));
      },
      onGuidedSeed: ({ trackType, member, medName, doseTime, tempC }) => {
        const memId = member && member.id || selectedMemberId;
        if ((trackType === "medication" || trackType === "both") && medName) {
          const med = {
            id: "med_" + Date.now(),
            name: String(medName).trim(),
            dosage: "1",
            doseTimes: [String(doseTime || "08:00").slice(0, 5)],
            memberId: memId,
            stockRemaining: null,
            refillThreshold: 5,
            outcomes: [],
            intakes: []
          };
          setMedicines((prev) => [...prev, med]);
        }
        if ((trackType === "vitals" || trackType === "both") && tempC) {
          const n = parseFloat(tempC);
          if (!isNaN(n)) {
            const caseId = "case_onboard_" + Date.now();
            const newCase = {
              id: caseId,
              memberId: memId,
              title: lang === "zh" ? "日常記錄" : "Daily log",
              status: "active",
              startDate: new Date().toISOString().slice(0, 10),
              symptoms: []
            };
            setCases((prev) => [...prev, newCase]);
            setLogs((prev) => [...prev, {
              id: "log_" + Date.now(),
              caseId,
              timestamp: new Date().toISOString(),
              tempC: n,
              symptoms: [],
              notes: lang === "zh" ? "導引新增" : "Guided add"
            }]);
          }
        }
        try {
          localStorage.setItem("fam_first_successful_log", "1");
          setFirstSuccessfulLog(true);
        } catch (_) {}
        setAppSettings((prev) => ({
          ...prev,
          onboardingCompleted: true,
          firstSuccessfulLogAt: prev.firstSuccessfulLogAt || new Date().toISOString()
        }));
        setActiveTab("dashboard");
        setShowOnboarding(false);
      },
      onSaveWizardPin: (newPin) => {
        setSecurityPin(newPin || "");
        setSessionUnlocked(true);
      },
      onStartTrial: () => {
        var _a;
        setFamily(INITIAL_FAMILY.map((f) => ({ ...f, avatarEmoji: f.avatarEmoji || "\u{1F9D1}" })));
        setCases(INITIAL_CASES);
        setLogs(INITIAL_LOGS);
        setMedicines(INITIAL_MEDICINES);
        setSelectedMemberId(((_a = INITIAL_FAMILY[0]) == null ? void 0 : _a.id) || "");
        setDashboardFocus(null);
        setSelectedCaseId(null);
        setActiveTab("dashboard");
        showToast(lang === "zh" ? "\u5DF2\u8F09\u5165\u7BC4\u4F8B\u8CC7\u6599" : "Sample data loaded");
      },
      onStartFresh: () => {
        fullResetApp(false);
      },
      onOpenImport: () => {
        openOnboardingFilePicker();
      },
      onClearPin: () => {
        setShowOnboarding(false);
        setDialogConfig({
          title: lang === "zh" ? "\u91CD\u8A2D PIN \u78BC\u8207\u8CC7\u6599\uFF1F" : "Reset PIN & All Data?",
          message: lang === "zh" ? "\u5FD8\u8A18 PIN \u9700\u8981\u6E05\u9664\u6240\u6709\u7D00\u9304\u4E26\u91CD\u8A2D\u61C9\u7528\u7A0B\u5F0F\u3002\u5982\u4ECD\u8A18\u5F97\u76EE\u524D PIN\uFF0C\u8ACB\u524D\u5F80\u8A2D\u5B9A\u9801\u4FEE\u6539\u3002" : "Resetting a forgotten PIN clears all data and resets the app. If you know your current PIN, change or remove it in Settings.",
          type: "confirm",
          onConfirm: () => {
            setDialogConfig(null);
            fullResetApp(false);
          }
        });
      }
    }
  ));
}
function timelineTimeMs(value) {
  if (value == null || value === "") return 0;
  const t = new Date(value).getTime();
  return isNaN(t) ? 0 : t;
}

/**
 * SleepClock – pure SVG + CSS visualisation of sleep sessions.
 * sessions: [{ sleepStart, sleepEnd, type? }]  (ISO strings or Date)
 * type: "night" | "nap" | "fragmented" (optional, defaults by duration / time of day)
 */
function SleepClock({ sessions = [], className = "", lang = "en" }) {
  const COLOURS = { night: "#4338ca", nap: "#818cf8", fragmented: "#f59e0b", awake: "#e2e8f0" };
  const size = 200, cx = 100, cy = 100, radius = 76, strokeW = 18;

  function toMin(iso) {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return null;
      return d.getHours() * 60 + d.getMinutes();
    } catch (_) { return null; }
  }
  function minToAngle(m) { return (m / 1440) * 360; }
  function polar(cx, cy, r, ang) {
    const rad = ang * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }
  function arcPath(startA, endA) {
    startA = ((startA % 360) + 360) % 360;
    endA = ((endA % 360) + 360) % 360;
    const s = polar(cx, cy, radius, startA);
    const e = polar(cx, cy, radius, endA);
    let delta = endA - startA;
    if (delta < 0) delta += 360;
    const large = delta > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${large} 1 ${e.x} ${e.y}`;
  }
  function fmtDur(mins) {
    if (mins <= 0) return "0m";
    const h = Math.floor(mins / 60), m = mins % 60;
    if (h === 0) return m + "m";
    if (m === 0) return h + "h";
    return h + "h " + m + "m";
  }

  let totalMin = 0;
  const arcs = [];
  const usedTypes = new Set();

  (sessions || []).forEach((s) => {
    let a = toMin(s.sleepStart);
    let b = toMin(s.sleepEnd);
    if (a == null || b == null) return;
    if (b <= a) b += 1440;
    const dur = b - a;
    totalMin += dur;
    let type = s.type;
    if (!type) {
      // heuristic
      if (dur < 90) type = "nap";
      else if (a >= 22 * 60 || a <= 5 * 60) type = "night";
      else type = "nap";
    }
    usedTypes.add(type);
    const colour = COLOURS[type] || COLOURS.night;
    const segs = b <= 1440 ? [{ start: a, end: b }] : [{ start: a, end: 1440 }, { start: 0, end: b - 1440 }];
    segs.forEach((seg) => {
      const sa = minToAngle(seg.start);
      const ea = minToAngle(seg.end);
      if (Math.abs(ea - sa) < 0.4) return;
      arcs.push({ d: arcPath(sa, ea), colour });
    });
  });

  const typeLabels = lang === "zh"
    ? { night: "夜睡", nap: "小睡", fragmented: "中斷" }
    : { night: "Night", nap: "Nap", fragmented: "Interrupted" };

  return /* @__PURE__ */ React.createElement("div", { className: "sleep-clock-wrap " + className, role: "img", "aria-label": lang === "zh" ? "睡眠時鐘" : "Sleep clock" },
    /* @__PURE__ */ React.createElement("svg", { viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true" },
      /* @__PURE__ */ React.createElement("circle", { cx, cy, r: radius, fill: "none", stroke: COLOURS.awake, strokeWidth: strokeW }),
      arcs.map((arc, i) => /* @__PURE__ */ React.createElement("path", { key: i, d: arc.d, fill: "none", stroke: arc.colour, strokeWidth: strokeW, strokeLinecap: "round" }))
    ),
    /* @__PURE__ */ React.createElement("div", { className: "sleep-clock-centre" },
      /* @__PURE__ */ React.createElement("span", { className: "hours" }, totalMin > 0 ? fmtDur(totalMin) : "—"),
      /* @__PURE__ */ React.createElement("span", { className: "sub" }, totalMin > 0 ? (lang === "zh" ? "總睡眠" : "total sleep") : (lang === "zh" ? "無記錄" : "no sleep"))
    ),
    usedTypes.size > 0 ? /* @__PURE__ */ React.createElement("div", { className: "sleep-clock-legend" },
      [...usedTypes].map((t) => /* @__PURE__ */ React.createElement("span", { key: t },
        /* @__PURE__ */ React.createElement("i", { style: { background: COLOURS[t] } }),
        typeLabels[t] || t
      ))
    ) : null
  );
}

function sortTimelineItems(items, order = "asc") {
  const dir = order === "desc" ? -1 : 1;
  return [...items || []].sort((a, b) => {
    const ta = timelineTimeMs(a && (a.at != null ? a.at : a.time));
    const tb = timelineTimeMs(b && (b.at != null ? b.at : b.time));
    if (ta !== tb) return (ta - tb) * dir;
    const ida = String(a && a.id || "");
    const idb = String(b && b.id || "");
    return ida < idb ? -dir : ida > idb ? dir : 0;
  });
}
function TimelineList({ items, theme = "sakura", empty, className = "", order = "asc", variant = "default" }) {
  const list = sortTimelineItems(Array.isArray(items) ? items : [], order);
  if (!list.length) {
    return empty || /* @__PURE__ */ React.createElement("div", { className: "text-center py-8 text-xs text-slate-400 italic" }, "\u2014");
  }
  // Editorial variant: date on the left, soft pastel cards, dotted vertical line (matches reference image)
  if (variant === "editorial") {
    return /* @__PURE__ */ React.createElement("ol", { className: "tl-editorial " + className, "aria-label": "Timeline" }, list.map((item, idx) => {
      const delayClass = idx < 8 ? "anim-fade-up anim-fade-up-delay-" + Math.min(idx + 1, 8) : "anim-fade-up";
      let dateLabel = "";
      if (item.at) {
        try {
          const d = new Date(item.at);
          if (!isNaN(d.getTime())) {
            dateLabel = d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
          }
        } catch (_) {}
      }
      if (!dateLabel && item.subtitle) dateLabel = String(item.subtitle).split(/[·|]/)[0].trim() || "";
      const Wrapper = item.onClick ? "button" : "div";
      const wrapProps = item.onClick ? { type: "button", onClick: item.onClick, className: "w-full text-left tl-editorial-card" } : { className: "tl-editorial-card" };
      return /* @__PURE__ */ React.createElement("li", { key: item.id || idx, className: "tl-editorial-item " + delayClass }, /* @__PURE__ */ React.createElement("time", { className: "tl-editorial-date", dateTime: item.at || undefined }, dateLabel || "—"), /* @__PURE__ */ React.createElement(Wrapper, { ...wrapProps }, /* @__PURE__ */ React.createElement("h3", { className: "tl-editorial-title" }, item.emoji ? item.emoji + " " : "", item.title), /* @__PURE__ */ React.createElement("div", { className: "tl-editorial-meta" }, /* @__PURE__ */ React.createElement("div", null, item.detail || item.subtitle || null), item.price ? /* @__PURE__ */ React.createElement("span", { className: "tl-editorial-price" }, item.price) : null), item.tags && item.tags.length ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1 pt-1.5" }, item.tags.map((tg, ti) => /* @__PURE__ */ React.createElement("span", { key: ti, className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200" }, tg))) : null));
    }));
  }
  // Default (original) variant
  const rail = theme === "matcha" ? "before:bg-[#E7F2EC]" : "before:bg-sakura-100";
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-2.5 relative before:absolute before:left-5 before:top-3 before:bottom-3 before:w-0.5 " + rail + " " + className }, list.map((item, idx) => {
    const delayClass = idx < 8 ? "anim-fade-up anim-fade-up-delay-" + Math.min(idx + 1, 8) : "anim-fade-up";
    const nodeClass = item.nodeClass || (theme === "matcha" ? "bg-[#E7F2EC] border-[#D5C6E0]" : "bg-sakura-50 border-sakura-200");
    const cardClass = item.cardClass || (theme === "matcha" ? "bg-[#FDFEFA] border-[#E7F2EC] hover:bg-[#FAF5EB]" : "bg-sakura-50/40 border-sakura-100 hover:bg-sakura-50");
    const Wrapper = item.onClick ? "button" : "div";
    const wrapProps = item.onClick ? { type: "button", onClick: item.onClick, className: "w-full text-left border rounded-2xl p-3 transition tap-scale " + cardClass } : { className: "border rounded-2xl p-3 space-y-1 " + cardClass };
    return /* @__PURE__ */ React.createElement("div", { key: item.id || idx, className: "relative pl-12 " + delayClass }, /* @__PURE__ */ React.createElement("span", { className: "absolute left-0 top-1.5 w-10 h-10 rounded-2xl border shadow-sm flex items-center justify-center text-base " + nodeClass }, item.emoji || "\u{1F4CC}"), /* @__PURE__ */ React.createElement(Wrapper, { ...wrapProps }, /* @__PURE__ */ React.createElement("div", { className: "flex justify-between items-start gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-slate-800 leading-snug break-words text-sm" }, item.title), item.subtitle ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-400 mt-0.5" }, item.subtitle) : null), item.actions && item.actions.length ? /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-0.5 shrink-0" }, item.actions.map((act, ai) => /* @__PURE__ */ React.createElement(
      "button",
      {
        key: ai,
        type: "button",
        onClick: (e) => {
          e.stopPropagation();
          act.onClick && act.onClick();
        },
        className: "p-1 " + (act.danger ? "text-sakura-400 hover:text-sakura-600" : "text-slate-400 hover:text-slate-700"),
        "aria-label": act.label || "action"
      },
      /* @__PURE__ */ React.createElement(Icon, { name: act.icon || "Edit3", className: "w-3.5 h-3.5" })
    ))) : null), item.detail ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-600 leading-relaxed mt-1 break-words" }, item.detail) : null, item.tags && item.tags.length ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1 pt-1.5" }, item.tags.map((tg, ti) => /* @__PURE__ */ React.createElement("span", { key: ti, className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200" }, tg))) : null));
  }));
}
function mapCareJourneyToTimelineItems(journeyEvents, { onEditLog, onDeleteLog, lang }) {
  return (journeyEvents || []).map((ev) => {
    const emoji = ev.kind === "onset" ? "\u{1F4CB}" : ev.kind === "visit" ? "\u{1FA7A}" : ev.kind === "log" ? "\u{1F321}\uFE0F" : ev.kind === "med" ? "\u{1F48A}" : ev.kind === "skip" ? "\u23ED\uFE0F" : ev.kind === "intake" ? "\u2705" : ev.kind === "recovered" ? "\u{1F49A}" : "\u{1F4CC}";
    const nodeClass = ev.kind === "onset" ? "bg-slate-100 border-slate-200" : ev.kind === "visit" ? "bg-sakura-50 border-sakura-200" : ev.kind === "log" ? "bg-amber-50 border-amber-200" : ev.kind === "med" ? "bg-blue-50 border-blue-200" : ev.kind === "skip" ? "bg-[#FAF5EB] border-slate-200" : ev.kind === "intake" ? "bg-emerald-50 border-emerald-200" : "bg-emerald-50 border-emerald-200";
    const cardClass = ev.kind === "visit" ? "bg-sakura-50/70 border-sakura-200" : ev.kind === "recovered" ? "bg-emerald-50 border-emerald-200" : "bg-sakura-50/40 border-sakura-100";
    const isLog = ev.kind === "log" && ev.log;
    const subtitle = ev.at && !isNaN(new Date(ev.at).getTime()) ? new Date(ev.at).toLocaleString([], { dateStyle: "short", timeStyle: ev.kind === "log" ? "short" : void 0 }) : "";
    const tags = isLog && ev.log.symptoms ? ev.log.symptoms : void 0;
    const actions = isLog ? [
      { icon: "Edit3", label: "Edit", onClick: () => onEditLog && onEditLog(ev.log) },
      { icon: "Trash2", label: "Delete", danger: true, onClick: () => onDeleteLog && onDeleteLog(ev.log.id) }
    ] : void 0;
    return {
      id: ev.id,
      at: ev.at,
      emoji,
      nodeClass,
      cardClass,
      title: ev.title,
      subtitle,
      detail: ev.detail,
      tags,
      actions
    };
  });
}
function mapHealthStoryToTimelineItems(timelineItems, { onSelectCase }) {
  return (timelineItems || []).map((item) => {
    const emoji = item.type === "case" ? "\u{1F4CB}" : item.high ? "\u{1F321}\uFE0F" : "\u{1F4DD}";
    const nodeClass = item.type === "case" ? "bg-amber-50 border-amber-200" : item.high ? "bg-sakura-50 border-sakura-200" : "bg-emerald-50 border-emerald-200";
    const subtitle = item.type === "case" ? String(item.time || "").slice(0, 10) : item.time ? new Date(item.time).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    const detailParts = [item.subtitle, item.caseTitle && item.type === "log" ? item.caseTitle : null].filter(Boolean);
    return {
      id: item.id,
      at: item.time,
      emoji,
      nodeClass,
      title: item.title,
      subtitle,
      detail: detailParts.join(" \xB7 ") || void 0,
      onClick: item.caseId ? () => onSelectCase && onSelectCase(item.caseId) : void 0
    };
  });
}
function mapChildcareEventsToTimelineItems(events, { lang, age, onOpen, timeMode = "time" }) {
  return (events || []).map((ev) => {
    const txn = getChildcareEventTransaction(ev, lang, age);
    const nodeClass = ev.type === "feed" ? ev.feedKind === "water" ? "bg-sakura-50 border-sakura-200" : "bg-[#E7F2EC] border-[#D5C6E0]" : ev.type === "nappy" ? "bg-sky-50 border-sky-200" : ev.type === "sleep" ? "bg-indigo-50 border-indigo-200" : ev.type === "growth" ? "bg-emerald-50 border-emerald-200" : ev.type === "bath" ? "bg-sakura-50 border-sakura-200" : "bg-white border-[#D5C6E0]";
    let tm = "--:--";
    try {
      const d = new Date(ev.at);
      if (!isNaN(d.getTime())) {
        if (timeMode === "datetime") {
          tm = d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
        } else {
          tm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        }
      }
    } catch (_) {
    }
    const titleBits = [txn.category, txn.metric].filter(Boolean).join(" \xB7 ");
    const detail = [txn.desc, ev.notes].filter(Boolean).join(" \xB7 ") || void 0;
    const tags = (ev.statusTags || []).slice(0, 4);
    return {
      id: ev.id,
      at: ev.at,
      emoji: txn.iconEmoji || "\u{1F4CC}",
      nodeClass,
      title: titleBits || (lang === "zh" ? "\u7D00\u9304" : "Log"),
      subtitle: tm,
      detail,
      tags: tags.length ? tags : void 0,
      onClick: onOpen ? () => onOpen(ev) : void 0
    };
  });
}
function getChildcareEventTransaction(ev, lang, age) {
  if (!ev) return { iconEmoji: "\u{1F4DD}", badgeBg: "bg-slate-100 text-slate-700 border-slate-200", category: "", metric: "", desc: "" };
  const isOlder = age != null && age >= 4;
  const isZh = lang === "zh";
  if (ev.type === "feed") {
    if (ev.feedKind === "water") {
      return {
        iconEmoji: "\u{1F95B}",
        badgeBg: "bg-sakura-50 text-sakura-800 border-sakura-200",
        category: isZh ? "\u98F2\u6C34" : "Hydration",
        metric: ev.amountMl ? `${ev.amountMl} ml` : isZh ? "\u6C34\u5206\u651D\u53D6" : "Water",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "formula") {
      return {
        iconEmoji: "\u{1F37C}",
        badgeBg: "bg-[#E7F2EC] text-[#485B28] border-[#D5C6E0]",
        category: isZh ? "\u914D\u65B9\u5976" : "Formula",
        metric: ev.amountMl ? `${ev.amountMl} ml` : "",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "breast") {
      const sideMap = { L: isZh ? "\u5DE6\u908A" : "Left", R: isZh ? "\u53F3\u908A" : "Right", both: isZh ? "\u96D9\u908A" : "Both" };
      const sideText = sideMap[ev.side] ? ` (${sideMap[ev.side]})` : "";
      return {
        iconEmoji: "\u{1F931}",
        badgeBg: "bg-rose-50 text-rose-800 border-rose-200",
        category: isZh ? "\u6BCD\u4E73" : "Breast milk",
        metric: ev.durationMin ? `${ev.durationMin} ${isZh ? "\u5206\u9418" : "min"}${sideText}` : sideText.trim() || "",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "breakfast") {
      return {
        iconEmoji: "\u{1F373}",
        badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
        category: isZh ? "\u65E9\u9910" : "Breakfast",
        metric: ev.calories ? `${ev.calories} kcal` : ev.amountMl ? `${ev.amountMl} ml` : "",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "lunch") {
      return {
        iconEmoji: "\u{1F371}",
        badgeBg: "bg-orange-50 text-orange-800 border-orange-200",
        category: isZh ? "\u5348\u9910" : "Lunch",
        metric: ev.calories ? `${ev.calories} kcal` : ev.amountMl ? `${ev.amountMl} ml` : "",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "dinner") {
      return {
        iconEmoji: "\u{1F372}",
        badgeBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
        category: isZh ? "\u665A\u9910" : "Dinner",
        metric: ev.calories ? `${ev.calories} kcal` : ev.amountMl ? `${ev.amountMl} ml` : "",
        desc: ev.foodNote || ""
      };
    }
    if (ev.feedKind === "snack") {
      return {
        iconEmoji: "\u{1F34E}",
        badgeBg: "bg-purple-50 text-purple-800 border-purple-200",
        category: isZh ? "\u5C0F\u98DF" : "Snack",
        metric: ev.calories ? `${ev.calories} kcal` : ev.amountMl ? `${ev.amountMl} ml` : "",
        desc: ev.foodNote || ""
      };
    }
    return {
      iconEmoji: "\u{1F37D}\uFE0F",
      badgeBg: "bg-lime-50 text-lime-800 border-lime-200",
      category: isOlder ? isZh ? "\u6B63\u9910" : "Meal" : isZh ? "\u56FA\u9AD4\u98DF\u7269" : "Solid food",
      metric: ev.calories ? `${ev.calories} kcal` : ev.amountMl ? `${ev.amountMl} ml` : "",
      desc: ev.foodNote || ""
    };
  }
  if (ev.type === "nappy") {
    let iconEmoji = "\u{1F9F7}";
    let category = isOlder ? isZh ? "\u6392\u6CC4\u8A18\u9304" : "Excretion" : isZh ? "\u63DB\u7247" : "Nappy Change";
    let badgeBg = "bg-sky-50 text-sky-800 border-sky-200";
    let metric = "";
    if (ev.wet && ev.dirty) {
      iconEmoji = "\u{1F6BD}";
      category = isOlder ? isZh ? "\u6392\u6CC4 (\u5927\u5C0F\u4FBF)" : "Urine + Stool" : isZh ? "\u5927\u5C0F\u4FBF\u63DB\u7247" : "Wet + Dirty";
      badgeBg = "bg-violet-50 text-violet-800 border-violet-200";
      metric = isZh ? "\u5C0F\u4FBF + \u5927\u4FBF" : "Urine & Stool";
    } else if (ev.dirty) {
      iconEmoji = "\u{1F4A9}";
      category = isOlder ? isZh ? "\u6392\u4FBF (\u5927\u4FBF)" : "Bowel / Stool" : isZh ? "\u5927\u4FBF\u63DB\u7247" : "Dirty Nappy";
      badgeBg = "bg-amber-50 text-amber-900 border-amber-200";
      metric = isZh ? "\u5927\u4FBF" : "Stool";
    } else if (ev.wet) {
      iconEmoji = "\u{1F4A7}";
      category = isOlder ? isZh ? "\u6392\u5C3F (\u5C0F\u4FBF)" : "Urination" : isZh ? "\u5C0F\u4FBF\u63DB\u7247" : "Wet Nappy";
      badgeBg = "bg-sky-50 text-sky-800 border-sky-200";
      metric = isZh ? "\u5C0F\u4FBF" : "Urine";
    }
    return {
      iconEmoji,
      badgeBg,
      category,
      metric,
      desc: ev.notes || ""
    };
  }
  if (ev.type === "sleep") {
    let dur = "";
    if (ev.sleepStart && ev.sleepEnd) {
      const a = new Date(ev.sleepStart).getTime();
      const b = new Date(ev.sleepEnd).getTime();
      if (!isNaN(a) && !isNaN(b) && b > a) {
        const mins = Math.round((b - a) / 6e4);
        dur = mins >= 60 ? Math.floor(mins / 60) + "h " + mins % 60 + "m" : mins + (isZh ? "\u5206\u9418" : "m");
      }
    }
    const timeSpan = (() => {
      try {
        if (ev.sleepStart && ev.sleepEnd) {
          const s = new Date(ev.sleepStart), e = new Date(ev.sleepEnd);
          const fmt = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
          return `${fmt(s)} ~ ${fmt(e)}`;
        }
      } catch (_) {
      }
      return "";
    })();
    return {
      iconEmoji: "\u{1F319}",
      badgeBg: "bg-indigo-50 text-indigo-800 border-indigo-200",
      category: isZh ? "\u7761\u7720" : "Sleep",
      metric: dur || (isZh ? "\u7761\u7720\u6642\u6BB5" : "Sleep session"),
      desc: timeSpan || ev.notes || ""
    };
  }
  if (ev.type === "growth") {
    const bits = [];
    if (ev.weightKg != null && ev.weightKg !== "") bits.push(`${ev.weightKg} kg`);
    if (ev.heightCm != null && ev.heightCm !== "") bits.push(`${ev.heightCm} cm`);
    if (ev.headCm != null && ev.headCm !== "") bits.push(`${isZh ? "\u982D\u570D " : "HC "}${ev.headCm} cm`);
    return {
      iconEmoji: "\u{1F4C8}",
      badgeBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
      category: isZh ? "\u6210\u9577\u6E2C\u91CF" : "Growth Check",
      metric: bits.join(" \xB7 ") || (isZh ? "\u9AD4\u683C\u6578\u503C" : "Measurement"),
      desc: ev.notes || ""
    };
  }
  if (ev.type === "bath") {
    return {
      iconEmoji: "\u{1F6C1}",
      badgeBg: "bg-sakura-50 text-sakura-800 border-sakura-200",
      category: isZh ? "\u6D17\u6FA1" : "Bath",
      metric: ev.durationMin ? `${ev.durationMin} ${isZh ? "\u5206\u9418" : "min"}` : (isZh ? "\u6D17\u6FA1\u6642\u9593" : "Bath time"),
      desc: ev.notes || ""
    };
  }
  return { iconEmoji: "\u{1F4DD}", badgeBg: "bg-slate-100 text-slate-700 border-slate-200", category: isZh ? "\u7D00\u9304" : "Log", metric: "", desc: ev.notes || "" };
}
function BabyCareView({
  member,
  events,
  family,
  showChildcareTip,
  onDismissChildcareTip,
  onGoToSettings,
  onSelectMember,
  onBack,
  onSave,
  onDelete,
  onSaveVital,
  logs,
  cases,
  formatTemp,
  t,
  lang,
  vaccines = [],
  moods = [],
  onSaveVaccine,
  onDeleteVaccine,
  onSaveMood,
  onDeleteMood
}) {
  const [dayStr, setDayStr] = useState(getLocalDateString());
  const [viewMode, setViewMode] = useState("day");
  const [historyFilter, setHistoryFilter] = useState("all");
  const [historySearch, setHistorySearch] = useState("");
  const [histDate, setHistDate] = useState(""); // YYYY-MM-DD day filter for All History

  const babyMembers = useMemo(() => (family || []).slice(), [family]);
  const [showCal, setShowCal] = useState(false);
  const [formOpen, setFormOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [monthCursor, setMonthCursor] = useState(() => dayStr.slice(0, 7));
  const [importPreview, setImportPreview] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const importFileRef = React.useRef(null);
  const memberAge = getMemberAge(member);
  const memberRole = member && typeof member.role === "string" ? member.role.trim().toLowerCase() : "";
  const isAdultCare = isAdultMember(member);
  const isChildCare = isChildcareMember(member);
  const isOlder = isChildCare && (memberAge != null ? memberAge >= 4 : memberRole === "child");
  // polish.6 adult vitals form state (safe optional fields on log records)
  const [vitalBpSys, setVitalBpSys] = useState("");
  const [vitalBpDia, setVitalBpDia] = useState("");
  const [vitalHr, setVitalHr] = useState("");
  const [vitalGlucose, setVitalGlucose] = useState("");
  const [vitalGlucoseCtx, setVitalGlucoseCtx] = useState("unspecified");
  const [vitalTemp, setVitalTemp] = useState("");
  const [vitalSpo2, setVitalSpo2] = useState("");
  const [vitalAt, setVitalAt] = useState(() => {
    const d = new Date();
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  });
  const [lastVitalInsight, setLastVitalInsight] = useState(null);
  const memberEvents = useMemo(() => (events || []).filter((e) => e.memberId === member.id), [events, member.id]);
  const memberVitalLogs = useMemo(() => {
    return (logs || []).filter((l) => {
      if (!l) return false;
      if (l.memberId === member.id) return true;
      const caseIds = new Set((cases || []).filter((c) => c && c.memberId === member.id).map((c) => c.id));
      return l.caseId && caseIds.has(l.caseId);
    }).sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
  }, [logs, cases, member.id]);
  const dayEvents = useMemo(() => {
    const focusDay = dayStr || getLocalDateString();
    return memberEvents.filter((e) => babyEventDay(e) === focusDay).sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [memberEvents, dayStr]);
  const [calOpen, setCalOpen] = useState(false);
  const [insightsScope, setInsightsScope] = useState("month"); // month | year
  const [insightMetric, setInsightMetric] = useState("sleep"); // sleep | milk | water | feeds | nappy
  const [adultInsightMetric, setAdultInsightMetric] = useState("bp"); // bp | hr | glucose | temp | spo2
  const [pickerOpen, setPickerOpen] = useState(null); // "year" | "month" | null
  const [insightsCursor, setInsightsCursor] = useState(() => (dayStr || getLocalDateString()).slice(0, 7)); // YYYY-MM or YYYY
  /** Optional daily goals per member: { [memberId]: { water?:ml, milk?:ml, feeds?:n, sleep?:min, nappy?:n } } */
  const [careGoalsAll, setCareGoalsAll] = useState({});
  const [goalEditOpen, setGoalEditOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState("");
  const [insightChartMode, setInsightChartMode] = useState("heat"); // heat | bars (month only)

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await idbGet("fam_health_care_goals");
        if (!cancelled && stored && typeof stored === "object") {
          setCareGoalsAll(stored);
          window.__famcareCareGoals = stored;
        }
      } catch (_) {}
    })();
    const onGoals = (ev) => {
      if (ev && ev.detail && typeof ev.detail === "object") {
        setCareGoalsAll(ev.detail);
        window.__famcareCareGoals = ev.detail;
      }
    };
    window.addEventListener("famcare-care-goals", onGoals);
    return () => {
      cancelled = true;
      window.removeEventListener("famcare-care-goals", onGoals);
    };
  }, []);

  // Prefer water metric for older children when switching to that member (only if still on default sleep)
  useEffect(() => {
    if (!member || !member.id) return;
    const age = getMemberAge(member);
    if (age != null && age >= 4) {
      setInsightMetric((m) => (m === "sleep" ? "water" : m));
    }
  }, [member && member.id]);

  const memberGoals = (careGoalsAll && careGoalsAll[member.id]) || {};
  const saveMemberGoal = async (metric, value) => {
    const nextAll = { ...(careGoalsAll || {}) };
    const nextMem = { ...(nextAll[member.id] || {}) };
    if (value == null || value === "" || isNaN(Number(value)) || Number(value) <= 0) {
      delete nextMem[metric];
    } else {
      nextMem[metric] = Number(value);
    }
    if (Object.keys(nextMem).length === 0) delete nextAll[member.id];
    else nextAll[member.id] = nextMem;
    setCareGoalsAll(nextAll);
    try {
      window.__famcareCareGoals = nextAll;
      if (window.__famcareSyncLocal) window.__famcareSyncLocal.careGoals = nextAll;
      await idbSet("fam_health_care_goals", nextAll);
    } catch (_) {}
  };

  const pad2i = (n) => String(n).padStart(2, "0");
  const shiftMonthKey = (ym, delta) => {
    const parts = String(ym || getLocalDateString()).slice(0, 7).split("-").map(Number);
    const y = parts[0] || new Date().getFullYear();
    const m = parts[1] || 1;
    const d = new Date(y, m - 1 + delta, 1);
    return d.getFullYear() + "-" + pad2i(d.getMonth() + 1);
  };
  const shiftDayStr = (day, delta) => {
    const base = day || getLocalDateString();
    const d = new Date(base + "T12:00:00");
    if (isNaN(d.getTime())) return getLocalDateString();
    d.setDate(d.getDate() + delta);
    return getLocalDateString(d);
  };
  const daysInYm = (ym) => {
    const parts = String(ym || "").slice(0, 7).split("-").map(Number);
    const y = parts[0];
    const m = parts[1];
    if (!y || !m) return 30;
    return new Date(y, m, 0).getDate();
  };
  const isAbnormalNappy = (ev) => {
    if (!ev || ev.type !== "nappy") return false;
    const tags = (ev.statusTags || []).join(" ").toLowerCase();
    const notes = (ev.notes || "").toLowerCase();
    const blob = tags + " " + notes;
    const keys = ["diarrhea", "diarr", "constipat", "dark urine", "frequent", "腹瀉", "水樣", "便秘", "乾硬", "頻尿", "尿色偏深", "消化不良", "腹脹", "watery", "mucus", "blood"];
    if (/normal|正常/.test(blob) && !keys.some((k) => blob.includes(k))) return false;
    return keys.some((k) => blob.includes(k));
  };
  const memberFeverLogs = useMemo(() => {
    const caseIds = new Set((cases || []).filter((cs) => cs && cs.memberId === member.id).map((cs) => cs.id));
    return (logs || []).filter((l) => l && caseIds.has(l.caseId) && typeof hasValidTemp === "function" && hasValidTemp(l.tempC) && Number(l.tempC) >= 37.5);
  }, [logs, cases, member.id]);

  const insightsData = useMemo(() => {
    const getSleepMin = (e) => {
      if (!e || e.type !== "sleep") return 0;
      if (e.sleepStart && e.sleepEnd) {
        const a = new Date(e.sleepStart).getTime();
        const b = new Date(e.sleepEnd).getTime();
        if (!isNaN(a) && !isNaN(b) && b > a) return Math.round((b - a) / 60000);
      }
      return Number(e.durationMin) || Number(e.minutes) || 0;
    };
    const sleepSplit = (e) => {
      const mins = getSleepMin(e);
      if (!mins) return { night: 0, nap: 0 };
      let startH = 12;
      try { if (e.sleepStart) startH = new Date(e.sleepStart).getHours(); } catch (_) {}
      if (mins >= 90 || startH >= 20 || startH <= 5) return { night: mins, nap: 0 };
      return { night: 0, nap: mins };
    };
    const scope = insightsScope === "year" ? "year" : "month";
    let key = String(insightsCursor || getLocalDateString().slice(0, 7));
    if (scope === "year") key = key.slice(0, 4);
    else key = key.length >= 7 ? key.slice(0, 7) : getLocalDateString().slice(0, 7);
    const inPeriod = (day) => !!day && day.startsWith(key);
    const prevKey = scope === "year" ? String(Number(key) - 1) : shiftMonthKey(key, -1);
    const inPrev = (day) => !!day && day.startsWith(prevKey);
    const emptyBucket = () => ({ milkMl: 0, waterMl: 0, sleepMin: 0, nightMin: 0, napMin: 0, feeds: 0, nappyWet: 0, nappyDirty: 0, nappyAbnormal: 0, days: new Set() });
    const cur = emptyBucket();
    const prev = emptyBucket();
    const addEvent = (bucket, e) => {
      const day = babyEventDay(e);
      if (!day) return;
      bucket.days.add(day);
      if (e.type === "feed" && e.feedKind === "water") bucket.waterMl += Number(e.amountMl) || 0;
      else if (e.type === "feed") {
        bucket.milkMl += Number(e.amountMl) || 0;
        bucket.feeds += 1;
      } else if (e.type === "sleep") {
        const m = getSleepMin(e);
        bucket.sleepMin += m;
        const sp = sleepSplit(e);
        bucket.nightMin += sp.night;
        bucket.napMin += sp.nap;
      } else if (e.type === "nappy") {
        if (e.wet) bucket.nappyWet += 1;
        if (e.dirty) bucket.nappyDirty += 1;
        if (isAbnormalNappy(e)) bucket.nappyAbnormal += 1;
      }
    };
    (memberEvents || []).forEach((e) => {
      const day = babyEventDay(e);
      if (inPeriod(day)) addEvent(cur, e);
      else if (inPrev(day)) addEvent(prev, e);
    });
    const denomCur = Math.max(cur.days.size, 1);
    const denomPrev = Math.max(prev.days.size, 1);
    const avg = (bucket, field) => bucket[field] / denomCur;
    const avgP = (bucket, field) => bucket[field] / denomPrev;
    const pct = (a, b) => (prev.days.size >= 3 && b > 0 ? Math.round(((a - b) / b) * 100) : null);
    const series = [];
    if (scope === "month") {
      const n = daysInYm(key);
      for (let d = 1; d <= n; d++) {
        const day = key + "-" + pad2i(d);
        let milk = 0, water = 0, sleep = 0, feeds = 0, nappy = 0, night = 0, nap = 0;
        (memberEvents || []).forEach((e) => {
          if (babyEventDay(e) !== day) return;
          if (e.type === "feed" && e.feedKind === "water") water += Number(e.amountMl) || 0;
          else if (e.type === "feed") { milk += Number(e.amountMl) || 0; feeds += 1; }
          else if (e.type === "sleep") {
            const m = getSleepMin(e);
            sleep += m;
            const sp = sleepSplit(e);
            night += sp.night; nap += sp.nap;
          } else if (e.type === "nappy") nappy += 1;
        });
        series.push({ label: String(d), day, milk, water, sleep, feeds, nappy, night, nap });
      }
    } else {
      for (let m = 1; m <= 12; m++) {
        const ym = key + "-" + pad2i(m);
        let milk = 0, water = 0, sleep = 0, feeds = 0, nappy = 0, night = 0, nap = 0, days = new Set();
        (memberEvents || []).forEach((e) => {
          const day = babyEventDay(e);
          if (!day || !day.startsWith(ym)) return;
          days.add(day);
          if (e.type === "feed" && e.feedKind === "water") water += Number(e.amountMl) || 0;
          else if (e.type === "feed") { milk += Number(e.amountMl) || 0; feeds += 1; }
          else if (e.type === "sleep") {
            const mn = getSleepMin(e);
            sleep += mn;
            const sp = sleepSplit(e);
            night += sp.night; nap += sp.nap;
          } else if (e.type === "nappy") nappy += 1;
        });
        series.push({ label: pad2i(m), day: ym + "-01", ym, milk, water, sleep, feeds, nappy, night, nap, activeDays: days.size });
      }
    }
    const stickers = {};
    (memberEvents || []).forEach((e) => {
      const day = babyEventDay(e);
      if (!inPeriod(day)) return;
      if (!stickers[day]) stickers[day] = { fever: false, nappy: false, hasLog: true };
      else stickers[day].hasLog = true;
      if (isAbnormalNappy(e)) stickers[day].nappy = true;
    });
    let feverDays = 0;
    (memberFeverLogs || []).forEach((l) => {
      const day = getLocalDateString(l.timestamp);
      if (!inPeriod(day)) return;
      if (!stickers[day]) stickers[day] = { fever: false, nappy: false, hasLog: false };
      if (!stickers[day].fever) { stickers[day].fever = true; feverDays += 1; }
    });
    // longest gap without logs in period (month only)
    let longestGap = 0;
    if (scope === "month") {
      const n = daysInYm(key);
      let gap = 0;
      const todayStr = getLocalDateString();
      for (let d = 1; d <= n; d++) {
        const day = key + "-" + pad2i(d);
        if (day > todayStr) break;
        if (cur.days.has(day)) gap = 0;
        else { gap += 1; if (gap > longestGap) longestGap = gap; }
      }
    }
    // growth snapshot
    const growths = (memberEvents || []).filter((e) => e && e.type === "growth" && e.memberId === member.id)
      .sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0));
    let growthSnap = null;
    if (growths.length) {
      const latest = growths[growths.length - 1];
      const prevG = growths.length > 1 ? growths[growths.length - 2] : null;
      const w = latest.weightKg != null && latest.weightKg !== "" ? Number(latest.weightKg) : null;
      const h = latest.heightCm != null && latest.heightCm !== "" ? Number(latest.heightCm) : null;
      const pw = prevG && prevG.weightKg != null && prevG.weightKg !== "" ? Number(prevG.weightKg) : null;
      const ph = prevG && prevG.heightCm != null && prevG.heightCm !== "" ? Number(prevG.heightCm) : null;
      growthSnap = {
        at: latest.at,
        weightKg: w,
        heightCm: h,
        weightDelta: w != null && pw != null && !isNaN(w) && !isNaN(pw) ? Math.round((w - pw) * 100) / 100 : null,
        heightDelta: h != null && ph != null && !isNaN(h) && !isNaN(ph) ? Math.round((h - ph) * 10) / 10 : null,
        count: growths.length
      };
    }
    const milkAvg = cur.milkMl / denomCur;
    const waterAvg = cur.waterMl / denomCur;
    const sleepAvg = cur.sleepMin / denomCur;
    const feedsAvg = cur.feeds / denomCur;
    const nappyAvg = (cur.nappyWet + cur.nappyDirty) / denomCur;
    return {
      key, prevKey, scope,
      milkAvg, waterAvg, sleepAvg, feedsAvg, nappyAvg,
      nightAvg: cur.nightMin / denomCur,
      napAvg: cur.napMin / denomCur,
      milkPct: pct(milkAvg, prev.milkMl / denomPrev),
      waterPct: pct(waterAvg, prev.waterMl / denomPrev),
      sleepPct: pct(sleepAvg, prev.sleepMin / denomPrev),
      feedsPct: pct(feedsAvg, prev.feeds / denomPrev),
      nappyPct: pct(nappyAvg, (prev.nappyWet + prev.nappyDirty) / denomPrev),
      activeDays: cur.days.size,
      feverDays,
      nappyAbnormal: cur.nappyAbnormal,
      nappyWet: cur.nappyWet,
      nappyDirty: cur.nappyDirty,
      feedsTotal: cur.feeds,
      longestGap,
      series, stickers, growthSnap,
      prevActiveDays: prev.days.size
    };
  }, [memberEvents, memberFeverLogs, insightsScope, insightsCursor, member.id]);

  const allSortedEvents = useMemo(() => {
    return [...memberEvents].sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [memberEvents]);
  const filteredHistoryEvents = useMemo(() => {
    return allSortedEvents.filter((ev) => {
      if (historyFilter !== "all" && ev.type !== historyFilter) return false;
      const day = babyEventDay(ev);
      if (histDate && day !== histDate) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const title = formatBabyEventTitle(ev, lang, memberAge).toLowerCase();
        const notes = (ev.notes || "").toLowerCase();
        const tags = (ev.statusTags || []).join(" ").toLowerCase();
        if (!title.includes(q) && !notes.includes(q) && !tags.includes(q)) return false;
      }
      return true;
    });
  }, [allSortedEvents, historyFilter, historySearch, histDate, lang, memberAge]);

  const historyGroupedByMonth = useMemo(() => {
    const groups = {};
    filteredHistoryEvents.forEach((ev) => {
      const day = babyEventDay(ev) || "";
      const ym = day.slice(0, 7) || "unknown";
      if (!groups[ym]) groups[ym] = [];
      groups[ym].push(ev);
    });
    return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map((ym) => ({ ym, events: groups[ym] }));
  }, [filteredHistoryEvents]);
  const feedCount = dayEvents.filter((e) => e.type === "feed").length;
  const mealFeedCount = dayEvents.filter((e) => e.type === "feed" && e.feedKind !== "water").length;
  const nappyCount = dayEvents.filter((e) => e.type === "nappy").length;
  const sleepCount = dayEvents.filter((e) => e.type === "sleep").length;
  const bathCount = dayEvents.filter((e) => e.type === "bath").length;
  const totalMilkMl = dayEvents.filter((e) => e.type === "feed" && e.feedKind !== "water" && e.amountMl).reduce((sum, e) => sum + Number(e.amountMl || 0), 0);
  const totalWaterMl = dayEvents.filter((e) => e.type === "feed" && e.feedKind === "water" && e.amountMl).reduce((sum, e) => sum + Number(e.amountMl || 0), 0);
  const totalMl = totalMilkMl + totalWaterMl;
  const wetCount = dayEvents.filter((e) => e.type === "nappy" && e.wet).length;
  const dirtyCount = dayEvents.filter((e) => e.type === "nappy" && e.dirty).length;
  const lastFeed = [...dayEvents].reverse().find((e) => e.type === "feed");
  const lastFeedLabel = lastFeed ? (() => {
    try {
      const d = new Date(lastFeed.at);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } catch (_) {
      return "\u2014";
    }
  })() : "\u2014";
  const totalSleepMinutes = useMemo(() => {
    return dayEvents.filter((e) => e.type === "sleep" && e.sleepStart && e.sleepEnd).reduce((sum, e) => {
      const a = new Date(e.sleepStart).getTime();
      const b = new Date(e.sleepEnd).getTime();
      if (!isNaN(a) && !isNaN(b) && b > a) {
        return sum + Math.round((b - a) / 6e4);
      }
      return sum;
    }, 0);
  }, [dayEvents]);
  const sleepDurationLabel = totalSleepMinutes > 0 ? Math.floor(totalSleepMinutes / 60) + "h " + totalSleepMinutes % 60 + "m" : "\u2014";

  /** Calendar-today progress for insight metric (always real today, not dayStr navigation) */
  const todayProgress = useMemo(() => {
    const metric = insightMetric || "sleep";
    const todayKey = getLocalDateString();
    const todayEvs = (memberEvents || [])
      .filter((e) => babyEventDay(e) === todayKey)
      .sort((a, b) => new Date(b.at || b.sleepEnd || 0) - new Date(a.at || a.sleepEnd || 0));
    const fmtTime = (iso) => {
      if (!iso) return null;
      try {
        const d = new Date(iso);
        if (isNaN(d.getTime())) return null;
        return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
      } catch (_) { return null; }
    };
    const getSleepMin = (e) => {
      if (!e || e.type !== "sleep") return 0;
      if (e.sleepStart && e.sleepEnd) {
        const a = new Date(e.sleepStart).getTime();
        const b = new Date(e.sleepEnd).getTime();
        if (!isNaN(a) && !isNaN(b) && b > a) return Math.round((b - a) / 60000);
      }
      return Number(e.durationMin) || Number(e.minutes) || 0;
    };
    let value = 0;
    let unit = "";
    let labelZh = "";
    let labelEn = "";
    let lastAt = null;
    let count = 0;
    if (metric === "water") {
      const waters = todayEvs.filter((e) => e.type === "feed" && e.feedKind === "water");
      value = waters.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
      unit = "ml";
      labelZh = "喝水";
      labelEn = "Water";
      count = waters.length;
      lastAt = waters.length ? waters[0].at : null;
    } else if (metric === "milk") {
      const milks = todayEvs.filter((e) => e.type === "feed" && e.feedKind !== "water");
      value = milks.reduce((s, e) => s + (Number(e.amountMl) || 0), 0);
      unit = "ml";
      labelZh = "奶量";
      labelEn = "Milk";
      count = milks.length;
      lastAt = milks.length ? milks[0].at : null;
    } else if (metric === "feeds") {
      const feeds = todayEvs.filter((e) => e.type === "feed" && e.feedKind !== "water");
      value = feeds.length;
      unit = isOlder ? (lang === "zh" ? "餐" : "meals") : (lang === "zh" ? "次" : "feeds");
      labelZh = isOlder ? "餐次" : "餵食";
      labelEn = isOlder ? "Meals" : "Feeds";
      count = feeds.length;
      lastAt = feeds.length ? feeds[0].at : null;
    } else if (metric === "nappy") {
      const naps = todayEvs.filter((e) => e.type === "nappy");
      value = naps.length;
      unit = isOlder ? (lang === "zh" ? "次" : "x") : (lang === "zh" ? "片" : "x");
      labelZh = isOlder ? "排泄" : "尿片";
      labelEn = isOlder ? "Toilet" : "Nappy";
      count = naps.length;
      lastAt = naps.length ? naps[0].at : null;
    } else {
      const sleeps = todayEvs.filter((e) => e.type === "sleep");
      value = sleeps.reduce((s, e) => s + getSleepMin(e), 0);
      unit = "min";
      labelZh = "睡眠";
      labelEn = "Sleep";
      count = sleeps.length;
      lastAt = sleeps.length ? (sleeps[0].sleepEnd || sleeps[0].at) : null;
    }
    const goal = memberGoals && memberGoals[metric] != null ? Number(memberGoals[metric]) : null;
    const hasGoal = goal != null && !isNaN(goal) && goal > 0;
    const pct = hasGoal ? Math.min(100, Math.round((value / goal) * 100)) : null;
    const displayValue = metric === "sleep" && value > 0
      ? (Math.floor(value / 60) + "h" + (value % 60 ? String(value % 60).padStart(2, "0") + "m" : ""))
      : String(Math.round(value));
    const displayGoal = hasGoal
      ? (metric === "sleep"
        ? (Math.floor(goal / 60) + "h" + (goal % 60 ? String(goal % 60).padStart(2, "0") + "m" : ""))
        : String(goal))
      : null;
    return {
      metric, value, unit, count, goal: hasGoal ? goal : null, pct,
      label: lang === "zh" ? labelZh : labelEn,
      lastTime: fmtTime(lastAt),
      displayValue, displayGoal
    };
  }, [insightMetric, memberEvents, memberGoals, isOlder, lang]);

  const growthRecords = useMemo(() => {
    return memberEvents.filter((e) => e.type === "growth").sort((a, b) => new Date(a.at) - new Date(b.at));
  }, [memberEvents]);
  const growthChart = useMemo(() => {
    const series = (key) => {
      const rows = growthRecords.filter((g) => g[key] != null && g[key] !== "" && !isNaN(Number(g[key])));
      if (rows.length < 1) return null;
      const vals = rows.map((g) => Number(g[key]));
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      const span = Math.max(maxV - minV, 0.1);
      return rows.map((g) => {
        const v = Number(g[key]);
        return { id: g.id, at: g.at, value: v, pct: (v - minV) / span * 100, weight: g.weightKg, height: g.heightCm, head: g.headCm };
      });
    };
    const weight = series("weightKg");
    const height = series("heightCm");
    const head = series("headCm");
    if (!weight && !height && !head) return null;
    return { weight, height, head };
  }, [growthRecords]);
  const shiftDay = (delta) => {
    const d = /* @__PURE__ */ new Date(dayStr + "T12:00:00");
    d.setDate(d.getDate() + delta);
    const ns = getLocalDateString(d);
    setDayStr(ns);
    setMonthCursor(ns.slice(0, 7));
  };
  const openCreate = (type) => {
    setEditing(null);
    setFormOpen(type);
  };
  const openEdit = (ev) => {
    setDetail(null);
    setEditing(ev);
    setFormOpen(ev.type);
  };
  const eventDotClass = (ev) => {
    if (ev.type === "feed") return "bg-[#D5C6E0]";
    if (ev.type === "sleep") return "bg-indigo-400";
    if (ev.type === "growth") return "bg-emerald-500";
    if (ev.type === "bath") return "bg-sakura-500";
    if (ev.wet && ev.dirty) return "bg-violet-400";
    if (ev.dirty) return "bg-amber-400";
    if (ev.wet) return "bg-sky-400";
    return "bg-slate-300";
  };
  const monthGrid = useMemo(() => {
    const [y, m] = monthCursor.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const byDay = {};
    memberEvents.forEach((ev) => {
      const d = babyEventDay(ev);
      if (!d || !d.startsWith(monthCursor)) return;
      if (!byDay[d]) byDay[d] = { feed: 0, nappy: 0, sleep: 0, growth: 0, bath: 0 };
      if (ev.type === "feed") byDay[d].feed++;
      else if (ev.type === "nappy") byDay[d].nappy++;
      else if (ev.type === "sleep") byDay[d].sleep++;
      else if (ev.type === "growth") byDay[d].growth++;
      else if (ev.type === "bath") byDay[d].bath++;
    });
    const cells = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const ds = monthCursor + "-" + String(day).padStart(2, "0");
      cells.push({ day, ds, stats: byDay[ds] || null });
    }
    return cells;
  }, [monthCursor, memberEvents]);
  const shiftMonth = (delta) => {
    const [y, m] = monthCursor.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonthCursor(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  };
  const jumpToday = () => {
    const t0 = getLocalDateString();
    setDayStr(t0);
    setMonthCursor(t0.slice(0, 7));
    setShowCal(false);
  };
  const applyTemplate = (tpl) => {
    const at = (/* @__PURE__ */ new Date()).toISOString();
    if (tpl === "f120") onSave({ memberId: member.id, type: "feed", at, feedKind: "formula", amountMl: 120 });
    else if (tpl === "f150") onSave({ memberId: member.id, type: "feed", at, feedKind: "formula", amountMl: 150 });
    else if (tpl === "b15") onSave({ memberId: member.id, type: "feed", at, feedKind: "breast", durationMin: 15 });
    else if (tpl === "bboth") onSave({ memberId: member.id, type: "feed", at, feedKind: "breast", durationMin: 20, side: "both" });
    else if (tpl === "solid") onSave({ memberId: member.id, type: "feed", at, feedKind: "solid", foodNote: lang === "zh" ? "\u6B63\u9910" : "Regular meal" });
    else if (tpl === "breakfast") onSave({ memberId: member.id, type: "feed", at, feedKind: "breakfast", calories: 400, foodNote: lang === "zh" ? "\u65E9\u9910" : "Breakfast" });
    else if (tpl === "lunch") onSave({ memberId: member.id, type: "feed", at, feedKind: "lunch", calories: 650, foodNote: lang === "zh" ? "\u5348\u9910" : "Lunch" });
    else if (tpl === "dinner") onSave({ memberId: member.id, type: "feed", at, feedKind: "dinner", calories: 700, foodNote: lang === "zh" ? "\u665A\u9910" : "Dinner" });
    else if (tpl === "snack") onSave({ memberId: member.id, type: "feed", at, feedKind: "snack", calories: 200, foodNote: lang === "zh" ? "\u9EDE\u5FC3/\u5C0F\u98DF" : "Snack" });
    else if (tpl === "water250") onSave({ memberId: member.id, type: "feed", at, feedKind: "water", amountMl: 250, foodNote: lang === "zh" ? "\u98F2\u6C34 250ml" : "Water 250ml" });
    else if (tpl === "water500") onSave({ memberId: member.id, type: "feed", at, feedKind: "water", amountMl: 500, foodNote: lang === "zh" ? "\u98F2\u6C34 500ml" : "Water 500ml" });
    else if (tpl === "wet") onSave({ memberId: member.id, type: "nappy", at, wet: true, dirty: false });
    else if (tpl === "dirty") onSave({ memberId: member.id, type: "nappy", at, wet: false, dirty: true });
    else if (tpl === "both") onSave({ memberId: member.id, type: "nappy", at, wet: true, dirty: true });
    else if (tpl === "nap") {
      const end = /* @__PURE__ */ new Date();
      const start = new Date(end.getTime() - 60 * 6e4);
      onSave({ memberId: member.id, type: "sleep", at: end.toISOString(), sleepStart: start.toISOString(), sleepEnd: end.toISOString() });
    }
    setDayStr(getLocalDateString());
  };

  const parseChildcareJsonImport = (raw) => {
    const errors = [];
    let list = [];
    try {
      const data = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (Array.isArray(data)) list = data;
      else if (data && Array.isArray(data.babyEvents)) list = data.babyEvents;
      else if (data && Array.isArray(data.events)) list = data.events;
      else {
        errors.push(lang === "zh" ? "檔案必須是陣列或含 babyEvents 的物件" : "File must be an array or an object with babyEvents");
        return { events: [], errors };
      }
    } catch (e) {
      errors.push((lang === "zh" ? "檔案解析失敗: " : "Could not read file: ") + (e && e.message || String(e)));
      return { events: [], errors };
    }
    const out = [];
    list.forEach((row, idx) => {
      if (!row || typeof row !== "object") {
        errors.push("Row " + (idx + 1) + ": not an object");
        return;
      }
      const type = String(row.type || "").toLowerCase().trim();
      if (!["feed", "nappy", "sleep", "growth"].includes(type)) {
        errors.push("Row " + (idx + 1) + ": invalid type '" + row.type + "'");
        return;
      }
      const ev = {
        memberId: row.memberId || member.id,
        type,
        notes: row.notes || row.note || ""
      };
      // timestamps
      const toIso = (v) => {
        if (!v) return null;
        if (typeof v === "number") return new Date(v).toISOString();
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d.toISOString();
      };
      if (type === "sleep") {
        const ss = toIso(row.sleepStart || row.start);
        const se = toIso(row.sleepEnd || row.end);
        if (!ss || !se) {
          errors.push("Row " + (idx + 1) + ": sleep needs sleepStart & sleepEnd");
          return;
        }
        ev.sleepStart = ss;
        ev.sleepEnd = se;
        ev.at = se;
      } else {
        const at = toIso(row.at || row.time || row.datetime || row.date);
        if (!at) {
          errors.push("Row " + (idx + 1) + ": missing at/time");
          return;
        }
        ev.at = at;
      }
      if (type === "feed") {
        ev.feedKind = row.feedKind || row.kind || "formula";
        if (row.amountMl != null) ev.amountMl = Number(row.amountMl);
        if (row.durationMin != null) ev.durationMin = Number(row.durationMin);
        if (row.side) ev.side = row.side;
        if (row.calories != null) ev.calories = Number(row.calories);
        if (row.foodNote) ev.foodNote = row.foodNote;
      } else if (type === "nappy") {
        ev.wet = !!(row.wet === true || row.wet === "true" || row.wet === 1 || row.wet === "1");
        ev.dirty = !!(row.dirty === true || row.dirty === "true" || row.dirty === 1 || row.dirty === "1");
      } else if (type === "growth") {
        if (row.weightKg != null) ev.weightKg = Number(row.weightKg);
        if (row.heightCm != null) ev.heightCm = Number(row.heightCm);
        if (row.headCm != null) ev.headCm = Number(row.headCm);
      }
      if (row.id) ev.id = String(row.id);
      out.push(ev);
    });
    return { events: out, errors };
  };

  const handleImportFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target && e.target.result;
      const result = parseChildcareJsonImport(text);
      if (!result.events.length) {
        setImportPreview({ events: [], errors: result.errors.length ? result.errors : [t.babyImportEmpty || "No valid events"] });
        return;
      }
      setImportPreview(result);
    };
    reader.onerror = () => setImportPreview({ events: [], errors: [t.babyImportFail || "Could not read file"] });
    reader.readAsText(file);
  };

  const confirmImport = () => {
    if (!importPreview || !importPreview.events.length) return;
    importPreview.events.forEach((ev) => onSave(ev));
    const n = importPreview.events.length;
    setImportPreview(null);
    setDayStr(getLocalDateString());
    // toast via parent if available — simple alert fallback
    try {
      // parent showToast is not passed; rely on onSave toasts
    } catch (_) {}
  };

  const previewText = feedCount || nappyCount || sleepCount || bathCount ? (lang === "zh"
    ? `${feedCount} ${isOlder ? "飲食" : "餵哺"} · ${nappyCount} ${isOlder ? "排泄" : "換片"}` + (sleepCount ? ` · ${sleepCount} 睡眠` : "") + (!isOlder && bathCount ? ` · ${bathCount} 洗澡` : "")
    : `${feedCount} ${isOlder ? "meals" : "feeds"} · ${nappyCount} ${isOlder ? "excretion" : "nappies"}` + (sleepCount ? ` · ${sleepCount} sleep` : "") + (!isOlder && bathCount ? ` · ${bathCount} bath` : ""))
    : lang === "zh" ? "今日尚無記錄" : "No events today";
  const dateLabel = (() => {
    try {
      const [y, m, d] = dayStr.split("-").map(Number);
      if (lang === "zh") return `${y}\u5E74${m}\u6708${d}\u65E5`;
      return dayStr;
    } catch (_) {
      return dayStr;
    }
  })();
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-4 childcare-theme childcare-compact" }, (isChildCare && showChildcareTip) && /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl border border-[#D5C6E0] bg-gradient-to-r from-[#E7F2EC] via-white to-[#FFF8F5] p-3.5 flex items-start gap-3 shadow-sm" }, /* @__PURE__ */ React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#E7F2EC] text-[#C89B6E] flex items-center justify-center shrink-0 text-lg" }, "\u{1F4A1}"), /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-[#3B3146]" }, lang === "zh" ? "\u5152\u7AE5\u7167\u9867\u63D0\u793A" : "Childcare Guide & Tips"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#C89B6E] mt-0.5 leading-relaxed" }, lang === "zh" ? "\u8A18\u9304\u9935\u98DF\u3001\u6392\u6CC4\u3001\u7761\u7720\u8207\u751F\u9577\u3002\u5982\u9700\u67E5\u770B\u8A73\u7D30\u64CD\u4F5C\u6307\u5F15\uFF0C\u53EF\u524D\u5F80\u300C\u8A2D\u5B9A \u2192 \u4F7F\u7528\u8AAA\u660E\u300D\u91CD\u65B0\u958B\u555F\u5C0E\u89BD\u3002" : "Track meals, excretion, sleep, and growth. You can revisit the step-by-step walkthrough in Settings anytime."), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        if (onGoToSettings) onGoToSettings();
        else onBack();
      },
      className: "mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#C89B6E] hover:text-[#3B3146] underline underline-offset-2"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-3.5 h-3.5" }),
    /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u524D\u5F80\u8A2D\u5B9A\u67E5\u770B\u5152\u7AE5\u5C0E\u89BD" : "Go to Settings for guides")
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: onDismissChildcareTip,
      className: "text-slate-400 hover:text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center -mr-1 -mt-1",
      "aria-label": "Dismiss"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" })
  )),
  (!isAdultCare && !isChildCare) && /* @__PURE__ */ React.createElement("div", { className: "neo-card p-5 text-center space-y-2 border border-[#EADBC6]", "data-care-unconfigured": "1" },
    /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#2C241E]" }, lang === "zh" ? "未設定照護模式" : "Care mode not configured"),
    /* @__PURE__ */ React.createElement("p", { className: "text-xs text-[#6B5E55]" }, lang === "zh" ? "請先在成員資料設定出生日期／年齡或角色，系統先會開啟對應嘅兒童或成人照護模組。" : "Set date of birth, age, or role in member profile to enable child or adult care modules.")
  ),
  /* @__PURE__ */ React.createElement(MemberPageHeader, {
    member,
    family: babyMembers.length ? babyMembers : family,
    cases,
    pageLabel: isAdultCare ? (lang === "zh" ? "照護中心" : "Care Center") : isChildCare ? (t.babyCare || (lang === "zh" ? "兒童照顧" : "Childcare")) : (lang === "zh" ? "照護中心" : "Care Center"),
    pageBadge: isAdultCare ? (lang === "zh" ? "成人模式" : "Adult mode") : isChildCare ? (isOlder ? (lang === "zh" ? "4\u201319 \u6B72\u6A21\u5F0F" : "Ages 4\u201319") : (lang === "zh" ? "0\u20133 \u6B72\u6A21\u5F0F" : "Ages 0\u20133")) : (lang === "zh" ? "未設定模式" : "Not configured"),
    summaryText: isChildCare ? previewText : (isAdultCare ? (lang === "zh" ? "成人生命徵象" : "Adult vitals") : (lang === "zh" ? "未設定" : "Unconfigured")),
    subtitle: (isAdultCare ? (lang === "zh" ? "成人生命徵象與健康記錄" : "Adult vitals & health notes") : isChildCare ? (t.babyCareSub || (lang === "zh" ? "飲食、排泄與成長記錄" : "Feeding, excretion & growth")) : (lang === "zh" ? "請先設定年齡或角色" : "Set age or role first")) + (formatMemberAgeLabel(member, lang) ? ` · ${formatMemberAgeLabel(member, lang)}` : ""),
    onSelectMember,
    onBack,
    lang,
    t
  }),
  isAdultCare && /* @__PURE__ */ React.createElement(React.Fragment, null,
    /* Adult tabs: 記錄 | 洞察 | 工具 */
    /* @__PURE__ */ React.createElement("div", { className: "m3-seg", role: "tablist", "aria-label": lang === "zh" ? "成人照護檢視" : "Adult care views", "data-adult-vitals": "1" },
      /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "day", onClick: () => setViewMode("day"), className: viewMode === "day" ? "is-active" : "" },
        lang === "zh" ? "記錄" : "Log"),
      /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "history", onClick: () => setViewMode("history"), className: viewMode === "history" ? "is-active" : "" },
        lang === "zh" ? "洞察" : "Insights"),
      /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "tools", onClick: () => setViewMode("tools"), className: viewMode === "tools" ? "is-active" : "" },
        lang === "zh" ? "工具" : "Tools")
    ),
    viewMode === "day" ? /* @__PURE__ */ React.createElement("div", { className: "space-y-3" },
      /* Latest reading strip */
      (() => {
        const latest = memberVitalLogs[0] || null;
        if (!latest) return null;
        const chips = [];
        if (latest.bpSys != null || latest.bpDia != null) {
          const c = classifyBP(latest.bpSys, latest.bpDia);
          chips.push({ key: "bp", label: lang === "zh" ? "血壓" : "BP", val: (latest.bpSys != null ? latest.bpSys : "—") + "/" + (latest.bpDia != null ? latest.bpDia : "—"), cls: c.cls, status: lang === "zh" ? c.labelZh : c.labelEn });
        }
        if (latest.heartRate != null) {
          const c = classifyHR(latest.heartRate);
          chips.push({ key: "hr", label: lang === "zh" ? "心跳" : "HR", val: String(latest.heartRate), cls: c.cls, status: lang === "zh" ? c.labelZh : c.labelEn });
        }
        if (latest.glucose != null) {
          const c = classifyGlucose(latest.glucose, latest.glucoseContext || "unspecified");
          chips.push({ key: "glu", label: lang === "zh" ? "血糖" : "Glu", val: String(latest.glucose), cls: c.cls, status: lang === "zh" ? c.labelZh : c.labelEn });
        }
        if (hasValidTemp(latest.tempC)) {
          chips.push({ key: "temp", label: lang === "zh" ? "體溫" : "Temp", val: formatTemp ? formatTemp(latest.tempC) : (latest.tempC + "°C"), cls: "text-slate-700 bg-slate-50 border-slate-200", status: "" });
        }
        if (latest.spo2 != null) {
          const c = classifySpO2(latest.spo2);
          chips.push({ key: "spo2", label: lang === "zh" ? "血氧" : "SpO₂", val: latest.spo2 + "%", cls: c.cls, status: lang === "zh" ? c.labelZh : c.labelEn });
        }
        if (!chips.length) return null;
        let when = "";
        try {
          const d = new Date(latest.timestamp);
          if (!isNaN(d.getTime())) {
            when = lang === "zh"
              ? (d.getMonth() + 1) + "月" + d.getDate() + "日 " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
              : d.toLocaleString();
          }
        } catch (_) {}
        return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3 space-y-2 border border-[#EADBC6]" },
          /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" },
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-extrabold text-[#2C241E]" }, lang === "zh" ? "最近一次記錄" : "Latest reading"),
            when ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#6B5E55]" }, when) : null
          ),
          /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" },
            chips.map((ch) => /* @__PURE__ */ React.createElement("div", { key: ch.key, className: "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold " + ch.cls },
              /* @__PURE__ */ React.createElement("span", { className: "opacity-70" }, ch.label),
              /* @__PURE__ */ React.createElement("span", null, ch.val),
              ch.status ? /* @__PURE__ */ React.createElement("span", { className: "opacity-80 font-semibold" }, "· " + ch.status) : null
            ))
          )
        );
      })(),
      /* Log form */
      /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-3 border border-[#D5C6E0]" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" },
          /* @__PURE__ */ React.createElement("div", { className: "w-9 h-9 rounded-xl bg-[#EFE7F5] text-[#7E6896] flex items-center justify-center" },
            /* @__PURE__ */ React.createElement(Icon, { name: "HeartPulse", className: "w-5 h-5" })),
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
            /* @__PURE__ */ React.createElement("p", { className: "text-sm font-extrabold text-[#2C241E]" }, lang === "zh" ? "記錄生命徵象" : "Log vitals"),
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#6B5E55]" }, lang === "zh" ? "血壓 · 心跳 · 血糖 · 體溫 · 血氧（可選）" : "BP · HR · Glucose · Temp · SpO₂ (opt.)")
          )
        ),
        /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "時間" : "Time",
          /* @__PURE__ */ React.createElement("input", { type: "datetime-local", value: vitalAt, onChange: (e) => setVitalAt(e.target.value), className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2 text-sm" })),
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "收縮壓 mmHg" : "Systolic mmHg",
            /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "numeric", value: vitalBpSys, onChange: (e) => setVitalBpSys(e.target.value), placeholder: "120", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" })),
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "舒張壓 mmHg" : "Diastolic mmHg",
            /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "numeric", value: vitalBpDia, onChange: (e) => setVitalBpDia(e.target.value), placeholder: "80", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" }))
        ),
        (vitalBpSys || vitalBpDia) ? /* @__PURE__ */ React.createElement("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold " + classifyBP(vitalBpSys, vitalBpDia).cls },
          /* @__PURE__ */ React.createElement(Icon, { name: classifyBP(vitalBpSys, vitalBpDia).icon, className: "w-3.5 h-3.5" }),
          lang === "zh" ? classifyBP(vitalBpSys, vitalBpDia).labelZh : classifyBP(vitalBpSys, vitalBpDia).labelEn) : null,
        /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "心跳 bpm" : "Heart rate bpm",
          /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "numeric", value: vitalHr, onChange: (e) => setVitalHr(e.target.value), placeholder: "72", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" })),
        vitalHr ? /* @__PURE__ */ React.createElement("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold " + classifyHR(vitalHr).cls },
          /* @__PURE__ */ React.createElement(Icon, { name: classifyHR(vitalHr).icon, className: "w-3.5 h-3.5" }),
          lang === "zh" ? classifyHR(vitalHr).labelZh : classifyHR(vitalHr).labelEn) : null,
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "血糖 mmol/L" : "Glucose mmol/L",
            /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "decimal", step: "0.1", value: vitalGlucose, onChange: (e) => setVitalGlucose(e.target.value), placeholder: "5.5", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" })),
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "情境" : "Context",
            /* @__PURE__ */ React.createElement("select", { value: vitalGlucoseCtx, onChange: (e) => setVitalGlucoseCtx(e.target.value), className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-sm font-semibold" },
              /* @__PURE__ */ React.createElement("option", { value: "unspecified" }, lang === "zh" ? "未指定" : "Unspecified"),
              /* @__PURE__ */ React.createElement("option", { value: "fasting" }, lang === "zh" ? "空腹" : "Fasting"),
              /* @__PURE__ */ React.createElement("option", { value: "postprandial" }, lang === "zh" ? "餐後" : "Post-meal")))
        ),
        vitalGlucose ? /* @__PURE__ */ React.createElement("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold " + classifyGlucose(vitalGlucose, vitalGlucoseCtx).cls },
          /* @__PURE__ */ React.createElement(Icon, { name: classifyGlucose(vitalGlucose, vitalGlucoseCtx).icon, className: "w-3.5 h-3.5" }),
          lang === "zh" ? classifyGlucose(vitalGlucose, vitalGlucoseCtx).labelZh : classifyGlucose(vitalGlucose, vitalGlucoseCtx).labelEn) : null,
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "體溫 °C" : "Temp °C",
            /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "decimal", step: "0.1", value: vitalTemp, onChange: (e) => setVitalTemp(e.target.value), placeholder: "36.5", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" })),
          /* @__PURE__ */ React.createElement("label", { className: "block text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "血氧 %（可選）" : "SpO₂ % (opt.)",
            /* @__PURE__ */ React.createElement("input", { type: "number", inputMode: "numeric", value: vitalSpo2, onChange: (e) => setVitalSpo2(e.target.value), placeholder: "98", className: "mt-1 w-full rounded-xl border border-[#D5C6E0] px-3 py-2.5 text-base font-bold" }))
        ),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => {
            if (!onSaveVital) return;
            const bpSysN = vitalBpSys !== "" ? Number(vitalBpSys) : null;
            const bpDiaN = vitalBpDia !== "" ? Number(vitalBpDia) : null;
            const hrN = vitalHr !== "" ? Number(vitalHr) : null;
            const gluN = vitalGlucose !== "" ? Number(vitalGlucose) : null;
            const tempN = vitalTemp !== "" ? Number(vitalTemp) : null;
            const spo2N = vitalSpo2 !== "" ? Number(vitalSpo2) : null;
            if (bpSysN == null && bpDiaN == null && hrN == null && gluN == null && tempN == null && spo2N == null) return;
            const saved = {
              id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              memberId: member.id,
              caseId: null,
              timestamp: vitalAt ? new Date(vitalAt).toISOString() : new Date().toISOString(),
              tempC: tempN,
              bpSys: bpSysN,
              bpDia: bpDiaN,
              heartRate: hrN,
              glucose: gluN,
              glucoseContext: gluN != null ? vitalGlucoseCtx : null,
              spo2: spo2N,
              symptoms: [],
              notes: ""
            };
            onSaveVital(saved);
            if (window.FamCareVitalInsights && window.FamCareVitalInsights.insightsForLog) {
              setLastVitalInsight(window.FamCareVitalInsights.insightsForLog(saved, memberVitalLogs, lang));
            }
            setVitalBpSys(""); setVitalBpDia(""); setVitalHr(""); setVitalGlucose(""); setVitalGlucoseCtx("unspecified"); setVitalTemp(""); setVitalSpo2("");
          },
          className: "w-full fc-btn-primary fc-large-action rounded-2xl font-extrabold text-sm py-3"
        }, lang === "zh" ? "儲存生命徵象" : "Save vitals"),
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500 leading-relaxed" },
          (window.FamCareVitalInsights && (lang === "zh" ? window.FamCareVitalInsights.DISCLAIMER_ZH : window.FamCareVitalInsights.DISCLAIMER_EN))
            || (lang === "zh" ? "僅供記錄與參考，唔代替醫療診斷。如有不適請諮詢醫生。" : "For personal logging only — not a medical diagnosis.")
        )
      )
    ) : viewMode === "history" ? /* Insights page */
    /* @__PURE__ */ React.createElement("div", { className: "space-y-3", "data-adult-insights": "1" },
      (() => {
        const VI = window.FamCareVitalInsights;
        const logs = memberVitalLogs || [];
        const latest = logs[0] || null;
        const pack = lastVitalInsight || (VI && latest ? VI.insightsForLog(latest, logs, lang) : null);
        const summary = VI && VI.memberAbnormalSummary ? VI.memberAbnormalSummary(logs, lang) : null;
        const metrics = [
          { key: "bp", zh: "血壓", en: "Blood pressure", unit: "mmHg" },
          { key: "hr", zh: "心跳", en: "Heart rate", unit: "bpm" },
          { key: "glucose", zh: "血糖", en: "Glucose", unit: "mmol/L" },
          { key: "temp", zh: "體溫", en: "Temperature", unit: "°C" },
          { key: "spo2", zh: "血氧", en: "SpO₂", unit: "%" }
        ];
        const mkey = metrics.some((m) => m.key === adultInsightMetric) ? adultInsightMetric : "bp";
        const ins = pack && pack[mkey] ? pack[mkey] : null;
        const c = ins && ins.classification ? ins.classification : { key: "na", labelZh: "—", labelEn: "—", icon: "Activity", cls: "text-slate-500 bg-slate-50 border-slate-200" };
        // Build series (up to 14 points, oldest→newest). BP keeps sys + dia for dual lines.
        const series = logs.map((l) => {
          let v = null;
          let sys = null;
          let dia = null;
          let label = "";
          if (mkey === "bp" && (l.bpSys != null || l.bpDia != null)) {
            sys = l.bpSys != null && !isNaN(Number(l.bpSys)) ? Number(l.bpSys) : null;
            dia = l.bpDia != null && !isNaN(Number(l.bpDia)) ? Number(l.bpDia) : null;
            v = sys != null ? sys : dia;
            label = (sys != null ? sys : "—") + "/" + (dia != null ? dia : "—");
          } else if (mkey === "hr" && l.heartRate != null) {
            v = Number(l.heartRate); label = String(l.heartRate);
          } else if (mkey === "glucose" && l.glucose != null) {
            v = Number(l.glucose); label = String(l.glucose);
          } else if (mkey === "temp" && hasValidTemp(l.tempC)) {
            v = Number(l.tempC); label = String(l.tempC);
          } else if (mkey === "spo2" && l.spo2 != null) {
            v = Number(l.spo2); label = String(l.spo2);
          }
          return { at: l.timestamp, v, sys, dia, label, log: l };
        }).filter((p) => {
          if (mkey === "bp") return p.sys != null || p.dia != null;
          return p.v != null && !isNaN(p.v);
        }).slice(0, 14).reverse();
        const rangeVals = [];
        series.forEach((p) => {
          if (mkey === "bp") {
            if (p.sys != null) rangeVals.push(p.sys);
            if (p.dia != null) rangeVals.push(p.dia);
          } else if (p.v != null) rangeVals.push(p.v);
        });
        const maxV = rangeVals.length ? Math.max.apply(null, rangeVals) : 1;
        const minV = rangeVals.length ? Math.min.apply(null, rangeVals) : 0;
        const span = Math.max(maxV - minV, 1);
        const fmtWhen = (iso) => {
          try {
            const d = new Date(iso);
            if (isNaN(d.getTime())) return "";
            return lang === "zh"
              ? (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
              : d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
          } catch (_) { return ""; }
        };
        const valueLabel = (() => {
          if (!latest) return lang === "zh" ? "未記錄" : "Not logged";
          if (mkey === "bp" && (latest.bpSys != null || latest.bpDia != null)) return (latest.bpSys != null ? latest.bpSys : "—") + "/" + (latest.bpDia != null ? latest.bpDia : "—") + " mmHg";
          if (mkey === "hr" && latest.heartRate != null) return latest.heartRate + " bpm";
          if (mkey === "glucose" && latest.glucose != null) return latest.glucose + " mmol/L";
          if (mkey === "temp" && hasValidTemp(latest.tempC)) return (formatTemp ? formatTemp(latest.tempC) : latest.tempC + "°C");
          if (mkey === "spo2" && latest.spo2 != null) return latest.spo2 + "%";
          return lang === "zh" ? "未記錄" : "Not logged";
        })();

        return /* @__PURE__ */ React.createElement(React.Fragment, null,
          /* Overall summary */
          /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 border border-[#EADBC6] space-y-2" },
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" },
              /* @__PURE__ */ React.createElement("div", { className: "w-9 h-9 rounded-xl " + (summary && summary.hasAbnormal ? "bg-amber-50 text-amber-800" : "bg-[#E7F2EC] text-[#3B3146]") + " flex items-center justify-center" },
                /* @__PURE__ */ React.createElement(Icon, { name: summary && summary.hasAbnormal ? "AlertTriangle" : "CheckCircle2", className: "w-5 h-5" })),
              /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
                /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" },
                  /* @__PURE__ */ React.createElement("p", { className: "text-sm font-extrabold text-[#2C241E]" }, lang === "zh" ? "整體概況" : "Overview"),
                  /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#6B5E55] leading-snug" },
                    !logs.length
                      ? (lang === "zh" ? "尚未有生命徵象記錄" : "No vital logs yet")
                      : (lang === "zh"
                          ? ("共 " + logs.length + " 筆生命徵象記錄")
                          : (logs.length + " vital log(s)"))
                  ),
                  !logs.length ? /* @__PURE__ */ React.createElement("button", {
                    type: "button",
                    onClick: () => setViewMode("day"),
                    className: "mt-2 inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 rounded-full bg-[#C89B6E] text-white text-[11px] font-bold shadow-sm"
                  }, lang === "zh" ? "前往記錄" : "Go to Log") : null
                )
              )
            ),
            summary && summary.hasAbnormal && summary.items && summary.items.length
              ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" },
                  summary.items.map((it) => /* @__PURE__ */ React.createElement("button", {
                    key: it.kind,
                    type: "button",
                    onClick: () => setAdultInsightMetric(it.kind),
                    className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold " + (it.classification && it.classification.cls || "")
                  }, lang === "zh" ? ({ bp: "血壓", hr: "心跳", glucose: "血糖", temp: "體溫", spo2: "血氧" }[it.kind] || it.kind) : it.kind.toUpperCase(),
                    " · ", it.classification ? (lang === "zh" ? it.classification.labelZh : it.classification.labelEn) : "")
                  )
                )
              : null
          ),
          /* Metric selector */
          /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" },
            metrics.map((m) => /* @__PURE__ */ React.createElement("button", {
              key: m.key,
              type: "button",
              onClick: () => setAdultInsightMetric(m.key),
              className: "min-h-[44px] px-3.5 py-2 rounded-full text-[11px] font-bold border transition " + (mkey === m.key ? "bg-[#C89B6E] text-white border-[#C89B6E] shadow-sm" : "bg-white text-[#2C241E] border-[#EADBC6] hover:border-[#C89B6E]/50")
            }, lang === "zh" ? m.zh : m.en))
          ),
          /* Selected metric — data only (no coaching / next-step copy) */
          /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-1.5 border border-[#D5C6E0]" },
            /* @__PURE__ */ React.createElement("div", { className: "flex items-start justify-between gap-2" },
              /* @__PURE__ */ React.createElement("div", null,
                /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-[#C89B6E]" }, lang === "zh" ? (metrics.find((x) => x.key === mkey) || {}).zh : (metrics.find((x) => x.key === mkey) || {}).en),
                /* @__PURE__ */ React.createElement("p", { className: "text-xl font-extrabold text-[#2C241E] mt-0.5" }, valueLabel)
              ),
              c.key !== "na" ? /* @__PURE__ */ React.createElement("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 " + c.cls },
                /* @__PURE__ */ React.createElement(Icon, { name: c.icon || "Activity", className: "w-3.5 h-3.5" }),
                lang === "zh" ? c.labelZh : c.labelEn
              ) : null
            ),
            latest && fmtWhen(latest.timestamp) ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#6B5E55]" }, (lang === "zh" ? "最近：" : "Latest: ") + fmtWhen(latest.timestamp)) : /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-[#6B5E55]" }, lang === "zh" ? "尚未有此項目記錄" : "No readings for this metric yet")
          ),
          /* Line chart trend */
          series.length > 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 border border-[#EADBC6] space-y-2" },
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" },
              /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-extrabold text-[#2C241E]" }, lang === "zh" ? "近期趨勢" : "Recent trend"),
              /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500" }, lang === "zh" ? (series.length + " 筆") : (series.length + " pts"))
            ),
            (() => {
              const W = 320, H = 128, padL = 28, padR = 10, padT = 14, padB = 24;
              const plotW = W - padL - padR, plotH = H - padT - padB;
              const n = series.length;
              const xAt = (i) => padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
              const yAt = (val) => padT + (1 - ((val - minV) / span)) * plotH;
              const yTicks = [minV, (minV + maxV) / 2, maxV].map((v) => Math.round(v * 10) / 10);
              const isBp = mkey === "bp";
              const sysPts = isBp ? series.map((p, i) => p.sys != null ? { x: xAt(i), y: yAt(p.sys), p } : null).filter(Boolean) : [];
              const diaPts = isBp ? series.map((p, i) => p.dia != null ? { x: xAt(i), y: yAt(p.dia), p } : null).filter(Boolean) : [];
              const singlePts = !isBp ? series.map((p, i) => ({ x: xAt(i), y: yAt(p.v), p })) : [];
              const polyOf = (pts) => pts.map((pt) => pt.x.toFixed(1) + "," + pt.y.toFixed(1)).join(" ");
              const colSys = "#C89B6E";
              const colDia = "#7E6896";
              const colSingle = "#C89B6E";
              return /* @__PURE__ */ React.createElement(React.Fragment, null,
                isBp ? /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3 text-[10px] font-bold" },
                  /* @__PURE__ */ React.createElement("span", { className: "inline-flex items-center gap-1.5" },
                    /* @__PURE__ */ React.createElement("span", { className: "w-3 h-1 rounded-full", style: { background: colSys } }),
                    lang === "zh" ? "上壓（收縮）" : "Systolic"),
                  /* @__PURE__ */ React.createElement("span", { className: "inline-flex items-center gap-1.5" },
                    /* @__PURE__ */ React.createElement("span", { className: "w-3 h-1 rounded-full", style: { background: colDia } }),
                    lang === "zh" ? "下壓（舒張）" : "Diastolic")
                ) : null,
                /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 " + W + " " + H, className: "w-full h-auto", role: "img", "aria-label": lang === "zh" ? "趨勢折線圖" : "Trend line chart" },
                  [0, 0.5, 1].map((t, i) => {
                    const y = padT + t * plotH;
                    return /* @__PURE__ */ React.createElement("line", { key: "g" + i, x1: padL, y1: y, x2: padL + plotW, y2: y, stroke: "#EADBC6", strokeWidth: 1, strokeDasharray: t === 1 || t === 0 ? "0" : "3 3" });
                  }),
                  yTicks.map((v, i) => {
                    const y = yAt(v);
                    return /* @__PURE__ */ React.createElement("text", { key: "yl" + i, x: padL - 4, y: y + 3, textAnchor: "end", fontSize: 9, fill: "#6B5E55" }, String(v));
                  }),
                  isBp ? /* @__PURE__ */ React.createElement(React.Fragment, null,
                    sysPts.length > 1 ? /* @__PURE__ */ React.createElement("polyline", { points: polyOf(sysPts), fill: "none", stroke: colSys, strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" }) : null,
                    diaPts.length > 1 ? /* @__PURE__ */ React.createElement("polyline", { points: polyOf(diaPts), fill: "none", stroke: colDia, strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" }) : null,
                    sysPts.map((pt, i) => /* @__PURE__ */ React.createElement("circle", { key: "s" + i, cx: pt.x, cy: pt.y, r: 3.2, fill: "#fff", stroke: colSys, strokeWidth: 2 })),
                    diaPts.map((pt, i) => /* @__PURE__ */ React.createElement("circle", { key: "d" + i, cx: pt.x, cy: pt.y, r: 3.2, fill: "#fff", stroke: colDia, strokeWidth: 2 })),
                    sysPts.length ? /* @__PURE__ */ React.createElement("text", { x: sysPts[sysPts.length - 1].x, y: sysPts[sysPts.length - 1].y - 8, textAnchor: "middle", fontSize: 9, fontWeight: 700, fill: colSys }, series[series.length - 1].sys != null ? String(series[series.length - 1].sys) : "") : null,
                    diaPts.length ? /* @__PURE__ */ React.createElement("text", { x: diaPts[diaPts.length - 1].x, y: diaPts[diaPts.length - 1].y + 14, textAnchor: "middle", fontSize: 9, fontWeight: 700, fill: colDia }, series[series.length - 1].dia != null ? String(series[series.length - 1].dia) : "") : null
                  ) : /* @__PURE__ */ React.createElement(React.Fragment, null,
                    singlePts.length > 1 ? /* @__PURE__ */ React.createElement("polyline", { points: polyOf(singlePts), fill: "none", stroke: colSingle, strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" }) : null,
                    singlePts.map((pt, i) => /* @__PURE__ */ React.createElement(React.Fragment, { key: "p" + i },
                      /* @__PURE__ */ React.createElement("circle", { cx: pt.x, cy: pt.y, r: 3.5, fill: "#fff", stroke: colSingle, strokeWidth: 2 }),
                      i === singlePts.length - 1 ? /* @__PURE__ */ React.createElement("text", { x: pt.x, y: pt.y - 8, textAnchor: "middle", fontSize: 9, fontWeight: 700, fill: "#2C241E" }, pt.p.label) : null
                    ))
                  ),
                  series.length ? /* @__PURE__ */ React.createElement("text", { x: xAt(0), y: H - 6, textAnchor: series.length === 1 ? "middle" : "start", fontSize: 9, fill: "#6B5E55" }, fmtWhen(series[0].at).split(" ")[0] || "") : null,
                  series.length > 1 ? /* @__PURE__ */ React.createElement("text", { x: xAt(series.length - 1), y: H - 6, textAnchor: "end", fontSize: 9, fill: "#6B5E55" }, fmtWhen(series[series.length - 1].at).split(" ")[0] || "") : null
                )
              );
            })(),
            /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500" }, lang === "zh" ? "左舊右新" : "Oldest → newest")
          ) : null,
          /* History list */
          /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 border border-[#EADBC6] space-y-2" },
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-extrabold text-[#2C241E]" }, lang === "zh" ? "記錄歷史" : "History"),
            !logs.length
              ? /* @__PURE__ */ React.createElement("div", { className: "py-4 text-center space-y-2" },
                  /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-[#6B5E55]" }, lang === "zh" ? "暫無記錄" : "No logs yet"),
                  /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setViewMode("day"), className: "inline-flex min-h-[44px] items-center px-3.5 rounded-full bg-[#C89B6E] text-white text-[11px] font-bold" }, lang === "zh" ? "前往記錄" : "Go to Log")
                )
              : /* @__PURE__ */ React.createElement("div", { className: "space-y-2 max-h-64 overflow-y-auto m3-scroll" },
                  logs.slice(0, 20).map((l) => {
                    const bits = [];
                    if (l.bpSys != null || l.bpDia != null) bits.push((lang === "zh" ? "血壓 " : "BP ") + (l.bpSys != null ? l.bpSys : "—") + "/" + (l.bpDia != null ? l.bpDia : "—"));
                    if (l.heartRate != null) bits.push((lang === "zh" ? "心跳 " : "HR ") + l.heartRate);
                    if (l.glucose != null) bits.push((lang === "zh" ? "血糖 " : "Glu ") + l.glucose);
                    if (hasValidTemp(l.tempC)) bits.push((lang === "zh" ? "體溫 " : "T ") + l.tempC);
                    if (l.spo2 != null) bits.push("SpO₂ " + l.spo2);
                    return /* @__PURE__ */ React.createElement("div", { key: l.id || l.timestamp, className: "rounded-xl border border-[#F0E6D8] bg-[#FDFBF8] px-3 py-2" },
                      /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-semibold text-[#C89B6E]" }, fmtWhen(l.timestamp)),
                      /* @__PURE__ */ React.createElement("p", { className: "text-[12px] font-bold text-[#2C241E] mt-0.5 leading-snug" }, bits.join(" · ") || (lang === "zh" ? "（空記錄）" : "(empty)"))
                    );
                  })
                )
          ),
          /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500 leading-relaxed px-0.5" },
            (VI && (lang === "zh" ? VI.DISCLAIMER_ZH : VI.DISCLAIMER_EN))
              || (lang === "zh" ? "僅供記錄與參考，唔代替醫療診斷。如有不適請諮詢醫生。" : "For personal logging only — not a medical diagnosis.")
          )
        );
      })()
    ) : /* Adult advanced tools */
    /* @__PURE__ */ React.createElement("div", { className: "space-y-3", "data-adult-tools": "1" },
      /* @__PURE__ */ React.createElement("p", { className: "m3-section-title" }, lang === "zh" ? "進階照護工具" : "Care tools"),
      /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A] -mt-1 mb-1 px-0.5" },
        lang === "zh" ? "心情與疫苗記錄集中於此，保持「記錄／洞察」簡潔。" : "Mood and vaccine logs live here so Log / Insights stay focused."),
      window.FamCareExtra ? /* @__PURE__ */ React.createElement(React.Fragment, null,
        /* @__PURE__ */ React.createElement(window.FamCareExtra.MoodQuickLog, { member, moods, onSave: onSaveMood, onDelete: onDeleteMood, lang }),
        /* @__PURE__ */ React.createElement(window.FamCareExtra.VaccinationLog, { member, vaccines, onSave: onSaveVaccine, onDelete: onDeleteVaccine, lang })
      ) : /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-400" }, lang === "zh" ? "工具模組未載入" : "Tools module not loaded")
    )
  ),
  isChildCare && /* @__PURE__ */ React.createElement(React.Fragment, null, /* Material 3 segmented control */
  /* @__PURE__ */ React.createElement("div", { className: "m3-seg", role: "tablist", "aria-label": lang === "zh" ? "兒童照護檢視" : "Childcare views" },
    /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "day", onClick: () => setViewMode("day"), className: viewMode === "day" ? "is-active" : "" },
      lang === "zh" ? "今日" : "Today"),
    /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "history", onClick: () => setViewMode("history"), className: viewMode === "history" ? "is-active" : "" },
      lang === "zh" ? "洞察" : "Insights"),
    /* @__PURE__ */ React.createElement("button", { type: "button", role: "tab", "aria-selected": viewMode === "tools", onClick: () => setViewMode("tools"), className: viewMode === "tools" ? "is-active" : "" },
      lang === "zh" ? "工具" : "Tools")
  ), viewMode === "day" ? /* @__PURE__ */ React.createElement(React.Fragment, null,
    /* @__PURE__ */ React.createElement("div", { className: "neo-card overflow-hidden" },
      /* collapsed day bar */
      /* day nav row */
      /* @__PURE__ */ React.createElement("div", { className: "px-2 pt-2 pb-1 flex items-center gap-1" },
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          "aria-label": lang === "zh" ? "前一天" : "Previous day",
          onClick: () => { setDayStr(shiftDayStr(dayStr, -1)); setMonthCursor(shiftDayStr(dayStr, -1).slice(0, 7)); },
          className: "neo-btn w-10 h-10 rounded-xl flex items-center justify-center text-[#C89B6E] shrink-0"
        }, /* @__PURE__ */ React.createElement(Icon, { name: "ChevronLeft", className: "w-5 h-5" })),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => setCalOpen((v) => !v),
          className: "flex-1 min-w-0 px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[#FAF5EB]/80 transition"
        },
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex items-center gap-2" },
            /* @__PURE__ */ React.createElement(Icon, { name: "Calendar", className: "w-4 h-4 text-[#C89B6E] shrink-0" }),
            /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
              /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-[#C89B6E]" }, lang === "zh" ? "日曆" : "Calendar"),
              /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146] truncate" },
                dayStr === getLocalDateString() ? (lang === "zh" ? "今天" : "Today") : dayStr,
                /* @__PURE__ */ React.createElement("span", { className: "ml-2 text-[11px] font-semibold text-[#C89B6E]" }, dayEvents.length, " ", lang === "zh" ? "筆" : "logs")
              )
            )
          ),
          /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 shrink-0" },
            dayStr !== getLocalDateString() ? /* @__PURE__ */ React.createElement("span", {
              role: "button",
              onClick: (e) => { e.stopPropagation(); setDayStr(getLocalDateString()); setMonthCursor(getLocalDateString().slice(0, 7)); },
              className: "text-[10px] font-bold text-[#3B3146] bg-[#D5C6E0] px-2 py-1 rounded-full"
            }, lang === "zh" ? "今天" : "Today") : null,
            /* @__PURE__ */ React.createElement(Icon, { name: calOpen ? "ChevronUp" : "ChevronDown", className: "w-4 h-4 text-[#C89B6E]" })
          )
        ),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          "aria-label": lang === "zh" ? "後一天" : "Next day",
          onClick: () => { setDayStr(shiftDayStr(dayStr, 1)); setMonthCursor(shiftDayStr(dayStr, 1).slice(0, 7)); },
          className: "neo-btn w-10 h-10 rounded-xl flex items-center justify-center text-[#C89B6E] shrink-0"
        }, /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-5 h-5" }))
      ),
      calOpen ? /* @__PURE__ */ React.createElement("div", { className: "px-3 pb-3 border-t border-[#D7B690]/50" },
        /* month nav */
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between py-2" },
          /* @__PURE__ */ React.createElement("button", { type: "button", className: "neo-btn px-2 py-1 text-xs font-bold text-[#C89B6E]", onClick: () => setMonthCursor(shiftMonthKey(monthCursor.slice(0, 7), -1)) }, "‹"),
          /* @__PURE__ */ React.createElement("span", { className: "text-xs font-bold text-[#3B3146]" }, monthCursor.slice(0, 7)),
          /* @__PURE__ */ React.createElement("button", { type: "button", className: "neo-btn px-2 py-1 text-xs font-bold text-[#C89B6E]", onClick: () => setMonthCursor(shiftMonthKey(monthCursor.slice(0, 7), 1)) }, "›")
        ),
        /* weekday headers */
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-7 gap-1 mb-1" },
          ...(lang === "zh" ? ["日","一","二","三","四","五","六"] : ["S","M","T","W","T","F","S"]).map((w, i) =>
            /* @__PURE__ */ React.createElement("div", { key: w + i, className: "text-center text-[10px] font-bold text-[#C89B6E] py-1" }, w)
          )
        ),
        /* days grid */
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-7 gap-1" },
          ...(() => {
            const ym = (monthCursor || dayStr).slice(0, 7);
            const [yy, mm] = ym.split("-").map(Number);
            const first = new Date(yy, mm - 1, 1);
            const startPad = first.getDay();
            const nDays = daysInYm(ym);
            const cells = [];
            for (let i = 0; i < startPad; i++) cells.push(/* @__PURE__ */ React.createElement("div", { key: "e" + i, className: "h-9" }));
            for (let d = 1; d <= nDays; d++) {
              const ds = ym + "-" + pad2i(d);
              const selected = ds === dayStr;
              const isToday = ds === getLocalDateString();
              const hasEv = memberEvents.some((e) => babyEventDay(e) === ds);
              cells.push(/* @__PURE__ */ React.createElement("button", {
                key: ds,
                type: "button",
                onClick: () => { setDayStr(ds); setCalOpen(false); },
                className: `h-9 rounded-xl text-[11px] font-semibold relative transition ${selected ? "bg-[#C89B6E] text-white shadow-sm" : isToday ? "bg-[#D5C6E0] text-[#3B3146]" : "text-[#3B3146] hover:bg-[#FAF5EB]"}`
              }, d, hasEv ? /* @__PURE__ */ React.createElement("span", { className: `absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${selected ? "bg-white" : "bg-[#D7B690]"}` }) : null));
            }
            return cells;
          })()
        )
      ) : null
    ),
    /* M3 Today summary + actions — aligned with Insights progress cards */
    /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 shadow-sm space-y-3" },
      /* @__PURE__ */ React.createElement("p", { className: "m3-section-title mb-0" }, t.babySummaryStrip || (lang === "zh" ? "今日摘要" : "Today at a glance")),
      /* Progress-style metric cards (match Insights widget language) */
      (() => {
        const goals = memberGoals || {};
        const pctOf = (val, g) => {
          const n = Number(g);
          if (!n || n <= 0 || isNaN(n)) return null;
          return Math.min(100, Math.round((Number(val) || 0) / n * 100));
        };
        // Build compact progress cards
        const cards = [];
        // Sleep
        {
          const goal = goals.sleep;
          const pct = pctOf(totalSleepMinutes, goal);
          const disp = sleepDurationLabel;
          cards.push({
            key: "sleep",
            icon: "😴",
            label: lang === "zh" ? "睡眠" : "Sleep",
            value: disp,
            sub: lastFeedLabel && lastFeedLabel !== "\u2014" && !isOlder
              ? ((lang === "zh" ? "上次餵食 " : "Last feed ") + lastFeedLabel)
              : (goal ? (lang === "zh" ? `目標 ${Math.floor(goal/60)}h` : `Goal ${Math.floor(goal/60)}h`) : (lang === "zh" ? "點擊記錄" : "Tap to log")),
            pct,
            onClick: () => openCreate("sleep")
          });
        }
        // Water / Milk
        if (isOlder) {
          const goal = goals.water;
          const pct = pctOf(totalWaterMl, goal);
          cards.push({
            key: "water",
            icon: "💧",
            label: lang === "zh" ? "喝水" : "Water",
            value: totalWaterMl ? totalWaterMl + " ml" : "—",
            sub: goal ? `${totalWaterMl || 0} / ${goal} ml` : (lang === "zh" ? "點擊記錄" : "Tap to log"),
            pct,
            onClick: () => applyTemplate("water250")
          });
        } else {
          const goal = goals.milk;
          const pct = pctOf(totalMilkMl, goal);
          cards.push({
            key: "milk",
            icon: "🍼",
            label: lang === "zh" ? "奶量" : "Milk",
            value: totalMilkMl ? totalMilkMl + " ml" : "—",
            sub: totalWaterMl
              ? ((lang === "zh" ? "水 " : "Water ") + totalWaterMl + " ml")
              : (goal ? `${totalMilkMl || 0} / ${goal} ml` : (lang === "zh" ? "點擊記錄" : "Tap to log")),
            pct,
            onClick: () => openCreate("feed")
          });
        }
        // Feeds / meals (exclude water logs)
        {
          const goal = goals.feeds;
          const pct = pctOf(mealFeedCount, goal);
          cards.push({
            key: "feeds",
            icon: isOlder ? "🍽️" : "🍼",
            label: isOlder ? (lang === "zh" ? "餐次" : "Meals") : (lang === "zh" ? "餵食" : "Feeds"),
            value: String(mealFeedCount),
            sub: goal ? `${mealFeedCount} / ${goal}` : (lang === "zh" ? "點擊記錄" : "Tap to log"),
            pct,
            onClick: () => openCreate("feed")
          });
        }
        // Nappy
        {
          const goal = goals.nappy;
          const pct = pctOf(nappyCount, goal);
          cards.push({
            key: "nappy",
            icon: "🧷",
            label: isOlder ? (lang === "zh" ? "排泄" : "Toilet") : (lang === "zh" ? "尿片" : "Nappy"),
            value: wetCount + "/" + dirtyCount,
            sub: goal ? `${nappyCount} / ${goal}` : (lang === "zh" ? `共 ${nappyCount} 次` : `${nappyCount} total`),
            pct,
            onClick: () => openCreate("nappy")
          });
        }
        // Bath (only if logged)
        if (!isOlder && bathCount > 0) {
          cards.push({
            key: "bath",
            icon: "🛁",
            label: lang === "zh" ? "沐浴" : "Bath",
            value: String(bathCount),
            sub: lang === "zh" ? "今日" : "Today",
            pct: null,
            onClick: () => openCreate("bath")
          });
        }
        // Temp if present
        const memberCaseIds = new Set((cases || []).filter((cs) => cs && cs.memberId === member.id).map((cs) => cs.id));
        const withTemp = (logs || []).filter((l) => hasValidTemp(l.tempC) && memberCaseIds.has(l.caseId)).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const latest = withTemp.length ? withTemp[withTemp.length - 1] : null;
        if (latest) {
          const st = getTempLevel(latest.tempC);
          cards.push({
            key: "temp",
            icon: "🌡️",
            label: t.latestTempLabel || (lang === "zh" ? "體溫" : "Temp"),
            value: formatTemp ? formatTemp(latest.tempC) : (latest.tempC + "°C"),
            sub: lang === "zh" ? st.labelZh : st.labelEn,
            pct: null,
            onClick: null,
            accent: st.text
          });
        }
        return /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          cards.map((c) => /* @__PURE__ */ React.createElement(c.onClick ? "button" : "div", {
            key: c.key,
            type: c.onClick ? "button" : undefined,
            onClick: c.onClick || undefined,
            className: "rounded-2xl border border-[#E8DFD2] bg-[#FFFbf5] p-3 text-left transition active:scale-[0.99] hover:border-amber-300"
          },
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 min-w-0" },
              /* @__PURE__ */ React.createElement("span", { className: "w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 text-sm" }, c.icon),
              /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" },
                /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-[#5E526A] truncate" }, c.label),
                /* @__PURE__ */ React.createElement("p", { className: `text-lg font-black leading-tight truncate ${c.accent || "text-[#3B3146]"}` }, c.value)
              ),
              c.pct != null
                ? /* @__PURE__ */ React.createElement("span", { className: "text-sm font-black text-amber-600 shrink-0" }, c.pct + "%")
                : null
            ),
            /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] mt-1 truncate" }, c.sub),
            c.pct != null
              ? /* @__PURE__ */ React.createElement("div", { className: "h-1.5 rounded-full bg-[#F0E8DC] overflow-hidden mt-2" },
                  /* @__PURE__ */ React.createElement("div", {
                    className: "h-full rounded-full",
                    style: { width: c.pct + "%", background: "linear-gradient(90deg, #F5C06A 0%, #E8A23A 100%)" }
                  })
                )
              : null
          ))
        );
      })(),
      /* Bulk input — M3 tonal */
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setBulkOpen(true),
        className: "w-full p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition rounded-2xl border border-[var(--m3-outline-variant)] bg-[var(--m3-primary-container)] hover:brightness-[0.98]"
      },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
          /* @__PURE__ */ React.createElement("div", { className: "w-10 h-10 rounded-full bg-[#C89B6E] flex items-center justify-center shrink-0 shadow-xs" },
            /* @__PURE__ */ React.createElement(Icon, { name: "ListPlus", className: "w-5 h-5 text-white" })
          ),
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
            /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146] truncate" }, lang === "zh" ? "批次輸入日常記錄" : "Bulk Input"),
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-[#5E526A] truncate" }, lang === "zh" ? "一次新增多筆如廁、睡眠、餐食與飲水" : "Log multiple Meal, Drink, Toilet & Sleep entries at once")
          )
        ),
        /* @__PURE__ */ React.createElement("span", { className: "neo-btn-primary px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0" }, lang === "zh" ? "開啟" : "Open")
      ),
      /* @__PURE__ */ React.createElement("div", { className: "space-y-2 pt-1" }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-[#C89B6E] px-0.5" }, t.babyQuickTemplates), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" }, isOlder ? [
    ["breakfast", lang === "zh" ? "\u65E9\u9910" : "Breakfast"],
    ["lunch", lang === "zh" ? "\u5348\u9910" : "Lunch"],
    ["dinner", lang === "zh" ? "\u665A\u9910" : "Dinner"],
    ["snack", lang === "zh" ? "\u5C0F\u98DF" : "Snack"],
    ["water250", lang === "zh" ? "\u98F2\u6C34 250ml" : "Water 250ml"],
    ["water500", lang === "zh" ? "\u98F2\u6C34 500ml" : "Water 500ml"],
    ["wet", lang === "zh" ? "\u5C0F\u4FBF" : "Urine"],
    ["dirty", lang === "zh" ? "\u5927\u4FBF" : "Stool"],
    ["both", lang === "zh" ? "\u5927\u5C0F\u4FBF" : "Urine + Stool"],
    ["nap", t.babyTplSleepNap]
  ].map(([k, lab]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: k,
      type: "button",
      onClick: () => applyTemplate(k),
      className: "text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-white border border-[#D5C6E0] text-[#4A5730] hover:bg-[#E7F2EC] transition"
    },
    lab
  )) : [
    ["f120", t.babyTplFormula120],
    ["f150", t.babyTplFormula150],
    ["b15", t.babyTplBreast15],
    ["bboth", t.babyTplBreastBoth],
    ["solid", t.babyTplSolid],
    ["wet", t.babyTplNappyWet],
    ["dirty", t.babyTplNappyDirty],
    ["both", t.babyTplNappyBoth],
    ["nap", t.babyTplSleepNap]
  ].map(([k, lab]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: k,
      type: "button",
      onClick: () => applyTemplate(k),
      className: "text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-white border border-[#D5C6E0] text-[#4A5730] hover:bg-[#E7F2EC] transition"
    },
    lab
  ))), /* M3 primary log actions */
      /* @__PURE__ */ React.createElement("p", { className: "m3-section-title" }, lang === "zh" ? "快速記錄" : "Quick log"),
      /* @__PURE__ */ React.createElement("div", { className: "m3-fab-row" },
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("feed"), className: "m3-fab-action" },
          /* @__PURE__ */ React.createElement("span", { className: "m3-fab-icon" }, isOlder ? "🍽️" : "🍼"),
          /* @__PURE__ */ React.createElement("span", null, isOlder ? (lang === "zh" ? "飲食" : "Meal") : (lang === "zh" ? "餵食" : "Feed"))
        ),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("nappy"), className: "m3-fab-action" },
          /* @__PURE__ */ React.createElement("span", { className: "m3-fab-icon" }, "💧"),
          /* @__PURE__ */ React.createElement("span", null, isOlder ? (lang === "zh" ? "排泄" : "Toilet") : (lang === "zh" ? "尿片" : "Nappy"))
        ),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("sleep"), className: "m3-fab-action" },
          /* @__PURE__ */ React.createElement("span", { className: "m3-fab-icon" }, "😴"),
          /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "睡眠" : "Sleep")
        ),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("growth"), className: "m3-fab-action" },
          /* @__PURE__ */ React.createElement("span", { className: "m3-fab-icon" }, "📏"),
          /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "生長" : "Growth")
        ),
        !isOlder ? /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("bath"), className: "m3-fab-action" },
          /* @__PURE__ */ React.createElement("span", { className: "m3-fab-icon" }, "🛁"),
          /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "沐浴" : "Bath")
        ) : null
      )
    )
  ),
  /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4" },
    /* @__PURE__ */ React.createElement("p", { className: "m3-section-title" }, lang === "zh" ? "今日時間軸" : "Today's timeline", " · ", dayEvents.length),
    /* @__PURE__ */ React.createElement(
    TimelineList,
    {
      theme: "matcha",
      order: "asc",
      items: mapChildcareEventsToTimelineItems(dayEvents, { lang, age: memberAge, onOpen: setDetail }),
      empty: /* @__PURE__ */ React.createElement("div", { className: "empty-state anim-fade-up" },
        /* @__PURE__ */ React.createElement("div", { className: "empty-icon" }, isOlder ? "🍽️" : "🍼"),
        /* @__PURE__ */ React.createElement("p", { className: "text-sm font-semibold text-slate-700" }, t.babyNoEvents),
        /* @__PURE__ */ React.createElement("p", { className: "label-meta" }, lang === "zh" ? "點下方按鈕開始記錄今天的照護" : "Use the buttons below to log today’s care"),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openCreate("feed"), className: "mt-1 min-h-[44px] px-4 rounded-xl bg-[#D5C6E0] text-white text-xs font-semibold" }, lang === "zh" ? "記錄飲食" : "Log a feed")
      )
    }
  )
  )) : viewMode === "tools" ? /* @__PURE__ */ React.createElement("div", { className: "space-y-3 childcare-compact" },
    /* @__PURE__ */ React.createElement("p", { className: "m3-section-title" }, lang === "zh" ? "進階照護工具" : "Care tools"),
    /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A] -mt-1 mb-1 px-0.5" },
      lang === "zh" ? "心情、疫苗、生長百分位與睡眠趨勢集中於此，保持今日頁簡潔。" : "Mood, vaccines, growth percentiles and sleep trends live here so Today stays focused."),
    window.FamCareExtra ? /* @__PURE__ */ React.createElement(React.Fragment, null,
      /* @__PURE__ */ React.createElement(window.FamCareExtra.MoodQuickLog, { member, moods, onSave: onSaveMood, onDelete: onDeleteMood, lang }),
      /* @__PURE__ */ React.createElement(window.FamCareExtra.VaccinationLog, { member, vaccines, onSave: onSaveVaccine, onDelete: onDeleteVaccine, lang }),
      /* @__PURE__ */ React.createElement(window.FamCareExtra.GrowthPercentileCard, { member, events, lang }),
      /* @__PURE__ */ React.createElement(window.FamCareExtra.SleepAnalyticsChart, { events, memberId: member.id, lang, daysBack: 14 })
    ) : /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-400" }, lang === "zh" ? "工具模組未載入" : "Tools module not loaded")
  ) : (
    /* Insights View — M3 P0/P1 redesign */
    /* @__PURE__ */ React.createElement("div", { className: "space-y-3 childcare-compact" },
      /* Period header */
      /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 space-y-3" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" },
          /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-[#3B3146]" }, lang === "zh" ? "洞察" : "Insights"),
          /* @__PURE__ */ React.createElement("div", { className: "m3-seg", style: { flex: "0 0 auto", minWidth: "8.5rem" } },
            /* @__PURE__ */ React.createElement("button", { type: "button", className: insightsScope === "month" ? "is-active" : "", onClick: () => { setInsightsScope("month"); const cur = (insightsCursor || getLocalDateString()); setInsightsCursor(cur.length >= 7 ? cur.slice(0, 7) : getLocalDateString().slice(0, 7)); } }, lang === "zh" ? "月" : "Month"),
            /* @__PURE__ */ React.createElement("button", { type: "button", className: insightsScope === "year" ? "is-active" : "", onClick: () => { setInsightsScope("year"); setInsightsCursor(String(insightsCursor || getLocalDateString()).slice(0, 4)); } }, lang === "zh" ? "年" : "Year")
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" },
          /* @__PURE__ */ React.createElement("button", { type: "button", className: "neo-btn w-10 h-10 rounded-full flex items-center justify-center text-[#C89B6E] shrink-0", onClick: () => {
            if (insightsScope === "year") setInsightsCursor(String(Number((insightsData && insightsData.key) || new Date().getFullYear()) - 1));
            else setInsightsCursor(shiftMonthKey((insightsData && insightsData.key) || getLocalDateString().slice(0, 7), -1));
          }, "aria-label": "Previous" }, /* @__PURE__ */ React.createElement(Icon, { name: "ChevronLeft", className: "w-5 h-5" })),
          /* @__PURE__ */ React.createElement("div", { className: "flex-1 text-center" },
            /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146]" }, insightsData ? insightsData.key : "—"),
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A]" },
              insightsData
                ? (lang === "zh"
                    ? `${insightsData.activeDays} 天有記錄` + (insightsScope === "month" ? ` · 最長空窗 ${insightsData.longestGap} 天` : "")
                    : `${insightsData.activeDays} days logged` + (insightsScope === "month" ? ` · longest gap ${insightsData.longestGap}d` : ""))
                : ""
            )
          ),
          /* @__PURE__ */ React.createElement("button", { type: "button", className: "neo-btn w-10 h-10 rounded-full flex items-center justify-center text-[#C89B6E] shrink-0", onClick: () => {
            if (insightsScope === "year") setInsightsCursor(String(Number((insightsData && insightsData.key) || new Date().getFullYear()) + 1));
            else setInsightsCursor(shiftMonthKey((insightsData && insightsData.key) || getLocalDateString().slice(0, 7), 1));
          }, "aria-label": "Next" }, /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-5 h-5" }))
        ),
        /* Hero story */
        insightsData && insightsData.activeDays > 0
          ? /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl bg-[var(--m3-primary-container)] px-3.5 py-3" },
              /* @__PURE__ */ React.createElement("p", { className: "text-sm font-semibold text-[#3B3146] leading-snug" }, (() => {
                const fmtSleep = (mins) => {
                  const m = Math.round(mins || 0);
                  if (m <= 0) return lang === "zh" ? "—" : "—";
                  const h = Math.floor(m / 60), r = m % 60;
                  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
                };
                const sp = insightsData.sleepPct;
                const sleepPart = fmtSleep(insightsData.sleepAvg);
                const delta = sp == null ? "" : (sp >= 0 ? ` (+${sp}%)` : ` (${sp}%)`);
                if (lang === "zh") {
                  return `睡眠日均 ${sleepPart}${delta}` + (insightsData.feverDays ? ` · 發燒 ${insightsData.feverDays} 天` : "");
                }
                return `Sleep avg ${sleepPart}${delta}` + (insightsData.feverDays ? ` · fever ${insightsData.feverDays}d` : "");
              })()),
              /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] mt-1" },
                lang === "zh" ? "個人記錄摘要，非臨床評估。百分比需上期至少 3 天有記錄。" : "Personal log summary — not a clinical assessment. % needs ≥3 days in the previous period."
              )
            )
          : /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl border border-dashed border-[#D5C6E0] px-3.5 py-4 text-center" },
              /* @__PURE__ */ React.createElement("p", { className: "text-sm font-semibold text-[#3B3146]" }, lang === "zh" ? "此期間尚無記錄" : "No logs in this period"),
              /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A] mt-1" }, lang === "zh" ? "到「今日」記錄餵食、睡眠或排泄後，洞察會在此累積。" : "Log feeds, sleep or nappies on Today to build insights here."),
              /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setViewMode("day"), className: "mt-2 neo-btn-primary px-4 py-2 text-xs font-bold rounded-full" }, lang === "zh" ? "前往今日" : "Go to Today")
            )
      ),

      /* Metric cards */
      insightsData && insightsData.activeDays > 0 ? /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-2" },
        (() => {
          const fmtSleep = (mins) => {
            const m = Math.round(mins || 0);
            if (m <= 0) return "—";
            const h = Math.floor(m / 60), r = m % 60;
            return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
          };
          const deltaNode = (p) => /* @__PURE__ */ React.createElement("span", { className: `text-[10px] font-bold ${p == null ? "text-slate-400" : p >= 0 ? "text-[#456C5B]" : "text-[#9E1515]"}` },
            p == null ? (lang === "zh" ? "無對比" : "n/a") : ((p >= 0 ? "+" : "") + p + "%")
          );
          const age = memberAge != null ? memberAge : 99;
          const cards = [];
          cards.push({ key: "sleep", label: lang === "zh" ? "睡眠日均" : "Sleep avg", value: fmtSleep(insightsData.sleepAvg), sub: lang === "zh" ? `夜 ${fmtSleep(insightsData.nightAvg)} · 午睡 ${fmtSleep(insightsData.napAvg)}` : `Night ${fmtSleep(insightsData.nightAvg)} · Nap ${fmtSleep(insightsData.napAvg)}`, pct: insightsData.sleepPct });
          if (age <= 3) cards.push({ key: "feeds", label: lang === "zh" ? "餵食次數" : "Feeds / day", value: (Math.round(insightsData.feedsAvg * 10) / 10).toString(), sub: lang === "zh" ? `共 ${insightsData.feedsTotal} 次` : `${insightsData.feedsTotal} total`, pct: insightsData.feedsPct });
          if (age < 1 || (age >= 1 && age <= 3)) cards.push({ key: "milk", label: lang === "zh" ? "奶量日均" : "Milk avg", value: Math.round(insightsData.milkAvg) + " ml", sub: "", pct: insightsData.milkPct });
          if (age >= 1) cards.push({ key: "water", label: lang === "zh" ? "水量日均" : "Water avg", value: Math.round(insightsData.waterAvg) + " ml", sub: "", pct: insightsData.waterPct });
          if (age > 3) cards.push({ key: "feeds", label: lang === "zh" ? "餐次日均" : "Meals / day", value: (Math.round(insightsData.feedsAvg * 10) / 10).toString(), sub: lang === "zh" ? `共 ${insightsData.feedsTotal} 次` : `${insightsData.feedsTotal} total`, pct: insightsData.feedsPct });
          cards.push({ key: "nappy", label: isOlder ? (lang === "zh" ? "排泄日均" : "Toilet / day") : (lang === "zh" ? "尿片日均" : "Nappy / day"), value: (Math.round(insightsData.nappyAvg * 10) / 10).toString(), sub: lang === "zh" ? `濕 ${insightsData.nappyWet} · 便 ${insightsData.nappyDirty}` : `Wet ${insightsData.nappyWet} · Dirty ${insightsData.nappyDirty}`, pct: insightsData.nappyPct });
          return cards.slice(0, 4).map((c) => /* @__PURE__ */ React.createElement("button", {
            key: c.key, type: "button",
            onClick: () => setInsightMetric(c.key === "feeds" ? "feeds" : c.key),
            className: `m3-stat text-left transition ${insightMetric === c.key || (c.key === "feeds" && insightMetric === "feeds") ? "ring-2 ring-[#7E6896]/40" : ""}`
          },
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-label" }, c.label),
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-value" }, c.value),
            c.sub ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] mt-0.5 truncate" }, c.sub) : null,
            /* @__PURE__ */ React.createElement("div", { className: "mt-1" }, deltaNode(c.pct))
          ));
        })()
      ) : null,

      /* Today progress widget (goal-aware) */
      /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 space-y-3" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" },
          /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 min-w-0" },
            /* @__PURE__ */ React.createElement("span", { className: "w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 text-sm" },
              todayProgress.metric === "water" ? "💧" : todayProgress.metric === "sleep" ? "😴" : todayProgress.metric === "nappy" ? "🧷" : "🍼"
            ),
            /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
              /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146] truncate" }, todayProgress.label),
              /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A]" },
                todayProgress.lastTime
                  ? (lang === "zh" ? `上次 ${todayProgress.lastTime}` : `Last ${todayProgress.lastTime}`)
                  : (lang === "zh" ? "今日尚無記錄" : "No logs today")
              )
            )
          ),
          /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 shrink-0" },
            /* @__PURE__ */ React.createElement("button", {
              type: "button",
              title: lang === "zh" ? "設定每日目標（選填）" : "Set optional daily goal",
              onClick: () => {
                setGoalDraft(todayProgress.goal != null ? String(todayProgress.goal) : "");
                setGoalEditOpen(true);
              },
              className: "w-9 h-9 rounded-full border border-[#D5C6E0] text-[#C89B6E] text-[11px] font-bold hover:bg-[#FAF5EB]"
            }, "🎯"),
            /* @__PURE__ */ React.createElement("button", {
              type: "button",
              "aria-label": lang === "zh" ? "新增記錄" : "Add log",
              onClick: () => {
                const m = todayProgress.metric;
                if (m === "water") applyTemplate("water250");
                else if (m === "nappy") openCreate("nappy");
                else if (m === "sleep") openCreate("sleep");
                else openCreate("feed");
              },
              className: "w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-lg font-bold leading-none flex items-center justify-center shadow-sm"
            }, "+")
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex items-end justify-between gap-3" },
          /* @__PURE__ */ React.createElement("div", null,
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A] font-semibold" },
              todayProgress.goal != null
                ? `${todayProgress.displayValue} / ${todayProgress.displayGoal}${todayProgress.metric === "sleep" || todayProgress.metric === "feeds" || todayProgress.metric === "nappy" ? "" : " " + todayProgress.unit}`
                : `${todayProgress.displayValue}${todayProgress.unit ? " " + todayProgress.unit : ""}`
            ),
            todayProgress.pct != null
              ? /* @__PURE__ */ React.createElement("p", { className: "text-3xl font-black text-amber-600 leading-none tracking-tight" }, todayProgress.pct + "%")
              : /* @__PURE__ */ React.createElement("p", { className: "text-3xl font-black text-[#3B3146] leading-none tracking-tight" }, todayProgress.displayValue)
          ),
          todayProgress.goal != null
            ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] text-right pb-1" }, lang === "zh" ? "可在目標中清除" : "Clear goal anytime")
            : /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] text-right pb-1" }, lang === "zh" ? "點 🎯 設定選填目標" : "Tap 🎯 for optional goal")
        ),
        /* Progress bar */
        /* @__PURE__ */ React.createElement("div", { className: "h-2.5 rounded-full bg-[#F0E8DC] overflow-hidden" },
          /* @__PURE__ */ React.createElement("div", {
            className: "h-full rounded-full transition-all",
            style: {
              width: (todayProgress.pct != null ? todayProgress.pct : (todayProgress.value > 0 ? 100 : 0)) + "%",
              background: "linear-gradient(90deg, #F5C06A 0%, #E8A23A 100%)"
            }
          })
        ),
        goalEditOpen ? /* @__PURE__ */ React.createElement("div", { className: "rounded-xl border border-[#D5C6E0] bg-[#FAF5EB] p-3 space-y-2" },
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-[#3B3146]" },
            lang === "zh"
              ? `每日目標（${todayProgress.label}${todayProgress.metric === "sleep" ? "，分鐘" : todayProgress.metric === "water" || todayProgress.metric === "milk" ? "，ml" : ""}）— 選填，非醫療建議`
              : `Daily goal for ${todayProgress.label}${todayProgress.metric === "sleep" ? " (minutes)" : todayProgress.metric === "water" || todayProgress.metric === "milk" ? " (ml)" : ""} — optional, not medical advice`
          ),
          /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" },
            /* @__PURE__ */ React.createElement("input", {
              type: "number",
              min: "0",
              inputMode: "numeric",
              value: goalDraft,
              onChange: (e) => setGoalDraft(e.target.value),
              placeholder: todayProgress.metric === "sleep" ? "720" : todayProgress.metric === "water" ? "1000" : "8",
              className: "flex-1 min-h-[40px] rounded-xl border border-[#D5C6E0] px-3 text-sm"
            }),
            /* @__PURE__ */ React.createElement("button", {
              type: "button",
              className: "px-3 rounded-xl bg-[#C89B6E] text-white text-xs font-bold",
              onClick: async () => {
                await saveMemberGoal(todayProgress.metric, goalDraft);
                setGoalEditOpen(false);
              }
            }, lang === "zh" ? "儲存" : "Save"),
            /* @__PURE__ */ React.createElement("button", {
              type: "button",
              className: "px-3 rounded-xl border border-[#D5C6E0] text-xs font-bold text-[#5E526A]",
              onClick: async () => {
                await saveMemberGoal(todayProgress.metric, "");
                setGoalDraft("");
                setGoalEditOpen(false);
              }
            }, lang === "zh" ? "清除" : "Clear")
          )
        ) : null
      ),

      /* Metric chips + heatmap / bars */
      insightsData ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 space-y-3" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" },
          /* @__PURE__ */ React.createElement("p", { className: "m3-section-title mb-0" }, lang === "zh" ? "趨勢" : "Trend"),
          insightsScope === "month" ? /* @__PURE__ */ React.createElement("div", { className: "m3-seg", style: { flex: "0 0 auto", minWidth: "7.5rem" } },
            /* @__PURE__ */ React.createElement("button", { type: "button", className: insightChartMode === "heat" ? "is-active" : "", onClick: () => setInsightChartMode("heat") }, lang === "zh" ? "日曆" : "Cal"),
            /* @__PURE__ */ React.createElement("button", { type: "button", className: insightChartMode === "bars" ? "is-active" : "", onClick: () => setInsightChartMode("bars") }, lang === "zh" ? "長條" : "Bars")
          ) : null
        ),
        /* @__PURE__ */ React.createElement("div", { className: "m3-chip-row" },
          (() => {
            const age = memberAge != null ? memberAge : 99;
            const chips = [{ id: "sleep", zh: "睡眠", en: "Sleep" }];
            if (age <= 3) chips.push({ id: "feeds", zh: "餵食", en: "Feeds" });
            if (age < 1 || age <= 3) chips.push({ id: "milk", zh: "奶量", en: "Milk" });
            if (age >= 1) chips.push({ id: "water", zh: "水", en: "Water" });
            if (age > 3) chips.push({ id: "feeds", zh: "餐次", en: "Meals" });
            chips.push({ id: "nappy", zh: isOlder ? "排泄" : "尿片", en: isOlder ? "Toilet" : "Nappy" });
            const seen = new Set();
            return chips.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true))).map((c) =>
              /* @__PURE__ */ React.createElement("button", {
                key: c.id, type: "button",
                onClick: () => setInsightMetric(c.id),
                className: `m3-filter-chip ${insightMetric === c.id ? "is-selected" : ""}`
              }, lang === "zh" ? c.zh : c.en)
            );
          })()
        ),

        /* Month heatmap calendar */
        insightsScope === "month" && insightChartMode === "heat" ? (() => {
          const metric = insightMetric || "sleep";
          const series = (insightsData && insightsData.series) || [];
          const vals = series.map((x) => metric === "nappy" ? (x.nappy || 0) : (x[metric] || 0));
          const maxV = Math.max(1, ...vals);
          const ym = (insightsData && insightsData.key) || getLocalDateString().slice(0, 7);
          const [yy, mm] = ym.split("-").map(Number);
          const first = new Date(yy, mm - 1, 1);
          const startPad = first.getDay(); // Sun=0
          const todayStrLocal = getLocalDateString();
          const weekLabels = lang === "zh" ? ["日","一","二","三","四","五","六"] : ["S","M","T","W","T","F","S"];
          const heatColor = (ratio) => {
            if (ratio <= 0) return "transparent";
            // amber intensity like reference widget
            if (ratio < 0.25) return "rgba(245, 192, 106, 0.35)";
            if (ratio < 0.5) return "rgba(245, 192, 106, 0.55)";
            if (ratio < 0.75) return "rgba(232, 162, 58, 0.75)";
            return "rgba(217, 140, 32, 0.95)";
          };
          const cells = [];
          const stickers = (insightsData && insightsData.stickers) || {};
          for (let i = 0; i < startPad; i++) cells.push(/* @__PURE__ */ React.createElement("div", { key: "pad" + i, className: "aspect-square" }));
          series.forEach((s) => {
            const raw = metric === "nappy" ? (s.nappy || 0) : (s[metric] || 0);
            const ratio = raw / maxV;
            const isToday = s.day === todayStrLocal;
            const isSel = s.day === dayStr;
            const st = stickers[s.day] || {};
            const flagBits = (st.fever ? "🌡️" : "") + (st.nappy ? "🧷" : "");
            const titleBits = [
              s.day + ": " + raw,
              st.fever ? (lang === "zh" ? "發燒" : "fever") : null,
              st.nappy ? (lang === "zh" ? "異常尿片" : "abnormal nappy") : null
            ].filter(Boolean).join(" · ");
            cells.push(/* @__PURE__ */ React.createElement("button", {
              key: s.day,
              type: "button",
              title: titleBits,
              onClick: () => { setDayStr(s.day); setViewMode("day"); },
              className: `aspect-square rounded-lg text-[10px] font-bold relative flex flex-col items-center justify-center transition border ${isSel ? "border-[#C89B6E] ring-2 ring-[#7E6896]/30" : isToday ? "border-amber-400" : (st.fever || st.nappy) ? "border-[#C89B6E]/40" : "border-transparent"}`,
              style: {
                background: raw ? heatColor(ratio) : ((st.fever || st.nappy) ? "rgba(233,224,240,0.85)" : (isToday ? "rgba(245,192,106,0.12)" : "rgba(0,0,0,0.03)")),
                color: ratio >= 0.5 ? "#3B3146" : "#5E526A"
              }
            },
              /* @__PURE__ */ React.createElement("span", { className: "leading-none" }, s.label),
              flagBits ? /* @__PURE__ */ React.createElement("span", { className: "text-[8px] leading-none mt-0.5" }, flagBits) : null
            ));
          });
          return /* @__PURE__ */ React.createElement("div", { className: "space-y-2" },
            /* Flag counts (merged from former Flags this month calendar) */
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap" },
              /* @__PURE__ */ React.createElement("span", { className: "m3-filter-chip is-selected text-[10px]" }, "🌡️ ", lang === "zh" ? `發燒 ${insightsData.feverDays || 0}` : `Fever ${insightsData.feverDays || 0}`),
              /* @__PURE__ */ React.createElement("span", { className: "m3-filter-chip text-[10px]" }, "🧷 ", lang === "zh" ? `異常 ${insightsData.nappyAbnormal || 0}` : `Nappy ${insightsData.nappyAbnormal || 0}`)
            ),
            /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-7 gap-1" },
              weekLabels.map((w, i) => /* @__PURE__ */ React.createElement("div", { key: w + i, className: "text-center text-[10px] font-bold text-[#C89B6E] py-0.5" }, w))
            ),
            /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-7 gap-1" }, cells),
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 pt-1" },
              /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A]" }, lang === "zh" ? "顏色越深＝數值越高 · 🌡️發燒 · 🧷異常尿片 · 點日期開今日" : "Darker = higher · 🌡️ fever · 🧷 abnormal nappy · tap day"),
              /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1" },
                /* @__PURE__ */ React.createElement("span", { className: "w-3 h-3 rounded", style: { background: "rgba(245,192,106,0.35)" } }),
                /* @__PURE__ */ React.createElement("span", { className: "w-3 h-3 rounded", style: { background: "rgba(245,192,106,0.55)" } }),
                /* @__PURE__ */ React.createElement("span", { className: "w-3 h-3 rounded", style: { background: "rgba(232,162,58,0.75)" } }),
                /* @__PURE__ */ React.createElement("span", { className: "w-3 h-3 rounded", style: { background: "rgba(217,140,32,0.95)" } })
              )
            )
          );
        })() : /* Bars (year always; month when mode=bars) */
        /* @__PURE__ */ React.createElement(React.Fragment, null,
          /* @__PURE__ */ React.createElement("div", { className: "flex items-end gap-0.5 h-28 mt-1" },
            ((insightsData && insightsData.series) || []).map((s, idx) => {
              const metric = insightMetric || "sleep";
              const raw = metric === "nappy" ? (s.nappy || 0) : (s[metric] || 0);
              const seriesVals = ((insightsData && insightsData.series) || []).map((x) => metric === "nappy" ? (x.nappy || 0) : (x[metric] || 0));
              const maxV = Math.max(1, ...seriesVals);
              const h = Math.max(raw ? 4 : 2, Math.round((raw / maxV) * 100));
              const title = s.day + ": " + raw;
              return /* @__PURE__ */ React.createElement("button", {
                key: metric + idx,
                type: "button",
                title,
                onClick: () => { if (insightsScope === "month" && s.day) { setDayStr(s.day); setViewMode("day"); } },
                className: "flex-1 flex flex-col items-center justify-end h-full min-w-0 gap-0.5 bg-transparent border-0 p-0",
                style: { cursor: insightsScope === "month" ? "pointer" : "default" }
              },
                /* @__PURE__ */ React.createElement("div", {
                  className: "w-full rounded-t-md min-w-0",
                  style: { height: h + "%", background: metric === "sleep" ? "#7E6896" : metric === "water" ? "#8FB8A6" : metric === "nappy" ? "#C49E72" : "#A893BC", opacity: raw ? 0.9 : 0.18 }
                }),
                (insightsScope === "month" ? (idx % 2 === 0 || idx === seriesVals.length - 1) : true)
                  ? /* @__PURE__ */ React.createElement("span", { className: "text-[8px] text-slate-400 truncate w-full text-center" }, s.label)
                  : /* @__PURE__ */ React.createElement("span", { className: "text-[8px] text-transparent" }, ".")
              );
            })
          ),
          /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A] text-center" },
            insightsScope === "month"
              ? (lang === "zh" ? "點長條可跳到該日「今日」檢視" : "Tap a bar to open that day on Today")
              : (lang === "zh" ? "年檢視為每月合計" : "Year view shows monthly totals")
          )
        )
      ) : null,

      /* Year monthly summary list */
      insightsData && insightsScope === "year" && insightsData.activeDays > 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 space-y-2" },
        /* @__PURE__ */ React.createElement("p", { className: "m3-section-title" }, lang === "zh" ? "每月摘要" : "Monthly summary"),
        ((insightsData && insightsData.series) || []).filter((s) => s.activeDays > 0).map((s) => {
          const fmtSleep = (mins) => {
            const m = Math.round(mins || 0);
            if (m <= 0) return "—";
            const h = Math.floor(m / 60), r = m % 60;
            return h ? `${h}h${r ? " " + r + "m" : ""}` : `${r}m`;
          };
          return /* @__PURE__ */ React.createElement("button", {
            key: s.ym || s.label,
            type: "button",
            onClick: () => { setInsightsScope("month"); setInsightsCursor((s.ym || (insightsData.key + "-" + s.label))); },
            className: "w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 bg-[var(--m3-surface-low)] border border-[var(--m3-outline-variant)] text-left hover:bg-[var(--m3-primary-container)] transition"
          },
            /* @__PURE__ */ React.createElement("div", null,
              /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146]" }, s.ym || s.label),
              /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A]" }, lang === "zh" ? `${s.activeDays} 天有記錄` : `${s.activeDays} days logged`)
            ),
            /* @__PURE__ */ React.createElement("div", { className: "text-right text-[11px] text-[#5E526A]" },
              /* @__PURE__ */ React.createElement("p", null, lang === "zh" ? "睡眠 " : "Sleep ", fmtSleep(s.sleep / Math.max(s.activeDays, 1))),
              /* @__PURE__ */ React.createElement("p", null, (s.feeds || 0) + (lang === "zh" ? " 次餵食" : " feeds"))
            )
          );
        })
      ) : null,

      /* Growth snapshot */
      insightsData && insightsData.growthSnap ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-3.5 space-y-2" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" },
          /* @__PURE__ */ React.createElement("p", { className: "m3-section-title mb-0" }, lang === "zh" ? "生長快照" : "Growth snapshot"),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setViewMode("tools"), className: "text-[11px] font-semibold text-[#C89B6E]" }, lang === "zh" ? "參考百分位 →" : "Percentiles →")
        ),
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          /* @__PURE__ */ React.createElement("div", { className: "m3-stat" },
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-label" }, lang === "zh" ? "體重" : "Weight"),
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-value" }, insightsData.growthSnap.weightKg != null ? insightsData.growthSnap.weightKg + " kg" : "—"),
            insightsData.growthSnap.weightDelta != null
              ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold mt-0.5 " + (insightsData.growthSnap.weightDelta >= 0 ? "text-[#456C5B]" : "text-[#9E1515]") },
                  (insightsData.growthSnap.weightDelta >= 0 ? "+" : "") + insightsData.growthSnap.weightDelta + " kg")
              : null
          ),
          /* @__PURE__ */ React.createElement("div", { className: "m3-stat" },
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-label" }, lang === "zh" ? "身高" : "Height"),
            /* @__PURE__ */ React.createElement("p", { className: "m3-stat-value" }, insightsData.growthSnap.heightCm != null ? insightsData.growthSnap.heightCm + " cm" : "—"),
            insightsData.growthSnap.heightDelta != null
              ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold mt-0.5 " + (insightsData.growthSnap.heightDelta >= 0 ? "text-[#456C5B]" : "text-[#9E1515]") },
                  (insightsData.growthSnap.heightDelta >= 0 ? "+" : "") + insightsData.growthSnap.heightDelta + " cm")
              : null
          )
        ),
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-[#5E526A]" },
          (insightsData.growthSnap.at ? getLocalDateString(insightsData.growthSnap.at) : "") +
          (lang === "zh" ? ` · 共 ${insightsData.growthSnap.count} 筆生長記錄` : ` · ${insightsData.growthSnap.count} growth entries`)
        )
      ) : null
    )
  ), (viewMode !== "day" && viewMode !== "tools" && growthRecords.length > 0) && /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-4" },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" },
      /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-[#3B3146] flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Activity", className: "w-4 h-4 text-[#C89B6E]" }), t.babyGrowth),
      /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-semibold text-[#C89B6E]" }, growthRecords.length, " ", lang === "zh" ? "\u7B46" : "entries")
    ),
    growthChart && growthChart.weight && growthChart.weight.length >= 2 ? /* @__PURE__ */ React.createElement("div", { className: "rounded-xl bg-[#FAF5EB] border border-[#D5C6E0] p-3" },
      /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold text-[#C89B6E] mb-2" }, lang === "zh" ? "體重趨勢 (kg)" : "Weight trend (kg)"),
      /* @__PURE__ */ React.createElement("div", { className: "flex items-end gap-1 h-24" }, growthChart.weight.map((pt) => /* @__PURE__ */ React.createElement("div", { key: "w-" + pt.id, className: "flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0" },
        /* @__PURE__ */ React.createElement("span", { className: "text-[9px] font-mono font-bold text-[#C89B6E] truncate w-full text-center" }, pt.value),
        /* @__PURE__ */ React.createElement("div", { className: "w-full max-w-[28px] mx-auto rounded-t-md bg-[#D5C6E0]", style: { height: Math.max(10, pt.pct) + "%" }, title: String(pt.value) })
      ))),
      /* @__PURE__ */ React.createElement("div", { className: "flex justify-between mt-1 text-[9px] text-slate-400 font-mono" },
        /* @__PURE__ */ React.createElement("span", null, growthChart.weight[0].at ? getLocalDateString(growthChart.weight[0].at) : ""),
        /* @__PURE__ */ React.createElement("span", null, growthChart.weight[growthChart.weight.length - 1].at ? getLocalDateString(growthChart.weight[growthChart.weight.length - 1].at) : "")
      )
    ) : null,
    growthChart && growthChart.height && growthChart.height.length >= 2 ? /* @__PURE__ */ React.createElement("div", { className: "rounded-xl bg-sky-50 border border-sky-100 p-3" },
      /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold text-sky-700 mb-2" }, lang === "zh" ? "身高趨勢 (cm)" : "Height trend (cm)"),
      /* @__PURE__ */ React.createElement("div", { className: "flex items-end gap-1 h-24" }, growthChart.height.map((pt) => /* @__PURE__ */ React.createElement("div", { key: "h-" + pt.id, className: "flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0" },
        /* @__PURE__ */ React.createElement("span", { className: "text-[9px] font-mono font-bold text-sky-800 truncate w-full text-center" }, pt.value),
        /* @__PURE__ */ React.createElement("div", { className: "w-full max-w-[28px] mx-auto rounded-t-md bg-sky-400", style: { height: Math.max(10, pt.pct) + "%" }, title: String(pt.value) })
      ))),
      /* @__PURE__ */ React.createElement("div", { className: "flex justify-between mt-1 text-[9px] text-slate-400 font-mono" },
        /* @__PURE__ */ React.createElement("span", null, growthChart.height[0].at ? getLocalDateString(growthChart.height[0].at) : ""),
        /* @__PURE__ */ React.createElement("span", null, growthChart.height[growthChart.height.length - 1].at ? getLocalDateString(growthChart.height[growthChart.height.length - 1].at) : "")
      )
    ) : null,
    !isOlder && growthChart && growthChart.head && growthChart.head.length >= 2 ? /* @__PURE__ */ React.createElement("div", { className: "rounded-xl bg-violet-50 border border-violet-100 p-3" },
      /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold text-violet-700 mb-2" }, lang === "zh" ? "頭圍趨勢 (cm)" : "Head circumference (cm)"),
      /* @__PURE__ */ React.createElement("div", { className: "flex items-end gap-1 h-20" }, growthChart.head.map((pt) => /* @__PURE__ */ React.createElement("div", { key: "hc-" + pt.id, className: "flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0" },
        /* @__PURE__ */ React.createElement("span", { className: "text-[9px] font-mono font-bold text-violet-800 truncate w-full text-center" }, pt.value),
        /* @__PURE__ */ React.createElement("div", { className: "w-full max-w-[28px] mx-auto rounded-t-md bg-violet-400", style: { height: Math.max(10, pt.pct) + "%" }, title: String(pt.value) })
      )))
    ) : null,
    /* @__PURE__ */ React.createElement("div", { className: "overflow-x-auto" },
      /* @__PURE__ */ React.createElement("table", { className: "w-full text-xs text-left" },
        /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { className: "text-[10px] uppercase tracking-wide text-[#C89B6E] border-b border-[#D5C6E0]" },
          /* @__PURE__ */ React.createElement("th", { className: "py-1.5 pr-2 font-bold" }, lang === "zh" ? "日期" : "Date"),
          /* @__PURE__ */ React.createElement("th", { className: "py-1.5 pr-2 font-bold" }, t.babyWeightKg),
          /* @__PURE__ */ React.createElement("th", { className: "py-1.5 pr-2 font-bold" }, t.babyHeightCm),
          !isOlder && /* @__PURE__ */ React.createElement("th", { className: "py-1.5 font-bold" }, t.babyHeadCm)
        )),
        /* @__PURE__ */ React.createElement("tbody", null, [...growthRecords].reverse().map((g) => /* @__PURE__ */ React.createElement("tr", { key: g.id, className: "border-b border-[#E7F2EC] last:border-0" },
          /* @__PURE__ */ React.createElement("td", { className: "py-2 pr-2 font-mono text-slate-600 whitespace-nowrap" }, g.at ? getLocalDateString(g.at) : "\u2014"),
          /* @__PURE__ */ React.createElement("td", { className: "py-2 pr-2 font-semibold text-[#3B3146]" }, g.weightKg != null ? g.weightKg : "\u2014"),
          /* @__PURE__ */ React.createElement("td", { className: "py-2 pr-2 text-slate-700" }, g.heightCm != null ? g.heightCm : "\u2014"),
          !isOlder && /* @__PURE__ */ React.createElement("td", { className: "py-2 text-slate-700" }, g.headCm != null ? g.headCm : "\u2014")
        )))
      )
    )
  ), detail && /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop", onClick: () => setDetail(null) }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden p-5 space-y-3", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm" }, t.babyDetail), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setDetail(null), className: "p-2 text-slate-400" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" }))), /* @__PURE__ */ React.createElement("p", { className: "text-sm font-semibold text-slate-800" }, formatBabyEventTitle(detail, lang, memberAge)), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500" }, detail.at ? new Date(detail.at).toLocaleString() : ""), (detail.statusTags || []).length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1" }, detail.statusTags.map((tg) => /* @__PURE__ */ React.createElement("span", { key: tg, className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E7F2EC] text-[#3B3146] border border-[#C89B6E]" }, tg))), detail.notes && /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-600 italic" }, detail.notes), (detail.images && detail.images.length ? detail.images : detail.image ? [detail.image] : []).length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2 pt-1" }, (detail.images && detail.images.length ? detail.images : [detail.image]).filter(Boolean).map((src, i) => /* @__PURE__ */ React.createElement("img", { key: i, src, alt: "", className: "h-20 w-20 object-cover rounded-lg border border-[#D5C6E0]", onClick: () => typeof onPreviewImage === "function" && onPreviewImage(src) }))), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-2" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openEdit(detail), className: "flex-1 min-h-[44px] bg-[#D5C6E0] text-white text-xs font-semibold rounded-xl" }, t.babyEditEvent), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => {
    onDelete(detail.id);
    setDetail(null);
  }, className: "neo-btn neo-btn-danger min-h-[44px] px-4 text-xs font-semibold rounded-xl" }, t.babyDeleteEvent)))), formOpen && /* @__PURE__ */ React.createElement(
    BabyEventForm,
    {
      type: formOpen,
      memberId: member.id,
      memberAge,
      initial: editing,
      onClose: () => {
        setFormOpen(null);
        setEditing(null);
      },
      onSave: (ev) => {
        onSave(ev);
        setFormOpen(null);
        setEditing(null);
      },
      t,
      lang
    }
  ), bulkOpen && /* @__PURE__ */ React.createElement(
    BulkChildcareModal,
    {
      memberId: member.id,
      memberAge,
      initialDate: dayStr,
      onClose: () => setBulkOpen(false),
      onSaveAll: (evs) => {
        (evs || []).forEach((ev) => onSave(ev));
        setBulkOpen(false);
      },
      lang
    }
  )));
}
function BabyEventForm({ type, memberId, memberAge, initial, onClose, onSave, t, lang }) {
  const isOlder = memberAge != null && memberAge >= 4;
  const PRESET_NAPPY_TAGS = isOlder ? lang === "zh" ? ["\u6392\u4FBF\u6B63\u5E38", "\u8179\u7009/\u6C34\u6A23", "\u4FBF\u79D8/\u4E7E\u786C", "\u6392\u5C3F\u6B63\u5E38", "\u983B\u5C3F", "\u5C3F\u8272\u504F\u6DF1", "\u8179\u8139", "\u6D88\u5316\u4E0D\u826F"] : ["Normal stool", "Diarrhea", "Constipated", "Normal urine", "Frequent urination", "Dark urine", "Bloating", "Indigestion"] : lang === "zh" ? ["\u6B63\u5E38", "\u8EDF\u4FBF", "\u786C\u4FBF", "\u6C34\u6A23", "\u9ECF\u6DB2", "\u7DA0\u8272", "\u9EC3\u8272", "\u5E36\u8840\u7D72", "\u81ED\u5473\u91CD", "\u7D05\u75B9", "\u91CF\u5C11", "\u91CF\u591A"] : ["Normal", "Soft", "Hard", "Watery", "Mucus", "Green", "Yellow", "Blood-tinged", "Strong odour", "Rash", "Small amount", "Large amount"];
  const nowLocal = toDatetimeLocalValue(initial && initial.at ? initial.at : null);
  const [atLocal, setAtLocal] = useState(nowLocal);
  const [feedKind, setFeedKind] = useState(initial && initial.feedKind || (isOlder ? "breakfast" : "formula"));
  const [calories, setCalories] = useState(initial && initial.calories != null ? String(initial.calories) : "");
  const [amountMl, setAmountMl] = useState(initial && initial.amountMl != null ? String(initial.amountMl) : "");
  const [durationMin, setDurationMin] = useState(initial && initial.durationMin != null ? String(initial.durationMin) : "");
  const [foodNote, setFoodNote] = useState(initial && initial.foodNote || "");
  const [side, setSide] = useState(initial && initial.side || "");
  const [wet, setWet] = useState(initial ? !!initial.wet : true);
  const [dirty, setDirty] = useState(initial ? !!initial.dirty : false);
  const [statusTags, setStatusTags] = useState(() => Array.isArray(initial && initial.statusTags) ? [...initial.statusTags] : []);
  const [customTag, setCustomTag] = useState("");
  const [notes, setNotes] = useState(initial && initial.notes || initial && initial.stoolNote || "");
  const [images, setImages] = useState(() => Array.isArray(initial && initial.images) ? initial.images.slice(0, 3) : initial && initial.image ? [initial.image] : []);
  const [sleepStart, setSleepStart] = useState(toDatetimeLocalValue(initial && initial.sleepStart ? initial.sleepStart : null));
  const [sleepEnd, setSleepEnd] = useState(toDatetimeLocalValue(initial && initial.sleepEnd ? initial.sleepEnd : null));
  const [weightKg, setWeightKg] = useState(initial && initial.weightKg != null ? String(initial.weightKg) : "");
  const [heightCm, setHeightCm] = useState(initial && initial.heightCm != null ? String(initial.heightCm) : "");
  const [headCm, setHeadCm] = useState(initial && initial.headCm != null ? String(initial.headCm) : "");
  const toggleTag = (tag) => {
    setStatusTags((prev) => prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]);
  };
  const addCustomTag = () => {
    const tag = customTag.trim();
    if (!tag) return;
    setStatusTags((prev) => prev.includes(tag) ? prev : [...prev, tag]);
    setCustomTag("");
  };
  const submit = (e) => {
    e.preventDefault();
    let atIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      if (atLocal) {
        const d = new Date(atLocal);
        if (!isNaN(d.getTime())) atIso = d.toISOString();
      }
    } catch (_) {
    }
    const base = {
      id: initial && initial.id,
      memberId,
      type,
      at: atIso,
      notes: notes.trim() || void 0
    };
    if (type === "feed") {
      onSave({
        ...base,
        feedKind,
        calories: calories !== "" ? Number(calories) : void 0,
        amountMl: amountMl !== "" ? Number(amountMl) : void 0,
        durationMin: durationMin !== "" ? Number(durationMin) : void 0,
        foodNote: foodNote.trim() || void 0,
        side: side || void 0
      });
    } else if (type === "nappy") {
      onSave({
        ...base,
        wet: !!wet,
        dirty: !!dirty,
        statusTags: statusTags.length ? statusTags : void 0,
        images: images && images.length ? images.slice(0, 3) : void 0,
        image: images && images[0] ? images[0] : void 0
      });
    } else if (type === "sleep") {
      let ss = atIso, se = atIso;
      try {
        if (sleepStart) {
          const d = new Date(sleepStart);
          if (!isNaN(d.getTime())) ss = d.toISOString();
        }
        if (sleepEnd) {
          const d = new Date(sleepEnd);
          if (!isNaN(d.getTime())) se = d.toISOString();
        }
      } catch (_) {
      }
      onSave({ ...base, at: se, sleepStart: ss, sleepEnd: se });
    } else if (type === "growth") {
      onSave({
        ...base,
        weightKg: weightKg !== "" ? Number(weightKg) : void 0,
        heightCm: heightCm !== "" ? Number(heightCm) : void 0,
        headCm: headCm !== "" ? Number(headCm) : void 0
      });
    } else if (type === "bath") {
      onSave({
        ...base,
        durationMin: durationMin !== "" ? Number(durationMin) : void 0
      });
    }
  };
  const title = type === "feed" ? isOlder ? t.babyAddFeed : t.babyAddFeedBaby || t.babyAddFeed : type === "nappy" ? isOlder ? t.babyAddNappy : t.babyAddNappyBaby || t.babyAddNappy : type === "sleep" ? t.babyAddSleep : type === "bath" ? t.babyAddBath || "Log bath" : t.babyAddGrowth;
  const sel = "bg-[#D5C6E0] text-white border-[#D5C6E0]";
  const unsel = "bg-white text-slate-600 border-[#D5C6E0]";
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop", onClick: onClose }, /* @__PURE__ */ React.createElement("form", { onSubmit: submit, className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden p-5 space-y-3 max-h-[90vh] overflow-y-auto", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm" }, title), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "p-2 text-slate-400" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" }))), type !== "sleep" && /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyEventTime, /* @__PURE__ */ React.createElement("input", { type: "datetime-local", value: atLocal, onChange: (e) => setAtLocal(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", required: true }), /* @__PURE__ */ React.createElement(TimeQuickChips, { value: atLocal, onChange: setAtLocal, lang })), type === "feed" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-600 mb-1.5" }, t.babyFeedKind), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" }, isOlder ? [
    ["breakfast", lang === "zh" ? "\u65E9\u9910" : "Breakfast"],
    ["lunch", lang === "zh" ? "\u5348\u9910" : "Lunch"],
    ["dinner", lang === "zh" ? "\u665A\u9910" : "Dinner"],
    ["snack", lang === "zh" ? "\u9EDE\u5FC3/\u5C0F\u98DF" : "Snack"],
    ["water", lang === "zh" ? "\u98F2\u6C34/\u6C34\u5206" : "Water/Drink"],
    ["other", lang === "zh" ? "\u5176\u4ED6" : "Other"]
  ].map(([k, lab]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: k,
      type: "button",
      onClick: () => setFeedKind(k),
      className: `px-2.5 py-1.5 rounded-full text-[11px] font-semibold border ${feedKind === k ? sel : unsel}`
    },
    lab
  )) : [
    ["breast", t.babyBreast],
    ["formula", t.babyFormula],
    ["solid", t.babySolid],
    ["mixed", t.babyMixed],
    ["other", t.babyOther]
  ].map(([k, lab]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: k,
      type: "button",
      onClick: () => setFeedKind(k),
      className: `px-2.5 py-1.5 rounded-full text-[11px] font-semibold border ${feedKind === k ? sel : unsel}`
    },
    lab
  )))), isOlder && feedKind !== "water" && /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.caloriesLabel || (lang === "zh" ? "\u5361\u8DEF\u91CC (kcal)" : "Calories (kcal)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "1", value: calories, onChange: (e) => setCalories(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "e.g. 450" })), !isOlder && (feedKind === "formula" || feedKind === "mixed" || feedKind === "other") || isOlder && (feedKind === "water" || feedKind === "other") ? /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyAmountMl || (lang === "zh" ? "\u651D\u53D6\u91CF/\u98F2\u6C34\u91CF (ml)" : "Amount (ml)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "1", value: amountMl, onChange: (e) => setAmountMl(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "250" })) : null, !isOlder && (feedKind === "breast" || feedKind === "mixed") && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyDurationMin, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "1", value: durationMin, onChange: (e) => setDurationMin(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "15" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-600 mb-1.5" }, t.babySide), /* @__PURE__ */ React.createElement("div", { className: "flex gap-1.5" }, [["L", t.babySideL], ["R", t.babySideR], ["both", t.babySideBoth]].map(([k, lab]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: k,
      type: "button",
      onClick: () => setSide(k),
      className: `px-3 py-1.5 rounded-full text-[11px] font-semibold border ${side === k ? sel : unsel}`
    },
    lab
  ))))), /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyFoodNote, /* @__PURE__ */ React.createElement("input", { type: "text", value: foodNote, onChange: (e) => setFoodNote(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: lang === "zh" ? "\u98DF\u7269\u5167\u5BB9\u3001\u6C34\u5206\u6216\u5099\u8A3B" : "Food details, drink type, or notes" }))), type === "nappy" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setWet((v) => !v),
      className: `flex-1 min-h-[44px] rounded-xl text-xs font-semibold border transition ${wet ? "bg-[#B8D4E8] text-[#2F4A5C] border-[#D5C6E0] ring-2 ring-[#B8D4E8]/80" : unsel}`
    },
    isOlder ? lang === "zh" ? "\u5C0F\u4FBF (Urine)" : "Urine" : t.babyWet
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setDirty((v) => !v),
      className: `flex-1 min-h-[44px] rounded-xl text-xs font-semibold border transition ${dirty ? "bg-[#E8C9A0] text-[#5C4520] border-[#C89B6E] ring-2 ring-[#E8C9A0]/80" : unsel}`
    },
    isOlder ? lang === "zh" ? "\u5927\u4FBF (Stool)" : "Stool" : t.babyDirty
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-600 mb-1" }, isOlder ? lang === "zh" ? "\u6392\u6CC4 / \u6D88\u5316\u72C0\u614B" : "Status & Symptoms" : t.babyNappyStatus), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 mb-2" }, PRESET_NAPPY_TAGS.map((tag) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: tag,
      type: "button",
      onClick: () => toggleTag(tag),
      className: `px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition ${statusTags.includes(tag) ? "bg-[#D5C6E0] text-white border-[#D5C6E0]" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
    },
    tag
  )), statusTags.filter((tg) => !PRESET_NAPPY_TAGS.includes(tg)).map((tag) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: tag,
      type: "button",
      onClick: () => toggleTag(tag),
      className: "px-2.5 py-1.5 rounded-full text-[11px] font-semibold border bg-[#D5C6E0] text-white border-[#D5C6E0]"
    },
    tag,
    " \xD7"
  ))), /* @__PURE__ */ React.createElement("div", { className: "flex gap-1.5" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      value: customTag,
      onChange: (e) => setCustomTag(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addCustomTag();
        }
      },
      className: "flex-1 rounded-xl px-3 py-2 text-sm",
      placeholder: t.babyCustomTag
    }
  ), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: addCustomTag, className: "min-h-[40px] px-3 rounded-xl bg-[#E7F2EC] text-[#C89B6E] border border-[#D5C6E0] text-xs font-semibold" }, t.babyAddTag)))), type === "sleep" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babySleepStart, /* @__PURE__ */ React.createElement("input", { type: "datetime-local", value: sleepStart, onChange: (e) => setSleepStart(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", required: true })), /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babySleepEnd, /* @__PURE__ */ React.createElement("input", { type: "datetime-local", value: sleepEnd, onChange: (e) => setSleepEnd(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", required: true }))), type === "growth" && /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 gap-2" }, /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyWeightKg, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "0.01", value: weightKg, onChange: (e) => setWeightKg(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "e.g. 24.5" })), /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyHeightCm, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "0.1", value: heightCm, onChange: (e) => setHeightCm(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "e.g. 125" })), !isOlder && /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyHeadCm, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "0.1", value: headCm, onChange: (e) => setHeadCm(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "e.g. 48" }))), type === "bath" && /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, t.babyBathDuration || (lang === "zh" ? "時長（分鐘）" : "Duration (min)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", step: "1", value: durationMin, onChange: (e) => setDurationMin(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm", placeholder: "15" })), /* @__PURE__ */ React.createElement("label", { className: "block text-xs font-semibold text-slate-600" }, lang === "zh" ? "\u5099\u8A3B" : "Notes", /* @__PURE__ */ React.createElement("input", { type: "text", value: notes, onChange: (e) => setNotes(e.target.value), className: "mt-1 w-full rounded-xl px-3 py-2 text-sm" })), /* @__PURE__ */ React.createElement("button", { type: "submit", className: "w-full min-h-[44px] bg-[#D5C6E0] hover:bg-[#C89B6E] text-white font-semibold text-sm rounded-xl" }, t.babySaveEvent)));
}
function BulkChildcareModal({ memberId, memberAge, initialDate, onClose, onSaveAll, lang }) {
  const isOlder = memberAge != null && memberAge >= 4;
  const [dateStr, setDateStr] = useState(initialDate || getLocalDateString());
  const nowHm = () => {
    const d = /* @__PURE__ */ new Date();
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };
  const makeRow = (kind) => {
    const id = "row_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const hm = nowHm();
    if (kind === "toilet") {
      return { id, kind: "toilet", time: hm, wet: true, dirty: false, tag: "", notes: "" };
    }
    if (kind === "sleep") {
      return { id, kind: "sleep", startTime: "13:00", endTime: "14:30", notes: "" };
    }
    if (kind === "drink") {
      return { id, kind: "drink", time: hm, feedKind: isOlder ? "water" : "formula", amountMl: isOlder ? "250" : "150", durationMin: "", notes: "" };
    }
    return { id, kind: "meal", time: hm, feedKind: isOlder ? "lunch" : "solid", foodNote: "", calories: "", notes: "" };
  };
  const [rows, setRows] = useState(() => [
    makeRow("meal"),
    makeRow("drink"),
    makeRow("toilet"),
    makeRow("sleep")
  ]);
  const addRow = (kind) => setRows((prev) => [...prev, makeRow(kind)]);
  const updateRow = (id, patch) => setRows((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r));
  const removeRow = (id) => setRows((prev) => prev.filter((r) => r.id !== id));
  const toIsoOnDate = (dStr, hm) => {
    const tStr = hm && /^\d{2}:\d{2}$/.test(hm) ? hm : "12:00";
    const dt = new Date(`${dStr}T${tStr}:00`);
    return isNaN(dt.getTime()) ? (/* @__PURE__ */ new Date()).toISOString() : dt.toISOString();
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!rows.length) return;
    const events = [];
    rows.forEach((r) => {
      if (r.kind === "toilet") {
        events.push({
          memberId,
          type: "nappy",
          at: toIsoOnDate(dateStr, r.time),
          wet: !!r.wet,
          dirty: !!r.dirty,
          statusTags: r.tag ? [r.tag] : void 0,
          notes: r.notes.trim() || void 0
        });
      } else if (r.kind === "sleep") {
        const ss = new Date(`${dateStr}T${r.startTime || "21:00"}:00`);
        let se = new Date(`${dateStr}T${r.endTime || "07:00"}:00`);
        if (!isNaN(ss.getTime()) && !isNaN(se.getTime()) && se <= ss) {
          se = new Date(se.getTime() + 86400000);
        }
        const ssIso = isNaN(ss.getTime()) ? (/* @__PURE__ */ new Date()).toISOString() : ss.toISOString();
        const seIso = isNaN(se.getTime()) ? ssIso : se.toISOString();
        events.push({
          memberId,
          type: "sleep",
          at: seIso,
          sleepStart: ssIso,
          sleepEnd: seIso,
          notes: r.notes.trim() || void 0
        });
      } else if (r.kind === "drink") {
        events.push({
          memberId,
          type: "feed",
          at: toIsoOnDate(dateStr, r.time),
          feedKind: r.feedKind || (isOlder ? "water" : "formula"),
          amountMl: r.amountMl !== "" ? Number(r.amountMl) : void 0,
          durationMin: r.durationMin !== "" ? Number(r.durationMin) : void 0,
          notes: r.notes.trim() || void 0
        });
      } else if (r.kind === "meal") {
        events.push({
          memberId,
          type: "feed",
          at: toIsoOnDate(dateStr, r.time),
          feedKind: r.feedKind || (isOlder ? "lunch" : "solid"),
          foodNote: r.foodNote.trim() || void 0,
          calories: r.calories !== "" ? Number(r.calories) : void 0,
          notes: r.notes.trim() || void 0
        });
      }
    });
    onSaveAll(events);
  };
  const kindMeta = {
    meal: { icon: "🍽️", en: "Meal", zh: "餐食", badge: "bg-sakura-100 text-sakura-800 border-sakura-200" },
    drink: { icon: "🥛", en: "Milk / Water", zh: "奶 / 飲水", badge: "bg-sky-50 text-sky-800 border-sky-200" },
    toilet: { icon: "🚽", en: isOlder ? "Toilet" : "Nappy / Toilet", zh: isOlder ? "如廁" : "換片 / 如廁", badge: "bg-amber-50 text-amber-800 border-amber-200" },
    sleep: { icon: "🌙", en: "Sleep", zh: "睡眠", badge: "bg-indigo-50 text-indigo-800 border-indigo-200" }
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop", onClick: onClose },
    /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-2xl w-full modal-sheet flex flex-col overflow-hidden", onClick: (e) => e.stopPropagation() },
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-sakura-100/80" },
        /* @__PURE__ */ React.createElement("div", null,
          /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4 text-sakura-600" }), lang === "zh" ? "批量輸入照護記錄" : "Bulk Childcare Input"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, lang === "zh" ? "一次新增多筆如廁、睡眠、餐食與飲水／奶量" : "Log multiple toilet, sleep, meal, and milk/water entries at once")
        ),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "p-1.5 text-slate-500 hover:text-slate-700" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))
      ),
      /* @__PURE__ */ React.createElement("form", { id: "bulk-childcare-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto p-5 space-y-4" },
        /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-end justify-between gap-3 neo-card-sm p-3.5" },
          /* @__PURE__ */ React.createElement("label", { className: "text-xs font-semibold text-slate-700" },
            lang === "zh" ? "記錄日期" : "Log date",
            /* @__PURE__ */ React.createElement("input", { type: "date", value: dateStr, onChange: (e) => setDateStr(e.target.value), className: "mt-1 rounded-xl px-3 py-1.5 text-xs", required: true })
          ),
          /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" },
            ["meal", "drink", "toilet", "sleep"].map((k) => /* @__PURE__ */ React.createElement("button", {
              key: k,
              type: "button",
              onClick: () => addRow(k),
              className: "neo-btn px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 flex items-center gap-1"
            }, /* @__PURE__ */ React.createElement("span", null, kindMeta[k].icon), "+ ", lang === "zh" ? kindMeta[k].zh : kindMeta[k].en))
          )
        ),
        rows.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card-sm p-6 text-center text-xs text-slate-500" }, lang === "zh" ? "請點上方按鈕新增記錄列" : "Tap any category button above to add a row.") : /* @__PURE__ */ React.createElement("div", { className: "space-y-3" }, rows.map((r, idx) => {
          const meta = kindMeta[r.kind];
          return /* @__PURE__ */ React.createElement("div", { key: r.id, className: "neo-card-sm p-3.5 space-y-2.5" },
            /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" },
              /* @__PURE__ */ React.createElement("span", { className: `inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${meta.badge}` },
                /* @__PURE__ */ React.createElement("span", null, meta.icon),
                "#", idx + 1, " · ", lang === "zh" ? meta.zh : meta.en
              ),
              /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => removeRow(r.id), className: "text-xs font-semibold text-slate-400 hover:text-rose-600 px-2 py-1" }, "×")
            ),
            r.kind === "meal" && /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-4 gap-2" },
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "時間" : "Time",
                /* @__PURE__ */ React.createElement("input", { type: "time", value: r.time, onChange: (e) => updateRow(r.id, { time: e.target.value }), className: "mt-1 w-full text-xs", required: true })
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "餐別" : "Meal type",
                /* @__PURE__ */ React.createElement("select", { value: r.feedKind, onChange: (e) => updateRow(r.id, { feedKind: e.target.value }), className: "mt-1 w-full text-xs" },
                  (isOlder ? [["breakfast", lang === "zh" ? "早餐" : "Breakfast"], ["lunch", lang === "zh" ? "午餐" : "Lunch"], ["dinner", lang === "zh" ? "晚餐" : "Dinner"], ["snack", lang === "zh" ? "點心" : "Snack"]] : [["solid", lang === "zh" ? "副食品/固體" : "Solid food"], ["mixed", lang === "zh" ? "混合餵食" : "Mixed"], ["other", lang === "zh" ? "其他" : "Other"]]).map(([v, lab]) => /* @__PURE__ */ React.createElement("option", { key: v, value: v }, lab))
                )
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px] sm:col-span-2" }, lang === "zh" ? "食物內容" : "Food details",
                /* @__PURE__ */ React.createElement("input", { type: "text", value: r.foodNote, onChange: (e) => updateRow(r.id, { foodNote: e.target.value }), placeholder: lang === "zh" ? "例如：粥、水果、雞肉" : "e.g. Oatmeal, fruit, chicken", className: "mt-1 w-full text-xs" })
              )
            ),
            r.kind === "drink" && /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-4 gap-2" },
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "時間" : "Time",
                /* @__PURE__ */ React.createElement("input", { type: "time", value: r.time, onChange: (e) => updateRow(r.id, { time: e.target.value }), className: "mt-1 w-full text-xs", required: true })
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "飲品" : "Type",
                /* @__PURE__ */ React.createElement("select", { value: r.feedKind, onChange: (e) => updateRow(r.id, { feedKind: e.target.value }), className: "mt-1 w-full text-xs" },
                  [["water", lang === "zh" ? "飲水 / 飲料" : "Water / Drink"], ["formula", lang === "zh" ? "配方奶 / 鮮奶" : "Formula / Milk"], ["breast", lang === "zh" ? "母乳" : "Breast milk"]].map(([v, lab]) => /* @__PURE__ */ React.createElement("option", { key: v, value: v }, lab))
                )
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, r.feedKind === "breast" ? (lang === "zh" ? "時長 (分)" : "Duration (min)") : (lang === "zh" ? "容量 (ml)" : "Amount (ml)"),
                /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: r.feedKind === "breast" ? r.durationMin : r.amountMl, onChange: (e) => updateRow(r.id, r.feedKind === "breast" ? { durationMin: e.target.value } : { amountMl: e.target.value }), placeholder: r.feedKind === "breast" ? "15" : "200", className: "mt-1 w-full text-xs" })
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "備註" : "Notes",
                /* @__PURE__ */ React.createElement("input", { type: "text", value: r.notes, onChange: (e) => updateRow(r.id, { notes: e.target.value }), placeholder: lang === "zh" ? "可選" : "Optional", className: "mt-1 w-full text-xs" })
              )
            ),
            r.kind === "toilet" && /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-4 gap-2 items-end" },
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "時間" : "Time",
                /* @__PURE__ */ React.createElement("input", { type: "time", value: r.time, onChange: (e) => updateRow(r.id, { time: e.target.value }), className: "mt-1 w-full text-xs", required: true })
              ),
              /* @__PURE__ */ React.createElement("div", { className: "flex gap-1.5" },
                /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => updateRow(r.id, { wet: !r.wet }), className: `flex-1 min-h-[38px] rounded-xl text-[11px] font-semibold border ${r.wet ? "bg-sky-100 text-sky-900 border-sky-300" : "bg-white/70 text-slate-600 border-sakura-200"}` }, isOlder ? (lang === "zh" ? "小便" : "Urine") : (lang === "zh" ? "濕" : "Wet")),
                /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => updateRow(r.id, { dirty: !r.dirty }), className: `flex-1 min-h-[38px] rounded-xl text-[11px] font-semibold border ${r.dirty ? "bg-amber-100 text-amber-900 border-amber-300" : "bg-white/70 text-slate-600 border-sakura-200"}` }, isOlder ? (lang === "zh" ? "大便" : "Stool") : (lang === "zh" ? "便" : "Dirty"))
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "狀態" : "Status",
                /* @__PURE__ */ React.createElement("select", { value: r.tag, onChange: (e) => updateRow(r.id, { tag: e.target.value }), className: "mt-1 w-full text-xs" },
                  /* @__PURE__ */ React.createElement("option", { value: "" }, lang === "zh" ? "正常 / 無備註" : "Normal / None"),
                  ["Normal", "Soft", "Hard", "Diarrhea", "Constipated"].map((tg) => /* @__PURE__ */ React.createElement("option", { key: tg, value: tg }, tg))
                )
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "備註" : "Notes",
                /* @__PURE__ */ React.createElement("input", { type: "text", value: r.notes, onChange: (e) => updateRow(r.id, { notes: e.target.value }), placeholder: lang === "zh" ? "可選" : "Optional", className: "mt-1 w-full text-xs" })
              )
            ),
            r.kind === "sleep" && /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-2" },
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "入睡時間" : "Sleep start",
                /* @__PURE__ */ React.createElement("input", { type: "time", value: r.startTime, onChange: (e) => updateRow(r.id, { startTime: e.target.value }), className: "mt-1 w-full text-xs", required: true })
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "醒來時間" : "Wake end",
                /* @__PURE__ */ React.createElement("input", { type: "time", value: r.endTime, onChange: (e) => updateRow(r.id, { endTime: e.target.value }), className: "mt-1 w-full text-xs", required: true })
              ),
              /* @__PURE__ */ React.createElement("label", { className: "text-[11px]" }, lang === "zh" ? "備註" : "Notes",
                /* @__PURE__ */ React.createElement("input", { type: "text", value: r.notes, onChange: (e) => updateRow(r.id, { notes: e.target.value }), placeholder: lang === "zh" ? "例如：午睡 / 夜睡" : "e.g. Nap / Night sleep", className: "mt-1 w-full text-xs" })
              )
            )
          );
        }))
      ),
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 py-3.5 modal-footer-safe" },
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 text-xs font-semibold text-slate-700" }, lang === "zh" ? "取消" : "Cancel"),
        /* @__PURE__ */ React.createElement("button", { type: "submit", form: "bulk-childcare-form", disabled: rows.length === 0, className: "neo-btn neo-btn-primary px-5 py-2.5 text-xs font-semibold disabled:opacity-50" }, lang === "zh" ? `儲存 ${rows.length} 筆記錄` : `Save ${rows.length} entries`)
      )
    )
  );
}
function FamilyOverview({ family, cases, medicines, logs, babyEvents, lastDataModified, homeFocus = "all", onHomeFocusChange, onOpenMember, onOpenAddMember, onOpenBabyCare, onRecordIntake, onSkipMed, onDoseAction, formatTemp, t, lang }) {
  const todayStr = getLocalDateString();
  const focus = homeFocus === "childcare" || homeFocus === "health" ? homeFocus : "all";
  const memberScore = (mem) => {
    const mCases = (cases || []).filter((cs) => cs.memberId === mem.id);
    const active = mCases.filter((cs) => cs.status === "Active");
    const caseIds = mCases.map((cs) => cs.id);
    const hasDueMed = (medicines || []).some((m) => caseIds.includes(m.caseId) && !m.archived && !isMedInactive(m, todayStr));
    // T2 fail-closed: missing helper must not treat everyone as childcare
    const childcare = typeof isChildcareMember === "function" ? isChildcareMember(mem) : false;
    return { active: active.length, hasDueMed, childcare };
  };
  let displayFamily = [...(family || [])];
  if (focus === "childcare") {
    displayFamily = displayFamily.filter((mem) => memberScore(mem).childcare).sort((a, b) => {
      const sa = memberScore(a), sb = memberScore(b);
      return (sb.active - sa.active) || ((sb.hasDueMed ? 1 : 0) - (sa.hasDueMed ? 1 : 0));
    });
  } else if (focus === "health") {
    displayFamily = displayFamily.filter((mem) => {
      const s = memberScore(mem);
      return s.active > 0 || s.hasDueMed;
    }).sort((a, b) => {
      const sa = memberScore(a), sb = memberScore(b);
      return (sb.active - sa.active) || ((sb.hasDueMed ? 1 : 0) - (sa.hasDueMed ? 1 : 0));
    });
  }
  if (!family || family.length === 0) {
    return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-10 text-center space-y-5 my-6" }, /* @__PURE__ */ React.createElement("div", { className: "w-20 h-20 bg-sakura-50 text-sakura-400 rounded-full flex items-center justify-center mx-auto shadow-inner text-3xl" }, "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-lg" }, t.noMembersYet), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-500 max-w-sm mx-auto mt-2" }, t.noMembersDesc)), /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddMember, className: "bg-sakura-600 hover:bg-sakura-700 text-white font-semibold px-5 py-3 rounded-2xl text-sm inline-flex items-center gap-2 shadow-sm transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }), t.addMember));
  }
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-5" }, /* @__PURE__ */ React.createElement("div", { className: "page-hero flex items-start justify-between gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h2", null, lang === "zh" ? "家庭總覽" : "Family overview"), lastDataModified && /* @__PURE__ */ React.createElement("p", { className: "page-hero-meta" }, (lang === "zh" ? "最後更新 " : "Last updated "), formatLastModified(lastDataModified)), /* @__PURE__ */ React.createElement("p", { className: "page-hero-sub" }, lang === "zh" ? "點選成員卡片進入個人照護頁" : "Tap a member card to open their care page")), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onOpenAddMember, className: "neo-btn-primary shrink-0 text-xs font-semibold px-3.5 py-2 rounded-full flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), t.addMember)),
  (() => {
    const careMem = (family || []).find((m) => typeof isChildcareMember === "function" && isChildcareMember(m, babyEvents));
    return careMem && onOpenBabyCare ? /* @__PURE__ */ React.createElement("div", { className: "flex justify-end" }, /* @__PURE__ */ React.createElement("button", {
      type: "button",
      onClick: () => onOpenBabyCare(careMem.id),
      className: "neo-btn-primary px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
    }, /* @__PURE__ */ React.createElement(Icon, { name: "HeartPulse", className: "w-3.5 h-3.5" }), lang === "zh" ? `前往 ${careMem.name} 照護` : `Open ${careMem.name}'s Care`)) : null;
  })(),
  /* @__PURE__ */ React.createElement("div", { className: "care-switcher" },
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: focus === "all" ? "is-active" : "",
      onClick: () => onHomeFocusChange && onHomeFocusChange("all")
    }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "全部" : "All")),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: focus === "childcare" ? "is-active" : "",
      onClick: () => onHomeFocusChange && onHomeFocusChange("childcare")
    }, /* @__PURE__ */ React.createElement(Icon, { name: "HeartPulse", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "照護" : "Childcare")),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: focus === "health" ? "is-active" : "",
      onClick: () => onHomeFocusChange && onHomeFocusChange("health")
    }, /* @__PURE__ */ React.createElement(Icon, { name: "Activity", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "健康" : "Health"))
  ),
  displayFamily.length === 0 && family && family.length > 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-8 text-center space-y-2" },
    /* @__PURE__ */ React.createElement("p", { className: "text-sm font-semibold text-slate-700" }, focus === "childcare" ? (lang === "zh" ? "目前沒有兒科照護對象" : "No childcare members in focus") : (lang === "zh" ? "目前沒有進行中的健康項目" : "No active health items in focus")),
    /* @__PURE__ */ React.createElement("button", { type: "button", className: "text-xs font-semibold text-sakura-600 underline", onClick: () => onHomeFocusChange && onHomeFocusChange("all") }, lang === "zh" ? "查看全部成員" : "Show all members")
  ) : null,
  (() => {
    const totalActive = (cases || []).filter((c) => c.status === "Active").length;
    const totalDue = (medicines || []).reduce((acc, m) => {
      if (m.archived || isMedInactive(m, todayStr)) return acc;
      const cs = (cases || []).find((c) => c.id === m.caseId);
      if (cs && cs.status !== "Active") return acc;
      return acc + getTodayDoseSlots(m, todayStr).filter((s) => s.status === "pending").length;
    }, 0);
    const totalCareToday = (babyEvents || []).filter((ev) => ev && ev.at && getLocalDateString(ev.at) === todayStr).length;
    return /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-3 gap-2.5" },
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onHomeFocusChange && onHomeFocusChange("health"), className: "neo-card-sm p-3 text-left hover:bg-white/85 transition" },
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-500" }, lang === "zh" ? "活躍個案" : "Active Cases"),
        /* @__PURE__ */ React.createElement("p", { className: "text-lg font-extrabold text-sakura-700 mt-0.5" }, totalActive)
      ),
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onHomeFocusChange && onHomeFocusChange("health"), className: "neo-card-sm p-3 text-left hover:bg-white/85 transition" },
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-500" }, lang === "zh" ? "今日待服" : "Doses Due"),
        /* @__PURE__ */ React.createElement("p", { className: `text-lg font-extrabold mt-0.5 ${totalDue > 0 ? "text-amber-700" : "text-emerald-700"}` }, totalDue)
      ),
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onHomeFocusChange && onHomeFocusChange("childcare"), className: "neo-card-sm p-3 text-left hover:bg-white/85 transition" },
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-500" }, lang === "zh" ? "今日照護" : "Care Today"),
        /* @__PURE__ */ React.createElement("p", { className: "text-lg font-extrabold text-slate-800 mt-0.5" }, totalCareToday)
      )
    );
  })(),
  /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch" }, [...displayFamily].map((mem) => {
    const mCases = cases.filter((c) => c.memberId === mem.id);
    const active = mCases.filter((c) => c.status === "Active");
    const caseIds = mCases.map((c) => c.id);
    const meds = medicines.filter((m) => caseIds.includes(m.caseId) && !m.archived && !isMedInactive(m, todayStr) && (() => { const cs = (cases || []).find((c) => c.id === m.caseId); return !cs || cs.status === "Active"; })());
    const pendingSlots = [];
    meds.forEach((m) => {
      getTodayDoseSlots(m, todayStr).filter((s) => s.status === "pending").forEach((slot) => {
        pendingSlots.push({
          med: m,
          doseKey: slot.doseKey,
          time: slot.time || "",
          isLate: !!slot.isLate,
          isPRN: !!slot.isPRN,
          name: m.name,
          dosage: m.dosage
        });
      });
    });
    const now = nowLocalMins();
    pendingSlots.sort((a, b) => {
      var _a, _b;
      const am = a.time ? (_a = parseDoseMins(a.time)) != null ? _a : 9999 : 9999;
      const bm = b.time ? (_b = parseDoseMins(b.time)) != null ? _b : 9999 : 9999;
      return am - bm;
    });
    const upcoming = pendingSlots.filter((s) => {
      if (!s.time) return true;
      const mins = parseDoseMins(s.time);
      return mins == null || mins >= now;
    });
    const nextMed = upcoming[0] || pendingSlots[0] || null;
    const nextMedTime = nextMed ? nextMed.time || null : null;
    const dueMeds = pendingSlots;
    return {
      mem,
      mCases,
      active,
      caseIds,
      meds,
      dueMeds,
      nextMed,
      nextMedTime,
      hasDueMed: pendingSlots.length > 0,
      activeCount: active.length,
      sortName: (mem.name || "").toLowerCase()
    };
  }).sort((a, b) => {
    if (a.hasDueMed !== b.hasDueMed) return a.hasDueMed ? -1 : 1;
    if (a.hasDueMed && b.hasDueMed) {
      const ta = a.nextMedTime || "99:99";
      const tb = b.nextMedTime || "99:99";
      if (ta !== tb) return ta.localeCompare(tb);
    }
    if (a.activeCount !== b.activeCount) return b.activeCount - a.activeCount;
    return a.sortName.localeCompare(b.sortName, void 0, { sensitivity: "base" });
  }).map(({ mem, active, dueMeds, nextMed }) => {
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: mem.id,
        role: "button",
        tabIndex: 0,
        onClick: () => onOpenMember(mem.id),
        onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenMember(mem.id); } },
        className: `text-left rounded-3xl border p-5 transition relative overflow-hidden h-full flex flex-col gap-3 cursor-pointer ${dueMeds.length > 0 ? "bg-gradient-to-br from-sakura-50 via-white to-sakura-50/80 border-sakura-300 shadow-md ring-2 ring-sakura-200/80 hover:ring-sakura-300" : "bg-white border-sakura-100 shadow-sm hover:border-sakura-300 hover:shadow-md"}`
      },
      dueMeds.length > 0 && /* @__PURE__ */ React.createElement("span", { className: "absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wide bg-sakura-600 text-white px-2 py-0.5 rounded-full shadow-sm" }, lang === "zh" ? "\u5F85\u670D\u85E5" : "Med due"),
      /* @__PURE__ */ React.createElement("div", { className: `flex items-start gap-3 shrink-0 ${dueMeds.length > 0 ? "pr-14" : ""}` }, /* @__PURE__ */ React.createElement("div", { className: `w-14 h-14 rounded-2xl ${mem.avatarBg || "bg-sakura-500"} flex items-center justify-center text-3xl shadow-sm shrink-0` }, mem.avatarEmoji || "\u{1F9D1}"), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 leading-snug break-words" }, formatMemberDisplay(mem)), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500" }, getMemberAge(mem) != null ? (getMemberAge(mem) + (lang === "zh" ? " 歲" : " yrs")) : (mem.relation || "")), /* @__PURE__ */ React.createElement("span", { className: `inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${active.length ? "bg-[#E7F2EC] text-[#3B3146]" : "bg-emerald-50 text-emerald-700"}` }, active.length ? lang === "zh" ? `${active.length} \u500B\u6D3B\u8E8D\u500B\u6848` : `${active.length} active case(s)` : lang === "zh" ? "\u5065\u5EB7" : "Healthy"))),
      /* Clinical snapshot: allergies + known medical history */
      /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl border border-sakura-100/90 bg-washi-50/80 px-3 py-2 space-y-1" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-1.5 min-w-0" },
          /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide text-rose-600 shrink-0 pt-0.5" }, lang === "zh" ? "\u904E\u654F" : "Allergy"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-700 leading-snug break-words min-w-0" }, (mem.allergies && String(mem.allergies).trim()) ? String(mem.allergies).trim() : (lang === "zh" ? "\u7121\u5DF2\u77E5\u904E\u654F" : "No known allergies"))
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-1.5 min-w-0" },
          /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-500 shrink-0 pt-0.5" }, lang === "zh" ? "\u75C5\u53F2" : "History"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-600 leading-snug break-words min-w-0 line-clamp-2" }, (mem.medicalHistory && String(mem.medicalHistory).trim()) ? String(mem.medicalHistory).trim() : (lang === "zh" ? "\u7121\u5DF2\u77E5\u75C5\u53F2" : "No known history"))
        )
      ),
      isChildcareMember(mem, babyEvents) ? (() => {
        const sum = getChildcareTodaySummary(mem, babyEvents, lang);
        const lastG = (babyEvents || []).filter((e) => e.memberId === mem.id && e.type === "growth").sort((a, b) => new Date(b.at) - new Date(a.at))[0];
        return /* @__PURE__ */ React.createElement("button", { type: "button", onClick: (e) => { e.stopPropagation(); if (onOpenBabyCare) onOpenBabyCare(mem.id); }, className: "w-full text-left rounded-2xl p-3 border border-[#C89B6E] bg-gradient-to-r from-[#E7F2EC] to-[#FFF8F5] space-y-1 hover:ring-2 hover:ring-[#7E6896]/60 transition tap-scale" }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-[#3B3146] flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", { className: "inline-flex items-center justify-center w-5 h-5 rounded-lg bg-white/90 text-xs shadow-2xs" }, sum.isOlder ? "\u{1F37D}\uFE0F" : "\u{1F37C}"), t.babyCare, /* @__PURE__ */ React.createElement("span", { className: "font-semibold normal-case tracking-normal text-[#3B3146]" }, sum.isOlder ? lang === "zh" ? "4\u201319 \u6B72" : "4\u201319" : lang === "zh" ? "0\u20133 \u6B72" : "0\u20133")), /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-[#3B3146]" }, sum.text), lastG && /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#3B3146]" }, lang === "zh" ? "\u6700\u8FD1\u751F\u9577" : "Latest growth", ":", " ", [lastG.weightKg != null ? lastG.weightKg + " kg" : null, lastG.heightCm != null ? lastG.heightCm + " cm" : null].filter(Boolean).join(" \xB7 ") || "\u2014"));
      })() : null,
      /* @__PURE__ */ React.createElement(MemberMedSummary, { dueMeds: dueMeds, nextMed: nextMed, lang: lang }),
      active.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1" }, active.slice(0, 3).map((c) => /* @__PURE__ */ React.createElement("span", { key: c.id, className: "text-[10px] bg-[#E7F2EC] text-[#3B3146] border border-[#C89B6E] px-2 py-0.5 rounded-xl break-words leading-snug max-w-full" }, c.title)))
    );
  })));
}
function DashboardView({ member, memberCases, activeCases, memberMeds, cases, logs, babyEvents, vaccines, family, onSelectMember, onBackToFamily, onSelectCase, onOpenCreateCase, onOpenAddMember, onOpenMemberProfile, onOpenBabyCare, onOpenBabyQuickLog, onSaveBabyEvent, onDeleteBabyEvent, onSaveVaccine, onDeleteVaccine, onRecordIntake, onSkipMed, onDoseAction, formatTemp, t, lang }) {
  if (!member) {
    return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-10 text-center space-y-5 my-6" }, /* @__PURE__ */ React.createElement("div", { className: "w-20 h-20 bg-sakura-50 text-sakura-400 rounded-full flex items-center justify-center mx-auto shadow-inner" }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-10 h-10" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-lg" }, t.noMembersYet), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-500 max-w-sm mx-auto mt-2 leading-relaxed" }, t.noMembersDesc)), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: onOpenAddMember,
        className: "bg-sakura-500 hover:bg-sakura-600 text-white font-semibold px-5 py-3 rounded-2xl text-sm inline-flex items-center gap-2 shadow-sm transition"
      },
      /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }),
      /* @__PURE__ */ React.createElement("span", null, t.addMember)
    ));
  }
  const activeCaseIds = activeCases.map((c) => c.id);
  const recentLogs = logs.filter((l) => activeCaseIds.includes(l.caseId)).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const latestLog = recentLogs.find((l) => hasValidTemp(l.tempC)) || null;
  const todayStr = getLocalDateString();
  const dueMeds = [];
  memberMeds.forEach((m) => {
    const parentCase = cases.find((c) => c.id === m.caseId);
    getTodayDoseSlots(m, todayStr).filter((s) => s.status === "pending").forEach((slot) => {
      dueMeds.push({
        medId: m.id,
        name: m.name,
        dosage: m.dosage,
        caseTitle: parentCase ? parentCase.title : "",
        doseKey: slot.doseKey,
        time: slot.time,
        isLate: slot.isLate,
        isPRN: slot.isPRN
      });
    });
  });
  dueMeds.sort((a, b) => String(a.time || "99:99").localeCompare(String(b.time || "99:99")));
  const nextMedItem = dueMeds.length > 0 ? dueMeds[0] : null;
  const isHealthy = activeCases.length === 0;
  const timelineItems = [];
  recentLogs.slice(0, 6).forEach((l) => {
    const parent = cases.find((c) => c.id === l.caseId);
    const withTemp = hasValidTemp(l.tempC);
    const symText = (l.symptoms || []).slice(0, 3).join(lang === "zh" ? "\u3001" : ", ");
    timelineItems.push({
      id: l.id,
      type: "log",
      time: l.timestamp,
      title: withTemp ? formatTemp(l.tempC) : symText || (lang === "zh" ? "\u75C7\u72C0 / \u89C0\u5BDF\u7D00\u9304" : "Symptom / Note Log"),
      subtitle: withTemp ? symText || (l.notes || "") : symText ? l.notes || "" : l.notes || "",
      caseTitle: parent ? parent.title : "",
      caseId: l.caseId,
      high: withTemp && getTempLevel(l.tempC).level >= 3
    });
  });
  activeCases.forEach((c) => {
    timelineItems.push({
      id: "case-" + c.id,
      type: "case",
      time: c.startDate + "T00:00",
      title: c.title,
      subtitle: t.onset + ": " + c.startDate,
      caseId: c.id,
      high: false
    });
  });
  timelineItems.sort((a, b) => new Date(b.time) - new Date(a.time));
  const childcareSum = isChildcareMember(member, babyEvents) ? getChildcareTodaySummary(member, babyEvents, lang) : null;
  const scrollToSection = (id) => {
    try {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (_) {}
  };
  return /* @__PURE__ */ React.createElement("div", { className: "page-stack" }, onBackToFamily && /* @__PURE__ */ React.createElement("button", { onClick: onBackToFamily, className: "neo-btn text-xs font-semibold text-cedar-500 px-3 py-1.5 rounded-xl flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "ArrowLeft", className: "w-3.5 h-3.5" }), lang === "zh" ? "\u8FD4\u56DE\u5BB6\u5EAD\u7E3D\u89BD" : "Back to family"), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar py-0.5" }, (family || []).map((m) => {
    const sel = m.id === member.id;
    const activeCount = (cases || []).filter((cs) => cs.memberId === m.id && cs.status === "Active").length;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: m.id,
        type: "button",
        onClick: () => onSelectMember && onSelectMember(m.id),
        className: `shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold border transition ${sel ? "bg-[#C89B6E] text-white border-[#C89B6E] shadow-sm" : "bg-white text-[#C89B6E] border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
      },
      /* @__PURE__ */ React.createElement("span", { className: `w-6 h-6 rounded-full flex items-center justify-center text-sm ${m.avatarBg || "bg-[#D5C6E0]"}` }, m.avatarEmoji || "\u{1F9D1}"),
      /* @__PURE__ */ React.createElement("span", { className: "max-w-[88px] truncate" }, m.name),
      activeCount > 0 ? /* @__PURE__ */ React.createElement("span", { className: `min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${sel ? "bg-white/25 text-white" : "bg-sakura-500 text-white"}` }, activeCount) : null
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "neo-card overflow-visible" }, /* @__PURE__ */ React.createElement("div", { className: "bg-gradient-to-br from-sakura-50 via-white to-washi-50 p-5 sm:p-6 space-y-3.5" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-4" }, /* @__PURE__ */ React.createElement("div", { className: `w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ${member.avatarBg || "bg-sakura-500"} flex items-center justify-center shadow-md text-4xl leading-none shrink-0` }, member.avatarEmoji || "\u{1F9D1}"), /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center gap-2" }, /* @__PURE__ */ React.createElement("h2", { className: "text-xl sm:text-2xl font-bold text-slate-800 leading-snug break-words" }, member.name), /* @__PURE__ */ React.createElement("span", { className: `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${isHealthy ? "bg-emerald-100 text-emerald-700" : "bg-[#E7F2EC] text-[#3B3146]"}` }, isHealthy ? t.personStatusHealthy : t.personStatusMonitoring)), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onOpenMemberProfile(member), className: "text-xs font-semibold text-[#C89B6E] bg-white border border-[#D5C6E0] hover:bg-[#E7F2EC] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-3.5 h-3.5" }), t.viewProfile)), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, member.relation, formatMemberAgeLabel(member, lang) ? " \xB7 " + formatMemberAgeLabel(member, lang) : ""), /* Clinical snapshot */
      /* @__PURE__ */ React.createElement("div", { className: "mt-3 w-full rounded-2xl neo-card-sm px-3 py-2.5 space-y-1.5" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-2 min-w-0" },
          /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide text-rose-500 shrink-0 w-14" }, t.allergies || (lang === "zh" ? "過敏" : "Allergy")),
          /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-slate-700 leading-snug break-words min-w-0" }, (member.allergies && String(member.allergies).trim()) ? String(member.allergies).trim() : (t.noAllergies || (lang === "zh" ? "無已知過敏" : "No known allergies")))
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-2 min-w-0" },
          /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-400 shrink-0 w-14" }, t.medicalHistory || (lang === "zh" ? "病史" : "History")),
          /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-slate-600 leading-snug break-words min-w-0" }, (member.medicalHistory && String(member.medicalHistory).trim()) ? String(member.medicalHistory).trim() : (lang === "zh" ? "無已知病史" : "No known history"))
        )
      ),
      /* Status + Latest temperature row */
      /* @__PURE__ */ React.createElement("div", { className: "mt-3 flex items-center gap-2 flex-wrap" },
        /* @__PURE__ */ React.createElement("div", { className: `flex items-center gap-1.5 neo-card-sm px-3 py-1.5 border ${latestLog ? getTempLevel(latestLog.tempC).box : "border-slate-200"}` },
          /* @__PURE__ */ React.createElement(Icon, { name: "Thermometer", className: `w-4 h-4 ${latestLog ? getTempLevel(latestLog.tempC).text : "text-sakura-400"}` }),
          /* @__PURE__ */ React.createElement("span", { className: "text-xs text-slate-500" }, t.latestTempLabel),
          /* @__PURE__ */ React.createElement("span", { className: `font-bold text-sm ${latestLog ? getTempTextClass(latestLog.tempC) : "text-slate-400"}` }, latestLog ? formatTemp(latestLog.tempC) : "--")
        ),
        /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-[#D5C6E0] text-[#3B3146]" }, lang === "zh" ? `\u5F85\u670D ${dueMeds.length} \u5291` : `${dueMeds.length} due`),
        /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-[#D5C6E0] text-[#3B3146]" }, lang === "zh" ? `\u9032\u884C\u4E2D\u500B\u6848 ${activeCases.length}` : `${activeCases.length} active case(s)`),
        latestLog ? /* @__PURE__ */ React.createElement("span", { className: "text-[11px] text-slate-400" }, new Date(latestLog.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })) : null
      ))))), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-0.5" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => scrollToSection("member-todays-care"), className: "shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#D5C6E0] text-[#3B3146] hover:bg-[#E7F2EC] transition inline-flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement(Icon, { name: "Pill", className: "w-3.5 h-3.5 text-[#C89B6E]" }), t.todaysCare), childcareSum && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onOpenBabyCare && onOpenBabyCare(), className: "shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#E7F2EC] border border-[#C3DDD1] text-[#3B3146] hover:brightness-95 transition inline-flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", null, childcareSum.isOlder ? "\u{1F37D}\uFE0F" : "\u{1F37C}"), t.babyCare), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => scrollToSection("member-active-cases"), className: "shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#D5C6E0] text-[#3B3146] hover:bg-[#E7F2EC] transition inline-flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement(Icon, { name: "Activity", className: "w-3.5 h-3.5 text-[#C89B6E]" }), t.activeCasesTitle), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => scrollToSection("member-health-story"), className: "shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#D5C6E0] text-[#3B3146] hover:bg-[#E7F2EC] transition inline-flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement(Icon, { name: "Clock", className: "w-3.5 h-3.5 text-[#C89B6E]" }), t.healthStory)), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-5 gap-5" }, /* @__PURE__ */ React.createElement("div", { className: "lg:col-span-2 space-y-5" }, /* @__PURE__ */ React.createElement("div", { id: "member-todays-care", className: "neo-card p-5 space-y-4 scroll-mt-4", "data-care-meds": "1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm flex items-center gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "w-7 h-7 rounded-lg bg-sakura-100 flex items-center justify-center" }, /* @__PURE__ */ React.createElement(Icon, { name: "Pill", className: "w-4 h-4 text-sakura-500" })), t.todaysCare), dueMeds.length > 0 && /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-semibold bg-[#E7F2EC] text-[#3B3146] px-2 py-0.5 rounded-full" }, dueMeds.length)), childcareSum && (() => {
    const sum = childcareSum;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        onClick: () => onOpenBabyCare && onOpenBabyCare(),
        className: "w-full text-left rounded-2xl border border-[#D5C6E0] bg-gradient-to-r from-[#E7F2EC] via-[#FFF8F5] to-white p-3.5 hover:border-[#D5C6E0] hover:shadow-sm transition tap-scale"
      },
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 mb-1.5" }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-[#B8956A] flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", null, sum.isOlder ? "\u{1F37D}\uFE0F" : "\u{1F37C}"), t.babyCare, /* @__PURE__ */ React.createElement("span", { className: "font-semibold normal-case tracking-normal text-[#C89B6E]" }, sum.isOlder ? lang === "zh" ? "4\u201319 \u6B72" : "4\u201319" : lang === "zh" ? "0\u20133 \u6B72" : "0\u20133")), /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-semibold text-[#C89B6E] bg-white border border-[#D5C6E0] px-2 py-0.5 rounded-full" }, lang === "zh" ? "\u958B\u555F" : "Open")),
      /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-[#3B3146]" }, sum.text),
      sum.empty && /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#C89B6E] mt-0.5" }, lang === "zh" ? "\u9EDE\u64CA\u65B0\u589E\u4ECA\u65E5\u7D00\u9304" : "Tap to add today\u2019s logs")
    );
  })(), dueMeds.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "text-center py-4" }, /* @__PURE__ */ React.createElement("div", { className: "w-12 h-12 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mx-auto mb-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "CheckCircle2", className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500" }, t.allTakenToday), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-400 mt-1" }, t.noMedsToday)) : /* @__PURE__ */ React.createElement("div", { className: "space-y-2.5" }, dueMeds.map((slot) => /* @__PURE__ */ React.createElement("div", { key: slot.doseKey + "-" + slot.medId, className: `flex items-center justify-between gap-3 rounded-2xl p-3 neo-card-sm ${slot.isLate ? "ring-1 ring-amber-300/80" : ""}` }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap" }, /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-sm text-slate-800 leading-snug break-words" }, slot.name), slot.time && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-mono font-bold bg-white border border-sakura-200 text-sakura-700 px-1.5 py-0.5 rounded-full" }, slot.time), slot.isPRN && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full" }, lang === "zh" ? "\u4E0D\u5B9A\u6642" : "PRN"), slot.isLate && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-amber-500 text-white shadow-sm" }, lang === "zh" ? "\u9072\u5230" : "Late")), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 break-words" }, slot.dosage), member ? /* @__PURE__ */ React.createElement("div", { className: "inline-flex items-center gap-1.5 mt-1 max-w-full rounded-full bg-white border border-[#E4D8EE] pl-0.5 pr-2 py-0.5" }, /* @__PURE__ */ React.createElement("span", { className: `w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${member.avatarBg || "bg-[#EFE7F5]"}` }, member.avatarEmoji || "🧑"), /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-bold text-[#3B3146] truncate" }, member.name)) : null, slot.caseTitle && /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-sakura-600 mt-0.5 break-words" }, slot.caseTitle)), /* @__PURE__ */ React.createElement("div", { className: "m3-btn-group shrink-0", role: "group", "aria-label": lang === "zh" ? "用藥操作" : "Dose actions" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => onDoseAction ? onDoseAction(slot.medId, slot.doseKey, "taken") : onRecordIntake(slot.medId),
      className: "m3-btn-filled"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Check", className: "w-3.5 h-3.5" }),
    t.takeNow
  ), (onDoseAction || onSkipMed) && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => onDoseAction ? onDoseAction(slot.medId, slot.doseKey, "skipped") : onSkipMed(slot.medId),
      className: "is-muted"
    },
    lang === "zh" ? "略過" : "Skip"
  )))))), /* @__PURE__ */ React.createElement("div", { id: "member-active-cases", className: "neo-card p-5 space-y-3 scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm flex items-center gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center" }, /* @__PURE__ */ React.createElement(Icon, { name: "Activity", className: "w-4 h-4 text-amber-600" })), t.activeCasesTitle), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: (e) => { e.preventDefault(); e.stopPropagation(); if (typeof onOpenCreateCase === "function") onOpenCreateCase(); }, className: "bg-[#C89B6E] hover:opacity-95 text-white text-[11px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1 shadow-sm transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), t.logNewIllness)), activeCases.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "text-center py-5" }, /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500" }, t.noActiveCases)) : /* @__PURE__ */ React.createElement("div", { className: "space-y-2" }, activeCases.map((c) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: c.id,
      onClick: () => onSelectCase(c.id),
      className: "w-full text-left neo-row p-3.5 transition flex items-center justify-between group hover:brightness-[0.99]"
    },
    /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1 pr-2" }, /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-sm text-slate-800 leading-snug break-words" }, c.title), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, t.onset, ": ", c.startDate)),
    /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-4 h-4 text-slate-300 group-hover:text-sakura-400 transition" })
  ))))), /* @__PURE__ */ React.createElement("div", { id: "member-health-story", className: "lg:col-span-3 scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "neo-card p-5 h-full" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 mb-4" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm flex items-center gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "w-7 h-7 rounded-lg bg-sky-50 flex items-center justify-center" }, /* @__PURE__ */ React.createElement(Icon, { name: "Clock", className: "w-4 h-4 text-sky-600" })), t.healthStory), activeCases.length > 0 && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onSelectCase(activeCases[0].id), className: "text-[11px] font-semibold text-[#C89B6E] bg-white border border-[#D5C6E0] hover:bg-[#E7F2EC] px-2.5 py-1 rounded-full inline-flex items-center gap-1 transition" }, t.viewTimeline, /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-3.5 h-3.5" }))), isChildcareMember(member) && window.FamCareBabyQuickLog && window.FamCareBabyQuickLog.BabyMemberSection && /* @__PURE__ */ React.createElement(window.FamCareBabyQuickLog.BabyMemberSection, {
      member,
      babyEvents,
      lang,
      Icon,
      onQuickLog: (id) => onOpenBabyQuickLog && onOpenBabyQuickLog(id)
    }), window.FamCareVaccine && window.FamCareVaccine.VaccineSchedulePanel && (function () {
      if (isAdultMember(member)) return false;
      const ageNum = member && (typeof member.age === "number" ? member.age : parseInt(member.age, 10));
      let showVax = false;
      if (!isNaN(ageNum) && ageNum <= 18) showVax = true;
      if (member && member.dob && window.FamCareVaccine.parseDob) {
        const birth = window.FamCareVaccine.parseDob(member.dob);
        if (birth) {
          const months = (Date.now() - birth.getTime()) / (30.44 * 24 * 3600 * 1000);
          if (months <= 216) showVax = true;
          if (!isNaN(ageNum) && ageNum > 18) showVax = false;
        }
      }
      if (!showVax && isChildcareMember(member)) showVax = true;
      return showVax;
    })() && /* @__PURE__ */ React.createElement(window.FamCareVaccine.VaccineSchedulePanel, {
      member,
      vaccines: vaccines || [],
      lang,
      Icon,
      onMarkDone: (row) => {
        if (!onSaveVaccine || !member) return;
        onSaveVaccine({
          id: "vax_" + member.id + "_" + row.id + "_" + Date.now(),
          memberId: member.id,
          scheduleId: row.id,
          vaccineKey: row.vaccineKey || row.id,
          vaccineId: row.id,
          name: lang === "zh" ? row.nameZh : row.nameEn,
          doseNumber: 1,
          dueDate: row.dueDate,
          status: "done",
          date: new Date().toISOString().slice(0, 10),
          completedAt: new Date().toISOString().slice(0, 10),
          givenAt: new Date().toISOString(),
          note: null
        });
      },
      onUndoDone: (row) => {
        if (!onDeleteVaccine) return;
        const match = (vaccines || []).find((v) => v.memberId === member.id && (v.scheduleId === row.id || v.vaccineKey === row.id || v.vaccineId === row.id));
        if (match) onDeleteVaccine(match.id);
      }
    }), /* @__PURE__ */ React.createElement(
    TimelineList,
    {
      theme: "sakura",
      order: "desc",
      items: mapHealthStoryToTimelineItems(timelineItems.slice(0, 8), { onSelectCase }),
      empty: /* @__PURE__ */ React.createElement("div", { className: "text-center py-12 anim-fade-up" }, /* @__PURE__ */ React.createElement("div", { className: "text-3xl mb-2" }, "\u{1F49A}"), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-500" }, t.warmHealthyMsg), /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: onOpenCreateCase,
          className: "mt-4 text-xs font-semibold text-sakura-600 hover:text-sakura-700 underline underline-offset-2"
        },
        t.startCare
      ))
    }
  )))));
}
function MemberPageHeader({
  member,
  family,
  cases,
  pageLabel,
  pageBadge,
  summaryText,
  subtitle,
  onSelectMember,
  onBack,
  showAddMember,
  onOpenAddMember,
  lang,
  t
}) {
  if (!member) return null;
  const list = family || [];
  return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 bg-gradient-to-br from-[#E7F2EC] via-[#FFF8F5] to-white space-y-3" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2" }, onBack ? /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onBack, className: "text-xs font-semibold text-[#C89B6E] bg-white border border-[#D5C6E0] px-3 py-1.5 rounded-xl flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "ArrowLeft", className: "w-3.5 h-3.5" }), t.babyBack || t.back || (lang === "zh" ? "返回" : "Back")) : /* @__PURE__ */ React.createElement("span", { className: "w-1" }), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-wide text-[#C89B6E]" }, pageLabel), pageBadge ? /* @__PURE__ */ React.createElement("span", { className: "text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-[#E7F2EC] text-[#C89B6E] border border-[#D5C6E0]" }, pageBadge) : null)), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement("div", { className: `w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-sm ${member.avatarBg || "bg-[#D5C6E0]"}` }, member.avatarEmoji || "\u{1F9D1}"), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /* @__PURE__ */ React.createElement("h2", { className: "font-bold text-slate-800 text-base truncate" }, member.name), summaryText ? /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#D5C6E0] text-[#C89B6E]" }, summaryText) : null), subtitle ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-[#C89B6E]" }, subtitle) : null)), list.length >= 1 && /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-0.5" }, list.map((m) => {
    const sel = m.id === member.id;
    const activeCount = (cases || []).filter((c) => c.memberId === m.id && c.status === "Active").length;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: m.id,
        type: "button",
        onClick: () => onSelectMember && onSelectMember(m.id),
        className: `shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold border transition ${sel ? "bg-sakura-600 text-white border-sakura-600 shadow-sm" : "bg-white text-sakura-700 border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
      },
      /* @__PURE__ */ React.createElement("span", { className: `w-6 h-6 rounded-full flex items-center justify-center text-sm ${m.avatarBg || "bg-[#D5C6E0]"}` }, m.avatarEmoji || "\u{1F9D1}"),
      /* @__PURE__ */ React.createElement("span", { className: "max-w-[160px] truncate" }, m.name),
      activeCount > 0 ? /* @__PURE__ */ React.createElement("span", { className: `min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${sel ? "bg-white/25 text-white" : "bg-sakura-600 text-white"}` }, activeCount) : null
    );
  }), showAddMember && onOpenAddMember ? /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: onOpenAddMember,
      className: "shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold bg-white text-[#C89B6E] border border-dashed border-[#D5C6E0] hover:bg-[#E7F2EC]"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }),
    /* @__PURE__ */ React.createElement("span", null, t.addMember || (lang === "zh" ? "新增" : "Add"))
  ) : null));
}


/** polish.3 — extract medication summary strip (no data key changes) */
function MemberMedSummary({ dueMeds, nextMed, lang }) {
  const list = dueMeds || [];
  return /* @__PURE__ */ React.createElement("div", { className: `shrink-0 rounded-2xl p-3 space-y-1.5 border ${list.length ? "bg-sakura-100/80 border-sakura-300" : "bg-sakura-50/60 border-sakura-100"}` },
    /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-sakura-700" }, lang === "zh" ? "下一劑用藥" : "Next medicine"),
    nextMed
      ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-700 font-medium" },
          nextMed.name,
          nextMed.dosage ? /* @__PURE__ */ React.createElement("span", { className: "text-slate-500" }, " · ", nextMed.dosage) : null,
          nextMed.time ? /* @__PURE__ */ React.createElement("span", { className: "text-sakura-700 font-mono ml-1" }, nextMed.time) : null,
          nextMed.isLate ? /* @__PURE__ */ React.createElement("span", { className: "ml-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-amber-600 text-white" }, lang === "zh" ? "遲到" : "Late") : null,
          list.length > 1 ? /* @__PURE__ */ React.createElement("span", { className: "block text-[10px] text-slate-500 mt-0.5" }, lang === "zh" ? `今日尚餘 ${list.length} 劑` : `${list.length} doses left today`) : null
        )
      : /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 italic" }, lang === "zh" ? "今日無需服藥" : "No medicine due today")
  );
}

function CasesListView({ member, cases, logs, family, onSelectMember, onSelectCase, onOpenCreateCase, onTogglePinCase, onOpenAddMember, onOpenCareCenter, formatTemp, t, lang }) {
  const [filterStatus, setFilterStatus] = useState("Active");
  const [searchQuery, setSearchQuery] = useState("");
  if (!member) {
    return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-10 text-center space-y-5 my-6" }, /* @__PURE__ */ React.createElement("div", { className: "w-16 h-16 bg-sakura-50 text-sakura-400 rounded-full flex items-center justify-center mx-auto shadow-inner" }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-8 h-8" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, t.noMembersYet), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 max-w-sm mx-auto mt-1" }, t.noMembersDesc)), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: onOpenAddMember,
        className: "bg-sakura-600 hover:bg-sakura-700 text-white font-semibold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 shadow-sm transition"
      },
      /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }),
      /* @__PURE__ */ React.createElement("span", null, t.addMember)
    ));
  }
  const activeCases = cases.filter((c) => c.status === "Active");
  const recoveredCases = cases.filter((c) => c.status === "Recovered");
  const q = searchQuery.trim().toLowerCase();
  const filteredCases = sortCasesPinnedFirst(cases.filter((c) => {
    if (filterStatus === "Active" && c.status !== "Active") return false;
    if (filterStatus === "Recovered" && c.status !== "Recovered") return false;
    if (!q) return true;
    const hay = [c.title, c.diagnosis, c.doctorName, ...(c.symptoms || [])].filter(Boolean).join(" ").toLowerCase();
    return hay.includes(q);
  }));
  const grouped = {};
  filteredCases.forEach((c) => {
    const { year: y, month: m } = parseLocalYearMonth(c.startDate);
    if (!grouped[y]) grouped[y] = {};
    if (!grouped[y][m]) grouped[y][m] = [];
    grouped[y][m].push(c);
  });
  const years = Object.keys(grouped).map(Number).sort((a, b) => b - a);
  const monthNames = lang === "zh" ? ["1\u6708", "2\u6708", "3\u6708", "4\u6708", "5\u6708", "6\u6708", "7\u6708", "8\u6708", "9\u6708", "10\u6708", "11\u6708", "12\u6708"] : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ React.createElement(MemberPageHeader, {
    member,
    family,
    cases,
    pageLabel: t.cases || (lang === "zh" ? "患病個案" : "Illness"),
    pageBadge: lang === "zh" ? `${activeCases.length} 進行中` : `${activeCases.length} active`,
    summaryText: activeCases.length > 0 ? (lang === "zh" ? `監測中 ${activeCases.length} 個案` : `Monitoring ${activeCases.length}`) : (lang === "zh" ? "暫無進行中個案" : "No active cases"),
    subtitle: (lang === "zh" ? "進行中與已康復的患病歷程" : "Active and recovered sickness records") + (formatMemberAgeLabel(member, lang) ? ` · ${formatMemberAgeLabel(member, lang)}` : ""),
    onSelectMember,
    showAddMember: true,
    onOpenAddMember,
    lang,
    t
  }),
  /* polish.6: prominent Care Center entry on Family page (fail-closed gating) */
  (isAdultMember(member) || isChildcareMember(member)) && /* @__PURE__ */ React.createElement("button", {
    type: "button",
    onClick: () => onOpenCareCenter && onOpenCareCenter(member && member.id),
    className: "w-full neo-card p-4 flex items-center gap-3 text-left border border-[#C3DDD1] bg-gradient-to-r from-[#E7F2EC] via-white to-[#FDF8F2] hover:brightness-[0.98] transition shadow-sm",
    "aria-label": lang === "zh" ? "進入照護中心" : "Open Care Center"
  },
    /* @__PURE__ */ React.createElement("div", { className: "w-12 h-12 rounded-2xl bg-[#E7F2EC] text-[#5C8A76] flex items-center justify-center shrink-0" },
      /* @__PURE__ */ React.createElement(Icon, { name: "HeartPulse", className: "w-6 h-6" })
    ),
    /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-w-0" },
      /* @__PURE__ */ React.createElement("p", { className: "text-sm font-extrabold text-[#2C241E]" }, lang === "zh" ? "照護中心" : "Care Center"),
      /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#6B5E55] mt-0.5 leading-snug" },
        isAdultMember(member)
          ? (lang === "zh" ? "成人血壓／心跳／血糖／體溫" : "Adult BP, HR, glucose & temp")
          : (lang === "zh" ? "兒童飲食／排泄／睡眠／成長" : "Childcare feed, sleep & growth"))
    ),
    /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-5 h-5 text-[#9E7850] shrink-0" })
  ),
  /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-3" },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-end gap-2 flex-wrap" },
      /* @__PURE__ */ React.createElement(
        "button",
        {
          onClick: onOpenCreateCase,
          className: "bg-[#C89B6E] hover:opacity-95 text-white font-semibold px-3.5 py-2 rounded-full text-xs flex items-center gap-1 transition shadow-sm shrink-0"
        },
        /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }),
        /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "記錄新病情" : "Log Case")
      )
    ),
    /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-2" },
      /* @__PURE__ */ React.createElement("input", {
        type: "search",
        value: searchQuery,
        onChange: (e) => setSearchQuery(e.target.value),
        placeholder: lang === "zh" ? "搜尋個案、症狀或診斷…" : "Search cases, symptoms, diagnosis…",
        className: "flex-1 min-w-[180px] text-xs rounded-xl px-3 py-2"
      }),
      /* @__PURE__ */ React.createElement("div", { className: "flex gap-1.5 flex-wrap" }, /* @__PURE__ */ React.createElement(
        "button",
        {
          onClick: () => setFilterStatus("Active"),
          className: `px-3 py-1.5 rounded-full text-xs font-semibold border transition ${filterStatus === "Active" ? "bg-[#C89B6E] text-white border-[#C89B6E] shadow-sm" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
        },
        lang === "zh" ? "\u9032\u884C\u4E2D" : "Active",
        " (",
        activeCases.length,
        ")"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          onClick: () => setFilterStatus("Recovered"),
          className: `px-3 py-1.5 rounded-full text-xs font-semibold border transition ${filterStatus === "Recovered" ? "bg-emerald-600 text-white border-emerald-600 shadow-sm" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
        },
        lang === "zh" ? "\u5DF2\u5EB7\u5FA9" : "Recovered",
        " (",
        recoveredCases.length,
        ")"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          onClick: () => setFilterStatus("All"),
          className: `px-3 py-1.5 rounded-full text-xs font-semibold border transition ${filterStatus === "All" ? "bg-[#3B3146] text-white border-[#3B3146] shadow-sm" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}`
        },
        lang === "zh" ? "\u5168\u90E8" : "All",
        " (",
        cases.length,
        ")"
      ))
    )
  ), filteredCases.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-8 text-center text-xs text-slate-500 shadow-sm" }, q ? (lang === "zh" ? "找不到符合搜尋條件的個案。" : "No cases match your search.") : filterStatus === "Active" && (lang === "zh" ? "\u76EE\u524D\u6C92\u6709\u9032\u884C\u4E2D\u7684\u60A3\u75C5\u500B\u6848\u3002" : "No active sickness cases."), !q && filterStatus === "Recovered" && (lang === "zh" ? "\u76EE\u524D\u6C92\u6709\u5DF2\u5EB7\u5FA9\u7684\u500B\u6848\u7D00\u9304\u3002" : "No recovered case records."), !q && filterStatus === "All" && (lang === "zh" ? "\u5C1A\u7121\u4EFB\u4F55\u60A3\u75C5\u500B\u6848\u7D00\u9304\u3002" : "No case records found.")) : /* @__PURE__ */ React.createElement("div", { className: "space-y-6" }, years.map((y) => /* @__PURE__ */ React.createElement("div", { key: y, className: "space-y-3" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" }, /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-sakura-700" }, y), /* @__PURE__ */ React.createElement("div", { className: "h-px flex-1 bg-sakura-100" })), Object.keys(grouped[y]).map(Number).sort((a, b) => b - a).map((m) => /* @__PURE__ */ React.createElement("div", { key: m, className: "space-y-2.5" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold uppercase tracking-wide text-slate-400 ml-1" }, monthNames[m]), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" }, grouped[y][m].map((c) => {
    const caseLogs = logs.filter((l) => l.caseId === c.id).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const latestTempLog = caseLogs.find((l) => hasValidTemp(l.tempC)) || null;
    const latestAnyLog = caseLogs[0] || null;
    const visitCount = (c.visits || []).length;
    const isActive = c.status === "Active";
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: c.id,
        role: "button",
        tabIndex: 0,
        onClick: () => onSelectCase(c.id),
        onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectCase(c.id); } },
        className: `text-left neo-tile p-5 transition space-y-3 relative overflow-hidden flex flex-col justify-between cursor-pointer ${isActive ? "ring-2 ring-sakura-300/60" : ""}`
      },
      /* @__PURE__ */ React.createElement("span", { className: `absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full shadow-sm ${isActive ? "bg-sakura-600 text-white" : "bg-emerald-600 text-white"}` }, isActive ? lang === "zh" ? "\u9032\u884C\u4E2D" : "Active" : lang === "zh" ? "\u5DF2\u5EB7\u5FA9" : "Recovered"), /* @__PURE__ */ React.createElement("button", { type: "button", title: c.pinned ? (lang === "zh" ? "取消釘選" : "Unpin") : (lang === "zh" ? "釘選" : "Pin"), onClick: (e) => { e.stopPropagation(); if (typeof onTogglePinCase === "function") onTogglePinCase(c.id); }, className: `absolute top-3 left-3 text-[11px] font-bold px-2 py-0.5 rounded-full border shadow-sm ${c.pinned ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-white/90 text-slate-500 border-slate-200"}` }, /* @__PURE__ */ React.createElement(Icon, { name: c.pinned ? "Pin" : "Bookmark", className: "w-3.5 h-3.5" })),
      /* @__PURE__ */ React.createElement("div", { className: "space-y-3 w-full" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-3 pr-16" }, /* @__PURE__ */ React.createElement("div", { className: `w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm shrink-0 ${isActive ? "bg-sakura-100 text-sakura-600" : "bg-emerald-50 text-emerald-600"}` }, /* @__PURE__ */ React.createElement(Icon, { name: isActive ? "Activity" : "CheckCircle2", className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm leading-snug break-words" }, c.title), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, t.onset, ": ", c.startDate), /* @__PURE__ */ React.createElement("span", { className: `inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${isActive ? "bg-[#E7F2EC] text-[#3B3146]" : "bg-slate-100 text-slate-600"}` }, lang === "zh" ? `${caseLogs.length} \u7B46\u7D00\u9304${visitCount ? ` \xB7 ${visitCount} \u6B21\u8A3A\u75C7` : ""}` : `${caseLogs.length} log(s)${visitCount ? ` \xB7 ${visitCount} visit(s)` : ""}`))), /* @__PURE__ */ React.createElement("div", { className: `rounded-2xl p-3 space-y-1 border ${isActive ? "bg-sakura-100/70 border-sakura-200" : "bg-sakura-50/60 border-sakura-100"}` }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-sakura-600" }, latestTempLog ? t.latestTempLabel || (lang === "zh" ? "\u6700\u65B0\u9AD4\u6EAB" : "Latest temp") : latestAnyLog ? lang === "zh" ? "\u6700\u65B0\u7D00\u9304" : "Latest log" : t.diagnosis || (lang === "zh" ? "\u8A3A\u65B7" : "Diagnosis")), latestTempLog ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-700 font-medium flex items-center justify-between gap-2" }, /* @__PURE__ */ React.createElement("span", { className: `font-bold ${getTempTextClass(latestTempLog.tempC)}` }, formatTemp(latestTempLog.tempC)), /* @__PURE__ */ React.createElement("span", { className: "text-[10px] text-slate-400 shrink-0" }, new Date(latestTempLog.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }))) : latestAnyLog ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-700 font-medium break-words" }, [(latestAnyLog.symptoms || []).slice(0, 2).join(lang === "zh" ? "\u3001" : ", "), latestAnyLog.notes].filter(Boolean).join(" \xB7 ") || (lang === "zh" ? "\u89C0\u5BDF\u7D00\u9304" : "Symptom check-in")) : c.diagnosis ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-700 font-medium break-words" }, c.diagnosis) : /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-400 italic" }, lang === "zh" ? "\u5C1A\u672A\u6709\u75C7\u72C0\u6216\u9AD4\u6EAB\u7D00\u9304" : "No logs recorded yet"))),
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 w-full pt-0.5" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1 min-w-0" }, c.symptoms && c.symptoms.length > 0 ? c.symptoms.slice(0, 3).map((s, idx) => /* @__PURE__ */ React.createElement("span", { key: idx, className: "text-[10px] bg-[#E7F2EC] text-[#3B3146] border border-[#C89B6E] px-2 py-0.5 rounded-full break-words" }, s)) : /* @__PURE__ */ React.createElement("span", { className: "text-[10px] text-slate-400 break-words" }, c.doctorName || (lang === "zh" ? "\u9EDE\u64CA\u67E5\u770B\u6B77\u7A0B" : "Tap to open"))), /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: "w-4 h-4 text-sakura-400 shrink-0" }))
    );
  }))))))));
}
function RemindersView({ member, memberMeds, cases, family, onSelectMember, onRecordIntake, onSkipMed, onDoseAction, onOpenAddMed, onOpenAddMember, onEditMed, onDeleteMed, onToggleArchive, t, lang }) {
  const [showSwipeTip, setShowSwipeTip] = useState(() => {
    try {
      return localStorage.getItem("famcare_swipe_tip") !== "1";
    } catch (e) {
      return true;
    }
  });
  const [medFilter, setMedFilter] = useState("active");
  const [medViewMode, setMedViewMode] = useState("today");
  const [histDate, setHistDate] = useState(() => getLocalDateString());
  const [histFilter, setHistFilter] = useState("all");
  const [timeSheet, setTimeSheet] = useState(null);
  const dismissSwipeTip = () => {
    setShowSwipeTip(false);
    try {
      localStorage.setItem("famcare_swipe_tip", "1");
    } catch (e) {
    }
  };
  const openTimeSheet = (medId, doseKey, action, currentIso, title) => {
    setTimeSheet({
      medId,
      doseKey,
      action: action || "taken",
      actedAtLocal: toDatetimeLocalValue(currentIso || null),
      title: title || ""
    });
  };
  const confirmTimeSheet = () => {
    if (!timeSheet || !onDoseAction) {
      setTimeSheet(null);
      return;
    }
    const iso = fromDatetimeLocalValue(timeSheet.actedAtLocal);
    onDoseAction(timeSheet.medId, timeSheet.doseKey, timeSheet.action, { actedAt: iso });
    setTimeSheet(null);
  };
  if (!member) {
    return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-10 text-center space-y-5 my-6" }, /* @__PURE__ */ React.createElement("div", { className: "w-16 h-16 bg-sakura-50 text-sakura-400 rounded-full flex items-center justify-center mx-auto shadow-inner" }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-8 h-8" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, t.noMembersYet), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 max-w-sm mx-auto mt-1" }, t.noMembersDesc)), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: onOpenAddMember,
        className: "bg-sakura-500 hover:bg-sakura-600 text-white font-semibold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 shadow-sm transition"
      },
      /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }),
      /* @__PURE__ */ React.createElement("span", null, t.addMember)
    ));
  }
  const todayStr = getLocalDateString();
  const activeMeds = memberMeds.filter((m) => !isMedInactive(m, todayStr));
  const archivedMeds = memberMeds.filter((m) => isMedInactive(m, todayStr));
  const shown = medFilter === "active" ? activeMeds : archivedMeds;
  const allOutcomes = collectMedOutcomes(memberMeds);
  let histItems;
  if (histDate) {
    // Day view: show every scheduled dose slot for that calendar day (pending included)
    histItems = [];
    memberMeds.forEach((m) => {
      const slots = getDoseSlotsForDate(m, histDate);
      slots.forEach((slot) => {
        if (histFilter === "taken" && slot.status !== "taken") return;
        if (histFilter === "skipped" && slot.status !== "skipped") return;
        if (histFilter === "pending" && slot.status !== "pending") return;
        histItems.push({
          id: m.id + "|" + slot.doseKey,
          medId: m.id,
          medName: m.name,
          dosage: m.dosage,
          doseKey: slot.doseKey,
          date: slot.date,
          time: slot.time,
          status: slot.status,
          actedAt: slot.actedAt,
          isLate: !!slot.isLate
        });
      });
    });
    histItems.sort((a, b) => {
      const ta = parseDoseMins(a.time);
      const tb = parseDoseMins(b.time);
      if (ta != null && tb != null && ta !== tb) return ta - tb;
      if (ta != null && tb == null) return -1;
      if (ta == null && tb != null) return 1;
      return String(a.medName || "").localeCompare(String(b.medName || ""));
    });
  } else {
    histItems = allOutcomes.filter((it) => {
      if (histFilter === "taken" && it.status !== "taken") return false;
      if (histFilter === "skipped" && it.status !== "skipped") return false;
      if (histFilter === "pending") return false;
      return true;
    }).sort((a, b) => String(b.actedAt || "").localeCompare(String(a.actedAt || "")));
  }
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-5" }, /* @__PURE__ */ React.createElement(MemberPageHeader, {
    member,
    family,
    cases,
    pageLabel: t.medicines || (lang === "zh" ? "用藥提醒" : "Medicines"),
    pageBadge: lang === "zh" ? "處方管理" : "Prescriptions",
    summaryText: (() => {
      const activeMeds = (memberMeds || []).filter((m) => !m.archived);
      return activeMeds.length > 0 ? (lang === "zh" ? `${activeMeds.length} 項進行中` : `${activeMeds.length} active`) : (lang === "zh" ? "暫無進行中處方" : "No active meds");
    })(),
    subtitle: (lang === "zh" ? "進行中與已結束的處方" : "Active and archived prescriptions") + (formatMemberAgeLabel(member, lang) ? ` · ${formatMemberAgeLabel(member, lang)}` : ""),
    onSelectMember,
    showAddMember: true,
    onOpenAddMember,
    lang,
    t
  }), (() => {
    let dueCount = 0;
    let lateCount = 0;
    let takenCount = 0;
    activeMeds.forEach((m) => {
      getTodayDoseSlots(m, todayStr).forEach((s) => {
        if (s.status === "taken") takenCount++;
        else if (s.status === "pending") {
          dueCount++;
          if (s.isLate) lateCount++;
        }
      });
    });
    return /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-3" },
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap" },
          /* @__PURE__ */ React.createElement("span", { className: `text-[11px] font-semibold px-2.5 py-1 rounded-full border ${dueCount > 0 ? "bg-[#F7EBDD] border-[#D7B690] text-[#3B3146]" : "bg-[#E7F2EC] border-[#C3DDD1] text-[#3B3146]"}` }, lang === "zh" ? `\u5F85\u670D ${dueCount}` : `${dueCount} due`),
          lateCount > 0 && /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500 text-white" }, lang === "zh" ? `\u9072\u5230 ${lateCount}` : `${lateCount} late`),
          /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#E7F2EC] border border-[#C3DDD1] text-[#3B3146]" }, lang === "zh" ? `\u5DF2\u670D ${takenCount}` : `${takenCount} taken`)
        ),
        /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddMed, className: "bg-[#C89B6E] hover:opacity-95 text-white font-semibold px-3.5 py-2 rounded-full text-xs flex items-center gap-1 transition shadow-sm shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u65B0\u589E\u8655\u65B9\u85E5" : "Add Medication"))
      ),
      /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2 items-center pt-2 border-t border-[#D5C6E0]/50" },
        /* @__PURE__ */ React.createElement("div", { className: "inline-flex rounded-full border border-[#D5C6E0] bg-white p-0.5 shadow-sm" }, /* @__PURE__ */ React.createElement(
          "button",
          {
            type: "button",
            onClick: () => setMedViewMode("today"),
            className: `px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${medViewMode === "today" ? "bg-[#C89B6E] text-white shadow-sm" : "text-slate-600 hover:bg-[#E7F2EC]"}`
          },
          lang === "zh" ? "\u4ECA\u65E5\u5291\u91CF" : "Today"
        ), /* @__PURE__ */ React.createElement(
          "button",
          {
            type: "button",
            onClick: () => setMedViewMode("history"),
            className: `px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${medViewMode === "history" ? "bg-[#C89B6E] text-white shadow-sm" : "text-slate-600 hover:bg-[#E7F2EC]"}`
          },
          lang === "zh" ? "\u670D\u85E5\u7D00\u9304" : "History"
        )),
        medViewMode === "today" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { onClick: () => setMedFilter("active"), className: `px-3 py-1.5 rounded-full text-xs font-semibold border transition ${medFilter === "active" ? "bg-[#C89B6E] text-white border-[#C89B6E] shadow-sm" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}` }, lang === "zh" ? "\u9032\u884C\u4E2D" : "Active", " (", activeMeds.length, ")"), /* @__PURE__ */ React.createElement("button", { onClick: () => setMedFilter("archived"), className: `px-3 py-1.5 rounded-full text-xs font-semibold border transition ${medFilter === "archived" ? "bg-[#3B3146] text-white border-[#3B3146] shadow-sm" : "bg-white text-slate-600 border-[#D5C6E0] hover:bg-[#E7F2EC]"}` }, lang === "zh" ? "\u5DF2\u7D50\u675F" : "Archived", " (", archivedMeds.length, ")"))
      )
    );
  })(), medViewMode === "history" ? /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 shadow-sm space-y-3" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center gap-2 justify-between" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, lang === "zh" ? "\u6B77\u53F2\u670D\u85E5\u7D00\u9304" : "Medicine history"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500" }, lang === "zh" ? "\u6309\u65E5\u671F\u6AA2\u8996\u9810\u5B9A\u5291\u91CF\uFF0C\u53EF\u88DC\u8A18\u6216\u7DE8\u8F2F\u5BE6\u969B\u670D\u7528\u6642\u9593\u8207\u72C0\u614B" : "Review scheduled doses by day; add or edit taken times and status")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      value: histDate,
      onChange: (e) => setHistDate(e.target.value),
      className: "text-xs border border-sakura-100 rounded-xl px-3 py-2 bg-white text-slate-700"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5" }, [
    { k: "all", zh: "\u5168\u90E8", en: "All" },
    { k: "pending", zh: "\u5F85\u670D", en: "Pending" },
    { k: "taken", zh: "\u5DF2\u670D", en: "Taken" },
    { k: "skipped", zh: "\u7565\u904E", en: "Skipped" }
  ].map((f) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: f.k,
      type: "button",
      onClick: () => setHistFilter(f.k),
      className: `px-3 py-1 rounded-full text-[11px] font-semibold border transition ${histFilter === f.k ? "bg-sakura-500 text-white border-sakura-400" : "bg-white text-slate-600 border-sakura-100"}`
    },
    lang === "zh" ? f.zh : f.en
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setHistDate(getLocalDateString()),
      className: "px-3 py-1 rounded-full text-[11px] font-semibold border border-slate-200 text-slate-600 bg-white"
    },
    lang === "zh" ? "\u4ECA\u5929" : "Today"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        setHistDate("");
        setHistFilter("all");
      },
      className: "px-3 py-1 rounded-full text-[11px] font-semibold border border-slate-200 text-slate-600 bg-white"
    },
    lang === "zh" ? "\u5168\u90E8\u65E5\u671F" : "All dates"
  ))), histItems.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-8 text-center text-xs text-slate-500 shadow-sm" }, lang === "zh" ? "\u6B64\u689D\u4EF6\u4E0B\u6C92\u6709\u670D\u85E5\u7D00\u9304\u3002\u53EF\u6539\u65E5\u671F\u6216\u6A19\u8A18\u300C\u5168\u90E8\u65E5\u671F\u300D\u3002" : "No dose records for this filter. Try another date or \u201CAll dates\u201D.") : /* @__PURE__ */ React.createElement("div", { className: "space-y-2" }, histItems.map((it) => /* @__PURE__ */ React.createElement("div", { key: it.id, className: `rounded-2xl border p-3.5 flex items-start gap-3 shadow-sm ${it.status === "taken" ? "bg-emerald-50/80 border-emerald-200" : it.status === "skipped" ? "bg-[#FAF5EB] border-slate-200" : it.isLate ? "bg-amber-50/80 border-amber-200" : "bg-white border-sakura-100"}` }, /* @__PURE__ */ React.createElement("div", { className: `w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-lg ${it.status === "taken" ? "bg-emerald-100" : it.status === "skipped" ? "bg-slate-200" : it.isLate ? "bg-amber-100" : "bg-sakura-50"}` }, it.status === "taken" ? "✅" : it.status === "skipped" ? "⏭️" : it.isLate ? "⏰" : "⏳"), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-slate-800 break-words" }, it.medName), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, it.dosage || "", it.time ? ` · ${lang === "zh" ? "預定" : "Sched."} ${it.time}` : ` · ${lang === "zh" ? "全日" : "Daily"}`, it.date ? ` · ${it.date}` : ""), it.status === "pending" ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-amber-800 mt-1" }, lang === "zh" ? (it.isLate ? "已過預定時間 — 可補記" : "待服 — 可補記或標記略過") : (it.isLate ? "Past scheduled time — can backfill" : "Pending — mark taken or skipped")) : /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-700 mt-1" }, it.status === "taken" ? lang === "zh" ? "實際服用" : "Taken at" : lang === "zh" ? "略過於" : "Skipped at", " ", /* @__PURE__ */ React.createElement("span", { className: "font-mono" }, formatActedAtLabel(it.actedAt, { withDate: true }) || "—")), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 mt-2" }, it.status === "pending" ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDoseAction && onDoseAction(it.medId, it.doseKey, "taken"), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sakura-500 text-white" }, lang === "zh" ? "已服" : "Took"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openTimeSheet(it.medId, it.doseKey, "taken", null, it.medName), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-sakura-200 text-sakura-700" }, lang === "zh" ? "指定時間" : "Set time"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDoseAction && onDoseAction(it.medId, it.doseKey, "skipped"), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600" }, lang === "zh" ? "略過" : "Skip")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => openTimeSheet(it.medId, it.doseKey, "setTime", it.actedAt, it.medName), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-emerald-200 text-emerald-800" }, lang === "zh" ? "改時間" : "Edit time"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDoseAction && onDoseAction(it.medId, it.doseKey, it.status === "taken" ? "skipped" : "taken"), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600" }, it.status === "taken" ? (lang === "zh" ? "改為略過" : "Mark skip") : (lang === "zh" ? "改為已服" : "Mark took")), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDoseAction && onDoseAction(it.medId, it.doseKey, "undo"), className: "min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600" }, lang === "zh" ? "撤銷" : "Undo")))), /* @__PURE__ */ React.createElement("span", { className: `text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${it.status === "taken" ? "bg-emerald-500 text-white" : it.status === "skipped" ? "bg-slate-500 text-white" : it.isLate ? "bg-amber-500 text-white" : "bg-sakura-500 text-white"}` }, it.status === "taken" ? lang === "zh" ? "已服" : "Took" : it.status === "skipped" ? lang === "zh" ? "略過" : "Skip" : it.isLate ? lang === "zh" ? "遲到" : "Late" : lang === "zh" ? "待服" : "Due"))))) : /* @__PURE__ */ React.createElement(React.Fragment, null, showSwipeTip && shown.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl border border-sakura-200 bg-gradient-to-r from-sakura-50 to-white p-3.5 flex items-start gap-3 shadow-sm lg:hidden" }, /* @__PURE__ */ React.createElement("div", { className: "w-10 h-10 rounded-xl bg-sakura-100 text-sakura-600 flex items-center justify-center shrink-0 text-lg" }, "\u{1F448}"), /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-800" }, lang === "zh" ? "\u6ED1\u52D5\u63D0\u793A" : "Swipe tips"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, lang === "zh" ? "\u2190 \u5411\u5DE6\u6ED1\uFF1A\u7D50\u675F\uFF0F\u6B78\u6A94\uFF08\u5DF2\u7D50\u675F\u53EF\u9084\u539F\uFF09\u3000\u2192 \u5411\u53F3\u6ED1\uFF1A\u522A\u9664\u3000\xB7 \u5E95\u90E8\u53EF\u7DE8\u8F2F\uFF0F\u670D\u85E5\uFF0F\u7565\u904E" : "\u2190 Swipe left: archive / restore\u3000\u2192 Swipe right: delete\u3000\xB7 Footer: edit / take / skip")), /* @__PURE__ */ React.createElement("button", { onClick: dismissSwipeTip, className: "text-slate-400 hover:text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center", "aria-label": "Dismiss" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" }))), shown.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "neo-card p-8 text-center text-xs text-slate-500 shadow-sm" }, medFilter === "active" ? lang === "zh" ? "\u6C92\u6709\u9032\u884C\u4E2D\u7684\u85E5\u7269\u3002" : "No active medicines." : lang === "zh" ? "\u6C92\u6709\u5DF2\u7D50\u675F\u7684\u85E5\u7269\u3002" : "No archived medicines.") : /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" }, shown.map((m) => {
    const isTakenToday = isMedTakenToday(m, todayStr);
    const isSkippedToday = isMedSkippedToday(m, todayStr);
    const isArchived = medFilter === "archived";
    const isLate = !isArchived && isMedLateToday(m, todayStr);
    const isDue = !isArchived && isMedDueToday(m, todayStr);
    const parentCase = cases.find((c) => c.id === m.caseId);
    const statusLabel = isArchived ? lang === "zh" ? "\u5DF2\u7D50\u675F" : "Archived" : isTakenToday ? lang === "zh" ? "\u5DF2\u670D\u85E5" : "Taken" : isSkippedToday ? lang === "zh" ? "\u5DF2\u7565\u904E" : "Skipped" : isLate ? lang === "zh" ? "\u9072\u5230" : "Late" : lang === "zh" ? "\u5F85\u670D\u85E5" : "Med due";
    const statusCls = isArchived ? "bg-slate-400 text-white" : isTakenToday ? "bg-emerald-500 text-white" : isSkippedToday ? "bg-slate-500 text-white" : isLate ? "bg-amber-500 text-white" : "bg-sakura-500 text-white";
    const cardCls = isArchived ? "neo-tile opacity-90" : isDue && isLate ? "neo-tile ring-2 ring-amber-300/70" : isDue ? "neo-tile ring-2 ring-sakura-300/60" : "neo-tile";
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: m.id,
        className: `relative overflow-hidden rounded-3xl border transition flex flex-col justify-between ${cardCls}`,
        onTouchStart: (e) => {
          e.currentTarget.dataset.sx = e.touches[0].clientX;
        },
        onTouchEnd: (e) => {
          const sx = parseFloat(e.currentTarget.dataset.sx || "0");
          const dx = e.changedTouches[0].clientX - sx;
          const arch = e.currentTarget.querySelector("[data-actions-archive]");
          const del = e.currentTarget.querySelector("[data-actions-delete]");
          arch == null ? void 0 : arch.classList.add("translate-x-full");
          del == null ? void 0 : del.classList.add("-translate-x-full");
          if (dx < -70) arch == null ? void 0 : arch.classList.remove("translate-x-full");
          if (dx > 70) del == null ? void 0 : del.classList.remove("-translate-x-full");
        }
      },
      /* @__PURE__ */ React.createElement("span", { className: `absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full shadow-sm ${statusCls}` }, statusLabel),
      /* @__PURE__ */ React.createElement("div", { className: "p-5 space-y-3 flex-1 flex flex-col justify-between" }, /* @__PURE__ */ React.createElement("div", { className: "space-y-3" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-3 pr-16" }, /* @__PURE__ */ React.createElement("div", { className: `w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm shrink-0 ${isArchived ? "bg-slate-100 text-slate-500" : isTakenToday ? "bg-emerald-50 text-emerald-600" : isSkippedToday ? "bg-slate-100 text-slate-500" : isLate ? "bg-amber-100 text-amber-700" : isDue ? "bg-sakura-100 text-sakura-600" : "bg-emerald-50 text-emerald-600"}` }, /* @__PURE__ */ React.createElement(Icon, { name: isArchived ? "Archive" : isTakenToday ? "CheckCircle2" : isSkippedToday ? "X" : "Pill", className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-800 text-sm leading-snug break-words" }, m.name), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 break-words mt-0.5" }, m.dosage, " \xB7 ", m.frequency), parentCase && /* @__PURE__ */ React.createElement("span", { className: "inline-block mt-1 text-[10px] font-semibold bg-[#E7F2EC] text-[#3B3146] border border-[#C89B6E] px-2 py-0.5 rounded-xl break-words leading-snug max-w-full" }, parentCase.title))), /* @__PURE__ */ React.createElement("div", { className: `rounded-2xl p-3 space-y-1.5 border ${isDue ? "bg-sakura-100/70 border-sakura-200" : "bg-sakura-50/60 border-sakura-100"}` }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-sakura-600" }, t.doseTimesLabel || (lang === "zh" ? "\u670D\u85E5\u6642\u9593" : "Scheduled times")), m.doseTimes && m.doseTimes.length > 0 ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1" }, m.doseTimes.map((tm, ti) => /* @__PURE__ */ React.createElement("span", { key: ti, className: "text-[11px] font-mono font-semibold bg-white/90 text-sakura-700 border border-sakura-200 px-2 py-0.5 rounded-full" }, tm))) : /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-400 italic" }, lang === "zh" ? "\u672A\u6307\u5B9A\u6642\u9593\u9EDE" : "No fixed times"), (m.startDate || m.durationDays) && /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500 pt-0.5" }, m.startDate || "", m.durationDays ? lang === "zh" ? ` \xB7 \u5171 ${m.durationDays} \u5929` : ` \xB7 ${m.durationDays} day(s)` : ""), m.notes && /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-600 italic break-words" }, m.notes))), !isArchived && /* @__PURE__ */ React.createElement("div", { className: "space-y-1.5 pt-1" }, getTodayDoseSlots(m, todayStr).map((slot) => /* @__PURE__ */ React.createElement("div", { key: slot.doseKey, className: `rounded-xl border px-2 py-1.5 ${slot.status === "taken" ? "bg-emerald-50 border-emerald-200" : slot.status === "skipped" ? "bg-slate-100 border-slate-200" : slot.isLate ? "bg-amber-50 border-amber-200" : "bg-white border-sakura-100"}` }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-mono font-bold text-slate-700 w-12 shrink-0" }, slot.time || (lang === "zh" ? "\u5168\u65E5" : "Day")), /* @__PURE__ */ React.createElement("span", { className: `text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${slot.status === "taken" ? "bg-emerald-500 text-white" : slot.status === "skipped" ? "bg-slate-500 text-white" : slot.isLate ? "bg-amber-500 text-white" : "bg-sakura-500 text-white"}` }, slot.status === "taken" ? lang === "zh" ? "\u5DF2\u670D" : "Took" : slot.status === "skipped" ? lang === "zh" ? "\u7565\u904E" : "Skip" : slot.isLate ? lang === "zh" ? "\u9072\u5230" : "Late" : lang === "zh" ? "\u5F85\u670D" : "Due"), slot.status === "taken" && slot.actedAt && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] text-emerald-800 font-medium truncate" }, lang === "zh" ? "\u5BE6\u969B " : "at ", formatActedAtLabel(slot.actedAt)), /* @__PURE__ */ React.createElement("div", { className: "flex-1" }), slot.status === "pending" ? /* @__PURE__ */ React.createElement("div", { className: "m3-btn-group", role: "group", "aria-label": lang === "zh" ? "用藥操作" : "Dose actions" }, /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction ? onDoseAction(m.id, slot.doseKey, "taken") : onRecordIntake(m.id),
          className: "m3-btn-filled"
        },
        /* @__PURE__ */ React.createElement(Icon, { name: "Check", className: "w-3.5 h-3.5" }),
        t.takeNow
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => openTimeSheet(m.id, slot.doseKey, "taken", null, m.name),
          className: "",
          title: lang === "zh" ? "指定實際時間" : "Set actual time"
        },
        lang === "zh" ? "時間" : "Time"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction ? onDoseAction(m.id, slot.doseKey, "skipped") : onSkipMed && onSkipMed(m.id),
          className: "is-muted"
        },
        lang === "zh" ? "略過" : "Skip"
      )) : /* @__PURE__ */ React.createElement(React.Fragment, null, slot.status === "taken" && /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => openTimeSheet(m.id, slot.doseKey, "setTime", slot.actedAt, m.name),
          className: "min-h-[36px] px-2 py-1 rounded-lg text-[11px] font-semibold bg-white border border-emerald-200 text-emerald-800"
        },
        lang === "zh" ? "\u6539\u6642\u9593" : "Edit time"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction && onDoseAction(m.id, slot.doseKey, "undo"),
          className: "min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600"
        },
        lang === "zh" ? "\u64A4\u92B7" : "Undo"
      )))))), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 pt-1" }, /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onEditMed(m),
          title: lang === "zh" ? "\u7DE8\u8F2F" : "Edit",
          className: `${isArchived ? "flex-1" : "w-10"} min-h-[40px] px-2.5 py-2 rounded-xl border border-sakura-100 text-xs font-semibold text-slate-600 hover:bg-sakura-50 bg-white flex items-center justify-center gap-1 transition`
        },
        /* @__PURE__ */ React.createElement(Icon, { name: "Edit3", className: "w-4 h-4" }),
        isArchived && /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u7DE8\u8F2F" : "Edit")
      ))),
      /* @__PURE__ */ React.createElement("div", { "data-actions-archive": true, className: `absolute inset-y-0 right-0 w-28 text-white flex flex-col items-center justify-center gap-2 translate-x-full transition-transform z-10 ${isArchived ? "bg-emerald-500" : "bg-slate-600"}` }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onToggleArchive && onToggleArchive(m), className: "flex flex-col items-center gap-1 text-xs font-semibold px-3 py-2 min-h-[44px]" }, /* @__PURE__ */ React.createElement(Icon, { name: isArchived ? "RotateCcw" : "Archive", className: "w-5 h-5" }), isArchived ? lang === "zh" ? "\u9084\u539F" : "Restore" : lang === "zh" ? "\u7D50\u675F" : "Archive"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: (e) => e.currentTarget.parentElement.classList.add("translate-x-full"), className: "text-[10px] opacity-80 underline" }, lang === "zh" ? "\u95DC\u9589" : "Close")),
      /* @__PURE__ */ React.createElement("div", { "data-actions-delete": true, className: "absolute inset-y-0 left-0 w-28 bg-sakura-500 text-white flex flex-col items-center justify-center gap-2 -translate-x-full transition-transform z-10" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDeleteMed(m.id), className: "flex flex-col items-center gap-1 text-xs font-semibold px-3 py-2 min-h-[44px]" }, /* @__PURE__ */ React.createElement(Icon, { name: "Trash2", className: "w-5 h-5" }), lang === "zh" ? "\u522A\u9664" : "Delete"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: (e) => e.currentTarget.parentElement.classList.add("-translate-x-full"), className: "text-[10px] opacity-80 underline" }, lang === "zh" ? "\u95DC\u9589" : "Close"))
    );
  }))), timeSheet && /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop", onClick: () => setTimeSheet(null) }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-sm w-full modal-sheet p-5 space-y-4", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start justify-between gap-2" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, timeSheet.action === "setTime" ? lang === "zh" ? "\u4FEE\u6539\u5BE6\u969B\u670D\u7528\u6642\u9593" : "Edit actual time" : lang === "zh" ? "\u8A18\u9304\u5BE6\u969B\u670D\u7528\u6642\u9593" : "Log actual taken time"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5 break-words" }, timeSheet.title)), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setTimeSheet(null), className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" }))), /* @__PURE__ */ React.createElement("label", { className: "block space-y-1.5" }, /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-semibold text-slate-600" }, lang === "zh" ? "\u65E5\u671F\u8207\u6642\u9593" : "Date & time"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "datetime-local",
      value: timeSheet.actedAtLocal,
      onChange: (e) => setTimeSheet((s) => s ? { ...s, actedAtLocal: e.target.value } : s),
      className: "w-full text-sm border border-sakura-100 rounded-xl px-3 py-2.5 bg-white text-slate-800"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setTimeSheet((s) => s ? { ...s, actedAtLocal: toDatetimeLocalValue(null) } : s),
      className: "flex-1 min-h-[40px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 bg-white"
    },
    lang === "zh" ? "\u8A2D\u70BA\u73FE\u5728" : "Use now"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: confirmTimeSheet,
      className: "flex-1 min-h-[40px] rounded-xl bg-sakura-500 text-white text-xs font-semibold"
    },
    lang === "zh" ? "\u78BA\u8A8D\u5132\u5B58" : "Save"
  )))));
}
function TutorialOverlay({ kind, t, lang, onClose }) {
  const appSteps = [
    { title: t.tut1Title, body: t.tut1Body, icon: "Sparkles" },
    { title: t.tut2Title, body: t.tut2Body, icon: "Activity" },
    { title: t.tut3Title, body: t.tut3Body, icon: "User" },
    { title: t.tut4Title, body: t.tut4Body, icon: "Plus" },
    { title: t.tut5Title, body: t.tut5Body, icon: "FileText" },
    { title: t.tut6Title, body: t.tut6Body, icon: "Edit3" },
    { title: t.tut7Title, body: t.tut7Body, icon: "Pill" },
    { title: t.tut8Title, body: t.tut8Body, icon: "Settings" },
    { title: t.tut9Title, body: t.tut9Body, icon: "Globe" },
    { title: t.tut10Title, body: t.tut10Body, icon: "CheckCircle2" }
  ];
  const babySteps = [
    { title: t.babyTut1Title, body: t.babyTut1Body, icon: "Baby" },
    { title: t.babyTut2Title, body: t.babyTut2Body, icon: "Clock" },
    { title: t.babyTut3Title, body: t.babyTut3Body, icon: "Plus" },
    { title: t.babyTut4Title, body: t.babyTut4Body, icon: "Activity" },
    { title: t.babyTut5Title, body: t.babyTut5Body, icon: "CheckCircle2" }
  ];
  const steps = kind === "baby" ? babySteps : appSteps;
  const [idx, setIdx] = useState(0);
  const total = steps.length;
  const step = steps[idx] || steps[0];
  const isLast = idx >= total - 1;
  const isBaby = kind === "baby";
  const accent = isBaby ? "bg-[#D5C6E0] hover:bg-[#C89B6E]" : "bg-sakura-500 hover:bg-sakura-600";
  const soft = isBaby ? "from-[#E7F2EC] via-[#FFF8F5] to-white border-[#D5C6E0]" : "from-sakura-50 via-[#FFF8F5] to-white border-sakura-100";
  const progressLabel = (t.tutorialProgress || "Step {n} of {total}").replace("{n}", String(idx + 1)).replace("{total}", String(total));
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop", onClick: onClose }, /* @__PURE__ */ React.createElement(
    "div",
    {
      className: `rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet overflow-hidden border ${isBaby ? "border-matcha-200" : "border-sakura-100"}`,
      onClick: (e) => e.stopPropagation()
    },
    /* @__PURE__ */ React.createElement("div", { className: `px-5 py-4 bg-gradient-to-r ${soft} border-b` }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 mb-2" }, /* @__PURE__ */ React.createElement("p", { className: `text-[10px] font-bold uppercase tracking-wide ${isBaby ? "text-[#C89B6E]" : "text-sakura-600"}` }, isBaby ? t.babyTutTitle : t.tutorialTitle), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-[11px] font-semibold text-slate-500 hover:text-slate-700 px-2 py-1 rounded-lg" }, t.tutorialSkip)), /* @__PURE__ */ React.createElement("div", { className: "flex gap-1 mb-3" }, steps.map((_, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: `h-1.5 flex-1 rounded-full transition ${i <= idx ? isBaby ? "bg-[#D5C6E0]" : "bg-sakura-500" : "bg-slate-200"}` }))), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 font-medium" }, progressLabel)),
    /* @__PURE__ */ React.createElement("div", { className: "px-5 py-5 space-y-3" }, /* @__PURE__ */ React.createElement("div", { className: `w-12 h-12 rounded-2xl flex items-center justify-center ${isBaby ? "bg-[#E7F2EC] text-[#C89B6E]" : "bg-sakura-100 text-sakura-600"}` }, /* @__PURE__ */ React.createElement(Icon, { name: step.icon, className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("h3", { className: "text-base font-bold text-slate-900" }, step.title), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-600 leading-relaxed" }, step.body)),
    /* @__PURE__ */ React.createElement("div", { className: "px-5 pb-5 flex items-center gap-2 modal-footer-safe" }, idx > 0 ? /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        onClick: () => setIdx((i) => Math.max(0, i - 1)),
        className: "min-h-[44px] px-4 rounded-xl text-xs font-semibold border border-slate-200 text-slate-600 bg-white"
      },
      t.tutorialBack
    ) : /* @__PURE__ */ React.createElement("div", { className: "flex-1" }), /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        onClick: () => {
          if (isLast) onClose();
          else setIdx((i) => i + 1);
        },
        className: `flex-1 min-h-[44px] rounded-xl text-xs font-semibold text-white ${accent}`
      },
      isLast ? t.tutorialDone : t.tutorialNext
    ))
  ));
}
function ConfigView({
  family,
  cases,
  logs,
  medicines,
  babyEvents,
  securityPin,
  autoBackupEnabled,
  onToggleAutoBackup,
  onExport,
  onImport,
  onReset,
  onOpenPinSetup,
  onLockSession,
  onOpenSetupWizard,
  onOpenAddMember,
  onOpenMemberProfile,
  onEditMember,
  appVersion,
  releaseDate,
  buildId,
  updateStatus,
  availableVersion,
  onCheckUpdates,
  onApplyUpdate,
  autoCheckUpdates,
  onToggleAutoCheck,
  onNotify,
  onOpenAppTutorial,
  onOpenBabyTutorial,
  onOpenEmergency,
  uiMode,
  onUiModeChange,
  onInstallApp,
  installStatus,
  canInstall,
  fontScale,
  onFontScaleChange,
  t,
  lang,
  notifEnabled = false,
  onToggleNotif,
  onRequestInstall
}) {
  // Live P2P sync status for Local Network Sync card
  const [syncStatus, setSyncStatus] = useState({
    connected: false,
    peers: 0,
    error: null,
    phase: "idle", // idle | joining | waiting | paired | syncing | completed | error
    roomCode: "",
    waitingMs: 0,
    strategy: ""
  });
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");
  const [syncMode, setSyncMode] = useState(() => {
    try {
      const saved = localStorage.getItem("famcare_sync_mode");
      if (saved === "overwrite" || saved === "merge") return saved;
    } catch (_) {}
    return "merge";
  });
  useEffect(() => {
    try { localStorage.setItem("famcare_sync_mode", syncMode); } catch (_) {}
    window.__famcareSyncMode = syncMode;
  }, [syncMode]);
  useEffect(() => {
    const apply = (st, extra) => {
      const peers = st && typeof st.peers === "number" ? st.peers : 0;
      const connected = !!(st && st.connected);
      const error = st && st.error ? st.error : null;
      const waitingMs = st && typeof st.waitingMs === "number" ? st.waitingMs : 0;
      const strategy = st && st.strategy ? st.strategy : null;
      const explicitPhase = (st && st.phase) || (extra && extra.phase) || null;
      let phase = "idle";
      if (explicitPhase) phase = explicitPhase;
      else if (error) phase = "error";
      else if (!connected) phase = "idle";
      else if (peers > 0) phase = "paired";
      else phase = "waiting";
      setSyncStatus((prev) => {
        // Preserve transient phases (joining / syncing / completed) briefly unless explicit
        if (!explicitPhase && (prev.phase === "syncing" || prev.phase === "completed" || prev.phase === "joining")) {
          if (connected && peers > 0 && prev.phase === "joining") phase = "paired";
          else if (!connected) phase = "idle";
          else phase = prev.phase;
        }
        return {
          connected,
          peers,
          error,
          phase,
          waitingMs,
          strategy: strategy || prev.strategy || "",
          roomCode: (extra && extra.roomCode) || prev.roomCode || ""
        };
      });
    };
    // Initial snapshot
    if (window.FamCareSync && typeof window.FamCareSync.getStatus === "function") {
      try { apply(window.FamCareSync.getStatus()); } catch (_) {}
    }
    let unsub = null;
    if (window.FamCareSync && typeof window.FamCareSync.onStatus === "function") {
      unsub = window.FamCareSync.onStatus((st) => apply(st));
    }
    const onEvt = (ev) => apply(ev.detail || {});
    window.addEventListener("famcare-sync-status", onEvt);
    const onData = () => {
      setSyncStatus((prev) => ({ ...prev, phase: "syncing" }));
      // After merge prompt path, UI will move to completed via toast handler; soft timeout fallback
      setTimeout(() => {
        setSyncStatus((prev) => prev.phase === "syncing" ? { ...prev, phase: prev.peers > 0 ? "paired" : "waiting" } : prev);
      }, 12000);
    };
    window.addEventListener("famcare-sync-data", onData);
    return () => {
      if (typeof unsub === "function") unsub();
      window.removeEventListener("famcare-sync-status", onEvt);
      window.removeEventListener("famcare-sync-data", onData);
    };
  }, []);
  const installLabel = installStatus === "installed" ? (lang === "zh" ? "已安裝至主畫面" : "Installed on home screen") : (lang === "zh" ? "安裝應用至主畫面" : "Install app on home screen");
  const installHint = installStatus === "installed" ? (lang === "zh" ? "您已可從主畫面開啟 FamCare" : "You can open FamCare from your home screen") : installStatus === "ios" ? (lang === "zh" ? "iPhone：點分享 → 加至主畫面" : "iPhone: Share → Add to Home Screen") : (lang === "zh" ? "安裝後可更像原生應用一樣離線使用" : "Install for a full-screen offline experience");
  const [cfgFocus, setCfgFocus] = useState("all");
  const jumpCfg = (id) => {
    try {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (_) {}
  };
  const settingsTabs = [
    { id: "all", zh: "全部", en: "All", target: null },
    { id: "members", zh: "成員", en: "Members", target: "cfg-members" },
    { id: "display", zh: "顯示", en: "Display", target: "cfg-display" },
    { id: "security", zh: "安全", en: "Security", target: "cfg-security" },
    { id: "backup", zh: "備份", en: "Backup", target: "cfg-backup" },
    { id: "sync", zh: "同步", en: "Sync", target: "cfg-sync" },
    { id: "system", zh: "系統", en: "System", target: "cfg-system" }
  ];
  return /* @__PURE__ */ React.createElement("div", { className: "settings-page", "data-focus": cfgFocus },
    /* Hero */
    /* @__PURE__ */ React.createElement("div", { className: "settings-hero" },
      /* @__PURE__ */ React.createElement("h2", null, t.settings || (lang === "zh" ? "設定" : "Settings")),
      /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-[#5E526A] mt-1 leading-relaxed" },
        lang === "zh" ? "管理家庭成員、顯示、安全、備份與本機同步。" : "Manage family members, display, security, backup and local sync."
      ),
      /* @__PURE__ */ React.createElement("div", { className: "settings-status" },
        /* @__PURE__ */ React.createElement("span", null, `${(family || []).length} ${lang === "zh" ? "位成員" : "members"}`),
        /* @__PURE__ */ React.createElement("span", { className: securityPin ? "" : "is-muted" }, securityPin ? (lang === "zh" ? "PIN 已啟用" : "PIN on") : (lang === "zh" ? "PIN 未設定" : "PIN off")),
        /* @__PURE__ */ React.createElement("span", { className: "is-muted" }, appVersion)
      )
    ),
    /* Sticky section nav */
    /* @__PURE__ */ React.createElement("div", { className: "settings-nav-wrap" },
      /* @__PURE__ */ React.createElement("div", { className: "settings-nav", role: "tablist", "aria-label": lang === "zh" ? "設定分類" : "Settings sections" },
        settingsTabs.map((tab) => /* @__PURE__ */ React.createElement("button", {
          key: tab.id,
          type: "button",
          role: "tab",
          "aria-selected": cfgFocus === tab.id,
          className: cfgFocus === tab.id ? "is-active" : "",
          onClick: () => {
            setCfgFocus(tab.id);
            if (tab.target) setTimeout(() => jumpCfg(tab.target), 40);
            else try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (_) {}
          }
        }, lang === "zh" ? tab.zh : tab.en))
      )
    ),
    /* System group: install + notifications */
    /* @__PURE__ */ React.createElement("div", { id: "cfg-system", "data-sec": "system", className: "settings-sec neo-card p-4 space-y-3 overflow-hidden scroll-mt-20" },
      /* @__PURE__ */ React.createElement("div", { className: "settings-sec-head" },
        /* @__PURE__ */ React.createElement("div", { className: "settings-sec-icon" }, "⚙️"),
        /* @__PURE__ */ React.createElement("div", null,
          /* @__PURE__ */ React.createElement("h3", null, lang === "zh" ? "系統與裝置" : "System & device"),
          /* @__PURE__ */ React.createElement("p", null, lang === "zh" ? "安裝、通知與本機提醒" : "Install, notifications and local reminders")
        )
      ),
      /* @__PURE__ */ React.createElement("div", { className: "settings-sec-body space-y-3" },
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: function () { if (onInstallApp) onInstallApp(); },
          disabled: installStatus === "installed",
          className: "settings-tile-action " + (installStatus === "installed" ? "" : "is-primary")
        },
          /* @__PURE__ */ React.createElement("div", { className: "w-10 h-10 rounded-xl bg-white/90 flex items-center justify-center shrink-0 text-lg shadow-sm" }, installStatus === "installed" ? "✅" : "📱"),
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" },
            /* @__PURE__ */ React.createElement("p", { className: "text-sm font-bold text-[#3B3146]" }, installLabel),
            /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#5E526A] mt-0.5 leading-snug" }, installHint)
          )
        ),
        window.FamCareExtra ? /* @__PURE__ */ React.createElement(window.FamCareExtra.NotificationPanel, {
          medicines,
          lang,
          enabled: notifEnabled,
          onToggle: onToggleNotif,
          onRequestInstall: onRequestInstall
        }) : null
      )
    ),
    /* @__PURE__ */ React.createElement("div", { id: "cfg-members", "data-sec": "members", className: "settings-sec neo-card p-5 space-y-4 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sakura-600 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "User", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug break-words" }, lang === "zh" ? "\u6210\u54E1\u7BA1\u7406" : "Member Management"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, lang === "zh" ? "\u9EDE\u9078\u6A19\u7C64\u67E5\u770B\u6216\u7DE8\u8F2F\u6210\u54E1\u6A94\u6848" : "Tap a tag to view or edit profile"))), /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddMember, className: "bg-sakura-500 hover:bg-sakura-600 text-white text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1 shadow-sm transition shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), t.addMember)), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" }, family && family.length > 0 ? family.map((mem) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: mem.id,
      onClick: () => onOpenMemberProfile(mem),
      className: "inline-flex items-center gap-2 bg-sakura-50 hover:bg-sakura-100 border border-sakura-200 text-slate-800 text-xs font-semibold px-3 py-2 rounded-full transition"
    },
    /* @__PURE__ */ React.createElement("span", { className: `w-7 h-7 rounded-full ${mem.avatarBg || "bg-sakura-500"} flex items-center justify-center text-sm` }, mem.avatarEmoji || "\u{1F9D1}"),
    mem.name
  )) : /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-400 italic py-1" }, t.noMembersYet))), /* @__PURE__ */ React.createElement("div", { id: "cfg-care-mode", "data-sec": "display", className: "settings-sec neo-card p-5 space-y-3 overflow-hidden scroll-mt-20" },
    /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900" }, lang === "zh" ? "介面模式" : "Care mode"),
    /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500" }, lang === "zh" ? "父母模式（預設）或長者模式（較大文字與按鈕）。" : "Parent (default) or Elder (larger text and targets)."),
    /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onUiModeChange && onUiModeChange("parent"), className: "min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold " + ((uiMode || "parent") === "parent" ? "bg-[#C89B6E] text-white border-[#C89B6E]" : "bg-white text-slate-700 border-slate-200") }, lang === "zh" ? "父母模式" : "Parent"),
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onUiModeChange && onUiModeChange("elder"), className: "min-h-[60px] rounded-xl border px-3 py-2 text-sm font-bold " + (uiMode === "elder" ? "bg-[#C89B6E] text-white border-[#C89B6E]" : "bg-white text-slate-700 border-slate-200") }, lang === "zh" ? "長者模式" : "Elder")
    ),
    /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onOpenEmergency && onOpenEmergency(), className: "w-full min-h-[48px] rounded-xl bg-[#D9534F] text-white text-sm font-extrabold" }, lang === "zh" ? "急救資源（999）" : "Emergency resources (999)")
  ), /* @__PURE__ */ React.createElement("div", { id: "cfg-display", "data-sec": "display", className: "settings-sec neo-card p-5 space-y-4 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-2 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-sky-50 via-white to-washi-50 border-b border-sky-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sky-700 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug break-words" }, lang === "zh" ? "\u6587\u5B57\u5927\u5C0F" : "Text size"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, lang === "zh" ? "\u8ABF\u6574\u5168\u61C9\u7528\u7A0B\u5F0F\u7684\u95B1\u8B80\u5C3A\u5BF8" : "Adjust reading size across the app")))), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-3 gap-2" }, [
    { id: "standard", labelEn: "Standard", labelZh: "\u6A19\u6E96", sample: "Aa" },
    { id: "big", labelEn: "Big", labelZh: "\u8F03\u5927", sample: "Aa" },
    { id: "large", labelEn: "Large", labelZh: "\u6700\u5927", sample: "Aa" }
  ].map((opt) => {
    const active = (fontScale || "standard") === opt.id;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: opt.id,
        type: "button",
        onClick: () => onFontScaleChange && onFontScaleChange(opt.id),
        className: `rounded-2xl border px-2 py-3 text-center transition min-h-[72px] flex flex-col items-center justify-center gap-1 ${active ? "bg-sakura-50 border-sakura-300 ring-2 ring-sakura-200 shadow-sm" : "bg-white border-sakura-100 hover:bg-sakura-50/50"}`
      },
      /* @__PURE__ */ React.createElement("span", { className: `font-bold text-slate-800 leading-none ${opt.id === "standard" ? "text-base" : opt.id === "big" ? "text-lg" : "text-xl"}` }, opt.sample),
      /* @__PURE__ */ React.createElement("span", { className: `text-xs font-semibold ${active ? "text-sakura-700" : "text-slate-600"}` }, lang === "zh" ? opt.labelZh : opt.labelEn)
    );
  })), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-relaxed" }, lang === "zh" ? "\u9810\u89BD\uFF1A\u6B64\u6BB5\u8AAA\u660E\u6703\u96A8\u9078\u9805\u8B8A\u5927\u3002\u5361\u7247\u8207\u6309\u9215\u6BD4\u4F8B\u5927\u81F4\u4FDD\u6301\u4E0D\u8B8A\u3002" : "Preview: this help text scales with your choice. Cards and buttons keep a balanced layout.")), /* @__PURE__ */ React.createElement("div", { id: "cfg-security", "data-sec": "security", className: "settings-sec neo-card p-5 space-y-4 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-col gap-3 -mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#F9ECE2] via-[#FDF7F2] to-washi-50 border-b border-washi-200" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: `p-2.5 rounded-xl shrink-0 shadow-xs ${securityPin ? "bg-emerald-100 text-emerald-700" : "bg-white/80 text-amber-700"}` }, /* @__PURE__ */ React.createElement(Icon, { name: securityPin ? "ShieldCheck" : "Lock", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug" }, lang === "zh" ? "6 \u4F4D\u6578\u5B89\u5168 PIN \u78BC\u9632\u8B77" : "6-Digit Security PIN"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug mt-0.5" }, securityPin ? t.pinStatusProtected : t.pinStatusUnprotected))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" },
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onOpenPinSetup, className: "bg-[#C89B6E] hover:opacity-95 text-white text-xs font-semibold px-3 py-2 rounded-full transition flex items-center gap-1 shadow-sm" }, /* @__PURE__ */ React.createElement(Icon, { name: "KeyRound", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, securityPin ? t.changePin : t.setPin)),
        securityPin && onLockSession && /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: onLockSession,
          className: "bg-white border border-[#D5C6E0] text-[#3B3146] text-xs font-semibold px-3 py-2 rounded-full transition flex items-center gap-1"
        }, /* @__PURE__ */ React.createElement(Icon, { name: "Lock", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "立即鎖定" : "Lock now"))
      )), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-relaxed" }, lang === "zh" ? "\u555F\u7528\u5F8C\uFF0C\u958B\u555F\u61C9\u7528\u7A0B\u5F0F\u53CA\u57F7\u884C\u5C0E\u51FA\u5099\u4EFD\u3001\u5C0E\u5165\u9084\u539F\u3001\u522A\u9664\u6210\u54E1\u6216\u500B\u6848\u7B49\u654F\u611F\u64CD\u4F5C\u6642\u5747\u9700\u8F38\u5165 PIN \u78BC\u9A57\u8B49\u3002" : "This locks FamCare on this device. It does not encrypt cloud data. Opening the app and sensitive actions require your 6-digit code."), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-amber-800/90 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 leading-relaxed" }, lang === "zh" ? "\u6CE8\u610F\uFF1APIN \u50C5\u70BA\u672C\u6A5F\u64CD\u4F5C\u9632\u8B77\uFF0C\u4E0D\u662F\u52A0\u5BC6\u3002\u8ACB\u5B9A\u671F\u532F\u51FA\u5099\u4EFD\u4E26\u59A5\u5584\u4FDD\u7BA1\u3002" : "Note: The PIN is a local friction barrier only \u2014 not encryption. Export backups regularly and store them safely.")), /* @__PURE__ */ React.createElement("div", { id: "cfg-updates", "data-sec": "system", className: "settings-sec neo-card p-5 space-y-4 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#F4ECF6] via-[#FCF8FC] to-washi-50 border-b border-purple-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-purple-700 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Sparkles", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug break-words" }, t.versionControls), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, t.installedVersion, ": ", /* @__PURE__ */ React.createElement("span", { className: "font-mono font-semibold text-purple-700" }, appVersion)))), /* @__PURE__ */ React.createElement(
    "button",
    {
      onClick: onCheckUpdates,
      disabled: updateStatus === "checking",
      className: "bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-semibold px-3 py-2 rounded-xl transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: `w-3.5 h-3.5 ${updateStatus === "checking" ? "animate-spin text-purple-600" : ""}` }),
    /* @__PURE__ */ React.createElement("span", null, updateStatus === "checking" ? t.checking : t.checkUpdates)
  )), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-3 text-xs bg-[#FAF5EB] p-3 rounded-xl border border-sakura-100/80" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "text-slate-400 block text-[10px] uppercase font-bold" }, t.releaseDate), /* @__PURE__ */ React.createElement("span", { className: "font-semibold text-slate-800" }, releaseDate)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "text-slate-400 block text-[10px] uppercase font-bold" }, t.buildId), /* @__PURE__ */ React.createElement("span", { className: "font-mono font-semibold text-slate-700" }, buildId))), updateStatus === "checking" && /* @__PURE__ */ React.createElement("div", { className: "bg-[#FAF5EB] border border-slate-200 text-slate-600 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: "w-4 h-4 animate-spin text-slate-500 flex-shrink-0" }), /* @__PURE__ */ React.createElement("span", null, t.checking)), updateStatus === "latest" && /* @__PURE__ */ React.createElement("div", { className: "bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-3 rounded-xl text-xs space-y-2" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 font-medium" }, /* @__PURE__ */ React.createElement(Icon, { name: "CheckCircle2", className: "w-4 h-4 text-emerald-600 flex-shrink-0" }), /* @__PURE__ */ React.createElement("span", null, t.latestVersionNotice)), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      disabled: true,
      className: "w-full bg-emerald-100/90 border border-emerald-300 text-emerald-800 font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 cursor-default opacity-90"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Check", className: "w-3.5 h-3.5 text-emerald-700" }),
    /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u7121\u9700\u66F4\u65B0\uFF08\u5DF2\u662F\u6700\u65B0\u7248\u672C\uFF09" : "No update required (Latest version)")
  )), updateStatus === "available" && /* @__PURE__ */ React.createElement("div", { className: "bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs space-y-2" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 font-semibold" }, /* @__PURE__ */ React.createElement(Icon, { name: "AlertTriangle", className: "w-4 h-4 text-amber-600 flex-shrink-0" }), /* @__PURE__ */ React.createElement("span", null, t.updateAvailableNotice.replace("{ver}", availableVersion || "New"))), /* @__PURE__ */ React.createElement(
    "button",
    {
      onClick: onApplyUpdate,
      className: "w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 px-3 rounded-lg transition shadow-xs flex items-center justify-center gap-1.5"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: "w-3.5 h-3.5" }),
    /* @__PURE__ */ React.createElement("span", null, t.applyUpdate)
  )), updateStatus === "offline" && /* @__PURE__ */ React.createElement("div", { className: "bg-[#FAF5EB] border border-[#D7B690] text-[#3B3146] px-3.5 py-3 rounded-xl text-xs space-y-1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2 font-semibold" }, /* @__PURE__ */ React.createElement(Icon, { name: "WifiOff", className: "w-4 h-4 text-[#9E7850] flex-shrink-0" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "無法線上檢查更新" : "Unable to check for updates")), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-600 leading-relaxed" }, lang === "zh" ? "目前處於離線狀態或使用本機檔案 (file://) 開啟，請於連網的網頁伺服器環境下再試。" : "You are currently offline or running from a local file (file://). Connect to the hosted web URL to check for updates.")), /* @__PURE__ */ React.createElement("button", {
    type: "button",
    onClick: onApplyUpdate,
    className: "w-full mt-2 min-h-[40px] rounded-xl border border-slate-200 bg-white text-[12px] font-semibold text-slate-600 hover:bg-[#FAF5EB] transition flex items-center justify-center gap-1.5"
  }, /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: "w-3.5 h-3.5" }), lang === "zh" ? "強制清除快取並重新載入" : "Force clear cache & reload"), /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between pt-2 border-t border-sakura-50" }, /* @__PURE__ */ React.createElement("span", { className: "text-xs text-slate-600" }, t.autoCheckLabel), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "checkbox",
      checked: autoCheckUpdates,
      onChange: (e) => onToggleAutoCheck(e.target.checked),
      className: "w-4 h-4 accent-purple-600 rounded cursor-pointer"
    }
  ))), /* @__PURE__ */ React.createElement("div", { "data-sec": "backup", className: "settings-sec neo-card p-5 space-y-3 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-3 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#FBEFEB] via-[#FFF8F6] to-washi-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sakura-600 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Download", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug break-words" }, lang === "zh" ? "\u81EA\u52D5\u6A94\u6848\u4E0B\u8F09\u5099\u4EFD" : "Auto-Download Backup File"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, t.autoDownloadBackup))), /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: autoBackupEnabled, onChange: (e) => onToggleAutoBackup(e.target.checked), className: "w-5 h-5 accent-sakura-400 rounded cursor-pointer shrink-0" })), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-relaxed" },
      lang === "zh"
        ? "FamCare 可離線使用。變更會存在本機，並可備份。此選項僅作備份提醒，不會自動下載檔案。"
        : "FamCare works offline. Changes are saved on this device and can be backed up. This preference only tracks backup reminders — files are never auto-downloaded."
    )), /* @__PURE__ */ React.createElement("div", { id: "cfg-backup", "data-sec": "backup", className: "settings-sec neo-card p-5 space-y-4 overflow-hidden scroll-mt-20" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#EAF3F5] via-[#F7FBFC] to-washi-50 border-b border-sky-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sky-700 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Settings", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-[#6B5E55] -mt-1 mb-2" }, lang === "zh" ? "家庭資料、提醒同備份" : "Family data, reminders, and backup"), /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-900 leading-snug break-words" }, t.backupRestore), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, lang === "zh" ? "備份／還原家庭資料，以及設定精靈" : "Back up or restore family data, and setup wizard")))), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, /* @__PURE__ */ React.createElement("button", { onClick: onExport, className: "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 p-3.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Download", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, t.exportData)), /* @__PURE__ */ React.createElement("label", { className: "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 p-3.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition cursor-pointer" }, /* @__PURE__ */ React.createElement(Icon, { name: "Upload", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, t.importData), /* @__PURE__ */ React.createElement("input", { type: "file", accept: ".json", onChange: onImport, className: "hidden" }))), /* @__PURE__ */ React.createElement("div", { className: "border-t border-sakura-100/80 pt-3 space-y-2" }, /* @__PURE__ */ React.createElement("button", { onClick: onOpenSetupWizard, className: "w-full bg-sakura-50 hover:bg-[#E7F2EC] text-[#3B3146] border border-sakura-200 p-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Sparkles", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, t.setupWizard || (lang === "zh" ? "\u8A2D\u5B9A\u7CBE\u9748 / \u6B61\u8FCE\u5C0E\u89BD" : "Setup Wizard / Onboarding"))), /* @__PURE__ */ React.createElement("button", { onClick: () => { setClearConfirmText(""); setClearConfirmOpen(true); }, className: "w-full bg-slate-100 hover:bg-sakura-50 text-slate-600 hover:text-sakura-500 border border-sakura-100 hover:border-sakura-200 p-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: "w-4 h-4" }), /* @__PURE__ */ React.createElement("span", null, t.resetDemo)))), /* @__PURE__ */ React.createElement("div", { id: "cfg-sync", "data-sec": "sync", className: "settings-sec neo-card p-5 space-y-3 overflow-hidden scroll-mt-20" },
  /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-3 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#E7F2EC] via-[#FFF8F5] to-washi-50 border-b border-sakura-100/80" },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" },
      /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sakura-600 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Share2", className: "w-5 h-5" })),
      /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
        /* @__PURE__ */ React.createElement("details", { className: "group" }, /* @__PURE__ */ React.createElement("summary", { className: "font-bold text-sm text-slate-900 leading-snug cursor-pointer list-none flex items-center justify-between" }, lang === "zh" ? "本機網絡同步（進階）" : "Local Network Sync (advanced)", /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-semibold text-slate-500" }, lang === "zh" ? "展開" : "Expand"))),
        /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500" }, lang === "zh" ? "同一 Wi-Fi 下與另一部裝置同步資料" : "Sync with another device on the same Wi-Fi")
      )
    )
  ),
  /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-600 leading-relaxed" }, lang === "zh" ? "輸入相同的房間代碼（至少 4 個字元）。兩部裝置透過加密點對點連線交換資料，資料不會上傳到伺服器。兩邊都需按「加入」。" : "Enter the same room code (at least 4 characters) on both devices, then tap Join. Data is exchanged over encrypted peer-to-peer — nothing is stored on a server."),
  // Sync mode: merge vs overwrite
  /* @__PURE__ */ React.createElement("div", { className: "rounded-xl border border-sakura-100 bg-white p-3 space-y-2" },
    /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-800" }, lang === "zh" ? "預設套用方式（每次仍可改）" : "Default apply mode (changeable each time)"),
    /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" },
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setSyncMode("merge"),
        className: "rounded-xl border px-2 py-2.5 text-left transition " + (syncMode === "merge" ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200" : "bg-slate-50 border-slate-200 hover:bg-slate-100")
      },
        /* @__PURE__ */ React.createElement("p", { className: "text-xs font-bold " + (syncMode === "merge" ? "text-emerald-800" : "text-slate-700") }, lang === "zh" ? "合併" : "Merge"),
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] leading-snug mt-0.5 " + (syncMode === "merge" ? "text-emerald-700/80" : "text-slate-500") }, lang === "zh" ? "兩邊都保留；相同 ID 以較新為準" : "Keep both sides; same ID → newer wins")
      ),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setSyncMode("overwrite"),
        className: "rounded-xl border px-2 py-2.5 text-left transition " + (syncMode === "overwrite" ? "bg-amber-50 border-amber-300 ring-2 ring-amber-200" : "bg-slate-50 border-slate-200 hover:bg-slate-100")
      },
        /* @__PURE__ */ React.createElement("p", { className: "text-xs font-bold " + (syncMode === "overwrite" ? "text-amber-900" : "text-slate-700") }, lang === "zh" ? "覆寫" : "Overwrite"),
        /* @__PURE__ */ React.createElement("p", { className: "text-[10px] leading-snug mt-0.5 " + (syncMode === "overwrite" ? "text-amber-800/80" : "text-slate-500") }, lang === "zh" ? "用對方資料取代本機（含刪除）" : "Replace this device with theirs (deletes apply)")
      )
    ),
    /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-500 leading-relaxed" },
      syncMode === "overwrite"
        ? (lang === "zh" ? "預設選項：每次收到資料時仍可改選。覆寫會讓本機獨有記錄消失。" : "Default only — you can still choose each time data arrives. Overwrite removes local-only records.")
        : (lang === "zh" ? "預設選項：每次收到資料時仍可改選。合併時刪除不會傳到另一部裝置。" : "Default only — you can still choose each time data arrives. Merge does not propagate deletions.")
    )
  ),
  // Live status badge
  (() => {
    const phase = syncStatus.phase || "idle";
    const peers = syncStatus.peers || 0;
    const err = syncStatus.error;
    const waitSec = Math.max(0, Math.floor((syncStatus.waitingMs || 0) / 1000));
    const strategy = syncStatus.strategy || "";
    const map = {
      idle: {
        zh: "尚未連線",
        en: "Not connected",
        cls: "bg-slate-100 text-slate-600 border-slate-200",
        dot: "bg-slate-400"
      },
      joining: {
        zh: "正在加入房間…",
        en: "Joining room…",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
        dot: "bg-amber-500 animate-pulse"
      },
      waiting: {
        zh: "已加入 — 等待對方配對" + (waitSec > 0 ? "（" + waitSec + " 秒）" : ""),
        en: "Joined — waiting for peer" + (waitSec > 0 ? " (" + waitSec + "s)" : ""),
        cls: "bg-sky-50 text-sky-800 border-sky-200",
        dot: "bg-sky-500 animate-pulse"
      },
      paired: {
        zh: "已成功配對（" + peers + " 部裝置）",
        en: "Paired successfully (" + peers + " peer" + (peers === 1 ? "" : "s") + ")",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
        dot: "bg-emerald-500"
      },
      syncing: {
        zh: "同步中…",
        en: "Syncing…",
        cls: "bg-violet-50 text-violet-800 border-violet-200",
        dot: "bg-violet-500 animate-pulse"
      },
      completed: {
        zh: "同步完成",
        en: "Sync completed",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
        dot: "bg-emerald-500"
      },
      error: {
        zh: "連線錯誤",
        en: "Connection error",
        cls: "bg-rose-50 text-rose-800 border-rose-200",
        dot: "bg-rose-500"
      }
    };
    const info = map[phase] || map.idle;
    const waitHint = phase === "waiting" && waitSec >= 15
      ? (lang === "zh"
        ? "仍在尋找對方。請確認：兩邊房間代碼相同、都已按「加入」、同一 Wi‑Fi、關閉 VPN。可兩邊都按「離開」後再同時加入。配對常需 10–30 秒。"
        : "Still searching. Check: same room code, both tapped Join, same Wi‑Fi, VPN off. Leave on both devices then join together. Pairing often takes 10–30s.")
      : null;
    return /* @__PURE__ */ React.createElement("div", {
      className: "rounded-xl border px-3 py-2.5 flex items-start gap-2.5 " + info.cls,
      role: "status",
      "aria-live": "polite"
    },
      /* @__PURE__ */ React.createElement("span", { className: "mt-1.5 w-2 h-2 rounded-full shrink-0 " + info.dot }),
      /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" },
        /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold leading-snug" }, lang === "zh" ? info.zh : info.en),
        syncStatus.roomCode ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] opacity-80 mt-0.5" }, (lang === "zh" ? "房間：" : "Room: ") + syncStatus.roomCode + (strategy ? " · " + strategy : "")) : null,
        err ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] mt-1 break-words opacity-90" }, String(err)) : null,
        waitHint ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] mt-1 leading-relaxed opacity-90" }, waitHint) : null,
        phase === "paired" || phase === "syncing" || phase === "completed" ? /* @__PURE__ */ React.createElement("p", { className: "text-[11px] opacity-75 mt-1" }, lang === "zh" ? "資料會在配對後自動交換；收到對方資料時會詢問是否合併。" : "Data is exchanged after pairing. You will be asked to confirm before merging remote data.") : null
      )
    );
  })(),
  /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" },
    /* @__PURE__ */ React.createElement("input", {
      id: "sync-room-code",
      type: "text",
      placeholder: lang === "zh" ? "房間代碼（至少 12 字元，建議按隨機）" : "Room code (12+ chars — use Random)",
      className: "flex-1 min-w-[140px] rounded-xl px-3 py-2 text-sm uppercase font-mono font-bold tracking-wider",
      defaultValue: (() => {
        try {
          const p = new URLSearchParams(window.location.search).get("syncRoom");
          if (p && p.trim().length >= 4) return p.trim().toUpperCase();
          return localStorage.getItem("famcare_last_sync_room") || "HOME";
        } catch (_) { return "HOME"; }
      })(),
      autoCapitalize: "characters",
      autoCorrect: "off",
      spellCheck: false
    }),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      title: lang === "zh" ? "複製代碼" : "Copy room code",
      className: "neo-btn px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 shrink-0 flex items-center gap-1",
      onClick: () => {
        const notify = typeof onNotify === "function" ? onNotify : () => {};
        const input = document.getElementById("sync-room-code");
        const code = ((input && input.value) || "").trim().toUpperCase();
        if (!code) return;
        try {
          navigator.clipboard.writeText(code);
          notify(lang === "zh" ? "已複製房間代碼：" + code : "Copied room code: " + code);
        } catch (_) {
          notify(code);
        }
      }
    }, /* @__PURE__ */ React.createElement(Icon, { name: "Copy", className: "w-3.5 h-3.5" }), lang === "zh" ? "複製" : "Copy"),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      title: lang === "zh" ? "產生隨機代碼" : "Generate random room code",
      className: "neo-btn px-3 py-2 rounded-xl text-xs font-semibold text-sakura-700 shrink-0",
      onClick: () => {
        const out = window.FamCareCrypto
          ? window.FamCareCrypto.generateRoomCode(12)
          : Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
        const input = document.getElementById("sync-room-code");
        if (input) input.value = out;
      }
    }, lang === "zh" ? "隨機" : "Random"),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: "neo-btn neo-btn-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0",
      onClick: async () => {
        const notify = typeof onNotify === "function" ? onNotify : (msg) => { try { alert(msg); } catch (_) {} };
        const input = document.getElementById("sync-room-code");
        let code = ((input && input.value) || "").trim();
        if (window.FamCareCrypto) code = window.FamCareCrypto.normalizeRoomCode(code);
        else code = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        if (!code || code.length < 12) {
          notify(lang === "zh" ? "房間代碼至少需要 12 個字元（請按「隨機」產生）" : "Room code needs at least 12 characters (use Random)");
          return;
        }
        try { localStorage.setItem("famcare_last_sync_room", code); } catch (_) {}
        if (!window.FamCareSync || typeof window.FamCareSync.join !== "function") {
          notify(lang === "zh" ? "同步模組尚未載入，請確認已連線並重新整理頁面" : "Sync module not loaded. Check network and refresh the page.");
          setSyncStatus((prev) => ({ ...prev, phase: "error", error: lang === "zh" ? "同步模組尚未載入" : "Sync module not loaded" }));
          return;
        }
        try {
          if (input) input.value = code;
          setSyncStatus((prev) => ({ ...prev, phase: "joining", roomCode: code, error: null }));
          await window.FamCareSync.join(
            code,
            () => {
              if (!window.__famcareSyncOrigin) {
                window.__famcareSyncOrigin = "dev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
              }
              return typeof window.famcareBuildSyncSnapshot === "function"
                ? window.famcareBuildSyncSnapshot()
                : {
                    family: family || [],
                    cases: cases || [],
                    logs: logs || [],
                    medicines: medicines || [],
                    babyEvents: babyEvents || [],
                    vaccines: [],
                    moods: [],
                    careGoals: {},
                    exportDate: new Date().toISOString(),
                    source: "famcare-sync",
                    syncOrigin: window.__famcareSyncOrigin
                  };
            },
            (remote) => {
              if (remote && Array.isArray(remote.family)) {
                setSyncStatus((prev) => ({ ...prev, phase: "syncing" }));
                notify(lang === "zh" ? "收到對方資料（請確認合併；兩邊資料都會保留）" : "Received remote data (confirm merge — both sides are kept)");
              }
            }
          );
          setSyncStatus((prev) => ({
            ...prev,
            phase: prev.peers > 0 ? "paired" : "waiting",
            roomCode: code,
            connected: true,
            error: null
          }));
          notify(lang === "zh" ? "已加入房間 " + code + " — 等待對方加入" : "Joined room " + code + " — waiting for peer");
        } catch (e) {
          const msg = (e && e.message) ? e.message : String(e);
          setSyncStatus((prev) => ({ ...prev, phase: "error", error: msg, connected: false }));
          notify(lang === "zh" ? "無法加入：" + msg : "Could not join: " + msg);
        }
      }
    }, lang === "zh" ? "加入" : "Join"),
    syncStatus.connected && syncStatus.peers > 0 && /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: "neo-btn px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 border border-emerald-200 bg-emerald-50/80 shrink-0",
      onClick: () => {
        const notify = typeof onNotify === "function" ? onNotify : () => {};
        if (!window.FamCareSync || typeof window.FamCareSync.push !== "function") return;
        if (!window.__famcareSyncOrigin) {
          window.__famcareSyncOrigin = "dev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
        }
        const ok = window.FamCareSync.push(
          typeof window.famcareBuildSyncSnapshot === "function"
            ? window.famcareBuildSyncSnapshot()
            : {
                family: family || [],
                cases: cases || [],
                logs: logs || [],
                medicines: medicines || [],
                babyEvents: babyEvents || [],
                vaccines: [],
                moods: [],
                careGoals: {},
                exportDate: new Date().toISOString(),
                source: "famcare-sync",
                syncOrigin: window.__famcareSyncOrigin
              }
        );
        if (ok) {
          setSyncStatus((prev) => ({ ...prev, phase: "syncing" }));
          notify(lang === "zh" ? "已主動傳送最新資料給對方" : "Pushed latest snapshot to peer");
        }
      }
    }, lang === "zh" ? "立即同步" : "Sync Now"),
    syncStatus.connected && /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: "neo-btn px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 shrink-0",
      onClick: async () => {
        const notify = typeof onNotify === "function" ? onNotify : (msg) => { try { alert(msg); } catch (_) {} };
        try {
          if (window.FamCareSync && window.FamCareSync.leave) await window.FamCareSync.leave();
        } catch (_) {}
        setSyncStatus({ connected: false, peers: 0, error: null, phase: "idle", roomCode: "" });
        notify(lang === "zh" ? "已離開房間" : "Left room");
      }
    }, lang === "zh" ? "離開" : "Leave")
  ),
  syncStatus.connected && syncStatus.roomCode && /* @__PURE__ */ React.createElement("div", { className: "rounded-xl bg-white/75 border border-sakura-200/70 p-3 flex items-center justify-between gap-3" },
    /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
      /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-sakura-700" }, lang === "zh" ? "配對代碼（另一部裝置輸入）" : "Pairing code (enter on other device)"),
      /* @__PURE__ */ React.createElement("p", { className: "text-base font-mono font-extrabold tracking-[0.2em] text-slate-900 mt-0.5" }, syncStatus.roomCode)
    ),
    /* @__PURE__ */ React.createElement("button", {
      type: "button",
      className: "neo-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold text-sakura-700 shrink-0",
      onClick: () => {
        const notify = typeof onNotify === "function" ? onNotify : () => {};
        try {
          const u = new URL(window.location.href);
          u.searchParams.set("syncRoom", syncStatus.roomCode);
          navigator.clipboard.writeText(u.toString());
          notify(lang === "zh" ? "已複製配對連結" : "Copied pairing link");
        } catch (_) {}
      }
    }, lang === "zh" ? "複製配對連結" : "Copy Link")
  ),
  /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 leading-relaxed" }, lang === "zh" ? "提示：建議使用 6 字元以上隨機代碼以提升隱私；兩部裝置須在同一網絡。已配對後可按「立即同步」主動推送更新。" : "Tip: use a 6+ character random code for better privacy; both devices should be on the same network. Once paired, tap Sync Now anytime to push new edits.")
), /* @__PURE__ */ React.createElement("div", { className: "bg-white border border-sakura-100 rounded-2xl p-5 shadow-sm space-y-3 overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-3 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#FDF2F0] via-[#FFF8F6] to-washi-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-sakura-600 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "AlertCircle", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h4", { className: "font-bold text-slate-900 text-sm leading-snug break-words" }, t.reportBug), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, t.reportBugDesc)))), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-600 leading-relaxed" }, t.reportBugSoon), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        if (BUG_REPORT_FORM_URL) {
          window.open(BUG_REPORT_FORM_URL, "_blank", "noopener,noreferrer");
        } else if (typeof onNotify === "function") {
          onNotify(t.reportBugSoon);
        }
      },
      className: `w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition border ${BUG_REPORT_FORM_URL ? "bg-sakura-500 hover:bg-sakura-600 text-white border-sakura-400" : "bg-slate-100 text-slate-500 border-slate-200 cursor-default"}`
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "FileText", className: "w-4 h-4" }),
    /* @__PURE__ */ React.createElement("span", null, t.reportBugOpen)
  ), /* @__PURE__ */ React.createElement("div", { className: "text-[10px] text-slate-400 text-center pt-2 space-y-1" },
  /* @__PURE__ */ React.createElement("p", null, "" + APP_VERSION + ""),
  /* @__PURE__ */ React.createElement("p", null, "© 2026 Mr H · Non-commercial personal use · Not a medical product"),
  /* @__PURE__ */ React.createElement("p", null, "Local sync: Trystero (MIT) by Dan Motzenbecker — peer-to-peer only, no FamCare health cloud")
)), /* @__PURE__ */ React.createElement("div", { className: "bg-white border border-sakura-100 rounded-2xl p-5 shadow-sm space-y-3 overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-3 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-[#EEF6EE] via-[#F8FBF8] to-washi-50 border-b border-care-200/70" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-3 min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "p-2.5 rounded-xl bg-white/80 text-emerald-700 shadow-xs shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "Info", className: "w-5 h-5" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("h4", { className: "font-bold text-slate-900 text-sm leading-snug break-words" }, lang === "zh" ? "\u4F7F\u7528\u8AAA\u660E / \u7528\u6236\u624B\u518A" : "User Manual & Guide"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 leading-snug break-words" }, lang === "zh" ? "\u96E2\u7DDA\u904B\u4F5C\u3001\u75C5\u60C5\u8207\u5B30\u5152\u7167\u9867\u91CD\u9EDE" : "Offline use, illness & baby care")))), /* @__PURE__ */ React.createElement("div", { className: "space-y-2 text-xs text-slate-700 leading-relaxed" }, /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-sakura-700" }, t.reminderQuestionTitle), /* @__PURE__ */ React.createElement("p", null, t.reminderQuestionAnswer), /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-slate-800 pt-1" }, lang === "zh" ? "\u57FA\u672C\u6D41\u7A0B" : "Basics"), /* @__PURE__ */ React.createElement("ul", { className: "list-disc pl-4 space-y-1 text-[11px] text-slate-600" }, /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u5148\u65B0\u589E\u5BB6\u5EAD\u6210\u54E1\uFF08\u5EFA\u8B70\u586B\u5BEB\u51FA\u751F\u65E5\u671F\u4EE5\u81EA\u52D5\u8A08\u7B97\u5E74\u9F61\uFF09\u3002" : "Add family members first (date of birth recommended so age stays accurate)."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u75C5\u60C5\uFF1A\u70BA\u6210\u54E1\u5EFA\u7ACB\u500B\u6848 \u2192 \u8A18\u9304\u8A3A\u75C7\u3001\u9AD4\u6EAB\uFF0F\u75C7\u72C0\u3001\u8655\u65B9\u85E5\u3002" : "Illness: create a case \u2192 log visits, vitals/symptoms, prescribed medicines."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u85E5\u7269\u4EE5\u300C\u6BCF\u4E00\u5291\u300D\u8FFD\u8E64\uFF1B\u53EF\u6A19\u8A18\u5DF2\u670D\u3001\u7565\u904E\u6216\u64A4\u92B7\uFF0C\u4E26\u5BEB\u5165\u6642\u9593\u8EF8\u3002" : "Medicines are tracked per dose; mark taken, skipped, or undo \u2014 logged on the timeline."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "資料僅存本機；請用設定頁定期備份家庭資料。可選本機網絡同步：同一 Wi‑Fi 配對兩部裝置，收到資料時可選合併或覆寫。" : "Data stays on device; back up family data regularly from Settings. Optional Local Network Sync pairs two devices on the same Wi‑Fi (Merge or Overwrite when data arrives)."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "可於設定開啟家庭鎖，保護開啟應用與敏感操作。" : "Optional family lock protects app open and sensitive actions.")), /* @__PURE__ */ React.createElement("p", { className: "font-semibold text-[#C89B6E] pt-1" }, lang === "zh" ? "\u5B30\u5152\u7167\u9867\uFF08\u7D04 0\u20135 \u6B72\uFF09" : "Baby care (ages about 0\u20135)"), /* @__PURE__ */ React.createElement("ul", { className: "list-disc pl-4 space-y-1 text-[11px] text-slate-600" }, /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u7B26\u5408\u5E74\u9F61\u7684\u6210\u54E1\u6703\u5728\u5BB6\u5EAD\u7E3D\u89BD\u8207\u500B\u4EBA\u300C\u4ECA\u65E5\u7167\u9867\u300D\u770B\u5230\u5B30\u5152\u7167\u9867\u5165\u53E3\u3002" : "Eligible members show a baby-care entry on family overview and Today\u2019s Care."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u53EF\u8A18\u9304\u9935\u98DF\u3001\u63DB\u7247\uFF08\u542B\u60C5\u6CC1\u6A19\u7C64\uFF09\u3001\u7761\u7720\u6642\u6BB5\u8207\u751F\u9577\u6578\u64DA\u3002" : "Log feeds, nappies (with status tags), sleep stretches, and growth measurements."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u4EE5\u65E5\u671F\u700F\u89BD\u6642\u9593\u8EF8\uFF1B\u6709\u5169\u4F4D\u4EE5\u4E0A\u5E7C\u7AE5\u6642\u53EF\u5728\u9802\u90E8\u5207\u63DB\u6210\u54E1\u3002" : "Browse by day on the timeline; switch children in the top bar when more than one is under 6."), /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "\u751F\u9577\u7D00\u9304\u6703\u986F\u793A\u8868\u683C\uFF1B\u6709\u8DB3\u5920\u9AD4\u91CD\u9EDE\u6642\u6703\u986F\u793A\u7C21\u55AE\u8DA8\u52E2\u3002" : "Growth entries appear in a table; a simple weight trend shows when enough points exist.")), /* @__PURE__ */ React.createElement("div", { className: "pt-3 space-y-2 border-t border-sakura-100" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500" }, t.tutorialReplayHint), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => onOpenAppTutorial && onOpenAppTutorial(),
      className: "w-full min-h-[44px] rounded-xl text-xs font-semibold bg-sakura-50 hover:bg-[#E7F2EC] text-[#3B3146] border border-sakura-200 flex items-center justify-center gap-2"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Sparkles", className: "w-4 h-4" }),
    t.tutorialReplay
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => onOpenBabyTutorial && onOpenBabyTutorial(),
      className: "w-full min-h-[44px] rounded-xl text-xs font-semibold bg-[#E7F2EC] hover:bg-[#E7F2EC] text-[#C89B6E] border border-[#D5C6E0] flex items-center justify-center gap-2"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Baby", className: "w-4 h-4" }),
    t.tutorialReplayBaby
  )))), /* @__PURE__ */ React.createElement("div", { className: "text-center space-y-1.5 pt-4 pb-2 border-t border-sakura-100/80" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-400 italic max-w-lg mx-auto leading-normal" }, t.disclaimer), /* @__PURE__ */ React.createElement("p", { className: "text-xs font-semibold text-slate-600" }, t.credits), clearConfirmOpen ? /* @__PURE__ */ React.createElement("div", {
      className: "fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4 modal-backdrop",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": lang === "zh" ? "確認清空所有資料" : "Confirm clear all data",
      onClick: () => { setClearConfirmOpen(false); setClearConfirmText(""); }
    },
      /* @__PURE__ */ React.createElement("div", { className: "modal-sheet w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white p-5 space-y-3 shadow-xl", onClick: (e) => e.stopPropagation() },
        /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-base text-slate-900" }, lang === "zh" ? "清空所有資料？" : "Clear all data?"),
        /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-600 leading-relaxed" },
          lang === "zh"
            ? "將永久刪除本機所有成員、個案、用藥、照護記錄與 PIN。此操作無法還原。請在下方輸入「清空」後再確認。"
            : "This permanently deletes all members, cases, medicines, care logs, and PIN on this device. Type CLEAR below to confirm."
        ),
        /* @__PURE__ */ React.createElement("input", {
          type: "text",
          value: clearConfirmText,
          onChange: (e) => setClearConfirmText(e.target.value),
          placeholder: lang === "zh" ? "請輸入：清空" : "Type: CLEAR",
          className: "w-full p-2.5 border border-slate-200 rounded-xl text-sm",
          "aria-label": lang === "zh" ? "輸入清空以確認" : "Type CLEAR to confirm"
        }),
        /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-1" },
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            className: "flex-1 min-h-[48px] rounded-xl border border-slate-200 font-semibold text-sm text-slate-600",
            onClick: () => { setClearConfirmOpen(false); setClearConfirmText(""); }
          }, lang === "zh" ? "取消" : "Cancel"),
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            className: "flex-1 min-h-[48px] rounded-xl neo-btn neo-btn-danger font-semibold text-sm disabled:opacity-40",
            disabled: lang === "zh" ? clearConfirmText.trim() !== "清空" : clearConfirmText.trim().toUpperCase() !== "CLEAR",
            onClick: () => {
              const ok = lang === "zh" ? clearConfirmText.trim() === "清空" : clearConfirmText.trim().toUpperCase() === "CLEAR";
              if (!ok) return;
              setClearConfirmOpen(false);
              setClearConfirmText("");
              if (typeof onReset === "function") onReset();
            }
          }, lang === "zh" ? "確認清空" : "Confirm clear")
        )
      )
    ) : null));
}
function CaseDetailView({ caseItem, logs, medicines, member, family, cases, onSelectMember, onBack, onOpenAddLog, onEditLog, onDeleteLog, onOpenAddMed, onEditMed, onDeleteMed, onEditCase, onOpenReport, onOpenAddVisit, onEditVisit, onDeleteVisit, onRecordIntake, onSkipMed, onDoseAction, onPreviewImage, onUpdateCaseStatus, onDeleteCase, formatTemp, t, lang }) {
  const [timeSheet, setTimeSheet] = useState(null);
  const openTimeSheet = (medId, doseKey, action, currentIso, title) => {
    setTimeSheet({
      medId,
      doseKey,
      action: action || "taken",
      actedAtLocal: toDatetimeLocalValue(currentIso || null),
      title: title || ""
    });
  };
  const confirmTimeSheet = () => {
    if (!timeSheet || !onDoseAction) {
      setTimeSheet(null);
      return;
    }
    const iso = fromDatetimeLocalValue(timeSheet.actedAtLocal);
    onDoseAction(timeSheet.medId, timeSheet.doseKey, timeSheet.action, { actedAt: iso });
    setTimeSheet(null);
  };
  const sortedLogs = useMemo(() => [...logs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)), [logs]);
  const todayStr = getLocalDateString();
  const visits = caseItem.visits || [];
  const hasConsult = visits.some((v) => v.type === "consultation" || v.type === "followup" || v.type === "advice");
  const hasFollowup = visits.some((v) => v.type === "followup");
  const hasMonitoring = sortedLogs.length > 0 || medicines.length > 0;
  const isRecovered = caseItem.status === "Recovered";
  const stages = [
    { id: "onset", label: lang === "zh" ? "\u767C\u75C5" : "Onset", done: true },
    { id: "consult", label: lang === "zh" ? "\u8A3A\u75C7" : "Consulted", done: hasConsult },
    { id: "monitor", label: lang === "zh" ? "\u89C0\u5BDF" : "Monitoring", done: hasMonitoring || hasConsult },
    { id: "followup", label: lang === "zh" ? "\u8986\u8A3A" : "Follow-up", done: hasFollowup },
    { id: "recovered", label: lang === "zh" ? "\u5EB7\u5FA9" : "Recovered", done: isRecovered }
  ];
  const currentStageIdx = isRecovered ? 4 : hasFollowup ? 3 : hasMonitoring ? 2 : hasConsult ? 1 : 0;
  const journeyEvents = useMemo(() => {
    const events = [];
    events.push({
      id: "onset",
      at: toSafeEventTime(caseItem.startDate, "00:00:00"),
      kind: "onset",
      title: lang === "zh" ? "\u75C5\u7A0B\u958B\u59CB" : "Illness onset",
      detail: caseItem.title + (caseItem.symptoms && caseItem.symptoms.length ? " \xB7 " + caseItem.symptoms.join(lang === "zh" ? "\u3001" : ", ") : "")
    });
    visits.forEach((v) => {
      events.push({
        id: v.id,
        at: toSafeEventTime(v.date || caseItem.startDate, "12:00:00"),
        kind: "visit",
        title: v.type === "followup" ? lang === "zh" ? "\u8986\u8A3A" : "Follow-up" : v.type === "advice" ? lang === "zh" ? "\u91AB\u56D1 / \u7D50\u679C" : "Advice / outcome" : lang === "zh" ? "\u8A3A\u75C7" : "Consultation",
        detail: [v.doctorName, v.diagnosis, v.advice, v.outcome].filter(Boolean).join(" \xB7 ")
      });
    });
    sortedLogs.forEach((l) => {
      const withTemp = hasValidTemp(l.tempC);
      events.push({
        id: l.id,
        at: toSafeEventTime(l.timestamp, "09:00:00"),
        kind: "log",
        title: withTemp ? formatTemp(l.tempC) : lang === "zh" ? "\u75C7\u72C0 / \u89C0\u5BDF\u7D00\u9304" : "Symptom / Note Log",
        detail: [(l.symptoms || []).join(lang === "zh" ? "\u3001" : ", "), l.notes].filter(Boolean).join(" \xB7 "),
        log: l
      });
    });
    medicines.forEach((m) => {
      const med = ensureMedOutcomes(m);
      events.push({
        id: "med-" + med.id,
        at: toSafeEventTime(med.startDate || med.createdAt || caseItem.startDate, "08:00:00"),
        kind: "med",
        title: (lang === "zh" ? "\u85E5\u7269\uFF1A" : "Med: ") + med.name,
        detail: [med.dosage, med.frequency, (med.doseTimes || []).join(", ")].filter(Boolean).join(" \xB7 ")
      });
      (med.outcomes || []).forEach((o) => {
        if (!o || !o.doseKey || !o.actedAt) return;
        const timeLabel = o.time ? o.time : lang === "zh" ? "\u5168\u65E5" : "daily";
        if (o.status === "taken") {
          const actual = formatActedAtLabel(o.actedAt);
          events.push({
            id: "dose-" + med.id + "-" + o.doseKey,
            at: toSafeEventTime(o.actedAt),
            kind: "intake",
            title: (lang === "zh" ? "\u5DF2\u670D\u85E5\uFF1A" : "Took: ") + med.name,
            detail: [med.dosage, (lang === "zh" ? "\u9810\u5B9A " : "Sched. ") + timeLabel, actual ? (lang === "zh" ? "\u5BE6\u969B " : "Actual ") + actual : ""].filter(Boolean).join(" \xB7 ")
          });
        } else if (o.status === "skipped") {
          const actual = formatActedAtLabel(o.actedAt);
          events.push({
            id: "dose-" + med.id + "-" + o.doseKey,
            at: toSafeEventTime(o.actedAt),
            kind: "skip",
            title: (lang === "zh" ? "\u5DF2\u7565\u904E\uFF1A" : "Skipped: ") + med.name,
            detail: [(lang === "zh" ? "\u9810\u5B9A " : "Sched. ") + timeLabel, actual ? (lang === "zh" ? "\u65BC " : "at ") + actual : "", lang === "zh" ? "\u7565\u904E\u6B64\u5291" : "Dose skipped"].filter(Boolean).join(" \xB7 ")
          });
        }
      });
    });
    if (isRecovered) {
      events.push({
        id: "recovered",
        at: toSafeEventTime(caseItem.recoveredAt || caseItem.updatedAt || (/* @__PURE__ */ new Date()).toISOString()),
        kind: "recovered",
        title: lang === "zh" ? "\u6A19\u793A\u70BA\u5DF2\u5EB7\u5FA9" : "Marked recovered",
        detail: ""
      });
    }
    const endOfToday = /* @__PURE__ */ new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const endMs = endOfToday.getTime();
    const occurred = events.filter((ev) => {
      if (!ev.at) return true;
      const t2 = new Date(ev.at).getTime();
      if (isNaN(t2)) return true;
      return t2 <= endMs;
    });
    return occurred.sort((a, b) => {
      const ta = a.at ? new Date(a.at).getTime() : 0;
      const tb = b.at ? new Date(b.at).getTime() : 0;
      return (isNaN(ta) ? 0 : ta) - (isNaN(tb) ? 0 : tb);
    });
  }, [caseItem, visits, sortedLogs, medicines, isRecovered, lang, formatTemp]);
  const jumpCase = (id) => {
    try {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (_) {}
  };
  return /* @__PURE__ */ React.createElement("div", { className: "space-y-6" }, /* @__PURE__ */ React.createElement(MemberPageHeader, {
    member: member || null,
    family,
    cases,
    pageLabel: lang === "zh" ? "個案詳情" : "Case detail",
    pageBadge: caseItem && caseItem.status === "Active" ? (lang === "zh" ? "進行中" : "Active") : (lang === "zh" ? "已康復" : "Recovered"),
    summaryText: caseItem && caseItem.title ? caseItem.title : (caseItem && caseItem.diagnosis ? caseItem.diagnosis : (lang === "zh" ? "患病個案" : "Illness case")),
    subtitle: (caseItem && caseItem.startDate ? (lang === "zh" ? `開始於 ${caseItem.startDate}` : `Started ${caseItem.startDate}`) : "") + (member && formatMemberAgeLabel(member, lang) ? ` · ${formatMemberAgeLabel(member, lang)}` : ""),
    onSelectMember,
    onBack,
    lang,
    t
  }), /* @__PURE__ */ React.createElement("div", { className: "neo-card p-4 space-y-3" }, /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-sakura-600" }, lang === "zh" ? "\u75C5\u7A0B\u968E\u6BB5" : "Care stages"), /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-1" }, stages.map((s, i) => /* @__PURE__ */ React.createElement("div", { key: s.id, className: "flex-1 flex flex-col items-center min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center w-full" }, i > 0 && /* @__PURE__ */ React.createElement("div", { className: `h-0.5 flex-1 ${stages[i - 1].done ? "bg-sakura-500" : "bg-slate-100"}` }), /* @__PURE__ */ React.createElement("div", { className: `w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${s.done ? "bg-sakura-500 text-white" : i === currentStageIdx ? "bg-[#E7F2EC] text-[#3B3146] ring-2 ring-sakura-300" : "bg-slate-100 text-slate-400"}` }, i + 1), i < stages.length - 1 && /* @__PURE__ */ React.createElement("div", { className: `h-0.5 flex-1 ${s.done ? "bg-sakura-500" : "bg-slate-100"}` })), /* @__PURE__ */ React.createElement("span", { className: `text-[9px] mt-1.5 font-semibold text-center leading-tight ${s.done ? "text-sakura-700" : "text-slate-400"}` }, s.label)))), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-[#D5C6E0]/50" }, [
    { id: "case-overview", zh: "\u6982\u89BD", en: "Overview" },
    { id: "case-visits", zh: "\u8A3A\u75C7", en: "Visits" },
    { id: "case-meds", zh: "\u85E5\u7269", en: "Meds" },
    { id: "case-journey", zh: "\u6B77\u7A0B", en: "Journey" }
  ].map((sec) => /* @__PURE__ */ React.createElement("button", { key: sec.id, type: "button", onClick: () => jumpCase(sec.id), className: "shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#D5C6E0] text-[#3B3146] hover:bg-[#E7F2EC] transition" }, lang === "zh" ? sec.zh : sec.en)))), /* @__PURE__ */ React.createElement("div", { id: "case-overview", className: "neo-card p-5 space-y-4 overflow-hidden scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3 -mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-2xl bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("div", { className: "flex-1" }), /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-2" }, /* @__PURE__ */ React.createElement("button", { onClick: () => onEditCase(caseItem), className: "bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Edit3", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, t.editCase)), /* @__PURE__ */ React.createElement("button", { onClick: onOpenReport, className: "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "FileText", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, t.generateReport)), /* @__PURE__ */ React.createElement("button", { onClick: onDeleteCase, className: "bg-sakura-50 hover:bg-sakura-100 text-sakura-500 p-2 rounded-xl transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Trash2", className: "w-4 h-4" })))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" }, /* @__PURE__ */ React.createElement("h2", { className: "text-xl font-bold text-slate-900 leading-snug break-words" }, caseItem.title), /* @__PURE__ */ React.createElement("span", { className: `text-xs font-bold px-2.5 py-0.5 rounded-full ${caseItem.status === "Active" ? "bg-sakura-100 text-sakura-600" : "bg-emerald-100 text-emerald-700"}` }, caseItem.status === "Active" ? lang === "zh" ? "\u60A3\u75C5\u4E2D" : "Active" : lang === "zh" ? "\u5DF2\u5EB7\u5FA9" : "Recovered")), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-1" }, t.onset, ": ", caseItem.startDate, " ", caseItem.doctorName ? `\u2022 ${t.doctor}: ${caseItem.doctorName}` : "")), /* @__PURE__ */ React.createElement("div", null, caseItem.status === "Active" ? /* @__PURE__ */ React.createElement("button", { onClick: () => onUpdateCaseStatus("Recovered"), className: "bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-2 rounded-xl transition shadow-xs" }, lang === "zh" ? "\u6A19\u8A18\u70BA\u5DF2\u5EB7\u5FA9" : "Mark Recovered") : /* @__PURE__ */ React.createElement("button", { onClick: () => onUpdateCaseStatus("Active"), className: "bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold px-3 py-2 rounded-xl transition" }, lang === "zh" ? "\u91CD\u65B0\u958B\u555F\u500B\u6848" : "Re-open Case"))), /* @__PURE__ */ React.createElement("div", { className: "bg-[#FAF5EB] p-4 rounded-xl border border-sakura-100/70 space-y-2 text-xs" }, caseItem.diagnosis && /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("strong", null, t.diagnosis, ":"), " ", /* @__PURE__ */ React.createElement("span", { className: "text-slate-800 font-medium" }, caseItem.diagnosis)), caseItem.doctorComments && /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("strong", null, t.doctorComments, ":"), " ", /* @__PURE__ */ React.createElement("span", { className: "text-slate-700 italic" }, caseItem.doctorComments)), caseItem.remarks && /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("strong", null, t.remarks, ":"), " ", /* @__PURE__ */ React.createElement("span", { className: "text-slate-700" }, caseItem.remarks)), caseItem.symptoms && caseItem.symptoms.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1 pt-1" }, caseItem.symptoms.map((s, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "bg-sakura-50 border border-sakura-200 text-sakura-800 text-[10px] px-2.5 py-0.5 rounded-full font-medium" }, s)))), caseItem.images && caseItem.images.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "space-y-2 pt-2 border-t" }, /* @__PURE__ */ React.createElement("h4", { className: "font-bold text-slate-800 text-xs flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement(Icon, { name: "ImageIcon", className: "w-4 h-4 text-sakura-600" }), /* @__PURE__ */ React.createElement("span", null, t.attachedPhotos, " (", caseItem.images.length, ")")), /* @__PURE__ */ React.createElement("div", { className: "flex items-center space-x-2 overflow-x-auto py-1" }, caseItem.images.map((imgSrc, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, onClick: () => onPreviewImage(imgSrc), className: "relative group w-20 h-20 rounded-xl overflow-hidden border border-sakura-100 bg-slate-100 flex-shrink-0 cursor-pointer" }, /* @__PURE__ */ React.createElement("img", { src: imgSrc, alt: "Medical document", className: "w-full h-full object-cover" })))))), /* @__PURE__ */ React.createElement("div", { id: "case-visits", className: "neo-card p-4 shadow-sm space-y-3 scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-sm text-slate-800 flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Stethoscope", className: "w-4 h-4 text-sakura-500" }), t.medicalJourney || (lang === "zh" ? "\u8A3A\u75C7\u8207\u91AB\u56D1" : "Visits & advice")), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onOpenAddVisit, className: "text-xs font-semibold text-sakura-600 bg-sakura-50 border border-sakura-200 px-2.5 py-1 rounded-lg flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), t.addVisit)), !(caseItem.visits && caseItem.visits.length) ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-400 italic" }, t.noVisitsYet) : /* @__PURE__ */ React.createElement("div", { className: "space-y-2" }, [...caseItem.visits].sort((a, b) => new Date(a.date) - new Date(b.date)).map((v) => /* @__PURE__ */ React.createElement("div", { key: v.id, className: "rounded-xl border border-sakura-100 bg-sakura-50/40 p-3 text-xs space-y-1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" }, /* @__PURE__ */ React.createElement("span", { className: "font-semibold text-slate-800" }, v.date, " \xB7 ", v.type === "followup" ? t.visitFollowup || "Follow-up" : v.type === "advice" ? t.visitAdvice || "Advice" : t.visitConsultation || "Consultation"), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1" }, v.doctorName && /* @__PURE__ */ React.createElement("span", { className: "text-slate-500 mr-1" }, v.doctorName), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onEditVisit && onEditVisit(v), className: "m3-icon-btn" }, /* @__PURE__ */ React.createElement(Icon, { name: "Edit3", className: "w-3.5 h-3.5" })), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDeleteVisit && onDeleteVisit(v.id), className: "m3-icon-btn is-danger" }, /* @__PURE__ */ React.createElement(Icon, { name: "Trash2", className: "w-3.5 h-3.5" })))), v.diagnosis && /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("span", { className: "text-slate-500" }, lang === "zh" ? "\u8A3A\u65B7" : "Diagnosis", ":"), " ", v.diagnosis), v.advice && /* @__PURE__ */ React.createElement("p", { className: "text-slate-700 italic" }, v.advice), v.outcome && /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("span", { className: "text-slate-500" }, t.visitOutcome, ":"), " ", v.outcome), v.image && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onPreviewImage && onPreviewImage(v.image), className: "mt-1 block" }, /* @__PURE__ */ React.createElement("img", { src: v.image, alt: "", className: "h-16 rounded-lg border border-sakura-100 object-cover" })))))), /* @__PURE__ */ React.createElement("div", { id: "case-meds", className: "neo-card p-5 space-y-4 scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-sm flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Pill", className: "w-4 h-4 text-sakura-600" }), /* @__PURE__ */ React.createElement("span", null, t.prescribedMeds, " (", medicines.length, ")")), /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddMed, className: "bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-semibold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u65B0\u589E\u85E5\u7269" : "Add Meds"))), medicines.length === 0 ? /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-400 italic text-center py-4" }, lang === "zh" ? "\u6B64\u500B\u6848\u5C1A\u672A\u65B0\u589E\u8655\u65B9\u85E5\u7269\u3002" : "No prescribed medicines added to this case.") : /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, medicines.map((m) => {
    const isTakenToday = isMedTakenToday(m, todayStr);
    const isSkippedToday = isMedSkippedToday(m, todayStr);
    const isLate = isMedLateToday(m, todayStr);
    return /* @__PURE__ */ React.createElement("div", { key: m.id, className: `border p-3.5 rounded-2xl space-y-3 flex flex-col ${isLate ? "bg-amber-50/70 border-amber-200" : "bg-[#FAF5EB] border-sakura-100"}` }, /* @__PURE__ */ React.createElement("div", { className: "flex items-start gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap" }, /* @__PURE__ */ React.createElement("h4", { className: "font-bold text-slate-900 text-xs leading-snug break-words" }, m.name), isLate && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-amber-500 text-white" }, lang === "zh" ? "\u9072\u5230" : "Late"), isSkippedToday && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-slate-500 text-white" }, lang === "zh" ? "\u5DF2\u7565\u904E" : "Skipped"), isTakenToday && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-500 text-white" }, lang === "zh" ? "\u5DF2\u670D\u85E5" : "Taken")), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" }, m.dosage, " \u2022 ", m.frequency), (m.startDate || m.durationDays) && /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-sakura-600 mt-0.5" }, m.startDate ? m.startDate : "", m.durationDays ? lang === "zh" ? ` \xB7 ${m.durationDays} \u5929` : ` \xB7 ${m.durationDays} days` : "")), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1 shrink-0" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onEditMed(m), title: lang === "zh" ? "\u7DE8\u8F2F" : "Edit", className: "m3-icon-btn is-tonal", title: lang === "zh" ? "編輯" : "Edit" }, /* @__PURE__ */ React.createElement(Icon, { name: "Edit3", className: "w-4 h-4" })), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDeleteMed(m.id), title: lang === "zh" ? "刪除" : "Delete", className: "m3-icon-btn is-tonal is-danger" }, /* @__PURE__ */ React.createElement(Icon, { name: "Trash2", className: "w-4 h-4" })))), m.doseTimes && m.doseTimes.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1" }, m.doseTimes.map((tm, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "text-[10px] font-mono font-semibold bg-white text-sakura-700 border border-sakura-100 px-2 py-0.5 rounded-full" }, tm))), /* @__PURE__ */ React.createElement("div", { className: "space-y-1.5 pt-0.5" }, getTodayDoseSlots(m, todayStr).map((slot) => /* @__PURE__ */ React.createElement("div", { key: slot.doseKey, className: `flex items-center gap-1.5 rounded-xl border px-2 py-1.5 ${slot.status === "taken" ? "bg-emerald-50 border-emerald-200" : slot.status === "skipped" ? "bg-slate-100 border-slate-200" : slot.isLate ? "bg-amber-50 border-amber-200" : "bg-white border-sakura-100"}` }, /* @__PURE__ */ React.createElement("span", { className: "text-[11px] font-mono font-bold text-slate-700 w-12 shrink-0" }, slot.time || (lang === "zh" ? "\u5168\u65E5" : "Day")), /* @__PURE__ */ React.createElement("span", { className: `text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${slot.status === "taken" ? "bg-emerald-500 text-white" : slot.status === "skipped" ? "bg-slate-500 text-white" : slot.isLate ? "bg-amber-500 text-white" : "bg-sakura-500 text-white"}` }, slot.status === "taken" ? lang === "zh" ? "\u5DF2\u670D" : "Took" : slot.status === "skipped" ? lang === "zh" ? "\u7565\u904E" : "Skip" : slot.isLate ? lang === "zh" ? "\u9072\u5230" : "Late" : lang === "zh" ? "\u5F85\u670D" : "Due"), slot.status === "taken" && slot.actedAt && /* @__PURE__ */ React.createElement("span", { className: "text-[10px] text-emerald-800 font-medium truncate" }, lang === "zh" ? "\u5BE6\u969B " : "at ", formatActedAtLabel(slot.actedAt)), /* @__PURE__ */ React.createElement("div", { className: "flex-1" }), slot.status === "pending" ? /* @__PURE__ */ React.createElement("div", { className: "m3-btn-group", role: "group", "aria-label": lang === "zh" ? "用藥操作" : "Dose actions" },
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction ? onDoseAction(m.id, slot.doseKey, "taken") : onRecordIntake(m.id),
          className: "m3-btn-filled"
        },
        /* @__PURE__ */ React.createElement(Icon, { name: "Check", className: "w-3.5 h-3.5" }),
        t.takeNow
      ),
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => openTimeSheet(m.id, slot.doseKey, "taken", null, m.name),
          title: lang === "zh" ? "指定實際時間" : "Set actual time"
        },
        lang === "zh" ? "時間" : "Time"
      ),
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction ? onDoseAction(m.id, slot.doseKey, "skipped") : onSkipMed && onSkipMed(m.id),
          className: "is-muted"
        },
        lang === "zh" ? "略過" : "Skip"
      )
    ) : /* @__PURE__ */ React.createElement("div", { className: "m3-btn-group", role: "group" },
      slot.status === "taken" && /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => openTimeSheet(m.id, slot.doseKey, "setTime", slot.actedAt, m.name)
        },
        lang === "zh" ? "改時間" : "Edit time"
      ),
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onDoseAction && onDoseAction(m.id, slot.doseKey, "undo"),
          className: "is-muted"
        },
        lang === "zh" ? "撤銷" : "Undo"
      )
    )))));
  }))), /* @__PURE__ */ React.createElement("div", { id: "case-journey", className: "neo-card p-5 space-y-4 scroll-mt-4" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-2" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-sm flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Activity", className: "w-4 h-4 text-sakura-500" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u75C5\u7A0B\u6B77\u7A0B" : "Care journey", " (", journeyEvents.length, ")")), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2" }, /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddVisit, className: "bg-white border border-sakura-200 text-sakura-700 font-semibold px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), t.addVisit), /* @__PURE__ */ React.createElement("button", { onClick: onOpenAddLog, className: "bg-sakura-500 hover:bg-sakura-600 text-white font-semibold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), /* @__PURE__ */ React.createElement("span", null, t.logVitals)))), (() => {
    const tempLogs = sortedLogs.filter((l) => hasValidTemp(l.tempC));
    const latestT = tempLogs.length ? tempLogs[tempLogs.length - 1] : null;
    if (!latestT) return null;
    const st = getTempLevel(latestT.tempC);
    return /* @__PURE__ */ React.createElement("div", { className: `neo-card p-4 mb-3 border-2 ${st.box}` },
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-3" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-2.5" },
          /* @__PURE__ */ React.createElement("div", { className: `w-10 h-10 rounded-xl flex items-center justify-center ${st.bg}` },
            /* @__PURE__ */ React.createElement(Icon, { name: "Thermometer", className: `w-5 h-5 ${st.text}` })
          ),
          /* @__PURE__ */ React.createElement("div", null,
            /* @__PURE__ */ React.createElement("p", { className: "text-[10px] font-bold uppercase tracking-wide text-slate-500" }, t.latestTempLabel || (lang === "zh" ? "最新體溫" : "Latest temperature")),
            /* @__PURE__ */ React.createElement("p", { className: `text-lg font-bold ${st.text}` }, formatTemp(latestT.tempC),
              /* @__PURE__ */ React.createElement("span", { className: `ml-2 text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${st.bg} ${st.text}` }, lang === "zh" ? st.labelZh : st.labelEn)
            )
          )
        ),
        /* @__PURE__ */ React.createElement("span", { className: "text-[11px] text-slate-400 shrink-0" }, new Date(latestT.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }))
      ),
      /* @__PURE__ */ React.createElement(TempTrendGraphic, { logs: tempLogs, formatTemp, lang, maxPoints: 8 }), /* @__PURE__ */ React.createElement(TempLegend, { lang })
    );
  })(), /* @__PURE__ */ React.createElement(
    TimelineList,
    {
      theme: "sakura",
      order: "asc",
      items: mapCareJourneyToTimelineItems(journeyEvents, { onEditLog, onDeleteLog, lang }),
      empty: /* @__PURE__ */ React.createElement("div", { className: "text-center py-8 space-y-2 anim-fade-up" }, /* @__PURE__ */ React.createElement("div", { className: "text-3xl" }, "\u{1FA7A}"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 font-medium" }, lang === "zh" ? "\u5C1A\u7121\u6B77\u7A0B\u7D00\u9304" : "No journey events yet"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-400" }, lang === "zh" ? "\u8A18\u9304\u9AD4\u6EAB\u3001\u75C7\u72C0\u6216\u8A3A\u75C7\uFF0C\u75C5\u7A0B\u6703\u986F\u793A\u5728\u9019\u88E1\u3002"  : "Log vitals, symptoms, or a visit \u2014 the journey will appear here."))
    }
  )),
  timeSheet && /* @__PURE__ */ React.createElement("div", {
    className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop",
    onClick: () => setTimeSheet(null)
  }, /* @__PURE__ */ React.createElement("div", {
    className: "rounded-t-3xl sm:rounded-2xl max-w-sm w-full modal-sheet p-5 space-y-4",
    onClick: (e) => e.stopPropagation()
  },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-start justify-between gap-2" },
      /* @__PURE__ */ React.createElement("div", null,
        /* @__PURE__ */ React.createElement("h3", { className: "text-sm font-bold text-slate-900" },
          timeSheet.action === "setTime"
            ? (lang === "zh" ? "修改實際服用時間" : "Edit actual time")
            : (lang === "zh" ? "記錄實際服用時間" : "Log actual taken time")
        ),
        /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5 break-words" }, timeSheet.title)
      ),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setTimeSheet(null),
        className: "m3-icon-btn"
      }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" }))
    ),
    /* @__PURE__ */ React.createElement("label", { className: "block space-y-1.5" },
      /* @__PURE__ */ React.createElement("span", { className: "m3-field-label" }, lang === "zh" ? "日期與時間" : "Date & time"),
      /* @__PURE__ */ React.createElement("input", {
        type: "datetime-local",
        value: timeSheet.actedAtLocal,
        onChange: (e) => setTimeSheet((s) => s ? { ...s, actedAtLocal: e.target.value } : s),
        className: "w-full"
      })
    ),
    /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" },
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: () => setTimeSheet((s) => s ? { ...s, actedAtLocal: toDatetimeLocalValue(null) } : s),
        className: "flex-1 min-h-[40px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 bg-white"
      }, lang === "zh" ? "設為現在" : "Use now"),
      /* @__PURE__ */ React.createElement("button", {
        type: "button",
        onClick: confirmTimeSheet,
        className: "flex-1 min-h-[40px] rounded-xl bg-[#C89B6E] text-white text-xs font-semibold"
      }, lang === "zh" ? "確認儲存" : "Save")
    )
  ))
  );
}
function MemberProfileModal({ member, onClose, onEditMember, onDeleteMember, t, lang }) {
  if (!member) return null;
  const age = typeof getMemberAge === "function" ? getMemberAge(member) : member.age;
  const row = (label, value) => /* @__PURE__ */ React.createElement("div", { className: "flex items-start justify-between gap-3 py-3 border-b border-sakura-50 last:border-0" },
    /* @__PURE__ */ React.createElement("span", { className: "text-[12px] font-semibold text-slate-500 shrink-0" }, label),
    /* @__PURE__ */ React.createElement("span", { className: "text-[13px] font-medium text-slate-800 text-right break-words" }, value || "—")
  );
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" },
    /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden" },
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" },
        /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base leading-snug break-words" }, t.memberProfile || (lang === "zh" ? "健康檔案" : "Health Profile")),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1 shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))
      ),
      /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-4 text-xs" },
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" },
          /* @__PURE__ */ React.createElement("div", { className: `w-14 h-14 rounded-2xl ${member.avatarBg || "bg-sakura-500"} flex items-center justify-center text-3xl shadow-sm ring-2 ring-white/80 shrink-0` }, member.avatarEmoji || "\u{1F9D1}"),
          /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
            /* @__PURE__ */ React.createElement("p", { className: "text-base font-bold text-slate-900 break-words" }, member.name),
            /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-slate-500 font-medium" }, member.relation || "", age != null && age !== "" ? ` · ${age}` : "")
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "neo-card-sm px-4" },
          row(t.sex || (lang === "zh" ? "性別" : "Sex"), member.sex === "Female" ? (t.female || "Female") : (t.male || "Male")),
          row(t.age || (lang === "zh" ? "年齡" : "Age"), age != null && age !== "" ? String(age) : "—"),
          row(lang === "zh" ? "出生日期" : "Date of birth", member.dob || "—"),
          row(t.bloodType || (lang === "zh" ? "血型" : "Blood type"), member.bloodType || "N/A"),
          row(t.allergies || (lang === "zh" ? "過敏" : "Allergies"), member.allergies),
          row(t.medicalHistory || (lang === "zh" ? "病史" : "History"), member.medicalHistory)
        )
      ),
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex flex-col sm:flex-row sm:justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" },
        onDeleteMember ? /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onDeleteMember(member), className: "neo-btn neo-btn-danger px-4 py-2.5 rounded-xl font-semibold text-xs order-2 sm:order-1" }, lang === "zh" ? "刪除成員" : "Delete member") : null,
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onEditMember && onEditMember(member), className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs order-1 sm:order-2" }, lang === "zh" ? "編輯資料" : "Edit profile")
      )
    )
  );
}


function AddEditMemberModal({ memberToEdit, onClose, onSave, t, lang }) {
  const isEdit = !!memberToEdit;
  const [name, setName] = useState(memberToEdit ? memberToEdit.name : "");
  const [relation, setRelation] = useState(memberToEdit ? memberToEdit.relation : (lang === "zh" ? "兒子" : "Son"));
  const [sex, setSex] = useState(memberToEdit ? memberToEdit.sex || "Male" : "Male");
  const [dob, setDob] = useState(memberToEdit ? memberToEdit.dob || "" : "");
  const [age, setAge] = useState(memberToEdit && memberToEdit.age != null && memberToEdit.age !== "" ? String(memberToEdit.age) : "");
  const [bloodType, setBloodType] = useState(memberToEdit ? memberToEdit.bloodType || "N/A" : "N/A");
  const [allergies, setAllergies] = useState(memberToEdit ? memberToEdit.allergies || "" : "");
  const [medicalHistory, setMedicalHistory] = useState(memberToEdit ? memberToEdit.medicalHistory || "" : "");
  const [avatarBg, setAvatarBg] = useState(memberToEdit ? memberToEdit.avatarBg || "bg-sakura-500" : "bg-sakura-500");
  const [avatarEmoji, setAvatarEmoji] = useState(memberToEdit ? memberToEdit.avatarEmoji || "\u{1F9D1}" : "\u{1F9D1}");
  const [showCustomEmoji, setShowCustomEmoji] = useState(false);
  const [customEmojiInput, setCustomEmojiInput] = useState("");

  const PREDEFINED_AVATARS = [
    { id: "a1", bg: "bg-sakura-500" }, { id: "a2", bg: "bg-sakura-500" }, { id: "a3", bg: "bg-pink-200" },
    { id: "a4", bg: "bg-amber-100" }, { id: "a5", bg: "bg-orange-100" }, { id: "a6", bg: "bg-emerald-200" },
    { id: "a7", bg: "bg-sky-200" }, { id: "a8", bg: "bg-violet-200" }, { id: "a9", bg: "bg-sakura-200" },
    { id: "a10", bg: "bg-stone-300" }
  ];
  const ASIAN_FACE_EMOJIS = ["\u{1F989}", "\u{1F9D1}", "\u{1F468}", "\u{1F469}", "\u{1F466}", "\u{1F467}", "\u{1F474}", "\u{1F475}"];
  const relationOptions = lang === "zh"
    ? ["本人", "父親", "母親", "兒子", "女兒", "配偶", "祖父", "祖母", "其他"]
    : ["Self", "Father", "Mother", "Son", "Daughter", "Spouse", "Grandfather", "Grandmother", "Other"];

  const fieldCls = "mt-1 w-full rounded-xl px-3 py-2.5 text-sm text-slate-800 outline-none";
  const labelCls = "font-semibold text-slate-700 block mb-1 text-xs";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const fromDob = calcAgeFromDob(dob);
    const ageVal = fromDob != null ? fromDob : age ? parseInt(age, 10) : "";
    onSave({
      id: memberToEdit ? memberToEdit.id : "f_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      name: name.trim(),
      relation,
      sex,
      dob: dob || "",
      age: ageVal === "" || isNaN(ageVal) ? "" : ageVal,
      bloodType,
      allergies: allergies.trim(),
      medicalHistory: medicalHistory.trim(),
      avatarBg,
      avatarEmoji: avatarEmoji || "\u{1F9D1}",
      avatarImage: memberToEdit ? memberToEdit.avatarImage || null : null
    });
  };

  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" },
    /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden" },
      /* header — same language as illness Edit modal */
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" },
        /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base leading-snug break-words" }, isEdit ? (lang === "zh" ? "編輯成員" : "Edit member") : (lang === "zh" ? "新增成員" : "Add member")),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1 shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))
      ),
      /* @__PURE__ */ React.createElement("form", { id: "member-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-4 text-xs" },
/* Hero avatar */
      /* @__PURE__ */ React.createElement("div", { className: "flex flex-col items-center text-center pt-1 pb-2" },
        /* @__PURE__ */ React.createElement("div", { className: `w-20 h-20 rounded-2xl ${avatarBg} flex items-center justify-center text-4xl shadow-md ring-2 ring-white/80` }, avatarEmoji),
        /* @__PURE__ */ React.createElement("p", { className: "mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400" }, lang === "zh" ? "頭像" : "Avatar")
      ),
      /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl neo-card-sm p-4 space-y-3" },
        /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap justify-center gap-2" }, PREDEFINED_AVATARS.map((a) => /* @__PURE__ */ React.createElement("button", {
          key: a.id, type: "button", onClick: () => setAvatarBg(a.bg),
          className: `w-9 h-9 rounded-2xl ${a.bg} transition ${avatarBg === a.bg ? "ring-2 ring-offset-2 ring-sakura-400 scale-105" : "opacity-90"}`
        }))),
        /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap justify-center gap-1.5 pt-1" }, ASIAN_FACE_EMOJIS.map((em) => /* @__PURE__ */ React.createElement("button", {
          key: em, type: "button", onClick: () => { setAvatarEmoji(em); setShowCustomEmoji(false); },
          className: `w-11 h-11 rounded-2xl text-xl flex items-center justify-center border transition ${avatarEmoji === em ? "border-sakura-400 bg-sakura-50" : "border-slate-100 bg-white"}`
        }, em)), /* @__PURE__ */ React.createElement("button", {
          type: "button", onClick: () => setShowCustomEmoji(!showCustomEmoji),
          className: "w-11 h-11 rounded-2xl border border-dashed border-sakura-300 text-sakura-500 text-lg font-bold"
        }, "+")),
        showCustomEmoji && /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" },
          /* @__PURE__ */ React.createElement("input", { type: "text", maxLength: 4, value: customEmojiInput, onChange: (e) => setCustomEmojiInput(e.target.value), className: fieldCls + " flex-1", placeholder: lang === "zh" ? "貼上表情" : "Paste emoji" }),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => { if (customEmojiInput.trim()) { setAvatarEmoji(customEmojiInput.trim()); setShowCustomEmoji(false); } }, className: "px-3 rounded-2xl bg-sakura-500 text-white text-xs font-semibold" }, lang === "zh" ? "使用" : "Use")
        )
      ),
      /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 p-4 space-y-3.5 shadow-sm" },
        /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "姓名 *" : "Name *"), /* @__PURE__ */ React.createElement("input", { required: true, value: name, onChange: (e) => setName(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：小明" : "e.g. Alex" })),
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-3" },
          /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "關係" : "Relationship"), /* @__PURE__ */ React.createElement("select", { value: relation, onChange: (e) => setRelation(e.target.value), className: fieldCls }, relationOptions.map((r) => /* @__PURE__ */ React.createElement("option", { key: r, value: r }, r)))),
          /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "性別" : "Sex"), /* @__PURE__ */ React.createElement("select", { value: sex, onChange: (e) => setSex(e.target.value), className: fieldCls }, /* @__PURE__ */ React.createElement("option", { value: "Male" }, t.male || "Male"), /* @__PURE__ */ React.createElement("option", { value: "Female" }, t.female || "Female")))
        ),
        /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-3" },
          /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "出生日期" : "Date of birth"), /* @__PURE__ */ React.createElement("input", { type: "date", value: dob, onChange: (e) => setDob(e.target.value), className: fieldCls })),
          /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "或年齡" : "Or age"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", max: "120", value: age, onChange: (e) => setAge(e.target.value), className: fieldCls, placeholder: "0–120" }))
        ),
        /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "血型" : "Blood type"), /* @__PURE__ */ React.createElement("select", { value: bloodType, onChange: (e) => setBloodType(e.target.value), className: fieldCls }, ["N/A", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => /* @__PURE__ */ React.createElement("option", { key: b, value: b }, b)))),
        /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "過敏" : "Allergies"), /* @__PURE__ */ React.createElement("input", { value: allergies, onChange: (e) => setAllergies(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：盤尼西林" : "e.g. Penicillin" })),
        /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "已知病史" : "Medical history"), /* @__PURE__ */ React.createElement("input", { value: medicalHistory, onChange: (e) => setMedicalHistory(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：哮喘" : "e.g. Asthma" }))
      ),
      
      ),
      /* footer — match illness modal Cancel | Save */
      /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" },
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel || (lang === "zh" ? "取消" : "Cancel")),
        /* @__PURE__ */ React.createElement("button", { type: "submit", form: "member-form", className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs" }, isEdit ? (t.save || (lang === "zh" ? "儲存" : "Save")) : (lang === "zh" ? "新增" : "Add"))
      )
    )
  );
}

function AddCaseModal({ member, caseToEdit, onClose, onSave, t, lang }) {
  const [title, setTitle] = useState(caseToEdit ? caseToEdit.title : "");
  const [startDate, setStartDate] = useState(caseToEdit ? caseToEdit.startDate : (() => getLocalDateString()));
  const [doctorName, setDoctorName] = useState(caseToEdit ? caseToEdit.doctorName || "" : "");
  const [diagnosis, setDiagnosis] = useState(caseToEdit ? caseToEdit.diagnosis || "" : "");
  const [doctorComments, setDoctorComments] = useState(caseToEdit ? caseToEdit.doctorComments || "" : "");
  const [remarks, setRemarks] = useState(caseToEdit ? caseToEdit.remarks || "" : "");
  const [selectedSymptoms, setSelectedSymptoms] = useState(caseToEdit ? caseToEdit.symptoms || [] : []);
  const [customSymptom, setCustomSymptom] = useState("");
  const [images, setImages] = useState(caseToEdit ? caseToEdit.images || [] : []);
  const symptomList = lang === "zh" ? PREDEFINED_SYMPTOMS_ZH : PREDEFINED_SYMPTOMS_EN;
  const toggleSymptom = (sym) => {
    if (selectedSymptoms.includes(sym)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== sym));
    } else {
      setSelectedSymptoms([...selectedSymptoms, sym]);
    }
  };
  const handleAddCustom = (e) => {
    e.preventDefault();
    if (customSymptom.trim() && !selectedSymptoms.includes(customSymptom.trim())) {
      setSelectedSymptoms([...selectedSymptoms, customSymptom.trim()]);
      setCustomSymptom("");
    }
  };
  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      const compressed = await compressImage(file);
      setImages((prev) => [...prev, compressed]);
    }
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      ...caseToEdit || {},
      id: caseToEdit ? caseToEdit.id : "c_" + Date.now(),
      memberId: member ? member.id : caseToEdit ? caseToEdit.memberId : "",
      title: title.trim(),
      startDate,
      status: caseToEdit ? caseToEdit.status : "Active",
      doctorName: doctorName.trim(),
      diagnosis: diagnosis.trim(),
      doctorComments: doctorComments.trim(),
      visits: caseToEdit ? caseToEdit.visits || [] : [],
      symptoms: selectedSymptoms,
      remarks: remarks.trim(),
      images
    });
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base leading-snug break-words" }, caseToEdit ? t.editCase : `${t.logNewIllness} (${member ? member.name : ""})`), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1 shrink-0" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("form", { id: "case-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-4 text-xs" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u60A3\u75C5\u540D\u7A31 *" : "Sickness Title *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      required: true,
      placeholder: t.phCaseTitle,
      value: title,
      onChange: (e) => setTitle(e.target.value),
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.onset), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      value: startDate,
      onChange: (e) => setStartDate(e.target.value),
      className: "w-full min-w-0 p-2.5 border rounded-xl bg-white outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.doctor), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phDoctor,
      value: doctorName,
      onChange: (e) => setDoctorName(e.target.value),
      className: "w-full min-w-0 p-2.5 border rounded-xl outline-none focus:ring-2 focus:ring-sakura-300"
    }
  ))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.diagnosis), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phDiagnosis,
      value: diagnosis,
      onChange: (e) => setDiagnosis(e.target.value),
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u9078\u64C7\u75C7\u72C0 (\u53EF\u8907\u9078)" : "Select Symptoms (Multiple)"), selectedSymptoms.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 mb-2" }, selectedSymptoms.map((sym) => /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      key: "csel-" + sym,
      onClick: () => toggleSymptom(sym),
      className: "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full font-semibold bg-sakura-500 text-white shadow-sm"
    },
    sym,
    /* @__PURE__ */ React.createElement("span", { className: "opacity-80" }, "\xD7")
  ))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 neo-inset rounded-xl" }, symptomList.map((sym) => {
    const active = selectedSymptoms.includes(sym);
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        key: sym,
        onClick: () => toggleSymptom(sym),
        className: `px-2.5 py-1 rounded-full font-medium transition ${active ? "bg-sakura-500 text-white shadow-sm" : "bg-white text-sakura-800 border border-sakura-200 hover:bg-sakura-100"}`
      },
      sym
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 mt-2" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phCustomSymptom,
      value: customSymptom,
      onChange: (e) => setCustomSymptom(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleAddCustom(e);
        }
      },
      className: "flex-1 p-2 rounded-xl text-xs outline-none"
    }
  ), /* @__PURE__ */ React.createElement("button", { onClick: handleAddCustom, type: "button", className: "px-3 py-2 bg-sakura-500 text-white font-semibold rounded-xl min-h-[44px]" }, lang === "zh" ? "\u65B0\u589E" : "Add"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.doctorComments), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      rows: 2,
      placeholder: t.phDoctorComments,
      value: doctorComments,
      onChange: (e) => setDoctorComments(e.target.value),
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.remarks), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phRemarks,
      value: remarks,
      onChange: (e) => setRemarks(e.target.value),
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.attachImages), /* @__PURE__ */ React.createElement("label", { className: "border-2 border-dashed border-slate-300 rounded-xl p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-[#FAF5EB] transition" }, /* @__PURE__ */ React.createElement(Icon, { name: "ImageIcon", className: "w-5 h-5 text-slate-400 mb-1" }), /* @__PURE__ */ React.createElement("span", { className: "text-[11px] text-slate-600" }, t.selectImagePrompt), /* @__PURE__ */ React.createElement("input", { type: "file", accept: "image/*", multiple: true, onChange: handleImageUpload, className: "hidden" })), images.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 overflow-x-auto py-2" }, images.map((img, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "relative w-14 h-14 rounded-lg overflow-hidden border" }, /* @__PURE__ */ React.createElement("img", { src: img, alt: "preview", className: "w-full h-full object-cover" }), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setImages(images.filter((_, idx) => idx !== i)),
      className: "absolute top-0.5 right-0.5 bg-sakura-500 text-white p-0.5 rounded-full"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-3 h-3" })
  )))))), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { type: "submit", form: "case-form", className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs" }, t.save))));
}
function AddLogModal({ caseId, logToEdit, onClose, onSave, tempUnit, lang, t }) {
  const [tempC, setTempC] = useState(() => {
    if (logToEdit && hasValidTemp(logToEdit.tempC)) {
      const n = Number(logToEdit.tempC);
      return tempUnit === "F" ? (n * 9 / 5 + 32).toFixed(1) : n.toFixed(1);
    }
    return "";
  });
  const [timestamp, setTimestamp] = useState(() => toDatetimeLocalValue(logToEdit ? logToEdit.timestamp : null));
  const [selectedSymptoms, setSelectedSymptoms] = useState(logToEdit ? logToEdit.symptoms || [] : []);
  const [customSymptom, setCustomSymptom] = useState("");
  const [notes, setNotes] = useState(logToEdit ? logToEdit.notes || "" : "");
  const [formError, setFormError] = useState("");
  const symptomList = lang === "zh" ? PREDEFINED_SYMPTOMS_ZH : PREDEFINED_SYMPTOMS_EN;
  const toggleSymptom = (sym) => {
    setFormError("");
    if (selectedSymptoms.includes(sym)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== sym));
    } else {
      setSelectedSymptoms([...selectedSymptoms, sym]);
    }
  };
  const handleAddCustomSymptom = (e) => {
    if (e) e.preventDefault();
    const v = customSymptom.trim();
    if (!v) return;
    setFormError("");
    if (!selectedSymptoms.includes(v)) {
      setSelectedSymptoms([...selectedSymptoms, v]);
    }
    setCustomSymptom("");
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedTemp = String(tempC != null ? tempC : "").trim();
    let finalTempC = null;
    if (trimmedTemp !== "") {
      const parsedTemp = parseFloat(trimmedTemp);
      if (!isNaN(parsedTemp)) {
        finalTempC = tempUnit === "F" ? (parsedTemp - 32) * 5 / 9 : parsedTemp;
      }
    }
    if (finalTempC === null && selectedSymptoms.length === 0 && !notes.trim()) {
      setFormError(lang === "zh" ? "\u8ACB\u81F3\u5C11\u586B\u5BEB\u9AD4\u6EAB\u3001\u9078\u64C7\u75C7\u72C0\u6216\u8F38\u5165\u5099\u8A3B\u5176\u4E2D\u4E00\u9805" : "Please enter a temperature, select a symptom, or add a note");
      return;
    }
    let saveTs = timestamp;
    if (saveTs && saveTs.length === 16) saveTs = saveTs + ":00";
    onSave({
      id: logToEdit ? logToEdit.id : "l_" + Date.now(),
      caseId,
      timestamp: saveTs,
      tempC: finalTempC,
      symptoms: selectedSymptoms,
      notes: notes.trim()
    });
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-sm w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base leading-snug break-words" }, logToEdit ? t.editLog : t.logVitals), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("form", { id: "log-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-4 text-xs" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u9AD4\u6EAB\uFF08\u9078\u586B\uFF09" : "Body Temperature (Optional)", " (\xB0", tempUnit, ")"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      step: "0.1",
      inputMode: "decimal",
      placeholder: tempUnit === "F" ? lang === "zh" ? "\u9078\u586B\uFF0C\u4F8B\uFF1A98.6" : "Optional, e.g. 98.6" : lang === "zh" ? "\u9078\u586B\uFF0C\u4F8B\uFF1A37.0" : "Optional, e.g. 37.0",
      value: tempC,
      onChange: (e) => {
        setTempC(e.target.value);
        setFormError("");
      },
      className: "w-full p-3 border rounded-xl text-lg font-bold text-center outline-none focus:ring-2 focus:ring-sakura-300"
    }
  ), /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-400 mt-1" }, lang === "zh" ? "\u5982\u672A\u91CF\u5EA6\u9AD4\u6EAB\uFF0C\u53EF\u7559\u7A7A\u4E26\u53EA\u8A18\u9304\u75C7\u72C0\u6216\u5099\u8A3B" : "Leave blank to log symptoms or notes without a temperature")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u65E5\u671F\u8207\u6642\u9593" : "Date & Time"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "datetime-local",
      required: true,
      value: timestamp,
      onChange: (e) => setTimestamp(e.target.value),
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  ), /* @__PURE__ */ React.createElement(TimeQuickChips, { value: timestamp, onChange: setTimestamp, lang })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u7576\u524D\u75C7\u72C0" : "Current Symptoms"), selectedSymptoms.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 mb-2" }, selectedSymptoms.map((sym) => /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      key: "sel-" + sym,
      onClick: () => toggleSymptom(sym),
      className: "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full font-semibold bg-sakura-500 text-white shadow-sm"
    },
    sym,
    /* @__PURE__ */ React.createElement("span", { className: "opacity-80" }, "\xD7")
  ))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 neo-inset rounded-xl" }, symptomList.map((sym) => {
    const active = selectedSymptoms.includes(sym);
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        key: sym,
        onClick: () => toggleSymptom(sym),
        className: `px-2.5 py-0.5 text-[11px] rounded-full font-medium transition ${active ? "bg-sakura-500 text-white shadow-sm" : "bg-white text-sakura-800 border border-sakura-200 hover:bg-sakura-50"}`
      },
      sym
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 mt-2" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      value: customSymptom,
      onChange: (e) => setCustomSymptom(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleAddCustomSymptom(e);
        }
      },
      placeholder: lang === "zh" ? "\u81EA\u8A02\u75C7\u72C0\u2026" : "Custom symptom\u2026",
      className: "flex-1 p-2.5 rounded-xl outline-none"
    }
  ), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: handleAddCustomSymptom, className: "px-3 py-2 bg-sakura-500 text-white rounded-xl text-xs font-semibold min-h-[44px]" }, lang === "zh" ? "\u52A0\u5165" : "Add"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u751F\u547D\u9AD4\u5FB5\u5099\u8A3B" : "Remarks / Vitals Note"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phLogNotes,
      value: notes,
      onChange: (e) => {
        setNotes(e.target.value);
        setFormError("");
      },
      className: "w-full p-2.5 rounded-xl outline-none"
    }
  )), formError && /* @__PURE__ */ React.createElement("p", { className: "text-sakura-600 text-[11px] font-semibold bg-sakura-50 border border-sakura-200 rounded-xl px-3 py-2" }, formError)), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { type: "submit", form: "log-form", className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs" }, t.save))));
}
function AddMultiMedModal({ caseId, medToEdit, onClose, onSaveBatch, t, lang }) {
  const [medList, setMedList] = useState(() => {
    var _a;
    const today = getLocalDateString();
    if (medToEdit) {
      return [{
        name: medToEdit.name,
        dosage: medToEdit.dosage,
        frequency: medToEdit.frequency,
        doseTimesStr: (medToEdit.doseTimes || []).join(", "),
        draftTime: "",
        startDate: medToEdit.startDate || "",
        durationDays: (_a = medToEdit.durationDays) != null ? _a : "",
        notes: medToEdit.notes || ""
      }];
    }
    return [{ name: "", dosage: "", frequency: lang === "zh" ? "\u6BCF\u65E53\u6B21" : "3 times a day", doseTimesStr: "08:00, 13:00, 19:00", draftTime: "", startDate: today, durationDays: "", notes: "" }];
  });
  const handleAddField = () => {
    setMedList([
      ...medList,
      { name: "", dosage: "", frequency: lang === "zh" ? "\u6BCF6\u5C0F\u6642\u4E00\u6B21" : "Every 6 hours", doseTimesStr: "08:00, 14:00, 20:00", draftTime: "", startDate: getLocalDateString(), durationDays: "", notes: "" }
    ]);
  };
  const handleRemoveField = (idx) => {
    setMedList(medList.filter((_, i) => i !== idx));
  };
  const handleChange = (idx, field, val) => {
    const updated = [...medList];
    updated[idx][field] = val;
    setMedList(updated);
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    const validMeds = medList.filter((m) => m.name.trim() !== "").map((m) => ({
      id: medToEdit ? medToEdit.id : "m_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
      caseId,
      name: m.name.trim(),
      dosage: m.dosage.trim() || (lang === "zh" ? "1 \u6B21" : "1 dose"),
      frequency: m.frequency.trim(),
      doseTimes: m.doseTimesStr.split(",").map((s) => s.trim()).filter(Boolean),
      startDate: m.startDate || getLocalDateString(),
      durationDays: m.durationDays !== "" && m.durationDays != null ? parseInt(m.durationDays, 10) || null : null,
      notes: m.notes.trim(),
      intakes: medToEdit ? medToEdit.intakes || [] : [],
      skips: medToEdit ? medToEdit.skips || [] : [],
      outcomes: medToEdit ? ensureMedOutcomes(medToEdit).outcomes || [] : [],
      archived: medToEdit ? !!medToEdit.archived : false
    }));
    if (validMeds.length > 0) {
      onSaveBatch(validMeds);
    }
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-lg w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Pill", className: "w-5 h-5 text-sakura-600" }), medToEdit ? t.editMed : t.prescribedMeds), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("form", { id: "med-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-4 text-xs" }, medList.map((med, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: "bg-[#FAF5EB] border border-sakura-100 p-3.5 rounded-xl space-y-3 relative" }, medList.length > 1 && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => handleRemoveField(idx),
      className: "absolute top-2 right-2 text-sakura-400 hover:text-sakura-600"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" })
  ), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u85E5\u7269\u540D\u7A31 *" : "Medicine Name *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      required: true,
      placeholder: t.phMedName,
      value: med.name,
      onChange: (e) => handleChange(idx, "name", e.target.value),
      className: "w-full p-2 border rounded-lg bg-white outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u55AE\u6B21\u5291\u91CF" : "Dosage Amount"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phDosage,
      value: med.dosage,
      onChange: (e) => handleChange(idx, "dosage", e.target.value),
      className: "w-full p-2 border rounded-lg bg-white outline-none focus:ring-2 focus:ring-sakura-300"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-2" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u670D\u7528\u983B\u7387" : "Frequency"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phFrequency,
      value: med.frequency,
      onChange: (e) => handleChange(idx, "frequency", e.target.value),
      className: "w-full p-2 border rounded-lg bg-white outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "col-span-2" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1.5" }, t.doseTimesLabel), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-1.5 mb-2" }, (med.doseTimesStr || "").split(",").map((s) => s.trim()).filter(Boolean).map((tm, ti) => /* @__PURE__ */ React.createElement("span", { key: ti, className: "inline-flex items-center gap-1 bg-sakura-100 text-sakura-800 text-xs font-mono font-semibold px-2.5 py-1 rounded-full" }, tm, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => {
    const times = (med.doseTimesStr || "").split(",").map((s) => s.trim()).filter(Boolean);
    times.splice(ti, 1);
    handleChange(idx, "doseTimesStr", times.join(", "));
  }, className: "text-sakura-500 hover:text-sakura-700 ml-0.5" }, "\xD7")))), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 items-stretch" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "time",
      value: med.draftTime || "",
      onChange: (e) => handleChange(idx, "draftTime", e.target.value),
      className: "flex-1 p-2 border border-sakura-100 rounded-xl bg-white text-sm outline-none focus:ring-2 focus:ring-sakura-300 min-h-[44px]"
    }
  ), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      inputMode: "numeric",
      placeholder: "HH:MM",
      value: med.draftTime || "",
      onChange: (e) => {
        let v = e.target.value.replace(/[^0-9:]/g, "");
        if (v.length === 2 && !(med.draftTime || "").includes(":")) v = v + ":";
        if (v.length > 5) v = v.slice(0, 5);
        handleChange(idx, "draftTime", v);
      },
      className: "w-24 p-2 border border-sakura-100 rounded-xl bg-white text-sm font-mono outline-none focus:ring-2 focus:ring-sakura-300 min-h-[44px] sm:hidden",
      "aria-label": "Time HH:MM"
    }
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        let v = (med.draftTime || "").trim();
        if (/^\d{1,2}$/.test(v)) v = v.padStart(2, "0") + ":00";
        if (/^\d{1,2}:\d{1,2}$/.test(v)) {
          const [h, m] = v.split(":");
          v = String(Math.min(23, parseInt(h, 10) || 0)).padStart(2, "0") + ":" + String(Math.min(59, parseInt(m, 10) || 0)).padStart(2, "0");
        }
        if (!/^\d{2}:\d{2}$/.test(v)) return;
        const times = (med.doseTimesStr || "").split(",").map((s) => s.trim()).filter(Boolean);
        if (!times.includes(v)) {
          times.push(v);
          times.sort();
          const updated = [...medList];
          updated[idx] = { ...updated[idx], doseTimesStr: times.join(", "), draftTime: "" };
          setMedList(updated);
        } else {
          handleChange(idx, "draftTime", "");
        }
      },
      className: "px-4 py-2 bg-sakura-500 text-white rounded-xl text-sm font-semibold min-h-[44px] min-w-[44px]"
    },
    "+"
  )), /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-400 mt-1" }, lang === "zh" ? "\u9078\u64C7\u6642\u9593\u5F8C\u6309 + \u52A0\u5165\u6A19\u7C64" : "Pick a time, then tap + to add"))), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.medStartDate || (lang === "zh" ? "\u958B\u59CB\u65E5\u671F" : "Start date")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      value: med.startDate || "",
      onChange: (e) => handleChange(idx, "startDate", e.target.value),
      className: "w-full min-w-0 p-2 border border-sakura-100 rounded-xl bg-white outline-none focus:ring-2 focus:ring-sakura-300 min-h-[44px]"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.medDuration || (lang === "zh" ? "\u6301\u7E8C\u5929\u6578" : "Duration (days)")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: "1",
      inputMode: "numeric",
      placeholder: lang === "zh" ? "\u4F8B\u5982 5" : "e.g. 5",
      value: med.durationDays || "",
      onChange: (e) => handleChange(idx, "durationDays", e.target.value),
      className: "w-full min-w-0 p-2 border border-sakura-100 rounded-xl bg-white outline-none focus:ring-2 focus:ring-sakura-300 min-h-[44px]"
    }
  ))), /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-400 -mt-1" }, t.medDurationHint || ""), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u7279\u5225\u53EE\u5680 / \u5099\u8A3B" : "Special Precautions / Notes"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      placeholder: t.phMedNotes,
      value: med.notes,
      onChange: (e) => handleChange(idx, "notes", e.target.value),
      className: "w-full p-2 border rounded-lg bg-white outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )))), !medToEdit && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: handleAddField,
      className: "w-full py-2 bg-blue-50 text-blue-700 border border-blue-200 font-semibold rounded-xl flex items-center justify-center gap-1 hover:bg-blue-100 transition"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Plus", className: "w-4 h-4" }),
    /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u518D\u65B0\u589E\u4E00\u7A2E\u85E5\u7269" : "Add Another Medicine")
  )), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { type: "submit", form: "med-form", className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs" }, t.save))));
}
function AddVisitModal({ caseId, visitToEdit, onClose, onSave, t, lang }) {
  const [date, setDate] = useState(visitToEdit ? visitToEdit.date || "" : getLocalDateString());
  const [type, setType] = useState(visitToEdit ? visitToEdit.type || "consultation" : "consultation");
  const [doctorName, setDoctorName] = useState(visitToEdit ? visitToEdit.doctorName || "" : "");
  const [diagnosis, setDiagnosis] = useState(visitToEdit ? visitToEdit.diagnosis || "" : "");
  const [advice, setAdvice] = useState(visitToEdit ? visitToEdit.advice || "" : "");
  const [outcome, setOutcome] = useState(visitToEdit ? visitToEdit.outcome || "" : "");
  const [image, setImage] = useState(visitToEdit ? visitToEdit.image || null : null);
  const handleImage = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setImage(compressed);
    } catch (err) {
      console.warn(err);
    }
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date) return;
    onSave({
      id: visitToEdit ? visitToEdit.id : "v" + Date.now(),
      caseId,
      date,
      type,
      doctorName: doctorName.trim(),
      diagnosis: diagnosis.trim(),
      advice: advice.trim(),
      outcome: outcome.trim(),
      image: image || null
    });
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, visitToEdit ? t.editVisit || "Edit visit" : t.addVisit), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("form", { id: "visit-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-3 text-xs" }, /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u65E5\u671F" : "Date"), /* @__PURE__ */ React.createElement("input", { type: "date", required: true, value: date, onChange: (e) => setDate(e.target.value), className: "w-full min-w-0 p-2.5 border border-sakura-100 rounded-xl bg-white" })), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u985E\u578B" : "Type"), /* @__PURE__ */ React.createElement("select", { value: type, onChange: (e) => setType(e.target.value), className: "w-full min-w-0 p-2.5 border border-sakura-100 rounded-xl bg-white min-h-[44px]" }, /* @__PURE__ */ React.createElement("option", { value: "consultation" }, t.visitConsultation), /* @__PURE__ */ React.createElement("option", { value: "followup" }, t.visitFollowup), /* @__PURE__ */ React.createElement("option", { value: "advice" }, t.visitAdvice)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u91AB\u751F" : "Doctor"), /* @__PURE__ */ React.createElement("input", { value: doctorName, onChange: (e) => setDoctorName(e.target.value), className: "w-full p-2.5 border border-sakura-100 rounded-xl", placeholder: "Dr. \u2026" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u8A3A\u65B7" : "Diagnosis"), /* @__PURE__ */ React.createElement("input", { value: diagnosis, onChange: (e) => setDiagnosis(e.target.value), className: "w-full p-2.5 border border-sakura-100 rounded-xl" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.doctorComments), /* @__PURE__ */ React.createElement("textarea", { rows: 3, value: advice, onChange: (e) => setAdvice(e.target.value), className: "w-full p-2.5 border border-sakura-100 rounded-xl" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.visitOutcome), /* @__PURE__ */ React.createElement("input", { value: outcome, onChange: (e) => setOutcome(e.target.value), className: "w-full p-2.5 border border-sakura-100 rounded-xl", placeholder: lang === "zh" ? "\u4F8B\u5982\uFF1A\u958B\u85E5\u3001\u8F49\u4ECB\u3001\u9700\u8986\u8A3A" : "e.g. meds prescribed, follow-up needed" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, t.attachVisitPhoto || (lang === "zh" ? "\u9644\u52A0\u76F8\u7247" : "Photo")), /* @__PURE__ */ React.createElement("input", { type: "file", accept: "image/*", onChange: handleImage, className: "w-full text-xs" }), image && /* @__PURE__ */ React.createElement("img", { src: image, alt: "", className: "mt-2 h-20 rounded-lg object-cover border border-sakura-100" }))), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-[#FAF5EB] modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { type: "submit", form: "visit-form", className: "neo-btn neo-btn-primary px-4 py-2.5 rounded-xl font-semibold text-xs" }, t.save))));
}
function ReportModal({ caseId, generateReportText, onClose, showToast, t, lang }) {
  const [templateType, setTemplateType] = useState("clinical");
  const [includeTemp, setIncludeTemp] = useState(true);
  const [includeMeds, setIncludeMeds] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const reportText = useMemo(() => {
    return generateReportText(caseId, templateType, { includeTemp, includeMeds, includeNotes });
  }, [caseId, templateType, includeTemp, includeMeds, includeNotes, generateReportText]);
  const handleCopy = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(reportText).then(() => {
          showToast(t.reportCopied);
        }).catch(() => {
          fallbackCopyText(reportText);
        });
      } else {
        fallbackCopyText(reportText);
      }
    } catch (err) {
      fallbackCopyText(reportText);
    }
  };
  const fallbackCopyText = (text) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand("copy");
      showToast(t.reportCopied);
    } catch (err) {
      console.error("Copy failed", err);
    }
    document.body.removeChild(textArea);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-lg w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "FileText", className: "w-5 h-5 text-sakura-600" }), t.generateReport), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("div", { className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-3 text-xs" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1.5" }, lang === "zh" ? "\u9078\u64C7\u5831\u544A\u7BC4\u672C" : "Select Template Standard"), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-2" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setTemplateType("clinical"),
      className: `p-3 rounded-2xl border text-left transition ${templateType === "clinical" ? "bg-sakura-50 border-sakura-400 text-sakura-800" : "bg-white text-slate-600 border-sakura-100"}`
    },
    /* @__PURE__ */ React.createElement("span", { className: "font-bold text-xs block" }, t.clinicalReport),
    /* @__PURE__ */ React.createElement("span", { className: "text-[10px] opacity-70" }, lang === "zh" ? "\u7D66\u91AB\u751F\u7684\u81E8\u5E8A\u6458\u8981" : "Clinical summary for doctor")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setTemplateType("caregiver"),
      className: `p-3 rounded-2xl border text-left transition ${templateType === "caregiver" ? "bg-sakura-50 border-sakura-400 text-sakura-800" : "bg-white text-slate-600 border-sakura-100"}`
    },
    /* @__PURE__ */ React.createElement("span", { className: "font-bold text-xs block" }, t.caregiverReport),
    /* @__PURE__ */ React.createElement("span", { className: "text-[10px] opacity-70" }, lang === "zh" ? "\u8ACB\u5047 / \u81F4\u5B78\u6821\u901A\u77E5" : "Absence note for school")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setTemplateType("full"),
      className: `p-3 rounded-2xl border text-left transition ${templateType === "full" ? "bg-sakura-50 border-sakura-400 text-sakura-800" : "bg-white text-slate-600 border-sakura-100"}`
    },
    /* @__PURE__ */ React.createElement("span", { className: "font-bold text-xs block" }, t.fullReport),
    /* @__PURE__ */ React.createElement("span", { className: "text-[10px] opacity-70" }, lang === "zh" ? "\u5B8C\u6574\u500B\u4EBA\u7D00\u9304" : "Complete personal record")
  ))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-4 pt-1" }, /* @__PURE__ */ React.createElement("label", { className: "flex items-center gap-1.5 cursor-pointer font-medium text-slate-700" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: includeTemp, onChange: (e) => setIncludeTemp(e.target.checked), className: "rounded text-sakura-600" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u5305\u542B\u9AD4\u6EAB\u75C7\u72C0\u6642\u9593\u8EF8" : "Include Temp Timeline")), /* @__PURE__ */ React.createElement("label", { className: "flex items-center gap-1.5 cursor-pointer font-medium text-slate-700" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: includeMeds, onChange: (e) => setIncludeMeds(e.target.checked), className: "rounded text-sakura-600" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u5305\u542B\u8655\u65B9\u7528\u85E5" : "Include Meds")), /* @__PURE__ */ React.createElement("label", { className: "flex items-center gap-1.5 cursor-pointer font-medium text-slate-700" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: includeNotes, onChange: (e) => setIncludeNotes(e.target.checked), className: "rounded text-sakura-600" }), /* @__PURE__ */ React.createElement("span", null, lang === "zh" ? "\u5305\u542B\u91AB\u56D1\u53EE\u5680" : "Include Doctor Advice"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u5831\u544A\u9810\u89BD\uFF08\u683C\u5F0F\u5316\u6587\u5B57\uFF09" : "Report Preview (Formatted Text)"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      readOnly: true,
      rows: 10,
      value: reportText,
      className: "w-full p-3 font-mono text-[11px] bg-slate-900 text-slate-100 rounded-xl leading-relaxed border border-slate-700"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex justify-end gap-2 px-5 pt-3 border-t border-sakura-100 bg-white flex-wrap text-xs modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn px-4 py-2.5 rounded-xl font-semibold text-slate-600 text-xs" }, t.close), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => {
        const w = window.open("", "_blank");
        if (!w) return;
        w.document.write("<html><head><title>FamCare Report</title><style>body{font-family:system-ui,sans-serif;padding:24px;white-space:pre-wrap;line-height:1.5;color:#333} @media print{body{padding:0}}</style></head><body>");
        w.document.write('<pre style="font-family:inherit;white-space:pre-wrap">' + reportText.replace(/</g, "&lt;") + "</pre>");
        w.document.write("</body></html>");
        w.document.close();
        setTimeout(() => {
          try {
            w.print();
          } catch (e) {
          }
        }, 300);
      },
      className: "px-4 py-2.5 border border-sakura-200 text-sakura-700 rounded-xl font-semibold flex items-center gap-1"
    },
    t.printReport || (lang === "zh" ? "\u5217\u5370" : "Print")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: handleCopy,
      className: "px-4 py-2.5 bg-sakura-500 hover:bg-sakura-600 text-white rounded-xl font-semibold flex items-center gap-1 shadow-xs transition"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "Copy", className: "w-4 h-4" }),
    /* @__PURE__ */ React.createElement("span", null, t.copyReport)
  ))));
}
function PinSetupModal({ securityPin, onClose, onSavePin, t, lang }) {
  const [currentPin, setCurrentPin] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (securityPin) {
      let ok = currentPin === securityPin;
      if (window.FamCareCrypto) {
        ok = await window.FamCareCrypto.verifyPin(currentPin, securityPin);
      }
      if (!ok) {
        setError(lang === "zh" ? "目前 PIN 碼不正確" : "Current PIN is incorrect");
        return;
      }
    }
    if (!pin || pin.length !== 6) {
      setError(lang === "zh" ? "\u65B0 PIN \u78BC\u5FC5\u9808\u6B63\u597D\u70BA 6 \u4F4D\u6578\u5B57" : "New PIN must be exactly 6 digits");
      return;
    }
    if (pin !== confirmPin) {
      setError(lang === "zh" ? "\u5169\u6B21\u8F38\u5165\u7684\u65B0 PIN \u4E0D\u4E00\u81F4" : "New PIN entries do not match");
      return;
    }
    try {
      await onSavePin(pin);
    } catch (err) {
      setError(String(err && err.message || err));
    }
  };
  const handleRemovePin = async () => {
    if (!securityPin) {
      await onSavePin("");
      return;
    }
    let ok = currentPin === securityPin;
    if (window.FamCareCrypto) {
      ok = await window.FamCareCrypto.verifyPin(currentPin, securityPin);
    }
    if (!ok) {
      setError(lang === "zh" ? "請輸入正確的目前 PIN 碼以解除保護" : "Enter your current PIN to remove protection");
      return;
    }
    await onSavePin("");
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-xs w-full modal-sheet flex flex-col overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sakura-100 via-honey-50 to-matcha-50 border-b border-sakura-100/80" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "Lock", className: "w-5 h-5 text-sakura-500" }), /* @__PURE__ */ React.createElement("span", null, securityPin ? t.changePin : t.setPin)), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "text-slate-400 hover:text-slate-600 p-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-5 h-5" }))), /* @__PURE__ */ React.createElement("form", { id: "pin-setup-form", onSubmit: handleSubmit, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 space-y-3 text-xs" }, securityPin ? /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u76EE\u524D PIN \u78BC *" : "Current PIN *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      inputMode: "numeric",
      maxLength: 6,
      placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022",
      value: currentPin,
      onChange: (e) => {
        setCurrentPin(e.target.value.replace(/\D/g, ""));
        setError("");
      },
      className: "w-full p-3 border border-sakura-100 rounded-xl text-center font-mono text-lg font-bold tracking-widest outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )) : null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u65B0 6 \u4F4D PIN \u78BC *" : "New 6-digit PIN *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      inputMode: "numeric",
      maxLength: 6,
      placeholder: "123456",
      value: pin,
      onChange: (e) => {
        setPin(e.target.value.replace(/\D/g, ""));
        setError("");
      },
      className: "w-full p-3 border border-sakura-100 rounded-xl text-center font-mono text-lg font-bold tracking-widest outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { className: "font-semibold text-slate-700 block mb-1" }, lang === "zh" ? "\u78BA\u8A8D\u65B0 PIN \u78BC *" : "Confirm new PIN *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      inputMode: "numeric",
      maxLength: 6,
      placeholder: "123456",
      value: confirmPin,
      onChange: (e) => {
        setConfirmPin(e.target.value.replace(/\D/g, ""));
        setError("");
      },
      className: "w-full p-3 border border-sakura-100 rounded-xl text-center font-mono text-lg font-bold tracking-widest outline-none focus:ring-2 focus:ring-sakura-300"
    }
  )), error && /* @__PURE__ */ React.createElement("p", { className: "text-sakura-600 text-[11px] text-center font-medium" }, error)), /* @__PURE__ */ React.createElement("div", { className: "shrink-0 flex flex-col gap-2 px-5 pt-3 border-t border-sakura-100 bg-white text-xs modal-footer-safe" }, /* @__PURE__ */ React.createElement("button", { type: "submit", form: "pin-setup-form", className: "w-full py-2.5 bg-sakura-500 hover:bg-sakura-600 text-white rounded-xl font-semibold" }, t.save), securityPin && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: handleRemovePin,
      className: "w-full py-2 bg-sakura-50 text-sakura-700 border border-sakura-200 rounded-xl font-semibold hover:bg-sakura-100"
    },
    t.removePin
  ))));
}
function LoginScreen({ correctPin, lang, t, onSuccess, onForgot, showForgotConfirm, onCancelForgot, onConfirmReset }) {
  const [enteredPin, setEnteredPin] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      let ok = false;
      if (window.FamCareCrypto) {
        ok = await window.FamCareCrypto.verifyPin(enteredPin, correctPin);
      } else {
        ok = enteredPin === correctPin;
      }
      if (ok) onSuccess(enteredPin);
      else {
        setError(true);
        setEnteredPin("");
      }
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ React.createElement("div", { className: "min-h-screen bg-[#FAF5EB] flex flex-col items-center justify-center p-6 safe-pb" }, /* @__PURE__ */ React.createElement("div", { className: "w-full max-w-sm bg-white rounded-3xl shadow-xl border border-sakura-100 p-8 space-y-6 text-center" }, /* @__PURE__ */ React.createElement(AppLogo, { className: "w-20 h-20 rounded-3xl shadow-md mx-auto" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", { className: "text-xl font-bold text-slate-900" }, "FamCare"), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-500 mt-1" }, lang === "zh" ? "\u8ACB\u8F38\u5165 PIN \u78BC\u4EE5\u7E7C\u7E8C" : "Enter PIN to continue")), /* @__PURE__ */ React.createElement("form", { onSubmit: handleSubmit, className: "space-y-4" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      inputMode: "numeric",
      autoFocus: true,
      maxLength: 6,
      placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022",
      value: enteredPin,
      onChange: (e) => {
        setEnteredPin(e.target.value.replace(/\D/g, ""));
        setError(false);
      },
      className: `w-full p-4 border rounded-2xl text-center font-mono text-2xl font-bold tracking-[0.4em] outline-none focus:ring-2 min-h-[56px] ${error ? "border-sakura-400 bg-sakura-50" : "border-sakura-100 focus:ring-sakura-300"}`
    }
  ), error && /* @__PURE__ */ React.createElement("p", { className: "text-sakura-500 text-sm font-semibold" }, t.invalidPin || (lang === "zh" ? "PIN \u78BC\u932F\u8AA4" : "Incorrect PIN")), /* @__PURE__ */ React.createElement("button", { type: "submit", disabled: busy, className: "w-full py-3.5 bg-sakura-500 hover:bg-sakura-600 disabled:opacity-60 text-white rounded-2xl font-semibold text-sm min-h-[48px]" }, busy ? (lang === "zh" ? "驗證中…" : "Verifying…") : (lang === "zh" ? "解鎖" : "Unlock"))), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onForgot, className: "text-xs text-slate-500 underline underline-offset-2 hover:text-sakura-600" }, lang === "zh" ? "\u5FD8\u8A18 PIN \u78BC\uFF1F" : "Forgot PIN?")), showForgotConfirm && /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-sm w-full modal-sheet p-6 space-y-4" }, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, lang === "zh" ? "\u91CD\u8A2D\u61C9\u7528\u7A0B\u5F0F\uFF1F" : "Reset the app?"), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-600" }, lang === "zh" ? "\u5FD8\u8A18 PIN \u6703\u6E05\u9664\u6240\u6709\u5BB6\u5EAD\u6210\u54E1\u3001\u500B\u6848\u3001\u85E5\u7269\u8207\u8A2D\u5B9A\uFF0C\u7136\u5F8C\u91CD\u65B0\u958B\u59CB\u3002\u6B64\u64CD\u4F5C\u7121\u6CD5\u5FA9\u539F\u3002" : "Forgot PIN will clear all family members, cases, medicines and settings, then start fresh. This cannot be undone."), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-2" }, /* @__PURE__ */ React.createElement("button", { onClick: onCancelForgot, className: "flex-1 py-3 border border-sakura-100 rounded-xl font-semibold text-slate-600 min-h-[44px]" }, lang === "zh" ? "\u53D6\u6D88" : "Cancel"), /* @__PURE__ */ React.createElement("button", { onClick: onConfirmReset, className: "neo-btn neo-btn-danger flex-1 py-3 rounded-xl font-semibold min-h-[44px]" }, lang === "zh" ? "\u6E05\u9664\u4E26\u91CD\u8A2D" : "Clear & reset")))));
}
function PinVerifyModal({ correctPin, onClose, onSuccess, t, lang }) {
  const [enteredPin, setEnteredPin] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      let ok = enteredPin === correctPin;
      if (window.FamCareCrypto) {
        ok = await window.FamCareCrypto.verifyPin(enteredPin, correctPin);
      }
      if (ok) onSuccess();
      else {
        setError(true);
        setEnteredPin("");
      }
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl max-w-xs w-full p-6 space-y-4 text-center modal-sheet overflow-y-auto" }, /* @__PURE__ */ React.createElement("div", { className: "w-12 h-12 rounded-full bg-sakura-100 text-sakura-500 flex items-center justify-center mx-auto" }, /* @__PURE__ */ React.createElement(Icon, { name: "ShieldAlert", className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, t.pinRequiredTitle), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-1" }, t.enterPinDesc)), /* @__PURE__ */ React.createElement("form", { onSubmit: handleSubmit, className: "space-y-3" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      inputMode: "numeric",
      autoFocus: true,
      maxLength: 6,
      placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022",
      value: enteredPin,
      onChange: (e) => {
        setEnteredPin(e.target.value.replace(/\D/g, ""));
        setError(false);
      },
      className: `w-full p-3 border rounded-xl text-center font-mono text-xl font-bold tracking-widest outline-none focus:ring-2 ${error ? "border-sakura-400 ring-sakura-300 bg-sakura-50" : "focus:ring-sakura-300"}`
    }
  ), error && /* @__PURE__ */ React.createElement("p", { className: "text-sakura-500 text-xs font-semibold" }, t.invalidPin), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-2" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "neo-btn flex-1 py-2 rounded-xl font-semibold text-slate-600 text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { type: "submit", disabled: busy, className: "flex-1 py-2.5 bg-[#C89B6E] text-white rounded-xl font-semibold text-xs hover:opacity-95 disabled:opacity-60" }, busy ? (lang === "zh" ? "驗證中…" : "Verifying…") : t.confirm)))));
}
function PassphraseModal({ title, message, confirmLabel, lang, t, onClose, onConfirm, minLength, mode }) {
  const [value, setValue] = useState("");
  const [value2, setValue2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // mode: "set" (export) shows confirm field; "enter" (import) single field
  const isSetMode = mode === "set" || mode === "export";
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const min = minLength || 1;
    if (String(value).length < min) {
      setError(lang === "zh" ? `請輸入至少 ${min} 個字元` : `Enter at least ${min} characters`);
      return;
    }
    if (isSetMode && value !== value2) {
      setError(lang === "zh" ? "兩次輸入的密碼不一致" : "Passphrases do not match");
      return;
    }
    setBusy(true);
    try {
      await onConfirm(value);
    } catch (err) {
      setError(String(err && err.message || err));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ React.createElement("div", {
    className: "fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop",
    onClick: onClose
  }, /* @__PURE__ */ React.createElement("form", {
    onSubmit: handleSubmit,
    onClick: (e) => e.stopPropagation(),
    className: "rounded-t-3xl sm:rounded-2xl max-w-sm w-full p-5 space-y-4 modal-sheet"
  },
    /* @__PURE__ */ React.createElement("div", { className: "flex items-start justify-between gap-2" },
      /* @__PURE__ */ React.createElement("div", null,
        /* @__PURE__ */ React.createElement("h3", { className: "text-base font-bold text-slate-900" }, title),
        message && /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-1 leading-relaxed" }, message)
      ),
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "m3-icon-btn", "aria-label": "Close" },
        /* @__PURE__ */ React.createElement(Icon, { name: "X", className: "w-4 h-4" })
      )
    ),
    /* @__PURE__ */ React.createElement("label", { className: "block space-y-1.5 text-left" },
      /* @__PURE__ */ React.createElement("span", { className: "m3-field-label" }, lang === "zh" ? "加密密碼" : "Passphrase"),
      /* @__PURE__ */ React.createElement("input", {
        type: "password",
        value,
        onChange: (e) => setValue(e.target.value),
        className: "w-full",
        autoFocus: true,
        autoComplete: "new-password",
        placeholder: lang === "zh" ? "輸入密碼" : "Enter passphrase"
      })
    ),
    isSetMode && /* @__PURE__ */ React.createElement("label", { className: "block space-y-1.5 text-left" },
      /* @__PURE__ */ React.createElement("span", { className: "m3-field-label" }, lang === "zh" ? "再次確認" : "Confirm passphrase"),
      /* @__PURE__ */ React.createElement("input", {
        type: "password",
        value: value2,
        onChange: (e) => setValue2(e.target.value),
        className: "w-full",
        autoComplete: "new-password",
        placeholder: lang === "zh" ? "再輸入一次" : "Enter again"
      })
    ),
    error && /* @__PURE__ */ React.createElement("p", { className: "text-xs text-red-600 font-medium" }, error),
    /* @__PURE__ */ React.createElement("div", { className: "flex gap-2 pt-1" },
      /* @__PURE__ */ React.createElement("button", { type: "button", onClick: onClose, className: "flex-1 min-h-[44px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 bg-white" },
        t.cancel || (lang === "zh" ? "取消" : "Cancel")
      ),
      /* @__PURE__ */ React.createElement("button", {
        type: "submit",
        disabled: busy,
        className: "flex-1 min-h-[44px] rounded-xl bg-[#C89B6E] text-white text-xs font-semibold disabled:opacity-60"
      }, busy ? (lang === "zh" ? "處理中…" : "Working…") : (confirmLabel || (lang === "zh" ? "確認" : "Confirm")))
    )
  ));
}
function SystemMessageDialog({ title, message, type, onClose, onConfirm, actions, t }) {
  const iconMap = {
    success: /* @__PURE__ */ React.createElement(Icon, { name: "CheckCircle2", className: "w-10 h-10 text-emerald-500 mx-auto" }),
    error: /* @__PURE__ */ React.createElement(Icon, { name: "AlertCircle", className: "w-10 h-10 text-sakura-400 mx-auto" }),
    info: /* @__PURE__ */ React.createElement(Icon, { name: "Info", className: "w-10 h-10 text-blue-500 mx-auto" }),
    confirm: /* @__PURE__ */ React.createElement(Icon, { name: "Pill", className: "w-10 h-10 text-sakura-500 mx-auto" }),
    sync: /* @__PURE__ */ React.createElement(Icon, { name: "RefreshCw", className: "w-10 h-10 text-sakura-500 mx-auto" })
  };
  const isConfirm = type === "confirm";
  const hasActions = Array.isArray(actions) && actions.length > 0;
  const footer = hasActions
    ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-col gap-2" }, actions.map((a, i) => /* @__PURE__ */ React.createElement("button", {
        key: a.id || i,
        type: "button",
        onClick: () => { if (a.onClick) a.onClick(); },
        className: a.className || (a.primary ? "w-full py-2.5 bg-[#5A4A4A] hover:bg-[#4A3A3A] text-white rounded-xl font-semibold text-xs transition" : a.danger ? "neo-btn neo-btn-danger w-full py-2.5 rounded-xl font-semibold text-xs" : "neo-btn w-full py-2.5 text-slate-600 rounded-xl font-semibold text-xs")
      }, a.label)))
    : isConfirm
      ? /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, /* @__PURE__ */ React.createElement("button", { onClick: onClose, className: "neo-btn flex-1 py-2.5 text-slate-600 rounded-xl font-semibold text-xs" }, t.cancel), /* @__PURE__ */ React.createElement("button", { onClick: () => { if (onConfirm) onConfirm(); }, className: "neo-btn neo-btn-danger flex-1 py-2.5 rounded-xl font-semibold text-xs" }, t.confirm))
      : /* @__PURE__ */ React.createElement("button", {
          onClick: () => { if (onConfirm) onConfirm(); onClose(); },
          className: "w-full py-2.5 bg-[#5A4A4A] hover:bg-[#4A3A3A] text-white rounded-xl font-semibold text-xs transition"
        }, t.confirm);
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-t-3xl sm:rounded-2xl max-w-xs w-full p-6 text-center space-y-4 modal-sheet" }, iconMap[type] || iconMap.info, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, title), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line" }, message)), footer));
}
function OnboardingModal({
  step,
  setStep,
  lang,
  setLang,
  t,
  onClose,
  onStartTrial,
  onStartFresh,
  onOpenImport,
  onClearPin,
  onWipeAndStartNew,
  onSaveWizardMember,
  onSaveWizardPin,
  onGuidedSeed,
  onOnboardingFlags,
  hasExistingData,
  securityPin,
  onStartAppTutorial
}) {
  const [showUpdates, setShowUpdates] = useState(true);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wizName, setWizName] = useState("");
  const [wizRelation, setWizRelation] = useState(lang === "zh" ? "本人" : "Self");
  const [wizSex, setWizSex] = useState("Male");
  const [wizDob, setWizDob] = useState("");
  const [wizAge, setWizAge] = useState("");
  const [wizBlood, setWizBlood] = useState("N/A");
  const [wizAllergies, setWizAllergies] = useState("");
  const [wizHistory, setWizHistory] = useState("");
  const [wizBg, setWizBg] = useState("bg-sakura-500");
  const [wizEmoji, setWizEmoji] = useState("\u{1F989}");
  const [createdMembers, setCreatedMembers] = useState([]);
  const [wizPin, setWizPin] = useState("");
  const [wizConfirmPin, setWizConfirmPin] = useState("");
  const [wizPinError, setWizPinError] = useState("");
  const [wizPinSaved, setWizPinSaved] = useState(false);
  const [accountSaved, setAccountSaved] = useState(false);
  const [trackType, setTrackType] = useState("both"); // medication | vitals | both
  const [guidedMedName, setGuidedMedName] = useState(lang === "zh" ? "維他命 D" : "Vitamin D");
  const [guidedDoseTime, setGuidedDoseTime] = useState("08:00");
  const [guidedTemp, setGuidedTemp] = useState("36.5");

  useEffect(() => {
    if (step === "wizard_account" && !accountSaved) {
      setWizRelation(lang === "zh" ? "本人" : "Self");
    }
  }, [lang, step, accountSaved]);

  const PREDEFINED_AVATARS = [
    { id: "a1", bg: "bg-sakura-500" },
    { id: "a2", bg: "bg-sakura-500" },
    { id: "a3", bg: "bg-pink-200" },
    { id: "a4", bg: "bg-amber-100" },
    { id: "a5", bg: "bg-orange-100" },
    { id: "a6", bg: "bg-emerald-200" },
    { id: "a7", bg: "bg-sky-200" },
    { id: "a8", bg: "bg-violet-200" },
    { id: "a9", bg: "bg-sakura-200" },
    { id: "a10", bg: "bg-stone-300" }
  ];
  const WIZARD_EMOJIS = ["\u{1F989}", "\u{1F9D1}", "\u{1F468}", "\u{1F469}", "\u{1F466}", "\u{1F467}"];
  const FLOW_STEPS = ["wizard_member", "track_choice", "guided_add", "wizard_complete"]; // Step 4 guided path ≤6 taps
  const flowIndex = FLOW_STEPS.indexOf(step);
  const showFlowProgress = flowIndex >= 0;
  const flowLabels = lang === "zh" ? ["成員", "追蹤", "新增", "完成"] : ["Member", "Track", "Add", "Done"];

  const finishOnboard = (launchTutorial = false) => {
    idbSet("fam_health_onboarded", true);
    idbSet("fam_health_last_onboard_ver", APP_VERSION);
    try { localStorage.removeItem("fam_onboard_draft_step"); } catch (_) {}
    if (typeof onOnboardingFlags === "function") onOnboardingFlags({ onboardingCompleted: true });
    onClose();
    // Step 4: never launch install/notification; optional short tip only
    if (launchTutorial && typeof onStartAppTutorial === "function") onStartAppTutorial();
  };

  const resetWizardFields = (forMember = false) => {
    setWizName("");
    setWizAge("");
    setWizDob("");
    setWizAllergies("");
    setWizHistory("");
    setWizBlood("N/A");
    setWizSex("Male");
    setWizBg("bg-sakura-500");
    setWizEmoji("\u{1F989}");
    setWizRelation(forMember ? (t.relSon || (lang === "zh" ? "兒子" : "Son")) : (lang === "zh" ? "本人" : "Self"));
  };

  const startNewSetupFlow = async () => {
    if (onWipeAndStartNew) await onWipeAndStartNew();
    setCreatedMembers([]);
    setAccountSaved(false);
    setWizPin("");
    setWizConfirmPin("");
    setWizPinError("");
    setWizPinSaved(false);
    setConfirmWipe(false);
    resetWizardFields(false);
    // Step 4: skip limits screen — keep path ≤6 taps to first value
    setStep("wizard_member");
  };

  const handleClickNewUser = () => {
    if (hasExistingData) setConfirmWipe(true);
    else startNewSetupFlow();
  };

  const buildCurrentMember = () => {
    const fromDob = calcAgeFromDob(wizDob);
    const ageVal = fromDob != null ? fromDob : wizAge ? parseInt(wizAge, 10) : "";
    return {
      id: "f_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      name: wizName.trim(),
      relation: wizRelation,
      sex: wizSex,
      dob: wizDob || "",
      age: ageVal === "" || isNaN(ageVal) ? "" : ageVal,
      bloodType: wizBlood,
      allergies: wizAllergies.trim(),
      medicalHistory: wizHistory.trim(),
      avatarBg: wizBg,
      avatarEmoji: wizEmoji || "\u{1F989}",
      avatarImage: null
    };
  };

  const handleAccountSubmit = (e) => {
    e.preventDefault();
    if (!wizName.trim()) return;
    const mem = buildCurrentMember();
    if (onSaveWizardMember) onSaveWizardMember(mem);
    setCreatedMembers([mem]);
    setAccountSaved(true);
    setWizPin("");
    setWizConfirmPin("");
    setWizPinError("");
    setStep("wizard_member");
  };

  const handlePinSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setWizPinError("");
    if (wizPin) {
      if (wizPin.length !== 6) {
        setWizPinError(lang === "zh" ? "PIN 碼必須剛好為 6 位數字" : "PIN must be exactly 6 digits");
        return;
      }
      if (wizPin !== wizConfirmPin) {
        setWizPinError(lang === "zh" ? "兩次輸入的 PIN 碼不一致" : "PIN entries do not match");
        return;
      }
      if (onSaveWizardPin) onSaveWizardPin(wizPin);
      setWizPinSaved(true);
    } else {
      if (onSaveWizardPin) onSaveWizardPin("");
      setWizPinSaved(false);
    }
    resetWizardFields(true);
    setStep("wizard_member");
  };

  const skipPin = () => {
    if (onSaveWizardPin) onSaveWizardPin("");
    setWizPinSaved(false);
    resetWizardFields(true);
    setStep("wizard_member");
  };

  const handleAddAnotherMember = () => {
    if (!wizName.trim()) return;
    const mem = buildCurrentMember();
    if (onSaveWizardMember) onSaveWizardMember(mem);
    setCreatedMembers((prev) => [...prev, mem]);
    resetWizardFields(true);
  };

  const handleMemberContinue = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!wizName.trim()) return;
    const mem = buildCurrentMember();
    if (onSaveWizardMember) onSaveWizardMember(mem);
    setCreatedMembers((prev) => [...prev, mem]);
    setStep("track_choice");
  };

  const relationOptions = lang === "zh"
    ? ["本人", "父親", "母親", "兒子", "女兒", "配偶", "祖父", "祖母", "其他"]
    : ["Self", "Father", "Mother", "Son", "Daughter", "Spouse", "Grandfather", "Grandmother", "Other"];

  const fieldCls = "mt-1.5 w-full rounded-2xl border border-sakura-200/80 bg-[#FAF5EB]/40 px-4 py-3.5 text-[15px] text-slate-800 outline-none focus:ring-2 focus:ring-sakura-300 focus:border-sakura-300 placeholder:text-slate-400 transition";
  const labelCls = "text-[13px] font-semibold text-slate-600 tracking-tight";
  const sectionTitle = "text-[11px] font-bold uppercase tracking-wider text-slate-400";

  const avatarPicker = /* @__PURE__ */ React.createElement("div", { className: "space-y-4" },
    /* @__PURE__ */ React.createElement("div", { className: "flex justify-center" },
      /* @__PURE__ */ React.createElement("div", { className: `w-24 h-24 rounded-[28px] ${wizBg} flex items-center justify-center text-5xl shadow-md border border-white ring-4 ring-sakura-100` }, wizEmoji)
    ),
    /* @__PURE__ */ React.createElement("div", null,
      /* @__PURE__ */ React.createElement("p", { className: sectionTitle + " mb-2 text-center" }, lang === "zh" ? "顏色" : "Colour"),
      /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap justify-center gap-2.5" }, PREDEFINED_AVATARS.map((a) => /* @__PURE__ */ React.createElement("button", {
        key: a.id, type: "button", onClick: () => setWizBg(a.bg),
        className: `w-9 h-9 rounded-2xl ${a.bg} transition shadow-sm ${wizBg === a.bg ? "ring-2 ring-offset-2 ring-sakura-400 scale-105" : "opacity-90 hover:opacity-100"}`
      })))
    ),
    /* @__PURE__ */ React.createElement("div", null,
      /* @__PURE__ */ React.createElement("p", { className: sectionTitle + " mb-2 text-center" }, lang === "zh" ? "表情" : "Emoji"),
      /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap justify-center gap-2" }, WIZARD_EMOJIS.map((em) => /* @__PURE__ */ React.createElement("button", {
        key: em, type: "button", onClick: () => setWizEmoji(em),
        className: `w-12 h-12 rounded-2xl text-2xl flex items-center justify-center border transition ${wizEmoji === em ? "border-sakura-400 bg-sakura-50 shadow-sm scale-105" : "border-slate-100 bg-white hover:bg-sakura-50"}`
      }, em)))
    )
  );

  const memberFields = () => /* @__PURE__ */ React.createElement(React.Fragment, null,
    avatarPicker,
    /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "姓名 *" : "Name *"), /* @__PURE__ */ React.createElement("input", { required: true, value: wizName, onChange: (e) => setWizName(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：小明" : "e.g. Alex" })),
    /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-3" },
      /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "關係" : "Relationship"), /* @__PURE__ */ React.createElement("select", { value: wizRelation, onChange: (e) => setWizRelation(e.target.value), className: fieldCls }, relationOptions.map((r) => /* @__PURE__ */ React.createElement("option", { key: r, value: r }, r)))),
      /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "性別" : "Sex"), /* @__PURE__ */ React.createElement("select", { value: wizSex, onChange: (e) => setWizSex(e.target.value), className: fieldCls }, /* @__PURE__ */ React.createElement("option", { value: "Male" }, t.male || "Male"), /* @__PURE__ */ React.createElement("option", { value: "Female" }, t.female || "Female")))
    ),
    /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 gap-3" },
      /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "出生日期" : "Date of birth"), /* @__PURE__ */ React.createElement("input", { type: "date", value: wizDob, onChange: (e) => setWizDob(e.target.value), className: fieldCls })),
      /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "或年齡" : "Or age"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", max: "120", value: wizAge, onChange: (e) => setWizAge(e.target.value), className: fieldCls, placeholder: "0–120" }))
    ),
    /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "血型" : "Blood type"), /* @__PURE__ */ React.createElement("select", { value: wizBlood, onChange: (e) => setWizBlood(e.target.value), className: fieldCls }, ["N/A", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => /* @__PURE__ */ React.createElement("option", { key: b, value: b }, b)))),
    /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "過敏" : "Allergies"), /* @__PURE__ */ React.createElement("input", { value: wizAllergies, onChange: (e) => setWizAllergies(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：盤尼西林" : "e.g. Penicillin" })),
    /* @__PURE__ */ React.createElement("label", { className: "block" }, /* @__PURE__ */ React.createElement("span", { className: labelCls }, lang === "zh" ? "已知病史" : "Medical history"), /* @__PURE__ */ React.createElement("input", { value: wizHistory, onChange: (e) => setWizHistory(e.target.value), className: fieldCls, placeholder: lang === "zh" ? "例如：哮喘" : "e.g. Asthma" }))
  );

  const backBtn = (to) => /* @__PURE__ */ React.createElement("button", {
    type: "button", onClick: () => setStep(to),
    className: "inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-sakura-600 transition"
  }, /* @__PURE__ */ React.createElement(Icon, { name: "ArrowLeft", className: "w-4 h-4" }), lang === "zh" ? "返回" : "Back");

  const primaryBtn = (label, opts = {}) => /* @__PURE__ */ React.createElement("button", {
    type: opts.type || "button", onClick: opts.onClick, disabled: opts.disabled,
    className: "w-full min-h-[52px] rounded-2xl bg-sakura-500 hover:bg-sakura-600 active:bg-sakura-600 text-white text-[15px] font-semibold shadow-sm transition disabled:opacity-50"
  }, label);

  return /* @__PURE__ */ React.createElement("div", {
    className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop"
  }, /* @__PURE__ */ React.createElement("div", {
    className: "rounded-t-3xl sm:rounded-2xl max-w-md w-full modal-sheet flex flex-col overflow-hidden"
  },
    /* Header card */
    /* @__PURE__ */ React.createElement("div", { className: "shrink-0 px-5 pt-5 pb-2" },
      /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 px-4 py-3.5 flex items-center gap-3 shadow-sm" },
        /* @__PURE__ */ React.createElement(AppLogo, { className: "w-12 h-12 rounded-2xl shadow-sm shrink-0" }),
        /* @__PURE__ */ React.createElement("div", { className: "min-w-0" },
          /* @__PURE__ */ React.createElement("h2", { className: "font-bold text-slate-800 text-[15px] tracking-tight" }, t.onboardWelcome),
          /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-slate-500 mt-0.5" }, t.onboardSubtitle)
        )
      )
    ),

    showFlowProgress && /* @__PURE__ */ React.createElement("div", { className: "shrink-0 px-6 pt-3 pb-1" },
      /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-1.5" }, FLOW_STEPS.map((s, idx) => /* @__PURE__ */ React.createElement("div", {
        key: s, className: `h-1 flex-1 rounded-full transition-all duration-300 ${idx <= flowIndex ? "bg-sakura-500" : "bg-sakura-100"}`
      }))),
      /* @__PURE__ */ React.createElement("div", { className: "flex justify-between mt-1.5 px-0.5" }, flowLabels.map((lab, idx) => /* @__PURE__ */ React.createElement("span", {
        key: lab, className: `text-[9px] font-bold tracking-wide ${idx === flowIndex ? "text-sakura-600" : idx < flowIndex ? "text-sakura-400" : "text-slate-300"}`
      }, lab))),
      /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-semibold text-slate-700 mt-2.5" },
        lang === "zh" ? `步驟 ${flowIndex + 1} / ${FLOW_STEPS.length}` : `Step ${flowIndex + 1} of ${FLOW_STEPS.length}`,
        " · ", flowLabels[flowIndex]
      )
    ),

    /* @__PURE__ */ React.createElement("div", {
      className: "flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-6 space-y-4",
      style: { WebkitOverflowScrolling: "touch" }
    },

      step === "welcome" && !confirmWipe && /* @__PURE__ */ React.createElement(React.Fragment, null,
        /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-sakura-100 shadow-sm" },
          /* @__PURE__ */ React.createElement("span", { className: "text-[13px] font-semibold text-slate-600" }, t.onboardLang),
          /* @__PURE__ */ React.createElement("button", {
            type: "button",
            onClick: () => setLang(lang === "en" ? "zh" : "en"),
            className: "h-8 w-16 rounded-full bg-[#E7F2EC] border border-[#D5C6E0]/50 relative flex items-center px-0.5"
          },
            /* @__PURE__ */ React.createElement("span", { className: `absolute left-0.5 w-[calc(50%-2px)] h-7 rounded-full bg-white shadow-sm transition-transform ${lang === "zh" ? "translate-x-full" : ""}` }),
            /* @__PURE__ */ React.createElement("span", { className: "relative z-10 flex-1 text-center text-[10px] font-bold text-[#3B3146]" }, "EN"),
            /* @__PURE__ */ React.createElement("span", { className: "relative z-10 flex-1 text-center text-[10px] font-bold text-[#3B3146]" }, "中")
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] border border-sakura-100 overflow-hidden bg-white shadow-sm" },
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setShowUpdates(!showUpdates), className: "w-full flex items-center justify-between px-4 py-3.5 text-left" },
            /* @__PURE__ */ React.createElement("span", { className: "text-[13px] font-semibold text-slate-700" }, t.onboardUpdates),
            /* @__PURE__ */ React.createElement(Icon, { name: "ChevronRight", className: `w-4 h-4 text-slate-400 transition ${showUpdates ? "rotate-90" : ""}` })
          ),
          showUpdates && /* @__PURE__ */ React.createElement("div", { className: "px-4 pb-4 text-[12px] text-slate-600 space-y-1.5 border-t border-sakura-50" },
            lang === "zh"
              ? /* @__PURE__ */ React.createElement(React.Fragment, null,
                  /* @__PURE__ */ React.createElement("p", null, "• 嬰幼兒照顧、藥物按劑追蹤"),
                  /* @__PURE__ */ React.createElement("p", null, "• 離線 PWA、家庭資料備份、可選家庭鎖"),
                  /* @__PURE__ */ React.createElement("p", null, "• 桃粉 × 檜木溫暖色調")
                )
              : /* @__PURE__ */ React.createElement(React.Fragment, null,
                  /* @__PURE__ */ React.createElement("p", null, "• Childcare & dose-level medicines"),
                  /* @__PURE__ */ React.createElement("p", null, "• Offline PWA, family data backup, optional family lock"),
                  /* @__PURE__ */ React.createElement("p", null, "• Konpeito Sugar Candy palette (Soft Lilac, Matcha Milk Mint, Vanilla Cream & Honey Oak)")
                )
          )
        ),
        /* @__PURE__ */ React.createElement("ul", { className: "text-sm text-slate-600 space-y-1.5 leading-relaxed list-disc pl-5" },
          /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "追蹤家人藥物" : "Track family medicines"),
          /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "記錄體溫等生命徵象" : "Log temperature and vitals"),
          /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "離線都可用" : "Works offline")
        ),
        /* @__PURE__ */ React.createElement("div", { className: "space-y-2.5 pt-1" },
          primaryBtn(lang === "zh" ? "開始使用" : "Get started", { onClick: handleClickNewUser }),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setStep("returning"), className: "w-full min-h-[48px] rounded-2xl bg-white border border-sakura-200 text-slate-700 text-[14px] font-semibold shadow-sm" }, t.onboardReturning),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => { onStartTrial(); finishOnboard(true); }, className: "w-full min-h-[48px] rounded-2xl bg-white border border-emerald-200 text-emerald-700 text-[14px] font-semibold" }, t.onboardTrial)
        ),
        hasExistingData && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => finishOnboard(false), className: "w-full text-[12px] text-slate-500 py-2 underline" }, t.onboardContinue)
      ),

      step === "welcome" && confirmWipe && /* @__PURE__ */ React.createElement("div", { className: "space-y-4 text-center py-4" },
        /* @__PURE__ */ React.createElement("div", { className: "w-16 h-16 rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto" }, /* @__PURE__ */ React.createElement(Icon, { name: "AlertTriangle", className: "w-8 h-8" })),
        /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-lg" }, lang === "zh" ? "清除現有資料？" : "Wipe existing data?"),
        /* @__PURE__ */ React.createElement("p", { className: "text-[13px] text-slate-600 leading-relaxed px-2" }, lang === "zh" ? "將清除所有成員、個案、用藥與 PIN，並重新開始設定。此操作無法還原。" : "This erases all members, cases, medicines, and PIN, then restarts setup. This cannot be undone."),
        /* @__PURE__ */ React.createElement("div", { className: "flex gap-2.5" },
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setConfirmWipe(false), className: "flex-1 min-h-[48px] rounded-2xl border border-slate-200 text-[13px] font-semibold text-slate-600 bg-white" }, lang === "zh" ? "取消" : "Cancel"),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: startNewSetupFlow, className: "flex-1 min-h-[48px] rounded-2xl bg-sakura-500 text-white text-[13px] font-semibold" }, lang === "zh" ? "確認清除" : "Wipe & continue")
        )
      ),

      step === "limits" && /* @__PURE__ */ React.createElement("div", { className: "space-y-4" },
        backBtn("welcome"),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] border border-amber-200/80 bg-amber-50/70 p-4 space-y-2.5" },
          /* @__PURE__ */ React.createElement("h3", { className: "text-[15px] font-bold text-amber-950 flex items-center gap-2" }, /* @__PURE__ */ React.createElement(Icon, { name: "AlertCircle", className: "w-5 h-5" }), t.onboardLimits),
          /* @__PURE__ */ React.createElement("ul", { className: "text-[12px] text-amber-950/80 space-y-2 list-disc pl-4 leading-relaxed" },
            /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "僅供個人使用，非專業／醫療／商業用途；非醫療產品，請諮詢醫生。" : "Personal utility only — not for professional, medical, or commercial use. Not a medical product; consult your doctor."),
            /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "不可用於診斷或臨床決策；有需要請尋求專業意見。" : "Not for diagnosis or clinical decisions. Seek professional care when needed."),
            /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "資料主要存於本機；請定期備份家庭資料。" : "Data stays on device; back up family data regularly."),
            /* @__PURE__ */ React.createElement("li", null, lang === "zh" ? "設計者（Mr H）不對使用後果承擔責任。" : "Designer (Mr H) is not liable for outcomes from use.")
          )
        ),
        /* @__PURE__ */ React.createElement("div", { className: "flex gap-2.5 pt-1" },
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setStep("welcome"), className: "flex-1 min-h-[52px] rounded-2xl border border-slate-200 bg-white text-slate-600 text-[13px] font-semibold" }, lang === "zh" ? "不同意" : "Disagree"),
          primaryBtn(lang === "zh" ? "我了解，繼續" : "I understand", { onClick: () => setStep("wizard_account") })
        )
      ),

      step === "wizard_account" && /* @__PURE__ */ React.createElement("form", { onSubmit: handleAccountSubmit, className: "space-y-4" },
        backBtn("limits"),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl bg-white border border-sakura-100 px-4 py-3 shadow-sm" },
          /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-semibold text-sakura-800" }, lang === "zh" ? "必填：建立您的帳戶（第一位成員）" : "Required: create your account (first member)"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-1" }, lang === "zh" ? "建議以「本人」作為主要使用者。" : "Use “Self” as the primary user.")
        ),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 p-4 space-y-4 shadow-sm" }, memberFields()),
        primaryBtn(lang === "zh" ? "儲存並繼續" : "Save & continue", { type: "submit" })
      ),

      
      false && /* family lock not in onboarding */ /* @__PURE__ */ React.createElement("form", { onSubmit: handlePinSubmit, className: "space-y-4" },
        backBtn("wizard_account"),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl bg-white border border-sakura-100 px-4 py-3 shadow-sm" },
          /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-semibold text-slate-800" }, lang === "zh" ? "安全 PIN（可選）" : "Security PIN (optional)"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-slate-500 mt-1 leading-relaxed" }, lang === "zh" ? "設定 6 位數字 PIN 以保護開啟應用與敏感操作。可略過，稍後在設定啟用。" : "Set a 6-digit PIN to protect app open and sensitive actions. Skip and enable later in Settings.")
        ),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 p-5 space-y-3 shadow-sm" },
          /* @__PURE__ */ React.createElement("div", { className: "w-16 h-16 rounded-3xl bg-sakura-100 text-sakura-600 flex items-center justify-center mx-auto mb-1" }, /* @__PURE__ */ React.createElement(Icon, { name: "Lock", className: "w-7 h-7" })),
          /* @__PURE__ */ React.createElement("input", { type: "password", inputMode: "numeric", maxLength: 6, placeholder: "••••••", value: wizPin, onChange: (e) => setWizPin(e.target.value.replace(/\D/g, "").slice(0, 6)), className: fieldCls + " text-center text-lg tracking-[0.4em]" }),
          wizPin ? /* @__PURE__ */ React.createElement("input", { type: "password", inputMode: "numeric", maxLength: 6, placeholder: lang === "zh" ? "再次確認 PIN" : "Confirm PIN", value: wizConfirmPin, onChange: (e) => setWizConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6)), className: fieldCls + " text-center text-lg tracking-[0.4em]" }) : null,
          wizPinError && /* @__PURE__ */ React.createElement("p", { className: "text-[12px] text-rose-600 font-semibold text-center" }, wizPinError)
        ),
        primaryBtn(lang === "zh" ? (wizPin ? "儲存 PIN 並繼續" : "繼續") : (wizPin ? "Save PIN & continue" : "Continue"), { type: "submit" }),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: skipPin, className: "w-full text-[12px] text-slate-500 py-2 underline" }, lang === "zh" ? "略過 PIN 設定" : "Skip PIN setup")
      ),

step === "wizard_member" && /* @__PURE__ */ React.createElement("form", { onSubmit: handleMemberContinue, className: "space-y-4" },
        backBtn("wizard_account"),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-2xl bg-emerald-50 border border-emerald-100 px-4 py-3" },
          /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-semibold text-emerald-800" }, lang === "zh" ? "可選：新增其他家庭成員" : "Optional: add other family members"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 mt-1" }, lang === "zh" ? "可略過，稍後在設定新增。可連續新增多位。" : "Skip anytime. You can add multiple members here.")
        ),
        createdMembers.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" }, createdMembers.map((m) => /* @__PURE__ */ React.createElement("span", { key: m.id, className: "inline-flex items-center gap-2 bg-white border border-sakura-200 pl-1.5 pr-3 py-1.5 rounded-full text-[12px] font-semibold shadow-sm" }, /* @__PURE__ */ React.createElement("span", { className: `w-8 h-8 rounded-xl ${m.avatarBg} flex items-center justify-center text-base` }, m.avatarEmoji), m.name))),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 p-4 space-y-4 shadow-sm" }, memberFields()),
        /* @__PURE__ */ React.createElement("div", { className: "space-y-2.5" },
          wizName.trim() && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: handleAddAnotherMember, className: "w-full min-h-[48px] rounded-2xl border border-sakura-200 bg-white text-sakura-700 text-[13px] font-semibold" }, lang === "zh" ? "＋ 儲存並再新增一位" : "+ Save & add another"),
          primaryBtn(lang === "zh" ? (wizName.trim() ? "儲存並完成" : "完成設定") : (wizName.trim() ? "Save & finish" : "Finish setup"), { type: "submit" }),
          /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setStep("wizard_complete"), className: "w-full text-[12px] text-slate-500 py-2 underline" }, lang === "zh" ? "略過，稍後再新增" : "Skip — add later")
        )
      ),

      
      step === "track_choice" && /* @__PURE__ */ React.createElement("div", { className: "space-y-4" },
        /* @__PURE__ */ React.createElement("h2", { className: "text-lg font-extrabold text-[#2C241E]" }, lang === "zh" ? "先追蹤什麼？" : "What to track first?"),
        /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-600 leading-relaxed" }, lang === "zh" ? "可稍後再加。選一項即可開始。" : "You can add more later. Pick one to start."),
        /* @__PURE__ */ React.createElement("div", { className: "space-y-2" },
          [["medication", lang === "zh" ? "藥物" : "Medication"], ["vitals", lang === "zh" ? "生命徵象" : "Vitals"], ["both", lang === "zh" ? "兩者都要" : "Both"]].map(([id, label]) =>
            /* @__PURE__ */ React.createElement("button", {
              key: id,
              type: "button",
              onClick: () => { setTrackType(id); setStep("guided_add"); },
              className: "w-full min-h-[48px] rounded-xl border border-[#EADBC6] bg-white text-left px-4 font-bold text-[#2C241E] hover:bg-[#F6EFE2]"
            }, label)
          )
        ),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setStep("wizard_member"), className: "w-full text-[12px] text-slate-500 py-2 underline" }, lang === "zh" ? "返回" : "Back")
      ),

      step === "guided_add" && /* @__PURE__ */ React.createElement("div", { className: "space-y-4" },
        /* @__PURE__ */ React.createElement("h2", { className: "text-lg font-extrabold text-[#2C241E]" }, lang === "zh" ? "加入第一筆記錄" : "Add your first item"),
        /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-600 leading-relaxed" }, lang === "zh" ? "已預填例子，可直接改。儲存後會到「今日」。" : "Pre-filled example — edit if you like. Save goes to Today."),
        (trackType === "medication" || trackType === "both") && /* @__PURE__ */ React.createElement("div", { className: "space-y-2 rounded-xl border border-[#EADBC6] bg-white p-3" },
          /* @__PURE__ */ React.createElement("label", { className: "text-xs font-bold text-slate-600" }, lang === "zh" ? "藥物名稱" : "Medicine name"),
          /* @__PURE__ */ React.createElement("input", { className: "w-full min-h-[44px] rounded-lg border border-slate-200 px-3", value: guidedMedName, onChange: (e) => setGuidedMedName(e.target.value) }),
          /* @__PURE__ */ React.createElement("label", { className: "text-xs font-bold text-slate-600" }, lang === "zh" ? "時間" : "Time"),
          /* @__PURE__ */ React.createElement("input", { className: "w-full min-h-[44px] rounded-lg border border-slate-200 px-3", value: guidedDoseTime, onChange: (e) => setGuidedDoseTime(e.target.value) })
        ),
        (trackType === "vitals" || trackType === "both") && /* @__PURE__ */ React.createElement("div", { className: "space-y-2 rounded-xl border border-[#EADBC6] bg-white p-3" },
          /* @__PURE__ */ React.createElement("label", { className: "text-xs font-bold text-slate-600" }, lang === "zh" ? "體溫 (°C)" : "Temperature (°C)"),
          /* @__PURE__ */ React.createElement("input", { className: "w-full min-h-[44px] rounded-lg border border-slate-200 px-3", value: guidedTemp, onChange: (e) => setGuidedTemp(e.target.value), inputMode: "decimal" })
        ),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          className: "w-full min-h-[52px] rounded-xl bg-[#C89B6E] text-white font-extrabold",
          onClick: () => {
            const mem = (createdMembers && createdMembers[0]) || null;
            if (typeof onGuidedSeed === "function") {
              onGuidedSeed({
                trackType,
                member: mem,
                medName: guidedMedName,
                doseTime: guidedDoseTime,
                tempC: guidedTemp
              });
            }
            setStep("wizard_complete");
            // Auto-finish to Today after short complete screen — user can also tap
            finishOnboard(false);
          }
        }, lang === "zh" ? "儲存並前往今日" : "Save and go to Today"),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setStep("track_choice"), className: "w-full text-[12px] text-slate-500 py-2 underline" }, lang === "zh" ? "返回" : "Back")
      ),

step === "wizard_complete" && /* @__PURE__ */ React.createElement("div", { className: "space-y-5 text-center py-4" },
        /* @__PURE__ */ React.createElement("div", { className: "w-20 h-20 rounded-[28px] bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto text-4xl shadow-sm" }, "✓"),
        /* @__PURE__ */ React.createElement("div", null,
          /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-xl tracking-tight" }, lang === "zh" ? "設定完成" : "You're all set"),
          /* @__PURE__ */ React.createElement("p", { className: "text-[13px] text-slate-600 mt-2 leading-relaxed px-2" }, lang === "zh" ? "家庭健康檔案已準備好。可以開始記錄體溫、症狀與用藥。" : "Your family profiles are ready. Start logging vitals, symptoms, and medicines.")
        ),
        /* @__PURE__ */ React.createElement("div", { className: "rounded-[22px] bg-white border border-sakura-100 p-4 text-left space-y-3 shadow-sm" },
          /* @__PURE__ */ React.createElement("p", { className: "text-[12px] font-bold text-sakura-700" }, lang === "zh" ? `已建立 ${createdMembers.length} 位成員` : `${createdMembers.length} member(s) created`),
          /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" }, createdMembers.map((m) => /* @__PURE__ */ React.createElement("span", { key: m.id, className: "inline-flex items-center gap-2 bg-[#FAF5EB] border border-sakura-100 pl-1.5 pr-3 py-1.5 rounded-full text-[12px] font-semibold" }, /* @__PURE__ */ React.createElement("span", { className: `w-8 h-8 rounded-xl ${m.avatarBg} flex items-center justify-center text-base` }, m.avatarEmoji), m.name))),
          /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-500 pt-1 border-t border-sakura-50" }, wizPinSaved ? (lang === "zh" ? "🔒 已啟用 6 位 PIN" : "🔒 6-digit PIN enabled") : (lang === "zh" ? "🔓 未設定 PIN" : "🔓 No PIN set"))
        ),
        primaryBtn(lang === "zh" ? "開始使用並觀看導覽" : "Start with tutorial", { onClick: () => finishOnboard(true) }),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => finishOnboard(false), className: "w-full text-[12px] text-slate-500 py-2 underline" }, lang === "zh" ? "略過導覽，進入主頁" : "Skip tutorial — go to dashboard")
      ),

      step === "returning" && /* @__PURE__ */ React.createElement("div", { className: "space-y-3" },
        backBtn("welcome"),
        /* @__PURE__ */ React.createElement("p", { className: "text-[13px] text-slate-600 leading-relaxed" }, lang === "zh" ? "從備份檔還原，或重設應用。" : "Restore from a backup file, or reset the app."),
        primaryBtn(t.onboardRecover, { onClick: () => onOpenImport && onOpenImport() }),
        securityPin && /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => onClearPin && onClearPin(), className: "w-full min-h-[48px] rounded-2xl bg-white border border-sakura-200 text-slate-700 text-[14px] font-semibold" }, t.onboardForgotPin),
        /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => { onStartFresh && onStartFresh(); finishOnboard(false); }, className: "neo-btn neo-btn-danger w-full min-h-[48px] rounded-2xl text-[14px] font-semibold" }, t.onboardStartFresh)
      )
    )
  ));
}


class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error && error.message ? String(error.message) : "" };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught error:", error, errorInfo);
  }
  async clearCachesAndReload() {
    try {
      if (typeof caches !== "undefined" && caches.keys) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch (e) {
      console.warn("cache clear failed", e);
    }
    window.location.reload();
  }
  render() {
    if (this.state.hasError) {
      const msg = this.state.errorMessage;
      return /* @__PURE__ */ React.createElement("div", { className: "p-8 max-w-sm mx-auto my-12 bg-white border border-sakura-200 rounded-2xl text-center space-y-4 shadow-sm" }, /* @__PURE__ */ React.createElement("div", { className: "w-12 h-12 bg-sakura-100 text-sakura-500 rounded-full flex items-center justify-center mx-auto" }, /* @__PURE__ */ React.createElement(Icon, { name: "AlertTriangle", className: "w-6 h-6" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "font-bold text-slate-900 text-base" }, "Application Notice"), /* @__PURE__ */ React.createElement("p", { className: "text-xs text-slate-500 mt-1" }, "An unexpected error occurred. Click reload to refresh smoothly."), msg ? /* @__PURE__ */ React.createElement("p", { className: "text-[10px] text-slate-400 mt-2 font-mono break-words" }, msg) : null), /* @__PURE__ */ React.createElement(
        "div",
        { className: "flex flex-col gap-2 items-center" },
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => window.location.reload(),
          className: "bg-slate-900 text-white font-semibold text-xs px-4 py-2 rounded-xl"
        }, "Reload App"),
        /* @__PURE__ */ React.createElement("button", {
          type: "button",
          onClick: () => this.clearCachesAndReload(),
          className: "text-xs font-semibold text-slate-600 underline px-2 py-1"
        }, "Clear cache & reload")
      ));
    }
    return this.props.children;
  }
}
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  /* @__PURE__ */ React.createElement(ErrorBoundary, null, /* @__PURE__ */ React.createElement(App, null))
);
