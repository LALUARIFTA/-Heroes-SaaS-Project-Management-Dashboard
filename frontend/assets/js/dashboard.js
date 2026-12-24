/* =========================================================================
   1. CONSTANTS & AVATAR HELPERS
   ========================================================================= */
const STORAGE_KEY = 'heroes_workspace_v1';

// Generate clean inline SVG initials fallback for any broken avatar image
function getAvatarFallback(name) {
  const initials = (name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'><rect width='80' height='80' rx='40' fill='#EEF2FF'/><text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle' font-family='Inter,sans-serif' font-weight='700' font-size='28' fill='#4F46E5'>${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function avatarTag(src, name, classes = 'w-8 h-8 rounded-full object-cover') {
  const fallback = getAvatarFallback(name);
  return `<img src="${src || fallback}" alt="${escapeHtml(name)}" onerror="this.onerror=null;this.src='${fallback}'" class="${classes}" />`;
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/* =========================================================================
   2. GLOBAL STATE & LOCALSTORAGE PERSISTENCE
   ========================================================================= */
let state = loadState();
let currentRoute = 'dashboard';
let chartsRegistry = {};

// UI ephemeral state (filters, sorting, pagination, selections, calendar)
const ui = {
  timeframe: 'Weekly', // Daily | Weekly | Monthly
  dateFilter: 'Today',
  analyticsRange: '30 Days',
  analyticsCategory: 'All',
  analyticsCrossFilter: null,
  spotlightProjectId: 'p4',
  calYear: 2026,
  calMonth: 1, // 0-indexed: 1 = February 2026 (matches screenshot)
  calSelectedDate: '2026-02-26',
  // Projects table state
  projSearch: '',
  projStatus: 'All',
  projPriority: 'All',
  projSortKey: 'deadline',
  projSortDir: 'asc',
  projPage: 1,
  projPerPage: 4,
  projSelected: new Set(),
  // Tasks view state
  tasksViewMode: 'kanban', // kanban | table
  taskSearch: '',
  taskStage: 'All',
  taskPriority: 'All',
  taskSortKey: 'dueDate',
  taskSortDir: 'asc',
  taskPage: 1,
  taskPerPage: 6,
  taskSelected: new Set(),
  // Events table state
  eventSearch: '',
  eventType: 'All',
  eventSortKey: 'date',
  eventSortDir: 'asc',
  eventPage: 1,
  eventPerPage: 5,
  eventSelected: new Set(),
  // Team table state
  teamSearch: '',
  teamDept: 'All',
  teamSortKey: 'name',
  teamSortDir: 'asc',
  teamPage: 1,
  teamPerPage: 6,
  teamSelected: new Set(),
  // Tickets table state
  ticketSearch: '',
  ticketStatus: 'All',
  ticketPage: 1,
  ticketPerPage: 5,
  ticketSelected: new Set(),
  faqSearch: ''
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...structuredClone(DEFAULT_STATE), ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load state from localStorage:', e);
  }
  return structuredClone(DEFAULT_STATE);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Failed to save state:', e);
  }
}

function applyThemeAccent(accent) {
  const palettes = {
    indigo: { primary: '#4F46E5', hover: '#4338CA', soft: '#EEF2FF', border: '#C7D2FE', rgb: '79, 70, 229' },
    emerald: { primary: '#059669', hover: '#047857', soft: '#ECFDF5', border: '#A7F3D0', rgb: '5, 150, 105' },
    cyan: { primary: '#0284C7', hover: '#0369A1', soft: '#F0F9FF', border: '#BAE6FD', rgb: '2, 132, 199' }
  };
  const p = palettes[accent] || palettes.indigo;
  const root = document.documentElement;
  root.style.setProperty('--accent-primary', p.primary);
  root.style.setProperty('--accent-hover', p.hover);
  root.style.setProperty('--accent-soft', p.soft);
  root.style.setProperty('--accent-border', p.border);
  root.style.setProperty('--accent-rgb', p.rgb);
}

function setThemeAccent(accent) {
  state.themeAccent = accent;
  saveState();
  applyThemeAccent(accent);
  renderAll();
  showToast(`Theme accent switched to ${accent.charAt(0).toUpperCase() + accent.slice(1)}`, 'success');
}

/* =========================================================================
   3. NAVIGATION & SIDEBAR RENDERING
   ========================================================================= */
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>` },
  { id: 'projects', label: 'Projects', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>` },
  { id: 'tasks', label: 'Tasks', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>` },
  { id: 'calendar', label: 'Calendar', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path stroke-linecap="round" d="M16 2v4M8 2v4M3 10h18"/></svg>` },
  { id: 'analytics', label: 'Analytics', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path stroke-linecap="round" d="M8 16v-5M12 16V8M16 16v-3"/></svg>` },
  { id: 'team', label: 'Team', group: 'top', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path stroke-linecap="round" stroke-linejoin="round" d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>` },
  { id: 'settings', label: 'Settings', group: 'bottom', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>` },
  { id: 'help', label: 'Help & Support', group: 'bottom', icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path stroke-linecap="round" d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3m.08 4h.01"/></svg>` }
];

function renderSidebar() {
  const topNav = document.getElementById('sidebar-top-nav');
  const bottomNav = document.getElementById('sidebar-bottom-nav');
  const mobileNav = document.getElementById('mobile-nav-list');

  const renderBtn = item => {
    const active = currentRoute === item.id;
    return `
      <button onclick="navigate('${item.id}')" class="rail-btn relative w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 ${active ? 'bg-white text-brand-dyn shadow-[0_2px_8px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70' : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'}" aria-label="${item.label}">
        ${item.icon}
        <span class="rail-tooltip absolute left-14 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap shadow-lg z-50">${item.label}</span>
      </button>
    `;
  };

  topNav.innerHTML = NAV_ITEMS.filter(i => i.group === 'top').map(renderBtn).join('');
  bottomNav.innerHTML = NAV_ITEMS.filter(i => i.group === 'bottom').map(renderBtn).join('');
  mobileNav.innerHTML = NAV_ITEMS.map(item => {
    const active = currentRoute === item.id;
    return `
      <button onclick="navigate('${item.id}'); toggleMobileSidebar();" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${active ? 'bg-brand-soft-dyn text-brand-dyn' : 'text-slate-600 hover:bg-slate-50'}">
        ${item.icon}
        <span>${item.label}</span>
      </button>
    `;
  }).join('');
}

function navigate(route) {
  currentRoute = route;
  destroyAllCharts();
  renderSidebar();
  renderCurrentView();
  document.getElementById('main-workspace').scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileSidebar() {
  const drawer = document.getElementById('mobile-sidebar');
  const overlay = document.getElementById('mobile-sidebar-overlay');
  const isClosed = drawer.classList.contains('-translate-x-full');
  drawer.classList.toggle('-translate-x-full', !isClosed);
  overlay.classList.toggle('hidden', !isClosed);
}

/* =========================================================================
   4. TOPBAR, NOTIFICATIONS & GLOBAL SEARCH
   ========================================================================= */
function renderTopbar() {
  const u = state.userProfile;
  const img = document.getElementById('topbar-avatar');
  img.src = u.avatar || getAvatarFallback(u.name);
  img.onerror = () => { img.onerror = null; img.src = getAvatarFallback(u.name); };
  document.getElementById('topbar-user-name').textContent = u.name;
  document.getElementById('topbar-user-role').textContent = u.role;
  document.getElementById('popover-user-email').textContent = u.email;

  const unread = state.notifications.filter(n => !n.read).length;
  document.getElementById('notif-dot').classList.toggle('hidden', unread === 0);
  document.getElementById('notif-list').innerHTML = state.notifications.length ? state.notifications.map(n => `
    <div class="px-4 py-3 flex items-start gap-3 ${n.read ? 'bg-white' : 'bg-indigo-50/40'}">
      <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-slate-300' : 'bg-brand-dyn'}"></span>
      <div class="flex-1 min-w-0">
        <p class="text-xs font-medium text-slate-800">${escapeHtml(n.title)}</p>
        <p class="text-[11px] text-slate-400 mt-0.5">${n.time}</p>
      </div>
    </div>
  `).join('') : `<div class="p-6 text-center text-xs text-slate-400">No notifications</div>`;
}

function markAllNotificationsRead() {
  state.notifications.forEach(n => n.read = true);
  saveState();
  renderTopbar();
  showToast('All notifications marked as read', 'info');
}

function toggleHeaderPopover(id) {
  const target = document.getElementById(id);
  const isHidden = target.classList.contains('hidden');
  closePopovers();
  if (isHidden) target.classList.remove('hidden');
}

function closePopovers() {
  ['profile-popover', 'notif-popover', 'quick-settings-popover', 'global-search-dropdown'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

document.addEventListener('click', e => {
  if (!e.target.closest('header')) closePopovers();
});

// Global Live Search
document.getElementById('global-search-input').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  const dd = document.getElementById('global-search-dropdown');
  if (!q) { dd.classList.add('hidden'); return; }

  const projs = state.projects.filter(p => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q)).slice(0, 4);
  const tasks = state.tasks.filter(t => t.title.toLowerCase().includes(q) || t.assignee.toLowerCase().includes(q)).slice(0, 4);
  const members = state.team.filter(m => m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)).slice(0, 3);

  if (!projs.length && !tasks.length && !members.length) {
    dd.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">No matches found for "${escapeHtml(q)}"</div>`;
  } else {
    dd.innerHTML = `
      ${projs.length ? `<div class="p-2"><div class="px-2.5 py-1 text-[11px] font-semibold text-slate-400 uppercase">Projects</div>${projs.map(p => `<button onclick="closePopovers(); openProjectDrawer('${p.id}')" class="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between"><span class="text-sm font-medium text-slate-800">${escapeHtml(p.name)}</span>${statusBadge(p.status)}</button>`).join('')}</div>` : ''}
      ${tasks.length ? `<div class="p-2 border-t border-slate-100"><div class="px-2.5 py-1 text-[11px] font-semibold text-slate-400 uppercase">Tasks</div>${tasks.map(t => `<button onclick="closePopovers(); openTaskDrawer('${t.id}')" class="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between"><span class="text-sm font-medium text-slate-800">${escapeHtml(t.title)}</span>${priorityBadge(t.priority)}</button>`).join('')}</div>` : ''}
      ${members.length ? `<div class="p-2 border-t border-slate-100"><div class="px-2.5 py-1 text-[11px] font-semibold text-slate-400 uppercase">Team</div>${members.map(m => `<button onclick="closePopovers(); navigate('team')" class="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5">${avatarTag(m.avatar, m.name, 'w-6 h-6 rounded-full object-cover')}<div><div class="text-sm font-medium text-slate-800">${escapeHtml(m.name)}</div><div class="text-[11px] text-slate-400">${escapeHtml(m.role)}</div></div></button>`).join('')}</div>` : ''}
    `;
  }
  dd.classList.remove('hidden');
});

