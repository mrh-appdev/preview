/* ==========================================================================
   PocketCards — Projects View (Clean List + Progress Indicators)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { escapeHtml, store } from '../store.js';
import { showToast } from '../components/toast.js';

const STATUS_LABEL = {
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  archived: 'Archived'
};

export function renderProjects(container) {
  const projects = store.state.projects;

  container.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner">
        <header class="page-header">
          <div>
            <h1 class="page-title">Projects</h1>
            <p class="page-subtitle">Clean progress tracking — click any project to filter in Workspace.</p>
          </div>
          <form id="prj-create-form" style="display:flex;gap:8px;align-items:center">
            <input type="text" class="input" id="prj-new-name" placeholder="New project name…" required />
            <button type="submit" class="btn btn-primary">${icons.plus} New Project</button>
          </form>
        </header>

        <div class="projects-grid">
          ${
            projects.length
              ? projects
                  .map((p) => {
                    const st = store.getProjectStats(p.id);
                    return `
                      <article class="project-card">
                        <div class="project-card-top">
                          <button type="button" class="project-name" data-open-prj="${escapeHtml(p.id)}" style="text-align:left">
                            ${escapeHtml(p.name)}
                          </button>
                          <select class="select select-sm" data-prj-status="${escapeHtml(p.id)}" aria-label="Project status">
                            ${Object.entries(STATUS_LABEL)
                              .map(
                                ([k, lbl]) =>
                                  `<option value="${k}" ${p.status === k ? 'selected' : ''}>${lbl}</option>`
                              )
                              .join('')}
                          </select>
                        </div>

                        <div class="project-progress-track">
                          <div class="project-progress-fill" style="width:${st.pct}%"></div>
                        </div>

                        <div class="project-meta">
                          <span>${st.done}/${st.total} items done (${st.pct}%)</span>
                          <div style="display:flex;gap:6px">
                            <button type="button" class="btn btn-ghost btn-sm" data-open-prj="${escapeHtml(p.id)}">Open</button>
                            <button type="button" class="btn btn-ghost btn-sm" data-del-prj="${escapeHtml(p.id)}" aria-label="Delete project">${icons.trash}</button>
                          </div>
                        </div>
                      </article>
                    `;
                  })
                  .join('')
              : `<div class="empty-state"><div class="empty-state-title">No projects yet</div></div>`
          }
        </div>
      </div>
    </div>
  `;

  container.querySelector('#prj-create-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = container.querySelector('#prj-new-name');
    const name = inp.value.trim();
    if (!name) return;
    store.createProject({ name });
    showToast(`Created project "${name}"`);
  });

  container.querySelectorAll('[data-open-prj]').forEach((btn) => {
    btn.addEventListener('click', () => navigate('workspace', { project: btn.dataset.openPrj }));
  });

  container.querySelectorAll('[data-prj-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      store.updateProject(sel.dataset.prjStatus, { status: sel.value });
      showToast('Project status updated');
    });
  });

  container.querySelectorAll('[data-del-prj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteProject(btn.dataset.delPrj);
      showToast('Project deleted');
    });
  });
}
