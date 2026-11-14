/**
 * Doorbell Loop — Autonomous Agentic AI Code-Review Engine
 * Frontend State Machine & Loop Verification Simulator
 */

// Storage key for persisting items
const STORAGE_KEY = 'doorbell_loop_inventory_items';

// Sample dataset reflecting test_inventory.py
// The last item is purposefully expired to demonstrate the loop bound bug
const DEFAULT_SAMPLES = [
  { id: '1', name: 'Organic Bananas', category: 'Produce', expiryDate: '2027-01-01' },
  { id: '2', name: 'Fresh Milk', category: 'Dairy', expiryDate: '2026-11-20' },
  { id: '3', name: 'Brown Eggs', category: 'Dairy', expiryDate: '2026-12-05' },
  { id: '4', name: 'Artisan Sourdough', category: 'Bakery', expiryDate: '2023-12-01' },
  { id: '5', name: 'Red Apples (Expired)', category: 'Produce', expiryDate: '2023-01-01' },
  { id: '6', name: 'Orange Juice (Last Item in Queue)', category: 'Beverages', expiryDate: '2023-06-01' }
];

// Application State
let inventory = [];
let todayReference = getFormattedTodayDate();
let currentLoopMode = 'clean'; // 'clean' or 'buggy'
let lastSkippedItemId = null; // ID of item skipped by buggy loop

/**
 * Returns current date formatted as YYYY-MM-DD
 */
function getFormattedTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Baseline Clean Algorithm (master branch)
 * for i in range(len(items)):
 */
function removeExpiredItemsClean(items, today) {
  const result = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.expiryDate > today) {
      result.push(item);
    }
  }
  return { updatedItems: result, skippedItem: null };
}

/**
 * Planted Bug Algorithm (fix-attempt branch)
 * for i in range(len(items) - 1):
 */
function removeExpiredItemsBuggy(items, today) {
  if (items.length === 0) {
    return { updatedItems: [], skippedItem: null };
  }

  const result = [];
  for (let i = 0; i < items.length - 1; i++) {
    const item = items[i];
    if (item.expiryDate > today) {
      result.push(item);
    }
  }

  // Last element is omitted by loop bound!
  const lastItem = items[items.length - 1];
  const isLastItemExpired = lastItem.expiryDate <= today;

  if (isLastItemExpired) {
    result.push(lastItem); // Silently escapes purging
    return { updatedItems: result, skippedItem: lastItem };
  }

  return { updatedItems: result, skippedItem: null };
}

/**
 * Calculate item status relative to reference date
 */
function getItemStatus(expiryDate, today) {
  if (expiryDate <= today) {
    return {
      status: 'expired',
      label: 'EXPIRED',
      badgeClass: 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
    };
  }

  const expDateObj = new Date(expiryDate);
  const todayDateObj = new Date(today);
  const diffTime = expDateObj - todayDateObj;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 7) {
    return {
      status: 'warning',
      label: `EXPIRING (${diffDays}d)`,
      badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
    };
  }

  return {
    status: 'valid',
    label: `ACTIVE (${diffDays}d)`,
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
  };
}

/**
 * Persistence helpers
 */
function saveInventory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
}

function loadInventory() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      inventory = JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse localStorage, resetting to defaults.', e);
      inventory = [...DEFAULT_SAMPLES];
    }
  } else {
    inventory = [...DEFAULT_SAMPLES];
  }
}

/**
 * Metric update
 */
function updateMetrics() {
  const total = inventory.length;
  let validCount = 0;
  let warningCount = 0;
  let expiredCount = 0;

  inventory.forEach(item => {
    const { status } = getItemStatus(item.expiryDate, todayReference);
    if (status === 'expired') {
      expiredCount++;
    } else {
      validCount++;
      if (status === 'warning') warningCount++;
    }
  });

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-valid').textContent = validCount;
  document.getElementById('stat-warning').textContent = warningCount;
  document.getElementById('stat-expired').textContent = expiredCount;
}

/**
 * Render Table UI
 */
