/**
 * Masar OS – UI primitives
 * Drawers, Command Palette, Undo Toast, mobile sidebar.
 * Zero alert/prompt/confirm.
 */

import { getState, update, subscribe, toggleTheme } from './state.js';
import { navigate, getRoutes } from './router.js';

let drawerEl = null;
let drawerOverlay = null;
let toastContainer = null;
let paletteOverlay = null;
let paletteInput = null;
let paletteList = null;
let sidebarEl = null;
let sidebarOverlay = null;

const undoStack = [];
const UNDO_DURATION = 5000;

/* ---------- Drawer ---------- */

export function openDrawer({ title, body, onSave, onCancel, saveLabel = 'حفظ' }) {
  if (!drawerEl) return;

  const titleNode = drawerEl.querySelector('.drawer-title');
  const bodyNode = drawerEl.querySelector('.drawer-body');
  const footerNode = drawerEl.querySelector('.drawer-footer');

  titleNode.textContent = title || '';
  bodyNode.innerHTML = '';

  if (typeof body === 'string') {
    bodyNode.innerHTML = body;
  } else if (body instanceof HTMLElement) {
    bodyNode.appendChild(body);
  }

  footerNode.innerHTML = '';
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn btn-secondary';
  cancelBtn.textContent = 'إلغاء';
  cancelBtn.addEventListener('click', () => {
    closeDrawer();
    if (typeof onCancel === 'function') onCancel();
  });

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn btn-primary';
  saveBtn.textContent = saveLabel;
  saveBtn.addEventListener('click', () => {
    if (typeof onSave === 'function') {
      const result = onSave(bodyNode);
      if (result !== false) closeDrawer();
    } else {
      closeDrawer();
    }
  });

  footerNode.append(cancelBtn, saveBtn);

  drawerEl.classList.add('open');
  drawerOverlay.classList.add('open');
  update('drawer', { open: true, title, onSave, onCancel });

  // focus first input if any
  const firstInput = bodyNode.querySelector('input, textarea, select');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
}

export function closeDrawer() {
  if (!drawerEl) return;
  drawerEl.classList.remove('open');
  drawerOverlay.classList.remove('open');
  update('drawer', { open: false, title: '', content: null, onSave: null, onCancel: null });
}

/* ---------- Undo Toast ---------- */

/**
 * Show undo toast. Call action immediately, offer undo for 5s.
 * @param {string} message
 * @param {() => void} undoFn
 */
export function showUndo(message, undoFn) {
  if (!toastContainer) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');

  const text = document.createElement('span');
  text.textContent = message;

  const action = document.createElement('button');
  action.className = 'toast-action';
  action.textContent = 'تراجع';
  action.addEventListener('click', () => {
    if (typeof undoFn === 'function') undoFn();
    removeToast(toast);
  });

  toast.append(text, action);
  toastContainer.appendChild(toast);

  const timer = setTimeout(() => removeToast(toast), UNDO_DURATION);
  toast._timer = timer;
}

function removeToast(toast) {
  if (!toast || !toast.parentNode) return;
  clearTimeout(toast._timer);
  toast.classList.add('leaving');
  setTimeout(() => toast.remove(), 160);
}

/* ---------- Command Palette ---------- */

const paletteCommands = [
  { id: 'nav-today', label: 'الذهاب إلى اليوم', keywords: 'today يوم', action: () => navigate('today') },
  { id: 'nav-projects', label: 'الذهاب إلى المشاريع', keywords: 'projects مشاريع', action: () => navigate('projects') },
  { id: 'nav-inbox', label: 'صندوق الأفكار', keywords: 'inbox أفكار تفريغ', action: () => navigate('inbox') },
  { id: 'nav-focus', label: 'استوديو التركيز', keywords: 'focus تركيز مؤقت', action: () => navigate('focus') },
  { id: 'nav-clients', label: 'العملاء', keywords: 'clients عملاء', action: () => navigate('clients') },
  { id: 'nav-finance', label: 'الرادار المالي', keywords: 'finance مال فواتير', action: () => navigate('finance') },
  { id: 'nav-settings', label: 'الإعدادات', keywords: 'settings إعدادات', action: () => navigate('settings') },
  { id: 'theme', label: 'تبديل الوضع الليلي / النهاري', keywords: 'theme dark light وضع ليلي', action: () => toggleTheme() },
];

let activePaletteIndex = 0;

export function openPalette() {
  if (!paletteOverlay) return;
  paletteOverlay.classList.add('open');
  update('paletteOpen', true);
  paletteInput.value = '';
  activePaletteIndex = 0;
  renderPaletteList('');
  setTimeout(() => paletteInput.focus(), 30);
}

export function closePalette() {
  if (!paletteOverlay) return;
  paletteOverlay.classList.remove('open');
  update('paletteOpen', false);
}

