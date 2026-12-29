/* ==========================================================================
   PocketCards — Hash-Based SPA Router
   Routes: home, workspace, flows, projects, settings
   ========================================================================== */

const VALID_ROUTES = new Set(['home', 'workspace', 'flows', 'projects', 'settings']);
const listeners = new Set();

export function parseHash() {
  const raw = (location.hash || '#home').slice(1);
  const [pathPart, queryPart] = raw.split('?');
  const route = VALID_ROUTES.has(pathPart) ? pathPart : 'home';
  const params = Object.fromEntries(new URLSearchParams(queryPart || ''));
  return { route, params };
}

export function navigate(route, params = {}) {
  const target = VALID_ROUTES.has(route) ? route : 'home';
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && v !== '')
  ).toString();
  const nextHash = `#${target}${qs ? `?${qs}` : ''}`;
  if (location.hash === nextHash) {
    emit();
  } else {
    location.hash = nextHash;
  }
}

function emit() {
  const state = parseHash();
  listeners.forEach((fn) => fn(state));
}

export function onRouteChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

window.addEventListener('hashchange', emit);
