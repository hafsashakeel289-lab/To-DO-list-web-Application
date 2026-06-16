/* ============================================================
   TASKFLOW — APP.JS
   All features: Add, Edit, Delete, Complete, Due Date,
   Search, Filter, Priority, Dashboard Stats, Dark Mode
   ============================================================ */

'use strict';

/* ---------- STATE ---------- */
let tasks          = [];
let currentFilter  = 'all';
let searchQuery    = '';
let editingId      = null;
let deletingId     = null;
let sortMode       = 'created';

/* ---------- DOM REFS ---------- */
const taskList       = document.getElementById('taskList');
const emptyState     = document.getElementById('emptyState');
const searchInput    = document.getElementById('searchInput');
const searchClear    = document.getElementById('searchClear');
const sortSelect     = document.getElementById('sortSelect');
const filterTitle    = document.getElementById('filterTitle');

const modalOverlay   = document.getElementById('modalOverlay');
const modalTitle     = document.getElementById('modalTitle');
const taskTitleInput = document.getElementById('taskTitle');
const taskDescInput  = document.getElementById('taskDesc');
const taskDueInput   = document.getElementById('taskDue');
const taskPriInput   = document.getElementById('taskPriority');
const titleError     = document.getElementById('titleError');
const saveTaskBtn    = document.getElementById('saveTaskBtn');

const deleteOverlay  = document.getElementById('deleteOverlay');
const confirmDelBtn  = document.getElementById('confirmDeleteBtn');

const sidebar        = document.getElementById('sidebar');
const overlay        = document.getElementById('overlay');
const hamburger      = document.getElementById('hamburger');
const sidebarClose   = document.getElementById('sidebarClose');

const themeToggle    = document.getElementById('themeToggle');
const themeIcon      = document.getElementById('themeIcon');
const themeLabel     = document.getElementById('themeLabel');
const toast          = document.getElementById('toast');

/* ============================================================
   STORAGE
   ============================================================ */
function loadData() {
  try {
    const stored = localStorage.getItem('taskflow_tasks');
    tasks = stored ? JSON.parse(stored) : sampleTasks();
  } catch { tasks = sampleTasks(); }
}

function saveData() {
  try { localStorage.setItem('taskflow_tasks', JSON.stringify(tasks)); } catch {}
}

function sampleTasks() {
  const today = todayISO();
  const tomorrow = offsetDate(1);
  const yesterday = offsetDate(-1);
  return [
    { id: uid(), title: 'Design new landing page', desc: 'Update hero section and CTA buttons for Q3 campaign.', due: tomorrow, priority: 'high', completed: false, created: Date.now() - 1000 },
    { id: uid(), title: 'Weekly team meeting', desc: 'Sync on sprint goals and blockers.', due: today, priority: 'medium', completed: false, created: Date.now() - 2000 },
    { id: uid(), title: 'Write project proposal', desc: 'Include timeline, budget estimates, and resource plan.', due: yesterday, priority: 'high', completed: false, created: Date.now() - 3000 },
    { id: uid(), title: 'Review pull requests', desc: '', due: '', priority: 'low', completed: true, created: Date.now() - 4000 },
    { id: uid(), title: 'Update documentation', desc: 'API docs are outdated after the v2 release.', due: offsetDate(3), priority: 'medium', completed: false, created: Date.now() - 5000 },
  ];
}

/* ============================================================
   UTILS
   ============================================================ */
