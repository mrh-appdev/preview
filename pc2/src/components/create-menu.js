/* ==========================================================================
   PocketCards — + Create Menu Modal
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { store, todayISO } from '../store.js';
import { showToast } from './toast.js';

let menuEl = null;

export function closeCreateMenu() {
  if (menuEl) {
    menuEl.remove();
    menuEl = null;
  }
}

export function openCreateMenu() {
  if (menuEl) {
    closeCreateMenu();
    return;
  }

  menuEl = document.createElement('div');
  menuEl.className = 'modal-backdrop';
  menuEl.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Create new">
      <div class="modal-header">
        <h2 class="modal-title">Create</h2>
        <button type="button" class="icon-btn" id="pc-create-close" aria-label="Close">${icons.close}</button>
      </div>
      <div class="modal-body">
        <div class="create-grid">
          <button type="button" class="create-tile" data-create-kind="task">
            <span class="create-tile-icon">${icons.check}</span>
            <span class="create-tile-title">New Task</span>
            <span class="create-tile-desc">Actionable item due today in Workspace</span>
          </button>

          <button type="button" class="create-tile" data-create-kind="note">
            <span class="create-tile-icon">${icons.note}</span>
            <span class="create-tile-title">New Note</span>
            <span class="create-tile-desc">Rich Tiptap document with slash commands</span>
          </button>

          <button type="button" class="create-tile" data-create-kind="project">
            <span class="create-tile-icon">${icons.projects}</span>
            <span class="create-tile-title">New Project</span>
            <span class="create-tile-desc">Group items and track completion</span>
          </button>

          <button type="button" class="create-tile" data-create-kind="flow">
            <span class="create-tile-icon">${icons.flows}</span>
            <span class="create-tile-title">New Flow</span>
            <span class="create-tile-desc">Process diagram linked to Workspace</span>
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(menuEl);

  menuEl.addEventListener('click', (e) => {
    if (e.target === menuEl || e.target.closest('#pc-create-close')) closeCreateMenu();
  });

  menuEl.querySelectorAll('[data-create-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.createKind;
      closeCreateMenu();

      if (kind === 'task') {
        const item = store.createItem({ title: 'New task', status: 'todo', dueDate: todayISO() });
        navigate('workspace', { item: item.id });
        showToast('Task created');
      } else if (kind === 'note') {
        const item = store.createItem({
          title: 'Untitled note',
          status: 'todo',
          richHtml: '<p></p>'
        });
        navigate('workspace', { item: item.id });
        showToast('Note created');
      } else if (kind === 'project') {
        const name = prompt('Project name:', 'New Project');
        if (!name) return;
        store.createProject({ name });
        navigate('projects');
        showToast(`Created "${name}"`);
      } else if (kind === 'flow') {
        const name = prompt('Flow name:', 'New Workflow');
        if (!name) return;
        const flow = store.createFlow(name);
        navigate('flows', { flow: flow.id });
        showToast(`Created "${flow.name}"`);
      }
    });
  });
}
