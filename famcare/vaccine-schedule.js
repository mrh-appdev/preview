/**
 * FamCare vaccine due dates from DOB (simplified HK childhood schedule skeleton).
 * Status: due | overdue | done — always pair with icon+label in UI.
 */
(function (global) {
  "use strict";

  /** months after DOB → schedule items (simplified educational template, not official advice) */
  const SCHEDULE_TEMPLATE = [
    { id: "bcg", months: 0, zh: "卡介苗 (BCG)", en: "BCG" },
    { id: "hepb_1", months: 0, zh: "乙型肝炎 (第1劑)", en: "Hepatitis B (1st)" },
    { id: "hepb_2", months: 1, zh: "乙型肝炎 (第2劑)", en: "Hepatitis B (2nd)" },
    { id: "dtap_1", months: 2, zh: "白喉破傷風百日咳 (第1劑)", en: "DTaP (1st)" },
    { id: "dtap_2", months: 4, zh: "白喉破傷風百日咳 (第2劑)", en: "DTaP (2nd)" },
    { id: "dtap_3", months: 6, zh: "白喉破傷風百日咳 (第3劑)", en: "DTaP (3rd)" },
    { id: "mmr_1", months: 12, zh: "麻疹腮腺炎德國麻疹 (第1劑)", en: "MMR (1st)" },
    { id: "var_1", months: 12, zh: "水痘 (第1劑)", en: "Varicella (1st)" },
    { id: "mmr_2", months: 18, zh: "麻疹腮腺炎德國麻疹 (第2劑)", en: "MMR (2nd)" }
  ];

  function parseDob(dob) {
    if (!dob) return null;
    const s = String(dob).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (isNaN(dt.getTime())) return null;
    return dt;
  }

  function addMonths(date, months) {
    const d = new Date(date.getTime());
    d.setMonth(d.getMonth() + months);
    return d;
  }

  function ymd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /**
   * @param {string} dob YYYY-MM-DD
   * @param {Array<{id,vaccineId,date,status}>} recorded vaccines from store
   * @param {Date} [now]
   */
  function buildSchedule(dob, recorded, now) {
    const birth = parseDob(dob);
    if (!birth) return [];
    const today = startOfDay(now || new Date());
    const byKey = {};
    (recorded || []).forEach((r) => {
      if (!r) return;
      const keys = [r.scheduleId, r.vaccineKey, r.vaccineId, r.templateKey, r.id].filter(Boolean);
      keys.forEach((key) => { byKey[key] = r; });
    });

    return SCHEDULE_TEMPLATE.map((item) => {
      const dueDate = addMonths(birth, item.months);
      const dueStr = ymd(dueDate);
      const rec = byKey[item.id];
      let status = "due";
      if (rec && (rec.status === "done" || rec.date || rec.givenAt || rec.completedAt)) {
        status = "done";
      } else if (startOfDay(dueDate) < today) {
        status = "overdue";
      } else {
        status = "due";
      }
      return {
        id: item.id,
        vaccineKey: item.id,
        nameZh: item.zh,
        nameEn: item.en,
        dueDate: dueStr,
        status,
        recordedAt: rec && (rec.date || rec.givenAt || rec.completedAt) || null,
        completedAt: rec && (rec.completedAt || rec.date || rec.givenAt) || null,
        recordId: rec && rec.id || null
      };
    });
  }

  function statusMeta(status, lang) {
    const zh = lang === "zh";
    if (status === "done") {
      return { status, label: zh ? "已完成" : "Done", icon: "CheckCircle2", badgeClass: "is-done" };
    }
    if (status === "overdue") {
      return { status, label: zh ? "已過期" : "Overdue", icon: "AlertTriangle", badgeClass: "is-overdue" };
    }
    return { status, label: zh ? "到期" : "Due", icon: "Clock", badgeClass: "is-due-now" };
  }


  /**
   * MemberDetail vaccine schedule panel — DOB-driven, mark done, status icon+label.
   */
  function VaccineSchedulePanel({ member, vaccines, onMarkDone, onUndoDone, lang, Icon }) {
    const React = global.React;
    if (!React || !member) return null;
    const h = React.createElement;
    const zh = lang === "zh";
    const dob = member.dob || member.dateOfBirth || "";
    const IconEl = Icon || global.Icon;
    const memberVax = (vaccines || []).filter((v) => v && v.memberId === member.id);
    const rows = buildSchedule(dob, memberVax);

    if (!parseDob(dob)) {
      return h("div", { className: "neo-card p-4 mt-4 space-y-2", id: "member-vaccine-section" },
        h("h3", { className: "text-sm font-extrabold text-[#2C241E]" }, zh ? "疫苗時間表" : "Vaccine schedule"),
        h("p", { className: "text-xs text-slate-500 leading-relaxed" },
          zh ? "請喺成員資料填寫出生日期（年-月-日），先可以自動計算到期日。此時間表僅供個人記錄參考，唔係醫療建議。"
            : "Add a date of birth on the member profile to auto-calculate due dates. For personal logging only — not medical advice.")
      );
    }

    const nextOpen = rows.find((r) => r.status !== "done");

    return h("div", { className: "neo-card p-4 mt-4 space-y-3", id: "member-vaccine-section" },
      h("div", { className: "flex items-start justify-between gap-2" },
        h("div", null,
          h("h3", { className: "text-sm font-extrabold text-[#2C241E]" }, zh ? "疫苗時間表" : "Vaccine schedule"),
          h("p", { className: "text-[11px] text-slate-500 mt-0.5" },
            zh ? "根據出生日期自動計算 · 個人記錄用，非醫療建議" : "From date of birth · personal log, not medical advice")
        )
      ),
      nextOpen && h("p", { className: "text-xs font-semibold text-[#2C241E] bg-[#F6EFE2] border border-[#EADBC6] rounded-xl px-3 py-2" },
        (zh ? "下一次：" : "Next: ") + (zh ? nextOpen.nameZh : nextOpen.nameEn) + " · " + nextOpen.dueDate
      ),
      h("ul", { className: "space-y-2 max-h-80 overflow-y-auto" },
        rows.map((row) => {
          const meta = statusMeta(row.status, lang);
          return h("li", {
            key: row.id,
            className: "rounded-xl border border-[#EADBC6] bg-white px-3 py-2.5 flex items-start justify-between gap-2"
          },
            h("div", { className: "min-w-0 flex-1" },
              h("p", { className: "text-sm font-semibold text-[#2C241E]" }, zh ? row.nameZh : row.nameEn),
              h("p", { className: "text-[11px] text-slate-500 mt-0.5" },
                (zh ? "到期 " : "Due ") + row.dueDate +
                (row.completedAt ? (zh ? " · 完成 " : " · done ") + String(row.completedAt).slice(0, 10) : "")
              ),
              h("span", { className: "fc-status-badge " + meta.badgeClass + " mt-1.5" },
                IconEl ? h(IconEl, { name: meta.icon, className: "w-3.5 h-3.5" }) : null,
                h("span", null, meta.label)
              )
            ),
            row.status !== "done"
              ? h("button", {
                  type: "button",
                  className: "fc-large-action shrink-0 bg-[#C89B6E] text-white text-xs min-h-[44px] px-3",
                  onClick: () => onMarkDone && onMarkDone(row)
                }, zh ? "標記完成" : "Mark done")
              : h("button", {
                  type: "button",
                  className: "shrink-0 min-h-[44px] px-2 text-[11px] font-semibold text-slate-500 underline",
                  onClick: () => onUndoDone && onUndoDone(row)
                }, zh ? "撤銷" : "Undo")
          );
        })
      )
    );
  }

  global.FamCareVaccine = {
    SCHEDULE_TEMPLATE,
    buildSchedule,
    statusMeta,
    parseDob,
    VaccineSchedulePanel
  };

})(typeof window !== "undefined" ? window : globalThis);
