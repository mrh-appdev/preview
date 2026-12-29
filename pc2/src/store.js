/* ==========================================================================
   PocketCards — Local-First IndexedDB Store & Domain Model
   ========================================================================== */

const DB_NAME = 'PocketCardsDB_v7';
const DB_VERSION = 1;
const STORE_KEY = 'state_v1';

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHtml(html) {
  if (!html) return '';
  return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isItemOverdue(item) {
  if (!item || item.status === 'done' || !item.dueDate) return false;
  return item.dueDate < todayISO();
}

export function getEffectiveStatus(item) {
  if (isItemOverdue(item)) return 'overdue';
  return item?.status || 'todo';
}

function createSeedState() {
  const now = Date.now();
  const today = todayISO();
  const yesterday = addDaysISO(-1);
  const inTwoDays = addDaysISO(2);

  const p1 = 'prj_q1_launch';
  const p2 = 'prj_design_sys';

  const i1 = 'itm_arch_review';
  const i2 = 'itm_workspace_spec';
  const i3 = 'itm_tiptap_slash';
  const i4 = 'itm_security_audit';
  const i5 = 'itm_sub_tokens';

  return {
    version: 7,
    settings: {
      theme: 'light',
      showCovers: false,
      profileName: 'Local Workspace'
    },
    projects: [
      { id: p1, name: 'Q1 Product Launch', status: 'active', createdAt: now, updatedAt: now },
      { id: p2, name: 'Modern Precision UI', status: 'active', createdAt: now, updatedAt: now }
    ],
    items: [
      {
        id: i1,
        title: 'Finalize Q1 release checklist',
        status: 'doing',
        projectId: p1,
        parentId: null,
        linkedItemIds: [i2],
        tags: ['release', 'priority'],
        dueDate: today,
        richHtml: '<p>Review final QA sign-off and release notes before Friday.</p><div class="note-callout" data-type="callout"><p>Type <strong>/</strong> anywhere in this note for slash commands: <code>/task</code>, <code>/tag</code>, <code>/step</code>, <code>/note</code>, <code>/table</code>, <code>/callout</code>.</p></div>',
        richJson: null,
        coverUrl: null,
        createdAt: now - 86400000 * 2,
        updatedAt: now - 3600000
      },
      {
        id: i2,
        title: 'Workspace filter & grouping architecture',
        status: 'todo',
        projectId: p2,
        parentId: null,
        linkedItemIds: [i1, i3],
        tags: ['ux', 'workspace'],
        dueDate: inTwoDays,
        richHtml: '<p>Single unified Workspace replacing separate Today, Overdue, Notes, and Reminder views.</p><ul><li><p>Filter chips for instant triage</p></li><li><p>Grouping by Status, Project, or Due Date</p></li></ul>',
        richJson: null,
        coverUrl: null,
        createdAt: now - 86400000,
        updatedAt: now - 7200000
      },
      {
        id: i5,
        title: 'Verify OKLCH contrast in dark mode',
        status: 'done',
        projectId: p2,
        parentId: i2,
        linkedItemIds: [],
        tags: ['a11y', 'tokens'],
        dueDate: today,
        richHtml: '<p>Checked primary text, muted metadata, and deep teal accent contrast.</p>',
        richJson: null,
        coverUrl: null,
        createdAt: now - 86400000,
        updatedAt: now - 1800000
      },
      {
        id: i3,
        title: 'Wire Tiptap slash commands',
        status: 'waiting',
        projectId: p2,
        parentId: null,
        linkedItemIds: [i2],
        tags: ['editor'],
        dueDate: null,
        richHtml: '<p>Supports <code>/task</code>, <code>/tag</code>, <code>/step</code>, <code>/note</code>, <code>/table</code>, and <code>/callout</code>.</p>',
        richJson: null,
        coverUrl: null,
        createdAt: now - 5000000,
        updatedAt: now - 5000000
      },
      {
        id: i4,
        title: 'Encrypted backup verification',
        status: 'todo',
        projectId: p1,
        parentId: null,
        linkedItemIds: [],
        tags: ['security', 'local-first'],
        dueDate: yesterday,
        richHtml: '<p>Test AES-GCM + PBKDF2 export and restore round-trip.</p>',
        richJson: null,
        coverUrl: null,
        createdAt: now - 86400000 * 3,
        updatedAt: now - 86400000
      }
    ],
    flows: [
      {
        id: 'flw_release',
        name: 'Release Pipeline',
        updatedAt: now,
        nodes: [
          { id: 'n1', label: 'Draft Scope', kind: 'start', x: 120, y: 160, linkedItemId: i2 },
          { id: 'n2', label: 'Build & Test', kind: 'step', x: 340, y: 160, linkedItemId: i3 },
          { id: 'n3', label: 'Security Check', kind: 'decision', x: 560, y: 160, linkedItemId: i4 },
          { id: 'n4', label: 'Ship Release', kind: 'end', x: 780, y: 160, linkedItemId: i1 }
        ],
        edges: [
          { id: 'e1', source: 'n1', target: 'n2', label: 'spec ready' },
          { id: 'e2', source: 'n2', target: 'n3', label: 'QA pass' },
          { id: 'e3', source: 'n3', target: 'n4', label: 'approved' }
        ]
      }
    ]
  };
}

// ── IndexedDB Persistence ──────────────────────────────────────────────────
function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readFromDB() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(STORE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(DB_NAME);
    return raw ? JSON.parse(raw) : null;
  }
}

