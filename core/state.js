/**
 * Masar OS – Central State Store
 * Simple reactive store with subscribe/notify.
 * No external libraries.
 */

const listeners = new Set();

const initialState = {
  // UI
  theme: null, // null = follow system, 'light' | 'dark'
  currentRoute: 'today',
  drawer: {
    open: false,
    title: '',
    content: null, // HTMLElement or string
    onSave: null,
    onCancel: null,
  },
  paletteOpen: false,
  sidebarOpen: false,

  // Settings (stub for later batches)
  settings: {
    mode: 'personal', // 'personal' | 'freelance'
    demoDataCleared: false,
  },

  // Placeholder collections (filled in later batches)
  projects: [],
  tasks: [],
  inbox: [],
  clients: [],
  invoices: [],
  sessions: [],
};

let state = structuredClone(initialState);

/**
 * Get a deep snapshot of current state (read-only usage recommended).
 */
export function getState() {
  return state;
}

/**
 * Partial update. Merges top-level keys.
 * @param {Partial<typeof initialState>} partial
 */
export function setState(partial) {
  state = { ...state, ...partial };
  notify();
}

/**
 * Deep merge for nested objects (e.g. drawer, settings).
 * @param {string} key
 * @param {object} value
 */
export function update(key, value) {
  if (typeof state[key] === 'object' && state[key] !== null && !Array.isArray(state[key])) {
    state = {
      ...state,
      [key]: { ...state[key], ...value },
    };
  } else {
    state = { ...state, [key]: value };
  }
  notify();
}

/**
 * Subscribe to state changes.
 * @param {(s: typeof state) => void} fn
 * @returns {() => void} unsubscribe
 */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (e) {
      console.error('[MasarOS state] subscriber error', e);
    }
  });
}

/**
 * Apply theme to documentElement.
 * @param {'light'|'dark'|null} theme
 */
export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') {
    root.setAttribute('data-theme', theme);
  } else {
    root.removeAttribute('data-theme');
  }
  update('theme', theme);
}

/**
 * Initialize theme from localStorage or system preference.
 */
export function initTheme() {
  const stored = localStorage.getItem('masar-theme');
  if (stored === 'light' || stored === 'dark') {
    applyTheme(stored);
  } else {
    // leave data-theme unset so prefers-color-scheme works
    applyTheme(null);
  }
}

/**
 * Toggle between light and dark (explicit).
 */
export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  let next;
  if (current === 'dark') {
    next = 'light';
  } else if (current === 'light') {
    next = 'dark';
  } else {
    next = systemDark ? 'light' : 'dark';
  }
  localStorage.setItem('masar-theme', next);
  applyTheme(next);
}

export function resetState() {
  state = structuredClone(initialState);
  notify();
}