function renderTable() {
  const tbody = document.getElementById('inventory-tbody');
  const emptyState = document.getElementById('empty-state');
  const filteredCountLabel = document.getElementById('filtered-count');
  const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
  const filterStatus = document.getElementById('filter-status').value;

  tbody.innerHTML = '';

  const filteredItems = inventory.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery) ||
                          item.category.toLowerCase().includes(searchQuery);
    if (!matchesSearch) return false;

    const { status } = getItemStatus(item.expiryDate, todayReference);
    if (filterStatus === 'all') return true;
    if (filterStatus === 'valid' && (status === 'valid' || status === 'warning')) return true;
    if (filterStatus === 'warning' && status === 'warning') return true;
    if (filterStatus === 'expired' && status === 'expired') return true;
    return false;
  });

  if (filteredItems.length === 0) {
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');

    filteredItems.forEach((item, index) => {
      const { label, badgeClass } = getItemStatus(item.expiryDate, todayReference);
      const isSkippedByBug = item.id === lastSkippedItemId;
      const isLastItem = index === filteredItems.length - 1;

      const row = document.createElement('tr');
      row.className = `hover:bg-white/[0.02] border-b border-white/[0.04] transition-colors ${isSkippedByBug ? 'row-skipped-by-bug' : ''}`;

      const skippedBadgeHtml = isSkippedByBug 
        ? `<span class="inline-flex items-center gap-1 ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
             <i data-lucide="alert-octagon" class="w-3 h-3"></i> SKIPPED BY len(items)-1
           </span>`
        : '';

      const lastQueueTag = isLastItem 
        ? `<span class="text-[10px] font-mono text-slate-500 ml-1.5">[LAST_INDEX]</span>` 
        : '';

      row.innerHTML = `
        <td class="py-2.5 px-4 font-mono">
          <div class="flex items-center">
            <span class="text-slate-200 font-medium">${escapeHtml(item.name)}</span>
            ${lastQueueTag}
            ${skippedBadgeHtml}
          </div>
          <span class="text-[10px] text-slate-500">idx: ${index} // id: ${item.id}</span>
        </td>
        <td class="py-2.5 px-4">
          <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.04] text-slate-300 border border-white/[0.06]">
            ${escapeHtml(item.category || 'General')}
          </span>
        </td>
        <td class="py-2.5 px-4 font-mono text-slate-400">
          ${item.expiryDate}
        </td>
        <td class="py-2.5 px-4">
          <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${badgeClass}">
            ${label}
          </span>
        </td>
        <td class="py-2.5 px-4 text-right">
          <button onclick="handleDeleteItem('${item.id}')" 
                  class="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors" 
                  title="Remove Item">
            <i data-lucide="trash" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      `;
      tbody.appendChild(row);
    });
  }

  filteredCountLabel.textContent = `QUEUE: ${filteredItems.length} of ${inventory.length}`;
  updateMetrics();

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/**
 * String sanitizer
 */
function escapeHtml(str) {
  return str.replace(/[&<>"']/g, match => {
    const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return escapeMap[match];
  });
}

/**
 * Add Item handler
 */
function handleAddItem(event) {
  event.preventDefault();

  const nameInput = document.getElementById('item-name');
  const expiryInput = document.getElementById('item-expiry');
  const categoryInput = document.getElementById('item-category');

  const name = nameInput.value.trim();
  const expiryDate = expiryInput.value;
  const category = categoryInput.value;

  if (!name || !expiryDate) {
    showToast('Name and expiry date are required.', 'error');
    return;
  }

  const newItem = {
    id: Date.now().toString(),
    name,
    category,
    expiryDate
  };

  inventory.push(newItem);
  saveInventory();
  renderTable();

  nameInput.value = '';
  expiryInput.value = '';
  nameInput.focus();

  showToast(`Enqueued "${name}"`, 'success');
}

/**
 * Delete Item handler
 */
function handleDeleteItem(id) {
  const index = inventory.findIndex(item => item.id === id);
  if (index !== -1) {
    const [deleted] = inventory.splice(index, 1);
    if (lastSkippedItemId === id) lastSkippedItemId = null;
    saveInventory();
    renderTable();
    showToast(`Deleted "${deleted.name}"`, 'info');
  }
}