async function writeToDB(data) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      const req = tx.objectStore('kv').put(data, STORE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    localStorage.setItem(DB_NAME, JSON.stringify(data));
  }
}

// ── Reactive Store ─────────────────────────────────────────────────────────
class Store {
  #state = createSeedState();
  #listeners = new Set();
  #saveTimer = null;

  async init() {
    const saved = await readFromDB();
    if (saved && Array.isArray(saved.items) && Array.isArray(saved.projects)) {
      this.#state = {
        ...createSeedState(),
        ...saved,
        settings: { ...createSeedState().settings, ...(saved.settings || {}) }
      };
    } else {
      await writeToDB(this.#state);
    }
    this.notify();
  }

  get state() {
    return this.#state;
  }

  subscribe(fn) {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  notify() {
    this.#listeners.forEach((fn) => fn(this.#state));
  }

  #persist() {
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => {
      writeToDB(this.#state);
    }, 120);
  }

  // ── Settings ─────────────────────────────────────────────────────────────
  updateSettings(patch) {
    this.#state.settings = { ...this.#state.settings, ...patch };
    this.#persist();
    this.notify();
  }

  // ── Items (Unified Task + Note) ──────────────────────────────────────────
  getItem(id) {
    return this.#state.items.find((i) => i.id === id) || null;
  }

  getSubtasks(parentId) {
    return this.#state.items.filter((i) => i.parentId === parentId);
  }

