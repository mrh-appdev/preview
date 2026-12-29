/* ==========================================================================
   PocketCards — Home View (Simplified, Calm, High-Signal)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { escapeHtml, isItemOverdue, store, todayISO } from '../store.js';
import { renderItemCard } from '../components/item-card.js';

export function renderHome(container) {
  const today = todayISO();
  const items = store.state.items;
  const dueToday = items.filter((i) => i.dueDate === today && i.status !== 'done');
  const overdue = items.filter((i) => isItemOverdue(i));
  const doing = items.filter((i) => i.status === 'doing');
  const focusList = [...overdue, ...dueToday, ...doing]
    .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
    .slice(0, 6);

  const activeProjects = store.state.projects.filter((p) => p.status === 'active');

  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  });

  container.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner">
        <header class="page-header">
          <div>
            <h1 class="page-title">Today</h1>
            <p class="page-subtitle">${escapeHtml(dateLabel)} · Local-first workspace</p>
          </div>
          <button type="button" class="btn btn-primary" id="home-open-ws">
            Open Workspace
          </button>
        </header>

        <section class="kpi-row" aria-label="Workspace summary">
          <div class="kpi-card" data-home-filter="today">
            <span class="kpi-label">Due Today</span>
            <span class="kpi-value">${dueToday.length}</span>
          </div>
          <div class="kpi-card" data-home-filter="doing">
            <span class="kpi-label">In Progress</span>
            <span class="kpi-value">${doing.length}</span>
          </div>
          <div class="kpi-card" data-home-filter="overdue">
            <span class="kpi-label">Overdue</span>
            <span class="kpi-value ${overdue.length ? 'is-overdue' : ''}">${overdue.length}</span>
          </div>
          <div class="kpi-card" data-home-filter="from_flows">
            <span class="kpi-label">Linked to Flows</span>
            <span class="kpi-value">${items.filter((i) => store.getFlowLinksForItem(i.id).length > 0).length}</span>
          </div>
        </section>

        <div class="home-grid">
          <section aria-label="Focus items">
            <div class="section-heading">
              <h2>Focus</h2>
              <button type="button" class="btn btn-ghost btn-sm" data-home-filter="focus">Open in Workspace</button>
            </div>
            <div class="stack-sm item-list-wrap">
              ${
                focusList.length
                  ? focusList.map((item) => renderItemCard(item, { compact: true })).join('')
                  : `<div class="empty-state" style="padding:2rem;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg)">
                      <div class="empty-state-title">Focus is clear</div>
                      <p>Nothing overdue, due today, or in progress.</p>
                    </div>`
              }
            </div>
          </section>

          <section aria-label="Active projects">
            <div class="section-heading">
              <h2>Active Projects</h2>
              <button type="button" class="btn btn-ghost btn-sm" id="home-all-projects">Manage</button>
            </div>
            <div class="stack-sm">
              ${
                activeProjects.length
                  ? activeProjects
                      .map((prj) => {
                        const st = store.getProjectStats(prj.id);
                        return `
                          <article class="project-card" data-home-project="${escapeHtml(prj.id)}" style="cursor:pointer">
                            <div class="project-card-top">
                              <span class="project-name">${escapeHtml(prj.name)}</span>
                              <span class="tag-pill">${st.pct}%</span>
                            </div>
                            <div class="project-progress-track">
                              <div class="project-progress-fill" style="width:${st.pct}%"></div>
                            </div>
                            <div class="project-meta">
                              <span>${st.done} of ${st.total} done</span>
                              ${st.overdue ? `<span style="color:var(--status-overdue);font-weight:600">${st.overdue} overdue</span>` : `<span>On track</span>`}
                            </div>
                          </article>
                        `;
                      })
                      .join('')
                  : `<p style="font-size:13px;color:var(--text-3)">No active projects.</p>`
              }
            </div>
          </section>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#home-open-ws')?.addEventListener('click', () => navigate('workspace'));
  container.querySelector('#home-all-projects')?.addEventListener('click', () => navigate('projects'));

  container.querySelectorAll('[data-home-filter]').forEach((el) => {
    el.addEventListener('click', () => navigate('workspace', { filter: el.dataset.homeFilter }));
  });

  container.querySelectorAll('[data-home-project]').forEach((el) => {
    el.addEventListener('click', () => navigate('workspace', { project: el.dataset.homeProject }));
  });

  container.querySelectorAll('[data-toggle-done]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleItemDone(btn.dataset.toggleDone);
    });
  });

  container.querySelectorAll('.item-card').forEach((card) => {
    card.addEventListener('click', () => navigate('workspace', { item: card.dataset.itemId }));
  });
}