/**
 * Purge Expired handler
 */
function handleRemoveExpired() {
  const initialCount = inventory.length;

  if (currentLoopMode === 'clean') {
    const { updatedItems } = removeExpiredItemsClean(inventory, todayReference);
    inventory = updatedItems;
    lastSkippedItemId = null;
    const removedCount = initialCount - inventory.length;
    saveInventory();
    renderTable();

    if (removedCount > 0) {
      showToast(`Clean Loop: Purged ${removedCount} expired item(s).`, 'success');
    } else {
      showToast('Queue clean: No expired items found.', 'info');
    }
  } else {
    const { updatedItems, skippedItem } = removeExpiredItemsBuggy(inventory, todayReference);
    inventory = updatedItems;
    const removedCount = initialCount - inventory.length;
    lastSkippedItemId = skippedItem ? skippedItem.id : null;
    saveInventory();
    renderTable();

    if (skippedItem) {
      showToast(`⚠️ Off-by-one bug triggered! "${skippedItem.name}" (last item) silently retained due to len(items)-1.`, 'error');
    } else if (removedCount > 0) {
      showToast(`Buggy Loop executed: Purged ${removedCount} items.`, 'warning');
    } else {
      showToast('Buggy Loop: No items purged.', 'info');
    }
  }
}

/**
 * Loop Mode Switcher
 */
function setLoopMode(mode) {
  currentLoopMode = mode;
  lastSkippedItemId = null;

  const btnClean = document.getElementById('btn-mode-clean');
  const btnBuggy = document.getElementById('btn-mode-buggy');
  const activeAlgorithmLabel = document.getElementById('active-algorithm-label');

  if (mode === 'clean') {
    btnClean.className = 'px-3 py-1.5 rounded-lg font-mono text-xs font-semibold flex items-center gap-1.5 transition-all bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    btnBuggy.className = 'px-3 py-1.5 rounded-lg font-mono text-xs font-semibold flex items-center gap-1.5 transition-all text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]';
    activeAlgorithmLabel.textContent = 'remove_expired_items_clean() [master]';
    showToast('Mode: Clean Baseline [master]', 'success');
  } else {
    btnClean.className = 'px-3 py-1.5 rounded-lg font-mono text-xs font-semibold flex items-center gap-1.5 transition-all text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]';
    btnBuggy.className = 'px-3 py-1.5 rounded-lg font-mono text-xs font-semibold flex items-center gap-1.5 transition-all bg-rose-500/20 text-rose-300 border border-rose-500/30';
    activeAlgorithmLabel.textContent = 'remove_expired_items_buggy() [fix-attempt]';
    showToast('Mode: Planted Off-by-One Bug [fix-attempt]', 'error');
  }

  renderTable();
}

/**
 * Autonomous Doorbell Review Loop Simulation
 */
let isSimulating = false;
async function runDoorbellLoopSimulation() {
  if (isSimulating) return;
  isSimulating = true;

  const btnSimulate = document.getElementById('btn-simulate-loop');
  const consoleText = document.getElementById('loop-console-text');

  btnSimulate.disabled = true;
  btnSimulate.classList.add('opacity-50', 'cursor-not-allowed');

  const steps = [
    {
      id: 'step-node-1',
      msg: '[STAGE 01] [DOORBELL_EVENT] PR #1 opened: fix-attempt -> master. Event dispatched.'
    },
    {
      id: 'step-node-2',
      msg: '[STAGE 02] [GITHUB_ACTIONS] Workflow .github/workflows/opencode.yml triggered on ubuntu-latest runner.'
    },
    {
      id: 'step-node-3',
      msg: '[STAGE 03] [OPENCODE_AGENT] AST parser analyzing loop bound in remove_expired_items(items, today)...'
    },
    {
      id: 'step-node-4',
      msg: '[STAGE 04] [VERIFICATION_FLAGGED] Detected range(len(items) - 1)! Off-by-one boundary bug blocked from master.'
    }
  ];

  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById(`step-node-${i}`);
    el.classList.remove('step-active', 'step-completed');
  }

  for (let i = 0; i < steps.length; i++) {
    const currentStep = document.getElementById(steps[i].id);
    currentStep.classList.add('step-active');
    consoleText.innerHTML = `<span class="text-indigo-400 animate-pulse">&gt;&gt;</span> ${steps[i].msg}`;

    await new Promise(resolve => setTimeout(resolve, 1100));

    currentStep.classList.remove('step-active');
    currentStep.classList.add('step-completed');
  }

  consoleText.innerHTML = '<span class="text-emerald-400 font-bold">&gt;&gt; [VERIFIED]</span> Autonomous agent review loop completed successfully. Planted bug intercepted.';
  showToast('Autonomous Review Loop Verified!', 'success');

  btnSimulate.disabled = false;
  btnSimulate.classList.remove('opacity-50', 'cursor-not-allowed');
  isSimulating = false;
}

