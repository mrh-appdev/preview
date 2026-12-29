/* ==========================================================================
   PocketCards — Workspace View (Unified Tasks & Notes + Adaptive Split)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import {
  escapeHtml,
  getEffectiveStatus,
  isItemOverdue,
  store,
  stripHtml,
  todayISO
} from '../store.js';
import { renderItemCard } from '../components/item-card.js';
import { mountNoteEditor, renderEditorToolbar } from '../components/tiptap-bridge.js';
import { showToast } from '../components/toast.js';

const FILTERS = [
  { id: 'focus', label: 'Focus' },
  { id: 'today', label: 'Today' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'doing', label: 'Doing' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'all', label: 'All' },
  { id: 'done', label: 'Done' },
  { id: 'from_flows', label: 'From Flows' },
  { id: 'has_notes', label: 'Has Notes' }
];

const localUI = {
  filter: 'focus',          // smarter default: overdue + today + doing
  projectId: '',
  tag: '',
  groupBy: 'none',
  sortBy: 'updated',
  selectedId: null,
  multiSelect: false,
  bulkIds: new Set(),
  mobileDetailOpen: false
};

let activeEditor = null;
let mountedItemId = null;

function destroyEditor() {
  if (activeEditor && typeof activeEditor.destroy === 'function') {
    try { activeEditor.destroy(); } catch {}
  }
  activeEditor = null;
  mountedItemId = null;
}

function matchesFilter(item, filterId) {
  const today = todayISO();
  switch (filterId) {
    case 'focus':
      // High-signal triage: overdue OR due today OR currently in progress
      return (
        item.status !== 'done' &&
        (isItemOverdue(item) || item.dueDate === today || item.status === 'doing')
      );
    case 'today':
      return item.dueDate === today && item.status !== 'done';
    case 'upcoming':
      return !!item.dueDate && item.dueDate > today && item.status !== 'done';
    case 'overdue':
      return isItemOverdue(item);
    case 'doing':
      return item.status === 'doing';
    case 'waiting':
      return item.status === 'waiting';
    case 'done':
      return item.status === 'done';
    case 'from_flows':
      return store.getFlowLinksForItem(item.id).length > 0;
    case 'has_notes':
      return stripHtml(item.richHtml).length > 0;
    case 'all':
    default:
      return true;
  }
}

function filterAndSortItems() {
  let items = store.state.items.filter((item) => {
    if (!matchesFilter(item, localUI.filter)) return false;
    if (localUI.projectId && item.projectId !== localUI.projectId) return false;
    if (localUI.tag && !(item.tags || []).includes(localUI.tag)) return false;
    return true;
  });

  items = [...items].sort((a, b) => {
    if (localUI.sortBy === 'due') {
      if (!a.dueDate && !b.dueDate) return b.updatedAt - a.updatedAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (localUI.sortBy === 'title') {
      return a.title.localeCompare(b.title);
    }
    return b.updatedAt - a.updatedAt;
  });

  return items;
}

function groupItems(items) {
  if (localUI.groupBy === 'none') {
    return [{ label: null, items }];
  }
  const groups = new Map();
  for (const item of items) {
    let key = 'Other';
    if (localUI.groupBy === 'status') {
      const s = getEffectiveStatus(item);
      key = s.charAt(0).toUpperCase() + s.slice(1);
    } else if (localUI.groupBy === 'project') {
      const prj = item.projectId ? store.getProject(item.projectId) : null;
      key = prj ? prj.name : 'No Project';
    } else if (localUI.groupBy === 'due') {
      const today = todayISO();
      if (!item.dueDate) key = 'No Due Date';
      else if (item.dueDate < today && item.status !== 'done') key = 'Overdue';
      else if (item.dueDate === today) key = 'Today';
      else key = 'Upcoming';
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.entries()].map(([label, list]) => ({ label, items: list }));
}

function renderDetailPane(item) {
  if (!item) {
    return `
      <div class="empty-state" style="height:100%">
        <div class="empty-state-title">Select an item</div>
        <p>Choose a task or note from the list, or use Quick Add above to capture something new.</p>
      </div>
    `;
  }

  const projects = store.state.projects;
  const parentItem = item.parentId ? store.getItem(item.parentId) : null;
  const subtasks = store.getSubtasks(item.id);
  const flowLinks = store.getFlowLinksForItem(item.id);
  const backlinks = store.getBacklinks(item.id);
  const outgoingLinks = (item.linkedItemIds || [])
    .map((id) => store.getItem(id))
    .filter(Boolean);
  const linkCandidates = store.state.items.filter(
    (i) => i.id !== item.id && !(item.linkedItemIds || []).includes(i.id)
  );

  return `
    <div class="detail-inner">
      <div class="detail-topbar">
        <button type="button" class="btn btn-ghost btn-sm detail-back-btn" id="ws-detail-back">
          ${icons.back} Back
        </button>
        <span class="status-pill" data-status="${getEffectiveStatus(item)}">${getEffectiveStatus(item)}</span>
        <span style="margin-left:auto;font-size:11px;color:var(--text-3)">
          Updated ${new Date(item.updatedAt).toLocaleDateString()}
        </span>
        <button type="button" class="btn btn-ghost btn-sm" id="ws-delete-item" title="Delete item" aria-label="Delete item">
          ${icons.trash}
        </button>
      </div>

      <input
        type="text"
        class="detail-title-input"
        id="ws-detail-title"
        value="${escapeHtml(item.title)}"
        placeholder="Item title…"
        aria-label="Item title"
      />

      <div class="detail-props-grid">
        <label class="field">
          <span class="field-label">Status</span>
          <select class="select select-sm" id="ws-detail-status">
            <option value="todo" ${item.status === 'todo' ? 'selected' : ''}>Todo</option>
            <option value="doing" ${item.status === 'doing' ? 'selected' : ''}>Doing</option>
            <option value="waiting" ${item.status === 'waiting' ? 'selected' : ''}>Waiting</option>
            <option value="done" ${item.status === 'done' ? 'selected' : ''}>Done</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">Project</span>
          <select class="select select-sm" id="ws-detail-project">
            <option value="">No project</option>
            ${projects
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.id)}" ${item.projectId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
              )
              .join('')}
          </select>
        </label>

        <label class="field">
          <span class="field-label">Due date</span>
          <input type="date" class="input input-sm" id="ws-detail-due" value="${escapeHtml(item.dueDate || '')}" />
        </label>

        <div class="field">
          <span class="field-label">Tags</span>
          <div style="display:flex;gap:4px">
            <input type="text" class="input input-sm" id="ws-tag-input" placeholder="+ tag (Enter)" style="min-width:0;flex:1" />
          </div>
        </div>
      </div>

      ${
        (item.tags || []).length
          ? `<div class="link-chip-row">
              ${item.tags
                .map(
                  (t) =>
                    `<span class="tag-pill">#${escapeHtml(t)} <button type="button" data-remove-tag="${escapeHtml(t)}" aria-label="Remove tag ${escapeHtml(t)}" style="opacity:.65;margin-left:2px">×</button></span>`
                )
                .join('')}
            </div>`
          : ''
      }

      ${
        parentItem
          ? `<div class="detail-section">
              <div class="detail-section-title">Parent Item</div>
              <div class="link-chip-row">
                <button type="button" class="link-chip" data-jump-item="${escapeHtml(parentItem.id)}">
                  ↑ ${escapeHtml(parentItem.title)}
                </button>
              </div>
            </div>`
          : ''
      }

      <div class="detail-section">
        <div class="detail-section-title">
          <span>Sub-tasks (${subtasks.filter((s) => s.status === 'done').length}/${subtasks.length})</span>
        </div>
        <div class="stack-sm">
          ${subtasks
            .map(
              (sub) => `
            <div class="subtask-row">
              <button type="button" class="item-check" data-toggle-done="${escapeHtml(sub.id)}" aria-checked="${sub.status === 'done' ? 'true' : 'false'}">
                ${sub.status === 'done' ? icons.check : ''}
              </button>
              <button type="button" style="flex:1;text-align:left;${sub.status === 'done' ? 'text-decoration:line-through;color:var(--text-3)' : ''}" data-jump-item="${escapeHtml(sub.id)}">
                ${escapeHtml(sub.title)}
              </button>
            </div>
          `
            )
            .join('')}
          <form id="ws-add-subtask-form" style="display:flex;gap:6px">
            <input type="text" class="input input-sm" id="ws-subtask-input" placeholder="+ Add sub-task…" style="flex:1" />
            <button type="submit" class="btn btn-sm">Add</button>
          </form>
        </div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">
          <span>Connections & Flow Links</span>
          ${
            linkCandidates.length
              ? `<select class="select select-sm" id="ws-add-link-select" aria-label="Link another item" style="max-width:190px">
                  <option value="">+ Link item…</option>
                  ${linkCandidates.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`).join('')}
                </select>`
              : ''
          }
        </div>
        <div class="link-chip-row">
          ${flowLinks
            .map(
              (fl) => `
            <button type="button" class="link-chip" data-jump-flow="${escapeHtml(fl.flowId)}" data-jump-node="${escapeHtml(fl.nodeId)}">
              ${icons.flows} ${escapeHtml(fl.flowName)}: ${escapeHtml(fl.nodeLabel)}
            </button>
          `
            )
            .join('')}
          ${outgoingLinks
            .map(
              (li) => `
            <span class="link-chip">
              <button type="button" data-jump-item="${escapeHtml(li.id)}">${icons.link} ${escapeHtml(li.title)}</button>
              <button type="button" data-unlink-item="${escapeHtml(li.id)}" aria-label="Unlink" style="opacity:.6">×</button>
            </span>
          `
            )
            .join('')}
          ${backlinks
            .map(
              (bl) => `
            <button type="button" class="link-chip" data-jump-item="${escapeHtml(bl.id)}">
              ← ${escapeHtml(bl.title)}
            </button>
          `
            )
            .join('')}
          ${
            !flowLinks.length && !outgoingLinks.length && !backlinks.length
              ? `<span style="font-size:12px;color:var(--text-3)">No linked items or flow steps yet. Use /task, /note, or /step in the editor below.</span>`
              : ''
          }
        </div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">Notes</div>
        <div id="ws-editor-toolbar-root">
          ${renderEditorToolbar()}
        </div>
        <div class="note-editor-wrap">
          <div class="note-editor" id="ws-tiptap-mount"></div>
        </div>
      </div>
    </div>
  `;
}

export function renderWorkspace(container, params = {}) {
  if (params.filter && FILTERS.some((f) => f.id === params.filter)) {
    localUI.filter = params.filter;
  }
  if (params.project !== undefined) {
    localUI.projectId = params.project;
  }
  if (params.item) {
    localUI.selectedId = params.item;
    localUI.mobileDetailOpen = true;
  }

  const items = filterAndSortItems();
  if (!localUI.selectedId || !store.getItem(localUI.selectedId)) {
    localUI.selectedId = items[0]?.id || store.state.items[0]?.id || null;
  }
  const selectedItem = localUI.selectedId ? store.getItem(localUI.selectedId) : null;
  const groups = groupItems(items);
  const allTags = store.getAllTags();
  const projects = store.state.projects;

  const filterCounts = Object.fromEntries(
    FILTERS.map((f) => [f.id, store.state.items.filter((i) => matchesFilter(i, f.id)).length])
  );

  destroyEditor();

  container.innerHTML = `
    <section class="workspace-shell" aria-label="Workspace">
      <header class="workspace-header">
        <div class="workspace-top-row">
          <h1 class="workspace-title">Workspace</h1>

          <form class="quick-add-form" id="ws-quick-add">
            <input type="text" class="input" id="ws-quick-input" placeholder="Quick add task or note… (Enter)" aria-label="Quick add item" />
            <button type="submit" class="btn btn-primary btn-sm">${icons.plus} Add</button>
          </form>

          <button type="button" class="btn btn-sm ${localUI.multiSelect ? 'btn-primary' : ''}" id="ws-toggle-multi">
            ${localUI.multiSelect ? 'Done selecting' : 'Select'}
          </button>
        </div>

        <div class="filter-strip" role="tablist" aria-label="Workspace filters">
          ${FILTERS.map(
            (f) => `
            <button
              type="button"
              class="chip"
              data-ws-filter="${f.id}"
              aria-pressed="${localUI.filter === f.id ? 'true' : 'false'}"
            >
              ${escapeHtml(f.label)}
              <span class="chip-count">${filterCounts[f.id] ?? 0}</span>
            </button>
          `
          ).join('')}
        </div>

        <div class="workspace-controls-row">
          <select class="select select-sm" id="ws-project-filter" aria-label="Filter by project">
            <option value="">All projects</option>
            ${projects
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.id)}" ${localUI.projectId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
              )
              .join('')}
          </select>

          <select class="select select-sm" id="ws-tag-filter" aria-label="Filter by tag">
            <option value="">All tags</option>
            ${allTags
              .map(
                (t) =>
                  `<option value="${escapeHtml(t)}" ${localUI.tag === t ? 'selected' : ''}>#${escapeHtml(t)}</option>`
              )
              .join('')}
          </select>

          <select class="select select-sm" id="ws-group-by" aria-label="Group items by">
            <option value="none" ${localUI.groupBy === 'none' ? 'selected' : ''}>Group: None</option>
            <option value="status" ${localUI.groupBy === 'status' ? 'selected' : ''}>Group: Status</option>
            <option value="project" ${localUI.groupBy === 'project' ? 'selected' : ''}>Group: Project</option>
            <option value="due" ${localUI.groupBy === 'due' ? 'selected' : ''}>Group: Due date</option>
          </select>

          <select class="select select-sm" id="ws-sort-by" aria-label="Sort items by">
            <option value="updated" ${localUI.sortBy === 'updated' ? 'selected' : ''}>Sort: Recent</option>
            <option value="due" ${localUI.sortBy === 'due' ? 'selected' : ''}>Sort: Due date</option>
            <option value="title" ${localUI.sortBy === 'title' ? 'selected' : ''}>Sort: Title</option>
          </select>
        </div>
      </header>

      ${
        localUI.multiSelect && localUI.bulkIds.size > 0
          ? `<div class="bulk-bar" role="region" aria-label="Bulk actions">
              <span class="bulk-bar-count">${localUI.bulkIds.size} selected</span>
              <button type="button" class="btn btn-sm" data-bulk-status="done">Mark Done</button>
              <button type="button" class="btn btn-sm" data-bulk-status="doing">Mark Doing</button>
              <button type="button" class="btn btn-sm" data-bulk-status="todo">Mark Todo</button>
              <button type="button" class="btn btn-sm btn-danger" id="ws-bulk-delete">Delete</button>
              <button type="button" class="btn btn-ghost btn-sm" id="ws-bulk-clear">Clear</button>
            </div>`
          : ''
      }

      <div class="workspace-split ${localUI.mobileDetailOpen ? 'has-detail-open' : ''}">
        <div class="workspace-list-pane item-list-wrap" id="ws-list-pane">
          ${
            items.length === 0
              ? `<div class="empty-state">
                  <div class="empty-state-title">${
                    localUI.filter === 'focus'
                      ? 'Focus is clear'
                      : localUI.filter === 'overdue'
                        ? 'Nothing overdue'
                        : localUI.filter === 'today'
                          ? 'Nothing due today'
                          : 'No matching items'
                  }</div>
                  <p>${
                    localUI.filter === 'focus'
                      ? 'No overdue, due-today, or in-progress items. Enjoy the calm — or capture something new above.'
                      : 'Try another filter, clear project/tag filters, or quick-add a new item.'
                  }</p>
                </div>`
              : groups
                  .map(
                    (g) => `
                  <div>
                    ${
                      g.label
                        ? `<div class="group-header"><span>${escapeHtml(g.label)}</span><span>${g.items.length}</span></div>`
                        : ''
                    }
                    <div class="stack-sm">
                      ${g.items
                        .map((item) =>
                          renderItemCard(item, {
                            selected: item.id === localUI.selectedId,
                            multiSelectMode: localUI.multiSelect,
                            checkedForBulk: localUI.bulkIds.has(item.id)
                          })
                        )
                        .join('')}
                    </div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        <aside class="workspace-detail-pane" id="ws-detail-pane" aria-label="Item details">
          ${renderDetailPane(selectedItem)}
        </aside>
      </div>
    </section>
  `;

  // ── Bind Header Events ──────────────────────────────────────────────────
  container.querySelector('#ws-quick-add')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#ws-quick-input');
    const title = input.value.trim();
    if (!title) return;
    const created = store.createItem({
      title,
      projectId: localUI.projectId || null,
      dueDate: localUI.filter === 'today' ? todayISO() : null,
      status: localUI.filter === 'doing' ? 'doing' : 'todo'
    });
    localUI.selectedId = created.id;
    localUI.mobileDetailOpen = true;
    input.value = '';
    showToast(`Created "${created.title}"`);
  });

  container.querySelector('#ws-toggle-multi')?.addEventListener('click', () => {
    localUI.multiSelect = !localUI.multiSelect;
    if (!localUI.multiSelect) localUI.bulkIds.clear();
    renderWorkspace(container);
  });

  container.querySelectorAll('[data-ws-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      localUI.filter = btn.dataset.wsFilter;
      renderWorkspace(container);
    });
  });

  container.querySelector('#ws-project-filter')?.addEventListener('change', (e) => {
    localUI.projectId = e.target.value;
    renderWorkspace(container);
  });

  container.querySelector('#ws-tag-filter')?.addEventListener('change', (e) => {
    localUI.tag = e.target.value;
    renderWorkspace(container);
  });

  container.querySelector('#ws-group-by')?.addEventListener('change', (e) => {
    localUI.groupBy = e.target.value;
    renderWorkspace(container);
  });

  container.querySelector('#ws-sort-by')?.addEventListener('change', (e) => {
    localUI.sortBy = e.target.value;
    renderWorkspace(container);
  });

  // ── Bulk Actions ────────────────────────────────────────────────────────
  container.querySelectorAll('[data-bulk-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ids = [...localUI.bulkIds];
      store.bulkUpdateItems(ids, { status: btn.dataset.bulkStatus });
      showToast(`Updated ${ids.length} items`);
      localUI.bulkIds.clear();
    });
  });

  container.querySelector('#ws-bulk-delete')?.addEventListener('click', () => {
    const ids = [...localUI.bulkIds];
    if (!ids.length) return;
    store.deleteItems(ids);
    localUI.bulkIds.clear();
    localUI.multiSelect = false;
    showToast(`Deleted ${ids.length} items`);
  });

  container.querySelector('#ws-bulk-clear')?.addEventListener('click', () => {
    localUI.bulkIds.clear();
    renderWorkspace(container);
  });

  // ── List Item Interactions ──────────────────────────────────────────────
  container.querySelectorAll('[data-toggle-done]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleItemDone(btn.dataset.toggleDone);
    });
  });

  container.querySelectorAll('[data-bulk-id]').forEach((cb) => {
    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = cb.dataset.bulkId;
      if (cb.checked) localUI.bulkIds.add(id);
      else localUI.bulkIds.delete(id);
      renderWorkspace(container);
    });
  });

  container.querySelectorAll('.item-card').forEach((card) => {
    card.addEventListener('click', () => {
      localUI.selectedId = card.dataset.itemId;
      localUI.mobileDetailOpen = true;
      renderWorkspace(container);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        localUI.selectedId = card.dataset.itemId;
        localUI.mobileDetailOpen = true;
        renderWorkspace(container);
      }
    });
  });

  // ── Detail Pane Bindings ────────────────────────────────────────────────
  if (selectedItem) {
    container.querySelector('#ws-detail-back')?.addEventListener('click', () => {
      localUI.mobileDetailOpen = false;
      renderWorkspace(container);
    });

    container.querySelector('#ws-delete-item')?.addEventListener('click', () => {
      const title = selectedItem.title;
      store.deleteItems([selectedItem.id]);
      localUI.selectedId = null;
      localUI.mobileDetailOpen = false;
      showToast(`Deleted "${title}"`);
    });

    const titleInput = container.querySelector('#ws-detail-title');
    titleInput?.addEventListener('change', () => {
      const next = titleInput.value.trim() || 'Untitled item';
      store.updateItem(selectedItem.id, { title: next });
    });

    container.querySelector('#ws-detail-status')?.addEventListener('change', (e) => {
      store.updateItem(selectedItem.id, { status: e.target.value });
    });

    container.querySelector('#ws-detail-project')?.addEventListener('change', (e) => {
      store.updateItem(selectedItem.id, { projectId: e.target.value || null });
    });

    container.querySelector('#ws-detail-due')?.addEventListener('change', (e) => {
      store.updateItem(selectedItem.id, { dueDate: e.target.value || null });
    });

    container.querySelector('#ws-tag-input')?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const raw = e.target.value.trim().replace(/^#/, '');
      if (!raw) return;
      const nextTags = Array.from(new Set([...(selectedItem.tags || []), raw]));
      store.updateItem(selectedItem.id, { tags: nextTags });
    });

    container.querySelectorAll('[data-remove-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTags = (selectedItem.tags || []).filter((t) => t !== btn.dataset.removeTag);
        store.updateItem(selectedItem.id, { tags: nextTags });
      });
    });

    container.querySelector('#ws-add-subtask-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#ws-subtask-input');
      const title = inp.value.trim();
      if (!title) return;
      store.createItem({
        title,
        parentId: selectedItem.id,
        projectId: selectedItem.projectId
      });
      showToast(`Added sub-task "${title}"`);
    });

    container.querySelector('#ws-add-link-select')?.addEventListener('change', (e) => {
      const targetId = e.target.value;
      if (!targetId) return;
      const nextLinks = Array.from(new Set([...(selectedItem.linkedItemIds || []), targetId]));
      store.updateItem(selectedItem.id, { linkedItemIds: nextLinks });
    });

    container.querySelectorAll('[data-unlink-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLinks = (selectedItem.linkedItemIds || []).filter((id) => id !== btn.dataset.unlinkItem);
        store.updateItem(selectedItem.id, { linkedItemIds: nextLinks });
      });
    });

    container.querySelectorAll('[data-jump-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        localUI.selectedId = btn.dataset.jumpItem;
        localUI.mobileDetailOpen = true;
        renderWorkspace(container);
      });
    });

    container.querySelectorAll('[data-jump-flow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate('flows', { flow: btn.dataset.jumpFlow, node: btn.dataset.jumpNode });
      });
    });

    const mountEl = container.querySelector('#ws-tiptap-mount');
    const toolbarRoot = container.querySelector('#ws-editor-toolbar-root');
    if (mountEl && toolbarRoot) {
      mountedItemId = selectedItem.id;
      activeEditor = mountNoteEditor({
        mountEl,
        toolbarRoot,
        item: selectedItem,
        onChange: ({ richHtml, richJson }) => {
          if (mountedItemId === selectedItem.id) {
            store.updateItem(selectedItem.id, { richHtml, richJson }, { silent: true });
          }
        },
        onRefreshItem: () => renderWorkspace(container)
      });
    }
  }
}

export function unmountWorkspace() {
  destroyEditor();
}
