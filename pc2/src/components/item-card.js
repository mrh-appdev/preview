/* ==========================================================================
   PocketCards — Unified ItemCard Component
   ========================================================================== */

import { icons } from '../icons.js';
import { escapeHtml, getEffectiveStatus, isItemOverdue, store, stripHtml } from '../store.js';

const STATUS_LABELS = {
  todo: 'Todo',
  doing: 'Doing',
  waiting: 'Waiting',
  done: 'Done',
  overdue: 'Overdue'
};

export function renderItemCard(item, options = {}) {
  const {
    selected = false,
    multiSelectMode = false,
    checkedForBulk = false,
    compact = false
  } = options;

  const effStatus = getEffectiveStatus(item);
  const overdue = isItemOverdue(item);
  const project = item.projectId ? store.getProject(item.projectId) : null;
  const subtasks = store.getSubtasks(item.id);
  const doneSubtasks = subtasks.filter((s) => s.status === 'done').length;
  const flowLinks = store.getFlowLinksForItem(item.id);
  const preview = !compact ? stripHtml(item.richHtml) : '';
  const showCover = store.state.settings.showCovers && item.coverUrl;

  const tagsHtml = (item.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`)
    .join('');

  return `
    <article
      class="item-card ${selected ? 'is-selected' : ''} ${item.status === 'done' ? 'is-done' : ''}"
      data-item-id="${escapeHtml(item.id)}"
      data-status="${effStatus}"
      tabindex="0"
      role="button"
      aria-pressed="${selected ? 'true' : 'false'}"
    >
      <div class="item-card-status-bar" data-status="${effStatus}" aria-hidden="true"></div>

      <div class="item-card-lead">
        ${
          multiSelectMode
            ? `<input type="checkbox" class="bulk-check" data-bulk-id="${escapeHtml(item.id)}" ${checkedForBulk ? 'checked' : ''} aria-label="Select ${escapeHtml(item.title)}" />`
            : `<button
                type="button"
                class="item-check"
                data-toggle-done="${escapeHtml(item.id)}"
                role="checkbox"
                aria-checked="${item.status === 'done' ? 'true' : 'false'}"
                aria-label="Mark ${escapeHtml(item.title)} as ${item.status === 'done' ? 'todo' : 'done'}"
              >${item.status === 'done' ? icons.check : ''}</button>`
        }
      </div>

      <div class="item-card-body">
        ${showCover ? `<img class="item-card-cover" src="${escapeHtml(item.coverUrl)}" alt="" loading="lazy" />` : ''}
        <div class="item-card-top">
          <h3 class="item-card-title">${escapeHtml(item.title)}</h3>
          <span class="status-pill" data-status="${effStatus}">${STATUS_LABELS[effStatus] || effStatus}</span>
        </div>

        ${preview ? `<p class="item-card-preview">${escapeHtml(preview)}</p>` : ''}

        <div class="item-card-meta">
          ${project ? `<span class="tag-pill tag-pill--project">${escapeHtml(project.name)}</span>` : ''}
          ${
            item.dueDate
              ? `<span class="meta-badge ${overdue ? 'is-overdue' : ''}">${icons.calendar} ${escapeHtml(item.dueDate)}</span>`
              : ''
          }
          ${
            subtasks.length
              ? `<span class="meta-badge">${doneSubtasks}/${subtasks.length} steps</span>`
              : ''
          }
          ${
            flowLinks.length
              ? `<span class="meta-badge">${icons.flows} ${flowLinks.length}</span>`
              : ''
          }
          ${
            (item.linkedItemIds || []).length
              ? `<span class="meta-badge">${icons.link} ${item.linkedItemIds.length}</span>`
              : ''
          }
          ${tagsHtml}
        </div>
      </div>
    </article>
  `;
}
