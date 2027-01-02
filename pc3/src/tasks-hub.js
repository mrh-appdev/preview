(function (global) {
  'use strict';

  var _ctx = null;
  function init(ctx) {
    _ctx = ctx || {};
  }
  function c() {
    if (!_ctx) throw new Error('PCTasksHub not initialized');
    return _ctx;
  }

  function getDeviceId() {
    try {
      var id = localStorage.getItem('pc_device_id_v1');
      if (!id) {
        id = 'dev_' + c().uid('d');
        localStorage.setItem('pc_device_id_v1', id);
      }
      return id;
    } catch (_) {
      return 'dev_local';
    }
  }

  function makeOutboxOp(entityId, op, payload, entityType) {
    var nowFn = c().now;
    var ts = Date.now();
    var revKey = 'pc_local_rev_v1';
    var rev = 1;
    try {
      rev = (parseInt(localStorage.getItem(revKey) || '0', 10) || 0) + 1;
      localStorage.setItem(revKey, String(rev));
    } catch (_) {}
    return {
      opId: 'op_' + c().uid('ob'),
      entityId: entityId || '',
      entityType: entityType || 'task',
      taskId: entityId || '', // backward compat
      op: op || 'update',
      payload: payload || {},
      deviceId: getDeviceId(),
      rev: rev,
      ts: ts,
      updatedAt: nowFn(),
      deletedAt: (payload && payload.deletedAt) || null
    };
  }

  function snoozePresets() {
    var n = new Date();
    var h1 = new Date(n.getTime() + 60 * 60 * 1000);
    var eve = new Date(n);
    eve.setHours(18, 0, 0, 0);
    if (eve.getTime() <= n.getTime()) eve.setDate(eve.getDate() + 1);
    var tom = new Date(n);
    tom.setDate(tom.getDate() + 1);
    tom.setHours(9, 0, 0, 0);
    var mon = new Date(n);
    var day = mon.getDay();
    var add = day === 0 ? 1 : day === 1 ? 7 : 8 - day;
    mon.setDate(mon.getDate() + add);
    mon.setHours(9, 0, 0, 0);
    return [
      { id: '1h', label: '1 hour', iso: h1.toISOString() },
      { id: '18:00', label: 'Later today (18:00)', iso: eve.toISOString() },
      { id: 'tom', label: 'Tomorrow 09:00', iso: tom.toISOString() },
      { id: 'mon', label: 'Next Mon 09:00', iso: mon.toISOString() }
    ];
  }

  async function snoozeTask(taskId, untilISO) {
    var x = c();
    var S = x.getState();
    var task = (S.allTasks || []).find(function (t) { return t.id === taskId; }) || await x.dbGet('tasks', taskId);
    if (!task) return null;
    x.ensureRemindFields(task);
    var snap = JSON.parse(JSON.stringify(task));
    /* Snooze must NOT change dueDate — only snoozeUntil / nextRemindAt / remindState / snoozeCount */
    task.snoozeUntil = untilISO;
    task.remindState = 'snoozed';
    task.nextRemindAt = untilISO;
    task.snoozeCount = (Number(task.snoozeCount) || 0) + 1;
    task.decisionReason = null;
    if (task.deletedAt) delete task.deletedAt;
    task.fields = Object.assign({}, task.fields, { modified: x.now().replace('T', ' ').slice(0, 16) });
    await x.dbAtomicBatch({
      writes: [
        { store: 'task_outbox', rec: makeOutboxOp(taskId, 'snooze', { snoozeUntil: untilISO, snoozeCount: task.snoozeCount }) },
        { store: 'tasks', rec: task }
      ]
    });
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return snap;
  }

  async function delegateTask(taskId, assignee, followUpAt) {
    var x = c();
    var S = x.getState();
    var task = (S.allTasks || []).find(function (t) { return t.id === taskId; }) || await x.dbGet('tasks', taskId);
    if (!task) return null;
    x.ensureRemindFields(task);
    var snap = JSON.parse(JSON.stringify(task));
    var cleanWho = String(assignee || '').trim();
    var cleanFu = String(followUpAt || '').slice(0, 10);
    task.assignee = cleanWho;
    task.waitingFor = cleanWho;
    task.followUpAt = /^\d{4}-\d{2}-\d{2}$/.test(cleanFu) ? cleanFu : null;
    task.snoozeUntil = null;
    task.decisionReason = null;
    task.fields = Object.assign({}, task.fields, {
      status: 'waiting',
      waitingFor: cleanWho,
      modified: x.now().replace('T', ' ').slice(0, 16)
    });
    var fIso = task.followUpAt ? x.followUpLocalISO(task.followUpAt) : null;
    task.nextRemindAt = fIso || null;
    task.remindState = fIso ? 'scheduled' : 'none';
    await x.dbAtomicBatch({
      writes: [
        { store: 'task_outbox', rec: makeOutboxOp(taskId, 'delegate', { assignee: cleanWho, followUpAt: task.followUpAt }) },
        { store: 'tasks', rec: task }
      ]
    });
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return snap;
  }

  async function rescheduleTask(taskId, dueDate, dueTime, opts) {
    var x = c();
    var S = x.getState();
    var o = opts || {};
    var task = (S.allTasks || []).find(function (t) { return t.id === taskId; }) || await x.dbGet('tasks', taskId);
    if (!task) return null;
    x.ensureRemindFields(task);
    var snap = JSON.parse(JSON.stringify(task));
    var dPart = String(dueDate || '').slice(0, 10);
    var tPart = dueTime ? String(dueTime).slice(0, 5) : null;
    task.fields = Object.assign({}, task.fields, {
      dueDate: dPart,
      dueTime: tPart,
      modified: x.now().replace('T', ' ').slice(0, 16)
    });
    if (o.followUpAt !== undefined) {
      task.followUpAt = o.followUpAt ? String(o.followUpAt).slice(0, 10) : null;
    } else if (x.isWaitingOrDelegated(task) && dPart) {
      task.followUpAt = dPart;
    }
    task.snoozeUntil = o.snoozeUntil || null;
    if (o.fromSnooze) {
      task.snoozeCount = (Number(task.snoozeCount) || 0) + 1;
    }
    task.decisionReason = null;
    if (task.deletedAt) delete task.deletedAt;
    task.remindState = task.snoozeUntil ? 'snoozed' : (dPart ? 'scheduled' : 'none');
    task.nextRemindAt = task.snoozeUntil || x.taskDueISO(task) || null;
    await x.dbAtomicBatch({
      writes: [
        {
          store: 'task_outbox',
          rec: makeOutboxOp(taskId, o.fromSnooze ? 'snooze' : 'reschedule', {
            dueDate: dPart,
            dueTime: tPart,
            followUpAt: task.followUpAt,
            snoozeUntil: task.snoozeUntil,
            snoozeCount: task.snoozeCount
          })
        },
        { store: 'tasks', rec: task }
      ]
    });
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return snap;
  }

  async function cancelTaskToBin(taskId, decisionReason) {
    var x = c();
    var S = x.getState();
    var task = (S.allTasks || []).find(function (t) { return t.id === taskId; }) || await x.dbGet('tasks', taskId);
    if (!task) return null;
    x.ensureRemindFields(task);
    var reason = ['superseded', 'deferred_scope', 'cancelled'].includes(decisionReason) ? decisionReason : 'cancelled';
    var snap = JSON.parse(JSON.stringify(task));
    var binId = 'bin_' + x.uid('b');
    await x.dbAtomicBatch({
      softDeletes: [{ store: 'tasks', id: taskId, reason: reason, binId: binId }],
      writes: [{ store: 'task_outbox', rec: makeOutboxOp(taskId, 'cancel', { decisionReason: reason, binId: binId }) }]
    });
    if (S.activeId === taskId) S.activeId = null;
    if (S.splitRightId === taskId) S.splitRightId = null;
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return { binId: binId, snap: snap, reason: reason };
  }

  async function rollOverdueTasks(targetDate) {
    var x = c();
    var S = x.getState();
    var td = x.now().slice(0, 10);
    var dest = String(targetDate || td).slice(0, 10);
    var overdue = (S.allTasks || []).filter(function (t) {
      if (!t || x.isTaskDone(t) || x.isWaitingOrDelegated(t)) return false;
      var d = (t.fields && t.fields.dueDate ? t.fields.dueDate : '').slice(0, 10);
      return d && d < td;
    });
    if (!overdue.length) return [];
    var snaps = [];
    var writes = [];
    for (var i = 0; i < overdue.length; i++) {
      var t = overdue[i];
      snaps.push(JSON.parse(JSON.stringify(t)));
      t.fields = Object.assign({}, t.fields, { dueDate: dest, modified: x.now().replace('T', ' ').slice(0, 16) });
      t.snoozeUntil = null;
      t.remindState = 'scheduled';
      t.nextRemindAt = x.taskDueISO(t) || null;
      writes.push({ store: 'tasks', rec: t });
      writes.push({ store: 'task_outbox', rec: makeOutboxOp(t.id, 'roll_overdue', { dueDate: dest }) });
    }
    await x.dbAtomicBatch({ writes: writes });
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return snaps;
  }

  async function collectHubGroups(taskList) {
    var x = c();
    var S = x.getState();
    var tasks = (taskList || S.allTasks || []).filter(function (t) { return !x.isTaskDone(t); });
    var nowISO = x.now();
    var today = nowISO.slice(0, 10);
    var in7 = new Date();
    in7.setDate(in7.getDate() + 7);
    var end7 = in7.toISOString().slice(0, 10);
    var overdue = [], todayDue = [], todayFocus = [], todayOther = [], waiting = [], upcoming = [], tomorrow = [], remaining = [], allFocus = [], suggestions = [];
    var flowNodes = [], diags = [];
    try {
      flowNodes = await x.dbAll('nodes');
      diags = await x.dbAll('diagrams');
    } catch (_) {}
    var diagMap = new Map((diags || []).map(function (d) { return [d.id, d]; }));
    for (var fi = 0; fi < (flowNodes || []).length; fi++) {
      var n = flowNodes[fi];
      if (!n.focus) continue;
      var dg = diagMap.get(n.diagramId);
      var item = {
        kind: 'flow',
        node: n,
        diagram: dg,
        reason: 'flow-focus',
        task: { id: n.id, title: (n.label || n.kind || 'Flow Step').split('\n')[0], focus: true, projectId: n.projectId, fields: { dueDate: '', status: dg ? dg.title : 'Flow' } }
      };
      todayFocus.push(item);
      allFocus.push(item);
    }
    for (var ti = 0; ti < tasks.length; ti++) {
      var t = tasks[ti];
      x.ensureRemindFields(t);
      var due = (t.fields && t.fields.dueDate ? t.fields.dueDate : '').slice(0, 10);
      var effDue = x.taskEffectiveDueDate(t);
      var snooze = t.snoozeUntil;
      var followDate = String(t.followUpAt || '').slice(0, 10);
      var snoozeDue = snooze && snooze <= nowISO;
      var followDue = !!(followDate && followDate <= today && x.isWaitingOrDelegated(t));
      var isOd = effDue && effDue < today;
      var created = (t.createdAt || '').slice(0, 10);
      if (t.focus) allFocus.push({ task: t, reason: isOd ? 'overdue' : (effDue === today ? 'today' : 'focus') });
      if (!t.focus && (isOd || effDue === today || (created && created < today && !x.isTaskDone(t)))) {
        suggestions.push({ task: t, reason: isOd ? 'overdue' : (effDue === today ? 'today' : 'planned') });
      }
      if (snoozeDue || followDue) {
        if (followDate && followDate < today && x.isWaitingOrDelegated(t)) overdue.push({ task: t, overdue: true, reason: 'followup' });
        else todayDue.push({ task: t, reason: snoozeDue ? 'snooze' : 'followup' });
        continue;
      }
      if (x.isWaitingOrDelegated(t)) {
        waiting.push({ task: t, follow: followDate || '' });
        continue;
      }
      if (isOd) {
        overdue.push({ task: t, overdue: true, reason: 'overdue' });
        continue;
      }
      if (due === today || (t.focus && (!due || due <= end7))) {
        if (t.focus) todayFocus.push({ task: t });
        else todayDue.push({ task: t, reason: 'today' });
        continue;
      }
      var tmDate = (function(){ var d=new Date(); d.setDate(d.getDate()+1); return d.toISOString().slice(0,10); })();
      if (due === tmDate) {
        tomorrow.push({ task: t, due: due });
        continue;
      }
      if (due && due > today && due <= end7) {
        upcoming.push({ task: t, due: due });
        continue;
      }
      if (due && due > end7) {
        remaining.push({ task: t, due: due });
      }
    }
    var byDue = compareByDue;
    overdue.sort(byDue);
    todayDue.sort(byDue);
    todayFocus.sort(byDue);
    todayOther.sort(byDue);
    waiting.sort(byDue);
    upcoming.sort(byDue);
    allFocus.sort(byDue);
    suggestions.sort(byDue);
    var focusCap = 5;
    var focusTop = todayFocus;
    var otherToday = todayOther;
    if (todayFocus.length > focusCap) {
      focusTop = todayFocus.slice(0, focusCap);
      otherToday = todayFocus.slice(focusCap).concat(todayOther);
    }
    var immediate = overdue.concat(todayDue);
    tomorrow.sort(byDue);
    remaining.sort(byDue);
    return {
      immediate: immediate,
      overdue: overdue,
      todayDue: todayDue,
      todayFocus: focusTop,
      todayOther: otherToday,
      waiting: waiting,
      tomorrow: tomorrow,
      upcoming: upcoming,
      remaining: remaining,
      allFocus: allFocus,
      suggestions: suggestions
    };
  }

  async function getHomeSummary(taskList, binList) {
    var x = c();
    var S = x.getState();
    var list = taskList || S.allTasks || [];
    var groups = await collectHubGroups(list);
    var bins = binList;
    if (!Array.isArray(bins)) {
      try { bins = await x.dbAll('bin'); } catch (_) { bins = []; }
    }
    var snoozed3 = list.filter(function (t) {
      return t && !x.isTaskDone(t) && (Number(t.snoozeCount) || 0) >= 3;
    }).length;
    var todayCount = groups.todayDue.length + groups.todayFocus.length + groups.todayOther.length;
    var total = groups.overdue.length + todayCount + groups.waiting.length + groups.upcoming.length;
    var triageQueue = groups.overdue.concat(groups.todayDue).filter(function (it) {
      return it.kind !== 'flow' && it.task && !x.isTaskDone(it.task);
    }).sort(compareByDue);
    return {
      groups: groups,
      overdue: groups.overdue.length,
      today: todayCount,
      todayDue: groups.todayDue.length,
      waiting: groups.waiting.length,
      snoozed3: snoozed3,
      bin: bins.length,
      badgeDue: groups.overdue.length + groups.todayDue.length,
      total: total,
      focus: groups.allFocus.length,
      suggestions: groups.suggestions.length,
      triageQueue: triageQueue,
      nextTriage: triageQueue[0] || null
    };
  }

  function showHubUndoToast(msg, undoTarget) {
    var x = c();
    var S = x.getState();
    var h = document.getElementById('toasts');
    if (!h) return;
    while (h.firstChild) h.removeChild(h.firstChild);
    var el = document.createElement('div');
    el.className = 'toast';
    el.style.cssText = 'display:flex;align-items:center;gap:10px;pointer-events:auto';
    el.innerHTML = '<span>' + x.esc(msg) + '</span><button type="button" class="pc-btn pc-btn--ghost pc-btn--sm" id="rh-undo-btn" style="color:var(--paper);border:1px solid color-mix(in oklch,var(--paper) 35%,transparent);min-height:32px">Undo</button>';
    h.appendChild(el);
    var done = false;
    var rm = function () {
      if (!done) {
        done = true;
        el.remove();
      }
    };
    el.querySelector('#rh-undo-btn').onclick = async function () {
      rm();
      if (!undoTarget) return;
      if (typeof undoTarget === 'function') {
        await undoTarget();
      } else {
        await x.dbAtomicBatch({
          writes: [
            { store: 'tasks', rec: undoTarget },
            { store: 'task_outbox', rec: makeOutboxOp(undoTarget.id, 'undo', {}) }
          ]
        });
      }
      await x.refreshWorkspaceData();
      x.scheduleReminderScan(true);
      x.renderRemBarSummary();
      if (document.getElementById('global-side-sheet') && document.getElementById('global-side-sheet').classList.contains('open')) {
        x.openReminderHub();
      }
      if (S.module === 'workspace') x.renderWorkspace();
      x.toast('Restored');
    };
    setTimeout(rm, 6000);
  }

  function parseQuickAddShorthand(raw, projects) {
    var x = c();
    var text = String(raw || '').trim();
    var assignee = '';
    var projectId = null;
    var dueDate = '';
    var dueTime = '';
    var recurrence = '';
    var tags = [];
    var warnings = [];
    var plist = Array.isArray(projects) ? projects : (x.getState().projects || []);

    function localTodayStr() {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function normDate(y, m, d) {
      var yn = Number(y), mn = Number(m), dn = Number(d);
      if (yn < 100) yn += 2000;
      if (mn < 1 || mn > 12 || dn < 1 || dn > 31) return '';
      var dt = new Date(yn, mn - 1, dn);
      if (dt.getFullYear() !== yn || dt.getMonth() !== mn - 1 || dt.getDate() !== dn) return '';
      return String(yn).padStart(4, '0') + '-' + String(mn).padStart(2, '0') + '-' + String(dn).padStart(2, '0');
    }
    function parseDateToken(tok) {
      var s = String(tok || '').trim();
      var m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
      if (m) return normDate(m[1], m[2], m[3]);
      m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
      if (m) {
        var a = Number(m[1]), b = Number(m[2]), yr = Number(m[3]);
        /* DD/MM/YYYY convention by default; fallback to MM/DD only when b > 12 and a <= 12 */
        if (b > 12 && a <= 12) return normDate(yr, a, b);
        return normDate(yr, b, a);
      }
      m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})$/);
      if (m) {
        var d0 = new Date();
        var da = Number(m[1]), db = Number(m[2]);
        if (db > 12 && da <= 12) return normDate(d0.getFullYear(), da, db);
        return normDate(d0.getFullYear(), db, da);
      }
      return '';
    }
    function parseTimeParts(hh, mm, ap) {
      var h = Number(hh), m = Number(mm || 0);
      if (ap) {
        var p = String(ap).toLowerCase();
        if (h < 1 || h > 12 || m < 0 || m > 59) return '';
        if (p === 'pm' && h < 12) h += 12;
        if (p === 'am' && h === 12) h = 0;
      } else if (h < 0 || h > 23 || m < 0 || m > 59) {
        return '';
      }
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    }
    function normRecur(r) {
      var k = String(r || '').toLowerCase().trim();
      if (k === 'weekday' || k === 'weekdays') return 'weekdays';
      if (k === 'day') return 'daily';
      if (k === 'week') return 'weekly';
      if (k === 'month') return 'monthly';
      if (k === 'year') return 'yearly';
      if (['daily', 'weekly', 'monthly', 'yearly', 'weekdays'].indexOf(k) >= 0) return k;
      return '';
    }

    /* ~on 2026/12/29 09:30 yearly  |  on 3/1/2026 weekly  |  ~on 29/12/2026 monthly */
    text = text.replace(/(?:^|\s)~?on\s+(\d{1,4}[\/\-.]\d{1,2}(?:[\/\-.]\d{2,4})?)(?:\s+(?:at\s+)?(?:([01]?\d|2[0-3]):([0-5]\d)|([01]\d|2[0-3])([0-5]\d)))?(?:\s+(daily|weekly|monthly|yearly|weekdays|day|week|month|year))?\b/gi, function (full, dtok, hh, mm, h4, m4, rec) {
      var iso = parseDateToken(dtok);
      if (iso) {
        dueDate = iso;
      } else {
        warnings.push('Unrecognised date "' + dtok + '" (expected DD/MM/YYYY)');
      }
      if (hh != null && mm != null) dueTime = parseTimeParts(hh, mm) || dueTime;
      else if (h4 != null && m4 != null) dueTime = parseTimeParts(h4, m4) || dueTime;
      if (rec) recurrence = normRecur(rec) || recurrence;
      return iso ? ' ' : full;
    });
    /* ~today / ~tomorrow / on today / today / tomorrow */
    text = text.replace(/(?:^|\s)(?:~|on\s+)?(today|tomorrow|tmr)\b/gi, function (full, kw) {
      if (dueDate) return full;
      dueDate = String(kw).toLowerCase() === 'today' ? x.dayOff(0) : x.dayOff(1);
      return ' ';
    });
    /* ~2026-12-29 or ~3/1/2026 (date only) */
    text = text.replace(/(?:^|\s)~(\d{1,4}[\/\-.]\d{1,2}(?:[\/\-.]\d{2,4})?)\b/g, function (_, dtok) {
      var iso = parseDateToken(dtok);
      if (iso) { dueDate = iso; return ' '; }
      warnings.push('Unrecognised date "' + dtok + '"');
      return ' ~' + dtok;
    });
    /* ~09:30 or ~9:30 — time of day */
    text = text.replace(/(?:^|\s)~([01]?\d|2[0-3]):([0-5]\d)\b/g, function (_, hh, mm) {
      dueTime = parseTimeParts(hh, mm) || dueTime;
      return ' ';
    });
    /* at 9:30 / at 14:00 / at 2:30pm / at 10am */
    text = text.replace(/(?:^|\s)at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi, function (full, hh, mm, ap) {
      var tm = parseTimeParts(hh, mm || '00', ap);
      if (!tm) { warnings.push('Invalid time "' + full.trim() + '"'); return full; }
      dueTime = tm;
      return ' ';
    });
    text = text.replace(/(?:^|\s)at\s+([01]?\d|2[0-3]):([0-5]\d)\b/gi, function (_, hh, mm) {
      dueTime = parseTimeParts(hh, mm) || dueTime;
      return ' ';
    });
    /* at 1000 / at 0930 / at 1430 (4-digit 24h time) */
    text = text.replace(/(?:^|\s)at\s+(\d{4})\b/gi, function (full, hhmm) {
      var tm = parseTimeParts(hhmm.slice(0, 2), hhmm.slice(2, 4));
      if (!tm) { warnings.push('Invalid time "' + hhmm + '"'); return full; }
      dueTime = tm;
      return ' ';
    });
    /* ~3d relative due */
    text = text.replace(/(?:^|\s)~(\d+)d\b/gi, function (_, days) {
      dueDate = x.dayOff(Number(days) || 0);
      return ' ';
    });
    /* ~monday weekly  |  ~mon weekly  → weekly on that weekday; due = next that day */
    text = text.replace(/(?:^|\s)~(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday|r)?|fri(?:day)?|sat(?:urday)?)\s+weekly\b/gi, function (_, dayName) {
      var map = {sun:0,sunday:0,mon:1,monday:1,tue:2,tues:2,tuesday:2,wed:3,wednesday:3,thu:4,thur:4,thurs:4,thursday:4,fri:5,friday:5,sat:6,saturday:6};
      var key = String(dayName).toLowerCase();
      var want = map[key];
      if (want == null) return ' ';
      var short = ['sun','mon','tue','wed','thu','fri','sat'][want];
      recurrence = 'weekly:' + short;
      var d = new Date();
      d.setHours(12, 0, 0, 0);
      var guard = 0;
      while (d.getDay() !== want && guard++ < 8) d.setDate(d.getDate() + 1);
      var yy = d.getFullYear(), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
      dueDate = yy + '-' + mm + '-' + dd;
      return ' ';
    });
    /* ~3rd monthly  |  ~3 monthly  → day-of-month recurrence; due = that day this/next month */
    text = text.replace(/(?:^|\s)~(\d{1,2})(?:st|nd|rd|th)?\s+monthly\b/gi, function (_, n) {
      var nth = Math.max(1, Math.min(31, Number(n) || 1));
      recurrence = 'monthly:' + nth;
      var d = new Date();
      d.setHours(12, 0, 0, 0);
      var y = d.getFullYear(), m = d.getMonth();
      var last = new Date(y, m + 1, 0).getDate();
      var day = Math.min(nth, last);
      if (d.getDate() > day) {
        m += 1;
        if (m > 11) { m = 0; y += 1; }
        last = new Date(y, m + 1, 0).getDate();
        day = Math.min(nth, last);
      }
      dueDate = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      return ' ';
    });
    /* ~daily | ~weekly | ~monthly | ~yearly | ~weekdays */
    text = text.replace(/(?:^|\s)~(daily|weekly|monthly|yearly|weekdays|day|week|month|year)\b/gi, function (_, rec) {
      recurrence = normRecur(rec) || recurrence;
      return ' ';
    });
    /* trailing bare keyword after remaining text: "… weekly" */
    text = text.replace(/(?:^|\s)(daily|weekly|monthly|yearly|weekdays)\s*$/i, function (_, rec) {
      if (!recurrence) recurrence = normRecur(rec);
      return ' ';
    });

    text = text.replace(/(?:^|\s)@([^\s@#~\[\]]+)/g, function (_, who) {
      if (!assignee) assignee = who.trim();
      return ' ';
    });
    text = text.replace(/(?:^|\s)#([^\s@#~\[\]]+)/g, function (full, tag) {
      var q = String(tag || '').trim().toLowerCase();
      var hit = plist.find(function (p) {
        return String(p.code || '').toLowerCase() === q || String(p.title || '').toLowerCase() === q;
      });
      if (hit && !projectId) {
        projectId = hit.id;
        return ' ';
      }
      if (q && tags.indexOf(q) < 0) tags.push(q);
      return ' ';
    });

    if (dueDate && dueDate < localTodayStr()) {
      warnings.push('Date ' + dueDate + ' is in the past');
    }

    var cleanTitle = text.replace(/\s+/g, ' ').trim();
    return {
      title: cleanTitle || String(raw || '').trim(),
      assignee: assignee,
      projectId: projectId,
      dueDate: dueDate,
      dueTime: dueTime || '',
      recurrence: recurrence || '',
      tags: tags,
      warnings: warnings
    };
  }

  function parseLocalDueDateMs(raw) {
    if (raw == null || raw === '') return Infinity;
    if (raw instanceof Date) {
      if (isNaN(raw.getTime())) return Infinity;
      return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate()).getTime();
    }
    var s = String(raw).trim();
    if (!s) return Infinity;
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      var y = parseInt(m[1], 10);
      var mo = parseInt(m[2], 10);
      var d = parseInt(m[3], 10);
      var dt = new Date(y, mo - 1, d);
      if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
        return dt.getTime();
      }
      return Infinity;
    }
    var parsed = new Date(s);
    if (isNaN(parsed.getTime())) return Infinity;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
  }

  function compareTasksByDueDateAsc(a, b) {
    var ta = (a && a.task) || a || {};
    var tb = (b && b.task) || b || {};
    var da = (ta.fields && ta.fields.dueDate) || ta.followUpAt || (a && (a.follow || a.due)) || '';
    var db = (tb.fields && tb.fields.dueDate) || tb.followUpAt || (b && (b.follow || b.due)) || '';
    var ma = parseLocalDueDateMs(da);
    var mb = parseLocalDueDateMs(db);
    if (ma !== mb) return ma < mb ? -1 : 1;
    var tma = ((ta.fields && ta.fields.dueTime) || '99:99').slice(0, 5);
    var tmb = ((tb.fields && tb.fields.dueTime) || '99:99').slice(0, 5);
    if (tma !== tmb) return tma.localeCompare(tmb);
    var ca = ta.createdAt ? String(ta.createdAt) : '9999-99-99T99:99:99Z';
    var cb = tb.createdAt ? String(tb.createdAt) : '9999-99-99T99:99:99Z';
    if (ca !== cb) return ca.localeCompare(cb);
    return String(ta.id || '').localeCompare(String(tb.id || ''));
  }

  var compareByDue = compareTasksByDueDateAsc;

  var CATEGORY_SPECS = [
    {
      key: 'report',
      re: /\b(report|draft|memo|summary|filing|doc|write|policy|brief)\b/i,
      bg: '#eef4f1',
      fg: '#255c4e',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
    },
    {
      key: 'meeting',
      re: /\b(meet|meeting|call|sync|interview|walkthrough|standup|1:1|briefing)\b/i,
      bg: '#eef2fb',
      fg: '#37519c',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
    },
    {
      key: 'fieldwork',
      re: /\b(field|fieldwork|site|inspect|audit|test|sample|verify|evidence|control)\b/i,
      bg: '#f0f5ef',
      fg: '#34633e',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 14l2 2 4-4"/></svg>'
    },
    {
      key: 'review',
      re: /\b(review|approve|signoff|sign-off|check|qa|assess|validate)\b/i,
      bg: '#f5f2fb',
      fg: '#5a3f96',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>'
    },
    {
      key: 'export',
      re: /\b(export|backup|send|submit|upload|deliver|publish|share|email)\b/i,
      bg: '#eef6f8',
      fg: '#1f6173',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>'
    },
    {
      key: 'followup',
      re: /\b(follow|wait|chase|delegate|vendor|client|reply|ping)\b/i,
      bg: '#fbf5ec',
      fg: '#8a5a18',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>'
    },
    {
      key: 'finance',
      re: /\b(budget|invoice|cost|tax|ledger|payment|expense|billing)\b/i,
      bg: '#f4f2ee',
      fg: '#5f4f38',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>'
    }
  ];

  function hashId(str) {
    var s = String(str || 'pc');
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getCategoryIcon(task) {
    var t = task || {};
    var hay = [t.title, t.fields && t.fields.tags, t.fields && t.fields.category].filter(Boolean).join(' ');
    for (var i = 0; i < CATEGORY_SPECS.length; i++) {
      if (CATEGORY_SPECS[i].re.test(hay)) return CATEGORY_SPECS[i];
    }
    var idx = hashId(t.id || t.title || 'item') % CATEGORY_SPECS.length;
    return CATEGORY_SPECS[idx];
  }

  function dockSnoozePresets() {
    var n = new Date();
    var pad = function (v) { return String(v).padStart(2, '0'); };
    var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var eve = new Date(n);
    eve.setHours(21, 0, 0, 0);
    if (eve.getTime() <= n.getTime()) eve.setDate(eve.getDate() + 1);
    var tom = new Date(n);
    tom.setDate(tom.getDate() + 1);
    tom.setHours(9, 0, 0, 0);
    var mon = new Date(n);
    var day = mon.getDay();
    var add = day === 0 ? 1 : day === 1 ? 7 : 8 - day;
    mon.setDate(mon.getDate() + add);
    mon.setHours(10, 0, 0, 0);
    return [
      { id: '21:00', label: 'Today 21:00', date: ymd(eve), time: '21:00', iso: eve.toISOString() },
      { id: 'tom09', label: 'Tomorrow 09:00', date: ymd(tom), time: '09:00', iso: tom.toISOString() },
      { id: 'mon10', label: 'Mon 10:00', date: ymd(mon), time: '10:00', iso: mon.toISOString() }
    ];
  }

  function parseTimeMins(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return null;
    var h = Number(m[1]), min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function itemDueDateStr(entry) {
    var t = (entry && entry.task) || entry || {};
    return String((t.fields && t.fields.dueDate) || t.followUpAt || (entry && (entry.due || entry.follow)) || '').slice(0, 10);
  }

  function isItemOverdue(entry, todayStr) {
    var due = itemDueDateStr(entry);
    var td = todayStr || c().now().slice(0, 10);
    return Boolean(due) && due < td;
  }

  function insertNowRow(todayItems, nowDate) {
    var d = nowDate instanceof Date ? nowDate : new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var nowHHMM = hh + ':' + mm;
    var nowMins = d.getHours() * 60 + d.getMinutes();
    var nowLabel = 'NOW · ' + nowHHMM;
    var list = Array.isArray(todayItems) ? todayItems.slice() : [];

    var timed = [];
    var anyTimeDated = [];
    var undated = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var t = (it && it.task) || it || {};
      var due = itemDueDateStr(it);
      var tm = ((t.fields && t.fields.dueTime) || '').slice(0, 5);
      var mins = parseTimeMins(tm);
      if (mins !== null) {
        timed.push({ entry: it, mins: mins });
      } else if (due) {
        anyTimeDated.push(it);
      } else {
        undated.push(it);
      }
    }

    timed.sort(function (a, b) {
      if (a.mins !== b.mins) return a.mins - b.mins;
      return compareByDue(a.entry, b.entry);
    });
    anyTimeDated.sort(compareByDue);
    undated.sort(compareByDue);

    var insertIndex = timed.length;
    for (var j = 0; j < timed.length; j++) {
      if (timed[j].mins > nowMins) {
        insertIndex = j;
        break;
      }
    }

    var out = timed.map(function (x) { return x.entry; });
    out.splice(insertIndex, 0, { kind: 'now', label: nowLabel, hhmm: nowHHMM, mins: nowMins });
    if (anyTimeDated.length) {
      out = out.concat(anyTimeDated);
    }
    if (undated.length) {
      out.push({ kind: 'undated-divider', count: undated.length, label: 'No due date · ' + undated.length });
      out = out.concat(undated);
    }
    return { items: out, nowLabel: nowLabel, insertIndex: insertIndex, undatedCount: undated.length };
  }

  function attachHubSwipe(rowEl, opts) {
    if (!rowEl || !opts) return;
    var startX = 0, startY = 0, dx = 0, active = false, locked = false;
    var clearTransformNow = function () {
      active = false;
      locked = false;
      dx = 0;
      rowEl.style.transition = '';
      rowEl.style.transform = '';
      rowEl.removeAttribute('data-swipe-dir');
    };
    var reset = function () {
      active = false;
      locked = false;
      dx = 0;
      rowEl.style.transition = 'transform 160ms ease';
      rowEl.style.transform = '';
      rowEl.removeAttribute('data-swipe-dir');
      setTimeout(function () { rowEl.style.transition = ''; }, 170);
    };
    var scrollHost = rowEl.closest && rowEl.closest('.rem-hub-scroll, .dash-main, .drawer-b');
    if (scrollHost) {
      if (!scrollHost._pcSwipeRows) {
        scrollHost._pcSwipeRows = new Set();
        scrollHost.addEventListener('scroll', function () {
          scrollHost._pcSwipeRows.forEach(function (entry) {
            if (!entry.el.isConnected) {
              scrollHost._pcSwipeRows.delete(entry);
              return;
            }
            entry.onScroll();
          });
        }, { passive: true });
      }
      scrollHost._pcSwipeRows.add({
        el: rowEl,
        onScroll: function () {
          if (active || locked || rowEl.style.transform) clearTransformNow();
        }
      });
    }
    rowEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      if (e.target.closest('button,input,select,a')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dx = 0;
      active = true;
      locked = false;
      rowEl.style.transition = 'none';
    }, { passive: true });
    rowEl.addEventListener('touchmove', function (e) {
      if (!active || !e.touches || e.touches.length !== 1) return;
      var mx = e.touches[0].clientX - startX;
      var my = e.touches[0].clientY - startY;
      if (!locked) {
        if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 10) {
          clearTransformNow();
          return;
        }
        if (Math.abs(mx) > Math.abs(my) * 1.2 && Math.abs(mx) > 14) {
          locked = true;
        }
      }
      if (locked) {
        dx = Math.max(-110, Math.min(110, mx));
        rowEl.style.transform = 'translateX(' + dx + 'px)';
        rowEl.setAttribute('data-swipe-dir', dx > 24 ? 'right' : (dx < -24 ? 'left' : ''));
      }
    }, { passive: true });
    rowEl.addEventListener('touchend', function () {
      var finalDx = locked ? dx : 0;
      reset();
      if (finalDx > 68 && typeof opts.onComplete === 'function') {
        opts.onComplete();
      } else if (finalDx < -68 && typeof opts.onDelegate === 'function') {
        opts.onDelegate();
      }
    }, { passive: true });
    rowEl.addEventListener('touchcancel', clearTransformNow, { passive: true });
  }

  function renderTimelineHtml(list, renderCardFn, opts) {
    var x = c();
    var o = opts || {};
    var includeNow = o.includeNow !== false;
    var todayStr = o.todayStr || x.now().slice(0, 10);
    var items;
    if (includeNow) {
      items = insertNowRow(list, o.nowDate).items;
    } else {
      var raw = Array.isArray(list) ? list.slice() : [];
      var dated = raw.filter(function (it) { return Boolean(itemDueDateStr(it)); }).sort(compareByDue);
      var undated = raw.filter(function (it) { return !itemDueDateStr(it); }).sort(compareByDue);
      items = dated.slice();
      if (undated.length) {
        items.push({ kind: 'undated-divider', count: undated.length, label: 'No due date · ' + undated.length });
        items = items.concat(undated);
      }
    }
    var idx = 0;
    var stacked = Boolean(o.stacked);
    return '<div class="tl-list' + (stacked ? ' is-stacked' : '') + '">' + items.map(function (entry) {
      if (entry.kind === 'now') {
        return '<div class="tl-now-row" role="separator" aria-label="' + x.esc(entry.label) + '"><span>' + x.esc(entry.label) + '</span></div>';
      }
      if (entry.kind === 'undated-divider') {
        return '<div class="tl-undated-divider" role="separator" aria-label="' + x.esc(entry.label) + '"><span>' + x.esc(entry.label) + '</span></div>';
      }
      var t = entry.task || {};
      var tm = ((t.fields && t.fields.dueTime) || '').slice(0, 5);
      var due = itemDueDateStr(entry);
      var timeLbl = tm || (due ? 'Any' : '—');
      var isOd = isItemOverdue(entry, todayStr);
      var isDel = entry.kind !== 'flow' && x.isWaitingOrDelegated(t);
      var barCls = isOd ? ' is-od' : (isDel ? ' is-del' : '');
      var cardHtml = typeof renderCardFn === 'function' ? renderCardFn(entry, idx++) : '';
      if (stacked) {
        return '<div class="tl-row is-stacked">' +
          (tm ? '<div class="tl-time-top">' + x.esc(tm) + '</div>' : '') +
          '<div class="tl-stacked-body">' +
            '<div class="tl-rail" aria-hidden="true"><span class="tl-bar' + barCls + '"></span><span class="tl-line"></span></div>' +
            '<div class="tl-card-slot">' + cardHtml + '</div>' +
          '</div>' +
        '</div>';
      }
      return '<div class="tl-row">' +
        '<div class="tl-time' + (tm ? '' : ' is-any') + '">' + x.esc(timeLbl) + '</div>' +
        '<div class="tl-rail" aria-hidden="true"><span class="tl-bar' + barCls + '"></span><span class="tl-line"></span></div>' +
        '<div class="tl-card-slot">' + cardHtml + '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  var _rafId = 0;
  var _pendingRenderFns = [];
  function scheduleRender(fn) {
    if (typeof fn === 'function') _pendingRenderFns.push(fn);
    if (_rafId) return;
    var raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (cb) { return setTimeout(cb, 16); };
    _rafId = raf(function () {
      _rafId = 0;
      var fns = _pendingRenderFns.splice(0, _pendingRenderFns.length);
      var seen = [];
      for (var i = 0; i < fns.length; i++) {
        if (seen.indexOf(fns[i]) === -1) seen.push(fns[i]);
      }
      for (var j = 0; j < seen.length; j++) {
        try {
          var res = seen[j]();
          if (res && typeof res.catch === 'function') {
            res.catch(function (err) {
              console.error('[PCTasksHub] render error:', err);
              try { c().toast('Display refresh failed — please retry'); } catch (_) {}
            });
          }
        } catch (err) {
          console.error('[PCTasksHub] render error:', err);
          try { c().toast('Display refresh failed — please retry'); } catch (_) {}
        }
      }
    });
  }

  var _clockStarted = false;
  var _clockCb = null;
  var _lastMinuteKey = '';
  function startTimelineClock(onTick) {
    _clockCb = typeof onTick === 'function' ? onTick : _clockCb;
    if (_clockStarted) return;
    _clockStarted = true;
    var makeKey = function () {
      var d = new Date();
      return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() + ' ' + d.getHours() + ':' + d.getMinutes();
    };
    _lastMinuteKey = makeKey();
    var tick = function (force) {
      var key = makeKey();
      if (!force && key === _lastMinuteKey) return;
      _lastMinuteKey = key;
      if (typeof _clockCb === 'function') scheduleRender(_clockCb);
    };
    setInterval(function () {
      if (typeof document !== 'undefined' && document.hidden) return;
      tick(false);
    }, 60000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) tick(true);
      });
    }
  }

  var _refreshBusy = false;
  var _lastRefreshAt = 0;
  async function refreshQueue(btnEl, opts) {
    var nowMs = Date.now();
    if (_refreshBusy || (nowMs - _lastRefreshAt) < 360) return false;
    _refreshBusy = true;
    _lastRefreshAt = nowMs;
    var x = c();
    var o = opts || {};
    var btns = [];
    if (btnEl) btns.push(btnEl);
    if (typeof document !== 'undefined') {
      var qBtn = document.getElementById('queue-refresh-btn');
      var hBtn = document.getElementById('rh-refresh-btn');
      if (qBtn && btns.indexOf(qBtn) === -1) btns.push(qBtn);
      if (hBtn && btns.indexOf(hBtn) === -1) btns.push(hBtn);
    }
    btns.forEach(function (b) {
      b.classList.add('is-spinning');
      b.setAttribute('aria-busy', 'true');
    });
    var started = Date.now();
    try {
      await x.refreshWorkspaceData();
      x.scheduleReminderScan(true);
      x.renderRemBarSummary();
      if (typeof o.onRefresh === 'function') {
        await o.onRefresh();
      } else {
        var S = x.getState();
        if (S.module === 'dashboard' && typeof global.renderDashboard === 'function') {
          scheduleRender(global.renderDashboard);
        }
        if (typeof document !== 'undefined' && document.getElementById('global-side-sheet') && document.getElementById('global-side-sheet').classList.contains('open')) {
          scheduleRender(x.openReminderHub);
        }
      }
      if (!o.silent) x.toast('Queue refreshed');
      return true;
    } catch (err) {
      console.error('[PCTasksHub] refreshQueue error:', err);
      try { x.toast('Refresh failed — please retry'); } catch (_) {}
      return false;
    } finally {
      var remain = Math.max(0, 360 - (Date.now() - started));
      setTimeout(function () {
        btns.forEach(function (b) {
          b.classList.remove('is-spinning');
          b.removeAttribute('aria-busy');
        });
        _refreshBusy = false;
      }, remain);
    }
  }

  global.PCTasksHub = {
    init: init,
    getDeviceId: getDeviceId,
    makeOutboxOp: makeOutboxOp,
    snoozePresets: snoozePresets,
    dockSnoozePresets: dockSnoozePresets,
    snoozeTask: snoozeTask,
    delegateTask: delegateTask,
    rescheduleTask: rescheduleTask,
    cancelTaskToBin: cancelTaskToBin,
    rollOverdueTasks: rollOverdueTasks,
    collectHubGroups: collectHubGroups,
    getHomeSummary: getHomeSummary,
    showHubUndoToast: showHubUndoToast,
    parseQuickAddShorthand: parseQuickAddShorthand,
    parseLocalDueDateMs: parseLocalDueDateMs,
    compareTasksByDueDateAsc: compareTasksByDueDateAsc,
    compareByDue: compareByDue,
    getCategoryIcon: getCategoryIcon,
    parseTimeMins: parseTimeMins,
    isItemOverdue: isItemOverdue,
    insertNowRow: insertNowRow,
    renderTimelineHtml: renderTimelineHtml,
    attachHubSwipe: attachHubSwipe,
    scheduleRender: scheduleRender,
    startTimelineClock: startTimelineClock,
    refreshQueue: refreshQueue
  };
  global.compareTasksByDueDateAsc = compareTasksByDueDateAsc;
})(typeof window !== 'undefined' ? window : globalThis);
