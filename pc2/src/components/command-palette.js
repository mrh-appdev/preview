/* ==========================================================================
   PocketCards — Command Palette (Cmd / Ctrl + K)
   ========================================================================== */

import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { escapeHtml, store, stripHtml } from '../store.js';

let paletteEl = null;

export function closeCommandPalette() {
  if (paletteEl) {
    paletteEl.remove();
    paletteEl = null;
  }
}

export function openCommandPalette() {
  if (paletteEl) {
    closeCommandPalette();
    return;
  }

  paletteEl = document.createElement('div');
  paletteEl.className = 'palette-backdrop';
  paletteEl.innerHTML = `
    <div class="palette-dialog" role="dialog" aria-modal="true" aria-label="Global search and commands">
      <div class="palette-input-row">
        ${icons.search}
        <input
          type="text"
          class="palette-input"
          id="pc-palette-input"
          placeholder="Search items, projects, flows, tags, or commands…"
          autocomplete="off"
        />
        <span class="shortcut-kbd">ESC</span>
      </div>
      <div class="palette-results" id="pc-palette-results"></div>
      <div class="palette-footer">
        <span>↑↓ Navigate</span>
        <span>↵ Open</span>
        <span>ESC Close</span>
      </div>
    </div>
  `;

  document.body.appendChild(paletteEl);

  const input = paletteEl.querySelector('#pc-palette-input');
  const resultsEl = paletteEl.querySelector('#pc-palette-results');
  let activeIdx = 0;
  let flatEntries = [];

  const buildEntries = (q) => {
    const query = q.trim().toLowerCase();
    const groups = [];

    const actions = [
      { title: 'Go to Home', sub: 'View', run: () => navigate('home') },
      { title: 'Go to Workspace', sub: 'View', run: () => navigate('workspace') },
      { title: 'Go to Flows', sub: 'View', run: () => navigate('flows') },
      { title: 'Go to Projects', sub: 'View', run: () => navigate('projects') },
      {
        title: 'Toggle Dark / Light Theme',
        sub: 'Command',
        run: () => {
          const next = store.state.settings.theme === 'dark' ? 'light' : 'dark';
          store.updateSettings({ theme: next });
        }
      }
    ].filter((a) => !query || a.title.toLowerCase().includes(query));

    const itemMatches = store.state.items
      .filter((i) => {
        if (!query) return true;
        const hay = `${i.title} ${(i.tags || []).join(' ')} ${stripHtml(i.richHtml)}`.toLowerCase();
        return hay.includes(query);
      })
      .slice(0, 8)
      .map((i) => ({
        title: i.title,
        sub: i.status,
        run: () => navigate('workspace', { item: i.id })
      }));

    const projectMatches = store.state.projects
      .filter((p) => !query || p.name.toLowerCase().includes(query))
      .slice(0, 5)
      .map((p) => ({
        title: p.name,
        sub: 'Project',
        run: () => navigate('workspace', { project: p.id })
      }));

    const flowMatches = store.state.flows
      .filter((f) => !query || f.name.toLowerCase().includes(query))
      .slice(0, 5)
      .map((f) => ({
        title: f.name,
        sub: 'Flow',
        run: () => navigate('flows', { flow: f.id })
      }));

    if (itemMatches.length) groups.push({ label: 'Items', entries: itemMatches });
    if (projectMatches.length) groups.push({ label: 'Projects', entries: projectMatches });
    if (flowMatches.length) groups.push({ label: 'Flows', entries: flowMatches });
    if (actions.length) groups.push({ label: 'Navigation & Commands', entries: actions });

    return groups;
  };

  const paint = () => {
    const groups = buildEntries(input.value);
    flatEntries = [];
    let html = '';

    for (const g of groups) {
      html += `<div class="palette-group-label">${escapeHtml(g.label)}</div>`;
      for (const entry of g.entries) {
        const idx = flatEntries.length;
        flatEntries.push(entry);
        html += `
          <button type="button" class="palette-item ${idx === activeIdx ? 'is-active' : ''}" data-pal-idx="${idx}">
            <span class="palette-item-title">${escapeHtml(entry.title)}</span>
            <span class="palette-item-sub">${escapeHtml(entry.sub)}</span>
          </button>
        `;
      }
    }

    resultsEl.innerHTML = html || `<div style="padding:16px;text-align:center;color:var(--text-3);font-size:13px">No results found</div>`;

    resultsEl.querySelectorAll('[data-pal-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.palIdx);
        const chosen = flatEntries[idx];
        closeCommandPalette();
        chosen?.run();
      });
    });
  };

  paletteEl.addEventListener('click', (e) => {
    if (e.target === paletteEl) closeCommandPalette();
  });

  input.addEventListener('input', () => {
    activeIdx = 0;
    paint();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCommandPalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = Math.min(flatEntries.length - 1, activeIdx + 1);
      paint();
      resultsEl.querySelector('.palette-item.is-active')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = Math.max(0, activeIdx - 1);
      paint();
      resultsEl.querySelector('.palette-item.is-active')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = flatEntries[activeIdx];
      closeCommandPalette();
      chosen?.run();
    }
  });

  paint();
  setTimeout(() => input.focus(), 10);
}
