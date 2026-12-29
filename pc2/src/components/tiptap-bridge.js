/* ==========================================================================
   PocketCards — Tiptap Editor Bridge
   Integrates vendor/tiptap-note-editor.js with slash commands:
   /task, /tag, /step, /note, /table, /callout
   ========================================================================== */

import { escapeHtml, store } from '../store.js';
import { navigate } from '../router.js';
import { showToast } from './toast.js';

let slashExtensionsRegistered = false;

function ensureCustomSlashCommands() {
  if (slashExtensionsRegistered) return;
  const api = window.PocketCardsTiptap;
  if (!api || !Array.isArray(api.SLASH_ITEMS)) return;

  const ensureCmd = (item) => {
    if (!api.SLASH_ITEMS.some((x) => x.cmd === item.cmd)) {
      api.SLASH_ITEMS.push(item);
    }
  };

  ensureCmd({
    title: 'Task link',
    cmd: 'task',
    desc: 'Link or create a task',
    cat: 'Links',
    host: true
  });
  ensureCmd({
    title: 'Tag',
    cmd: 'tag',
    desc: 'Add #tag to this item',
    cat: 'Insert',
    host: true
  });

  slashExtensionsRegistered = true;
}

export function renderEditorToolbar() {
  return `
    <div class="note-toolbar" role="toolbar" aria-label="Note formatting">
      <button type="button" data-ed-act="bold" title="Bold"><strong>B</strong></button>
      <button type="button" data-ed-act="italic" title="Italic"><em>I</em></button>
      <button type="button" data-ed-act="underline" title="Underline"><u>U</u></button>
      <span class="note-toolbar-sep"></span>
      <button type="button" data-ed-act="h2" title="Heading 2">H2</button>
      <button type="button" data-ed-act="h3" title="Heading 3">H3</button>
      <span class="note-toolbar-sep"></span>
      <button type="button" data-ed-act="bulletList" title="Bullet list">• List</button>
      <button type="button" data-ed-act="taskList" title="Checklist">☑ Tasks</button>
      <button type="button" data-ed-act="callout" title="Callout block">Callout</button>
      <button type="button" data-ed-act="table" title="Insert 3×3 table">Table</button>
      <span class="note-toolbar-sep"></span>
      <button type="button" data-ed-act="clearFormat" title="Clear formatting">Clear</button>
    </div>
    <div class="note-tiptap-table-bar" id="pc-table-bar">
      <button type="button" data-tbl-act="addRowAfter">+ Row</button>
      <button type="button" data-tbl-act="deleteRow">− Row</button>
      <button type="button" data-tbl-act="addColumnAfter">+ Col</button>
      <button type="button" data-tbl-act="deleteColumn">− Col</button>
      <button type="button" data-tbl-act="toggleHeaderRow">Header</button>
      <button type="button" data-tbl-act="deleteTable">Delete table</button>
    </div>
  `;
}

function openSlashPickerModal({ title, placeholder, options, onSelect, allowCustom = false }) {
  const existing = document.getElementById('pc-slash-modal');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'pc-slash-modal';
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn" data-close-slash aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <input type="text" class="input" id="pc-slash-search" placeholder="${escapeHtml(placeholder)}" autofocus />
        <div class="stack-sm" id="pc-slash-list" style="max-height:240px;overflow-y:auto"></div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const searchEl = backdrop.querySelector('#pc-slash-search');
  const listEl = backdrop.querySelector('#pc-slash-list');

  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close-slash]')) close();
  });

  const paint = () => {
    const q = searchEl.value.trim().toLowerCase();
    const filtered = options.filter((o) => !q || o.label.toLowerCase().includes(q) || (o.sub || '').toLowerCase().includes(q));
    let html = filtered
      .slice(0, 20)
      .map(
        (o, idx) => `
        <button type="button" class="palette-item" data-pick-idx="${idx}">
          <span class="palette-item-title">${escapeHtml(o.label)}</span>
          ${o.sub ? `<span class="palette-item-sub">${escapeHtml(o.sub)}</span>` : ''}
        </button>
      `
      )
      .join('');

    if (allowCustom && q && !filtered.some((o) => o.label.toLowerCase() === q)) {
      html =
        `<button type="button" class="palette-item" data-pick-custom="1">
          <span class="palette-item-title">Create "${escapeHtml(searchEl.value.trim())}"</span>
          <span class="palette-item-sub">New</span>
        </button>` + html;
    }

    listEl.innerHTML = html || `<p style="font-size:12px;color:var(--text-3);padding:8px">No matches</p>`;

    listEl.querySelectorAll('[data-pick-idx]').forEach((btn) => {
      btn.onclick = () => {
        const chosen = filtered[Number(btn.dataset.pickIdx)];
        close();
        onSelect(chosen);
      };
    });
    const customBtn = listEl.querySelector('[data-pick-custom]');
    if (customBtn) {
      customBtn.onclick = () => {
        const val = searchEl.value.trim();
        close();
        onSelect({ custom: true, value: val, label: val });
      };
    }
  };

  searchEl.addEventListener('input', paint);
  searchEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Enter') {
      const first = listEl.querySelector('button');
      if (first) first.click();
    }
  });

  paint();
  setTimeout(() => searchEl.focus(), 20);
}

