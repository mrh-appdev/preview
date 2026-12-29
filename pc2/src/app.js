/* ==========================================================================
   PocketCards — Application Entry Point
   ========================================================================== */

import { onRouteChange, parseHash, navigate } from './router.js';
import { store } from './store.js';
import { renderShell } from './components/shell.js';
import { openCommandPalette } from './components/command-palette.js';
import { openCreateMenu } from './components/create-menu.js';
import { renderHome } from './views/home.js';
import { renderWorkspace, unmountWorkspace } from './views/workspace.js';
import { renderFlows, unmountFlows } from './views/flows.js';
import { renderProjects } from './views/projects.js';
import { renderSettings } from './views/settings.js';

let currentRoute = null;

function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', mode);
}

function renderApp() {
  const appEl = document.getElementById('app');
  if (!appEl) return;

  const { route, params } = parseHash();
  applyTheme(store.state.settings.theme);

  if (currentRoute === 'workspace' && route !== 'workspace') unmountWorkspace();
  if (currentRoute === 'flows' && route !== 'flows') unmountFlows();
  currentRoute = route;

  const viewContainer = renderShell(appEl, route);
  if (!viewContainer) return;

  switch (route) {
    case 'workspace':
      renderWorkspace(viewContainer, params);
      break;
    case 'flows':
      renderFlows(viewContainer, params);
      break;
    case 'projects':
      renderProjects(viewContainer);
      break;
    case 'settings':
      renderSettings(viewContainer);
      break;
    case 'home':
    default:
      renderHome(viewContainer);
      break;
  }
}

// ── Global Keyboard Shortcuts ──────────────────────────────────────────────
let pendingG = false;
let gTimer = null;

function isEditableTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

window.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;

  if (mod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
    return;
  }

  if (mod && e.key.toLowerCase() === 'm') {
    e.preventDefault();
    openCreateMenu();
    return;
  }

  if (isEditableTarget(e.target)) return;

  if (e.key.toLowerCase() === 'g' && !mod && !e.altKey) {
    pendingG = true;
    clearTimeout(gTimer);
    gTimer = setTimeout(() => { pendingG = false; }, 750);
    return;
  }

  if (pendingG) {
    pendingG = false;
    const k = e.key.toLowerCase();
    if (k === 'h') navigate('home');
    else if (k === 'w') navigate('workspace');
    else if (k === 'f') navigate('flows');
    else if (k === 'p') navigate('projects');
    else if (k === 's') navigate('settings');
  }
});

// ── Bootstrap ──────────────────────────────────────────────────────────────
async function bootstrap() {
  await store.init();
  store.subscribe(() => renderApp());
  onRouteChange(() => renderApp());
  renderApp();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

bootstrap();