  getBacklinks(itemId) {
    return this.#state.items.filter(
      (i) => i.id !== itemId && Array.isArray(i.linkedItemIds) && i.linkedItemIds.includes(itemId)
    );
  }

  getFlowLinksForItem(itemId) {
    const out = [];
    for (const flow of this.#state.flows) {
      for (const node of flow.nodes || []) {
        if (node.linkedItemId === itemId) {
          out.push({ flowId: flow.id, flowName: flow.name, nodeId: node.id, nodeLabel: node.label });
        }
      }
    }
    return out;
  }

  getAllTags() {
    const set = new Set();
    for (const item of this.#state.items) {
      for (const t of item.tags || []) set.add(t);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  createItem(data = {}) {
    const now = Date.now();
    const item = {
      id: uid('itm'),
      title: (data.title || '').trim() || 'Untitled item',
      status: data.status || 'todo',
      projectId: data.projectId || null,
      parentId: data.parentId || null,
      linkedItemIds: Array.isArray(data.linkedItemIds) ? [...data.linkedItemIds] : [],
      tags: Array.isArray(data.tags) ? [...data.tags] : [],
      dueDate: data.dueDate || null,
      richHtml: data.richHtml || '',
      richJson: data.richJson || null,
      coverUrl: data.coverUrl || null,
      createdAt: now,
      updatedAt: now
    };
    this.#state.items.unshift(item);
    this.#persist();
    this.notify();
    return item;
  }

  updateItem(id, patch, { silent = false } = {}) {
    const idx = this.#state.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    this.#state.items[idx] = {
      ...this.#state.items[idx],
      ...patch,
      updatedAt: Date.now()
    };
    this.#persist();
    if (!silent) this.notify();
    return this.#state.items[idx];
  }

  toggleItemDone(id) {
    const item = this.getItem(id);
    if (!item) return;
    const nextStatus = item.status === 'done' ? 'todo' : 'done';
    this.updateItem(id, { status: nextStatus });
  }

  deleteItems(ids) {
    const idSet = new Set(ids);
    this.#state.items = this.#state.items
      .filter((i) => !idSet.has(i.id))
      .map((i) => ({
        ...i,
        parentId: idSet.has(i.parentId) ? null : i.parentId,
        linkedItemIds: (i.linkedItemIds || []).filter((lid) => !idSet.has(lid))
      }));
    for (const flow of this.#state.flows) {
      flow.nodes = (flow.nodes || []).map((n) =>
        idSet.has(n.linkedItemId) ? { ...n, linkedItemId: null } : n
      );
    }
    this.#persist();
    this.notify();
  }

  bulkUpdateItems(ids, patch) {
    const idSet = new Set(ids);
    const now = Date.now();
    this.#state.items = this.#state.items.map((i) =>
      idSet.has(i.id) ? { ...i, ...patch, updatedAt: now } : i
    );
    this.#persist();
    this.notify();
  }

  // ── Projects ─────────────────────────────────────────────────────────────
  getProject(id) {
    return this.#state.projects.find((p) => p.id === id) || null;
  }

  getProjectStats(projectId) {
    const list = this.#state.items.filter((i) => i.projectId === projectId);
    const total = list.length;
    const done = list.filter((i) => i.status === 'done').length;
    const overdue = list.filter((i) => isItemOverdue(i)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, overdue, pct };
  }

  createProject(data = {}) {
    const now = Date.now();
    const project = {
      id: uid('prj'),
      name: (data.name || '').trim() || 'Untitled project',
      status: data.status || 'active',
      createdAt: now,
      updatedAt: now
    };
    this.#state.projects.push(project);
    this.#persist();
    this.notify();
    return project;
  }

  updateProject(id, patch) {
    const idx = this.#state.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.#state.projects[idx] = { ...this.#state.projects[idx], ...patch, updatedAt: Date.now() };
    this.#persist();
    this.notify();
    return this.#state.projects[idx];
  }

  deleteProject(id) {
    this.#state.projects = this.#state.projects.filter((p) => p.id !== id);
    this.#state.items = this.#state.items.map((i) =>
      i.projectId === id ? { ...i, projectId: null } : i
    );
    this.#persist();
    this.notify();
  }

  // ── Flows ────────────────────────────────────────────────────────────────
  getFlow(id) {
    return this.#state.flows.find((f) => f.id === id) || null;
  }

  createFlow(name = 'Untitled Flow') {
    const now = Date.now();
    const flow = {
      id: uid('flw'),
      name: name.trim() || 'Untitled Flow',
      updatedAt: now,
      nodes: [
        { id: uid('n'), label: 'Start', kind: 'start', x: 160, y: 180, linkedItemId: null }
      ],
      edges: []
    };
    this.#state.flows.push(flow);
    this.#persist();
    this.notify();
    return flow;
  }

  updateFlow(id, patch, { silent = false } = {}) {
    const idx = this.#state.flows.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    this.#state.flows[idx] = { ...this.#state.flows[idx], ...patch, updatedAt: Date.now() };
    this.#persist();
    if (!silent) this.notify();
    return this.#state.flows[idx];
  }

  deleteFlow(id) {
    this.#state.flows = this.#state.flows.filter((f) => f.id !== id);
    this.#persist();
    this.notify();
  }

  // ── Backup / Restore / Reset ─────────────────────────────────────────────
  exportState() {
    return JSON.parse(JSON.stringify(this.#state));
  }

  async importState(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.items) || !Array.isArray(snapshot.projects)) {
      throw new Error('Invalid PocketCards backup format.');
    }
    this.#state = {
      ...createSeedState(),
      ...snapshot,
      settings: { ...createSeedState().settings, ...(snapshot.settings || {}) }
    };
    await writeToDB(this.#state);
    this.notify();
  }

  async resetToSeed() {
    this.#state = createSeedState();
    await writeToDB(this.#state);
    this.notify();
  }
}

export const store = new Store();
