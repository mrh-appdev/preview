/**
 * FamCare Material 3 Dashboard, Calendar Rail & Quick Log Module
 * Standard ES2020 JavaScript + React 18 UMD (zero build required).
 */
(function (global) {
  "use strict";
  const React = global.React;
  const { useState, useMemo, useEffect } = React;
  const h = React.createElement;

  const MOOD_QUICK = [
    { id: "happy", emoji: "😊", en: "Happy", zh: "開心" },
    { id: "calm", emoji: "😌", en: "Calm", zh: "平靜" },
    { id: "tired", emoji: "😴", en: "Tired", zh: "疲倦" },
    { id: "fussy", emoji: "😣", en: "Fussy", zh: "煩躁" },
    { id: "unwell", emoji: "🤒", en: "Unwell", zh: "不適" },
    { id: "anxious", emoji: "😟", en: "Worried", zh: "擔憂" }
  ];

  function greetingText(lang) {
    const hr = new Date().getHours();
    if (lang === "zh") {
      if (hr < 12) return "早安";
      if (hr < 18) return "午安";
      return "晚安";
    }
    if (hr < 12) return "Good morning";
    if (hr < 18) return "Good afternoon";
    return "Good evening";
  }

  function safeStr(v) {
    return v == null ? "" : String(v);
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  /* M3 Circular Progress Indicator (SVG) */
  function M3CircularProgress({ value = 0, size = 44, stroke = 4, trackColor = "rgba(200,155,110,0.22)", fillColor = "#C89B6E", label }) {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, Number(value) || 0));
    const offset = circ - (pct / 100) * circ;
    return h("div", { className: "relative inline-flex items-center justify-center shrink-0", style: { width: size, height: size } },
      h("svg", { width: size, height: size, className: "m3-circular-progress" },
        h("circle", { cx: size / 2, cy: size / 2, r, fill: "none", stroke: trackColor, strokeWidth: stroke }),
        h("circle", {
          cx: size / 2,
          cy: size / 2,
          r,
          fill: "none",
          stroke: fillColor,
          strokeWidth: stroke,
          strokeDasharray: circ,
          strokeDashoffset: offset,
          strokeLinecap: "round",
          style: { transition: "stroke-dashoffset 0.35s cubic-bezier(0.2, 0, 0, 1)" }
        })
      ),
      label != null && h("span", { className: "absolute text-[10px] font-extrabold text-[#2C241E]" }, label)
    );
  }

  /* ------------------------------------------------------------------------
     1. M3CalendarRail — Calendar & Today's Chronological Schedule
        (Displayed on Mobile, Tablet & Desktop)
     ------------------------------------------------------------------------ */
  function M3CalendarRail({
    family = [],
    cases = [],
    medicines = [],
    logs = [],
    babyEvents = [],
    vaccines = [],
    onDoseAction,
    onOpenCase,
    formatTemp,
    mobileCollapsibleCalendar = false,
    lang = "en"
  }) {
    const todayStr = global.getLocalDateString ? global.getLocalDateString() : new Date().toISOString().slice(0, 10);
    const [selectedDay, setSelectedDay] = useState(todayStr);
    const [monthCursor, setMonthCursor] = useState(() => todayStr.slice(0, 7));
    const [isCalOpen, setIsCalOpen] = useState(false);
    const [editingTimeItemId, setEditingTimeItemId] = useState(null);
    const [editTimeVal, setEditTimeVal] = useState("09:00");

    const shiftMonth = (delta) => {
      const [y, m] = monthCursor.split("-").map(Number);
      const d = new Date(y, (m || 1) - 1 + delta, 1);
      setMonthCursor(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
    };

    const shiftDay = (delta) => {
      const d = new Date(selectedDay + "T12:00:00");
      if (isNaN(d.getTime())) return;
      d.setDate(d.getDate() + delta);
      const next = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      setSelectedDay(next);
      setMonthCursor(next.slice(0, 7));
    };

    const eventDaysSet = useMemo(() => {
      const set = new Set();
      (logs || []).forEach((l) => {
        if (l && l.timestamp && global.getLocalDateString) set.add(global.getLocalDateString(l.timestamp));
      });
      (babyEvents || []).forEach((e) => {
        if (e && e.at && global.getLocalDateString) set.add(global.getLocalDateString(e.at));
      });
      (vaccines || []).forEach((v) => {
        if (v && (v.date || v.dueDate)) set.add(String(v.date || v.dueDate).slice(0, 10));
      });
      (cases || []).forEach((c) => {
        (c.visits || []).forEach((v) => {
          if (v && v.date) set.add(String(v.date).slice(0, 10));
        });
      });
      return set;
    }, [logs, babyEvents, vaccines, cases]);

    const calendarCells = useMemo(() => {
      const [y, m] = monthCursor.split("-").map(Number);
      const first = new Date(y, (m || 1) - 1, 1);
      const startDow = (first.getDay() + 6) % 7; // Mon=0
      const daysInMonth = new Date(y, m, 0).getDate();
      const cells = [];
      for (let i = 0; i < startDow; i++) {
        const d = new Date(y, m - 1, 1 - (startDow - i));
        const ds = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        cells.push({ day: d.getDate(), dateStr: ds, outside: true });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const ds = `${y}-${pad2(m)}-${pad2(d)}`;
        cells.push({ day: d, dateStr: ds, outside: false });
      }
      while (cells.length % 7 !== 0) {
        const nextIdx = cells.length - startDow - daysInMonth + 1;
        const d = new Date(y, m, nextIdx);
        const ds = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        cells.push({ day: d.getDate(), dateStr: ds, outside: true });
      }
      return cells;
    }, [monthCursor]);

    const dayTimeline = useMemo(() => {
      const items = [];
      const findMember = (id) => (family || []).find((f) => f.id === id) || null;
      const memberName = (id) => {
        const m = findMember(id);
        return m ? (global.formatMemberDisplay ? global.formatMemberDisplay(m) : (m.name || "")) : "";
      };

      // Scheduled medicines for selectedDay
      (medicines || []).forEach((med) => {
        if (!med || med.archived) return;
        if (global.isMedInactive && global.isMedInactive(med, selectedDay)) return;
        const cs = (cases || []).find((c) => c.id === med.caseId);
        if (cs && cs.status !== "Active") return;
        const mem = findMember(cs ? cs.memberId : med.memberId);
        const memName = mem ? (global.formatMemberDisplay ? global.formatMemberDisplay(mem) : (mem.name || "")) : "";
        if (global.getTodayDoseSlots) {
          global.getTodayDoseSlots(med, selectedDay).forEach((slot) => {
            items.push({
              id: `med-${med.id}-${slot.doseKey}`,
              kind: "med",
              time: slot.time || "09:00",
              title: med.name,
              sub: [med.dosage].filter(Boolean).join(" · "),
              status: slot.status,
              isLate: slot.isLate,
              medId: med.id,
              doseKey: slot.doseKey,
              member: mem,
              memberName: memName
            });
          });
        }
      });

      // Doctor visits on selectedDay
      (cases || []).forEach((cs) => {
        (cs.visits || []).forEach((v) => {
          if (v && String(v.date || "").slice(0, 10) === selectedDay) {
            items.push({
              id: `visit-${v.id || cs.id}`,
              kind: "visit",
              time: v.time || "10:00",
              title: v.clinic || (lang === "zh" ? "診症記錄" : "Doctor Visit"),
              sub: `${memberName(cs.memberId)} · ${cs.title}`,
              caseId: cs.id
            });
          }
        });
      });

      // Logs on selectedDay
      (logs || []).forEach((l) => {
        if (!l || !l.timestamp) return;
        const ds = global.getLocalDateString ? global.getLocalDateString(l.timestamp) : String(l.timestamp).slice(0, 10);
        if (ds !== selectedDay) return;
        const cs = (cases || []).find((c) => c.id === l.caseId);
        const tm = new Date(l.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
        const hasTemp = global.hasValidTemp && global.hasValidTemp(l.tempC);
        items.push({
          id: `log-${l.id}`,
          kind: "log",
          time: tm,
          title: hasTemp && formatTemp ? formatTemp(l.tempC) : ((l.symptoms || [])[0] || (lang === "zh" ? "健康記錄" : "Health Log")),
          sub: [cs ? memberName(cs.memberId) : "", (l.symptoms || []).slice(0, 2).join(", ")].filter(Boolean).join(" · "),
          caseId: l.caseId
        });
      });

      // Care events on selectedDay
      (babyEvents || []).forEach((ev) => {
        if (!ev || !ev.at) return;
        const ds = global.getLocalDateString ? global.getLocalDateString(ev.at) : String(ev.at).slice(0, 10);
        if (ds !== selectedDay) return;
        const tm = new Date(ev.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
        const labels = {
          feed: lang === "zh" ? "餵食" : "Feed",
          sleep: lang === "zh" ? "睡眠" : "Sleep",
          nappy: lang === "zh" ? "換片" : "Nappy",
          growth: lang === "zh" ? "成長" : "Growth"
        };
        items.push({
          id: `care-${ev.id}`,
          kind: "care",
          time: tm,
          title: labels[ev.type] || ev.type,
          sub: [memberName(ev.memberId), ev.amountMl ? `${ev.amountMl} ml` : "", ev.notes || ""].filter(Boolean).join(" · ")
        });
      });

      items.sort((a, b) => safeStr(a.time).localeCompare(safeStr(b.time)));
      return items;
    }, [selectedDay, medicines, cases, logs, babyEvents, family, lang, formatTemp]);

    const monthLabel = useMemo(() => {
      const [y, m] = monthCursor.split("-").map(Number);
      const d = new Date(y, (m || 1) - 1, 1);
      return d.toLocaleDateString(lang === "zh" ? "zh-HK" : "en-US", { month: "long", year: "numeric" });
    }, [monthCursor, lang]);

    const weekdays = lang === "zh" ? ["一", "二", "三", "四", "五", "六", "日"] : ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
    const Icon = global.Icon || (() => null);

    const saveEditedTime = (item) => {
      if (!onDoseAction || !editTimeVal) return;
      const iso = `${selectedDay}T${editTimeVal}:00`;
      const dt = new Date(iso);
      const actedAt = isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
      if (item.status === "pending") {
        onDoseAction(item.medId, item.doseKey, "taken", { actedAt });
      } else {
        onDoseAction(item.medId, item.doseKey, "setTime", { actedAt });
      }
      setEditingTimeItemId(null);
    };

    const selectedDateLabel = useMemo(() => {
      const d = new Date(selectedDay + "T12:00:00");
      const short = isNaN(d.getTime())
        ? selectedDay
        : d.toLocaleDateString(lang === "zh" ? "zh-HK" : "en-US", { month: "short", day: "numeric" });
      if (selectedDay === todayStr) return (lang === "zh" ? "今天 · " : "Today · ") + short;
      return short;
    }, [selectedDay, todayStr, lang]);

    const calendarCard = h("div", { className: "m3-card p-4 space-y-3" },
      h("div", { className: "flex items-center justify-between gap-2" },
        h("button", {
          type: "button",
          onClick: () => shiftMonth(-1),
          className: "m3-icon-btn",
          "data-m3-tooltip": lang === "zh" ? "上個月" : "Previous month",
          "aria-label": "Previous month"
        }, h(Icon, { name: "ChevronLeft", className: "w-4 h-4" })),
        h("span", { className: "px-3 py-1 rounded-full text-xs font-bold bg-[#EFE7F5] text-[#2C241E]" }, monthLabel),
        h("button", {
          type: "button",
          onClick: () => shiftMonth(1),
          className: "m3-icon-btn",
          "data-m3-tooltip": lang === "zh" ? "下個月" : "Next month",
          "aria-label": "Next month"
        }, h(Icon, { name: "ChevronRight", className: "w-4 h-4" }))
      ),
      h("div", { className: "m3-cal-grid" },
        weekdays.map((w) => h("div", { key: w, className: "text-[10px] font-bold text-[#6B5E55] py-1" }, w)),
        calendarCells.map((cell) => {
          const isToday = cell.dateStr === todayStr;
          const isSel = cell.dateStr === selectedDay;
          const hasDot = eventDaysSet.has(cell.dateStr);
          return h("button", {
            key: cell.dateStr,
            type: "button",
            onClick: () => {
              setSelectedDay(cell.dateStr);
              if (mobileCollapsibleCalendar) setIsCalOpen(false);
            },
            className: `m3-cal-day ${cell.outside ? "is-outside" : ""} ${isToday ? "is-today" : ""} ${isSel ? "is-selected" : ""}`
          },
            h("span", null, cell.day),
            hasDot && h("span", { className: "m3-cal-dot" })
          );
        })
      )
    );

    return h("div", { className: "space-y-3" },
      // Mobile Date Bar (Back / Today Date / Next) above Today's Schedule
      mobileCollapsibleCalendar && h("div", { className: "m3-card p-2 flex items-center justify-between gap-2" },
        h("button", {
          type: "button",
          onClick: () => shiftDay(-1),
          className: "m3-icon-btn is-tonal",
          "aria-label": lang === "zh" ? "前一天" : "Previous day"
        }, h(Icon, { name: "ChevronLeft", className: "w-4 h-4" })),
        h("button", {
          type: "button",
          onClick: () => setIsCalOpen((v) => !v),
          className: "flex-1 py-2 px-3 rounded-full bg-[#EFE7F5] hover:bg-[#E4D8EE] text-[#2C241E] text-xs font-bold inline-flex items-center justify-center gap-2 transition",
          "aria-expanded": isCalOpen ? "true" : "false"
        },
          h(Icon, { name: "Calendar", className: "w-3.5 h-3.5" }),
          h("span", null, selectedDateLabel)
        ),
        h("button", {
          type: "button",
          onClick: () => shiftDay(1),
          className: "m3-icon-btn is-tonal",
          "aria-label": lang === "zh" ? "後一天" : "Next day"
        }, h(Icon, { name: "ChevronRight", className: "w-4 h-4" }))
      ),

      // Expanded Calendar on Mobile when date button is clicked
      mobileCollapsibleCalendar && isCalOpen && calendarCard,

      // Today's Schedule Card
      h("div", { className: "m3-card p-4 space-y-3" },
        h("div", { className: "flex items-center justify-between gap-2" },
          h("div", null,
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider text-[#6B5E55]" },
              selectedDay === todayStr ? (lang === "zh" ? "今日排程" : "Today's Schedule") : selectedDay
            ),
            h("h3", { className: "text-sm font-bold text-[#2C241E]" },
              lang === "zh" ? `${dayTimeline.length} 項安排與記錄` : `${dayTimeline.length} item(s)`
            )
          ),
          selectedDay !== todayStr && h("button", {
            type: "button",
            onClick: () => { setSelectedDay(todayStr); setMonthCursor(todayStr.slice(0, 7)); },
            className: "m3-btn-tonal !py-1 !px-3 !text-[11px]"
          }, lang === "zh" ? "回今天" : "Today")
        ),
        dayTimeline.length === 0
          ? h("div", { className: "py-6 text-center text-xs text-[#6B5E55]" },
              lang === "zh" ? "此日期尚無排程或記錄" : "No scheduled doses or logs for this day"
            )
          : h("div", { className: "space-y-2.5" },
              dayTimeline.slice(0, 12).map((item) => {
                const tint =
                  item.kind === "med" ? "bg-[#EFE7F5] border-[#D5C6E0]" :
                  item.kind === "visit" ? "bg-[#FEF3D6] border-[#EADBC6]" :
                  item.kind === "care" ? "bg-[#E7F2EC] border-[#C3DDD1]" :
                  "bg-[#E6F1FA] border-[#C6DDF0]";
                const isEditingTime = editingTimeItemId === item.id;
                return h("div", {
                  key: item.id,
                  className: `rounded-2xl border p-3 space-y-2 ${tint}`
                },
                  h("div", { className: "flex items-start justify-between gap-2" },
                    h("div", { className: "min-w-0 flex-1" },
                      h("div", { className: "flex items-center gap-1.5 flex-wrap" },
                        h("span", { className: "text-[10px] font-mono font-bold text-[#2C241E] bg-white/85 px-2 py-0.5 rounded-full" }, item.time),
                        h("p", { className: "text-xs font-bold text-[#2C241E] truncate" }, item.title),
                        item.kind === "med" && item.status !== "pending" && h("span", {
                          className: `text-[10px] font-bold px-2 py-0.5 rounded-full ${item.status === "taken" ? "bg-[#E7F2EC] text-[#14211B]" : "bg-white/70 text-[#6B5E55]"}`
                        }, item.status === "taken" ? (lang === "zh" ? "✓ 已服" : "✓ Taken") : (lang === "zh" ? "已略過" : "Skipped"))
                      ),
                      /* Member clip on medicine reminders */
                      item.kind === "med" && item.member
                        ? h("div", { className: "inline-flex items-center gap-1.5 mt-1.5 max-w-full rounded-full bg-white/90 border border-[#E4D8EE] pl-0.5 pr-2 py-0.5" },
                            h("span", {
                              className: `w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${item.member.avatarBg || "bg-[#EFE7F5]"}`
                            }, item.member.avatarEmoji || "🧑"),
                            h("span", { className: "text-[11px] font-bold text-[#2C241E] truncate" }, (item.member && global.formatMemberDisplay ? global.formatMemberDisplay(item.member) : null) || item.memberName || (item.member && item.member.name) || "")
                          )
                        : null,
                      item.sub && h("p", { className: "text-[11px] text-[#6B5E55] truncate mt-0.5" }, item.sub)
                    ),
                    (item.kind === "log" || item.kind === "visit") && item.caseId && onOpenCase && h("button", {
                      type: "button",
                      onClick: () => onOpenCase(item.caseId),
                      className: "shrink-0 text-[11px] font-bold text-[#2C241E] underline"
                    }, lang === "zh" ? "查看" : "View")
                  ),

                  // M3 Button Group for Medicine Tasks: Take / Edit time / Skip
                  item.kind === "med" && onDoseAction && h("div", { className: "flex flex-wrap items-center gap-2" },
                    h("div", { className: "m3-btn-group", role: "group", "aria-label": lang === "zh" ? "用藥操作" : "Medicine dose actions" },
                      h("button", {
                        type: "button",
                        onClick: () => onDoseAction(item.medId, item.doseKey, item.status === "taken" ? "undo" : "taken"),
                        className: item.status === "pending" ? "is-primary" : ""
                      },
                        h(Icon, { name: "Check", className: "w-3 h-3" }),
                        item.status === "taken"
                          ? (lang === "zh" ? "取消" : "Undo")
                          : (lang === "zh" ? "服用" : "Take")
                      ),
                      h("button", {
                        type: "button",
                        onClick: () => {
                          if (isEditingTime) { setEditingTimeItemId(null); return; }
                          setEditTimeVal(item.time && /^\d{2}:\d{2}/.test(item.time) ? item.time.slice(0, 5) : "09:00");
                          setEditingTimeItemId(item.id);
                        }
                      },
                        h(Icon, { name: "Clock", className: "w-3 h-3" }),
                        lang === "zh" ? "改時間" : "Edit time"
                      ),
                      h("button", {
                        type: "button",
                        onClick: () => onDoseAction(item.medId, item.doseKey, item.status === "skipped" ? "undo" : "skipped"),
                        className: "is-muted"
                      }, item.status === "skipped" ? (lang === "zh" ? "恢復" : "Restore") : (lang === "zh" ? "略過" : "Skip"))
                    )
                  ),

                  // Inline M3 Time Picker when Edit time is active
                  isEditingTime && h("div", { className: "flex items-center gap-2 pt-1" },
                    h("input", {
                      type: "time",
                      value: editTimeVal,
                      onChange: (e) => setEditTimeVal(e.target.value),
                      className: "flex-1 !min-h-[2.25rem] !py-1 !px-2.5 !text-xs"
                    }),
                    h("button", {
                      type: "button",
                      onClick: () => saveEditedTime(item),
                      className: "m3-btn-filled !py-1.5 !px-3 !text-[11px]"
                    }, lang === "zh" ? "儲存" : "Save"),
                    h("button", {
                      type: "button",
                      onClick: () => setEditingTimeItemId(null),
                      className: "text-[11px] font-semibold text-[#6B5E55] px-1.5"
                    }, lang === "zh" ? "取消" : "Cancel")
                  )
                );
              })
            )
      ),

      // Always-visible Calendar on Desktop Right Rail
      !mobileCollapsibleCalendar && calendarCard
    );
  }

  /* ------------------------------------------------------------------------
     2. M3FamilyOverview — Revamped Home Dashboard
     ------------------------------------------------------------------------ */
  function M3FamilyOverview({
    family = [],
    cases = [],
    medicines = [],
    logs = [],
    babyEvents = [],
    vaccines = [],
    moods = [],
    homeFocus = "all",
    onHomeFocusChange,
    onOpenMember,
    onOpenAddMember,
    onOpenBabyCare,
    onOpenCase,
    onOpenCreateCase,
    onOpenMemberProfile,
    onSaveMood,
    onRecordIntake,
    onSkipMed,
    onDoseAction,
    formatTemp,
    t,
    lang = "en",
    todayMinimal = false
  }) {
    const Icon = global.Icon || (() => null);
    const todayStr = global.getLocalDateString ? global.getLocalDateString() : new Date().toISOString().slice(0, 10);
    const [searchQuery, setSearchQuery] = useState("");
    const [inspectedMemberId, setInspectedMemberId] = useState(() => (family[0] && family[0].id) || "");
    const [moodTargetId, setMoodTargetId] = useState(() => (family[0] && family[0].id) || "");
    const [reflectionText, setReflectionText] = useState("");
    const [selectedMoodTag, setSelectedMoodTag] = useState("");

    const activeMoodMemberId = family.some((m) => m.id === moodTargetId) ? moodTargetId : ((family[0] && family[0].id) || "");
    const activeInspectedId = family.some((m) => m.id === inspectedMemberId) ? inspectedMemberId : ((family[0] && family[0].id) || "");

    const stats = useMemo(() => {
      const activeCases = (cases || []).filter((c) => c.status === "Active");
      let totalSlotsToday = 0;
      let takenToday = 0;
      const pendingAll = [];

      (medicines || []).forEach((m) => {
        if (!m || m.archived) return;
        if (global.isMedInactive && global.isMedInactive(m, todayStr)) return;
        const parentCase = (cases || []).find((c) => c.id === m.caseId);
        if (parentCase && parentCase.status !== "Active") return;
        const mem = (family || []).find((f) => f.id === (parentCase ? parentCase.memberId : m.memberId));
        const slots = global.getTodayDoseSlots ? global.getTodayDoseSlots(m, todayStr) : [];
        slots.forEach((s) => {
          totalSlotsToday += 1;
          if (s.status === "taken") takenToday += 1;
          if (s.status === "pending") {
            pendingAll.push({
              med: m,
              member: mem,
              doseKey: s.doseKey,
              time: s.time || "",
              isLate: !!s.isLate,
              isPRN: !!s.isPRN,
              caseTitle: parentCase ? parentCase.title : ""
            });
          }
        });
      });

      pendingAll.sort((a, b) => safeStr(a.time || "99:99").localeCompare(safeStr(b.time || "99:99")));
      const careToday = (babyEvents || []).filter((e) => e && e.at && global.getLocalDateString && global.getLocalDateString(e.at) === todayStr).length;

      // Latest temperature per member + list of all members with fever (>= 37.5°C)
      const memberLatestTemps = [];
      (family || []).forEach((mem) => {
        const memCaseIds = new Set((cases || []).filter((c) => c.memberId === mem.id).map((c) => c.id));
        const latest = (logs || [])
          .filter((l) => l && memCaseIds.has(l.caseId) && global.hasValidTemp && global.hasValidTemp(l.tempC))
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
        if (latest) {
          memberLatestTemps.push({
            member: mem,
            tempC: Number(latest.tempC),
            timestamp: latest.timestamp
          });
        }
      });
      memberLatestTemps.sort((a, b) => b.tempC - a.tempC);
      const feverList = memberLatestTemps.filter((x) => x.tempC >= 37.5);
      const latestAnyTemp = [...memberLatestTemps].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0] || null;

      const adherencePct = totalSlotsToday > 0 ? Math.round((takenToday / totalSlotsToday) * 100) : 100;

      return {
        activeCasesCount: activeCases.length,
        dueCount: pendingAll.length,
        totalSlotsToday,
        takenToday,
        adherencePct,
        nextDose: pendingAll[0] || null,
        pendingAll,
        careToday,
        feverList,
        latestAnyTemp
      };
    }, [cases, medicines, family, babyEvents, logs, todayStr]);

    if (!family || family.length === 0) {
      return h("div", { className: "m3-card p-10 text-center space-y-5 my-4" },
        h("div", { className: "w-20 h-20 rounded-3xl bg-[#EFE7F5] flex items-center justify-center mx-auto text-4xl" }, "👨‍👩‍👧"),
        h("div", null,
          h("h3", { className: "font-bold text-[#2C241E] text-xl" }, t.noMembersYet),
          h("p", { className: "text-sm text-[#6B5E55] max-w-sm mx-auto mt-2" }, t.noMembersDesc)
        ),
        h("button", {
          type: "button",
          onClick: onOpenAddMember,
          className: "m3-btn-filled px-6 py-3 text-sm"
        }, h(Icon, { name: "Plus", className: "w-4 h-4" }), t.addMember)
      );
    }

    const focus = homeFocus === "childcare" || homeFocus === "health" || homeFocus === "due" ? homeFocus : "all";
    const q = searchQuery.trim().toLowerCase();

    const memberCards = family.map((mem) => {
      const mCases = (cases || []).filter((c) => c.memberId === mem.id);
      const active = mCases.filter((c) => c.status === "Active");
      const dueMeds = stats.pendingAll.filter((p) => p.member && p.member.id === mem.id);
      const isChild = global.isChildcareMember ? global.isChildcareMember(mem, babyEvents) : false;
      const latestLog = (logs || [])
        .filter((l) => mCases.some((c) => c.id === l.caseId) && global.hasValidTemp && global.hasValidTemp(l.tempC))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0] || null;
      return {
        mem,
        mCases,
        active,
        dueMeds,
        nextMed: dueMeds[0] || null,
        isChild,
        latestLog
      };
    }).filter((item) => {
      if (focus === "childcare" && !item.isChild) return false;
      if (focus === "health" && item.active.length === 0 && item.dueMeds.length === 0) return false;
      if (focus === "due" && item.dueMeds.length === 0) return false;
      if (!q) return true;
      const hay = [
        item.mem.name,
        global.formatMemberDisplay ? global.formatMemberDisplay(item.mem) : "",
        item.mem.relation,
        ...item.active.map((c) => c.title),
        ...item.dueMeds.map((d) => d.med.name)
      ].join(" ").toLowerCase();
      return hay.includes(q);
    }).sort((a, b) => (b.dueMeds.length - a.dueMeds.length) || (b.active.length - a.active.length));

    const inspectedItem = memberCards.find((x) => x.mem.id === activeInspectedId) || memberCards[0] || null;

    const submitQuickMood = (tagId) => {
      const chosen = tagId || selectedMoodTag || "calm";
      if (!activeMoodMemberId || !onSaveMood) return;
      const tagObj = MOOD_QUICK.find((m) => m.id === chosen) || MOOD_QUICK[0];
      onSaveMood({
        id: "mood_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        memberId: activeMoodMemberId,
        at: new Date().toISOString(),
        mood: tagObj.id,
        emoji: tagObj.emoji,
        label: lang === "zh" ? tagObj.zh : tagObj.en,
        notes: reflectionText.trim()
      });
      setSelectedMoodTag(chosen);
      setReflectionText("");
    };

    const nextDose = stats.nextDose;

    return h("div", { className: todayMinimal ? "space-y-3" : "space-y-5" },
      // 1. Greeting — hidden on Today minimal (app.js owns greeting above PriorityCard; polish.8)
      !todayMinimal && h("div", { className: "min-w-0" },
        h("p", { className: "m3-display-title text-base" },
          greetingText(lang),
          h("span", null, ", ", h("strong", null, lang === "zh" ? "家人健康管家" : "Family Care"))
        ),
        h("p", { className: "text-xs text-[#6B5E55] mt-1" },
          lang === "zh"
            ? `目前有 ${stats.activeCasesCount} 個進行中個案 · 今日待服 ${stats.dueCount} 劑`
            : `${stats.activeCasesCount} active case(s) · ${stats.dueCount} dose(s) due today`
        )
      ),

      // 2. Search + filter chips — hidden on Today minimal (moved conceptually to Family)
      !todayMinimal && h("div", { className: "flex flex-col sm:flex-row sm:items-center gap-2.5" },
        h("div", { className: "m3-search-bar flex-1" },
          h(Icon, { name: "Search", className: "w-4 h-4 text-[#6B5E55] shrink-0" }),
          h("input", {
            type: "search",
            value: searchQuery,
            onChange: (e) => setSearchQuery(e.target.value),
            placeholder: lang === "zh" ? "搜尋成員、病症或藥物…" : "Search members, cases, or medicines…",
            "aria-label": lang === "zh" ? "搜尋" : "Search"
          })
        ),
        h("div", { className: "m3-chip-row m3-scroll" },
          [
            { id: "all", en: "All", zh: "全部" },
            { id: "due", en: `Meds Due (${stats.dueCount})`, zh: `待服 (${stats.dueCount})` },
            { id: "health", en: "Active Cases", zh: "進行中個案" },
            { id: "childcare", en: "Childcare", zh: "兒童照護" }
          ].map((chip) => h("button", {
            key: chip.id,
            type: "button",
            onClick: () => onHomeFocusChange && onHomeFocusChange(chip.id),
            className: `m3-filter-chip ${focus === chip.id ? "is-selected" : ""}`
          }, lang === "zh" ? chip.zh : chip.en))
        )
      ),

      // 3. Mood + Next Up — hidden on Today minimal (PriorityCard owns the decision)
      !todayMinimal && h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" },
        // Daily Mood & Quick Reflection Card
        h("div", { className: "m3-card p-4 sm:p-5 bg-gradient-to-br from-[#F8F2E7] to-[#FFFDF8] space-y-3" },
          h("div", { className: "flex items-center justify-between gap-2" },
            h("div", null,
              h("p", { className: "text-[10px] font-bold uppercase tracking-wider text-[#6B5E55]" },
                lang === "zh" ? "每日狀態簽到" : "Daily Check-in"
              ),
              h("h3", { className: "text-sm font-bold text-[#2C241E] mt-0.5" },
                lang === "zh" ? "今天感覺如何？" : "How are they feeling today?"
              )
            ),
            family.length > 1 && h("select", {
              value: activeMoodMemberId,
              onChange: (e) => setMoodTargetId(e.target.value),
              className: "!w-auto !py-1 !px-3 !text-xs !rounded-full",
              "aria-label": lang === "zh" ? "選擇成員" : "Select member"
            }, family.map((m) => h("option", { key: m.id, value: m.id }, global.formatMemberDisplay ? global.formatMemberDisplay(m) : m.name)))
          ),
          h("div", { className: "m3-mood-strip" },
            MOOD_QUICK.map((m) => h("button", {
              key: m.id,
              type: "button",
              "data-m3-tooltip": lang === "zh" ? m.zh : m.en,
              onClick: () => submitQuickMood(m.id),
              className: `m3-mood-btn ${selectedMoodTag === m.id ? "is-selected" : ""}`
            }, m.emoji))
          ),
          h("form", {
            onSubmit: (e) => { e.preventDefault(); if (reflectionText.trim()) submitQuickMood(selectedMoodTag || "calm"); },
            className: "flex items-center gap-2"
          },
            h("input", {
              type: "text",
              value: reflectionText,
              onChange: (e) => setReflectionText(e.target.value),
              placeholder: lang === "zh" ? "快速記下心情或觀察…" : "Add a quick reflection or note…",
              className: "flex-1 !rounded-full !text-xs !py-2 !px-3.5"
            }),
            h("button", {
              type: "submit",
              className: "m3-icon-btn is-tonal shrink-0",
              "data-m3-tooltip": lang === "zh" ? "儲存心情" : "Save reflection",
              "aria-label": lang === "zh" ? "儲存" : "Save note"
            }, h(Icon, { name: "ArrowRight", className: "w-4 h-4" }))
          )
        ),

        // "Next Up" Priority Action Card
        nextDose
          ? h("div", { className: "m3-card-tonal m3-tint-lavender p-4 sm:p-5 flex flex-col justify-between gap-3" },
              h("div", { className: "flex items-start justify-between gap-3" },
                h("div", { className: "min-w-0" },
                  h("span", { className: "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/80 text-[#2C241E]" },
                    nextDose.isLate ? (lang === "zh" ? "⏰ 逾期用藥" : "⏰ Due now") : (lang === "zh" ? "💊 下一劑用藥" : "💊 Next up"),
                    nextDose.time && h("span", { className: "font-mono" }, nextDose.time)
                  ),
                  h("h3", { className: "text-base font-extrabold text-[#2C241E] mt-2 truncate" },
                    `${nextDose.med.name}${nextDose.med.dosage ? " · " + nextDose.med.dosage : ""}`
                  ),
                  /* Member clip — who this dose belongs to */
                  nextDose.member
                    ? h("div", { className: "inline-flex items-center gap-1.5 mt-2 max-w-full rounded-full bg-white/90 border border-white/60 pl-0.5 pr-2.5 py-0.5 shadow-xs" },
                        h("span", {
                          className: `w-6 h-6 rounded-full flex items-center justify-center text-sm shrink-0 ${nextDose.member.avatarBg || "bg-[#EFE7F5]"}`
                        }, nextDose.member.avatarEmoji || "🧑"),
                        h("span", { className: "text-xs font-bold text-[#2C241E] truncate" }, global.formatMemberDisplay ? global.formatMemberDisplay(nextDose.member) : nextDose.member.name),
                        nextDose.caseTitle
                          ? h("span", { className: "text-[10px] font-semibold text-[#6B5E55] truncate" }, "· " + nextDose.caseTitle)
                          : null
                      )
                    : h("p", { className: "text-xs text-[#6B5E55] mt-0.5 truncate" }, nextDose.caseTitle || "")
                ),
                h("div", { className: `w-11 h-11 rounded-2xl ${(nextDose.member && nextDose.member.avatarBg) || "bg-white/80"} flex items-center justify-center text-xl shrink-0` },
                  (nextDose.member && nextDose.member.avatarEmoji) || "💊"
                )
              ),
              h("div", { className: "flex flex-wrap items-center gap-2" },
                h("button", {
                  type: "button",
                  onClick: () => onDoseAction ? onDoseAction(nextDose.med.id, nextDose.doseKey, "taken") : onRecordIntake(nextDose.med.id),
                  className: "m3-btn-filled !py-2 !px-4 text-xs"
                }, h(Icon, { name: "Check", className: "w-3.5 h-3.5" }), t.takeNow || (lang === "zh" ? "立即服用" : "Take now")),
                h("button", {
                  type: "button",
                  onClick: () => onDoseAction && onDoseAction(nextDose.med.id, nextDose.doseKey, "snooze", { minutes: 30 }),
                  className: "px-3.5 py-2 rounded-full bg-white/85 text-[#2C241E] text-xs font-semibold hover:bg-white transition"
                }, lang === "zh" ? "延後 30 分" : "Snooze 30m"),
                h("button", {
                  type: "button",
                  onClick: () => onDoseAction ? onDoseAction(nextDose.med.id, nextDose.doseKey, "skipped") : onSkipMed(nextDose.med.id),
                  className: "px-3 py-2 rounded-full text-[#6B5E55] text-xs font-semibold hover:bg-white/60 transition"
                }, lang === "zh" ? "略過" : "Skip")
              )
            )
          : h("div", { className: "m3-card-tonal m3-tint-mint p-4 sm:p-5 flex items-center justify-between gap-4" },
              h("div", null,
                h("span", { className: "inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/80 text-[#14211B]" },
                  lang === "zh" ? "✓ 今日用藥完成" : "✓ All caught up"
                ),
                h("h3", { className: "text-base font-bold text-[#14211B] mt-2" },
                  lang === "zh" ? "目前沒有待服藥物" : "No pending doses right now"
                ),
                h("p", { className: "text-xs text-[#2B463B] mt-0.5" },
                  lang === "zh" ? "點選下方成員輪播卡或右側排程管理照護" : "Tap any member card below or use the schedule to log care."
                )
              ),
              h("div", { className: "w-12 h-12 rounded-2xl bg-white/80 flex items-center justify-center text-2xl shrink-0" }, "🌿")
            )
      ),

      // 4. KPI bento — hidden on Today minimal
      !todayMinimal && h("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" },
        // KPI 1: Doses Due + M3 Circular Progress
        h("button", {
          type: "button",
          onClick: () => onHomeFocusChange && onHomeFocusChange("due"),
          className: "m3-card-tonal m3-tint-lavender p-3.5 text-left flex items-center justify-between gap-2"
        },
          h("div", { className: "min-w-0" },
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider opacity-75" }, lang === "zh" ? "今日待服" : "Doses Due"),
            h("p", { className: "text-2xl font-extrabold mt-1" }, stats.dueCount),
            h("p", { className: "text-[11px] opacity-80 mt-0.5" },
              stats.totalSlotsToday > 0
                ? (lang === "zh" ? `已完成 ${stats.takenToday}/${stats.totalSlotsToday}` : `${stats.takenToday}/${stats.totalSlotsToday} taken`)
                : (lang === "zh" ? "無排程" : "None scheduled")
            )
          ),
          h(M3CircularProgress, {
            value: stats.adherencePct,
            size: 46,
            stroke: 4.5,
            label: `${stats.adherencePct}%`
          })
        ),

        // KPI 2: Active Cases
        h("button", {
          type: "button",
          onClick: () => onHomeFocusChange && onHomeFocusChange("health"),
          className: "m3-card-tonal m3-tint-butter p-3.5 text-left flex flex-col justify-between"
        },
          h("div", { className: "flex items-center justify-between" },
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider opacity-75" }, lang === "zh" ? "進行中個案" : "Active Cases"),
            h(Icon, { name: "Activity", className: "w-4 h-4 opacity-70" })
          ),
          h("p", { className: "text-2xl font-extrabold mt-1" }, stats.activeCasesCount),
          h("p", { className: "text-[11px] opacity-80 mt-0.5" },
            lang === "zh" ? `${family.length} 位家庭成員` : `${family.length} family member(s)`
          )
        ),

        // KPI 3: Care Today
        h("button", {
          type: "button",
          onClick: () => onHomeFocusChange && onHomeFocusChange("childcare"),
          className: "m3-card-tonal m3-tint-mint p-3.5 text-left flex flex-col justify-between"
        },
          h("div", { className: "flex items-center justify-between" },
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider opacity-75" }, lang === "zh" ? "今日照護" : "Care Today"),
            h(Icon, { name: "HeartPulse", className: "w-4 h-4 opacity-70" })
          ),
          h("p", { className: "text-2xl font-extrabold mt-1" }, stats.careToday),
          h("p", { className: "text-[11px] opacity-80 mt-0.5" }, lang === "zh" ? "餵食 · 睡眠 · 成長" : "Feeds · Sleep · Growth")
        ),

        // KPI 4: Fever / Latest Temp Box — shows who has fever with avatar, or list if multiple
        h("div", {
          className: `m3-card-tonal p-3.5 text-left flex flex-col justify-between ${stats.feverList.length > 0 ? "m3-tint-rose" : "m3-tint-sky"}`
        },
          h("div", { className: "flex items-center justify-between gap-1" },
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider opacity-80" },
              stats.feverList.length > 0
                ? (lang === "zh" ? `發燒警示 (${stats.feverList.length})` : `Fever Alert (${stats.feverList.length})`)
                : (lang === "zh" ? "最新體溫" : "Latest Temp")
            ),
            h(Icon, { name: "Thermometer", className: "w-4 h-4 opacity-75" })
          ),
          stats.feverList.length > 0
            ? h("div", { className: "mt-1.5 space-y-1.5 max-h-24 overflow-y-auto m3-scroll" },
                stats.feverList.map((fx) => h("button", {
                  key: fx.member.id,
                  type: "button",
                  onClick: () => onOpenMember && onOpenMember(fx.member.id),
                  className: "w-full flex items-center justify-between gap-2 bg-white/75 hover:bg-white rounded-xl px-2 py-1 text-left transition"
                },
                  h("div", { className: "flex items-center gap-1.5 min-w-0" },
                    h("span", { className: `w-6 h-6 rounded-full ${fx.member.avatarBg || "bg-[#EFE7F5]"} flex items-center justify-center text-xs shrink-0` },
                      fx.member.avatarEmoji || "🧑"
                    ),
                    h("span", { className: "text-[11px] font-bold text-[#2C241E] truncate" }, global.formatMemberDisplay ? global.formatMemberDisplay(fx.member) : fx.member.name)
                  ),
                  h("span", { className: "text-[11px] font-extrabold text-[#BA1A1A] shrink-0" },
                    formatTemp ? formatTemp(fx.tempC) : `${fx.tempC}°C`
                  )
                ))
              )
            : stats.latestAnyTemp
              ? h("div", { className: "mt-1.5" },
                  h("p", { className: "text-2xl font-extrabold" }, formatTemp ? formatTemp(stats.latestAnyTemp.tempC) : `${stats.latestAnyTemp.tempC}°C`),
                  h("div", { className: "flex items-center gap-1.5 mt-1" },
                    h("span", { className: `w-5 h-5 rounded-full ${stats.latestAnyTemp.member.avatarBg || "bg-white/80"} flex items-center justify-center text-[11px]` },
                      stats.latestAnyTemp.member.avatarEmoji || "🧑"
                    ),
                    h("span", { className: "text-[11px] font-semibold truncate" }, global.formatMemberDisplay ? global.formatMemberDisplay(stats.latestAnyTemp.member) : stats.latestAnyTemp.member.name)
                  )
                )
              : h("div", { className: "mt-1.5" },
                  h("p", { className: "text-2xl font-extrabold" }, "--"),
                  h("p", { className: "text-[11px] opacity-80" }, lang === "zh" ? "尚無體溫記錄" : "No recent reading")
                )
        )
      ),

      // 4b. Calendar / today's schedule — hidden on Today minimal (UpcomingList + PriorityCard cover doses)
      !todayMinimal && h("div", { className: "lg:hidden" },
        h(M3CalendarRail, {
          family,
          cases,
          medicines,
          logs,
          babyEvents,
          vaccines,
          onDoseAction,
          onOpenCase,
          formatTemp,
          mobileCollapsibleCalendar: true,
          lang
        })
      ),

      // 5. Family member carousel — hidden on Today minimal (Family tab owns roster)
      !todayMinimal && h("div", { className: "space-y-2.5" },
        h("div", { className: "flex items-center justify-between gap-2" },
          h("div", { className: "flex items-center gap-2 min-w-0" },
            h("h3", { className: "text-xs font-bold uppercase tracking-wider text-[#6B5E55]" },
              lang === "zh" ? "家庭成員" : "Family Members"
            ),
            h("span", { className: "text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F3ECE0] text-[#6B5E55]" },
              `${memberCards.length}`
            )
          ),
          h("button", {
            type: "button",
            onClick: onOpenAddMember,
            className: "m3-btn-filled !py-1.5 !px-3.5 text-xs shrink-0"
          }, h(Icon, { name: "Plus", className: "w-3.5 h-3.5" }), lang === "zh" ? "成員" : "Member")
        ),
        memberCards.length === 0
          ? h("div", { className: "m3-card p-6 text-center text-xs text-[#6B5E55]" },
              lang === "zh" ? "沒有符合篩選條件的成員" : "No members match the current filter"
            )
          : h("div", { className: "m3-carousel" },
              memberCards.map(({ mem, active, dueMeds, nextMed, isChild, latestLog }) => {
                const isInspected = inspectedItem && inspectedItem.mem.id === mem.id;
                const careSum = isChild && global.getChildcareTodaySummary ? global.getChildcareTodaySummary(mem, babyEvents, lang) : null;
                return h("div", {
                  key: mem.id,
                  role: "button",
                  tabIndex: 0,
                  onClick: () => {
                    setInspectedMemberId(mem.id);
                    if (window.innerWidth < 1024 && onOpenMember) onOpenMember(mem.id);
                  },
                  onDoubleClick: () => onOpenMember && onOpenMember(mem.id),
                  onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenMember && onOpenMember(mem.id); } },
                  className: `m3-carousel-card ${isInspected ? "is-selected" : ""}`
                },
                  // Cover Image = Big User Avatar + Background Color
                  h("div", { className: `m3-carousel-cover ${mem.avatarBg || "bg-[#EFE7F5]"}` },
                    h("span", { className: "drop-shadow-sm select-none" }, mem.avatarEmoji || "🧑"),
                    h("span", {
                      className: `absolute top-2.5 right-2.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-sm ${dueMeds.length > 0 ? "bg-[#C89B6E] text-white" : active.length > 0 ? "bg-[#FEF3D6] text-[#3D2D1C]" : "bg-white/90 text-[#14211B]"}`
                    },
                      dueMeds.length > 0
                        ? (lang === "zh" ? `待服 ${dueMeds.length}` : `${dueMeds.length} due`)
                        : active.length > 0
                          ? (lang === "zh" ? `${active.length} 個案` : `${active.length} active`)
                          : (lang === "zh" ? "健康" : "Healthy")
                    )
                  ),
                  // Card Body
                  h("div", { className: "p-3.5 flex-1 flex flex-col justify-between gap-2" },
                    h("div", null,
                      h("h4", { className: "font-extrabold text-sm text-[#2C241E] truncate" }, global.formatMemberDisplay ? global.formatMemberDisplay(mem) : mem.name),
                      h("p", { className: "text-[11px] text-[#6B5E55] truncate" },
                        [mem.relation, global.formatMemberAgeLabel ? global.formatMemberAgeLabel(mem, lang) : ""].filter(Boolean).join(" · ")
                      )
                    ),
                    h("div", { className: "text-[11px] text-[#2C241E] bg-[#FDF8F2] rounded-xl px-2.5 py-1.5 truncate" },
                      nextMed
                        ? `💊 ${nextMed.med.name}${nextMed.time ? " · " + nextMed.time : ""}`
                        : (careSum ? `${careSum.isOlder ? "🍽" : "🍼"} ${careSum.text}` : (latestLog && formatTemp ? `🌡 ${formatTemp(latestLog.tempC)}` : (lang === "zh" ? "今日無待服藥物" : "No doses due")))
                    ),
                    h("div", { className: "flex items-center justify-between pt-0.5" },
                      h("button", {
                        type: "button",
                        onClick: (e) => { e.stopPropagation(); onOpenMember && onOpenMember(mem.id); },
                        className: "text-[11px] font-bold text-[#C89B6E] hover:underline"
                      }, lang === "zh" ? "開啟儀表板 →" : "Open →"),
                      onOpenBabyCare && h("button", {
                        type: "button",
                        onClick: (e) => { e.stopPropagation(); onOpenBabyCare(mem.id); },
                        className: "text-[11px] font-semibold text-[#456C5B] hover:underline"
                      }, lang === "zh" ? "照護" : "Care")
                    )
                  )
                );
              })
            )
      ),

      // 6. Desktop / Tablet Landscape Quick-Detail Inspector for Selected Carousel Member
      inspectedItem && h("div", { className: "hidden lg:flex flex-col m3-card p-5 space-y-4" },
        h("div", { className: "flex items-center justify-between gap-4 flex-wrap" },
          h("div", { className: "flex items-center gap-3 min-w-0" },
            h("div", { className: `w-12 h-12 rounded-2xl ${inspectedItem.mem.avatarBg || "bg-[#EFE7F5]"} flex items-center justify-center text-2xl shrink-0` },
              inspectedItem.mem.avatarEmoji || "🧑"
            ),
            h("div", { className: "min-w-0" },
              h("h3", { className: "text-base font-extrabold text-[#2C241E]" }, global.formatMemberDisplay ? global.formatMemberDisplay(inspectedItem.mem) : inspectedItem.mem.name),
              h("p", { className: "text-xs text-[#6B5E55]" },
                [inspectedItem.mem.relation, global.formatMemberAgeLabel ? global.formatMemberAgeLabel(inspectedItem.mem, lang) : ""].filter(Boolean).join(" · ")
              )
            )
          ),
          h("div", { className: "flex items-center gap-2 flex-wrap" },
            onOpenMemberProfile && h("button", {
              type: "button",
              onClick: () => onOpenMemberProfile(inspectedItem.mem),
              className: "m3-btn-outlined !py-1.5 !px-3.5 text-xs whitespace-nowrap"
            }, t.viewProfile || (lang === "zh" ? "健康檔案" : "Health Profile")),
            onOpenBabyCare && h("button", {
              type: "button",
              onClick: () => onOpenBabyCare(inspectedItem.mem.id),
              className: "m3-btn-tonal !py-1.5 !px-3.5 text-xs whitespace-nowrap"
            }, lang === "zh" ? "照護與成長" : "Care & Growth"),
            h("button", {
              type: "button",
              onClick: () => onOpenMember && onOpenMember(inspectedItem.mem.id),
              className: "m3-btn-filled !py-1.5 !px-3.5 text-xs whitespace-nowrap"
            }, lang === "zh" ? "完整儀表板" : "Full View")
          )
        ),

        h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-3" },
          // Clinical snapshot
          h("div", { className: "rounded-2xl bg-[#FDF8F2] p-3.5 space-y-1.5 text-xs" },
            h("p", { className: "text-[10px] font-bold uppercase tracking-wider text-[#6B5E55] mb-1" },
              lang === "zh" ? "臨床摘要" : "Clinical Snapshot"
            ),
            h("div", { className: "flex gap-2" },
              h("span", { className: "font-bold text-[#BA1A1A] shrink-0" }, lang === "zh" ? "過敏:" : "Allergies:"),
              h("span", { className: "text-[#2C241E]" }, safeStr(inspectedItem.mem.allergies).trim() || (lang === "zh" ? "無已知過敏" : "None known"))
            ),
            h("div", { className: "flex gap-2" },
              h("span", { className: "font-bold text-[#6B5E55] shrink-0" }, lang === "zh" ? "病史:" : "History:"),
              h("span", { className: "text-[#6B5E55]" }, safeStr(inspectedItem.mem.medicalHistory).trim() || (lang === "zh" ? "無已知病史" : "None recorded"))
            )
          ),

          // Active Cases
          h("div", { className: "rounded-2xl bg-[#FDF8F2] p-3.5 space-y-2" },
            h("div", { className: "flex items-center justify-between" },
              h("p", { className: "text-[10px] font-bold uppercase tracking-wider text-[#6B5E55]" },
                lang === "zh" ? "進行中個案" : "Active Cases"
              ),
              onOpenCreateCase && h("button", {
                type: "button",
                onClick: () => onOpenCreateCase(inspectedItem.mem.id),
                className: "text-[11px] font-bold text-[#C89B6E] hover:underline"
              }, "+ " + (t.logNewIllness || (lang === "zh" ? "新增個案" : "New case")))
            ),
            inspectedItem.active.length === 0
              ? h("p", { className: "text-xs text-[#6B5E55] italic" }, lang === "zh" ? "目前健康無活躍個案" : "No active illness cases")
              : inspectedItem.active.map((cs) => h("button", {
                  key: cs.id,
                  type: "button",
                  onClick: () => onOpenCase && onOpenCase(cs.id),
                  className: "w-full text-left rounded-xl bg-[#FEF3D6] hover:brightness-95 p-2.5 flex items-center justify-between gap-2 transition"
                },
                  h("div", { className: "min-w-0" },
                    h("p", { className: "text-xs font-bold text-[#3D2D1C] truncate" }, cs.title),
                    h("p", { className: "text-[10px] text-[#6B5E55]" }, `${t.onset || "Onset"}: ${cs.startDate}`)
                  ),
                  h(Icon, { name: "ChevronRight", className: "w-4 h-4 text-[#855E22] shrink-0" })
                ))
          )
        )
      )
    );
  }

  /* ------------------------------------------------------------------------
     3. M3QuickLogSheet — Center FAB Bottom Sheet / Modal
     ------------------------------------------------------------------------ */
  function M3QuickLogSheet({
    family = [],
    cases = [],
    medicines = [],
    selectedMemberId,
    onClose,
    onDoseAction,
    onQuickSaveLog,
    onQuickSaveMood,
    onQuickSaveCare,
    onOpenBabyCare,
    onOpenCreateCase,
    lang = "en"
  }) {
    const Icon = global.Icon || (() => null);
    const [tab, setTab] = useState("temp");
    const [memId, setMemId] = useState(() => selectedMemberId || (family[0] && family[0].id) || "");
    const [tempVal, setTempVal] = useState("");
    const [linkedCaseId, setLinkedCaseId] = useState("");
    const [notes, setNotes] = useState("");
    const [moodId, setMoodId] = useState("happy");
    const todayStr = global.getLocalDateString ? global.getLocalDateString() : new Date().toISOString().slice(0, 10);

    // Keep memId valid if family list changes
    useEffect(() => {
      if (!family.length) return;
      if (!family.some((f) => f.id === memId)) {
        setMemId(selectedMemberId && family.some((f) => f.id === selectedMemberId) ? selectedMemberId : family[0].id);
      }
    }, [family, selectedMemberId]);

    const pendingDoses = useMemo(() => {
      const list = [];
      (medicines || []).forEach((m) => {
        if (!m || m.archived) return;
        if (global.isMedInactive && global.isMedInactive(m, todayStr)) return;
        const cs = (cases || []).find((c) => c.id === m.caseId);
        if (cs && cs.status !== "Active") return;
        const mid = cs ? cs.memberId : m.memberId;
        const mem = (family || []).find((f) => f.id === mid) || null;
        (global.getTodayDoseSlots ? global.getTodayDoseSlots(m, todayStr) : [])
          .filter((s) => s.status === "pending")
          .forEach((s) => list.push({ med: m, member: mem, memberId: mid, slot: s }));
      });
      list.sort((a, b) => String(a.slot.time || "99:99").localeCompare(String(b.slot.time || "99:99")));
      return list;
    }, [medicines, cases, family, todayStr]);

    const memberPendingDoses = useMemo(
      () => pendingDoses.filter((d) => d.memberId === memId),
      [pendingDoses, memId]
    );

    const selectedMember = (family || []).find((f) => f.id === memId) || null;
    const memberActiveCases = (cases || []).filter((c) => c.memberId === memId && c.status === "Active");
    const memberAge = global.getMemberAge
      ? global.getMemberAge(selectedMember)
      : (selectedMember && selectedMember.age != null ? Number(selectedMember.age) : null);
    // T2 fail-closed: only infant when age known ≤3 or explicit baby/infant role (never null→infant)
    const memberRole = selectedMember && typeof selectedMember.role === "string"
      ? selectedMember.role.trim().toLowerCase()
      : "";
    const isChildcareSel = global.isChildcareMember
      ? global.isChildcareMember(selectedMember)
      : false;
    const isAdultCare = global.isAdultMember ? global.isAdultMember(selectedMember) : false;
    const isInfantCare = isChildcareSel && (memberAge != null ? memberAge <= 3 : (memberRole === "baby" || memberRole === "infant"));
    const isChildOnly = isChildcareSel && !isInfantCare;

    const saveCareEvent = (partial) => {
      if (!memId || !onQuickSaveCare) return;
      const now = new Date();
      const ev = {
        id: "baby_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        memberId: memId,
        at: now.toISOString(),
        ...partial
      };
      onQuickSaveCare(ev);
    };

    const openAdultCareCenter = () => {
      if (onOpenBabyCare && memId) {
        onClose && onClose();
        onOpenBabyCare(memId);
      }
    };

    const careActions = (() => {
      const acts = [];
      if (isAdultCare) {
        // Adult: vitals + optional water (not infant/child modules)
        acts.push(
          { id: "bp", icon: "❤️", zh: "血壓", en: "Blood pressure", run: openAdultCareCenter },
          { id: "hr", icon: "💓", zh: "心跳", en: "Heart rate", run: openAdultCareCenter },
          { id: "glucose", icon: "🩸", zh: "血糖", en: "Blood glucose", run: openAdultCareCenter },
          { id: "temp", icon: "🌡️", zh: "體溫", en: "Temperature", run: openAdultCareCenter },
          { id: "water250", icon: "💧", zh: "喝水 · 250ml", en: "Water · 250ml", run: () => saveCareEvent({ type: "feed", feedKind: "water", amountMl: 250 }) },
          { id: "water500", icon: "💧", zh: "喝水 · 500ml", en: "Water · 500ml", run: () => saveCareEvent({ type: "feed", feedKind: "water", amountMl: 500 }) }
        );
      } else if (isInfantCare) {
        acts.push(
          { id: "feed", icon: "🍼", zh: "餵奶", en: "Feed", run: () => saveCareEvent({ type: "feed", feedKind: "formula", amountMl: 120 }) },
          { id: "bottle", icon: "🧴", zh: "奶瓶", en: "Bottle", run: () => saveCareEvent({ type: "feed", feedKind: "formula", amountMl: 150 }) },
          { id: "nappy", icon: "🧷", zh: "尿片", en: "Nappy", run: () => saveCareEvent({ type: "nappy", wet: true, dirty: false, statusTags: [] }) },
          { id: "sleep", icon: "😴", zh: "睡眠", en: "Sleep", run: () => {
            const end = new Date();
            const start = new Date(end.getTime() - 30 * 60000);
            saveCareEvent({ type: "sleep", sleepStart: start.toISOString(), sleepEnd: end.toISOString(), durationMin: 30 });
          } },
          { id: "growth", icon: "📏", zh: "成長", en: "Growth", run: () => saveCareEvent({ type: "growth", weightKg: null, heightCm: null }) }
        );
      } else if (isChildOnly) {
        acts.push(
          { id: "meal", icon: "🍽", zh: "餐食", en: "Meal", run: () => saveCareEvent({ type: "feed", feedKind: "solid", amountMl: null, notes: lang === "zh" ? "正餐" : "Meal" }) },
          { id: "water250", icon: "💧", zh: "喝水 · 250ml", en: "Water · 250ml", run: () => saveCareEvent({ type: "feed", feedKind: "water", amountMl: 250 }) },
          { id: "water500", icon: "💧", zh: "喝水 · 500ml", en: "Water · 500ml", run: () => saveCareEvent({ type: "feed", feedKind: "water", amountMl: 500 }) },
          { id: "toilet", icon: "🚻", zh: "排泄", en: "Toilet", run: () => saveCareEvent({ type: "nappy", wet: true, dirty: true, statusTags: [] }) },
          { id: "nap", icon: "😴", zh: "小睡", en: "Nap", run: () => {
            const end = new Date();
            const start = new Date(end.getTime() - 30 * 60000);
            saveCareEvent({ type: "sleep", sleepStart: start.toISOString(), sleepEnd: end.toISOString(), durationMin: 30 });
          } }
        );
      } else {
        // Unconfigured: only temp path via Care Center / temp tab
        acts.push(
          { id: "temp", icon: "🌡️", zh: "體溫", en: "Temperature", run: openAdultCareCenter }
        );
      }
      return acts;
    })();

    const submitTemp = (e) => {
      e.preventDefault();
      if (!memId) return;
      // Case is optional — adults often log vitals without an illness case
      const chosenCaseId = linkedCaseId && memberActiveCases.some((c) => c.id === linkedCaseId)
        ? linkedCaseId
        : "";
      if (!tempVal && !notes.trim()) return;
      if (onQuickSaveLog) {
        onQuickSaveLog({
          caseId: chosenCaseId || null,
          memberId: memId,
          tempC: tempVal ? Number(tempVal) : null,
          notes: notes.trim(),
          symptoms: []
        });
      }
      onClose();
    };

    const submitMood = (e) => {
      e.preventDefault();
      const tag = MOOD_QUICK.find((m) => m.id === moodId) || MOOD_QUICK[0];
      if (onQuickSaveMood && memId) {
        onQuickSaveMood({
          id: "mood_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          memberId: memId,
          at: new Date().toISOString(),
          mood: tag.id,
          emoji: tag.emoji,
          label: lang === "zh" ? tag.zh : tag.en,
          notes: notes.trim()
        });
      }
      onClose();
    };

    const memberChipRow = family.length > 0 && h("div", { className: "space-y-1.5" },
      h("label", { className: "m3-field-label" }, lang === "zh" ? "家庭成員" : "Family Member"),
      h("div", { className: "flex flex-wrap gap-2" },
        family.map((m) => {
          const sel = m.id === memId;
          return h("button", {
            key: m.id,
            type: "button",
            onClick: () => setMemId(m.id),
            className: `inline-flex items-center gap-1.5 pl-0.5 pr-2.5 py-1 rounded-full border text-xs font-bold transition ${sel ? "bg-[#C89B6E] text-white border-[#C89B6E] shadow-sm" : "bg-white text-[#2C241E] border-[#E4D8EE] hover:border-[#C89B6E]/50"}`
          },
            h("span", {
              className: `w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 ${m.avatarBg || "bg-[#EFE7F5]"} ${sel ? "ring-2 ring-white/80" : ""}`
            }, m.avatarEmoji || "🧑"),
            h("span", { className: "truncate max-w-[9rem]" },
              global.formatMemberDisplay ? global.formatMemberDisplay(m) : (m.name || "—")
            )
          );
        })
      )
    );

    return h("div", {
      className: "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[90] fc-sheet-root flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop",
      onClick: onClose
    },
      h("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-label": lang === "zh" ? "快速記錄" : "Quick Log",
        className: "modal-sheet w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto m3-scroll", "data-fc-sheet": "true",
        onClick: (e) => e.stopPropagation()
      },
        h("div", { className: "flex items-center justify-between" },
          h("h3", { className: "text-base font-extrabold text-[#2C241E]" },
            lang === "zh" ? "快速記錄" : "Quick Log"
          ),
          h("button", { type: "button", onClick: onClose, className: "m3-icon-btn fc-sheet-close", "aria-label": "Close" },
            h(Icon, { name: "X", className: "w-4 h-4" })
          )
        ),

        h("div", { className: "m3-seg" },
          [
            { id: "temp", en: "Temp", zh: "體溫" },
            { id: "dose", en: `Doses (${memberPendingDoses.length})`, zh: `用藥 (${memberPendingDoses.length})` },
            { id: "care", en: "Care", zh: "照護" },
            { id: "mood", en: "Mood", zh: "心情" }
          ].map((tb) => h("button", {
            key: tb.id,
            type: "button",
            onClick: () => setTab(tb.id),
            className: tab === tb.id ? "is-active" : ""
          }, lang === "zh" ? tb.zh : tb.en))
        ),

        memberChipRow,

        tab === "temp" && h("form", { onSubmit: submitTemp, className: "space-y-3" },
          memberActiveCases.length > 0
            ? h("div", { className: "space-y-1.5" },
                h("label", { className: "m3-field-label" }, lang === "zh" ? "關聯個案（可選）" : "Link case (optional)"),
                h("select", {
                  className: "m3-input w-full text-sm",
                  value: linkedCaseId,
                  onChange: (e) => setLinkedCaseId(e.target.value)
                },
                  h("option", { value: "" }, lang === "zh" ? "不關聯個案" : "No linked case"),
                  memberActiveCases.map((c) => h("option", { key: c.id, value: c.id }, c.title || c.id))
                ),
                h("p", { className: "text-[11px] text-[#6B5E55]" }, lang === "zh" ? "預設不自動綁定個案，避免誤記到其他病症。" : "Cases are optional so readings are not tied to the wrong illness.")
              )
            : h("p", { className: "text-[11px] text-[#6B5E55]" }, lang === "zh" ? "可直接記錄體溫；無需先建立個案。" : "You can log temperature without creating a case first."),
          h("div", null,
            h("label", { className: "m3-field-label" }, lang === "zh" ? "體溫 (°C)" : "Temperature (°C)"),
            h("input", {
              type: "number",
              step: "0.1",
              min: "34",
              max: "43",
              className: "w-full",
              value: tempVal,
              onChange: (e) => setTempVal(e.target.value),
              placeholder: "37.2"
            })
          ),
          h("div", null,
            h("label", { className: "m3-field-label" }, lang === "zh" ? "備註" : "Notes"),
            h("input", {
              type: "text",
              className: "w-full",
              value: notes,
              onChange: (e) => setNotes(e.target.value),
              placeholder: lang === "zh" ? "精神、症狀或觀察…" : "Mood, symptoms or notes…"
            })
          ),
          h("button", { type: "submit", className: "w-full m3-btn-filled py-3 text-xs" },
            lang === "zh" ? "儲存記錄" : "Save Entry"
          )
        ),

        tab === "dose" && h("div", { className: "space-y-2 max-h-64 overflow-y-auto m3-scroll" },
          memberPendingDoses.length === 0
            ? h("p", { className: "text-xs text-center py-6 text-[#6B5E55]" },
                lang === "zh"
                  ? (selectedMember ? `${selectedMember.name} 今日沒有待服藥物` : "今日沒有待服藥物")
                  : (selectedMember ? `No pending doses for ${selectedMember.name} today` : "No pending doses today")
              )
            : memberPendingDoses.map((d) => h("div", {
                key: `${d.med.id}-${d.slot.doseKey}`,
                className: "rounded-2xl bg-[#EFE7F5] border border-[#D5C6E0] p-3 flex items-center justify-between gap-2"
              },
                h("div", { className: "min-w-0 flex items-start gap-2" },
                  h("span", {
                    className: `w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${(d.member && d.member.avatarBg) || "bg-white"}`
                  }, (d.member && d.member.avatarEmoji) || "🧑"),
                  h("div", { className: "min-w-0" },
                    h("p", { className: "text-xs font-bold text-[#2C241E] truncate" }, d.med.name),
                    h("p", { className: "text-[11px] text-[#6B5E55]" },
                      [
                        d.member ? (global.formatMemberDisplay ? global.formatMemberDisplay(d.member) : d.member.name) : "",
                        d.slot.time || "",
                        d.med.dosage || ""
                      ].filter(Boolean).join(" · ")
                    )
                  )
                ),
                h("div", { className: "m3-btn-group shrink-0" },
                  h("button", {
                    type: "button",
                    onClick: () => { onDoseAction && onDoseAction(d.med.id, d.slot.doseKey, "taken"); },
                    className: "is-primary"
                  }, lang === "zh" ? "服用" : "Take"),
                  h("button", {
                    type: "button",
                    onClick: () => { onDoseAction && onDoseAction(d.med.id, d.slot.doseKey, "skipped"); },
                    className: "is-muted"
                  }, lang === "zh" ? "略過" : "Skip")
                )
              ))
        ),

        tab === "care" && h("div", { className: "space-y-3" },
          !memId
            ? h("p", { className: "text-xs text-[#6B5E55] text-center py-4" }, lang === "zh" ? "請先選擇家庭成員" : "Select a family member first")
            : h(React.Fragment, null,
                h("div", { className: "space-y-1.5" },
                  h("label", { className: "m3-field-label" }, lang === "zh" ? "關聯個案（可選）" : "Link case (optional)"),
                  h("select", {
                    className: "m3-input w-full text-sm",
                    value: linkedCaseId,
                    onChange: (e) => setLinkedCaseId(e.target.value),
                    "aria-label": lang === "zh" ? "關聯個案" : "Linked case"
                  },
                    h("option", { value: "" }, lang === "zh" ? "不關聯個案" : "No linked case"),
                    memberActiveCases.map((c) => h("option", { key: c.id, value: c.id }, c.title || c.id))
                  ),
                  h("p", { className: "text-[11px] text-[#6B5E55]" }, lang === "zh" ? "預設不自動綁定個案，避免誤記到其他病症。" : "Default is no link so temperature is not tied to another case by mistake.")
                ),
                h("p", { className: "text-xs text-[#6B5E55]" },
                  lang === "zh"
                    ? (isAdultCare
                        ? `為 ${selectedMember ? (global.formatMemberDisplay ? global.formatMemberDisplay(selectedMember) : selectedMember.name) : ""} 記錄成人項目（血壓／血糖等）`
                        : `為 ${selectedMember ? (global.formatMemberDisplay ? global.formatMemberDisplay(selectedMember) : selectedMember.name) : ""} 快速記錄（依年齡顯示適用項目）`)
                    : (isAdultCare
                        ? `Adult items for ${selectedMember ? (global.formatMemberDisplay ? global.formatMemberDisplay(selectedMember) : selectedMember.name) : ""} (BP, glucose, …)`
                        : `Quick care for ${selectedMember ? (global.formatMemberDisplay ? global.formatMemberDisplay(selectedMember) : selectedMember.name) : ""} (age-appropriate actions)`)
                ),
                h("div", { className: "grid grid-cols-2 gap-2" },
                  careActions.map((a) => h("button", {
                    key: a.id,
                    type: "button",
                    onClick: () => { a.run(); },
                    className: "rounded-2xl border border-[#E4D8EE] bg-[#FFFbf5] p-3 text-left hover:border-[#C89B6E]/40 transition active:scale-[0.99]"
                  },
                    h("span", { className: "text-lg leading-none" }, a.icon),
                    h("p", { className: "text-xs font-bold text-[#2C241E] mt-1.5" }, lang === "zh" ? a.zh : a.en)
                  ))
                ),
                h("button", {
                  type: "button",
                  onClick: () => { onClose(); if (onOpenBabyCare && memId) onOpenBabyCare(memId); },
                  className: "w-full m3-btn-tonal py-2.5 text-xs"
                }, lang === "zh" ? "開啟完整照護中心" : "Open full Care Hub")
              )
        ),

        tab === "mood" && h("form", { onSubmit: submitMood, className: "space-y-3" },
          h("div", { className: "m3-mood-strip" },
            MOOD_QUICK.map((m) => h("button", {
              key: m.id,
              type: "button",
              onClick: () => setMoodId(m.id),
              className: `m3-mood-btn ${moodId === m.id ? "is-selected" : ""}`
            }, m.emoji))
          ),
          h("input", {
            type: "text",
            className: "w-full",
            value: notes,
            onChange: (e) => setNotes(e.target.value),
            placeholder: lang === "zh" ? "心情或狀態備註…" : "Mood or reflection note…"
          }),
          h("button", { type: "submit", className: "w-full m3-btn-filled py-3 text-xs" },
            lang === "zh" ? "儲存心情" : "Save Mood"
          )
        )
      )
    );
  }

  global.FamCareM3 = {
    M3CalendarRail,
    M3FamilyOverview,
    M3QuickLogSheet,
    M3CircularProgress
  };
})(typeof window !== "undefined" ? window : globalThis);