/* =========================================================================
   5. BADGE, DATE & ANIMATION HELPERS
   ========================================================================= */
function statusBadge(status, clickable = false, id = '') {
  const map = {
    'Completed': 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    'At Risk': 'bg-rose-50 text-rose-700 border-rose-200/70',
    'In Review': 'bg-amber-50 text-amber-700 border-amber-200/70',
    'Active': 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    'Busy': 'bg-amber-50 text-amber-700 border-amber-200/70',
    'Away': 'bg-slate-100 text-slate-600 border-slate-200',
    'Open': 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    'Resolved': 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  if (clickable) {
    return `<button onclick="cycleProjectStatus('${id}')" title="Click to cycle status" class="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border ${cls} hover:opacity-80 transition-opacity cursor-pointer">${escapeHtml(status)}</button>`;
  }
  return `<span class="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border ${cls}">${escapeHtml(status)}</span>`;
}

function priorityBadge(priority) {
  const map = {
    'Urgent': 'bg-rose-50 text-rose-700 border-rose-200/70',
    'High': 'bg-rose-50 text-rose-600 border-rose-200/60',
    'Medium': 'bg-amber-50 text-amber-700 border-amber-200/70',
    'Low': 'bg-slate-100 text-slate-600 border-slate-200/80'
  };
  const cls = map[priority] || 'bg-slate-100 text-slate-600 border-slate-200';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}">${escapeHtml(priority)}</span>`;
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function animateCountUp() {
  document.querySelectorAll('[data-countup]').forEach(el => {
    const target = parseInt(el.dataset.countup, 10) || 0;
    const duration = 550;
    const start = performance.now();
    const step = now => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const colors = {
    success: 'bg-slate-900 text-white border-slate-800',
    info: 'bg-white text-slate-800 border-slate-200',
    error: 'bg-rose-600 text-white border-rose-700'
  };
  const dot = { success: 'bg-emerald-400', info: 'bg-indigo-500', error: 'bg-white' }[type];
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium animate-enter ${colors[type]}`;
  toast.innerHTML = `<span class="w-2 h-2 rounded-full ${dot}"></span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}

function destroyAllCharts() {
  Object.values(chartsRegistry).forEach(ch => { try { ch.destroy(); } catch (e) {} });
  chartsRegistry = {};
}

/* =========================================================================
   6. SHARED TABLE RENDERER (PROJECTS)
   ========================================================================= */
function getFilteredProjects() {
  let list = [...state.projects];
  if (ui.projSearch) {
    const q = ui.projSearch.toLowerCase();
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }
  if (ui.projStatus !== 'All') list = list.filter(p => p.status === ui.projStatus);
  if (ui.projPriority !== 'All') list = list.filter(p => p.priority === ui.projPriority);

  list.sort((a, b) => {
    let va = a[ui.projSortKey], vb = b[ui.projSortKey];
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return ui.projSortDir === 'asc' ? -1 : 1;
    if (va > vb) return ui.projSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  return list;
}

function renderProjectsTableSection(compact = true) {
  const filtered = getFilteredProjects();
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / ui.projPerPage));
  if (ui.projPage > totalPages) ui.projPage = totalPages;
  const start = (ui.projPage - 1) * ui.projPerPage;
  const pageItems = filtered.slice(start, start + ui.projPerPage);
  const allChecked = pageItems.length > 0 && pageItems.every(p => ui.projSelected.has(p.id));

  const sortIcon = key => {
    if (ui.projSortKey !== key) return `<span class="text-slate-300 ml-1">↕</span>`;
    return `<span class="text-brand-dyn ml-1">${ui.projSortDir === 'asc' ? '↑' : '↓'}</span>`;
  };

  return `
    <section class="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] animate-enter stagger-2">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Projects</h2>
          <p class="text-xs text-slate-500">Your active projects overview</p>
        </div>
        <div class="flex items-center gap-2">
          ${ui.projStatus !== 'All' ? `<button onclick="ui.projStatus='All'; ui.projPage=1; renderCurrentView()" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-brand-soft-dyn text-brand-dyn text-xs font-semibold">Filtered: ${ui.projStatus} <span>×</span></button>` : ''}
          <button onclick="openProjectModal()" class="inline-flex items-center gap-1.5 bg-brand-dyn text-white text-xs sm:text-sm font-medium px-4 py-2 rounded-xl shadow-sm transition-all active:scale-[0.98]">
            <span>+</span> New Project
          </button>
        </div>
      </div>

      <!-- Inline Controls -->
      <div class="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div class="flex flex-wrap items-center gap-2 flex-1">
          <div class="relative w-full sm:w-56">
            <svg class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path stroke-linecap="round" d="m21 21-4.35-4.35"/></svg>
            <input type="text" value="${escapeHtml(ui.projSearch)}" oninput="ui.projSearch=this.value; ui.projPage=1; renderCurrentView()" placeholder="Filter projects..."
              class="w-full bg-white border border-slate-200/90 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 ring-brand-dyn" />
          </div>
          <select onchange="ui.projStatus=this.value; ui.projPage=1; renderCurrentView()" class="bg-white border border-slate-200/90 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 ring-brand-dyn">
            <option value="All" ${ui.projStatus === 'All' ? 'selected' : ''}>All Status</option>
            <option value="In Progress" ${ui.projStatus === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option value="Completed" ${ui.projStatus === 'Completed' ? 'selected' : ''}>Completed</option>
            <option value="In Review" ${ui.projStatus === 'In Review' ? 'selected' : ''}>In Review</option>
            <option value="At Risk" ${ui.projStatus === 'At Risk' ? 'selected' : ''}>At Risk</option>
          </select>
          ${!compact ? `
          <select onchange="ui.projPriority=this.value; ui.projPage=1; renderCurrentView()" class="bg-white border border-slate-200/90 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 ring-brand-dyn">
            <option value="All" ${ui.projPriority === 'All' ? 'selected' : ''}>All Priority</option>
            <option value="Urgent" ${ui.projPriority === 'Urgent' ? 'selected' : ''}>Urgent</option>
            <option value="High" ${ui.projPriority === 'High' ? 'selected' : ''}>High</option>
            <option value="Medium" ${ui.projPriority === 'Medium' ? 'selected' : ''}>Medium</option>
            <option value="Low" ${ui.projPriority === 'Low' ? 'selected' : ''}>Low</option>
          </select>` : ''}
        </div>
        <!-- Bulk Action Bar -->
        ${ui.projSelected.size > 0 ? `
          <div class="flex items-center gap-2 bg-brand-soft-dyn border border-indigo-200/80 px-3 py-1.5 rounded-xl animate-enter">
            <span class="text-xs font-semibold text-brand-dyn">${ui.projSelected.size} selected</span>
            <button onclick="bulkCompleteProjects()" class="text-xs font-medium text-emerald-700 bg-white px-2 py-1 rounded-lg border border-emerald-200 hover:bg-emerald-50">Mark Completed</button>
            <button onclick="bulkDeleteProjects()" class="text-xs font-medium text-rose-600 bg-white px-2 py-1 rounded-lg border border-rose-200 hover:bg-rose-50">Delete</button>
          </div>
        ` : ''}
      </div>

      <!-- Table -->
      <div class="overflow-x-auto -mx-2 px-2">
        <table class="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr class="border-b border-slate-200/80 text-xs font-medium text-slate-400">
              <th class="py-3 pr-2 w-8"><input aria-label="Select all projects on this page" type="checkbox" ${allChecked ? 'checked' : ''} onchange="toggleSelectAllProjects(this.checked)" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" /></th>
              <th onclick="sortProjects('name')" class="py-3 px-2 cursor-pointer hover:text-slate-700 select-none">Project Name ${sortIcon('name')}</th>
              <th onclick="sortProjects('status')" class="py-3 px-2 cursor-pointer hover:text-slate-700 select-none">Status ${sortIcon('status')}</th>
              <th onclick="sortProjects('progress')" class="py-3 px-2 cursor-pointer hover:text-slate-700 select-none">Progress ${sortIcon('progress')}</th>
              <th onclick="sortProjects('priority')" class="py-3 px-2 cursor-pointer hover:text-slate-700 select-none">Priority ${sortIcon('priority')}</th>
              <th onclick="sortProjects('deadline')" class="py-3 px-2 cursor-pointer hover:text-slate-700 select-none">Deadline ${sortIcon('deadline')}</th>
              <th class="py-3 pl-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200/60 text-sm">
            ${pageItems.length ? pageItems.map(p => `
              <tr class="group hover:bg-white/90 transition-colors">
                <td class="py-3.5 pr-2">
                  <input aria-label="Select project ${escapeHtml(p.name)}" type="checkbox" ${ui.projSelected.has(p.id) ? 'checked' : ''} onchange="toggleSelectProject('${p.id}')" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
                </td>
                <td class="py-3.5 px-2">
                  <button onclick="openProjectDrawer('${p.id}')" class="text-left group/name">
                    <div class="font-semibold text-slate-900 group-hover/name:text-brand-dyn transition-colors">${escapeHtml(p.name)}</div>
                    <div class="text-xs text-slate-400">${escapeHtml(p.owner)}</div>
                  </button>
                </td>
                <td class="py-3.5 px-2">${statusBadge(p.status, true, p.id)}</td>
                <td class="py-3.5 px-2">
                  <div class="flex items-center gap-2.5">
                    <div class="w-24 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                      <div class="h-full bg-brand-dyn rounded-full transition-all duration-500" style="width:${p.progress}%"></div>
                    </div>
                    <span class="text-xs font-semibold text-slate-600 w-9">${p.progress}%</span>
                  </div>
                </td>
                <td class="py-3.5 px-2">${priorityBadge(p.priority)}</td>
                <td class="py-3.5 px-2 text-xs text-slate-600 whitespace-nowrap">
                  <span class="inline-flex items-center gap-1.5">
                    <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                    ${formatShortDate(p.deadline)}
                  </span>
                </td>
                <td class="py-3.5 pl-2 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <button onclick="openProjectDrawer('${p.id}')" class="text-xs font-medium text-slate-600 hover:text-brand-dyn px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors">View ›</button>
                    <button onclick="openProjectModal('${p.id}')" title="Edit" class="p-1.5 rounded-lg text-slate-400 hover:text-brand-dyn hover:bg-indigo-50 transition-colors">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path stroke-linecap="round" stroke-linejoin="round" d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button onclick="confirmDelete('project','${p.id}','${escapeHtml(p.name)}')" title="Delete" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
            `).join('') : `
              <tr>
                <td colspan="7" class="py-10 text-center">
                  <p class="text-sm font-medium text-slate-600">No projects match your filters</p>
                  <button onclick="ui.projSearch=''; ui.projStatus='All'; ui.projPriority='All'; renderCurrentView()" class="mt-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-brand-dyn hover:bg-slate-50">Reset Filter</button>
                </td>
              </tr>
            `}
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="mt-4 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div class="flex items-center gap-2">
          <span>Showing ${total ? start + 1 : 0}–${Math.min(start + ui.projPerPage, total)} of ${total} projects</span>
          <select onchange="ui.projPerPage=Number(this.value); ui.projPage=1; renderCurrentView()" class="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700">
            <option value="4" ${ui.projPerPage === 4 ? 'selected' : ''}>4 / page</option>
            <option value="8" ${ui.projPerPage === 8 ? 'selected' : ''}>8 / page</option>
            <option value="12" ${ui.projPerPage === 12 ? 'selected' : ''}>12 / page</option>
          </select>
        </div>
        <div class="flex items-center gap-1">
          <button ${ui.projPage <= 1 ? 'disabled' : ''} onclick="ui.projPage--; renderCurrentView()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-50">Prev</button>
          ${Array.from({ length: totalPages }, (_, i) => i + 1).map(n => `
            <button onclick="ui.projPage=${n}; renderCurrentView()" class="w-7 h-7 rounded-lg font-medium ${ui.projPage === n ? 'bg-brand-dyn text-white' : 'bg-white border border-slate-200 hover:bg-slate-50'}">${n}</button>
          `).join('')}
          <button ${ui.projPage >= totalPages ? 'disabled' : ''} onclick="ui.projPage++; renderCurrentView()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 hover:bg-slate-50">Next</button>
        </div>
      </div>
    </section>
  `;
}

function sortProjects(key) {
  if (ui.projSortKey === key) ui.projSortDir = ui.projSortDir === 'asc' ? 'desc' : 'asc';
  else { ui.projSortKey = key; ui.projSortDir = 'asc'; }
  renderCurrentView();
}
function toggleSelectProject(id) {
  if (ui.projSelected.has(id)) ui.projSelected.delete(id);
  else ui.projSelected.add(id);
  renderCurrentView();
}
function toggleSelectAllProjects(checked) {
  const pageItems = getFilteredProjects().slice((ui.projPage - 1) * ui.projPerPage, ui.projPage * ui.projPerPage);
  pageItems.forEach(p => checked ? ui.projSelected.add(p.id) : ui.projSelected.delete(p.id));
  renderCurrentView();
}
function cycleProjectStatus(id) {
  const order = ['In Progress', 'In Review', 'Completed', 'At Risk'];
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  p.status = order[(order.indexOf(p.status) + 1) % order.length];
  if (p.status === 'Completed') p.progress = 100;
  saveState();
  renderAll();
  showToast(`${p.name} marked as ${p.status}`, 'info');
}
function bulkCompleteProjects() {
  state.projects.forEach(p => { if (ui.projSelected.has(p.id)) { p.status = 'Completed'; p.progress = 100; } });
  ui.projSelected.clear();
  saveState();
  renderAll();
  showToast('Selected projects marked as Completed', 'success');
}
function bulkDeleteProjects() {
  const count = ui.projSelected.size;
  state.projects = state.projects.filter(p => !ui.projSelected.has(p.id));
  ui.projSelected.clear();
  saveState();
  renderAll();
  showToast(`Deleted ${count} project(s)`, 'info');
}

/* =========================================================================
   7. KANBAN TASK BOARD (DRAG & DROP)
   ========================================================================= */
function renderKanbanSection(filterList = null) {
  const stages = ['Backlog', 'To Do', 'In Progress'];
  const tasks = filterList || state.tasks;

  return `
    <section class="animate-enter stagger-3">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Task Board</h2>
          <p class="text-xs text-slate-500">Manage tasks across different stages (drag & drop enabled)</p>
        </div>
        <button onclick="openTaskModal()" class="inline-flex items-center gap-1.5 bg-brand-dyn text-white text-xs sm:text-sm font-medium px-4 py-2 rounded-xl shadow-sm transition-all active:scale-[0.98]">
          <span>+</span> Add Task
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${stages.map(stage => {
          const colTasks = tasks.filter(t => t.stage === stage);
          return `
            <div class="kanban-col bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-3 flex flex-col gap-3 transition-colors min-h-[240px]"
              ondragover="event.preventDefault(); this.classList.add('drag-over')"
              ondragleave="this.classList.remove('drag-over')"
              ondrop="handleTaskDrop(event, '${stage}'); this.classList.remove('drag-over')">
              <!-- Column Header Pill -->
              <div class="bg-white rounded-xl px-3.5 py-2.5 border border-slate-200/70 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-sm text-slate-800">${stage}</span>
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">${colTasks.length}</span>
                </div>
                <button onclick="openTaskModal(null, '${stage}')" class="w-6 h-6 rounded-lg text-slate-400 hover:text-brand-dyn hover:bg-indigo-50 flex items-center justify-center transition-colors" title="Add task to ${stage}">+</button>
              </div>
              <!-- Cards -->
              <div class="flex flex-col gap-3 flex-1">
                ${colTasks.map(t => `
                  <div draggable="true" ondragstart="handleTaskDragStart(event, '${t.id}')" ondragend="this.classList.remove('dragging')"
                    onclick="openTaskDrawer('${t.id}')"
                    class="kanban-card bg-white rounded-xl p-4 border border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer group">
                    <div class="flex items-start justify-between gap-2">
                      <h4 class="font-semibold text-sm text-slate-900 group-hover:text-brand-dyn transition-colors leading-snug">${escapeHtml(t.title)}</h4>
                      <button onclick="event.stopPropagation(); openTaskModal('${t.id}')" class="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-brand-dyn hover:bg-indigo-50 transition-all" title="Edit task">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path stroke-linecap="round" stroke-linejoin="round" d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                    </div>
                    <p class="text-xs text-slate-500 mt-1 line-clamp-1">${escapeHtml(t.description)}</p>
                    <div class="mt-3 flex items-center justify-between">
                      ${priorityBadge(t.priority)}
                      <button onclick="event.stopPropagation(); advanceTaskStage('${t.id}')" title="Move to next stage" class="text-[11px] font-medium text-slate-400 hover:text-brand-dyn">Move →</button>
                    </div>
                    <div class="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <div class="flex items-center gap-3">
                        <span class="inline-flex items-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>${t.comments}</span>
                        <span class="inline-flex items-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>${t.attachments}</span>
                      </div>
                      <span class="inline-flex items-center gap-1 ${t.overdue ? 'text-rose-500 font-medium' : ''}">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                        ${formatShortDate(t.dueDate)}
                      </span>
                    </div>
                  </div>
                `).join('') || `<div class="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">Drop tasks here</div>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

let draggedTaskId = null;
function handleTaskDragStart(e, id) {
  draggedTaskId = id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}
function handleTaskDrop(e, newStage) {
  e.preventDefault();
  if (!draggedTaskId) return;
  const t = state.tasks.find(x => x.id === draggedTaskId);
  if (t && t.stage !== newStage) {
    t.stage = newStage;
    saveState();
    renderAll();
    showToast(`Moved "${t.title}" to ${newStage}`, 'success');
  }
  draggedTaskId = null;
}
function advanceTaskStage(id) {
  const stages = ['Backlog', 'To Do', 'In Progress'];
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  t.stage = stages[(stages.indexOf(t.stage) + 1) % stages.length];
  saveState();
  renderAll();
  showToast(`Task moved to ${t.stage}`, 'info');
}

/* =========================================================================
   8. MINI CALENDAR & FEATURED PROJECT SPOTLIGHT (RIGHT COLUMN)
   ========================================================================= */
function renderMiniCalendar() {
  const monthName = new Date(ui.calYear, ui.calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(ui.calYear, ui.calMonth, 1).getDay();
  const daysInMonth = new Date(ui.calYear, ui.calMonth + 1, 0).getDate();
  const dayEventsMap = {};
  state.events.forEach(ev => {
    if (!dayEventsMap[ev.date]) dayEventsMap[ev.date] = [];
    dayEventsMap[ev.date].push(ev);
  });

  const selectedEvents = dayEventsMap[ui.calSelectedDate] || [];

  let cells = '';
  for (let i = 0; i < firstDay; i++) cells += `<div class="h-10"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${ui.calYear}-${String(ui.calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSelected = iso === ui.calSelectedDate;
    const hasEvents = (dayEventsMap[iso] || []).length > 0;
    cells += `
      <button onclick="ui.calSelectedDate='${iso}'; renderCurrentView()"
        class="h-10 rounded-xl flex flex-col items-center justify-center text-xs font-medium transition-all relative ${isSelected ? 'bg-white text-brand-dyn font-bold ring-2 ring-indigo-500 shadow-sm' : 'bg-[#F8FAFC] text-slate-600 hover:bg-white hover:shadow-xs'}">
        <span>${String(d).padStart(2, '0')}</span>
        ${hasEvents ? `<span class="w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? 'bg-brand-dyn' : 'bg-amber-500'}"></span>` : ''}
      </button>
    `;
  }

  return `
    <section class="animate-enter stagger-1">
      <div class="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Calendar</h2>
          <p class="text-xs text-slate-500">View tasks and project deadlines</p>
        </div>
        <button onclick="openEventModal(null, '${ui.calSelectedDate}')" class="inline-flex items-center gap-1 bg-brand-dyn text-white text-xs font-medium px-3.5 py-2 rounded-xl shadow-sm transition-all">
          <span>+</span> Add Event
        </button>
      </div>
      <div class="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div class="flex items-center justify-between mb-3">
          <span class="font-semibold text-sm text-slate-900">${monthName}</span>
          <div class="flex items-center gap-1">
            <button onclick="shiftCalendarMonth(-1)" class="w-7 h-7 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 flex items-center justify-center text-slate-600">‹</button>
            <button onclick="shiftCalendarMonth(1)" class="w-7 h-7 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 flex items-center justify-center text-slate-600">›</button>
          </div>
        </div>
        <div class="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400 mb-2">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>
        <div class="grid grid-cols-7 gap-1.5">${cells}</div>

        <!-- Selected Date Events -->
        <div class="mt-4 pt-3 border-t border-slate-100">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-semibold text-slate-700">Schedule · ${formatShortDate(ui.calSelectedDate)}</span>
            <button onclick="openEventModal(null, '${ui.calSelectedDate}')" class="text-[11px] font-semibold text-brand-dyn hover:underline">+ Add</button>
          </div>
          ${selectedEvents.length ? `
            <div class="space-y-2">
              ${selectedEvents.map(ev => `
                <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F8FAFC] border border-slate-200/60">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(ev.title)}</div>
                    <div class="text-[11px] text-slate-400">${escapeHtml(ev.time)} · ${escapeHtml(ev.type)}</div>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button onclick="openEventModal('${ev.id}')" class="p-1 text-slate-400 hover:text-brand-dyn text-xs">✎</button>
                    <button onclick="confirmDelete('event','${ev.id}','${escapeHtml(ev.title)}')" class="p-1 text-slate-400 hover:text-rose-600 text-xs">×</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="text-xs text-slate-400 py-1">No events scheduled for this date.</p>`}
        </div>
      </div>
    </section>
  `;
}

function shiftCalendarMonth(delta) {
  ui.calMonth += delta;
  if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear--; }
  if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear++; }
  renderCurrentView();
}

function renderSpotlightCard() {
  const proj = state.projects.find(p => p.id === ui.spotlightProjectId) || state.projects[0];
  if (!proj) return '';
  const avatars = state.team.slice(0, 3);

  return `
    <section class="animate-enter stagger-2">
      <div class="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Projects</h2>
          <p class="text-xs text-slate-500">Manage and track all your projects</p>
        </div>
        <div class="relative">
          <select onchange="ui.spotlightProjectId=this.value; renderCurrentView()" aria-label="Filter spotlight project"
            class="appearance-none bg-white border border-slate-200/90 rounded-xl pl-3 pr-7 py-1.5 text-xs font-medium text-slate-700 shadow-xs cursor-pointer focus:outline-none focus:ring-2 ring-brand-dyn">
            ${state.projects.map(p => `<option value="${p.id}" ${p.id === proj.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
          </select>
          <svg class="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"/></svg>
        </div>
      </div>

      <div class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="font-bold text-base text-slate-900">${escapeHtml(proj.name)}</h3>
            <p class="text-xs text-slate-500 mt-0.5 line-clamp-2">${escapeHtml(proj.description)}</p>
          </div>
          ${statusBadge(proj.status)}
        </div>

        <div class="mt-4">
          <div class="flex items-center justify-between text-xs mb-1.5">
            <span class="text-slate-500 font-medium">Progress</span>
            <span class="font-bold text-slate-900">${proj.progress}%</span>
          </div>
          <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full bg-brand-dyn rounded-full transition-all duration-500" style="width:${proj.progress}%"></div>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2 my-5 py-3 border-y border-slate-100 text-center">
          <div>
            <div class="text-lg font-bold text-slate-900">${String(proj.totalTasks || 20).padStart(2, '0')}</div>
            <div class="text-[11px] text-slate-400">Total</div>
          </div>
          <div>
            <div class="text-lg font-bold text-slate-900">${String(proj.completedTasks || 14).padStart(2, '0')}</div>
            <div class="text-[11px] text-slate-400">Completed</div>
          </div>
          <div>
            <div class="text-lg font-bold text-slate-900">${String(proj.blockedTasks || 2).padStart(2, '0')}</div>
            <div class="text-[11px] text-slate-400">Blocked</div>
          </div>
        </div>

        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1 text-xs text-slate-600 font-medium">
              <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              ${formatShortDate(proj.deadline)}
            </span>
            ${priorityBadge(proj.priority)}
          </div>
          <div class="flex -space-x-2">
            ${avatars.map(m => avatarTag(m.avatar, m.name, 'w-7 h-7 rounded-full object-cover ring-2 ring-white')).join('')}
          </div>
        </div>

        <button onclick="openProjectDrawer('${proj.id}')" class="w-full py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-brand-soft-dyn text-slate-800 hover:text-brand-dyn border border-slate-200/80 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5">
          View Details <span>→</span>
        </button>
      </div>
    </section>
  `;
}

/* =========================================================================
   9. VIEW 1: DASHBOARD OVERVIEW (1:1 CLONE)
   ========================================================================= */
function renderDashboardView() {
  const totalProjects = state.projects.length;
  const activeTasks = state.tasks.length;
  const overdueTasks = state.tasks.filter(t => t.overdue).length;
  const teamMembers = state.team.length;
  const firstName = state.userProfile.name.split(' ')[0];

  return `
    <!-- Welcome & Controls Row -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 animate-enter">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">Welcome back, ${escapeHtml(firstName)} 👋</h1>
        <p class="text-sm text-slate-500 mt-0.5">Here's a quick overview of your workspace today.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Date Filter Pill -->
        <select onchange="ui.dateFilter=this.value; showToast('Filtered view: '+this.value, 'info')" class="bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:outline-none focus:ring-2 ring-brand-dyn">
          <option ${ui.dateFilter === 'Today' ? 'selected' : ''}>📅 Today</option>
          <option ${ui.dateFilter === 'This Week' ? 'selected' : ''}>📅 This Week</option>
          <option ${ui.dateFilter === 'This Month' ? 'selected' : ''}>📅 This Month</option>
          <option ${ui.dateFilter === 'Q1 2026' ? 'selected' : ''}>📅 Q1 2026</option>
        </select>
        <!-- Segmented Timeframe Pills -->
        <div class="inline-flex items-center bg-white/80 p-1 rounded-xl border border-slate-200/80 gap-1">
          ${['Daily', 'Weekly', 'Monthly'].map(tf => `
            <button onclick="ui.timeframe='${tf}'; renderCurrentView()" class="px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${ui.timeframe === tf ? 'bg-brand-soft-dyn text-brand-dyn border border-indigo-200/80 shadow-xs' : 'text-slate-500 hover:text-slate-800'}">${tf}</button>
          `).join('')}
        </div>
        <!-- Primary CTA -->
        <button onclick="openProjectModal()" class="inline-flex items-center gap-1.5 bg-brand-dyn text-white rounded-xl px-4 py-2.5 text-sm font-medium shadow-sm transition-all active:scale-[0.98]">
          <span>+</span> Create Project
        </button>
      </div>
    </div>

    <!-- Asymmetric 2-Column Workspace Grid -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Left Column (8 cols) -->
      <div class="xl:col-span-8 space-y-6">
        <!-- 4 Inline KPI Metrics Strip -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 animate-enter stagger-1">
          <div class="px-2 py-1">
            <div class="flex items-center gap-2 text-slate-900">
              <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>
              <span class="text-2xl font-bold tracking-tight" data-countup="${totalProjects}">${totalProjects}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">Total Projects</p>
          </div>
          <div class="px-2 py-1">
            <div class="flex items-center gap-2 text-slate-900">
              <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
              <span class="text-2xl font-bold tracking-tight" data-countup="${activeTasks}">${activeTasks}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">Active Tasks</p>
          </div>
          <div class="px-2 py-1">
            <div class="flex items-center gap-2 text-slate-900">
              <svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              <span class="text-2xl font-bold tracking-tight" data-countup="${overdueTasks}">${overdueTasks}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">Overdue Tasks</p>
          </div>
          <div class="px-2 py-1">
            <div class="flex items-center gap-2 text-slate-900">
              <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              <span class="text-2xl font-bold tracking-tight" data-countup="${teamMembers}">${teamMembers}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">Team Members</p>
          </div>
        </div>

        <!-- Projects Table Card -->
        ${renderProjectsTableSection(true)}

        <!-- Task Board (Kanban) -->
        ${renderKanbanSection()}

        <!-- Interactive Analytics Row -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5 animate-enter stagger-4">
          <div class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div class="flex items-center justify-between mb-3">
              <div>
                <h3 class="font-bold text-sm text-slate-900">Project Velocity</h3>
                <p class="text-xs text-slate-400">Completed vs Created (${ui.timeframe})</p>
              </div>
            </div>
            <div class="h-56 relative"><canvas id="dash-velocity-chart"></canvas></div>
          </div>
          <div class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div class="flex items-center justify-between mb-3">
              <div>
                <h3 class="font-bold text-sm text-slate-900">Project Status Distribution</h3>
                <p class="text-xs text-slate-400">Click any slice to filter Projects table</p>
              </div>
            </div>
            <div class="h-56 relative flex items-center justify-center">
              <canvas id="dash-status-donut"></canvas>
              <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-6">
                <span class="text-2xl font-bold text-slate-900">${totalProjects}</span>
                <span class="text-[11px] text-slate-400">Projects</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Column (4 cols) -->
      <div class="xl:col-span-4 space-y-6">
        ${renderMiniCalendar()}
        ${renderSpotlightCard()}
      </div>
    </div>
  `;
}

function initDashboardCharts() {
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#4F46E5';
  const rgb = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '79, 70, 229';

  // 1. Velocity Area Chart
  const vCtx = document.getElementById('dash-velocity-chart')?.getContext('2d');
  if (vCtx) {
    const grad1 = vCtx.createLinearGradient(0, 0, 0, 220);
    grad1.addColorStop(0, `rgba(${rgb}, 0.25)`);
    grad1.addColorStop(1, `rgba(${rgb}, 0.0)`);
    const grad2 = vCtx.createLinearGradient(0, 0, 0, 220);
    grad2.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    grad2.addColorStop(1, 'rgba(245, 158, 11, 0.0)');

    const datasetsByTf = {
      Daily: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], completed: [6, 9, 7, 12, 10, 5, 8], created: [4, 7, 8, 9, 8, 4, 6] },
      Weekly: { labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'], completed: [18, 24, 21, 30, 28, 34 + state.tasks.length], created: [15, 20, 25, 22, 24, 26 + state.projects.length] },
      Monthly: { labels: ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'], completed: [62, 74, 68, 85, 92, 98], created: [58, 65, 72, 79, 84, 88] }
    };
    const d = datasetsByTf[ui.timeframe] || datasetsByTf.Weekly;

    chartsRegistry.dashVelocity = new Chart(vCtx, {
      type: 'line',
      data: {
        labels: d.labels,
        datasets: [
          { label: 'Completed', data: d.completed, borderColor: primary, backgroundColor: grad1, fill: true, tension: 0.4, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 6 },
          { label: 'Created', data: d.created, borderColor: '#F59E0B', backgroundColor: grad2, fill: true, tension: 0.4, borderWidth: 2, pointRadius: 3, pointHoverRadius: 6 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#64748B' } },
          y: { grid: { color: '#F1F5F9', borderDash: [4, 4] }, ticks: { font: { size: 11 }, color: '#64748B' } }
        }
      }
    });
  }

  // 2. Status Donut Chart (with click cross-filtering)
  const dCtx = document.getElementById('dash-status-donut')?.getContext('2d');
  if (dCtx) {
    const statuses = ['In Progress', 'Completed', 'In Review', 'At Risk'];
    const counts = statuses.map(s => state.projects.filter(p => p.status === s).length);
    chartsRegistry.dashDonut = new Chart(dCtx, {
      type: 'doughnut',
      data: {
        labels: statuses,
        datasets: [{ data: counts, backgroundColor: [primary, '#059669', '#F59E0B', '#E11D48'], borderWidth: 0, hoverOffset: 6 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '70%',
        onClick: (evt, els) => {
          if (els.length) {
            const status = statuses[els[0].index];
            ui.projStatus = ui.projStatus === status ? 'All' : status;
            ui.projPage = 1;
            renderCurrentView();
            showToast(ui.projStatus === 'All' ? 'Cleared status filter' : `Filtered projects by "${status}"`, 'info');
          }
        },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } } }
      }
    });
  }
}

/* =========================================================================
   10. VIEW 2: PROJECTS VIEW
   ========================================================================= */
function renderProjectsView() {
  const avgProg = state.projects.length ? Math.round(state.projects.reduce((s, p) => s + p.progress, 0) / state.projects.length) : 0;
  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Projects</h1>
          <p class="text-sm text-slate-500">Track progress, ownership, and deadlines across all workspace initiatives.</p>
        </div>
        <button onclick="openProjectModal()" class="bg-brand-dyn text-white px-4 py-2.5 rounded-xl text-sm font-medium shadow-sm">+ Create Project</button>
      </div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl p-4 border border-slate-200/80"><div class="text-xs text-slate-500">Total Projects</div><div class="text-2xl font-bold mt-1" data-countup="${state.projects.length}">${state.projects.length}</div></div>
        <div class="bg-white rounded-2xl p-4 border border-slate-200/80"><div class="text-xs text-slate-500">Completed</div><div class="text-2xl font-bold text-emerald-600 mt-1" data-countup="${state.projects.filter(p => p.status === 'Completed').length}">0</div></div>
        <div class="bg-white rounded-2xl p-4 border border-slate-200/80"><div class="text-xs text-slate-500">At Risk</div><div class="text-2xl font-bold text-rose-600 mt-1" data-countup="${state.projects.filter(p => p.status === 'At Risk').length}">0</div></div>
        <div class="bg-white rounded-2xl p-4 border border-slate-200/80"><div class="text-xs text-slate-500">Avg. Completion</div><div class="text-2xl font-bold text-brand-dyn mt-1">${avgProg}%</div></div>
      </div>
      <div class="bg-white rounded-2xl p-5 border border-slate-200/80">
        <h3 class="font-bold text-sm text-slate-900 mb-1">Progress by Project</h3>
        <p class="text-xs text-slate-400 mb-3">Click any bar to inspect project details</p>
        <div class="h-56"><canvas id="projects-bar-chart"></canvas></div>
      </div>
      ${renderProjectsTableSection(false)}
    </div>
  `;
}

function initProjectsChart() {
  const ctx = document.getElementById('projects-bar-chart')?.getContext('2d');
  if (!ctx) return;
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#4F46E5';
  chartsRegistry.projBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: state.projects.map(p => p.name),
      datasets: [{ label: 'Progress %', data: state.projects.map(p => p.progress), backgroundColor: primary, borderRadius: 8, maxBarThickness: 36 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, els) => { if (els.length) openProjectDrawer(state.projects[els[0].index].id); },
      plugins: { legend: { display: false } },
      scales: { y: { max: 100, grid: { color: '#F1F5F9' } }, x: { grid: { display: false } } }
    }
  });
}

/* =========================================================================
   11. VIEW 3: TASKS VIEW (KANBAN + INTERACTIVE TABLE)
   ========================================================================= */
function renderTasksView() {
  let filtered = state.tasks.filter(t => {
    if (ui.taskSearch && !t.title.toLowerCase().includes(ui.taskSearch.toLowerCase()) && !t.assignee.toLowerCase().includes(ui.taskSearch.toLowerCase())) return false;
    if (ui.taskStage !== 'All' && t.stage !== ui.taskStage) return false;
    if (ui.taskPriority !== 'All' && t.priority !== ui.taskPriority) return false;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / ui.taskPerPage));
  if (ui.taskPage > totalPages) ui.taskPage = totalPages;
  const start = (ui.taskPage - 1) * ui.taskPerPage;
  const pageItems = filtered.slice(start, start + ui.taskPerPage);

  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Tasks</h1>
          <p class="text-sm text-slate-500">Switch between Kanban board and structured table view.</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="inline-flex bg-white p-1 rounded-xl border border-slate-200">
            <button onclick="ui.tasksViewMode='kanban'; renderCurrentView()" class="px-3 py-1.5 rounded-lg text-xs font-medium ${ui.tasksViewMode === 'kanban' ? 'bg-brand-soft-dyn text-brand-dyn' : 'text-slate-500'}">Kanban</button>
            <button onclick="ui.tasksViewMode='table'; renderCurrentView()" class="px-3 py-1.5 rounded-lg text-xs font-medium ${ui.tasksViewMode === 'table' ? 'bg-brand-soft-dyn text-brand-dyn' : 'text-slate-500'}">Table</button>
          </div>
          <button onclick="openTaskModal()" class="bg-brand-dyn text-white px-4 py-2 rounded-xl text-sm font-medium">+ Add Task</button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 bg-white p-3 rounded-2xl border border-slate-200/80">
        <input type="text" value="${escapeHtml(ui.taskSearch)}" oninput="ui.taskSearch=this.value; ui.taskPage=1; renderCurrentView()" placeholder="Search tasks or assignees..." class="flex-1 min-w-[180px] bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-2 ring-brand-dyn" />
        <select onchange="ui.taskStage=this.value; ui.taskPage=1; renderCurrentView()" class="bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
          <option value="All">All Stages</option>
          <option value="Backlog" ${ui.taskStage === 'Backlog' ? 'selected' : ''}>Backlog</option>
          <option value="To Do" ${ui.taskStage === 'To Do' ? 'selected' : ''}>To Do</option>
          <option value="In Progress" ${ui.taskStage === 'In Progress' ? 'selected' : ''}>In Progress</option>
        </select>
        <select onchange="ui.taskPriority=this.value; ui.taskPage=1; renderCurrentView()" class="bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
          <option value="All">All Priorities</option>
          <option value="Urgent" ${ui.taskPriority === 'Urgent' ? 'selected' : ''}>Urgent</option>
          <option value="High" ${ui.taskPriority === 'High' ? 'selected' : ''}>High</option>
          <option value="Medium" ${ui.taskPriority === 'Medium' ? 'selected' : ''}>Medium</option>
          <option value="Low" ${ui.taskPriority === 'Low' ? 'selected' : ''}>Low</option>
        </select>
        ${ui.taskSelected.size > 0 ? `<button onclick="bulkDeleteTasks()" class="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold">Delete (${ui.taskSelected.size})</button>` : ''}
      </div>

      ${ui.tasksViewMode === 'kanban' ? renderKanbanSection(filtered) : `
        <div class="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-5">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr class="border-b border-slate-200 text-xs text-slate-400">
                  <th class="py-3 pr-2 w-8"></th>
                  <th class="py-3 px-2">Task</th>
                  <th class="py-3 px-2">Stage</th>
                  <th class="py-3 px-2">Priority</th>
                  <th class="py-3 px-2">Assignee</th>
                  <th class="py-3 px-2">Due Date</th>
                  <th class="py-3 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200/60 text-sm">
                ${pageItems.map(t => `
                  <tr class="hover:bg-white transition-colors">
                    <td class="py-3 pr-2"><input aria-label="Select task ${escapeHtml(t.title)}" type="checkbox" ${ui.taskSelected.has(t.id) ? 'checked' : ''} onchange="ui.taskSelected.has('${t.id}')?ui.taskSelected.delete('${t.id}'):ui.taskSelected.add('${t.id}'); renderCurrentView()" class="rounded border-slate-300" /></td>
                    <td class="py-3 px-2"><button onclick="openTaskDrawer('${t.id}')" class="font-semibold text-slate-900 hover:text-brand-dyn text-left">${escapeHtml(t.title)}</button></td>
                    <td class="py-3 px-2"><button onclick="advanceTaskStage('${t.id}')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium hover:border-indigo-300">${t.stage}</button></td>
                    <td class="py-3 px-2">${priorityBadge(t.priority)}</td>
                    <td class="py-3 px-2 text-xs text-slate-600">${escapeHtml(t.assignee)}</td>
                    <td class="py-3 px-2 text-xs ${t.overdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}">${formatShortDate(t.dueDate)}</td>
                    <td class="py-3 pl-2 text-right">
                      <button onclick="openTaskModal('${t.id}')" class="text-xs text-slate-500 hover:text-brand-dyn mr-2">Edit</button>
                      <button onclick="confirmDelete('task','${t.id}','${escapeHtml(t.title)}')" class="text-xs text-rose-500 hover:text-rose-700">Delete</button>
                    </td>
                  </tr>
                `).join('') || `<tr><td colspan="7" class="py-8 text-center text-xs text-slate-400">No tasks found</td></tr>`}
              </tbody>
            </table>
          </div>
          <div class="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span>Showing ${total ? start + 1 : 0}–${Math.min(start + ui.taskPerPage, total)} of ${total} tasks</span>
            <div class="flex gap-1">
              <button ${ui.taskPage <= 1 ? 'disabled' : ''} onclick="ui.taskPage--; renderCurrentView()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40">Prev</button>
              <button ${ui.taskPage >= totalPages ? 'disabled' : ''} onclick="ui.taskPage++; renderCurrentView()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      `}
    </div>
  `;
}

function bulkDeleteTasks() {
  const c = ui.taskSelected.size;
  state.tasks = state.tasks.filter(t => !ui.taskSelected.has(t.id));
  ui.taskSelected.clear();
  saveState();
  renderAll();
  showToast(`Deleted ${c} task(s)`, 'info');
}

/* =========================================================================
   12. VIEW 4: CALENDAR VIEW
   ========================================================================= */
function renderCalendarView() {
  const monthName = new Date(ui.calYear, ui.calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(ui.calYear, ui.calMonth, 1).getDay();
  const daysInMonth = new Date(ui.calYear, ui.calMonth + 1, 0).getDate();
  const map = {};
  state.events.forEach(ev => { (map[ev.date] = map[ev.date] || []).push(ev); });

  let cells = '';
  for (let i = 0; i < firstDay; i++) cells += `<div class="min-h-[84px] bg-slate-50/60 rounded-xl"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${ui.calYear}-${String(ui.calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const evs = map[iso] || [];
    cells += `
      <div onclick="openEventModal(null, '${iso}')" class="min-h-[84px] p-2 rounded-xl border ${iso === ui.calSelectedDate ? 'border-indigo-400 bg-indigo-50/30' : 'border-slate-200/70 bg-white'} hover:border-indigo-300 transition-colors cursor-pointer">
        <div class="text-xs font-semibold text-slate-700 mb-1">${d}</div>
        <div class="space-y-1">
          ${evs.slice(0, 2).map(ev => `<div onclick="event.stopPropagation(); openEventModal('${ev.id}')" class="px-1.5 py-0.5 rounded bg-brand-soft-dyn text-brand-dyn text-[10px] font-medium truncate">${escapeHtml(ev.title)}</div>`).join('')}
          ${evs.length > 2 ? `<div class="text-[10px] text-slate-400">+${evs.length - 2} more</div>` : ''}
        </div>
      </div>
    `;
  }

  const filteredEvents = state.events.filter(ev => (!ui.eventSearch || ev.title.toLowerCase().includes(ui.eventSearch.toLowerCase())) && (ui.eventType === 'All' || ev.type === ui.eventType));

  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Calendar</h1>
          <p class="text-sm text-slate-500">Click any date to schedule a milestone, meeting, or deadline.</p>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="shiftCalendarMonth(-1)" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold">‹ Prev</button>
          <span class="px-3 py-2 font-bold text-sm text-slate-800">${monthName}</span>
          <button onclick="shiftCalendarMonth(1)" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold">Next ›</button>
          <button onclick="openEventModal()" class="bg-brand-dyn text-white px-4 py-2 rounded-xl text-sm font-medium">+ Add Event</button>
        </div>
      </div>

      <div class="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4">
        <div class="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-400 mb-2">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>
        <div class="grid grid-cols-7 gap-2">${cells}</div>
      </div>

      <div class="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 class="font-bold text-base text-slate-900">All Scheduled Events</h3>
          <div class="flex gap-2">
            <input type="text" value="${escapeHtml(ui.eventSearch)}" oninput="ui.eventSearch=this.value; renderCurrentView()" placeholder="Search events..." class="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs" />
            <select onchange="ui.eventType=this.value; renderCurrentView()" class="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
              <option value="All">All Types</option>
              <option value="Meeting">Meeting</option>
              <option value="Review">Review</option>
              <option value="Milestone">Milestone</option>
              <option value="Deadline">Deadline</option>
            </select>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[560px]">
            <thead><tr class="border-b border-slate-200 text-xs text-slate-400"><th class="py-2.5">Event</th><th class="py-2.5">Date</th><th class="py-2.5">Time</th><th class="py-2.5">Type</th><th class="py-2.5 text-right">Actions</th></tr></thead>
            <tbody class="divide-y divide-slate-200/60 text-sm">
              ${filteredEvents.map(ev => `
                <tr class="hover:bg-white">
                  <td class="py-3 font-semibold text-slate-800">${escapeHtml(ev.title)}</td>
                  <td class="py-3 text-xs text-slate-600">${formatShortDate(ev.date)}</td>
                  <td class="py-3 text-xs text-slate-600">${escapeHtml(ev.time)}</td>
                  <td class="py-3"><span class="px-2 py-0.5 rounded-md bg-brand-soft-dyn text-brand-dyn text-xs font-medium">${escapeHtml(ev.type)}</span></td>
                  <td class="py-3 text-right text-xs">
                    <button onclick="openEventModal('${ev.id}')" class="text-slate-500 hover:text-brand-dyn mr-2">Edit</button>
                    <button onclick="confirmDelete('event','${ev.id}','${escapeHtml(ev.title)}')" class="text-rose-500 hover:text-rose-700">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* =========================================================================
   13. VIEW 5: ANALYTICS VIEW
   ========================================================================= */
function renderAnalyticsView() {
  const reportList = state.projects.filter(p => !ui.analyticsCrossFilter || p.priority === ui.analyticsCrossFilter);
  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Analytics</h1>
          <p class="text-sm text-slate-500">Executive performance metrics synced in real time with workspace CRUD.</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="inline-flex bg-white p-1 rounded-xl border border-slate-200">
            ${['7 Days', '30 Days', '1 Year'].map(r => `<button onclick="ui.analyticsRange='${r}'; renderCurrentView()" class="px-3 py-1.5 rounded-lg text-xs font-medium ${ui.analyticsRange === r ? 'bg-brand-soft-dyn text-brand-dyn' : 'text-slate-500'}">${r}</button>`).join('')}
          </div>
          ${ui.analyticsCrossFilter ? `<button onclick="ui.analyticsCrossFilter=null; renderCurrentView()" class="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-semibold">Priority: ${ui.analyticsCrossFilter} ×</button>` : ''}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/80">
          <h3 class="font-bold text-sm text-slate-900">Completed vs Created Tasks (${ui.analyticsRange})</h3>
          <div class="h-64 mt-3"><canvas id="ana-area-chart"></canvas></div>
        </div>
        <div class="bg-white rounded-2xl p-5 border border-slate-200/80">
          <h3 class="font-bold text-sm text-slate-900">Project Status Breakdown</h3>
          <div class="h-64 mt-3"><canvas id="ana-donut-chart"></canvas></div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-5 border border-slate-200/80">
        <h3 class="font-bold text-sm text-slate-900">Projects by Priority (Click a bar to cross-filter report)</h3>
        <div class="h-56 mt-3"><canvas id="ana-bar-chart"></canvas></div>
      </div>

      <div class="bg-[#F8FAFC] rounded-2xl p-5 border border-slate-200/80">
        <h3 class="font-bold text-base text-slate-900 mb-3">Project Performance Report</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[580px]">
            <thead><tr class="border-b border-slate-200 text-xs text-slate-400"><th class="py-2.5">Project</th><th class="py-2.5">Category</th><th class="py-2.5">Status</th><th class="py-2.5">Priority</th><th class="py-2.5">Progress</th></tr></thead>
            <tbody class="divide-y divide-slate-200/60 text-sm">
              ${reportList.map(p => `
                <tr class="hover:bg-white cursor-pointer" onclick="openProjectDrawer('${p.id}')">
                  <td class="py-3 font-semibold text-slate-800">${escapeHtml(p.name)}</td>
                  <td class="py-3 text-xs text-slate-500">${escapeHtml(p.category)}</td>
                  <td class="py-3">${statusBadge(p.status)}</td>
                  <td class="py-3">${priorityBadge(p.priority)}</td>
                  <td class="py-3 text-xs font-bold text-slate-700">${p.progress}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function initAnalyticsCharts() {
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#4F46E5';
  const rgb = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '79, 70, 229';

  const aCtx = document.getElementById('ana-area-chart')?.getContext('2d');
  if (aCtx) {
    const g = aCtx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, `rgba(${rgb}, 0.25)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
    const dataMap = {
      '7 Days': { l: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'], c: [5, 8, 6, 11, 9, 13, 12], cr: [4, 6, 7, 8, 7, 10, 9] },
      '30 Days': { l: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'], c: [22, 31, 28, 39], cr: [19, 25, 30, 32] },
      '1 Year': { l: ['Q1', 'Q2', 'Q3', 'Q4'], c: [110, 145, 138, 172], cr: [105, 130, 142, 160] }
    }[ui.analyticsRange];
    chartsRegistry.anaArea = new Chart(aCtx, {
      type: 'line',
      data: { labels: dataMap.l, datasets: [{ label: 'Completed', data: dataMap.c, borderColor: primary, backgroundColor: g, fill: true, tension: 0.4 }, { label: 'Created', data: dataMap.cr, borderColor: '#F59E0B', tension: 0.4 }] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false } }
    });
  }

  const dCtx = document.getElementById('ana-donut-chart')?.getContext('2d');
  if (dCtx) {
    const statuses = ['In Progress', 'Completed', 'In Review', 'At Risk'];
    chartsRegistry.anaDonut = new Chart(dCtx, {
      type: 'doughnut',
      data: { labels: statuses, datasets: [{ data: statuses.map(s => state.projects.filter(p => p.status === s).length), backgroundColor: [primary, '#059669', '#F59E0B', '#E11D48'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom' } } }
    });
  }

  const bCtx = document.getElementById('ana-bar-chart')?.getContext('2d');
  if (bCtx) {
    const prios = ['Urgent', 'High', 'Medium', 'Low'];
    chartsRegistry.anaBar = new Chart(bCtx, {
      type: 'bar',
      data: { labels: prios, datasets: [{ label: 'Projects', data: prios.map(pr => state.projects.filter(p => p.priority === pr).length), backgroundColor: ['#E11D48', '#F43F5E', '#F59E0B', primary], borderRadius: 8, maxBarThickness: 48 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        onClick: (e, els) => { if (els.length) { const pr = prios[els[0].index]; ui.analyticsCrossFilter = ui.analyticsCrossFilter === pr ? null : pr; renderCurrentView(); } },
        plugins: { legend: { display: false } }
      }
    });
  }
}

/* =========================================================================
   14. VIEW 6: TEAM VIEW
   ========================================================================= */
function renderTeamView() {
  const filtered = state.team.filter(m => (!ui.teamSearch || m.name.toLowerCase().includes(ui.teamSearch.toLowerCase()) || m.role.toLowerCase().includes(ui.teamSearch.toLowerCase())) && (ui.teamDept === 'All' || m.department === ui.teamDept));
  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Team Directory</h1>
          <p class="text-sm text-slate-500">Manage workspace members, roles, and workload distribution.</p>
        </div>
        <button onclick="openMemberModal()" class="bg-brand-dyn text-white px-4 py-2.5 rounded-xl text-sm font-medium">+ Add Member</button>
      </div>
      <div class="bg-white rounded-2xl p-5 border border-slate-200/80">
        <h3 class="font-bold text-sm text-slate-900 mb-3">Active Tasks per Member</h3>
        <div class="h-52"><canvas id="team-workload-chart"></canvas></div>
      </div>
      <div class="bg-[#F8FAFC] rounded-2xl p-5 border border-slate-200/80">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <input type="text" value="${escapeHtml(ui.teamSearch)}" oninput="ui.teamSearch=this.value; renderCurrentView()" placeholder="Search team members..." class="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs w-56" />
          <select onchange="ui.teamDept=this.value; renderCurrentView()" class="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
            <option value="All">All Departments</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Product">Product</option>
            <option value="Marketing">Marketing</option>
            <option value="Operations">Operations</option>
          </select>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[620px]">
            <thead><tr class="border-b border-slate-200 text-xs text-slate-400"><th class="py-2.5">Member</th><th class="py-2.5">Department</th><th class="py-2.5">Status</th><th class="py-2.5">Tasks</th><th class="py-2.5 text-right">Actions</th></tr></thead>
            <tbody class="divide-y divide-slate-200/60 text-sm">
              ${filtered.map(m => `
                <tr class="hover:bg-white">
                  <td class="py-3 flex items-center gap-3">${avatarTag(m.avatar, m.name, 'w-9 h-9 rounded-full object-cover')}<div><div class="font-semibold text-slate-900">${escapeHtml(m.name)}</div><div class="text-xs text-slate-400">${escapeHtml(m.role)} · ${escapeHtml(m.email)}</div></div></td>
                  <td class="py-3 text-xs text-slate-600">${escapeHtml(m.department)}</td>
                  <td class="py-3">${statusBadge(m.status)}</td>
                  <td class="py-3 text-xs font-semibold text-slate-700">${m.tasksCount}</td>
                  <td class="py-3 text-right text-xs">
                    <button onclick="openMemberModal('${m.id}')" class="text-slate-500 hover:text-brand-dyn mr-2">Edit</button>
                    <button onclick="confirmDelete('member','${m.id}','${escapeHtml(m.name)}')" class="text-rose-500 hover:text-rose-700">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function initTeamChart() {
  const ctx = document.getElementById('team-workload-chart')?.getContext('2d');
  if (!ctx) return;
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#4F46E5';
  chartsRegistry.teamBar = new Chart(ctx, {
    type: 'bar',
    data: { labels: state.team.map(m => m.name.split(' ')[0]), datasets: [{ label: 'Tasks', data: state.team.map(m => m.tasksCount), backgroundColor: primary, borderRadius: 8, maxBarThickness: 36 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });
}

/* =========================================================================
   15. VIEW 7: SETTINGS & VIEW 8: HELP & SUPPORT
   ========================================================================= */
function renderSettingsView() {
  const u = state.userProfile;
  return `
    <div class="max-w-3xl space-y-6 animate-enter">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Workspace Settings</h1>
        <p class="text-sm text-slate-500">Customize your profile, theme accent, and local workspace data.</p>
      </div>
      <form onsubmit="saveProfileSettings(event)" class="bg-white rounded-2xl p-6 border border-slate-200/80 space-y-4">
        <h3 class="font-bold text-base text-slate-900">Profile Information</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label class="block text-xs font-semibold text-slate-600 mb-1">Full Name</label><input id="set-name" value="${escapeHtml(u.name)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
          <div><label class="block text-xs font-semibold text-slate-600 mb-1">Role / Title</label><input id="set-role" value="${escapeHtml(u.role)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
          <div class="sm:col-span-2"><label class="block text-xs font-semibold text-slate-600 mb-1">Email Address</label><input id="set-email" type="email" value="${escapeHtml(u.email)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        </div>
        <div class="flex justify-end"><button type="submit" class="bg-brand-dyn text-white px-5 py-2 rounded-xl text-sm font-medium">Save Profile</button></div>
      </form>

      <div class="bg-white rounded-2xl p-6 border border-slate-200/80 space-y-4">
        <h3 class="font-bold text-base text-slate-900">Accent Theme</h3>
        <div class="flex flex-wrap gap-3">
          ${[['indigo', '#4F46E5', 'Royal Indigo'], ['emerald', '#059669', 'Emerald Green'], ['cyan', '#0284C7', 'Cyan Blue']].map(([k, hex, label]) => `
            <button onclick="setThemeAccent('${k}')" class="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium ${state.themeAccent === k ? 'border-slate-900 bg-slate-50' : 'border-slate-200'}">
              <span class="w-3.5 h-3.5 rounded-full" style="background:${hex}"></span>${label}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="bg-white rounded-2xl p-6 border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 class="font-bold text-base text-slate-900">Data Management</h3>
          <p class="text-xs text-slate-500 mt-0.5">Export your workspace JSON or restore default seed data.</p>
        </div>
        <div class="flex items-center gap-2.5">
          <button onclick="exportWorkspaceJSON()" class="px-4 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100">Export JSON</button>
          <button onclick="confirmResetData()" class="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-100">Reset Data Default</button>
        </div>
      </div>
    </div>
  `;
}

function saveProfileSettings(e) {
  e.preventDefault();
  state.userProfile.name = document.getElementById('set-name').value.trim();
  state.userProfile.role = document.getElementById('set-role').value.trim();
  state.userProfile.email = document.getElementById('set-email').value.trim();
  saveState();
  renderTopbar();
  showToast('Profile settings saved!', 'success');
}

function exportWorkspaceJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'heroes-workspace-backup.json'; a.click();
  URL.revokeObjectURL(url);
  showToast('Workspace exported as JSON', 'success');
}

function renderHelpView() {
  const faqs = [
    { q: 'How do I move tasks between stages?', a: 'Simply drag and drop any task card between Backlog, To Do, and In Progress columns, or click the "Move →" button on a card.' },
    { q: 'Are my changes saved automatically?', a: 'Yes! Every project, task, event, team member, and setting is automatically persisted to your browser localStorage.' },
    { q: 'How does chart cross-filtering work?', a: 'Click any slice in the Dashboard Donut chart or any bar in Analytics to filter the corresponding table automatically.' }
  ].filter(f => !ui.faqSearch || f.q.toLowerCase().includes(ui.faqSearch.toLowerCase()));

  return `
    <div class="space-y-6 animate-enter">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div><h1 class="text-2xl font-bold text-slate-900">Help & Support</h1><p class="text-sm text-slate-500">Browse FAQs or manage your workspace support tickets.</p></div>
        <button onclick="openTicketModal()" class="bg-brand-dyn text-white px-4 py-2.5 rounded-xl text-sm font-medium">+ New Ticket</button>
      </div>
      <div class="bg-white rounded-2xl p-5 border border-slate-200/80 space-y-3">
        <div class="flex items-center justify-between gap-3">
          <h3 class="font-bold text-base text-slate-900">Frequently Asked Questions</h3>
          <input type="text" value="${escapeHtml(ui.faqSearch)}" oninput="ui.faqSearch=this.value; renderCurrentView()" placeholder="Search FAQs..." class="bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-1.5 text-xs w-52" />
        </div>
        <div class="divide-y divide-slate-100">
          ${faqs.map(f => `<details class="py-3 group"><summary class="font-semibold text-sm text-slate-800 cursor-pointer list-none flex items-center justify-between">${f.q}<span class="text-slate-400 group-open:rotate-180 transition-transform">▾</span></summary><p class="text-xs text-slate-500 mt-2 leading-relaxed">${f.a}</p></details>`).join('')}
        </div>
      </div>
      <div class="bg-[#F8FAFC] rounded-2xl p-5 border border-slate-200/80">
        <h3 class="font-bold text-base text-slate-900 mb-3">Support Tickets</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[540px]">
            <thead><tr class="border-b border-slate-200 text-xs text-slate-400"><th class="py-2.5">Subject</th><th class="py-2.5">Category</th><th class="py-2.5">Priority</th><th class="py-2.5">Status</th><th class="py-2.5 text-right">Actions</th></tr></thead>
            <tbody class="divide-y divide-slate-200/60 text-sm">
              ${state.tickets.map(tk => `
                <tr class="hover:bg-white">
                  <td class="py-3 font-semibold text-slate-800">${escapeHtml(tk.subject)}</td>
                  <td class="py-3 text-xs text-slate-500">${escapeHtml(tk.category)}</td>
                  <td class="py-3">${priorityBadge(tk.priority)}</td>
                  <td class="py-3">${statusBadge(tk.status)}</td>
                  <td class="py-3 text-right text-xs">
                    <button onclick="openTicketModal('${tk.id}')" class="text-slate-500 hover:text-brand-dyn mr-2">Edit</button>
                    <button onclick="confirmDelete('ticket','${tk.id}','${escapeHtml(tk.subject)}')" class="text-rose-500 hover:text-rose-700">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* =========================================================================
   16. MODALS, DRAWERS & FULL CRUD HANDLERS
   ========================================================================= */
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-backdrop').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal-backdrop').classList.add('hidden'); }

function openDrawer(title, html) {
  document.getElementById('drawer-title').textContent = title;
  document.getElementById('drawer-body').innerHTML = html;
  document.getElementById('drawer-backdrop').classList.remove('hidden');
  document.getElementById('drawer-panel').classList.remove('translate-x-full');
}
function closeDrawer() {
  document.getElementById('drawer-backdrop').classList.add('hidden');
  document.getElementById('drawer-panel').classList.add('translate-x-full');
}

// Project Modal (Create / Edit)
function openProjectModal(id = null) {
  const p = id ? state.projects.find(x => x.id === id) : { name: '', owner: state.userProfile.name, category: 'Engineering', status: 'In Progress', progress: 25, priority: 'Medium', deadline: '2026-04-30', description: '' };
  openModal(id ? 'Edit Project' : 'Create New Project', `
    <form onsubmit="saveProject(event, '${id || ''}')" class="space-y-4">
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Project Name</label><input id="f-p-name" value="${escapeHtml(p.name)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Owner</label><input id="f-p-owner" value="${escapeHtml(p.owner)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Category</label><select id="f-p-cat" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Engineering', 'Design', 'Product', 'Marketing'].map(c => `<option ${p.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Status</label><select id="f-p-status" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['In Progress', 'In Review', 'Completed', 'At Risk'].map(s => `<option ${p.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Priority</label><select id="f-p-prio" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Urgent', 'High', 'Medium', 'Low'].map(pr => `<option ${p.priority === pr ? 'selected' : ''}>${pr}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Progress (%)</label><input id="f-p-prog" type="number" min="0" max="100" value="${p.progress}" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      </div>
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Deadline</label><input id="f-p-date" type="date" value="${p.deadline}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Description</label><textarea id="f-p-desc" rows="2" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${escapeHtml(p.description)}</textarea></div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button><button type="submit" class="px-5 py-2 rounded-xl bg-brand-dyn text-white text-xs font-semibold">${id ? 'Save Changes' : 'Create Project'}</button></div>
    </form>
  `);
}

function saveProject(e, id) {
  e.preventDefault();
  const data = {
    name: document.getElementById('f-p-name').value.trim(),
    owner: document.getElementById('f-p-owner').value.trim(),
    category: document.getElementById('f-p-cat').value,
    status: document.getElementById('f-p-status').value,
    priority: document.getElementById('f-p-prio').value,
    progress: Math.min(100, Math.max(0, Number(document.getElementById('f-p-prog').value) || 0)),
    deadline: document.getElementById('f-p-date').value,
    description: document.getElementById('f-p-desc').value.trim()
  };
  if (id) {
    const idx = state.projects.findIndex(p => p.id === id);
    if (idx > -1) state.projects[idx] = { ...state.projects[idx], ...data };
    showToast('Project updated', 'success');
  } else {
    state.projects.unshift({ id: 'p' + Date.now(), totalTasks: 12, completedTasks: Math.round(12 * data.progress / 100), blockedTasks: 1, ...data });
    showToast('Project created', 'success');
  }
  saveState(); closeModal(); renderAll();
}

// Project Detail Slide-Over Drawer
function openProjectDrawer(id) {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  openDrawer(p.name, `
    <div class="space-y-5">
      <div class="flex items-center justify-between">${statusBadge(p.status)}${priorityBadge(p.priority)}</div>
      <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p.description || 'No description provided.')}</p>
      <div class="bg-[#F8FAFC] rounded-2xl p-4 border border-slate-200/70 space-y-2 text-xs">
        <div class="flex justify-between"><span class="text-slate-400">Owner</span><span class="font-semibold text-slate-800">${escapeHtml(p.owner)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Category</span><span class="font-semibold text-slate-800">${escapeHtml(p.category)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Deadline</span><span class="font-semibold text-slate-800">${formatShortDate(p.deadline)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Completion</span><span class="font-bold text-brand-dyn">${p.progress}%</span></div>
      </div>
      <div class="flex gap-2 pt-2">
        <button onclick="closeDrawer(); openProjectModal('${p.id}')" class="flex-1 py-2.5 rounded-xl bg-brand-dyn text-white text-xs font-semibold">Edit Project</button>
        <button onclick="closeDrawer(); confirmDelete('project','${p.id}','${escapeHtml(p.name)}')" class="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold">Delete</button>
      </div>
    </div>
  `);
}

// Task Modal & Drawer
function openTaskModal(id = null, defaultStage = 'To Do') {
  const t = id ? state.tasks.find(x => x.id === id) : { title: '', description: '', stage: defaultStage, priority: 'Medium', assignee: state.userProfile.name, dueDate: '2026-03-20' };
  openModal(id ? 'Edit Task' : 'Add New Task', `
    <form onsubmit="saveTask(event, '${id || ''}')" class="space-y-4">
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Task Title</label><input id="f-t-title" value="${escapeHtml(t.title)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Description</label><input id="f-t-desc" value="${escapeHtml(t.description)}" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Stage</label><select id="f-t-stage" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Backlog', 'To Do', 'In Progress'].map(s => `<option ${t.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Priority</label><select id="f-t-prio" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Urgent', 'High', 'Medium', 'Low'].map(pr => `<option ${t.priority === pr ? 'selected' : ''}>${pr}</option>`).join('')}</select></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Assignee</label><input id="f-t-assignee" value="${escapeHtml(t.assignee)}" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Due Date</label><input id="f-t-date" type="date" value="${t.dueDate}" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      </div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button><button type="submit" class="px-5 py-2 rounded-xl bg-brand-dyn text-white text-xs font-semibold">${id ? 'Save Task' : 'Add Task'}</button></div>
    </form>
  `);
}

function saveTask(e, id) {
  e.preventDefault();
  const data = {
    title: document.getElementById('f-t-title').value.trim(),
    description: document.getElementById('f-t-desc').value.trim(),
    stage: document.getElementById('f-t-stage').value,
    priority: document.getElementById('f-t-prio').value,
    assignee: document.getElementById('f-t-assignee').value.trim(),
    dueDate: document.getElementById('f-t-date').value
  };
  if (id) {
    const idx = state.tasks.findIndex(t => t.id === id);
    if (idx > -1) state.tasks[idx] = { ...state.tasks[idx], ...data };
    showToast('Task updated', 'success');
  } else {
    state.tasks.unshift({ id: 't' + Date.now(), comments: 0, attachments: 0, overdue: false, ...data });
    showToast('Task added', 'success');
  }
  saveState(); closeModal(); renderAll();
}

function openTaskDrawer(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  openDrawer(t.title, `
    <div class="space-y-4">
      <div class="flex items-center gap-2"><span class="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold">${t.stage}</span>${priorityBadge(t.priority)}</div>
      <p class="text-sm text-slate-600">${escapeHtml(t.description || 'No description.')}</p>
      <div class="bg-[#F8FAFC] rounded-2xl p-4 border border-slate-200/70 space-y-2 text-xs">
        <div class="flex justify-between"><span class="text-slate-400">Assignee</span><span class="font-semibold">${escapeHtml(t.assignee)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Due Date</span><span class="font-semibold">${formatShortDate(t.dueDate)}</span></div>
      </div>
      <div class="flex gap-2 pt-2">
        <button onclick="closeDrawer(); openTaskModal('${t.id}')" class="flex-1 py-2.5 rounded-xl bg-brand-dyn text-white text-xs font-semibold">Edit Task</button>
        <button onclick="closeDrawer(); confirmDelete('task','${t.id}','${escapeHtml(t.title)}')" class="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold">Delete</button>
      </div>
    </div>
  `);
}

// Event Modal
function openEventModal(id = null, defaultDate = ui.calSelectedDate) {
  const ev = id ? state.events.find(x => x.id === id) : { title: '', date: defaultDate, time: '10:00 AM', type: 'Meeting', notes: '' };
  openModal(id ? 'Edit Event' : 'Add Calendar Event', `
    <form onsubmit="saveEvent(event, '${id || ''}')" class="space-y-4">
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Event Title</label><input id="f-e-title" value="${escapeHtml(ev.title)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div class="grid grid-cols-3 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Date</label><input id="f-e-date" type="date" value="${ev.date}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Time</label><input id="f-e-time" value="${escapeHtml(ev.time)}" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Type</label><select id="f-e-type" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Meeting', 'Review', 'Milestone', 'Deadline'].map(tp => `<option ${ev.type === tp ? 'selected' : ''}>${tp}</option>`).join('')}</select></div>
      </div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button><button type="submit" class="px-5 py-2 rounded-xl bg-brand-dyn text-white text-xs font-semibold">Save Event</button></div>
    </form>
  `);
}

function saveEvent(e, id) {
  e.preventDefault();
  const data = { title: document.getElementById('f-e-title').value.trim(), date: document.getElementById('f-e-date').value, time: document.getElementById('f-e-time').value.trim(), type: document.getElementById('f-e-type').value };
  if (id) {
    const idx = state.events.findIndex(x => x.id === id);
    if (idx > -1) state.events[idx] = { ...state.events[idx], ...data };
  } else {
    state.events.push({ id: 'e' + Date.now(), ...data });
  }
  saveState(); closeModal(); renderAll(); showToast('Calendar updated', 'success');
}

// Team Member Modal
function openMemberModal(id = null) {
  const m = id ? state.team.find(x => x.id === id) : { name: '', role: '', department: 'Engineering', email: '', status: 'Active', tasksCount: 5, avatar: '' };
  openModal(id ? 'Edit Team Member' : 'Add Team Member', `
    <form onsubmit="saveMember(event, '${id || ''}')" class="space-y-4">
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Full Name</label><input id="f-m-name" value="${escapeHtml(m.name)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Role</label><input id="f-m-role" value="${escapeHtml(m.role)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Department</label><select id="f-m-dept" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Engineering', 'Design', 'Product', 'Marketing', 'Operations'].map(d => `<option ${m.department === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Status</label><select id="f-m-status" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Active', 'Busy', 'Away'].map(s => `<option ${m.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Email</label><input id="f-m-email" type="email" value="${escapeHtml(m.email)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Avatar URL (optional)</label><input id="f-m-avatar" value="${escapeHtml(m.avatar)}" placeholder="https://..." class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button><button type="submit" class="px-5 py-2 rounded-xl bg-brand-dyn text-white text-xs font-semibold">Save Member</button></div>
    </form>
  `);
}

function saveMember(e, id) {
  e.preventDefault();
  const data = { name: document.getElementById('f-m-name').value.trim(), role: document.getElementById('f-m-role').value.trim(), department: document.getElementById('f-m-dept').value, status: document.getElementById('f-m-status').value, email: document.getElementById('f-m-email').value.trim(), avatar: document.getElementById('f-m-avatar').value.trim() };
  if (id) {
    const idx = state.team.findIndex(x => x.id === id);
    if (idx > -1) state.team[idx] = { ...state.team[idx], ...data };
  } else {
    state.team.push({ id: 'm' + Date.now(), tasksCount: 6, ...data });
  }
  saveState(); closeModal(); renderAll(); showToast('Team directory updated', 'success');
}

// Support Ticket Modal
function openTicketModal(id = null) {
  const tk = id ? state.tickets.find(x => x.id === id) : { subject: '', category: 'Bug', priority: 'Medium', status: 'Open' };
  openModal(id ? 'Edit Ticket' : 'New Support Ticket', `
    <form onsubmit="saveTicket(event, '${id || ''}')" class="space-y-4">
      <div><label class="block text-xs font-semibold text-slate-600 mb-1">Subject</label><input id="f-tk-sub" value="${escapeHtml(tk.subject)}" required class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm" /></div>
      <div class="grid grid-cols-3 gap-3">
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Category</label><select id="f-tk-cat" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Bug', 'Security', 'Billing', 'Integration'].map(c => `<option ${tk.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Priority</label><select id="f-tk-prio" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Urgent', 'High', 'Medium', 'Low'].map(p => `<option ${tk.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
        <div><label class="block text-xs font-semibold text-slate-600 mb-1">Status</label><select id="f-tk-status" class="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3 py-2 text-sm">${['Open', 'In Progress', 'Resolved'].map(s => `<option ${tk.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button><button type="submit" class="px-5 py-2 rounded-xl bg-brand-dyn text-white text-xs font-semibold">Save Ticket</button></div>
    </form>
  `);
}

function saveTicket(e, id) {
  e.preventDefault();
  const data = { subject: document.getElementById('f-tk-sub').value.trim(), category: document.getElementById('f-tk-cat').value, priority: document.getElementById('f-tk-prio').value, status: document.getElementById('f-tk-status').value, updated: new Date().toISOString().slice(0, 10) };
  if (id) {
    const idx = state.tickets.findIndex(x => x.id === id);
    if (idx > -1) state.tickets[idx] = { ...state.tickets[idx], ...data };
  } else {
    state.tickets.unshift({ id: 'tk' + Date.now(), ...data });
  }
  saveState(); closeModal(); renderAll(); showToast('Support ticket saved', 'success');
}

// Confirm Delete & Confirm Reset
function confirmDelete(entity, id, name) {
  openModal('Confirm Deletion', `
    <p class="text-sm text-slate-600 mb-5">Are you sure you want to delete <strong class="text-slate-900">${name}</strong>? This action cannot be undone.</p>
    <div class="flex justify-end gap-2">
      <button onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
      <button onclick="executeDelete('${entity}','${id}')" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Delete</button>
    </div>
  `);
}

function executeDelete(entity, id) {
  if (entity === 'project') state.projects = state.projects.filter(x => x.id !== id);
  if (entity === 'task') state.tasks = state.tasks.filter(x => x.id !== id);
  if (entity === 'event') state.events = state.events.filter(x => x.id !== id);
  if (entity === 'member') state.team = state.team.filter(x => x.id !== id);
  if (entity === 'ticket') state.tickets = state.tickets.filter(x => x.id !== id);
  saveState(); closeModal(); renderAll(); showToast('Item deleted', 'info');
}

function confirmResetData() {
  openModal('Reset Data Default', `
    <p class="text-sm text-slate-600 mb-5">This will restore all default Heroes projects, tasks, calendar events, and team members. Any unsaved local edits will be replaced.</p>
    <div class="flex justify-end gap-2">
      <button onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
      <button onclick="resetDefaultData()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Reset Workspace</button>
    </div>
  `);
}

function resetDefaultData() {
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(DEFAULT_STATE);
  saveState();
  applyThemeAccent(state.themeAccent);
  closeModal();
  renderAll();
  showToast('Workspace reset to default data', 'success');
}

/* =========================================================================
   17. MAIN RENDER ORCHESTRATOR & BOOTSTRAP
   ========================================================================= */
function renderCurrentView() {
  destroyAllCharts();
  const container = document.getElementById('main-view');
  const views = {
    dashboard: renderDashboardView,
    projects: renderProjectsView,
    tasks: renderTasksView,
    calendar: renderCalendarView,
    analytics: renderAnalyticsView,
    team: renderTeamView,
    settings: renderSettingsView,
    help: renderHelpView
  };
  container.innerHTML = (views[currentRoute] || renderDashboardView)();
  animateCountUp();

  // Initialize charts for active view
  if (currentRoute === 'dashboard') initDashboardCharts();
  if (currentRoute === 'projects') initProjectsChart();
  if (currentRoute === 'analytics') initAnalyticsCharts();
  if (currentRoute === 'team') initTeamChart();
}

function renderAll() {
  renderTopbar();
  renderSidebar();
  renderCurrentView();
}

window.addEventListener('DOMContentLoaded', () => {
  applyThemeAccent(state.themeAccent);
  renderAll();
});
