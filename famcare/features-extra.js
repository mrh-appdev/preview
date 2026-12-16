/**
 * FamCare extra features v6.4.0
 * Vaccination log · Growth percentiles · Stronger sleep charts · Mood/behaviour log · Local notifications
 * Offline-first, non-medical personal logging only.
 */
(function (global) {
  "use strict";
  const React = global.React;

  // ─── IDs ───────────────────────────────────────────────────────────────────
  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  // ─── Age in months (for growth charts) ─────────────────────────────────────
  function ageInMonths(mem, onDate) {
    if (!mem || !mem.dob) return null;
    const parts = String(mem.dob).split("-").map(Number);
    if (!parts[0] || parts[0] < 1900) return null;
    const birth = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    const ref = onDate ? new Date(onDate) : new Date();
    if (isNaN(birth.getTime()) || isNaN(ref.getTime())) return null;
    let months = (ref.getFullYear() - birth.getFullYear()) * 12 + (ref.getMonth() - birth.getMonth());
    if (ref.getDate() < birth.getDate()) months -= 1;
    return months < 0 ? null : months;
  }

  // ─── Simplified WHO-style LMS approximation (illustrative only) ────────────
  // These are approximate reference curves for educational/personal charting.
  // NOT for clinical diagnosis. Parents should use official charts with clinicians.
  const WHO_WEIGHT_BOYS = [
    // month, P3, P15, P50, P85, P97 (kg) — sparse key ages, linear interp between
    [0, 2.5, 2.9, 3.3, 3.9, 4.3], [1, 3.4, 3.9, 4.5, 5.1, 5.7], [2, 4.4, 4.9, 5.6, 6.3, 7.0],
    [3, 5.1, 5.6, 6.4, 7.2, 7.9], [4, 5.6, 6.2, 7.0, 7.9, 8.6], [6, 6.4, 7.1, 7.9, 8.9, 9.7],
    [9, 7.2, 8.0, 8.9, 10.0, 10.9], [12, 7.8, 8.6, 9.6, 10.8, 11.8], [18, 8.9, 9.8, 10.9, 12.2, 13.4],
    [24, 9.8, 10.7, 12.2, 13.5, 14.8], [36, 11.4, 12.4, 14.3, 15.9, 17.5], [48, 12.9, 14.1, 16.3, 18.3, 20.2],
    [60, 14.4, 15.7, 18.3, 20.7, 23.0]
  ];
  const WHO_WEIGHT_GIRLS = [
    [0, 2.4, 2.8, 3.2, 3.7, 4.2], [1, 3.2, 3.6, 4.2, 4.8, 5.4], [2, 4.0, 4.5, 5.1, 5.8, 6.5],
    [3, 4.6, 5.1, 5.8, 6.6, 7.2], [4, 5.1, 5.6, 6.4, 7.3, 8.0], [6, 5.8, 6.4, 7.3, 8.3, 9.0],
    [9, 6.6, 7.3, 8.2, 9.3, 10.2], [12, 7.1, 7.9, 8.9, 10.1, 11.0], [18, 8.2, 9.1, 10.2, 11.6, 12.7],
    [24, 9.0, 10.0, 11.5, 12.9, 14.1], [36, 10.9, 12.0, 13.9, 15.6, 17.1], [48, 12.5, 13.7, 16.0, 18.0, 19.8],
    [60, 14.0, 15.4, 18.2, 20.6, 22.8]
  ];
  const WHO_HEIGHT_BOYS = [
    [0, 46.3, 48.0, 49.9, 51.8, 53.4], [1, 51.1, 52.7, 54.7, 56.7, 58.4], [2, 54.7, 56.4, 58.4, 60.5, 62.2],
    [3, 57.6, 59.3, 61.4, 63.5, 65.3], [4, 60.0, 61.6, 63.9, 66.1, 67.8], [6, 63.6, 65.3, 67.6, 69.9, 71.6],
    [9, 68.0, 69.8, 72.0, 74.3, 76.2], [12, 71.3, 73.2, 75.7, 78.2, 80.2], [18, 76.6, 78.7, 81.7, 84.7, 87.0],
    [24, 81.4, 83.6, 87.1, 90.6, 93.2], [36, 88.7, 91.2, 96.1, 100.5, 103.5], [48, 94.9, 97.7, 103.3, 108.5, 112.0],
    [60, 100.7, 103.9, 110.0, 116.0, 120.0]
  ];
  const WHO_HEIGHT_GIRLS = [
    [0, 45.6, 47.2, 49.1, 51.0, 52.7], [1, 50.0, 51.7, 53.7, 55.7, 57.4], [2, 53.2, 55.0, 57.1, 59.2, 61.0],
    [3, 55.8, 57.6, 59.8, 62.0, 63.8], [4, 58.0, 59.8, 62.1, 64.3, 66.1], [6, 61.5, 63.3, 65.7, 68.1, 70.0],
    [9, 65.6, 67.5, 70.1, 72.6, 74.7], [12, 69.0, 71.0, 74.0, 76.9, 79.1], [18, 74.5, 76.7, 80.2, 83.5, 86.1],
    [24, 79.6, 82.0, 86.4, 90.0, 93.0], [36, 87.5, 90.2, 95.1, 99.6, 103.1], [48, 94.0, 97.0, 102.7, 108.0, 111.8],
    [60, 99.9, 103.3, 109.4, 115.5, 119.8]
  ];

  const WHO_HEAD_BOYS = [
    [0, 32.1, 33.2, 34.5, 35.7, 36.9], [1, 35.1, 36.1, 37.3, 38.5, 39.5], [2, 36.9, 37.9, 39.1, 40.3, 41.3],
    [3, 38.3, 39.3, 40.5, 41.7, 42.7], [4, 39.4, 40.4, 41.6, 42.9, 43.9], [6, 41.0, 42.0, 43.3, 44.6, 45.6],
    [9, 42.6, 43.7, 45.0, 46.3, 47.4], [12, 43.6, 44.7, 46.1, 47.4, 48.5], [18, 44.9, 46.0, 47.4, 48.8, 49.9],
    [24, 45.7, 46.9, 48.3, 49.7, 50.9], [36, 46.8, 48.0, 49.5, 51.0, 52.2]
  ];
  const WHO_HEAD_GIRLS = [
    [0, 31.7, 32.7, 33.9, 35.1, 36.1], [1, 34.3, 35.3, 36.5, 37.7, 38.8], [2, 36.0, 37.0, 38.3, 39.5, 40.5],
    [3, 37.2, 38.2, 39.5, 40.8, 41.9], [4, 38.2, 39.3, 40.6, 41.9, 43.0], [6, 39.8, 40.9, 42.2, 43.5, 44.6],
    [9, 41.4, 42.5, 43.8, 45.2, 46.3], [12, 42.4, 43.5, 44.9, 46.3, 47.4], [18, 43.8, 44.9, 46.2, 47.7, 48.8],
    [24, 44.6, 45.8, 47.2, 48.6, 49.8], [36, 45.8, 47.0, 48.5, 50.0, 51.2]
  ];

  function interpTable(table, month) {
    if (month == null || month < 0) return null;
    const maxM = table[table.length - 1][0];
    if (month > maxM) month = maxM;
    let lo = table[0], hi = table[table.length - 1];
    for (let i = 0; i < table.length - 1; i++) {
      if (month >= table[i][0] && month <= table[i + 1][0]) {
        lo = table[i]; hi = table[i + 1];
        break;
      }
    }
    const span = hi[0] - lo[0] || 1;
    const t = (month - lo[0]) / span;
    return {
      p3: lo[1] + (hi[1] - lo[1]) * t,
      p15: lo[2] + (hi[2] - lo[2]) * t,
      p50: lo[3] + (hi[3] - lo[3]) * t,
      p85: lo[4] + (hi[4] - lo[4]) * t,
      p97: lo[5] + (hi[5] - lo[5]) * t
    };
  }

  function estimatePercentile(value, band) {
    if (value == null || !band) return null;
    const v = Number(value);
    if (isNaN(v)) return null;
    if (v <= band.p3) return 3;
    if (v <= band.p15) return Math.round(3 + 12 * (v - band.p3) / (band.p15 - band.p3 || 1));
    if (v <= band.p50) return Math.round(15 + 35 * (v - band.p15) / (band.p50 - band.p15 || 1));
    if (v <= band.p85) return Math.round(50 + 35 * (v - band.p50) / (band.p85 - band.p50 || 1));
    if (v <= band.p97) return Math.round(85 + 12 * (v - band.p85) / (band.p97 - band.p85 || 1));
    return 97;
  }

  function growthPercentiles(mem, weightKg, heightCm, onDate, headCm) {
    const months = ageInMonths(mem, onDate);
    if (months == null) return null;
    const sex = (mem.sex || mem.gender || "").toString().toLowerCase();
    const isGirl = sex === "f" || sex === "female" || sex === "girl" || sex === "女";
    const wTable = isGirl ? WHO_WEIGHT_GIRLS : WHO_WEIGHT_BOYS;
    const hTable = isGirl ? WHO_HEIGHT_GIRLS : WHO_HEIGHT_BOYS;
    const hcTable = isGirl ? WHO_HEAD_GIRLS : WHO_HEAD_BOYS;
    const wBand = interpTable(wTable, months);
    const hBand = interpTable(hTable, months);
    const hcBand = months <= 36 ? interpTable(hcTable, months) : null;
    return {
      months,
      weightPct: estimatePercentile(weightKg, wBand),
      heightPct: estimatePercentile(heightCm, hBand),
      headPct: estimatePercentile(headCm, hcBand),
      weightBand: wBand,
      heightBand: hBand,
      headBand: hcBand,
      note: "Approximate reference curves for personal charting only — not a clinical assessment."
    };
  }

  // ─── Default vaccine schedule (personal template, not medical advice) ──────
  const DEFAULT_VACCINE_TEMPLATES = [
    { key: "bcg", nameEn: "BCG", nameZh: "卡介苗", typicalAgeMonths: 0 },
    { key: "hep_b_1", nameEn: "Hepatitis B (1st)", nameZh: "乙型肝炎（第1劑）", typicalAgeMonths: 0 },
    { key: "hep_b_2", nameEn: "Hepatitis B (2nd)", nameZh: "乙型肝炎（第2劑）", typicalAgeMonths: 1 },
    { key: "dtap_1", nameEn: "DTaP / DTP (1st)", nameZh: "白喉破傷風百日咳（第1劑）", typicalAgeMonths: 2 },
    { key: "polio_1", nameEn: "Polio (1st)", nameZh: "小兒麻痺（第1劑）", typicalAgeMonths: 2 },
    { key: "hib_1", nameEn: "Hib (1st)", nameZh: "B型嗜血桿菌（第1劑）", typicalAgeMonths: 2 },
    { key: "pcv_1", nameEn: "Pneumococcal (1st)", nameZh: "肺炎球菌（第1劑）", typicalAgeMonths: 2 },
    { key: "rotavirus_1", nameEn: "Rotavirus (1st)", nameZh: "輪狀病毒（第1劑）", typicalAgeMonths: 2 },
    { key: "dtap_2", nameEn: "DTaP / DTP (2nd)", nameZh: "白喉破傷風百日咳（第2劑）", typicalAgeMonths: 4 },
    { key: "polio_2", nameEn: "Polio (2nd)", nameZh: "小兒麻痺（第2劑）", typicalAgeMonths: 4 },
    { key: "mmr_1", nameEn: "MMR (1st)", nameZh: "麻疹腮腺炎德國麻疹（第1劑）", typicalAgeMonths: 12 },
    { key: "varicella_1", nameEn: "Varicella (1st)", nameZh: "水痘（第1劑）", typicalAgeMonths: 12 },
    { key: "hep_a_1", nameEn: "Hepatitis A (1st)", nameZh: "甲型肝炎（第1劑）", typicalAgeMonths: 12 },
    { key: "mmr_2", nameEn: "MMR (2nd)", nameZh: "麻疹腮腺炎德國麻疹（第2劑）", typicalAgeMonths: 48 },
    { key: "flu", nameEn: "Seasonal influenza", nameZh: "季節性流感", typicalAgeMonths: null },
    { key: "covid", nameEn: "COVID-19", nameZh: "新冠病毒", typicalAgeMonths: null },
    { key: "other", nameEn: "Other / custom", nameZh: "其他／自訂", typicalAgeMonths: null }
  ];

  // ─── Sleep analytics ───────────────────────────────────────────────────────
  function getSleepMinutes(ev) {
    if (!ev || !ev.sleepStart || !ev.sleepEnd) return 0;
    const a = new Date(ev.sleepStart).getTime();
    const b = new Date(ev.sleepEnd).getTime();
    if (isNaN(a) || isNaN(b) || b <= a) return 0;
    return Math.round((b - a) / 60000);
  }

  function sleepDayKey(ev) {
    if (!ev) return "";
    if (ev.sleepStart) {
      try { return new Date(ev.sleepStart).toISOString().slice(0, 10); } catch (_) {}
    }
    if (ev.at) {
      try { return new Date(ev.at).toISOString().slice(0, 10); } catch (_) {}
    }
    return "";
  }

  function buildSleepAnalytics(events, memberId, daysBack) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (daysBack || 14));
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const sleeps = (events || []).filter((e) => e && e.type === "sleep" && e.memberId === memberId);
    const byDay = {};
    sleeps.forEach((e) => {
      const day = sleepDayKey(e);
      if (!day || day < cutoffStr) return;
      if (!byDay[day]) byDay[day] = { day, totalMin: 0, sessions: 0, nightMin: 0, napMin: 0 };
      const mins = getSleepMinutes(e);
      byDay[day].totalMin += mins;
      byDay[day].sessions += 1;
      // heuristic night vs nap
      let startH = 12;
      try { startH = new Date(e.sleepStart).getHours(); } catch (_) {}
      if (mins >= 90 || startH >= 20 || startH <= 5) byDay[day].nightMin += mins;
      else byDay[day].napMin += mins;
    });
    const series = Object.keys(byDay).sort().map((k) => byDay[k]);
    const totals = series.map((d) => d.totalMin);
    const avg = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
    const max = totals.length ? Math.max(...totals) : 0;
    const min = totals.length ? Math.min(...totals) : 0;
    return { series, avg, max, min, daysLogged: series.length };
  }

  // ─── Mood templates ────────────────────────────────────────────────────────
  const MOOD_TAGS = [
    { id: "happy", emoji: "😊", en: "Happy", zh: "開心" },
    { id: "calm", emoji: "😌", en: "Calm", zh: "平靜" },
    { id: "tired", emoji: "😴", en: "Tired", zh: "疲倦" },
    { id: "fussy", emoji: "😣", en: "Fussy", zh: "煩躁" },
    { id: "irritable", emoji: "😠", en: "Irritable", zh: "易怒" },
    { id: "anxious", emoji: "😟", en: "Anxious", zh: "焦慮" },
    { id: "sad", emoji: "😢", en: "Sad", zh: "難過" },
    { id: "energetic", emoji: "⚡", en: "Energetic", zh: "精力充沛" },
    { id: "clingy", emoji: "🤗", en: "Clingy", zh: "黏人" },
    { id: "playful", emoji: "🎈", en: "Playful", zh: "愛玩" }
  ];

  // ─── Local notifications (foreground + scheduled while app is open) ────────
  const notifTimers = {};

  async function ensureNotificationPermission() {
    if (!("Notification" in global)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    try {
      const p = await Notification.requestPermission();
      return p;
    } catch (_) {
      return "error";
    }
  }

  function showLocalNotification(title, body, tag) {
    if (!("Notification" in global) || Notification.permission !== "granted") return false;
    try {
      const n = new Notification(title, {
        body: body || "",
        tag: tag || "famcare",
        icon: "./icon/icon-192.png",
        badge: "./icon/favicon-32.png",
        silent: false
      });
      n.onclick = () => {
        try { global.focus(); } catch (_) {}
        n.close();
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  function scheduleLocalReminder(id, whenMs, title, body) {
    clearLocalReminder(id);
    const delay = whenMs - Date.now();
    if (delay <= 0) {
      showLocalNotification(title, body, id);
      return;
    }
    // Cap at ~24h to avoid huge timers; re-schedule on next open if needed
    if (delay > 24 * 3600 * 1000) return;
    notifTimers[id] = setTimeout(() => {
      showLocalNotification(title, body, id);
      delete notifTimers[id];
    }, delay);
  }

  function clearLocalReminder(id) {
    if (notifTimers[id]) {
      clearTimeout(notifTimers[id]);
      delete notifTimers[id];
    }
  }

  function clearAllLocalReminders() {
    Object.keys(notifTimers).forEach(clearLocalReminder);
  }

  /** Schedule medicine dose reminders for the rest of today (while app is open). */
  function refreshMedicineReminders(medicines, lang) {
    clearAllLocalReminders();
    if (!Array.isArray(medicines)) return;
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    medicines.forEach((med) => {
      if (!med || med.archived) return;
      const times = (med.times || med.doseTimes || []).map(String);
      times.forEach((tm) => {
        const parts = tm.split(":").map((n) => parseInt(n, 10));
        if (parts.length < 2 || isNaN(parts[0])) return;
        const when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parts[0], parts[1] || 0, 0);
        if (when.getTime() <= now.getTime()) return;
        const id = "med_" + (med.id || "x") + "_" + tm;
        const title = lang === "zh" ? "用藥提醒" : "Medicine reminder";
        const body = (med.name || med.medicineName || (lang === "zh" ? "藥物" : "Medication")) + " · " + tm;
        scheduleLocalReminder(id, when.getTime(), title, body);
      });
    });
  }

  // ─── UI: Growth percentile card ────────────────────────────────────────────
  function GrowthPercentileCard({ member, events, lang }) {
    const growths = (events || [])
      .filter((e) => e && e.type === "growth" && e.memberId === member.id)
      .sort((a, b) => new Date(b.at || b.timestamp || 0) - new Date(a.at || a.timestamp || 0));
    const latest = growths[0];
    if (!latest) {
      return React.createElement("div", { className: "rounded-2xl border border-[#E7F2EC] bg-[#FDFEFA] p-4 text-sm text-slate-500" },
        lang === "zh" ? "尚無生長記錄。在兒童照護中記錄體重／身高後，此處會顯示參考百分位（僅供個人參考）。"
          : "No growth logs yet. After you log weight/height in Childcare, approximate reference percentiles appear here (personal charting only)."
      );
    }
    const onDate = latest.at || latest.timestamp;
    const pct = growthPercentiles(member, latest.weightKg, latest.heightCm, onDate);
    if (!pct) {
      return React.createElement("div", { className: "rounded-2xl border border-[#E7F2EC] bg-[#FDFEFA] p-4 text-sm text-slate-500" },
        lang === "zh" ? "請在成員資料填寫出生日期與性別，以估算參考百分位。"
          : "Add date of birth and sex on the member profile to estimate reference percentiles."
      );
    }
    const row = (label, value, p) => React.createElement("div", { className: "flex items-center justify-between py-1.5 border-b border-[#E7F2EC] last:border-0" },
      React.createElement("span", { className: "text-slate-600 text-sm" }, label),
      React.createElement("span", { className: "font-semibold text-[#3B3146] text-sm" },
        value != null && value !== "" ? String(value) : "—",
        p != null ? React.createElement("span", { className: "ml-2 text-xs font-medium text-[#7E6896]" }, "~P" + p) : null
      )
    );
    return React.createElement("div", { className: "rounded-2xl border border-[#D5C6E0] bg-white p-4 shadow-sm space-y-2" },
      React.createElement("div", { className: "flex items-center justify-between" },
        React.createElement("h3", { className: "text-sm font-semibold text-[#3B3146]" },
          lang === "zh" ? "生長參考百分位" : "Growth reference percentiles"
        ),
        React.createElement("span", { className: "text-[10px] text-slate-400" },
          pct.months + (lang === "zh" ? " 個月" : " mo")
        )
      ),
      row(lang === "zh" ? "體重" : "Weight", latest.weightKg != null ? latest.weightKg + " kg" : null, pct.weightPct),
      row(lang === "zh" ? "身高" : "Height", latest.heightCm != null ? latest.heightCm + " cm" : null, pct.heightPct),
      React.createElement("p", { className: "text-[10px] text-slate-400 leading-relaxed pt-1" },
        lang === "zh"
          ? "約略參考曲線，僅供個人圖表用途，非臨床評估。請與醫護人員一併參考正式生長曲線。"
          : pct.note
      )
    );
  }

  // ─── UI: Sleep analytics chart ─────────────────────────────────────────────
  function SleepAnalyticsChart({ events, memberId, lang, daysBack }) {
    const data = buildSleepAnalytics(events, memberId, daysBack || 14);
    if (!data.series.length) {
      return React.createElement("div", { className: "rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-sm text-slate-500" },
        lang === "zh" ? "近兩週尚無睡眠記錄。" : "No sleep logs in the selected period."
      );
    }
    const maxBar = Math.max(data.max, 60);
    const fmt = (mins) => {
      if (!mins) return "0m";
      const h = Math.floor(mins / 60), m = mins % 60;
      return h ? h + "h" + (m ? " " + m + "m" : "") : m + "m";
    };
    return React.createElement("div", { className: "rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm space-y-3" },
      React.createElement("div", { className: "flex items-center justify-between gap-2" },
        React.createElement("h3", { className: "text-sm font-semibold text-[#3B3146]" },
          lang === "zh" ? "睡眠趨勢" : "Sleep trends"
        ),
        React.createElement("span", { className: "text-[11px] text-slate-500" },
          (lang === "zh" ? "日均 " : "Avg ") + fmt(data.avg)
        )
      ),
      React.createElement("div", { className: "flex items-end gap-1 h-28" },
        data.series.map((d) => {
          const h = Math.max(4, Math.round((d.totalMin / maxBar) * 100));
          return React.createElement("div", {
            key: d.day,
            className: "flex-1 flex flex-col items-center justify-end h-full gap-1",
            title: d.day + " · " + fmt(d.totalMin)
          },
            React.createElement("div", {
              className: "w-full rounded-t-md bg-indigo-400/80 hover:bg-indigo-500 transition",
              style: { height: h + "%" }
            }),
            React.createElement("span", { className: "text-[9px] text-slate-400 truncate w-full text-center" },
              d.day.slice(8)
            )
          );
        })
      ),
      React.createElement("div", { className: "grid grid-cols-3 gap-2 text-center text-[11px]" },
        React.createElement("div", { className: "rounded-xl bg-indigo-50 p-2" },
          React.createElement("div", { className: "text-slate-400" }, lang === "zh" ? "平均" : "Avg"),
          React.createElement("div", { className: "font-semibold text-indigo-800" }, fmt(data.avg))
        ),
        React.createElement("div", { className: "rounded-xl bg-indigo-50 p-2" },
          React.createElement("div", { className: "text-slate-400" }, lang === "zh" ? "最高" : "Max"),
          React.createElement("div", { className: "font-semibold text-indigo-800" }, fmt(data.max))
        ),
        React.createElement("div", { className: "rounded-xl bg-indigo-50 p-2" },
          React.createElement("div", { className: "text-slate-400" }, lang === "zh" ? "有記錄天數" : "Days logged"),
          React.createElement("div", { className: "font-semibold text-indigo-800" }, data.daysLogged)
        )
      )
    );
  }

  // ─── UI: Mood / behaviour quick log ───────────────────────────────────────
  function MoodQuickLog({ member, moods, onSave, onDelete, lang }) {
    const [open, setOpen] = React.useState(false);
    const [selected, setSelected] = React.useState([]);
    const [note, setNote] = React.useState("");
    const today = (typeof getLocalDateString === "function" ? getLocalDateString() : new Date().toISOString().slice(0, 10));
    const todayMoods = (moods || []).filter((m) => m.memberId === member.id && String(m.at || "").slice(0, 10) === today)
      .filter((m) => (m.tags && m.tags.length) || (m.note && String(m.note).trim()))
      .sort((a, b) => new Date(b.at) - new Date(a.at));

    const toggle = (id) => {
      setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    };

    const save = () => {
      if (!selected.length && !note.trim()) return;
      onSave && onSave({
        id: uid("mood"),
        memberId: member.id,
        at: new Date().toISOString(),
        tags: selected.slice(),
        note: note.trim(),
        type: "mood"
      });
      setSelected([]);
      setNote("");
      setOpen(false);
    };

    const tagLabel = (id) => {
      const t = MOOD_TAGS.find((x) => x.id === id);
      if (!t) return id;
      return (lang === "zh" ? t.zh : t.en);
    };

    return React.createElement("div", { className: "rounded-2xl border border-[#E4D8EE] bg-white p-4 shadow-sm space-y-3" },
      React.createElement("div", { className: "flex items-center justify-between" },
        React.createElement("h3", { className: "text-sm font-semibold text-[#3B3146]" },
          lang === "zh" ? "心情／行為速記" : "Mood / behaviour log"
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => setOpen((v) => !v),
          className: "text-xs font-medium px-3 py-1.5 rounded-full bg-[#E9E0F0] text-[#544268] hover:bg-[#D5C6E0]"
        }, open ? (lang === "zh" ? "收起" : "Close") : (lang === "zh" ? "新增" : "Add"))
      ),
      open && React.createElement("div", { className: "space-y-3" },
        React.createElement("div", { className: "flex flex-wrap gap-2" },
          MOOD_TAGS.map((t) => {
            const on = selected.includes(t.id);
            return React.createElement("button", {
              key: t.id,
              type: "button",
              onClick: () => toggle(t.id),
              className: "px-2.5 py-1.5 rounded-full text-xs border transition " +
                (on ? "bg-[#7E6896] text-white border-[#7E6896]" : "bg-[#FAF5EB] text-slate-600 border-[#EDE4D6] hover:border-[#D5C6E0]")
            }, t.emoji + " " + (lang === "zh" ? t.zh : t.en));
          })
        ),
        React.createElement("input", {
          type: "text",
          value: note,
          onChange: (e) => setNote(e.target.value),
          placeholder: lang === "zh" ? "備註（可選）" : "Note (optional)",
          className: "w-full rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
        }),
        React.createElement("button", {
          type: "button",
          onClick: save,
          className: "w-full rounded-xl bg-[#7E6896] text-white text-sm font-medium py-2.5 hover:bg-[#6B5682]"
        }, lang === "zh" ? "儲存" : "Save")
      ),
      todayMoods.length > 0 && React.createElement("div", { className: "space-y-1.5 pt-1" },
        React.createElement("p", { className: "text-[11px] text-slate-400" }, lang === "zh" ? "今日" : "Today"),
        todayMoods.map((m) => React.createElement("div", {
          key: m.id,
          className: "flex items-start justify-between gap-2 rounded-xl bg-[#F9F5FC] px-3 py-2 text-sm"
        },
          React.createElement("div", { className: "min-w-0" },
            React.createElement("div", { className: "flex flex-wrap gap-1" },
              (m.tags || []).map((tid) => {
                const t = MOOD_TAGS.find((x) => x.id === tid);
                return React.createElement("span", { key: tid, className: "text-xs" }, t ? t.emoji + " " + tagLabel(tid) : tid);
              })
            ),
            m.note ? React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, m.note) : null
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => onDelete && onDelete(m.id),
            className: "text-slate-300 hover:text-sakura-500 text-xs shrink-0"
          }, "✕")
        ))
      )
    );
  }

  // ─── UI: Vaccination log ───────────────────────────────────────────────────
  function VaccinationLog({ member, vaccines, onSave, onDelete, lang }) {
    const [open, setOpen] = React.useState(false);
    const [name, setName] = React.useState("");
    const [templateKey, setTemplateKey] = React.useState("");
    const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
    const [dose, setDose] = React.useState("");
    const [notes, setNotes] = React.useState("");
    const [nextDue, setNextDue] = React.useState("");

    const list = (vaccines || [])
      .filter((v) => v.memberId === member.id)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const applyTemplate = (key) => {
      setTemplateKey(key);
      const t = DEFAULT_VACCINE_TEMPLATES.find((x) => x.key === key);
      if (t) setName(lang === "zh" ? t.nameZh : t.nameEn);
    };

    const save = () => {
      if (!name.trim() || !date) return;
      onSave && onSave({
        id: uid("vax"),
        memberId: member.id,
        name: name.trim(),
        templateKey: templateKey || "other",
        date,
        dose: dose.trim(),
        notes: notes.trim(),
        nextDue: nextDue || "",
        at: new Date().toISOString()
      });
      setName(""); setTemplateKey(""); setDose(""); setNotes(""); setNextDue("");
      setDate(new Date().toISOString().slice(0, 10));
      setOpen(false);
    };

    return React.createElement("div", { className: "rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3" },
      React.createElement("div", { className: "flex items-center justify-between" },
        React.createElement("h3", { className: "text-sm font-semibold text-[#3B3146]" },
          lang === "zh" ? "疫苗接種記錄" : "Vaccination log"
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => setOpen((v) => !v),
          className: "text-xs font-medium px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
        }, open ? (lang === "zh" ? "收起" : "Close") : (lang === "zh" ? "新增" : "Add"))
      ),
      React.createElement("p", { className: "text-[10px] text-slate-400 leading-relaxed" },
        lang === "zh"
          ? "個人記錄用途。接種時程請遵循醫護人員與當地衛生指引。"
          : "Personal record only. Follow your clinician and local schedule for immunisations."
      ),
      open && React.createElement("div", { className: "space-y-2.5 border-t border-emerald-50 pt-3" },
        React.createElement("select", {
          value: templateKey,
          onChange: (e) => applyTemplate(e.target.value),
          className: "w-full rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
        },
          React.createElement("option", { value: "" }, lang === "zh" ? "選擇範本（可選）" : "Template (optional)"),
          DEFAULT_VACCINE_TEMPLATES.map((t) => React.createElement("option", { key: t.key, value: t.key },
            lang === "zh" ? t.nameZh : t.nameEn
          ))
        ),
        React.createElement("input", {
          type: "text", value: name, onChange: (e) => setName(e.target.value),
          placeholder: lang === "zh" ? "疫苗名稱 *" : "Vaccine name *",
          className: "w-full rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
        }),
        React.createElement("div", { className: "grid grid-cols-2 gap-2" },
          React.createElement("input", {
            type: "date", value: date, onChange: (e) => setDate(e.target.value),
            className: "rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
          }),
          React.createElement("input", {
            type: "text", value: dose, onChange: (e) => setDose(e.target.value),
            placeholder: lang === "zh" ? "劑次（如 第1劑）" : "Dose (e.g. 1st)",
            className: "rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
          })
        ),
        React.createElement("input", {
          type: "date", value: nextDue, onChange: (e) => setNextDue(e.target.value),
          className: "w-full rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]",
          title: lang === "zh" ? "下次預定（可選）" : "Next due (optional)"
        }),
        React.createElement("input", {
          type: "text", value: notes, onChange: (e) => setNotes(e.target.value),
          placeholder: lang === "zh" ? "備註／診所（可選）" : "Notes / clinic (optional)",
          className: "w-full rounded-xl border border-[#E7F2EC] px-3 py-2 text-sm bg-[#FDFEFA]"
        }),
        React.createElement("button", {
          type: "button", onClick: save,
          className: "w-full rounded-xl bg-emerald-600 text-white text-sm font-medium py-2.5 hover:bg-emerald-700"
        }, lang === "zh" ? "儲存記錄" : "Save record")
      ),
      list.length === 0
        ? React.createElement("p", { className: "text-sm text-slate-400" }, lang === "zh" ? "尚無疫苗記錄。" : "No vaccination records yet.")
        : React.createElement("div", { className: "space-y-2" },
          list.map((v) => React.createElement("div", {
            key: v.id,
            className: "flex items-start justify-between gap-2 rounded-xl bg-emerald-50/60 border border-emerald-100 px-3 py-2.5"
          },
            React.createElement("div", { className: "min-w-0" },
              React.createElement("p", { className: "text-sm font-medium text-slate-800" }, v.name),
              React.createElement("p", { className: "text-[11px] text-slate-500 mt-0.5" },
                v.date + (v.dose ? " · " + v.dose : "") + (v.nextDue ? (lang === "zh" ? " · 下次 " : " · next ") + v.nextDue : "")
              ),
              v.notes ? React.createElement("p", { className: "text-[11px] text-slate-400 mt-0.5" }, v.notes) : null
            ),
            React.createElement("button", {
              type: "button",
              onClick: () => onDelete && onDelete(v.id),
              className: "text-slate-300 hover:text-sakura-500 text-xs shrink-0"
            }, "✕")
          ))
        )
    );
  }

  // ─── UI: Notification settings panel ───────────────────────────────────────
  function isStandaloneDisplay() {
    try {
      return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    } catch (_) {
      return false;
    }
  }

  function isLikelyIOS() {
    try {
      const ua = navigator.userAgent || "";
      return /iPhone|iPad|iPod/i.test(ua);
    } catch (_) {
      return false;
    }
  }

  function permissionStatusLabel(perm, lang, opts) {
    const zh = lang === "zh";
    const standalone = opts && opts.standalone;
    const ios = opts && opts.ios;
    if (ios && !standalone && perm !== "granted") {
      return zh ? "請先安裝到主畫面後再啟用通知" : "Install to Home Screen to enable notifications";
    }
    if (perm === "granted") return zh ? "已開啟" : "On";
    if (perm === "denied") return zh ? "已拒絕（請到系統設定更改）" : "Denied (change in system settings)";
    if (perm === "default" || perm === "prompt") return zh ? "未授權" : "Not authorised";
    return zh ? "未設定" : "Not set";
  }

  /**
   * Step 9/10: explanation sheet before Notification.requestPermission (user gesture only).
   */
  function NotificationPanel({ medicines, lang, enabled, onToggle, onRequestInstall }) {
    const [perm, setPerm] = React.useState(
      ("Notification" in global) ? Notification.permission : "unsupported"
    );
    const [sheetOpen, setSheetOpen] = React.useState(false);

    React.useEffect(() => {
      if (!("Notification" in global)) return;
      const sync = () => setPerm(Notification.permission);
      sync();
      document.addEventListener("visibilitychange", sync);
      return () => document.removeEventListener("visibilitychange", sync);
    }, []);

    const zh = lang === "zh";
    const standalone = isStandaloneDisplay();
    const needsInstallForIOS = isLikelyIOS() && !standalone && perm !== "granted";

    const openExplainSheet = () => {
      // Do not auto-reprompt after explicit denial
      if (perm === "denied") return;
      setSheetOpen(true);
    };

    const confirmEnable = async () => {
      setSheetOpen(false);
      if (needsInstallForIOS) {
        if (typeof onRequestInstall === "function") onRequestInstall();
        return;
      }
      const p = await ensureNotificationPermission();
      setPerm(p);
      if (p === "granted") {
        onToggle && onToggle(true);
        refreshMedicineReminders(medicines, lang);
        showLocalNotification(
          zh ? "通知已開啟" : "Notifications enabled",
          zh ? "應用程式開啟時可提醒今日用藥時段。" : "While the app is open, today’s medicine times can alert you."
        );
      }
    };

    return React.createElement("div", { className: "rounded-xl border border-[#D5C6E0]/80 bg-[#FFFDF8] p-3.5 space-y-3" },
      React.createElement("h3", { className: "text-sm font-semibold text-[#3B3146]" },
        zh ? "本機通知" : "Local notifications"
      ),
      React.createElement("p", { className: "text-[11px] text-slate-500 leading-relaxed" },
        zh
          ? "在應用程式開啟時，可於預定用藥時間顯示本機提醒。此離線應用不提供背景推播伺服器。"
          : "While the app is open, local alerts can fire at scheduled medicine times. This offline app does not use a push server."
      ),
      React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
        React.createElement("span", {
          className: "text-xs font-semibold px-2.5 py-1 rounded-full border " +
            (perm === "granted" ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
              perm === "denied" ? "bg-slate-100 text-slate-600 border-slate-200" :
              "bg-[#F6EFE2] text-[#2C241E] border-[#EADBC6]")
        }, (zh ? "狀態：" : "Status: ") + permissionStatusLabel(perm, lang, { standalone: isStandaloneDisplay(), ios: isLikelyIOS() })),
        perm === "denied" && React.createElement("p", { className: "text-[11px] text-slate-500 w-full leading-relaxed" },
          zh
            ? "請到系統「設定 → 通知」或瀏覽器網站設定，允許 FamCare 通知。"
            : "Open system Settings → Notifications (or site settings) and allow FamCare."
        ),
        perm !== "granted" && perm !== "unsupported" && perm !== "denied" && React.createElement("button", {
          type: "button", onClick: openExplainSheet,
          className: "fc-large-action text-xs font-bold px-3 py-2 rounded-xl bg-[#C89B6E] text-white"
        }, zh ? "設定提醒" : "Set up reminders"),
        perm === "granted" && React.createElement("button", {
          type: "button",
          onClick: () => {
            const next = !enabled;
            onToggle && onToggle(next);
            if (next) refreshMedicineReminders(medicines, lang);
            else clearAllLocalReminders();
          },
          className: "text-xs font-bold px-3 py-2 rounded-xl min-h-[44px] " +
            (enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600")
        }, enabled ? (zh ? "提醒：開" : "Reminders: On") : (zh ? "提醒：關" : "Reminders: Off"))
      ),
      sheetOpen && React.createElement("div", {
        className: "fixed inset-0 z-[9100] flex items-end sm:items-center justify-center bg-slate-950/45 p-0 sm:p-4",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": zh ? "開啟通知說明" : "Notification explanation",
        onClick: () => setSheetOpen(false)
      },
        React.createElement("div", {
          className: "w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#FDF8F2] border border-[#EADBC6] p-5 space-y-3 shadow-xl",
          onClick: (e) => e.stopPropagation()
        },
          React.createElement("h4", { className: "text-base font-extrabold text-[#2C241E]" },
            needsInstallForIOS
              ? (zh ? "請先安裝到主畫面" : "Install to home screen first")
              : (zh ? "開啟用藥提醒？" : "Turn on medicine reminders?")
          ),
          React.createElement("p", { className: "text-sm text-slate-600 leading-relaxed" },
            needsInstallForIOS
              ? (zh
                ? "請先安裝 FamCare 到主屏幕，先可以開啟通知。iOS 通常要加到主畫面後，先能穩定使用通知。"
                : "Please install FamCare on your home screen before enabling notifications. On iOS, notifications work more reliably after Add to Home Screen.")
              : (zh
                ? "我們會喺預定用藥時間，於本機顯示提醒（應用程式開啟時）。唔會上載你的健康資料。你可以隨時喺設定關閉。"
                : "We show local reminders at scheduled medicine times while the app is open. Health data is not uploaded. You can turn this off anytime in Settings.")
          ),
          React.createElement("div", { className: "flex flex-wrap gap-2 pt-1" },
            React.createElement("button", {
              type: "button",
              className: "fc-large-action bg-[#C89B6E] text-white flex-1",
              onClick: confirmEnable
            }, needsInstallForIOS ? (zh ? "安裝" : "Install") : (zh ? "開啟通知" : "Enable notifications")),
            React.createElement("button", {
              type: "button",
              className: "fc-large-action bg-white border border-slate-200 text-slate-700 flex-1",
              onClick: () => setSheetOpen(false)
            }, zh ? "唔使住" : "Not now")
          )
        )
      )
    );
  }

  function downloadDoseIcs(med, lang) {
    if (!med || !med.name) return false;
    const times = Array.isArray(med.doseTimes) && med.doseTimes.length ? med.doseTimes : ["09:00"];
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const y = now.getFullYear(), m = pad(now.getMonth() + 1), d = pad(now.getDate());
    const count = Math.max(1, Math.min(30, parseInt(med.durationDays, 10) || 7));
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//FamCare//Offline Reminder//EN"
    ];
    times.forEach((tm, idx) => {
      const parts = String(tm).split(":");
      const hh = pad(parseInt(parts[0], 10) || 9);
      const mm = pad(parseInt(parts[1], 10) || 0);
      const dtStart = `${y}${m}${d}T${hh}${mm}00`;
      const summary = `${med.name}${med.dosage ? " (" + med.dosage + ")" : ""}`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:famcare-${med.id || "med"}-${idx}-${Date.now()}@famcare.local`,
        `DTSTART:${dtStart}`,
        "DURATION:PT15M",
        `RRULE:FREQ=DAILY;COUNT=${count}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${lang === "zh" ? "FamCare 用藥提醒" : "FamCare medicine reminder"}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${summary}`,
        "END:VALARM",
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${String(med.name).replace(/[^a-zA-Z0-9_-]+/g, "_")}-reminder.ics`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (_) {}
    }, 1000);
    return true;
  }

  // Export API
  global.FamCareExtra = {
    uid,
    ageInMonths,
    growthPercentiles,
    DEFAULT_VACCINE_TEMPLATES,
    buildSleepAnalytics,
    getSleepMinutes,
    MOOD_TAGS,
    ensureNotificationPermission,
    showLocalNotification,
    scheduleLocalReminder,
    clearLocalReminder,
    clearAllLocalReminders,
    refreshMedicineReminders,
    downloadDoseIcs,
    GrowthPercentileCard,
    SleepAnalyticsChart,
    MoodQuickLog,
    VaccinationLog,
    NotificationPanel,
    permissionStatusLabel,
    isStandaloneDisplay,
    isLikelyIOS
  };
})(typeof window !== "undefined" ? window : globalThis);