export function mountNoteEditor({ mountEl, toolbarRoot, item, onChange, onRefreshItem }) {
  ensureCustomSlashCommands();

  const api = window.PocketCardsTiptap;
  if (!api || typeof api.createNoteEditor !== 'function') {
    mountEl.innerHTML = `<div class="ProseMirror" contenteditable="true" data-placeholder="Write notes…">${item.richHtml || ''}</div>`;
    const editable = mountEl.firstElementChild;
    editable.addEventListener('input', () => {
      onChange({ richHtml: editable.innerHTML, richJson: null });
    });
    return {
      destroy() {}
    };
  }

  const tableBar = toolbarRoot.querySelector('#pc-table-bar');

  const editor = api.createNoteEditor(mountEl, {
    content: item.richJson || item.richHtml || '',
    placeholder: 'Write notes… Type / for /task, /tag, /step, /note, /table, /callout',
    onUpdate: (json, html) => {
      onChange({ richHtml: html, richJson: json });
      if (tableBar) tableBar.classList.toggle('show', editor.isInTable());
    },
    onSelectionUpdate: () => {
      if (tableBar) tableBar.classList.toggle('show', editor.isInTable());
      toolbarRoot.querySelectorAll('[data-ed-act]').forEach((btn) => {
        const act = btn.dataset.edAct;
        const active =
          act === 'h2' ? editor.isActive('heading', { level: 2 }) :
          act === 'h3' ? editor.isActive('heading', { level: 3 }) :
          editor.isActive(act);
        btn.classList.toggle('is-active', !!active);
      });
    },
    onSlashHost: (cmd) => {
      if (cmd === 'task' || cmd === 'note') {
        const candidates = store.state.items
          .filter((i) => i.id !== item.id)
          .map((i) => ({ id: i.id, label: i.title, sub: i.status }));
        openSlashPickerModal({
          title: cmd === 'task' ? 'Link or Create Task' : 'Link Note / Item',
          placeholder: 'Search items or type a new title…',
          options: candidates,
          allowCustom: true,
          onSelect: (chosen) => {
            let target = chosen;
            if (chosen.custom) {
              const created = store.createItem({
                title: chosen.value,
                projectId: item.projectId
              });
              target = { id: created.id, label: created.title };
              showToast(`Created "${created.title}"`);
            }
            if (cmd === 'task') {
              editor.insertTaskRef(target.id, target.label);
            } else {
              editor.insertNoteRef(target.id, target.label);
            }
            const nextLinks = Array.from(new Set([...(item.linkedItemIds || []), target.id]));
            store.updateItem(item.id, { linkedItemIds: nextLinks }, { silent: true });
            if (onRefreshItem) onRefreshItem();
          }
        });
      } else if (cmd === 'tag') {
        const existingTags = store.getAllTags().map((t) => ({ id: t, label: `#${t}`, value: t }));
        openSlashPickerModal({
          title: 'Add Tag',
          placeholder: 'Search or type new tag…',
          options: existingTags,
          allowCustom: true,
          onSelect: (chosen) => {
            const cleanTag = (chosen.value || chosen.id || '').replace(/^#/, '').trim();
            if (!cleanTag) return;
            const nextTags = Array.from(new Set([...(item.tags || []), cleanTag]));
            store.updateItem(item.id, { tags: nextTags });
            showToast(`Added #${cleanTag}`);
          }
        });
      } else if (cmd === 'step') {
        const stepOptions = [];
        for (const flow of store.state.flows) {
          for (const node of flow.nodes || []) {
            stepOptions.push({
              flowId: flow.id,
              nodeId: node.id,
              label: node.label,
              sub: flow.name
            });
          }
        }
        openSlashPickerModal({
          title: 'Link Flow Step',
          placeholder: 'Search flow steps…',
          options: stepOptions,
          onSelect: (chosen) => {
            editor.insertFlowRef(chosen.flowId, chosen.nodeId, chosen.label);
            const flow = store.getFlow(chosen.flowId);
            if (flow) {
              const updatedNodes = flow.nodes.map((n) =>
                n.id === chosen.nodeId ? { ...n, linkedItemId: item.id } : n
              );
              store.updateFlow(flow.id, { nodes: updatedNodes });
              if (onRefreshItem) onRefreshItem();
            }
          }
        });
      } else if (cmd === 'promote') {
        const created = store.createItem({
          title: 'Follow-up from ' + item.title,
          parentId: item.id,
          projectId: item.projectId
        });
        editor.insertTaskRef(created.id, created.title);
        showToast(`Created subtask "${created.title}"`);
        if (onRefreshItem) onRefreshItem();
      } else if (cmd === 'website') {
        const url = prompt('Enter URL (https://...)');
        if (url) editor.insertWebRef(url, url.replace(/^https?:\/\//, ''));
      }
    },
    onChipClick: (type, dataset) => {
      if (type === 'task' || type === 'note') {
        const id = dataset.taskId || dataset.noteId;
        if (id) navigate('workspace', { item: id });
      } else if (type === 'flow') {
        navigate('flows', { flow: dataset.diagramId, node: dataset.nodeId });
      } else if (type === 'web' && dataset.url) {
        window.open(dataset.url, '_blank', 'noopener,noreferrer');
      }
    }
  });

  toolbarRoot.querySelectorAll('[data-ed-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.edAct;
      if (editor.actions?.[act]) editor.actions[act]();
    });
  });

  if (tableBar) {
    tableBar.querySelectorAll('[data-tbl-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.tblAct;
        if (editor.actions?.[act]) editor.actions[act]();
      });
    });
  }

  return editor;
}
