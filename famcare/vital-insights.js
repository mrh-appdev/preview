/**
 * FamCare vital-insights.js — offline pure-function adult vital insights engine
 * No network, no commercial libraries. Browser (window.FamCareVitalInsights) + Node (module.exports).
 *
 * Reference ranges (general adult education ranges, not personalised medical advice):
 * - BP (mmHg): normal <130/<80; elevated 130–139 or 80–89; high ≥140 or ≥90; crisis ≥180 or ≥120; low <90/<60
 * - Heart rate (bpm resting): normal 50–100; high >100; low <50; attention <40 or >120
 * - Glucose (mmol/L): fasting normal 3.9–6.9; post-meal / unspecified treat ≥11.1 high, <3.9 low
 * - Temperature (°C oral-ish): normal <37.5; elevated 37.5–37.9; fever 38–38.9; high ≥39
 * - SpO2 (%): normal ≥95; low 90–94; attention <90
 *
 * Always pair classification with icon+label (never colour-only). Include disclaimer in UI.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FamCareVitalInsights = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DISCLAIMER_ZH = "僅供記錄與參考，唔代替醫療診斷。如有不適請諮詢醫生。";
  var DISCLAIMER_EN = "For personal logging only — not a medical diagnosis. Seek professional care if unwell.";

  var REF = {
    bp: {
      zh: "成人參考：正常約 <130 / <80 mmHg；≥140 或 ≥90 偏高；≥180 或 ≥120 需緊急評估；<90 / <60 偏低。",
      en: "Adult ref.: normal about <130/<80 mmHg; high ≥140 or ≥90; crisis ≥180 or ≥120; low <90/<60."
    },
    hr: {
      zh: "成人靜息心跳參考：約 50–100 bpm；>100 偏高；<50 偏低；<40 或 >120 需注意。",
      en: "Adult resting HR ref.: about 50–100 bpm; high >100; low <50; attention <40 or >120."
    },
    glucose: {
      zh: "血糖參考（mmol/L）：空腹約 3.9–6.9；餐後／未指定 ≥11.1 偏高；<3.9 偏低。個人目標以醫生為準。",
      en: "Glucose ref. (mmol/L): fasting about 3.9–6.9; post-meal/unspecified ≥11.1 high; <3.9 low. Personal targets follow your clinician."
    },
    temp: {
      zh: "體溫參考：<37.5 正常；37.5–37.9 偏高；38–38.9 發燒；≥39 高燒。",
      en: "Temp ref.: <37.5 normal; 37.5–37.9 elevated; 38–38.9 fever; ≥39 high fever."
    },
    spo2: {
      zh: "血氧參考：≥95% 正常；90–94% 偏低；<90% 需注意。",
      en: "SpO₂ ref.: ≥95% normal; 90–94% low; <90% needs attention."
    }
  };

  var TIPS = {
    bp: {
      zh: "量度前休息 5 分鐘，坐姿、手臂與心臟同高，勿交談；連續兩次取平均更穩。",
      en: "Rest 5 minutes first; sit, cuff at heart level, no talking; average two readings."
    },
    hr: {
      zh: "靜息量度較準：坐定幾分鐘後再量；剛運動或飲咖啡會令心跳加快。",
      en: "Measure at rest after a few quiet minutes; exercise or caffeine raises rate."
    },
    glucose: {
      zh: "依試紙／儀器說明操作；記錄空腹或餐後有助解讀。低血糖時先安全補糖再覆查。",
      en: "Follow meter instructions; note fasting vs post-meal. If low, treat safely then recheck."
    },
    temp: {
      zh: "量度前避免熱飲／劇烈運動；依耳溫／額溫／口溫儀器說明使用。",
      en: "Avoid hot drinks or hard exercise before measuring; follow device instructions."
    },
    spo2: {
      zh: "手指清潔溫暖，套穩後靜待讀數穩定；指甲油可能影響光學讀數。",
      en: "Warm clean finger, keep still until stable; nail polish can affect optical readings."
    }
  };

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function clsBundle(key, labelZh, labelEn, icon) {
    var map = {
      normal: "text-emerald-700 bg-emerald-50 border-emerald-300",
      elevated: "text-amber-700 bg-amber-50 border-amber-300",
      high: "text-orange-700 bg-orange-50 border-orange-300",
      low: "text-sky-700 bg-sky-50 border-sky-300",
      attention: "text-red-700 bg-red-50 border-red-300",
      crisis: "text-red-800 bg-red-100 border-red-400",
      na: "text-slate-500 bg-slate-50 border-slate-200"
    };
    return {
      key: key,
      labelZh: labelZh,
      labelEn: labelEn,
      icon: icon || "Activity",
      cls: map[key] || map.na
    };
  }

  function classifyBP(sys, dia) {
    var s = num(sys), d = num(dia);
    if (s == null && d == null) return clsBundle("na", "—", "—", "Activity");
    s = s == null ? 0 : s;
    d = d == null ? 0 : d;
    if (s >= 180 || d >= 120) return clsBundle("crisis", "緊急", "Crisis", "AlertCircle");
    if (s >= 140 || d >= 90) return clsBundle("high", "偏高", "High", "AlertCircle");
    if (s >= 130 || d >= 80) return clsBundle("elevated", "略高", "Elevated", "Activity");
    if ((s > 0 && s < 90) || (d > 0 && d < 60)) return clsBundle("low", "偏低", "Low", "Activity");
    return clsBundle("normal", "正常", "Normal", "CheckCircle2");
  }

  function classifyHR(bpm) {
    var n = num(bpm);
    if (n == null) return clsBundle("na", "—", "—", "HeartPulse");
    if (n > 120 || n < 40) return clsBundle("attention", "需注意", "Seek care", "AlertCircle");
    if (n > 100) return clsBundle("high", "偏高", "High", "Activity");
    if (n < 50) return clsBundle("low", "偏低", "Low", "Activity");
    return clsBundle("normal", "正常", "Normal", "CheckCircle2");
  }

  function classifyGlucose(mmol, context) {
    var n = num(mmol);
    if (n == null) return clsBundle("na", "—", "—", "Activity");
    var fasting = context === "fasting";
    if (fasting) {
      if (n >= 7.0) return clsBundle("high", "偏高", "High", "AlertCircle");
      if (n < 3.9) return clsBundle("low", "偏低", "Low", "AlertCircle");
      return clsBundle("normal", "正常", "Normal", "CheckCircle2");
    }
    if (n >= 11.1) return clsBundle("high", "偏高", "High", "AlertCircle");
    if (n < 3.9) return clsBundle("low", "偏低", "Low", "AlertCircle");
    return clsBundle("normal", "正常", "Normal", "CheckCircle2");
  }

  function classifyTemp(tempC) {
    var t = num(tempC);
    if (t == null) return clsBundle("na", "—", "—", "Thermometer");
    if (t >= 39) return clsBundle("high", "高燒", "High fever", "AlertCircle");
    if (t >= 38) return clsBundle("elevated", "發燒", "Fever", "Activity");
    if (t >= 37.5) return clsBundle("elevated", "偏高", "Elevated", "Activity");
    if (t < 35) return clsBundle("low", "偏低", "Low", "Activity");
    return clsBundle("normal", "正常", "Normal", "CheckCircle2");
  }

  function classifySpO2(pct) {
    var n = num(pct);
    if (n == null) return clsBundle("na", "—", "—", "Activity");
    if (n < 90) return clsBundle("attention", "需注意", "Seek care", "AlertCircle");
    if (n < 95) return clsBundle("low", "偏低", "Low", "Activity");
    return clsBundle("normal", "正常", "Normal", "CheckCircle2");
  }

  function nextStepFor(kind, key, lang) {
    var zh = lang === "zh";
    if (key === "crisis" || key === "attention") {
      if (kind === "bp") return zh ? "若同時有胸痛、呼吸困難或神經症狀，請立即求醫或打 999。" : "If chest pain, breathlessness, or neurological symptoms, seek care or call emergency now.";
      if (kind === "hr") return zh ? "持續心悸、胸痛或暈厥感應求醫；緊急情況打 999。" : "Seek care for ongoing palpitations, chest pain, or fainting; call emergency if severe.";
      if (kind === "spo2") return zh ? "血氧明顯偏低且有呼吸困難時應盡快求醫或打 999。" : "Markedly low SpO₂ with breathlessness needs urgent care or emergency services.";
      if (kind === "glucose") return zh ? "嚴重低血糖／高血糖症狀應立即處理並求醫。" : "Severe hypo/hyper symptoms need prompt treatment and medical care.";
      return zh ? "請盡快諮詢醫生或前往急症。" : "Contact a doctor or urgent care promptly.";
    }
    if (key === "high" || key === "elevated") {
      return zh ? "複查一次並記錄情境；若連續偏高，與家庭醫生討論。" : "Recheck and note context; if repeatedly high, discuss with your doctor.";
    }
    if (key === "low") {
      return zh ? "注意有否頭暈等症狀；複查並在不適時求醫。" : "Watch for dizziness; recheck and seek care if unwell.";
    }
    return zh ? "保持現有記錄習慣即可。" : "Keep logging as usual.";
  }

  function interpretLine(kind, classification, valueLabel, lang) {
    var zh = lang === "zh";
    var label = zh ? classification.labelZh : classification.labelEn;
    if (classification.key === "na") {
      return zh ? "尚未有此讀數。" : "No reading yet.";
    }
    return zh
      ? (valueLabel + " → " + label + "。")
      : (valueLabel + " → " + label + ".");
  }

  function emptyState(kind, lang) {
    var ref = REF[kind] || REF.temp;
    var tip = TIPS[kind] || TIPS.temp;
    return {
      classification: clsBundle("na", "—", "—", "Activity"),
      insight: lang === "zh" ? "暫無記錄。可先了解參考範圍與量度貼士。" : "No logs yet. See reference range and measuring tips.",
      reference: lang === "zh" ? ref.zh : ref.en,
      tip: lang === "zh" ? tip.zh : tip.en,
      nextStep: lang === "zh" ? "準備好後記錄一筆即可。" : "Log a reading when ready.",
      trend: null,
      redFlag: false
    };
  }

  function isRedFlag(kind, classification, extraSymptoms) {
    if (classification.key === "crisis" || classification.key === "attention") return true;
    if (extraSymptoms) {
      var s = String(extraSymptoms).toLowerCase();
      if (/chest|胸痛|breath|呼吸困難|shortness|晕|暈|faint|stroke|中風/.test(s)) return true;
    }
    return false;
  }

  /**
   * series: array of { at|timestamp, value } or for BP { at, sys, dia }
   * newest first or any order — sorted inside.
   */
  function trendStats(series, extractFn) {
    if (!series || !series.length) return null;
    var points = series.map(function (row) {
      var v = extractFn(row);
      var t = row.at || row.timestamp || row.date || null;
      return { v: v, t: t ? new Date(t).getTime() : 0 };
    }).filter(function (p) { return p.v != null && !isNaN(p.v); });
    if (!points.length) return null;
    points.sort(function (a, b) { return b.t - a.t; });
    if (points.length === 1) {
      return { single: true, latest: points[0].v, prev: null, delta: null, avg7: points[0].v, max7: points[0].v, min7: points[0].v, abnormal7: 0, count7: 1 };
    }
    var latest = points[0].v;
    var prev = points[1].v;
    var weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    var week = points.filter(function (p) { return !p.t || p.t >= weekAgo; });
    if (!week.length) week = points.slice(0, Math.min(7, points.length));
    var sum = 0, max = -Infinity, min = Infinity;
    week.forEach(function (p) {
      sum += p.v;
      if (p.v > max) max = p.v;
      if (p.v < min) min = p.v;
    });
    return {
      single: false,
      latest: latest,
      prev: prev,
      delta: latest - prev,
      avg7: sum / week.length,
      max7: max,
      min7: min,
      count7: week.length,
      abnormal7: 0 // filled by caller with classifier
    };
  }

  function formatTrend(trend, unit, lang, abnormalCount) {
    if (!trend) return lang === "zh" ? "暫未有趨勢" : "No trend yet";
    if (trend.single) return lang === "zh" ? "暫未有趨勢（只有一筆）" : "No trend yet (single reading)";
    var zh = lang === "zh";
    var dir = trend.delta === 0 ? (zh ? "與上次相若" : "similar to last") :
      trend.delta > 0 ? (zh ? ("較上次 +" + round1(trend.delta) + (unit || "")) : ("+" + round1(trend.delta) + (unit || "") + " vs last")) :
        (zh ? ("較上次 " + round1(trend.delta) + (unit || "")) : (round1(trend.delta) + (unit || "") + " vs last"));
    var ab = abnormalCount != null ? abnormalCount : trend.abnormal7;
    return zh
      ? (dir + " · 近7日均 " + round1(trend.avg7) + "（高 " + round1(trend.max7) + " / 低 " + round1(trend.min7) + "）" + (ab ? " · 異常 " + ab + " 次" : ""))
      : (dir + " · 7-day avg " + round1(trend.avg7) + " (max " + round1(trend.max7) + " / min " + round1(trend.min7) + ")" + (ab ? " · " + ab + " abnormal" : ""));
  }

  function round1(n) {
    if (n == null || isNaN(n)) return "—";
    return Math.round(n * 10) / 10;
  }

  function insightBP(reading, history, lang, extraSymptoms) {
    lang = lang === "zh" ? "zh" : "en";
    if (!reading || (num(reading.bpSys) == null && num(reading.sys) == null && num(reading.bpDia) == null && num(reading.dia) == null)) {
      return emptyState("bp", lang);
    }
    var sys = reading.bpSys != null ? reading.bpSys : reading.sys;
    var dia = reading.bpDia != null ? reading.bpDia : reading.dia;
    var c = classifyBP(sys, dia);
    var valueLabel = (num(sys) != null ? sys : "—") + "/" + (num(dia) != null ? dia : "—") + " mmHg";
    var series = (history || []).map(function (h) {
      return { at: h.timestamp || h.at, v: num(h.bpSys != null ? h.bpSys : h.sys) };
    });
    var trend = trendStats(series, function (r) { return r.v; });
    var ab = 0;
    if (history && history.length) {
      history.forEach(function (h) {
        var k = classifyBP(h.bpSys != null ? h.bpSys : h.sys, h.bpDia != null ? h.bpDia : h.dia).key;
        if (k !== "normal" && k !== "na") ab += 1;
      });
    }
    if (trend) trend.abnormal7 = ab;
    var red = isRedFlag("bp", c, extraSymptoms);
    return {
      kind: "bp",
      classification: c,
      insight: interpretLine("bp", c, valueLabel, lang),
      reference: lang === "zh" ? REF.bp.zh : REF.bp.en,
      tip: lang === "zh" ? TIPS.bp.zh : TIPS.bp.en,
      nextStep: nextStepFor("bp", c.key, lang),
      trendText: formatTrend(trend, "", lang, ab),
      trend: trend,
      redFlag: red,
      redFlagMessage: red
        ? (lang === "zh" ? "血壓讀數偏離平常範圍。若有胸痛、呼吸困難或半身無力，請立即求醫或打 999。" : "Blood pressure is outside the usual range. With chest pain, breathlessness, or weakness, seek care or call emergency.")
        : null,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  function insightHR(reading, history, lang, extraSymptoms) {
    lang = lang === "zh" ? "zh" : "en";
    var v = reading && (reading.heartRate != null ? reading.heartRate : reading.hr);
    if (num(v) == null) return emptyState("hr", lang);
    var c = classifyHR(v);
    var valueLabel = v + " bpm";
    var series = (history || []).map(function (h) {
      return { at: h.timestamp || h.at, v: num(h.heartRate != null ? h.heartRate : h.hr) };
    });
    var trend = trendStats(series, function (r) { return r.v; });
    var ab = 0;
    (history || []).forEach(function (h) {
      var k = classifyHR(h.heartRate != null ? h.heartRate : h.hr).key;
      if (k !== "normal" && k !== "na") ab += 1;
    });
    var red = isRedFlag("hr", c, extraSymptoms);
    return {
      kind: "hr",
      classification: c,
      insight: interpretLine("hr", c, valueLabel, lang),
      reference: lang === "zh" ? REF.hr.zh : REF.hr.en,
      tip: lang === "zh" ? TIPS.hr.zh : TIPS.hr.en,
      nextStep: nextStepFor("hr", c.key, lang),
      trendText: formatTrend(trend, " bpm", lang, ab),
      trend: trend,
      redFlag: red,
      redFlagMessage: red
        ? (lang === "zh" ? "心跳讀數需留意。若胸痛、暈厥或呼吸困難，請求醫或打 999。" : "Heart rate needs attention. With chest pain, fainting, or breathlessness, seek care or call emergency.")
        : null,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  function insightGlucose(reading, history, lang, extraSymptoms) {
    lang = lang === "zh" ? "zh" : "en";
    var v = reading && reading.glucose;
    if (num(v) == null) return emptyState("glucose", lang);
    var ctx = reading.glucoseContext || reading.context || "unspecified";
    var c = classifyGlucose(v, ctx);
    var ctxLabel = ctx === "fasting" ? (lang === "zh" ? "空腹" : "fasting") : ctx === "postprandial" ? (lang === "zh" ? "餐後" : "post-meal") : (lang === "zh" ? "未指定" : "unspecified");
    var valueLabel = v + " mmol/L (" + ctxLabel + ")";
    var series = (history || []).map(function (h) {
      return { at: h.timestamp || h.at, v: num(h.glucose) };
    });
    var trend = trendStats(series, function (r) { return r.v; });
    var ab = 0;
    (history || []).forEach(function (h) {
      var k = classifyGlucose(h.glucose, h.glucoseContext || h.context).key;
      if (k !== "normal" && k !== "na") ab += 1;
    });
    var red = isRedFlag("glucose", c, extraSymptoms);
    return {
      kind: "glucose",
      classification: c,
      insight: interpretLine("glucose", c, valueLabel, lang),
      reference: lang === "zh" ? REF.glucose.zh : REF.glucose.en,
      tip: lang === "zh" ? TIPS.glucose.zh : TIPS.glucose.en,
      nextStep: nextStepFor("glucose", c.key, lang),
      trendText: formatTrend(trend, "", lang, ab),
      trend: trend,
      redFlag: red,
      redFlagMessage: red
        ? (lang === "zh" ? "血糖明顯異常。若意識不清或持續嘔吐，請立即求醫。" : "Glucose is markedly abnormal. If confused or vomiting, seek urgent care.")
        : null,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  function insightTemp(reading, history, lang, extraSymptoms) {
    lang = lang === "zh" ? "zh" : "en";
    var v = reading && (reading.tempC != null ? reading.tempC : reading.temp);
    if (num(v) == null) return emptyState("temp", lang);
    var c = classifyTemp(v);
    var valueLabel = v + "°C";
    var series = (history || []).map(function (h) {
      return { at: h.timestamp || h.at, v: num(h.tempC != null ? h.tempC : h.temp) };
    });
    var trend = trendStats(series, function (r) { return r.v; });
    var ab = 0;
    (history || []).forEach(function (h) {
      var k = classifyTemp(h.tempC != null ? h.tempC : h.temp).key;
      if (k !== "normal" && k !== "na") ab += 1;
    });
    var red = isRedFlag("temp", c, extraSymptoms) || c.key === "high";
    return {
      kind: "temp",
      classification: c,
      insight: interpretLine("temp", c, valueLabel, lang),
      reference: lang === "zh" ? REF.temp.zh : REF.temp.en,
      tip: lang === "zh" ? TIPS.temp.zh : TIPS.temp.en,
      nextStep: nextStepFor("temp", c.key === "high" ? "attention" : c.key, lang),
      trendText: formatTrend(trend, "°C", lang, ab),
      trend: trend,
      redFlag: red && c.key === "high",
      redFlagMessage: (red && c.key === "high")
        ? (lang === "zh" ? "高燒需密切觀察；嬰兒／長者或伴隨劇烈症狀應求醫。" : "High fever needs close watch; infants, older adults, or severe symptoms warrant medical care.")
        : null,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  function insightSpO2(reading, history, lang, extraSymptoms) {
    lang = lang === "zh" ? "zh" : "en";
    var v = reading && (reading.spo2 != null ? reading.spo2 : reading.spO2);
    if (num(v) == null) return emptyState("spo2", lang);
    var c = classifySpO2(v);
    var valueLabel = v + "%";
    var series = (history || []).map(function (h) {
      return { at: h.timestamp || h.at, v: num(h.spo2 != null ? h.spo2 : h.spO2) };
    });
    var trend = trendStats(series, function (r) { return r.v; });
    var ab = 0;
    (history || []).forEach(function (h) {
      var k = classifySpO2(h.spo2 != null ? h.spo2 : h.spO2).key;
      if (k !== "normal" && k !== "na") ab += 1;
    });
    var red = isRedFlag("spo2", c, extraSymptoms);
    return {
      kind: "spo2",
      classification: c,
      insight: interpretLine("spo2", c, valueLabel, lang),
      reference: lang === "zh" ? REF.spo2.zh : REF.spo2.en,
      tip: lang === "zh" ? TIPS.spo2.zh : TIPS.spo2.en,
      nextStep: nextStepFor("spo2", c.key, lang),
      trendText: formatTrend(trend, "%", lang, ab),
      trend: trend,
      redFlag: red,
      redFlagMessage: red
        ? (lang === "zh" ? "血氧偏低。若呼吸困難或嘴唇發紫，請立即求醫或打 999。" : "SpO₂ is low. With breathlessness or blue lips, seek care or call emergency.")
        : null,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  /** Summarise a log row into multi-metric insights */
  function insightsForLog(log, historyLogs, lang) {
    historyLogs = historyLogs || [];
    return {
      bp: insightBP(log, historyLogs, lang),
      hr: insightHR(log, historyLogs, lang),
      glucose: insightGlucose(log, historyLogs, lang),
      temp: insightTemp(log, historyLogs, lang),
      spo2: insightSpO2(log, historyLogs, lang),
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  /** Any abnormal among latest member logs (for summary / Today soft alert) */
  function memberAbnormalSummary(logs, lang) {
    lang = lang === "zh" ? "zh" : "en";
    var list = (logs || []).slice().sort(function (a, b) {
      return new Date(b.timestamp || b.at || 0) - new Date(a.timestamp || a.at || 0);
    });
    if (!list.length) {
      return { hasAbnormal: false, calmText: lang === "zh" ? "近期未有異常生命徵象記錄" : "No recent abnormal vital logs", items: [] };
    }
    var latest = list[0];
    var pack = insightsForLog(latest, list, lang);
    var items = [];
    ["bp", "hr", "glucose", "temp", "spo2"].forEach(function (k) {
      var ins = pack[k];
      if (ins && ins.classification && ins.classification.key !== "normal" && ins.classification.key !== "na") {
        items.push({ kind: k, classification: ins.classification, insight: ins.insight, redFlag: !!ins.redFlag });
      }
    });
    return {
      hasAbnormal: items.length > 0,
      calmText: lang === "zh" ? "最近一次生命徵象大致平穩" : "Latest vitals look steady",
      items: items,
      latest: latest,
      disclaimer: lang === "zh" ? DISCLAIMER_ZH : DISCLAIMER_EN
    };
  }

  return {
    DISCLAIMER_ZH: DISCLAIMER_ZH,
    DISCLAIMER_EN: DISCLAIMER_EN,
    REF: REF,
    TIPS: TIPS,
    classifyBP: classifyBP,
    classifyHR: classifyHR,
    classifyGlucose: classifyGlucose,
    classifyTemp: classifyTemp,
    classifySpO2: classifySpO2,
    insightBP: insightBP,
    insightHR: insightHR,
    insightGlucose: insightGlucose,
    insightTemp: insightTemp,
    insightSpO2: insightSpO2,
    insightsForLog: insightsForLog,
    memberAbnormalSummary: memberAbnormalSummary,
    formatTrend: formatTrend,
    trendStats: trendStats
  };
});
