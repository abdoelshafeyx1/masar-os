/**
 * Masar OS – SPA Router
 * Hash-based routing with lazy view loading stubs.
 * Supports client-portal snapshot links later (#portal=...).
 */

import { getState, setState, update } from './state.js';

const routes = {
  today: {
    title: 'اليوم',
    load: () => import('../modules/today.js').catch(() => null),
  },
  projects: {
    title: 'المشاريع',
    load: () => import('../modules/projects.js').catch(() => null),
  },
  inbox: {
    title: 'صندوق الأفكار',
    load: () => import('../modules/inbox.js').catch(() => null),
  },
  focus: {
    title: 'استوديو التركيز',
    load: () => import('../modules/focus.js').catch(() => null),
  },
  clients: {
    title: 'العملاء',
    load: () => import('../modules/clients.js').catch(() => null),
  },
  finance: {
    title: 'الرادار المالي',
    load: () => import('../modules/finance.js').catch(() => null),
  },
  settings: {
    title: 'الإعدادات',
    load: () => Promise.resolve(null),
  },
};

let contentEl = null;
let titleEl = null;

/**
 * Parse current hash.
 * @returns {{ route: string, params: URLSearchParams }}
 */
export function parseHash() {
  const raw = window.location.hash.slice(1) || 'today';
  // Support future portal links: #portal=ENCODED or #today
  if (raw.startsWith('portal=')) {
    return { route: 'portal', params: new URLSearchParams(raw) };
  }
  const [routePart, query] = raw.split('?');
  const route = routePart || 'today';
  return { route, params: new URLSearchParams(query || '') };
}

/**
 * Navigate to a route.
 * @param {string} route
 * @param {Record<string,string>} [query]
 */
export function navigate(route, query = {}) {
  const qs = new URLSearchParams(query).toString();
  const hash = qs ? `${route}?${qs}` : route;
  if (window.location.hash.slice(1) === hash) {
    // force re-render
    renderRoute(route);
    return;
  }
  window.location.hash = hash;
}

async function renderRoute(routeName) {
  const route = routes[routeName] || routes.today;
  setState({ currentRoute: routeName });

  if (titleEl) {
    titleEl.textContent = route.title;
  }

  // Update nav active states
  document.querySelectorAll('[data-route]').forEach((el) => {
    const isActive = el.getAttribute('data-route') === routeName;
    el.classList.toggle('active', isActive);
    if (isActive) {
      el.setAttribute('aria-current', 'page');
    } else {
      el.removeAttribute('aria-current');
    }
  });

  if (!contentEl) return;

  // Placeholder until modules are built
  contentEl.innerHTML = '';
  const placeholder = document.createElement('div');
  placeholder.className = 'empty-state';
  placeholder.innerHTML = `
    <h3>${escapeHtml(route.title)}</h3>
    <p class="text-secondary text-sm mt-2">هذه الشاشة ستُبنى في الدفعة القادمة.</p>
  `;
  contentEl.appendChild(placeholder);

  // Try loading module (will succeed once modules exist)
  try {
    const mod = await route.load();
    if (mod && typeof mod.render === 'function') {
      contentEl.innerHTML = '';
      mod.render(contentEl);
    }
  } catch (_)
  {
    // keep placeholder
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function onHashChange() {
  const { route } = parseHash();
  if (route === 'portal') {
    // handled in later batch
    contentEl.innerHTML = '<div class="empty-state"><h3>بوابة العميل</h3><p class="text-secondary text-sm">ستُفعّل في الدفعة 4ب</p></div>';
    return;
  }
  renderRoute(routes[route] ? route : 'today');
  // close mobile sidebar on navigate
  update('sidebarOpen', false);
}

/**
 * Initialize router.
 * @param {{ content: HTMLElement, title: HTMLElement }} els
 */
export function initRouter({ content, title }) {
  contentEl = content;
  titleEl = title;

  window.addEventListener('hashchange', onHashChange);

  // Initial render
  onHashChange();
}

export function getRoutes() {
  return Object.keys(routes);
}
