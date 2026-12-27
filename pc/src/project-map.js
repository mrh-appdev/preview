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

  async function buildProjectGraph(projectId) {
    var x = c();
    var S = x.getState();
    var allTasks = S.allTasks || [];
    var pid = projectId && projectId !== 'all' && projectId !== 'projects' && projectId !== 'none' ? projectId : null;
    var tasks = pid ? allTasks.filter(function (t) { return t.projectId === pid; }) : allTasks.slice();
    var flowNodes = [];
    try { flowNodes = await x.dbAll('nodes'); } catch (_) {}
    if (pid) flowNodes = (flowNodes || []).filter(function (n) { return n.projectId === pid; });

    var nodeMap = new Map();
    var nodes = [];
    var edges = [];

    tasks.forEach(function (t) {
      var id = 't:' + t.id;
      var data = {
        id: id,
        rawId: t.id,
        kind: 'task',
        label: (t.title || 'Untitled').slice(0, 42),
        fullTitle: t.title || 'Untitled',
        status: (t.fields && t.fields.status) || '01. Todo',
        assignee: t.assignee || t.waitingFor || (t.fields && t.fields.owner) || '',
        dueDate: (t.fields && t.fields.dueDate) || '',
        done: x.isTaskDone(t)
      };
      nodeMap.set(id, data);
      nodes.push({ data: data });
    });

    (flowNodes || []).forEach(function (n) {
      if (!n.label && n.kind === 'swimlane') return;
      var id = 'f:' + n.id;
      var lbl = String(n.label || n.kind || 'Step').split('\n')[0];
      var data = {
        id: id,
        rawId: n.id,
        diagramId: n.diagramId,
        projectId: n.projectId,
        kind: 'flow',
        label: lbl.slice(0, 36),
        fullTitle: lbl,
        status: n.kind || 'step',
        assignee: '',
        dueDate: '',
        done: false
      };
      nodeMap.set(id, data);
      nodes.push({ data: data });
    });

    var edgeSeen = new Set();
    var addEdge = function (id, source, target, kind) {
      if (!nodeMap.has(source) || !nodeMap.has(target) || source === target) return;
      var key = source + '->' + target + ':' + kind;
      if (edgeSeen.has(key)) return;
      edgeSeen.add(key);
      edges.push({ data: { id: id, source: source, target: target, kind: kind } });
    };

    tasks.forEach(function (t) {
      var tid = 't:' + t.id;
      if (t.parentTaskId) addEdge('ep_' + t.id, 't:' + t.parentTaskId, tid, 'parent');
      if (t.walkthroughNodeId) addEdge('ew_' + t.id, 'f:' + t.walkthroughNodeId, tid, 'flow');
      if (Array.isArray(t.docRefs)) {
        t.docRefs.forEach(function (r, idx) {
          if (r && (r.noteId || r.taskId)) {
            addEdge('er_' + t.id + '_' + idx, tid, 't:' + (r.noteId || r.taskId), 'ref');
          } else if (r && r.nodeId) {
            addEdge('ef_' + t.id + '_' + idx, tid, 'f:' + r.nodeId, 'flow');
          }
        });
      }
    });

    return { nodes: nodes, edges: edges };
  }

  function applyHopFocus(cy, selectedId, hops) {
    if (!cy) return;
    cy.elements().removeClass('pm-dim pm-focus');
    if (!selectedId || !hops) return;
    var root = cy.getElementById(selectedId);
    if (!root || !root.length) return;
    var hood = root;
    for (var i = 0; i < hops; i++) {
      hood = hood.union(hood.closedNeighborhood());
    }
    cy.elements().difference(hood).addClass('pm-dim');
    hood.addClass('pm-focus');
  }

  async function openProjectMap(opts) {
    var x = c();
    var S = x.getState();
    var curPid = (opts && opts.projectId) || (S.wsProj && S.wsProj !== 'all' && S.wsProj !== 'projects' && S.wsProj !== 'none' ? S.wsProj : (S.wsView === 'all' ? 'all' : ((S.project && S.project.id) || 'all')));
    var editMode = false;
    var focusHops = 0;
    var selectedNodeData = null;

    var projOpts = '<option value="all"' + (curPid === 'all' ? ' selected' : '') + '>All Projects</option>' +
      (S.projects || []).map(function (p) {
        return '<option value="' + x.esc(p.id) + '"' + (curPid === p.id ? ' selected' : '') + '>' + x.esc(p.code || p.title) + '</option>';
      }).join('');

    var bodyHtml = '<div class="pm-map-wrap" style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="pm-map-bar" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<select class="sel" id="pm-map-proj" aria-label="Project" style="min-height:30px;font-size:12px">' + projOpts + '</select>' +
        '<div class="seg-sw" role="group" aria-label="Focus hops" style="padding:2px">' +
          '<button type="button" data-pm-hop="0" class="on" style="padding:3px 9px;font-size:11.5px">All</button>' +
          '<button type="button" data-pm-hop="1" style="padding:3px 9px;font-size:11.5px">1-hop</button>' +
          '<button type="button" data-pm-hop="2" style="padding:3px 9px;font-size:11.5px">2-hop</button>' +
        '</div>' +
        '<button type="button" class="pc-btn pc-btn--secondary pc-btn--sm" id="pm-edit-toggle" aria-pressed="false" style="margin-left:auto;min-height:30px;font-size:11.5px">Mode: Inspect</button>' +
      '</div>' +
      '<div id="pm-cy-host" style="width:100%;height:min(54vh,440px);border:1px solid var(--line);border-radius:12px;background:var(--paper);position:relative"></div>' +
      '<div id="pm-node-pop" class="pc-card" style="padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface)" hidden></div>' +
    '</div>';

    var modalObj = x.openModal('Project Map', bodyHtml, { hideSave: true, center: true });
    var m = modalObj.m;
    var close = modalObj.close;
    var cyHost = m.querySelector('#pm-cy-host');
    var popEl = m.querySelector('#pm-node-pop');
    var cy = null;

    var renderNodeSummary = function (data) {
      selectedNodeData = data || null;
      if (!data) { popEl.hidden = true; popEl.innerHTML = ''; return; }
      var tasks = (S.allTasks || []).filter(function (t) { return t.id !== data.rawId; });
      var statusOpts = x.Status.allOptions().map(function (v) {
        return '<option value="' + x.esc(v) + '"' + (x.Status.normalize(data.status) === v ? ' selected' : '') + '>' + x.esc(x.Status.label(v)) + '</option>';
      }).join('');
      var parentOpts = '<option value="">Link to parent…</option>' + tasks.slice(0, 40).map(function (t) {
        return '<option value="' + x.esc(t.id) + '">' + x.esc(t.title || 'Untitled') + '</option>';
      }).join('');

      popEl.hidden = false;
      popEl.innerHTML = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span class="pill pill-b" style="font-size:10px">' + x.esc(data.kind === 'flow' ? 'Flow Step' : 'Task') + '</span>' +
        '<strong style="font-size:13px;flex:1;min-width:120px">' + x.esc(data.fullTitle) + '</strong>' +
        '<button type="button" class="pc-btn pc-btn--primary pc-btn--sm" id="pm-node-open" style="min-height:28px;font-size:11.5px">Open</button>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:11.5px;color:var(--text2)">' +
        '<span>Status: <b>' + x.esc(data.status || '—') + '</b></span>' +
        '<span>Assignee: <b>' + x.esc(data.assignee || 'Unassigned') + '</b></span>' +
        '<span>Due: <b>' + x.esc(data.dueDate || '—') + '</b></span>' +
      '</div>' +
      (editMode && data.kind === 'task'
        ? '<div id="pm-edit-controls" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px solid var(--line)">' +
            '<select class="sel" id="pm-node-status" aria-label="Change status" style="min-height:28px;font-size:11.5px">' + statusOpts + '</select>' +
            '<select class="sel" id="pm-node-link" aria-label="Link to parent" style="min-height:28px;font-size:11.5px;max-width:180px">' + parentOpts + '</select>' +
          '</div>'
        : '');

      popEl.querySelector('#pm-node-open').onclick = async function () {
        close();
        if (data.kind === 'flow') {
          await x.jumpToFlowNode(data.projectId, data.diagramId, data.rawId);
        } else {
          var t = (S.allTasks || []).find(function (z) { return z.id === data.rawId; });
          if (t) await x.jumpToAction(t);
        }
      };

      var stSel = popEl.querySelector('#pm-node-status');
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
          await mountGraph(curPid);
        };
      }

      var linkSel = popEl.querySelector('#pm-node-link');
      if (linkSel) {
        linkSel.onchange = async function () {
          var pid = linkSel.value;
          if (!pid) return;
          var t = (S.allTasks || []).find(function (z) { return z.id === data.rawId; });
          if (!t) return;
          var snap = JSON.parse(JSON.stringify(t));
          t.parentTaskId = pid;
          await x.dbAtomicBatch({
            writes: [
              { store: 'tasks', rec: t },
              { store: 'task_outbox', rec: x.makeOutboxOp(t.id, 'map_link', { parentTaskId: pid }) }
            ]
          });
          await x.refreshWorkspaceData();
          x.showHubUndoToast('Linked parent task', snap);
          await mountGraph(curPid);
        };
      }
    };

    var mountGraph = async function (pid) {
      curPid = pid;
      var graph = await buildProjectGraph(pid);
      if (cy) { try { cy.destroy(); } catch (_) {} cy = null; }
      if (!graph.nodes.length) {
        cyHost.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text3);font-size:13px">No tasks or flow nodes in this project yet</div>';
        renderNodeSummary(null);
        return;
      }
      cyHost.innerHTML = '';
      var redMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (typeof global.cytoscape === 'function') {
        cy = global.cytoscape({
          container: cyHost,
          elements: graph.nodes.concat(graph.edges),
          style: [
            { selector: 'node', style: { 'label': 'data(label)', 'font-size': '11px', 'text-valign': 'bottom', 'text-margin-y': 4, 'background-color': '#0F5B54', 'color': '#22252A', 'width': 26, 'height': 26 } },
            { selector: 'node[kind="flow"]', style: { 'shape': 'round-rectangle', 'background-color': '#4A4B9D' } },
            { selector: 'node[?done]', style: { 'background-color': '#6B7280', 'opacity': 0.7 } },
            { selector: 'edge', style: { 'width': 1.5, 'line-color': '#9CA3AF', 'target-arrow-color': '#9CA3AF', 'target-arrow-shape': 'triangle', 'curve-style': 'bezier' } },
            { selector: '.pm-dim', style: { 'opacity': 0.2 } },
            { selector: '.pm-focus', style: { 'border-width': 2.5, 'border-color': '#D97706' } }
          ],
          layout: { name: graph.edges.length ? 'breadthfirst' : 'grid', animate: !redMotion, padding: 20 }
        });
        cy.on('tap', 'node', function (evt) {
          var data = evt.target.data();
          renderNodeSummary(data);
          applyHopFocus(cy, data.id, focusHops);
        });
        cy.on('tap', function (evt) {
          if (evt.target === cy) {
            applyHopFocus(cy, null, 0);
            renderNodeSummary(null);
          }
        });
      } else {
        cyHost.innerHTML = '<div style="padding:12px;color:var(--text3)">Cytoscape unavailable</div>';
      }
    };

    m.querySelector('#pm-map-proj').onchange = function (e) { mountGraph(e.target.value); };
    m.querySelectorAll('[data-pm-hop]').forEach(function (b) {
      b.onclick = function () {
        focusHops = Number(b.dataset.pmHop) || 0;
        m.querySelectorAll('[data-pm-hop]').forEach(function (btn) { btn.classList.toggle('on', btn === b); });
        applyHopFocus(cy, selectedNodeData ? selectedNodeData.id : null, focusHops);
      };
    });
    m.querySelector('#pm-edit-toggle').onclick = function (e) {
      editMode = !editMode;
      var btn = e.currentTarget;
      btn.setAttribute('aria-pressed', editMode ? 'true' : 'false');
      btn.classList.toggle('pc-btn--primary', editMode);
      btn.classList.toggle('pc-btn--secondary', !editMode);
      btn.textContent = editMode ? 'Mode: Edit/Connect' : 'Mode: Inspect';
      if (selectedNodeData) renderNodeSummary(selectedNodeData);
    };

    await mountGraph(curPid);
  }

  global.PCProjectMap = {
    init: init,
    buildProjectGraph: buildProjectGraph,
    openProjectMap: openProjectMap
  };
})(typeof window !== 'undefined' ? window : globalThis);