function renderPaletteList(query) {
  const q = query.trim().toLowerCase();
  const filtered = paletteCommands.filter((c) => {
    if (!q) return true;
    return c.label.includes(q) || c.keywords.includes(q);
  });

  paletteList.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'palette-empty';
    empty.textContent = 'لا توجد نتائج';
    paletteList.appendChild(empty);
    return;
  }

  filtered.forEach((cmd, i) => {
    const btn = document.createElement('button');
    btn.className = 'palette-item' + (i === activePaletteIndex ? ' active' : '');
    btn.type = 'button';
    btn.dataset.id = cmd.id;
    btn.innerHTML = `<span>${escapeHtml(cmd.label)}</span>`;
    btn.addEventListener('click', () => {
      cmd.action();
      closePalette();
    });
    btn.addEventListener('mouseenter', () => {
      activePaletteIndex = i;
      highlightPalette();
    });
    paletteList.appendChild(btn);
  });
}

function highlightPalette() {
  const items = paletteList.querySelectorAll('.palette-item');
  items.forEach((el, i) => el.classList.toggle('active', i === activePaletteIndex));
}

function runActivePalette() {
  const items = paletteList.querySelectorAll('.palette-item');
  if (items[activePaletteIndex]) items[activePaletteIndex].click();
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

/* ---------- Mobile Sidebar ---------- */

export function openSidebar() {
  if (!sidebarEl) return;
  sidebarEl.classList.add('open');
  if (sidebarOverlay) sidebarOverlay.classList.add('visible');
  update('sidebarOpen', true);
}

export function closeSidebar() {
  if (!sidebarEl) return;
  sidebarEl.classList.remove('open');
  if (sidebarOverlay) sidebarOverlay.classList.remove('visible');
  update('sidebarOpen', false);
}

export function toggleSidebar() {
  const { sidebarOpen } = getState();
  if (sidebarOpen) closeSidebar();
  else openSidebar();
}

/* ---------- Keyboard ---------- */

function onKeyDown(e) {
  const isMod = e.metaKey || e.ctrlKey;

  // Cmd/Ctrl + K → palette
  if (isMod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (getState().paletteOpen) closePalette();
    else openPalette();
    return;
  }

  // Escape
  if (e.key === 'Escape') {
    if (getState().paletteOpen) {
      closePalette();
      return;
    }
    if (getState().drawer.open) {
      closeDrawer();
      return;
    }
    if (getState().sidebarOpen) {
      closeSidebar();
      return;
    }
  }

  // Palette navigation
  if (getState().paletteOpen) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const items = paletteList.querySelectorAll('.palette-item');
      activePaletteIndex = Math.min(activePaletteIndex + 1, items.length - 1);
      highlightPalette();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activePaletteIndex = Math.max(activePaletteIndex - 1, 0);
      highlightPalette();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runActivePalette();
    }
  }
}

/* ---------- Init ---------- */

export function initUI() {
  drawerEl = document.getElementById('drawer');
  drawerOverlay = document.getElementById('drawer-overlay');
  toastContainer = document.getElementById('toast-container');
  paletteOverlay = document.getElementById('palette-overlay');
  paletteInput = document.getElementById('palette-input');
  paletteList = document.getElementById('palette-list');
  sidebarEl = document.getElementById('sidebar');
  sidebarOverlay = document.getElementById('sidebar-overlay');

  // Drawer overlay click
  if (drawerOverlay) {
    drawerOverlay.addEventListener('click', closeDrawer);
  }

  // Palette
  if (paletteInput) {
    paletteInput.addEventListener('input', (e) => {
      activePaletteIndex = 0;
      renderPaletteList(e.target.value);
    });
  }
  if (paletteOverlay) {
    paletteOverlay.addEventListener('click', (e) => {
      if (e.target === paletteOverlay) closePalette();
    });
  }

  // Sidebar overlay
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeSidebar);
  }

  // Menu button (mobile)
  const menuBtn = document.getElementById('menu-btn');
  if (menuBtn) {
    menuBtn.addEventListener('click', toggleSidebar);
  }

  // Theme toggle
  const themeBtn = document.getElementById('theme-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', toggleTheme);
  }

  // Nav items
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const route = el.getAttribute('data-route');
      if (route) navigate(route);
      closeSidebar();
    });
  });

  // Global keyboard
  document.addEventListener('keydown', onKeyDown);

  // Keep UI in sync with state (sidebar)
  subscribe((s) => {
    if (sidebarEl) {
      sidebarEl.classList.toggle('open', s.sidebarOpen);
    }
    if (sidebarOverlay) {
      sidebarOverlay.classList.toggle('visible', s.sidebarOpen);
    }
  });
}