function uid() {
  return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[+m - 1]} ${+d}, ${y}`;
}

function dateStatus(iso) {
  if (!iso) return null;
  const today = todayISO();
  if (iso < today) return 'overdue';
  if (iso === today) return 'today';
  return 'upcoming';
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2600);
}

/* ============================================================
   FILTER / SORT HELPERS
   ============================================================ */
function applyFilter(task) {
  const today = todayISO();
  switch (currentFilter) {
    case 'today':     return task.due === today;
    case 'pending':   return !task.completed;
    case 'completed': return task.completed;
    case 'overdue':   return !task.completed && task.due && task.due < today;
    case 'high':      return task.priority === 'high';
    case 'medium':    return task.priority === 'medium';
    case 'low':       return task.priority === 'low';
    default:          return true;
  }
}

function applySearch(task) {
  if (!searchQuery) return true;
  const q = searchQuery.toLowerCase();
  return task.title.toLowerCase().includes(q) || task.desc.toLowerCase().includes(q);
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function sortTasks(arr) {
  return [...arr].sort((a, b) => {
    switch (sortMode) {
      case 'due':
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return a.due.localeCompare(b.due);
      case 'priority':
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      case 'alpha':
        return a.title.localeCompare(b.title);
      default: // created (newest first)
        return b.created - a.created;
    }
  });
}

function getVisibleTasks() {
  return sortTasks(tasks.filter(t => applyFilter(t) && applySearch(t)));
}

/* ============================================================
   RENDER
   ============================================================ */
function render() {
  updateStats();
  updateBadges();
  renderTaskList();
}

function renderTaskList() {
  const visible = getVisibleTasks();

  // Remove old task cards (keep empty state node)
  Array.from(taskList.children).forEach(child => {
    if (!child.classList.contains('empty-state')) child.remove();
  });

  if (visible.length === 0) {
    emptyState.style.display = 'flex';
    return;
  }
  emptyState.style.display = 'none';

  const frag = document.createDocumentFragment();
  visible.forEach(task => {
    frag.appendChild(buildCard(task));
  });
  taskList.appendChild(frag);
}

function buildCard(task) {
  const status = dateStatus(task.due);
  const card = document.createElement('div');
  card.className = `task-card priority-${task.priority}${task.completed ? ' completed' : ''}`;
  card.dataset.id = task.id;

  card.innerHTML = `
    <button class="task-check" data-action="toggle" title="${task.completed ? 'Mark incomplete' : 'Mark complete'}">
      ${task.completed ? '✓' : ''}
    </button>
    <div class="task-body">
      <div class="task-title">${escHtml(task.title)}</div>
      ${task.desc ? `<div class="task-desc">${escHtml(task.desc)}</div>` : ''}
      <div class="task-meta">
        ${task.due ? `<span class="task-due ${status === 'overdue' ? 'overdue' : status === 'today' ? 'today' : ''}">
          ${status === 'overdue' ? '⚠ Overdue · ' : status === 'today' ? '◉ Today · ' : '◷ '}${formatDate(task.due)}
        </span>` : ''}
        <span class="priority-badge ${task.priority}">${task.priority}</span>
        ${task.completed ? '<span class="completed-badge">✓ Done</span>' : ''}
      </div>
    </div>
    <div class="task-actions">
      <button class="task-btn" data-action="edit" title="Edit task">✎</button>
      <button class="task-btn delete" data-action="delete" title="Delete task">✕</button>
    </div>
  `;
  return card;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ============================================================
   STATS & BADGES
   ============================================================ */
function updateStats() {
  const today = todayISO();
  const total    = tasks.length;
  const done     = tasks.filter(t => t.completed).length;
  const pending  = tasks.filter(t => !t.completed).length;
  const overdue  = tasks.filter(t => !t.completed && t.due && t.due < today).length;

  document.getElementById('statTotal').textContent   = total;
  document.getElementById('statDone').textContent    = done;
  document.getElementById('statPending').textContent = pending;
  document.getElementById('statOverdue').textContent = overdue;

  const pct = v => total > 0 ? Math.round((v / total) * 100) + '%' : '0%';
  document.getElementById('fill-total').style.width   = '100%';
  document.getElementById('fill-done').style.width    = pct(done);
  document.getElementById('fill-pending').style.width = pct(pending);
  document.getElementById('fill-overdue').style.width = pct(overdue);
}

function updateBadges() {
  const today = todayISO();
  document.getElementById('badge-all').textContent       = tasks.length;
  document.getElementById('badge-today').textContent     = tasks.filter(t => t.due === today).length;
  document.getElementById('badge-pending').textContent   = tasks.filter(t => !t.completed).length;
  document.getElementById('badge-completed').textContent = tasks.filter(t => t.completed).length;
  document.getElementById('badge-overdue').textContent   = tasks.filter(t => !t.completed && t.due && t.due < today).length;
}

const FILTER_LABELS = {
  all: 'All Tasks', today: 'Today', pending: 'Pending',
  completed: 'Completed', overdue: 'Overdue',
  high: 'High Priority', medium: 'Medium Priority', low: 'Low Priority',
};

/* ============================================================
   ADD / EDIT MODAL
   ============================================================ */
function openAddModal() {
  editingId = null;
  modalTitle.textContent = 'New Task';
  saveTaskBtn.textContent = 'Save Task';
  taskTitleInput.value = '';
  taskDescInput.value  = '';
  taskDueInput.value   = '';
  taskPriInput.value   = 'medium';
  clearFieldError();
  openModal(modalOverlay);
  setTimeout(() => taskTitleInput.focus(), 50);
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  modalTitle.textContent = 'Edit Task';
  saveTaskBtn.textContent = 'Update Task';
  taskTitleInput.value = task.title;
  taskDescInput.value  = task.desc;
  taskDueInput.value   = task.due;
  taskPriInput.value   = task.priority;
  clearFieldError();
  openModal(modalOverlay);
  setTimeout(() => taskTitleInput.focus(), 50);
}

function saveTask() {
  const title = taskTitleInput.value.trim();
  if (!title) {
    taskTitleInput.classList.add('error');
    titleError.classList.add('visible');
    taskTitleInput.focus();
    return;
  }
  clearFieldError();

  const payload = {
    title,
    desc:     taskDescInput.value.trim(),
    due:      taskDueInput.value,
    priority: taskPriInput.value,
  };

  if (editingId) {
    tasks = tasks.map(t => t.id === editingId ? { ...t, ...payload } : t);
    showToast('Task updated ✓');
  } else {
    tasks.unshift({ id: uid(), ...payload, completed: false, created: Date.now() });
    showToast('Task added ✓');
  }

  saveData();
  closeModal(modalOverlay);
  render();
}

function clearFieldError() {
  taskTitleInput.classList.remove('error');
  titleError.classList.remove('visible');
}

/* ============================================================
   DELETE MODAL
   ============================================================ */
function openDeleteModal(id) {
  deletingId = id;
  openModal(deleteOverlay);
}

function confirmDelete() {
  if (!deletingId) return;
  tasks = tasks.filter(t => t.id !== deletingId);
  deletingId = null;
  saveData();
  closeModal(deleteOverlay);
  showToast('Task deleted');
  render();
}

/* ============================================================
   TOGGLE COMPLETE
   ============================================================ */
function toggleComplete(id) {
  tasks = tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
  saveData();
  const task = tasks.find(t => t.id === id);
  showToast(task.completed ? 'Marked complete ✓' : 'Marked incomplete');
  render();
}

/* ============================================================
   MODAL HELPERS
   ============================================================ */
function openModal(el)  { el.classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeModal(el) { el.classList.remove('open'); document.body.style.overflow = ''; }

/* ============================================================
   SIDEBAR
   ============================================================ */
function openSidebar()  {
  sidebar.classList.add('open');
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  sidebar.classList.remove('open');
  overlay.classList.remove('active');
  document.body.style.overflow = '';
}

/* ============================================================
   DARK MODE
   ============================================================ */
function loadTheme() {
  const saved = localStorage.getItem('taskflow_theme') || 'light';
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('taskflow_theme', theme);
  if (theme === 'dark') {
    themeIcon.textContent = '☀';
    themeLabel.textContent = 'Light Mode';
  } else {
    themeIcon.textContent = '☽';
    themeLabel.textContent = 'Dark Mode';
  }
}

/* ============================================================
   EVENT LISTENERS
   ============================================================ */
// Task list delegation (toggle / edit / delete)
taskList.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const card = btn.closest('.task-card');
  if (!card) return;
  const id = card.dataset.id;

  switch (btn.dataset.action) {
    case 'toggle': toggleComplete(id); break;
    case 'edit':   openEditModal(id);  break;
    case 'delete': openDeleteModal(id); break;
  }
});

// Add task buttons
document.getElementById('openModalBtn').addEventListener('click', openAddModal);
document.getElementById('openModalBtn2').addEventListener('click', openAddModal);

// Save task
saveTaskBtn.addEventListener('click', saveTask);
taskTitleInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveTask(); });

// Cancel / close modal
document.getElementById('closeModalBtn').addEventListener('click', () => closeModal(modalOverlay));
document.getElementById('cancelModalBtn').addEventListener('click', () => closeModal(modalOverlay));
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(modalOverlay); });

// Clear error on type
taskTitleInput.addEventListener('input', clearFieldError);

// Delete modal
document.getElementById('closeDeleteBtn').addEventListener('click', () => closeModal(deleteOverlay));
document.getElementById('cancelDeleteBtn').addEventListener('click', () => closeModal(deleteOverlay));
confirmDelBtn.addEventListener('click', confirmDelete);
deleteOverlay.addEventListener('click', e => { if (e.target === deleteOverlay) closeModal(deleteOverlay); });

// Keyboard: ESC closes modals
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (modalOverlay.classList.contains('open')) closeModal(modalOverlay);
    if (deleteOverlay.classList.contains('open')) closeModal(deleteOverlay);
    if (sidebar.classList.contains('open')) closeSidebar();
  }
});

// Sidebar
hamburger.addEventListener('click', openSidebar);
sidebarClose.addEventListener('click', closeSidebar);
overlay.addEventListener('click', closeSidebar);

// Nav filters
document.querySelectorAll('.nav-item[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    filterTitle.textContent = FILTER_LABELS[currentFilter] || 'Tasks';
    if (window.innerWidth < 768) closeSidebar();
    render();
  });
});

// Search
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  searchClear.classList.toggle('visible', searchQuery.length > 0);
  render();
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  searchClear.classList.remove('visible');
  searchInput.focus();
  render();
});

// Sort
sortSelect.addEventListener('change', () => {
  sortMode = sortSelect.value;
  render();
});

// Theme
themeToggle.addEventListener('click', toggleTheme);

/* ============================================================
   INIT
   ============================================================ */
loadData();
loadTheme();
render();
