(function (global) {
  'use strict';

  var _ctx = null;
  function init(ctx) {
    _ctx = ctx || {};
  }
  function c() {
    if (!_ctx) throw new Error('PCProjectMap not initialized');
    return _ctx;
  }

  function isNarrowMobile() {
    return typeof window !== 'undefined' && window.innerWidth <= 767;
  }

  function truncLabel(str, maxLen) {
    var s = String(str || 'Untitled').trim().replace(/\s+/g, ' ');
    var lim = Math.min(maxLen || 22, 22);
    if (s.length <= lim) return s;
    return s.slice(0, lim - 1).trim() + '…';
  }

  function todayYmd() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function computeStatusClasses(t, x, today) {
    var done = x.isTaskDone(t);
    var statusRaw = (t.fields && t.fields.status) || '01. Todo';
    var statusNorm = x.Status && x.Status.normalize ? x.Status.normalize(statusRaw) : String(statusRaw).toLowerCase();
    var dueDate = (t.fields && t.fields.dueDate) || '';
    var followUpAt = t.followUpAt || '';
    var classes = [];
    if (done) {
      classes.push('done');
    } else {
      if (dueDate && dueDate < today) classes.push('overdue');
      if (statusNorm === 'waiting' || !!t.waitingFor || !!followUpAt) classes.push('waiting');
      if ((Number(t.snoozeCount) || 0) >= 3) classes.push('snooze3');
    }
    return {
      done: done,
      status: statusRaw,
      statusNorm: statusNorm,
      classes: classes,
      primaryClass: classes[0] || ''
    };
  }

  async function buildMapModel(projectId, opts) {
    var x = c();
    var S = x.getState();
    var o = opts || {};
    var includeDocs = o.includeDocs !== undefined ? !!o.includeDocs : !isNarrowMobile();
    var scope = Number(o.scope) || 0;
    var focusId = o.focusId || null;

    var allTasks = S.allTasks || [];
    var allProjects = S.projects || [];
    var pid = projectId && projectId !== 'all' && projectId !== 'projects' && projectId !== 'none' ? projectId : null;
    var projects = pid ? allProjects.filter(function (p) { return p.id === pid; }) : allProjects.slice();
    var tasks = pid ? allTasks.filter(function (t) { return t.projectId === pid; }) : allTasks.slice();

    var flowNodes = [];
    try { flowNodes = await x.dbAll('nodes'); } catch (_) {}
    if (pid) flowNodes = (flowNodes || []).filter(function (n) { return n.projectId === pid; });

    var today = todayYmd();
    var nodeMap = new Map();
    var nodes = [];
    var edges = [];

    function pushNode(data) {
      if (nodeMap.has(data.id)) return;
      nodeMap.set(data.id, data);
      nodes.push({ data: data, classes: (data.statusClasses || []).map(function (k) { return 'pm-' + k; }).join(' ') });
    }

    // Tier 0: Project Root(s)
    var projById = new Map();
    projects.forEach(function (p) {
      projById.set(p.id, p);
      var title = p.code ? (p.code + ' · ' + (p.title || 'Project')) : (p.title || 'Project');
      pushNode({
        id: 'p:' + p.id,
        rawId: p.id,
        projectId: p.id,
        kind: 'project',
        tier: 0,
        label: truncLabel(p.code || p.title || 'Project', 24),
        fullTitle: title,
        status: p.status || 'Active',
        assignee: '',
        dueDate: p.dueDate || '',
        followUpAt: '',
        done: false,
        statusClasses: [],
        primaryClass: ''
      });
    });

    // Tier 1 (Primary Actions & Notes) and Tier 2 (Subtasks & Waiting / Follow-up)
    var taskIdSet = new Set(tasks.map(function (t) { return t.id; }));
    tasks.forEach(function (t) {
      var st = computeStatusClasses(t, x, today);
      var hasParent = !!(t.parentTaskId && taskIdSet.has(t.parentTaskId));
      var isWaiting = st.classes.indexOf('waiting') !== -1;
      var tier = (hasParent || isWaiting) ? 2 : 1;
      var fullTitle = t.title || 'Untitled';
      pushNode({
        id: 't:' + t.id,
        rawId: t.id,
        projectId: t.projectId || '',
        parentTaskId: t.parentTaskId || '',
        kind: 'task',
        isNote: !!t.isNote,
        tier: tier,
        label: truncLabel(fullTitle, 24),
        fullTitle: fullTitle,
        status: st.status,
        assignee: t.assignee || t.waitingFor || (t.fields && t.fields.owner) || '',
        dueDate: (t.fields && t.fields.dueDate) || '',
        followUpAt: t.followUpAt || '',
        snoozeCount: Number(t.snoozeCount) || 0,
        done: st.done,
        statusClasses: st.classes,
        primaryClass: st.primaryClass
      });
    });

    // Tier 3: Flow nodes
    var FLOW_KIND_LABELS = {
      manual_file: 'Manual File',
      doc_multi: 'Documents',
      doc: 'Document',
      process: 'Process',
      control: 'Control',
      decision: 'Decision',
      start: 'Start',
      end: 'End',
      system: 'System',
      db: 'Database',
      sticky: 'Sticky Note',
      shape: 'Shape',
      swimlane: 'Swimlane'
    };
    var formatFlowKind = function (k) {
      var raw = String(k || 'step').trim().toLowerCase();
      if (FLOW_KIND_LABELS[raw]) return FLOW_KIND_LABELS[raw];
      return raw.replace(/_/g, ' ').replace(/\b\w/g, function (ch) { return ch.toUpperCase(); });
    };
    (flowNodes || []).forEach(function (n) {
      var rawKind = String(n.kind || 'step').trim().toLowerCase();
      var isCanvasPrim = rawKind === 'sticky' || rawKind === 'shape' || rawKind === 'swimlane';
      if (!n.label && rawKind === 'swimlane') return;
      var kindLabel = formatFlowKind(rawKind);
      var lbl = String(n.label || kindLabel).split('\n')[0];
      pushNode({
        id: 'f:' + n.id,
        rawId: n.id,
        diagramId: n.diagramId,
        projectId: n.projectId || '',
        kind: 'flow',
        flowKind: rawKind,
        isCanvasPrimitive: isCanvasPrim,
        tier: 3,
        label: truncLabel(lbl, 24),
        fullTitle: lbl,
        status: kindLabel,
        assignee: '',
        dueDate: '',
        followUpAt: '',
        done: false,
        statusClasses: [],
        primaryClass: ''
      });
    });

    // Tier 3: Evidence Docs (docRefs) gated by includeDocs
    var docEdgeQueue = [];
    if (includeDocs) {
      tasks.forEach(function (t) {
        if (!Array.isArray(t.docRefs)) return;
        t.docRefs.forEach(function (r, idx) {
          if (!r) return;
          if (r.noteId || r.taskId) {
            var targetTaskId = 't:' + (r.noteId || r.taskId);
            if (nodeMap.has(targetTaskId)) {
              docEdgeQueue.push({ id: 'er_' + t.id + '_' + idx, source: 't:' + t.id, target: targetTaskId, kind: 'ref', label: 'ref' });
            } else {
              var docId = 'd:' + (r.noteId || r.taskId);
              var dTitle = r.title || ('Archived: ' + (r.noteId || r.taskId));
              pushNode({
                id: docId,
                rawId: r.noteId || r.taskId,
                projectId: t.projectId || '',
                kind: 'doc',
                tier: 3,
                label: truncLabel(dTitle, 24),
                fullTitle: dTitle,
                status: 'Evidence',
                assignee: '',
                dueDate: '',
                followUpAt: '',
                done: false,
                statusClasses: [],
                primaryClass: ''
              });
              docEdgeQueue.push({ id: 'ed_' + t.id + '_' + idx, source: 't:' + t.id, target: docId, kind: 'doc', label: 'doc' });
            }
          } else if (r.nodeId) {
            docEdgeQueue.push({ id: 'ef_' + t.id + '_' + idx, source: 't:' + t.id, target: 'f:' + r.nodeId, kind: 'flow', label: 'flow' });
          } else if (r.url || r.title) {
            var extId = 'd:ext_' + t.id + '_' + idx;
            var extTitle = r.title || r.url;
            pushNode({
              id: extId,
              rawId: extId,
              projectId: t.projectId || '',
              kind: 'doc',
              tier: 3,
              url: r.url || '',
              label: truncLabel(extTitle, 24),
              fullTitle: extTitle,
              status: 'Doc',
              assignee: '',
              dueDate: '',
              followUpAt: '',
              done: false,
              statusClasses: [],
              primaryClass: ''
            });
            docEdgeQueue.push({ id: 'ex_' + t.id + '_' + idx, source: 't:' + t.id, target: extId, kind: 'doc', label: 'doc' });
          }
        });
      });
    }

    var edgeSeen = new Set();
    function addEdge(id, source, target, kind, label) {
      if (!nodeMap.has(source) || !nodeMap.has(target) || source === target) return;
      var key = source + '->' + target + ':' + kind;
      if (edgeSeen.has(key)) return;
      edgeSeen.add(key);
      edges.push({ data: { id: id, source: source, target: target, kind: kind, label: label || kind } });
    }

    tasks.forEach(function (t) {
      var tid = 't:' + t.id;
      if (t.parentTaskId && nodeMap.has('t:' + t.parentTaskId)) {
        addEdge('ep_' + t.id, 't:' + t.parentTaskId, tid, 'parent', 'subtask');
      } else if (t.projectId && nodeMap.has('p:' + t.projectId)) {
        addEdge('epr_' + t.id, 'p:' + t.projectId, tid, 'contains', 'in');
      }
      if (t.walkthroughNodeId && nodeMap.has('f:' + t.walkthroughNodeId)) {
        addEdge('ew_' + t.id, tid, 'f:' + t.walkthroughNodeId, 'flow', 'flow');
      }
    });

    docEdgeQueue.forEach(function (e) {
      addEdge(e.id, e.source, e.target, e.kind, e.label);
    });

    // Optional scope (1-hop / 2-hop) neighborhood calculation
    var focusSet = null;
    if (focusId && scope > 0 && nodeMap.has(focusId)) {
      var adj = new Map();
      edges.forEach(function (e) {
        var s = e.data.source, tgt = e.data.target;
        if (!adj.has(s)) adj.set(s, []);
        if (!adj.has(tgt)) adj.set(tgt, []);
        adj.get(s).push(tgt);
        adj.get(tgt).push(s);
      });
      focusSet = new Set([focusId]);
      var frontier = [focusId];
      for (var h = 0; h < scope; h++) {
        var next = [];
        frontier.forEach(function (u) {
          (adj.get(u) || []).forEach(function (v) {
            if (!focusSet.has(v)) {
              focusSet.add(v);
              next.push(v);
            }
          });
        });
        frontier = next;
      }
    }

    var tiers = [
      { tier: 0, title: 'Project Root', nodes: [] },
      { tier: 1, title: 'Primary Actions & Notes', nodes: [] },
      { tier: 2, title: 'Subtasks & Waiting / Follow-up', nodes: [] },
      { tier: 3, title: includeDocs ? 'Flows & Evidence Docs' : 'Flows', nodes: [] }
    ];
    nodes.forEach(function (n) {
      var d = n.data;
      if (focusSet && !focusSet.has(d.id)) return;
      if (tiers[d.tier]) tiers[d.tier].nodes.push(d);
    });

    return {
      nodes: nodes,
      edges: edges,
      nodeMap: nodeMap,
      tiers: tiers,
      focusSet: focusSet,
      visibleCount: focusSet ? focusSet.size : nodes.length
    };
  }

  function applyHopFocus(cy, selectedId, hops) {
    if (!cy) return;
    cy.elements().removeClass('pm-dim pm-focus is-focus-edge');
    if (!selectedId || !hops) return;
    var root = cy.getElementById(selectedId);
    if (!root || !root.length) return;
    var hood = root;
    for (var i = 0; i < hops; i++) {
      hood = hood.union(hood.closedNeighborhood());
    }
    cy.elements().difference(hood).addClass('pm-dim');
    hood.nodes().addClass('pm-focus');
    hood.edges().addClass('is-focus-edge');
  }

  function runTieredLayout(cy, redMotion) {
    if (!cy || !cy.nodes().length) return;
    var connected = cy.collection();
    cy.edges().forEach(function (e) {
      connected = connected.union(e.connectedNodes());
    });
    var orphans = cy.nodes().difference(connected);
    var cols = isNarrowMobile() ? 2 : 4;
    var cellW = isNarrowMobile() ? 148 : 176;
    var cellH = 92;

    if (connected.length > 0) {
      var roots = connected.filter(function (n) { return n.data('tier') === 0 || n.indegree(false) === 0; });
      var subEles = connected.union(cy.edges());
      var layout = subEles.layout({
        name: 'breadthfirst',
        directed: true,
        spacingFactor: 1.8,
        padding: 28,
        avoidOverlap: true,
        animate: false,
        roots: roots.length ? roots : undefined
      });
      layout.run();
    }

    if (orphans.length > 0) {
      var baseY = 0;
      var baseX = 0;
      if (connected.length > 0) {
        var bb = connected.boundingBox();
        baseY = bb.y2 + 96;
        baseX = bb.x1;
      }
      orphans.forEach(function (n, idx) {
        var col = idx % cols;
        var row = Math.floor(idx / cols);
        n.position({ x: baseX + col * cellW, y: baseY + row * cellH });
      });
    }

    cy.resize();
    cy.fit(undefined, 44);
  }

  async function openProjectMap(opts) {
    var x = c();
    var S = x.getState();
    var curPid = (opts && opts.projectId) || (S.wsProj && S.wsProj !== 'all' && S.wsProj !== 'projects' && S.wsProj !== 'none' ? S.wsProj : (S.wsView === 'all' ? 'all' : ((S.project && S.project.id) || 'all')));
    var narrow = isNarrowMobile();
    var includeDocs = !narrow;
    var editMode = false;
    var focusHops = 0;
    var selectedNodeData = null;
    var currentModel = null;
    var viewMode = narrow ? 'outline' : 'graph';
    var userPinnedView = false;

    var projOpts = '<option value="all"' + (curPid === 'all' ? ' selected' : '') + '>All Projects</option>' +
      (S.projects || []).map(function (p) {
        return '<option value="' + x.esc(p.id) + '"' + (curPid === p.id ? ' selected' : '') + '>' + x.esc(p.code || p.title) + '</option>';
      }).join('');

    var bodyHtml =
      '<div class="pm-map-shell">' +
        '<div class="pm-ctrl-strip" role="toolbar" aria-label="Project Map controls">' +
          '<div class="seg-sw pm-seg pm-seg-view" role="group" aria-label="View mode">' +
            '<button type="button" data-pm-view="outline" class="' + (viewMode === 'outline' ? 'on' : '') + '">Outline</button>' +
            '<button type="button" data-pm-view="graph" class="' + (viewMode === 'graph' ? 'on' : '') + '">Graph</button>' +
          '</div>' +
          '<div class="seg-sw pm-seg pm-seg-hops" role="group" aria-label="Focus hops">' +
            '<button type="button" data-pm-hop="0" class="on">All</button>' +
            '<button type="button" data-pm-hop="1">1-hop</button>' +
            '<button type="button" data-pm-hop="2">2-hop</button>' +
          '</div>' +
          '<button type="button" class="pc-btn pc-btn--secondary pc-btn--sm pm-ctrl-btn" id="pm-docs-toggle" aria-pressed="' + (includeDocs ? 'true' : 'false') + '">Docs: ' + (includeDocs ? 'On' : 'Off') + '</button>' +
          '<button type="button" class="pc-btn pc-btn--secondary pc-btn--sm pm-ctrl-btn" id="pm-edit-toggle" aria-pressed="false">Mode: Inspect</button>' +
        '</div>' +
        '<div class="pm-workspace">' +
          '<div class="pm-stage">' +
            '<div id="pm-outline-host" class="pm-outline-host"' + (viewMode === 'outline' ? '' : ' hidden') + '></div>' +
            '<div id="pm-cy-host" class="pm-cy-host"' + (viewMode === 'graph' ? '' : ' hidden') + '></div>' +
          '</div>' +
          '<aside id="pm-inspector" class="pm-inspector" aria-label="Selected node details" data-empty="true">' +
            '<div class="pm-insp-empty">Tap a node to inspect status, owner, and links.</div>' +
          '</aside>' +
        '</div>' +
      '</div>';

    var cy = null;
    function destroyCy() {
      if (cy && typeof cy.destroyed === 'function' && !cy.destroyed()) {
        try { cy.destroy(); } catch (_) {}
      }
      cy = null;
    }
    var modalObj = x.openModal('Project Map', bodyHtml, { hideSave: true, center: true, onCancel: destroyCy });
    var m = modalObj.m;
    var rawClose = modalObj.close;
    var close = function () { destroyCy(); return rawClose.apply(this, arguments); };
    var sheet = m.querySelector('.sheet');
    if (sheet) sheet.classList.add('pm-map-sheet');

    // Place compact project selector in modal header next to title & close button
    var shHead = m.querySelector('.sheet-h');
    var mxBtn = shHead && shHead.querySelector('#mx');
    if (shHead && mxBtn) {
      var projSel = document.createElement('select');
      projSel.className = 'sel pm-hdr-proj';
      projSel.id = 'pm-map-proj';
      projSel.setAttribute('aria-label', 'Project');
      projSel.innerHTML = projOpts;
      shHead.insertBefore(projSel, mxBtn);
    }

    var outlineHost = m.querySelector('#pm-outline-host');
    var cyHost = m.querySelector('#pm-cy-host');
    var inspEl = m.querySelector('#pm-inspector');
    var cy = null;

    function syncViewButtons() {
      m.querySelectorAll('[data-pm-view]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.pmView === viewMode);
      });
      outlineHost.hidden = viewMode !== 'outline';
      cyHost.hidden = viewMode !== 'graph';
    }

    function syncHopButtons() {
      m.querySelectorAll('[data-pm-hop]').forEach(function (b) {
        b.classList.toggle('on', Number(b.dataset.pmHop) === focusHops);
      });
    }

    function statusBadgesHtml(d) {
      var pills = [];
      if (d.statusClasses && d.statusClasses.indexOf('overdue') !== -1) pills.push('<span class="pm-pill pm-pill--od">Overdue</span>');
      if (d.statusClasses && d.statusClasses.indexOf('waiting') !== -1) pills.push('<span class="pm-pill pm-pill--wait">Waiting</span>');
      if (d.statusClasses && d.statusClasses.indexOf('snooze3') !== -1) pills.push('<span class="pm-pill pm-pill--snz">×3</span>');
      if (d.done) pills.push('<span class="pm-pill pm-pill--done">Done</span>');
      if (!pills.length && d.status) pills.push('<span class="pm-pill">' + x.esc(d.status) + '</span>');
      return pills.join('');
    }

    function renderInspector(data) {
      selectedNodeData = data || null;
      if (!data) {
        inspEl.setAttribute('data-empty', 'true');
        inspEl.innerHTML = '<div class="pm-insp-empty">Tap a node to inspect status, owner, and links.</div>';
        return;
      }
      inspEl.removeAttribute('data-empty');
      var tasks = (S.allTasks || []).filter(function (t) { return t.id !== data.rawId; });
      var statusOpts = x.Status.allOptions().map(function (v) {
        return '<option value="' + x.esc(v) + '"' + (x.Status.normalize(data.status) === v ? ' selected' : '') + '>' + x.esc(x.Status.label(v)) + '</option>';
      }).join('');
      var parentOpts = '<option value="">Link to parent…</option>' + tasks.slice(0, 40).map(function (t) {
        return '<option value="' + x.esc(t.id) + '"' + (data.parentTaskId === t.id ? ' selected' : '') + '>' + x.esc(t.title || 'Untitled') + '</option>';
      }).join('');
      var kindLbl = data.kind === 'project' ? 'Project' : (data.kind === 'flow' ? 'Flow Step' : (data.kind === 'doc' ? 'Evidence' : 'Task'));
      var dateStr = data.followUpAt ? ('Follow-up ' + String(data.followUpAt).slice(0, 10)) : (data.dueDate ? ('Due ' + data.dueDate) : '—');
      var canOpen = data.kind === 'task' || data.kind === 'flow';

      inspEl.innerHTML =
        '<div class="pm-insp-head">' +
          '<span class="pm-pill pm-pill--kind">' + x.esc(kindLbl) + '</span>' +
          '<strong class="pm-insp-title" title="' + x.esc(data.fullTitle) + '">' + x.esc(data.fullTitle) + '</strong>' +
          '<div class="pm-insp-acts">' +
            '<button type="button" class="pc-btn pc-btn--secondary pc-btn--sm" id="pm-insp-hop" aria-pressed="' + (focusHops === 1 ? 'true' : 'false') + '">1-hop</button>' +
            (canOpen ? '<button type="button" class="pc-btn pc-btn--primary pc-btn--sm" id="pm-node-open">Open</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="pm-insp-meta">' +
          '<span>Status: <b>' + x.esc(data.status || '—') + '</b></span>' +
          '<span>Owner: <b>' + x.esc(data.assignee || 'Unassigned') + '</b></span>' +
          '<span>' + x.esc(dateStr) + '</span>' +
        '</div>' +
        (editMode && data.kind === 'task'
          ? '<div id="pm-edit-controls" class="pm-edit-controls">' +
              '<select class="sel" id="pm-node-status" aria-label="Change status">' + statusOpts + '</select>' +
              '<select class="sel" id="pm-node-link" aria-label="Link to parent">' + parentOpts + '</select>' +
            '</div>'
          : '');

      var hopBtn = inspEl.querySelector('#pm-insp-hop');
      if (hopBtn) {
        hopBtn.onclick = async function () {
          focusHops = focusHops === 1 ? 0 : 1;
          syncHopButtons();
          hopBtn.setAttribute('aria-pressed', focusHops === 1 ? 'true' : 'false');
          if (viewMode === 'graph') {
            applyHopFocus(cy, data.id, focusHops);
          } else {
            await refreshModelAndRender();
          }
        };
      }

      var openBtn = inspEl.querySelector('#pm-node-open');
      if (openBtn) {
        openBtn.onclick = async function () {
          close();
          if (data.kind === 'flow') {
            await x.jumpToFlowNode(data.projectId, data.diagramId, data.rawId);
          } else if (data.kind === 'task') {
            var t = (S.allTasks || []).find(function (z) { return z.id === data.rawId; });
            if (t) await x.jumpToAction(t);
          }
        };
      }

      var stSel = inspEl.querySelector('#pm-node-status');
      if (stSel) {
        stSel.onchange = async function () {
          var t = (S.allTasks || []).find(function (z) { return z.id === data.rawId; });
          if (!t) return;
          var snap = JSON.parse(JSON.stringify(t));
          t.fields = Object.assign({}, t.fields, { status: stSel.value, modified: x.now().replace('T', ' ').slice(0, 16) });
          await x.dbAtomicBatch({
            writes: [
              { store: 'tasks', rec: t },
              { store: 'task_outbox', rec: x.makeOutboxOp(t.id, 'map_status', { status: stSel.value }) }
            ]
          });
          await x.refreshWorkspaceData();
          x.showHubUndoToast('Status updated', snap);
          data.status = stSel.value;
          await refreshModelAndRender();
        };
      }

      var linkSel = inspEl.querySelector('#pm-node-link');
      if (linkSel) {
        linkSel.onchange = async function () {
          var targetParentId = linkSel.value;
          if (!targetParentId) return;
          var t = (S.allTasks || []).find(function (z) { return z.id === data.rawId; });
          if (!t) return;
          var snap = JSON.parse(JSON.stringify(t));
          t.parentTaskId = targetParentId;
          await x.dbAtomicBatch({
            writes: [
              { store: 'tasks', rec: t },
              { store: 'task_outbox', rec: x.makeOutboxOp(t.id, 'map_link', { parentTaskId: targetParentId }) }
            ]
          });
          await x.refreshWorkspaceData();
          x.showHubUndoToast('Linked parent task', snap);
          data.parentTaskId = targetParentId;
          await refreshModelAndRender();
        };
      }
    }

    function renderOutline(model) {
      if (!model || !model.nodes.length) {
        outlineHost.innerHTML = '<div class="pm-empty">No tasks or flow nodes in this project yet</div>';
        return;
      }
      var selId = selectedNodeData ? selectedNodeData.id : null;
      var renderRow = function (d) {
        var isSub = d.kind === 'task' && !!d.parentTaskId;
        var metaBits = [];
        if (d.assignee) metaBits.push('@' + d.assignee);
        if (d.followUpAt) metaBits.push('Follow-up ' + String(d.followUpAt).slice(0, 10));
        else if (d.dueDate) metaBits.push('Due ' + d.dueDate);
        return '<div class="pm-out-row' + (isSub ? ' pm-out-row--sub' : '') + (selId === d.id ? ' is-sel' : '') + '" role="button" tabindex="0" data-pm-nid="' + x.esc(d.id) + '">' +
          '<div class="pm-out-main">' +
            '<span class="pm-out-title">' + x.esc(d.fullTitle) + '</span>' +
            (metaBits.length ? '<span class="pm-out-meta">' + x.esc(metaBits.join(' · ')) + '</span>' : '') +
          '</div>' +
          '<div class="pm-out-right">' + statusBadgesHtml(d) + '</div>' +
        '</div>';
      };
      var html = model.tiers.map(function (grp) {
        if (!grp.nodes.length) return '';
        var primary = grp.tier === 3 ? grp.nodes.filter(function (d) { return !d.isCanvasPrimitive; }) : grp.nodes;
        var canvasItems = grp.tier === 3 ? grp.nodes.filter(function (d) { return !!d.isCanvasPrimitive; }) : [];
        var rows = primary.map(renderRow).join('');
        var canvasHtml = canvasItems.length
          ? '<details class="pm-tier-sub">' +
              '<summary class="pm-tier-sub-hd"><span>Canvas items (' + canvasItems.length + ')</span></summary>' +
              '<div class="pm-tier-list">' + canvasItems.map(renderRow).join('') + '</div>' +
            '</details>'
          : '';
        return '<details class="pm-tier-group" open>' +
          '<summary class="pm-tier-hd"><span>Tier ' + grp.tier + ' · ' + x.esc(grp.title) + '</span><span class="pm-tier-cnt">' + (primary.length || canvasItems.length) + '</span></summary>' +
          '<div class="pm-tier-list">' + rows + canvasHtml + '</div>' +
        '</details>';
      }).join('');
      outlineHost.innerHTML = html || '<div class="pm-empty">No matching nodes in current scope</div>';

      outlineHost.querySelectorAll('[data-pm-nid]').forEach(function (row) {
        var selectRow = function () {
          var d = model.nodeMap.get(row.dataset.pmNid);
          if (!d) return;
          outlineHost.querySelectorAll('.pm-out-row.is-sel').forEach(function (el) { el.classList.remove('is-sel'); });
          row.classList.add('is-sel');
          renderInspector(d);
        };
        row.onclick = selectRow;
        row.ondblclick = async function () {
          var d = model.nodeMap.get(row.dataset.pmNid);
          if (!d) return;
          if (d.kind === 'flow') { close(); await x.jumpToFlowNode(d.projectId, d.diagramId, d.rawId); }
          else if (d.kind === 'task') {
            var t = (S.allTasks || []).find(function (z) { return z.id === d.rawId; });
            if (t) { close(); await x.jumpToAction(t); }
          }
        };
        row.onkeydown = function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRow(); }
        };
      });
    }

    function mountCytoscape(model) {
      if (cy) { try { cy.destroy(); } catch (_) {} cy = null; }
      var cyNodes = model && model.nodes ? model.nodes.filter(function (n) { return !(n.data && n.data.isCanvasPrimitive); }) : [];
      var cyNodeIds = new Set(cyNodes.map(function (n) { return n.data.id; }));
      var cyEdges = model && model.edges ? model.edges.filter(function (e) { return cyNodeIds.has(e.data.source) && cyNodeIds.has(e.data.target); }) : [];
      if (!cyNodes.length) {
        cyHost.innerHTML = '<div class="pm-empty">No tasks or flow nodes in this project yet</div>';
        return;
      }
      cyHost.innerHTML = '';
      if (typeof global.cytoscape !== 'function') {
        cyHost.innerHTML = '<div class="pm-empty">Cytoscape unavailable</div>';
        return;
      }
      var themeAttr = typeof document !== 'undefined' ? (document.documentElement.dataset && document.documentElement.dataset.theme) : '';
      var isDark = themeAttr === 'dark' || (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) || (!themeAttr && typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      var surfaceBg = isDark ? '#1c2120' : '#ffffff';
      var inkCol = isDark ? '#eef3f1' : '#161a18';
      var borderCol = isDark ? '#35403d' : '#d5dce0';
      var redMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      cy = global.cytoscape({
        container: cyHost,
        elements: cyNodes.concat(cyEdges),
        style: [
          {
            selector: 'node',
            style: {
              'label': 'data(label)',
              'font-size': '10px',
              'text-wrap': 'ellipsis',
              'text-max-width': '96px',
              'text-valign': 'bottom',
              'text-halign': 'center',
              'text-margin-y': 6,
              'text-background-opacity': 0.96,
              'text-background-color': surfaceBg,
              'text-background-padding': '3px',
              'text-background-shape': 'roundrectangle',
              'text-border-width': 1,
              'text-border-opacity': 0.75,
              'text-border-color': borderCol,
              'background-color': '#0F5B54',
              'color': inkCol,
              'width': 26,
              'height': 26
            }
          },
          { selector: 'node[kind="project"]', style: { 'shape': 'diamond', 'background-color': '#1D4ED8', 'width': 32, 'height': 32 } },
          { selector: 'node[kind="flow"]', style: { 'shape': 'round-rectangle', 'background-color': '#4A4B9D' } },
          { selector: 'node[kind="doc"]', style: { 'shape': 'tag', 'background-color': '#0E7490', 'width': 22, 'height': 22 } },
          { selector: 'node.pm-overdue', style: { 'border-width': 2.5, 'border-color': '#D94F45' } },
          { selector: 'node.pm-waiting', style: { 'background-color': '#D97706' } },
          { selector: 'node.pm-snooze3', style: { 'border-style': 'dashed', 'border-width': 2.5, 'border-color': '#B45309' } },
          { selector: 'node.pm-done', style: { 'background-color': '#6B7280', 'opacity': 0.7 } },
          {
            selector: 'edge',
            style: {
              'label': '',
              'text-opacity': 0,
              'width': 1.5,
              'line-color': '#9CA3AF',
              'target-arrow-color': '#9CA3AF',
              'target-arrow-shape': 'triangle',
              'curve-style': 'bezier',
              'control-point-step-size': 36
            }
          },
          {
            selector: 'edge:selected, edge.is-focus-edge',
            style: {
              'label': 'data(label)',
              'text-opacity': 1,
              'font-size': '9px',
              'color': inkCol,
              'text-background-opacity': 0.96,
              'text-background-color': surfaceBg,
              'text-background-padding': '3px',
              'text-background-shape': 'roundrectangle',
              'text-border-width': 1,
              'text-border-opacity': 0.75,
              'text-border-color': borderCol,
              'line-color': '#0F5B54',
              'target-arrow-color': '#0F5B54',
              'width': 2
            }
          },
          { selector: '.pm-dim', style: { 'opacity': 0.2 } },
          { selector: '.pm-focus', style: { 'border-width': 2.5, 'border-color': '#D97706' } }
        ],
        layout: { name: 'preset' }
      });
      cyHost._cy = cy;

      cy.on('tap', 'node', function (evt) {
        var data = evt.target.data();
        renderInspector(data);
        applyHopFocus(cy, data.id, focusHops);
      });
      cy.on('tap', function (evt) {
        if (evt.target === cy) {
          applyHopFocus(cy, null, 0);
          renderInspector(null);
        }
      });

      var settleCyFit = function () {
        if (!cy || cy.destroyed()) return;
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              if (!cy || cy.destroyed()) return;
              cy.resize();
              cy.fit(undefined, 44);
            });
          });
        } else {
          cy.resize();
          cy.fit(undefined, 44);
        }
      };

      // Defer resize + tiered layout + fit until modal/container is painted, then double-RAF settle
      var doLayout = function () {
        if (!cy || cy.destroyed()) return;
        runTieredLayout(cy, redMotion);
        if (selectedNodeData && focusHops > 0) {
          applyHopFocus(cy, selectedNodeData.id, focusHops);
        }
        settleCyFit();
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { setTimeout(doLayout, 30); });
      } else {
        setTimeout(doLayout, 30);
      }
    }

    async function refreshModelAndRender() {
      currentModel = await buildMapModel(curPid, {
        includeDocs: includeDocs,
        scope: viewMode === 'outline' ? focusHops : 0,
        focusId: selectedNodeData ? selectedNodeData.id : null
      });
      if (!userPinnedView) {
        viewMode = (isNarrowMobile() || currentModel.nodes.length > 25) ? 'outline' : 'graph';
      }
      syncViewButtons();
      renderOutline(currentModel);
      if (viewMode === 'graph') {
        mountCytoscape(currentModel);
      }
      if (selectedNodeData && currentModel.nodeMap.has(selectedNodeData.id)) {
        renderInspector(currentModel.nodeMap.get(selectedNodeData.id));
      } else if (selectedNodeData) {
        renderInspector(null);
      }
    }

    var projSelEl = m.querySelector('#pm-map-proj');
    if (projSelEl) {
      projSelEl.onchange = function (e) {
        curPid = e.target.value;
        selectedNodeData = null;
        renderInspector(null);
        refreshModelAndRender();
      };
    }

    m.querySelectorAll('[data-pm-view]').forEach(function (b) {
      b.onclick = function () {
        viewMode = b.dataset.pmView;
        userPinnedView = true;
        syncViewButtons();
        if (viewMode === 'graph') {
          mountCytoscape(currentModel);
        } else {
          refreshModelAndRender();
        }
      };
    });

    m.querySelectorAll('[data-pm-hop]').forEach(function (b) {
      b.onclick = function () {
        focusHops = Number(b.dataset.pmHop) || 0;
        syncHopButtons();
        if (viewMode === 'graph') {
          applyHopFocus(cy, selectedNodeData ? selectedNodeData.id : null, focusHops);
        } else {
          refreshModelAndRender();
        }
      };
    });

    var docsBtn = m.querySelector('#pm-docs-toggle');
    if (docsBtn) {
      docsBtn.onclick = function () {
        includeDocs = !includeDocs;
        docsBtn.setAttribute('aria-pressed', includeDocs ? 'true' : 'false');
        docsBtn.textContent = includeDocs ? 'Docs: On' : 'Docs: Off';
        refreshModelAndRender();
      };
    }

    m.querySelector('#pm-edit-toggle').onclick = function (e) {
      editMode = !editMode;
      var btn = e.currentTarget;
      btn.setAttribute('aria-pressed', editMode ? 'true' : 'false');
      btn.classList.toggle('pc-btn--primary', editMode);
      btn.classList.toggle('pc-btn--secondary', !editMode);
      btn.textContent = editMode ? 'Mode: Edit/Connect' : 'Mode: Inspect';
      if (selectedNodeData) renderInspector(selectedNodeData);
    };

    await refreshModelAndRender();
  }

  function normProjStatus(raw) {
    var s = String(raw || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    if (!s || s === 'open' || s === 'todo' || s === 'in-progress' || s === 'active') return 'active';
    if (s === 'closed' || s === 'completed' || s === 'done' || s === 'archived') return 'completed';
    if (s === 'on-hold' || s === 'hold' || s === 'paused' || s === 'waiting') return 'on-hold';
    if (s === 'not-started' || s === 'planned' || s === 'draft') return 'not-started';
    return 'active';
  }

  function buildProjectTree(state) {
    var s = state || {};
    var rawFilter = String(s.statusFilter || 'all').trim().toLowerCase().replace(/[\s_]+/g, '-');
    var statusFilter = ['all', 'active', 'on-hold', 'not-started', 'completed'].indexOf(rawFilter) >= 0 ? rawFilter : 'all';
    var allProjects = Array.isArray(s.projects) ? s.projects : [];
    var allTasks = Array.isArray(s.allTasks) ? s.allTasks : [];
    var allDiagrams = Array.isArray(s.diagrams) ? s.diagrams : [];
    var expandedId = s.expandedProjectId || null;
    var hasActiveScope = !!(s.activeProjectId && allProjects.some(function (p) { return p && p.id === s.activeProjectId; }));
    var activeProjectId = hasActiveScope ? s.activeProjectId : null;
    var activeTaskId = s.activeTaskId || null;
    var activeDiagramId = s.activeDiagramId || null;
    var groupState = (s.groupState && typeof s.groupState === 'object') ? s.groupState : {};
    var checkDone = typeof s.isTaskDone === 'function'
      ? s.isTaskDone
      : function (t) {
          var st = String((t && t.fields && t.fields.status) || '01. Todo').toLowerCase();
          return !!(t && (t.done || /done|complete|closed/i.test(st)));
        };

    var filtered = allProjects.filter(function (pr) {
      var st = normProjStatus(pr && pr.status);
      if (statusFilter === 'all') return true;
      return st === statusFilter;
    });

    return filtered.map(function (pr) {
      var kids = allTasks.filter(function (t) { return t && t.projectId === pr.id && !t.parentTaskId; });
      var flows = allDiagrams.filter(function (d) { return d && d.projectId === pr.id; });
      var open = expandedId === pr.id;
      var openCount = kids.filter(function (t) { return !checkDone(t); }).length + flows.length;
      var flowsKey = pr.id + ':flows';
      var itemsKey = pr.id + ':items';
      var fOpen = groupState[flowsKey] !== false;
      var iOpen = groupState[itemsKey] !== false;
      var rawStatus = normProjStatus(pr && pr.status);
      var stLbl = rawStatus.replace(/-/g, ' ');
      var isArchived = rawStatus === 'completed';
      var ms = Array.isArray(pr.milestones) && pr.milestones.length ? pr.milestones : null;
      var curIdx = ms ? ms.findIndex(function (m) { return !m.done; }) : -1;
      var stageName = isArchived ? stLbl : (ms ? (curIdx >= 0 ? ms[curIdx].name : ms[ms.length - 1].name) : 'No milestones');

      return {
        id: pr.id,
        code: pr.code || 'PRJ',
        title: pr.title || pr.code || 'Project',
        rawStatus: rawStatus,
        statusLabel: stLbl,
        isArchived: isArchived,
        targetDate: pr.targetDate || '',
        milestones: ms,
        currentStageIndex: curIdx,
        currentStageName: stageName,
        count: openCount,
        expanded: open,
        isActiveProject: activeProjectId === pr.id,
        flowsKey: flowsKey,
        itemsKey: itemsKey,
        flowsOpen: fOpen,
        itemsOpen: iOpen,
        hasArtifacts: flows.length > 0 || kids.length > 0,
        flows: flows.map(function (d) {
          return {
            id: d.id,
            projectId: pr.id,
            title: d.title || 'Flow',
            kind: 'flow',
            active: activeDiagramId === d.id
          };
        }),
        items: kids.map(function (t) {
          return {
            id: t.id,
            projectId: pr.id,
            title: t.title || 'Untitled',
            kind: t.isNote ? 'note' : 'task',
            isNote: !!t.isNote,
            active: activeTaskId === t.id
          };
        })
      };
    });
  }

  global.PCProjectMap = {
    init: init,
    buildMapModel: buildMapModel,
    buildProjectGraph: buildMapModel,
    buildProjectTree: buildProjectTree,
    openProjectMap: openProjectMap
  };
})(typeof window !== 'undefined' ? window : globalThis);
