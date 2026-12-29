/* ==========================================================================
   PocketCards — App Shell (Desktop Sidebar + Mobile Topbar & Bottom Nav)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { escapeHtml, store } from '../store.js';
import { openCommandPalette } from './command-palette.js';
import { openCreateMenu } from './create-menu.js';

export function renderShell(rootEl, activeRoute) {
  const openCount = store.state.items.filter((i) => i.status !== 'done').length;
  const flowsCount = store.state.flows.length;
  const projectsCount = store.state.projects.filter((p) => p.status === 'active').length;
  const isDark = store.state.settings.theme === 'dark';
  const profileName = store.state.settings.profileName || 'Local Workspace';

  rootEl.innerHTML = `
    <aside class="sidebar" aria-label="Primary navigation">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">PC</div>
        <span class="brand-name">PocketCards</span>
        <span class="brand-badge">Local</span>
      </div>

      <div class="sidebar-actions">
        <button type="button" class="btn-create-primary" id="nav-create-btn">
          ${icons.plus}
          <span>Create</span>
        </button>
        <button type="button" class="search-trigger" id="nav-search-btn" aria-label="Global search">
          ${icons.search}
          <span>Search…</span>
          <kbd class="kbd">⌘K</kbd>
        </button>
      </div>

      <nav class="nav-list" aria-label="Main sections">
        <div class="nav-section-label">Navigate</div>
        <button type="button" class="nav-item" data-nav="home" ${activeRoute === 'home' ? 'aria-current="page"' : ''}>
          ${icons.home}
          <span>Home</span>
        </button>
        <button type="button" class="nav-item" data-nav="workspace" ${activeRoute === 'workspace' ? 'aria-current="page"' : ''}>
          ${icons.workspace}
          <span>Workspace</span>
          <span class="nav-count">${openCount}</span>
        </button>
        <button type="button" class="nav-item" data-nav="flows" ${activeRoute === 'flows' ? 'aria-current="page"' : ''}>
          ${icons.flows}
          <span>Flows</span>
          <span class="nav-count">${flowsCount}</span>
        </button>
        <button type="button" class="nav-item" data-nav="projects" ${activeRoute === 'projects' ? 'aria-current="page"' : ''}>
          ${icons.projects}
          <span>Projects</span>
          <span class="nav-count">${projectsCount}</span>
        </button>
      </nav>

      <footer class="sidebar-footer">
        <button type="button" class="profile-btn" data-nav="settings" ${activeRoute === 'settings' ? 'aria-current="page"' : ''} aria-label="Profile and settings">
          <span class="avatar-dot">${escapeHtml(profileName.slice(0, 2).toUpperCase())}</span>
          <span class="profile-meta">
            <span class="profile-name truncate">${escapeHtml(profileName)}</span>
            <span class="profile-sub">Settings & Backup</span>
          </span>
        </button>
        <button type="button" class="icon-btn" id="nav-theme-btn" aria-label="Toggle dark mode" title="Toggle theme">
          ${isDark ? icons.sun : icons.moon}
        </button>
      </footer>
    </aside>

    <div class="main-stage">
      <header class="mobile-topbar">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">PC</div>
          <span class="brand-name">PocketCards</span>
        </div>
        <button type="button" class="icon-btn" id="mob-search-btn" aria-label="Search">${icons.search}</button>
        <button type="button" class="icon-btn" id="mob-create-btn" aria-label="Create">${icons.plus}</button>
        <button type="button" class="icon-btn" id="mob-theme-btn" aria-label="Toggle theme">${isDark ? icons.sun : icons.moon}</button>
      </header>

      <main id="view-container" class="view-container" tabindex="-1"></main>

      <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
        <button type="button" class="mobile-tab" data-nav="home" ${activeRoute === 'home' ? 'aria-current="page"' : ''}>
          ${icons.home}<span>Home</span>
        </button>
        <button type="button" class="mobile-tab" data-nav="workspace" ${activeRoute === 'workspace' ? 'aria-current="page"' : ''}>
          ${icons.workspace}<span>Workspace</span>
        </button>
        <button type="button" class="mobile-tab" data-nav="flows" ${activeRoute === 'flows' ? 'aria-current="page"' : ''}>
          ${icons.flows}<span>Flows</span>
        </button>
        <button type="button" class="mobile-tab" data-nav="projects" ${activeRoute === 'projects' ? 'aria-current="page"' : ''}>
          ${icons.projects}<span>Projects</span>
        </button>
        <button type="button" class="mobile-tab" data-nav="settings" ${activeRoute === 'settings' ? 'aria-current="page"' : ''}>
          ${icons.settings}<span>Settings</span>
        </button>
      </nav>
    </div>
  `;

  rootEl.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  const toggleTheme = () => {
    const next = store.state.settings.theme === 'dark' ? 'light' : 'dark';
    store.updateSettings({ theme: next });
  };

  rootEl.querySelector('#nav-theme-btn')?.addEventListener('click', toggleTheme);
  rootEl.querySelector('#mob-theme-btn')?.addEventListener('click', toggleTheme);

  rootEl.querySelector('#nav-search-btn')?.addEventListener('click', openCommandPalette);
  rootEl.querySelector('#mob-search-btn')?.addEventListener('click', openCommandPalette);

  rootEl.querySelector('#nav-create-btn')?.addEventListener('click', openCreateMenu);
  rootEl.querySelector('#mob-create-btn')?.addEventListener('click', openCreateMenu);

  return rootEl.querySelector('#view-container');
}