/**
 * Load Samples handler
 */
function handleLoadSamples() {
  inventory = [...DEFAULT_SAMPLES];
  lastSkippedItemId = null;
  saveInventory();
  renderTable();
  showToast('Loaded benchmark unit test queue.', 'info');
}

/**
 * Toast Notifications (Modern Dark HUD Style)
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');

  const borderStyles = {
    success: 'border-emerald-500/40 text-emerald-200 bg-[#0d171e]',
    error: 'border-rose-500/40 text-rose-200 bg-[#1e0e12]',
    warning: 'border-amber-500/40 text-amber-200 bg-[#1e170d]',
    info: 'border-white/[0.1] text-slate-200 bg-[#0d131f]'
  }[type] || 'border-white/[0.1] text-slate-200 bg-[#0d131f]';

  const iconName = {
    success: 'check-circle-2',
    error: 'alert-triangle',
    warning: 'alert-circle',
    info: 'terminal'
  }[type] || 'terminal';

  toast.className = `toast flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border font-mono text-xs shadow-2xl backdrop-blur-md ${borderStyles}`;
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 flex-shrink-0"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  if (window.lucide) {
    window.lucide.createIcons();
  }

  setTimeout(() => {
    toast.classList.add('hiding');
    setTimeout(() => {
      toast.remove();
    }, 180);
  }, 3200);
}

/**
 * Initialization
 */
document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('reference-date');
  const btnSetToday = document.getElementById('btn-set-today');
  const addItemForm = document.getElementById('add-item-form');
  const btnRemoveExpired = document.getElementById('btn-remove-expired');
  const btnLoadSample = document.getElementById('btn-load-sample');
  const searchInput = document.getElementById('search-input');
  const filterStatus = document.getElementById('filter-status');
  const btnModeClean = document.getElementById('btn-mode-clean');
  const btnModeBuggy = document.getElementById('btn-mode-buggy');
  const btnSimulateLoop = document.getElementById('btn-simulate-loop');

  dateInput.value = todayReference;

  dateInput.addEventListener('change', (e) => {
    todayReference = e.target.value || getFormattedTodayDate();
    renderTable();
    showToast(`Comparison date: ${todayReference}`, 'info');
  });

  btnSetToday.addEventListener('click', () => {
    todayReference = getFormattedTodayDate();
    dateInput.value = todayReference;
    renderTable();
    showToast(`Date reset to today (${todayReference})`, 'info');
  });

  addItemForm.addEventListener('submit', handleAddItem);
  btnRemoveExpired.addEventListener('click', handleRemoveExpired);
  btnLoadSample.addEventListener('click', handleLoadSamples);
  searchInput.addEventListener('input', renderTable);
  filterStatus.addEventListener('change', renderTable);

  btnModeClean.addEventListener('click', () => setLoopMode('clean'));
  btnModeBuggy.addEventListener('click', () => setLoopMode('buggy'));
  btnSimulateLoop.addEventListener('click', runDoorbellLoopSimulation);

  loadInventory();
  renderTable();

  window.handleDeleteItem = handleDeleteItem;
});
