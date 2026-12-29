/* ==========================================================================
   PocketCards — Flows View (Full-screen Cytoscape + Bidirectional Item Links)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { escapeHtml, store, uid } from '../store.js';
import { showToast } from '../components/toast.js';

let cy = null;
let selectedFlowId = null;
let selectedNodeId = null;
let connectSourceId = null;

function destroyCy() {
  if (cy) {
    try { cy.destroy(); } catch {}
    cy = null;
  }
}

function getCyColors() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    nodeBg: dark ? '#222831' : '#FFFFFF',
    nodeBorder: dark ? '#3D4856' : '#CBD5E1',
    nodeText: dark ? '#F1F5F9' : '#1E293B',
    accent: dark ? '#38B29A' : '#0F5E52',
    edgeColor: dark ? '#526071' : '#94A3B8',
    linkedBg: dark ? '#183630' : '#E8F5F2'
  };
}

function mountCytoscape(canvasEl, flow, onSelectNode) {
  destroyCy();
  if (!window.cytoscape || !flow) return;

  const c = getCyColors();
  const elements = [
    ...(flow.nodes || []).map((n) => ({
      data: {
        id: n.id,
        label: n.label,
        kind: n.kind || 'step',
        linkedItemId: n.linkedItemId || ''
      },
      position: { x: n.x ?? 180, y: n.y ?? 160 }
    })),
    ...(flow.edges || []).map((e) => ({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label || ''
      }
    }))
  ];

  cy = window.cytoscape({
    container: canvasEl,
    elements,
    layout: { name: 'preset' },
    wheelSensitivity: 0.25,
    style: [
      {
        selector: 'node',
        style: {
          label: 'data(label)',
          'text-valign': 'center',
          'text-halign': 'center',
          'font-family': 'Inter, sans-serif',
          'font-size': '12px',
          'font-weight': 600,
          color: c.nodeText,
          'background-color': c.nodeBg,
          'border-width': 1.5,
          'border-color': c.nodeBorder,
          shape: 'round-rectangle',
          width: 'label',
          height: 38,
          padding: '14px',
          'text-wrap': 'wrap',
          'text-max-width': '140px'
        }
      },
      {
        selector: 'node[linkedItemId != ""]',
        style: {
          'background-color': c.linkedBg,
          'border-color': c.accent,
          'border-width': 2
        }
      },
      {
        selector: 'node[kind = "decision"]',
        style: { shape: 'diamond', height: 52 }
      },
      {
        selector: 'node:selected',
        style: {
          'border-color': c.accent,
          'border-width': 2.5
        }
      },
      {
        selector: 'edge',
        style: {
          width: 1.8,
          'line-color': c.edgeColor,
          'target-arrow-color': c.edgeColor,
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          label: 'data(label)',
          'font-size': '10px',
          color: c.nodeText,
          'text-background-color': c.nodeBg,
          'text-background-opacity': 0.85,
          'text-background-padding': '2px'
        }
      }
    ]
  });

  cy.on('tap', 'node', (evt) => {
    const node = evt.target;
    if (connectSourceId && connectSourceId !== node.id()) {
      const updatedEdges = [
        ...(flow.edges || []),
        { id: uid('e'), source: connectSourceId, target: node.id(), label: '' }
      ];
      connectSourceId = null;
      store.updateFlow(flow.id, { edges: updatedEdges });
      showToast('Connected nodes');
      return;
    }
    onSelectNode(node.id());
  });

  cy.on('tap', (evt) => {
    if (evt.target === cy) {
      connectSourceId = null;
      onSelectNode(null);
    }
  });

  cy.on('dragfree', 'node', () => {
    const updatedNodes = (flow.nodes || []).map((n) => {
      const cyNode = cy.getElementById(n.id);
      if (!cyNode || !cyNode.length) return n;
      const pos = cyNode.position();
      return { ...n, x: Math.round(pos.x), y: Math.round(pos.y) };
    });
    store.updateFlow(flow.id, { nodes: updatedNodes }, { silent: true });
  });

  if (selectedNodeId) {
    cy.getElementById(selectedNodeId)?.select();
  }
}

export function renderFlows(container, params = {}) {
  if (params.flow && store.getFlow(params.flow)) {
    selectedFlowId = params.flow;
  }
  if (params.node) {
    selectedNodeId = params.node;
  }

  const flows = store.state.flows;
  if (!selectedFlowId || !store.getFlow(selectedFlowId)) {
    selectedFlowId = flows[0]?.id || null;
  }
  const flow = selectedFlowId ? store.getFlow(selectedFlowId) : null;
  const activeNode = flow && selectedNodeId ? flow.nodes.find((n) => n.id === selectedNodeId) : null;
  const linkedItem = activeNode?.linkedItemId ? store.getItem(activeNode.linkedItemId) : null;

  container.innerHTML = `
    <section class="flows-shell" aria-label="Process Flows">
      <header class="flows-toolbar">
        <select class="select select-sm" id="flw-select" aria-label="Select flow" style="min-width:170px">
          ${flows
            .map(
              (f) =>
                `<option value="${escapeHtml(f.id)}" ${f.id === selectedFlowId ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
            )
            .join('')}
        </select>

        <button type="button" class="btn btn-sm" id="flw-new">${icons.plus} New Flow</button>
        <span class="note-toolbar-sep"></span>
        <button type="button" class="btn btn-primary btn-sm" id="flw-add-node" ${!flow ? 'disabled' : ''}>
          ${icons.plus} Add Step
        </button>
        <button type="button" class="btn btn-sm ${connectSourceId ? 'btn-primary' : ''}" id="flw-connect" ${!flow ? 'disabled' : ''}>
          ${connectSourceId ? 'Click target node…' : 'Connect'}
        </button>
        <button type="button" class="btn btn-sm" id="flw-layout" ${!flow ? 'disabled' : ''}>Auto-layout</button>
        <button type="button" class="btn btn-sm" id="flw-fit" ${!flow ? 'disabled' : ''}>Fit</button>

        ${
          flow
            ? `<button type="button" class="btn btn-ghost btn-sm" id="flw-delete" style="margin-left:auto" title="Delete flow">${icons.trash}</button>`
            : ''
        }
      </header>

      <div class="flows-stage">
        <div class="flows-canvas" id="flw-canvas">
          ${
            !window.cytoscape
              ? `<div class="empty-state" style="height:100%"><div class="empty-state-title">Cytoscape library loading…</div></div>`
              : !flow
              ? `<div class="empty-state" style="height:100%"><div class="empty-state-title">No flows yet</div><button type="button" class="btn btn-primary" id="flw-empty-new">Create first flow</button></div>`
              : ''
          }
        </div>

        ${
          activeNode
            ? `<aside class="flows-inspector" aria-label="Node inspector">
                <div style="display:flex;align-items:center;justify-content:space-between">
                  <strong style="font-size:14px">Step Inspector</strong>
                  <button type="button" class="icon-btn" id="flw-close-insp" aria-label="Close inspector">${icons.close}</button>
                </div>

                <label class="field">
                  <span class="field-label">Label</span>
                  <input type="text" class="input input-sm" id="flw-node-label" value="${escapeHtml(activeNode.label)}" />
                </label>

                <label class="field">
                  <span class="field-label">Shape / Type</span>
                  <select class="select select-sm" id="flw-node-kind">
                    <option value="start" ${activeNode.kind === 'start' ? 'selected' : ''}>Start</option>
                    <option value="step" ${activeNode.kind === 'step' ? 'selected' : ''}>Step</option>
                    <option value="decision" ${activeNode.kind === 'decision' ? 'selected' : ''}>Decision</option>
                    <option value="end" ${activeNode.kind === 'end' ? 'selected' : ''}>End</option>
                  </select>
                </label>

                <label class="field">
                  <span class="field-label">Linked Workspace Item</span>
                  <select class="select select-sm" id="flw-node-link">
                    <option value="">None</option>
                    ${store.state.items
                      .map(
                        (it) =>
                          `<option value="${escapeHtml(it.id)}" ${activeNode.linkedItemId === it.id ? 'selected' : ''}>${escapeHtml(it.title)}</option>`
                      )
                      .join('')}
                  </select>
                </label>

                ${
                  linkedItem
                    ? `<button type="button" class="btn btn-primary btn-sm" id="flw-open-linked">
                        Open "${escapeHtml(linkedItem.title)}"
                      </button>`
                    : ''
                }

                <button type="button" class="btn btn-danger btn-sm" id="flw-delete-node" style="margin-top:auto">
                  Delete Step
                </button>
              </aside>`
            : ''
        }
      </div>
    </section>
  `;

  if (flow && window.cytoscape) {
    const canvasEl = container.querySelector('#flw-canvas');
    mountCytoscape(canvasEl, flow, (nodeId) => {
      selectedNodeId = nodeId;
      renderFlows(container);
    });
  }

  container.querySelector('#flw-select')?.addEventListener('change', (e) => {
    selectedFlowId = e.target.value;
    selectedNodeId = null;
    renderFlows(container);
  });

  const createFlowAction = () => {
    const name = prompt('Flow name:', 'New Workflow');
    if (!name) return;
    const f = store.createFlow(name);
    selectedFlowId = f.id;
    selectedNodeId = null;
    showToast(`Created "${f.name}"`);
  };

  container.querySelector('#flw-new')?.addEventListener('click', createFlowAction);
  container.querySelector('#flw-empty-new')?.addEventListener('click', createFlowAction);

  container.querySelector('#flw-add-node')?.addEventListener('click', () => {
    if (!flow) return;
    const newNode = {
      id: uid('n'),
      label: `Step ${(flow.nodes?.length || 0) + 1}`,
      kind: 'step',
      x: 200 + Math.round(Math.random() * 180),
      y: 140 + Math.round(Math.random() * 140),
      linkedItemId: null
    };
    selectedNodeId = newNode.id;
    store.updateFlow(flow.id, { nodes: [...(flow.nodes || []), newNode] });
  });

  container.querySelector('#flw-connect')?.addEventListener('click', () => {
    if (!selectedNodeId) {
      showToast('Select a source step first');
      return;
    }
    connectSourceId = connectSourceId ? null : selectedNodeId;
    renderFlows(container);
  });

  container.querySelector('#flw-layout')?.addEventListener('click', () => {
    if (!cy) return;
    cy.layout({ name: 'breadthfirst', directed: true, padding: 40, spacingFactor: 1.35 }).run();
    const updatedNodes = (flow.nodes || []).map((n) => {
      const pos = cy.getElementById(n.id)?.position();
      return pos ? { ...n, x: Math.round(pos.x), y: Math.round(pos.y) } : n;
    });
    store.updateFlow(flow.id, { nodes: updatedNodes }, { silent: true });
  });

  container.querySelector('#flw-fit')?.addEventListener('click', () => {
    cy?.fit(undefined, 40);
  });

  container.querySelector('#flw-delete')?.addEventListener('click', () => {
    if (!flow) return;
    store.deleteFlow(flow.id);
    selectedFlowId = null;
    selectedNodeId = null;
    showToast('Flow deleted');
  });

  if (activeNode) {
    container.querySelector('#flw-close-insp')?.addEventListener('click', () => {
      selectedNodeId = null;
      renderFlows(container);
    });

    container.querySelector('#flw-node-label')?.addEventListener('change', (e) => {
      const nodes = flow.nodes.map((n) =>
        n.id === activeNode.id ? { ...n, label: e.target.value.trim() || 'Step' } : n
      );
      store.updateFlow(flow.id, { nodes });
    });

    container.querySelector('#flw-node-kind')?.addEventListener('change', (e) => {
      const nodes = flow.nodes.map((n) =>
        n.id === activeNode.id ? { ...n, kind: e.target.value } : n
      );
      store.updateFlow(flow.id, { nodes });
    });

    container.querySelector('#flw-node-link')?.addEventListener('change', (e) => {
      const nodes = flow.nodes.map((n) =>
        n.id === activeNode.id ? { ...n, linkedItemId: e.target.value || null } : n
      );
      store.updateFlow(flow.id, { nodes });
    });

    container.querySelector('#flw-open-linked')?.addEventListener('click', () => {
      if (linkedItem) navigate('workspace', { item: linkedItem.id });
    });

    container.querySelector('#flw-delete-node')?.addEventListener('click', () => {
      const nodes = flow.nodes.filter((n) => n.id !== activeNode.id);
      const edges = flow.edges.filter((e) => e.source !== activeNode.id && e.target !== activeNode.id);
      selectedNodeId = null;
      store.updateFlow(flow.id, { nodes, edges });
    });
  }
}

export function unmountFlows() {
  destroyCy();
}
