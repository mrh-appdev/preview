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

  function makeOutboxOp(taskId, op, payload) {
    return {
      opId: 'op_' + c().uid('ob'),
      taskId: taskId || '',
      op: op || 'update',
      payload: payload || {},
      updatedAt: c().now(),
      deviceId: getDeviceId()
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
    task.fields = Object.assign({}, task.fields, { modified: x.now().replace('T', ' ').slice(0, 16) });
    await x.dbAtomicBatch({
      writes: [
        { store: 'tasks', rec: task },
        { store: 'task_outbox', rec: makeOutboxOp(taskId, 'snooze', { snoozeUntil: untilISO, snoozeCount: task.snoozeCount }) }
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
        { store: 'tasks', rec: task },
        { store: 'task_outbox', rec: makeOutboxOp(taskId, 'delegate', { assignee: cleanWho, followUpAt: task.followUpAt }) }
      ]
    });
    await x.refreshWorkspaceData();
    x.scheduleReminderScan(true);
    return snap;
  }

  async function rescheduleTask(taskId, dueDate, dueTime) {
    var x = c();
    var S = x.getState();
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
    task.snoozeUntil = null;
    task.remindState = dPart ? 'scheduled' : 'none';
    task.nextRemindAt = x.taskDueISO(task) || null;
    await x.dbAtomicBatch({
      writes: [
        { store: 'tasks', rec: task },
        { store: 'task_outbox', rec: makeOutboxOp(taskId, 'reschedule', { dueDate: dPart, dueTime: tPart }) }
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
    var overdue = [], todayDue = [], todayFocus = [], todayOther = [], waiting = [], upcoming = [], allFocus = [], suggestions = [];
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
      if (due && due > today && due <= end7) {
        upcoming.push({ task: t, due: due });
      }
    }
    var byDue = function (a, b) {
      var da = (a.task.fields && a.task.fields.dueDate) || '9999';
      var db = (b.task.fields && b.task.fields.dueDate) || '9999';
      if (da !== db) return da.localeCompare(db);
      if (!!a.task.focus !== !!b.task.focus) return a.task.focus ? -1 : 1;
      return (a.task.title || '').localeCompare(b.task.title || '');
    };
    overdue.sort(byDue);
    todayDue.sort(byDue);
    todayFocus.sort(byDue);
    todayOther.sort(byDue);
    waiting.sort(function (a, b) { return (a.follow || '').localeCompare(b.follow || ''); });
    upcoming.sort(function (a, b) { return (a.due || '').localeCompare(b.due || ''); });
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
    return {
      immediate: immediate,
      overdue: overdue,
      todayDue: todayDue,
      todayFocus: focusTop,
      todayOther: otherToday,
      waiting: waiting,
      upcoming: upcoming,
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
    });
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
    var el = document.createElement('div');
    el.className = 'toast';
    el.style.cssText = 'display:flex;align-items:center;gap:10px';
    el.innerHTML = '<span>' + x.esc(msg) + '</span><button type="button" class="pc-btn pc-btn--ghost pc-btn--sm" id="rh-undo-btn" style="color:#fff;border:1px solid rgba(255,255,255,.35);min-height:28px">Undo</button>';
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
    var plist = Array.isArray(projects) ? projects : (x.getState().projects || []);

    text = text.replace(/(?:^|\s)~(\d+)d\b/gi, function (_, days) {
      dueDate = x.dayOff(Number(days) || 0);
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
      return full;
    });

    var cleanTitle = text.replace(/\s+/g, ' ').trim();
    return {
      title: cleanTitle || String(raw || '').trim(),
      assignee: assignee,
      projectId: projectId,
      dueDate: dueDate
    };
  }

  global.PCTasksHub = {
    init: init,
    getDeviceId: getDeviceId,
    makeOutboxOp: makeOutboxOp,
    snoozePresets: snoozePresets,
    snoozeTask: snoozeTask,
    delegateTask: delegateTask,
    rescheduleTask: rescheduleTask,
    cancelTaskToBin: cancelTaskToBin,
    rollOverdueTasks: rollOverdueTasks,
    collectHubGroups: collectHubGroups,
    getHomeSummary: getHomeSummary,
    showHubUndoToast: showHubUndoToast,
    parseQuickAddShorthand: parseQuickAddShorthand
  };
})(typeof window !== 'undefined' ? window : globalThis);
