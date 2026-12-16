/**
 * Step 6 — Baby quick-log bottom sheet (3am one-hand).
 * ≤2 taps with last-amount defaults; 64px actions; stores into existing babyEvents shape.
 * Does not rename fam_health_baby_events.
 */
(function (global) {
  "use strict";
  const React = global.React;
  const h = React.createElement;
  const { useState, useMemo } = React;

  function nowIso() {
    return new Date().toISOString();
  }

  function lastFeedAmount(events, memberId) {
    const list = (events || [])
      .filter((e) => e && e.memberId === memberId && e.type === "feed" && e.amountMl != null)
      .sort((a, b) => String(b.at || b.occurredAt || "").localeCompare(String(a.at || a.occurredAt || "")));
    return list[0] && list[0].amountMl != null ? Number(list[0].amountMl) : 120;
  }

  function lastFeedKind(events, memberId) {
    const list = (events || [])
      .filter((e) => e && e.memberId === memberId && e.type === "feed")
      .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    return (list[0] && list[0].feedKind) || "formula";
  }

  /**
   * Bottom sheet: pick type (tap 1) → confirm with prefilled values (tap 2) OR one-tap templates.
   */
  function BabyQuickLogSheet({
    open,
    onClose,
    member,
    babyEvents,
    onSave,
    lang,
    Icon
  }) {
    if (!open || !member) return null;
    const zh = lang === "zh";
    const IconEl = Icon || global.Icon;
    const [mode, setMode] = useState(null); // feed | sleep | diaper | growth | null
    const defaultMl = lastFeedAmount(babyEvents, member.id);
    const defaultKind = lastFeedKind(babyEvents, member.id);
    const [amountMl, setAmountMl] = useState(defaultMl);
    const [feedKind, setFeedKind] = useState(defaultKind);
    const [diaperType, setDiaperType] = useState("wet");
    const [weightKg, setWeightKg] = useState("");
    const [heightCm, setHeightCm] = useState("");

    const title = useMemo(() => {
      if (!mode) return zh ? "嬰兒快速記錄" : "Baby quick log";
      if (mode === "feed") return zh ? "餵奶" : "Feed";
      if (mode === "sleep") return zh ? "睡眠" : "Sleep";
      if (mode === "diaper") return zh ? "尿片" : "Diaper";
      if (mode === "growth") return zh ? "生長" : "Growth";
      return "";
    }, [mode, zh]);

    function saveEvent(payload) {
      if (typeof onSave !== "function") return;
      onSave(payload);
      setMode(null);
      if (typeof onClose === "function") onClose();
    }

    function oneTapFeed(ml, kind) {
      saveEvent({
        id: "be_" + Date.now(),
        memberId: member.id,
        type: "feed",
        feedKind: kind || "formula",
        amountMl: ml,
        at: nowIso(),
        occurredAt: nowIso()
      });
    }

    function oneTapDiaper(kind) {
      const wet = kind === "wet" || kind === "mixed";
      const dirty = kind === "dirty" || kind === "mixed";
      saveEvent({
        id: "be_" + Date.now(),
        memberId: member.id,
        type: "nappy",
        wet,
        dirty,
        diaperType: kind,
        at: nowIso(),
        occurredAt: nowIso()
      });
    }

    function oneTapSleep30() {
      const end = new Date();
      const start = new Date(end.getTime() - 30 * 60000);
      saveEvent({
        id: "be_" + Date.now(),
        memberId: member.id,
        type: "sleep",
        sleepStart: start.toISOString(),
        sleepEnd: end.toISOString(),
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        durationMin: 30,
        at: end.toISOString()
      });
    }

    const gridBtn =
      "fc-baby-action flex flex-col items-center justify-center gap-1 rounded-2xl bg-white border border-[#EADBC6] text-[#2C241E] font-bold text-sm active:scale-[0.98]";

    return h(
      "div",
      {
        className: "fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/50",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": title,
        onClick: onClose
      },
      h(
        "div",
        {
          className: "w-full max-w-lg rounded-t-3xl bg-[#FDF8F2] shadow-xl border border-[#EADBC6] p-4 space-y-3 modal-sheet", "data-fc-sheet": "true",
          onClick: (e) => e.stopPropagation()
        },
        h(
          "div",
          { className: "flex items-center justify-between" },
          h("div", null,
            h("p", { className: "text-base font-extrabold text-[#2C241E]" }, title),
            h("p", { className: "text-xs text-slate-500" }, member.name || "")
          ),
          h(
            "button",
            {
              type: "button",
              className: "min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center",
              onClick: onClose,
              "aria-label": zh ? "關閉" : "Close"
            },
            IconEl ? h(IconEl, { name: "X", className: "w-5 h-5" }) : "×"
          )
        ),

        // Level 0: category (1 tap can complete via one-tap row below)
        !mode &&
          h(
            "div",
            { className: "grid grid-cols-2 gap-3" },
            [
              ...(isInfantMember(member)
                ? [
                    ["feed", zh ? "餵奶" : "Feed", "🍼"],
                    ["diaper", zh ? "尿片" : "Diaper", "🧷"],
                    ["sleep", zh ? "睡眠" : "Sleep", "😴"],
                    ["growth", zh ? "成長" : "Growth", "📏"]
                  ]
                : [
                    ["feed", zh ? "餐食" : "Meal", "🍽"],
                    ["diaper", zh ? "排泄" : "Toilet", "🚻"],
                    ["sleep", zh ? "小睡" : "Nap", "😴"]
                  ])
            ].map(([id, label, emoji]) =>
              h(
                "button",
                {
                  key: id,
                  type: "button",
                  className: gridBtn,
                  onClick: () => {
                    if (id === "sleep") {
                      // one-tap sleep 30m default
                      oneTapSleep30();
                      return;
                    }
                    setMode(id);
                    if (id === "feed") {
                      setAmountMl(lastFeedAmount(babyEvents, member.id));
                      setFeedKind(lastFeedKind(babyEvents, member.id));
                    }
                  }
                },
                h("span", { className: "text-2xl" }, emoji),
                h("span", null, label)
              )
            )
          ),

        // One-tap feed shortcuts on home of sheet (≤2 taps total: open sheet + this)
        !mode &&
          h(
            "div",
            { className: "space-y-2" },
            h("p", { className: "text-[11px] font-bold text-slate-500 uppercase" }, zh ? "一鍵（用上次份量）" : "One-tap (last amount)"),
            h(
              "div",
              { className: "grid grid-cols-2 gap-2" },
              h(
                "button",
                {
                  type: "button",
                  className: gridBtn,
                  onClick: () => oneTapFeed(defaultMl, "formula")
                },
                zh ? "配方 " + defaultMl + "ml" : "Formula " + defaultMl + "ml"
              ),
              h(
                "button",
                {
                  type: "button",
                  className: gridBtn,
                  onClick: () => oneTapDiaper("wet")
                },
                zh ? "濕尿片" : "Wet diaper"
              )
            )
          ),

        mode === "feed" &&
          h(
            "div",
            { className: "space-y-3" },
            h(
              "div",
              { className: "flex gap-2 flex-wrap" },
              [
                ["formula", zh ? "配方" : "Formula"],
                ["breast", zh ? "母乳" : "Breast"],
                ["solid", zh ? "固體" : "Solid"]
              ].map(([k, lab]) =>
                h(
                  "button",
                  {
                    key: k,
                    type: "button",
                    className:
                      "min-h-[44px] px-3 rounded-full border text-xs font-bold " +
                      (feedKind === k ? "bg-[#C89B6E] text-white border-[#C89B6E]" : "bg-white border-slate-200"),
                    onClick: () => setFeedKind(k)
                  },
                  lab
                )
              )
            ),
            h("label", { className: "text-xs font-bold text-slate-600 block" }, zh ? "份量 (ml) — 已預填上次" : "Amount (ml) — last used"),
            h("input", {
              type: "number",
              className: "w-full min-h-[48px] rounded-xl border border-slate-200 px-3 text-base",
              value: amountMl,
              onChange: (e) => setAmountMl(parseInt(e.target.value, 10) || 0)
            }),
            h(
              "button",
              {
                type: "button",
                className: "fc-baby-action w-full bg-[#C89B6E] text-white border-0",
                onClick: () => oneTapFeed(amountMl, feedKind)
              },
              zh ? "儲存餵奶" : "Save feed"
            ),
            h(
              "button",
              { type: "button", className: "w-full text-xs text-slate-500 underline py-2", onClick: () => setMode(null) },
              zh ? "返回" : "Back"
            )
          ),

        mode === "diaper" &&
          h(
            "div",
            { className: "space-y-3" },
            h(
              "div",
              { className: "grid grid-cols-3 gap-2" },
              [
                ["wet", zh ? "濕" : "Wet"],
                ["dirty", zh ? "便" : "Dirty"],
                ["mixed", zh ? "混合" : "Mixed"]
              ].map(([k, lab]) =>
                h(
                  "button",
                  {
                    key: k,
                    type: "button",
                    className: gridBtn + (diaperType === k ? " ring-2 ring-[#C89B6E]" : ""),
                    onClick: () => oneTapDiaper(k)
                  },
                  lab
                )
              )
            ),
            h(
              "button",
              { type: "button", className: "w-full text-xs text-slate-500 underline py-2", onClick: () => setMode(null) },
              zh ? "返回" : "Back"
            )
          ),

        mode === "growth" &&
          h(
            "div",
            { className: "space-y-3" },
            h("label", { className: "text-xs font-bold text-slate-600" }, zh ? "體重 (kg)" : "Weight (kg)"),
            h("input", {
              className: "w-full min-h-[48px] rounded-xl border px-3",
              value: weightKg,
              onChange: (e) => setWeightKg(e.target.value),
              inputMode: "decimal"
            }),
            h("label", { className: "text-xs font-bold text-slate-600" }, zh ? "身高 (cm)" : "Height (cm)"),
            h("input", {
              className: "w-full min-h-[48px] rounded-xl border px-3",
              value: heightCm,
              onChange: (e) => setHeightCm(e.target.value),
              inputMode: "decimal"
            }),
            h(
              "button",
              {
                type: "button",
                className: "fc-baby-action w-full bg-[#C89B6E] text-white border-0",
                onClick: () =>
                  saveEvent({
                    id: "be_" + Date.now(),
                    memberId: member.id,
                    type: "growth",
                    weightKg: weightKg ? parseFloat(weightKg) : null,
                    heightCm: heightCm ? parseFloat(heightCm) : null,
                    headCm: null,
                    measuredAt: nowIso(),
                    at: nowIso()
                  })
              },
              zh ? "儲存生長" : "Save growth"
            ),
            h(
              "button",
              { type: "button", className: "w-full text-xs text-slate-500 underline py-2", onClick: () => setMode(null) },
              zh ? "返回" : "Back"
            )
          )
      )
    );
  }


  function isInfantMember(member) {
    // T2 fail-closed: unknown / missing member is not infant care
    if (!member) return false;
    const age = typeof global.getMemberAge === "function"
      ? global.getMemberAge(member)
      : (typeof member.age === "number" ? member.age : parseInt(member.age, 10));
    if (age != null && !isNaN(age) && age >= 0 && age <= 130) return age <= 3;
    const role = typeof member.role === "string" ? member.role.trim().toLowerCase() : "";
    if (role === "baby" || role === "infant") return true;
    if (role === "child" || role === "adult" || role === "elder") return false;
    const rel = String(member.relation || "").toLowerCase();
    return rel.indexOf("嬰兒") >= 0 || rel === "baby" || rel.indexOf("infant") >= 0;
  }
  function relativeTime(iso, lang, now) {
    if (!iso) return lang === "zh" ? "—" : "—";
    const t = new Date(iso).getTime();
    if (isNaN(t)) return String(iso).slice(0, 16);
    const n = (now || new Date()).getTime();
    const sec = Math.round((n - t) / 1000);
    const zh = lang === "zh";
    if (sec < 45) return zh ? "啱啱" : "just now";
    if (sec < 3600) {
      const m = Math.max(1, Math.round(sec / 60));
      return zh ? m + " 分鐘前" : m + " min ago";
    }
    if (sec < 86400) {
      const h = Math.max(1, Math.round(sec / 3600));
      return zh ? h + " 小時前" : h + "h ago";
    }
    const d = Math.max(1, Math.round(sec / 86400));
    return zh ? d + " 日前" : d + "d ago";
  }

  function eventOccurredAt(ev) {
    if (!ev) return "";
    return ev.at || ev.occurredAt || ev.measuredAt || ev.sleepEnd || ev.sleepStart || "";
  }

  function eventFilterType(ev) {
    if (!ev) return "other";
    if (ev.type === "feed") return "feed";
    if (ev.type === "nappy" || ev.type === "diaper") return "diaper";
    if (ev.type === "sleep") return "sleep";
    if (ev.type === "growth") return "growth";
    return "other";
  }

  function filterMemberEvents(events, memberId, filter) {
    const list = (events || []).filter((e) => e && e.memberId === memberId);
    const sorted = list.slice().sort((a, b) => String(eventOccurredAt(b)).localeCompare(String(eventOccurredAt(a))));
    if (!filter || filter === "all") return sorted;
    return sorted.filter((e) => eventFilterType(e) === filter);
  }

  function eventLabel(ev, lang) {
    const zh = lang === "zh";
    if (!ev) return "";
    if (ev.type === "feed") {
      const kind = ev.feedKind === "breast" ? (zh ? "母乳" : "Breast") : ev.feedKind === "solid" ? (zh ? "固體" : "Solid") : (zh ? "配方" : "Formula");
      const amt = ev.amountMl != null ? " " + ev.amountMl + "ml" : "";
      return (zh ? "餵奶 · " : "Feed · ") + kind + amt;
    }
    if (ev.type === "nappy" || ev.type === "diaper") {
      if (ev.diaperType === "mixed" || (ev.wet && ev.dirty)) return zh ? "尿片 · 混合" : "Diaper · mixed";
      if (ev.dirty) return zh ? "尿片 · 便" : "Diaper · dirty";
      return zh ? "尿片 · 濕" : "Diaper · wet";
    }
    if (ev.type === "sleep") {
      const mins = ev.durationMin != null ? ev.durationMin : null;
      return zh ? ("睡眠" + (mins != null ? " · " + mins + " 分" : "")) : ("Sleep" + (mins != null ? " · " + mins + "m" : ""));
    }
    if (ev.type === "growth") {
      const bits = [];
      if (ev.weightKg != null) bits.push(ev.weightKg + "kg");
      if (ev.heightCm != null) bits.push(ev.heightCm + "cm");
      return (zh ? "生長" : "Growth") + (bits.length ? " · " + bits.join(" ") : "");
    }
    return ev.type || "";
  }

  function BabyMemberSection({ member, babyEvents, lang, onQuickLog, Icon }) {
    if (!member) return null;
    const [filter, setFilter] = useState("all");
    const zh = lang === "zh";
    const filtered = filterMemberEvents(babyEvents, member.id, filter);
    const filters = [
      ["all", zh ? "全部" : "All"],
      ["feed", zh ? "餵奶" : "Feed"],
      ["diaper", zh ? "尿片" : "Diaper"],
      ["sleep", zh ? "睡眠" : "Sleep"],
      ["growth", zh ? "生長" : "Growth"]
    ];
    const IconEl = Icon || global.Icon;
    return h("div", { className: "neo-card p-4 space-y-3 mt-4", id: "member-baby-section" },
      h("div", { className: "flex items-center justify-between gap-2" },
        h("h3", { className: "text-sm font-extrabold text-[#2C241E]" }, zh ? "嬰兒護理記錄" : "Baby care history"),
        onQuickLog && h("button", {
          type: "button",
          className: "min-h-[44px] px-3 rounded-xl bg-[#C89B6E] text-white text-xs font-bold",
          onClick: () => onQuickLog(member.id)
        }, zh ? "快速記錄" : "Quick log")
      ),
      h("div", { className: "flex flex-wrap gap-1.5" },
        filters.map(([id, lab]) =>
          h("button", {
            key: id,
            type: "button",
            onClick: () => setFilter(id),
            className: "min-h-[36px] px-2.5 rounded-full text-[11px] font-bold border " + (filter === id ? "bg-[#C89B6E] text-white border-[#C89B6E]" : "bg-white text-slate-600 border-slate-200")
          }, lab)
        )
      ),
      filtered.length === 0
        ? h("p", { className: "text-xs text-slate-500 py-2" }, zh ? "未有記錄。可用快速記錄新增。" : "No entries yet. Use quick log to add.")
        : h("ul", { className: "space-y-2 max-h-72 overflow-y-auto" },
            filtered.slice(0, 40).map((ev) =>
              h("li", {
                key: ev.id || eventOccurredAt(ev),
                className: "flex items-start justify-between gap-2 rounded-xl border border-[#EADBC6] bg-white px-3 py-2.5"
              },
                h("div", { className: "min-w-0" },
                  h("p", { className: "text-sm font-semibold text-[#2C241E]" }, eventLabel(ev, lang)),
                  h("p", { className: "text-[11px] text-slate-500 mt-0.5" }, relativeTime(eventOccurredAt(ev), lang))
                )
              )
            )
          )
    );
  }


  global.FamCareBabyQuickLog = {
    BabyQuickLogSheet,
    BabyMemberSection,
    lastFeedAmount,
    lastFeedKind,
    relativeTime,
    filterMemberEvents,
    eventLabel,
    eventOccurredAt
  };
})(typeof window !== "undefined" ? window : globalThis);
