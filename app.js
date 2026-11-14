/**
 * Doorbell Loop Inventory Management - Frontend Logic
 * Replicates and visualizes:
 * 1. The Event-Driven "Doorbell Review Loop" (CI/CD Action)
 * 2. The Algorithmic Loop Boundary Simulation (Clean vs Off-by-One Planted Bug)
 */

// Storage key for persisting items
const STORAGE_KEY = 'doorbell_loop_inventory_items';

// Default sample data inspired by test_inventory.py
// Notice the last item ("Orange Juice" or "Red Apples") is expired to clearly demonstrate the loop bug!
const DEFAULT_SAMPLES = [
  { id: '1', name: 'Organic Bananas', category: 'Produce', expiryDate: '2027-01-01' },
  { id: '2', name: 'Fresh Milk', category: 'Dairy', expiryDate: '2026-11-20' },
  { id: '3', name: 'Brown Eggs', category: 'Dairy', expiryDate: '2026-12-05' },
  { id: '4', name: 'Artisan Sourdough', category: 'Bakery', expiryDate: '2023-12-01' },
  { id: '5', name: 'Red Apples (Expired)', category: 'Produce', expiryDate: '2023-01-01' },
  { id: '6', name: 'Orange Juice (Last Item)', category: 'Beverages', expiryDate: '2023-06-01' }
];

// Application State
let inventory = [];
let todayReference = getFormattedTodayDate();
let currentLoopMode = 'clean'; // 'clean' or 'buggy'
let lastSkippedItemId = null; // Stores ID of item skipped by buggy loop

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
 * 1. Clean Loop Algorithm - Mirroring master branch inventory.py:
 * def remove_expired_items(items, today):
 *     result = []
 *     for i in range(len(items)):
 *         name, expiry_date = items[i]
 *         if expiry_date > today:
 *             result.append((name, expiry_date))
 *     return result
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
 * 2. Buggy Loop Algorithm - Mirroring fix-attempt branch inventory.py:
 * def remove_expired_items(items, today):
 *     result = []
 *     # BUG: Stops at len(items) - 1, skipping the last element
 *     for i in range(len(items) - 1):
 *         name, expiry_date = items[i]
 *         if expiry_date > today:
 *             result.append((name, expiry_date))
 *     return result
 */
function removeExpiredItemsBuggy(items, today) {
  if (items.length === 0) {
    return { updatedItems: [], skippedItem: null };
  }

  const result = [];
  // Loop iterates len(items) - 1 times
  for (let i = 0; i < items.length - 1; i++) {
    const item = items[i];
    if (item.expiryDate > today) {
      result.push(item);
    }
  }

  // The last item is never checked by the loop!
  // In real Python execution, whatever was not filtered remains in memory or is dropped.
  // Here we show that the last item is silently preserved even if expired.
  const lastItem = items[items.length - 1];
  const isLastItemExpired = lastItem.expiryDate <= today;

  if (isLastItemExpired) {
    result.push(lastItem); // Silently escapes deletion!
    return { updatedItems: result, skippedItem: lastItem };
  }

  return { updatedItems: result, skippedItem: null };
}

/**
 * Calculate item status and days difference relative to today reference
 */
function getItemStatus(expiryDate, today) {
  if (expiryDate <= today) {
    return {
      status: 'expired',
      label: 'Expired',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }

  const expDateObj = new Date(expiryDate);
  const todayDateObj = new Date(today);
  const diffTime = expDateObj - todayDateObj;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 7) {
    return {
      status: 'warning',
      label: `Expiring in ${diffDays}d`,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 badge-warning-pulse'
    };
  }

  return {
    status: 'valid',
    label: `Active (${diffDays}d left)`,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };
}

/**
 * Save current state to localStorage
 */
function saveInventory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
}

/**
 * Load inventory from localStorage or fallback to default sample dataset
 */
function loadInventory() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      inventory = JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse saved inventory, loading defaults.', e);
      inventory = [...DEFAULT_SAMPLES];
    }
  } else {
    inventory = [...DEFAULT_SAMPLES];
  }
}

/**
 * Update summary metric counters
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
      if (status === 'warning') {
        warningCount++;
      }
    }
  });

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-valid').textContent = validCount;
  document.getElementById('stat-warning').textContent = warningCount;
  document.getElementById('stat-expired').textContent = expiredCount;
}

/**
 * Render items in table based on current filters and search query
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

      const row = document.createElement('tr');
      row.className = `hover:bg-slate-50/70 border-b border-slate-100 transition-colors ${isSkippedByBug ? 'row-skipped-by-bug' : ''}`;
      
      const skippedBadgeHtml = isSkippedByBug 
        ? `<span class="inline-flex items-center gap-1 ml-2 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
             <i data-lucide="alert-octagon" class="w-3 h-3"></i> Skipped by len(items)-1
           </span>`
        : '';

      row.innerHTML = `
        <td class="py-3 px-4">
          <div class="flex items-center">
            <span class="font-semibold text-slate-800">${escapeHtml(item.name)}</span>
            ${skippedBadgeHtml}
          </div>
          ${index === filteredItems.length - 1 ? '<span class="text-[10px] text-slate-400 font-mono">(last item in list)</span>' : ''}
        </td>
        <td class="py-3 px-4">
          <span class="inline-block px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600">
            ${escapeHtml(item.category || 'General')}
          </span>
        </td>
        <td class="py-3 px-4">
          <div class="font-mono text-xs text-slate-600 flex items-center gap-1.5">
            <i data-lucide="calendar" class="w-3.5 h-3.5 text-slate-400"></i>
            <span>${item.expiryDate}</span>
          </div>
        </td>
        <td class="py-3 px-4">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeClass}">
            ${label}
          </span>
        </td>
        <td class="py-3 px-4 text-right">
          <button onclick="handleDeleteItem('${item.id}')" 
                  class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" 
                  title="Delete item">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </td>
      `;
      tbody.appendChild(row);
    });
  }

  filteredCountLabel.textContent = `Showing ${filteredItems.length} of ${inventory.length} item(s)`;
  updateMetrics();

  // Re-run Lucide icons for dynamically added elements
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/**
 * Helper to escape HTML characters in user input
 */
function escapeHtml(str) {
  return str.replace(/[&<>"']/g, match => {
    const escapeMap = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return escapeMap[match];
  });
}

/**
 * Handle addition of a new item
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
    showToast('Please enter both name and expiry date.', 'error');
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

  // Reset form
  nameInput.value = '';
  expiryInput.value = '';
  nameInput.focus();

  showToast(`Added "${name}" successfully.`, 'success');
}

/**
 * Handle deletion of a single item
 */
function handleDeleteItem(id) {
  const index = inventory.findIndex(item => item.id === id);
  if (index !== -1) {
    const [deleted] = inventory.splice(index, 1);
    if (lastSkippedItemId === id) {
      lastSkippedItemId = null;
    }
    saveInventory();
    renderTable();
    showToast(`Removed "${deleted.name}".`, 'info');
  }
}

/**
 * Purge expired items using either Clean or Buggy mode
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
      showToast(`Clean Loop: Successfully removed ${removedCount} expired item(s).`, 'success');
    } else {
      showToast('No expired items found to remove.', 'info');
    }
  } else {
    // Buggy Loop Mode: len(items) - 1
    const { updatedItems, skippedItem } = removeExpiredItemsBuggy(inventory, todayReference);
    inventory = updatedItems;
    const removedCount = initialCount - inventory.length;
    lastSkippedItemId = skippedItem ? skippedItem.id : null;
    saveInventory();
    renderTable();

    if (skippedItem) {
      showToast(`⚠️ Bug Triggered! Last item "${skippedItem.name}" was skipped and NOT removed due to len(items)-1 loop bound!`, 'error');
    } else if (removedCount > 0) {
      showToast(`Buggy Loop executed: Removed ${removedCount} items. (Last item was not expired).`, 'warning');
    } else {
      showToast('Buggy Loop: No items removed.', 'info');
    }
  }
}

/**
 * Switch Loop Mode (Clean vs Buggy)
 */
function setLoopMode(mode) {
  currentLoopMode = mode;
  lastSkippedItemId = null;

  const btnClean = document.getElementById('btn-mode-clean');
  const btnBuggy = document.getElementById('btn-mode-buggy');
  const alertBanner = document.getElementById('mode-alert-banner');
  const alertText = document.getElementById('mode-alert-text');
  const activeAlgorithmLabel = document.getElementById('active-algorithm-label');

  if (mode === 'clean') {
    btnClean.className = 'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all bg-emerald-600 text-white shadow-sm';
    btnBuggy.className = 'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all text-slate-300 hover:text-white hover:bg-slate-700/60';
    
    alertBanner.className = 'mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between';
    alertText.innerHTML = '<strong>Clean Mode Active:</strong> Iterating through all <code>range(len(items))</code>. Expired items are properly purged.';
    activeAlgorithmLabel.textContent = 'remove_expired_items_clean() [master]';
    
    showToast('Switched to Clean Loop Mode (master branch)', 'success');
  } else {
    btnClean.className = 'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all text-slate-300 hover:text-white hover:bg-slate-700/60';
    btnBuggy.className = 'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all bg-rose-600 text-white shadow-sm';
    
    alertBanner.className = 'mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between';
    alertText.innerHTML = '<strong>Planted Bug Mode Active:</strong> Iterating through <code>range(len(items) - 1)</code>. The last item in the list will be skipped!';
    activeAlgorithmLabel.textContent = 'remove_expired_items_buggy() [fix-attempt]';
    
    showToast('Switched to Planted Bug Mode (fix-attempt branch)', 'error');
  }

  renderTable();
}

/**
 * Interactive Simulation of the Doorbell CI/CD Review Loop
 */
let isSimulating = false;
async function runDoorbellLoopSimulation() {
  if (isSimulating) return;
  isSimulating = true;

  const btnSimulate = document.getElementById('btn-simulate-loop');
  const consoleBox = document.getElementById('loop-console');
  const consoleText = document.getElementById('loop-console-text');

  consoleBox.classList.remove('hidden');
  btnSimulate.disabled = true;
  btnSimulate.classList.add('opacity-50', 'cursor-not-allowed');

  const steps = [
    {
      id: 'step-node-1',
      msg: '🔔 [EVENT] Pull Request opened from branch "fix-attempt" into "master"...'
    },
    {
      id: 'step-node-2',
      msg: '⚙️ [ACTION] GitHub Actions event triggered! Running .github/workflows/opencode.yml...'
    },
    {
      id: 'step-node-3',
      msg: '🤖 [AI REVIEW] Opencode agent analyzing PR diff on inventory.py...'
    },
    {
      id: 'step-node-4',
      msg: '🎯 [BUG CAUGHT] Opencode flags line 11: "for i in range(len(items) - 1)" off-by-one boundary bug!'
    }
  ];

  // Reset steps
  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById(`step-node-${i}`);
    el.classList.remove('step-active', 'step-completed');
  }

  for (let i = 0; i < steps.length; i++) {
    const currentStep = document.getElementById(steps[i].id);
    currentStep.classList.add('step-active');
    consoleText.textContent = steps[i].msg;

    await new Promise(resolve => setTimeout(resolve, 1200));

    currentStep.classList.remove('step-active');
    currentStep.classList.add('step-completed');
  }

  consoleText.textContent = '✅ [LOOP COMPLETE] Event-driven review verified! Bug prevented before merging into master.';
  showToast('Doorbell Loop Simulation Complete!', 'success');

  btnSimulate.disabled = false;
  btnSimulate.classList.remove('opacity-50', 'cursor-not-allowed');
  isSimulating = false;
}

/**
 * Reset items to default samples
 */
function handleLoadSamples() {
  inventory = [...DEFAULT_SAMPLES];
  lastSkippedItemId = null;
  saveInventory();
  renderTable();
  showToast('Loaded unit test sample items (last item is expired to test loop bug).', 'info');
}

/**
 * Clear all items
 */
function handleClearAll() {
  if (inventory.length === 0) return;
  if (confirm('Are you sure you want to clear all inventory items?')) {
    inventory = [];
    lastSkippedItemId = null;
    saveInventory();
    renderTable();
    showToast('All items cleared.', 'info');
  }
}

/**
 * Display toast notification
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');

  const colorStyles = {
    success: 'bg-emerald-600 text-white shadow-emerald-200',
    error: 'bg-rose-600 text-white shadow-rose-200',
    warning: 'bg-amber-600 text-white shadow-amber-200',
    info: 'bg-slate-900 text-white shadow-slate-300'
  }[type] || 'bg-slate-900 text-white shadow-slate-300';

  const iconName = {
    success: 'check-circle-2',
    error: 'alert-triangle',
    warning: 'alert-circle',
    info: 'info'
  }[type] || 'info';

  toast.className = `toast flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${colorStyles}`;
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
    }, 200);
  }, 3500);
}

/**
 * Application Initialization
 */
document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('reference-date');
  const btnSetToday = document.getElementById('btn-set-today');
  const addItemForm = document.getElementById('add-item-form');
  const btnRemoveExpired = document.getElementById('btn-remove-expired');
  const btnLoadSample = document.getElementById('btn-load-sample');
  const btnClearAll = document.getElementById('btn-clear-all');
  const searchInput = document.getElementById('search-input');
  const filterStatus = document.getElementById('filter-status');
  const btnModeClean = document.getElementById('btn-mode-clean');
  const btnModeBuggy = document.getElementById('btn-mode-buggy');
  const btnSimulateLoop = document.getElementById('btn-simulate-loop');

  // Initialize reference date
  dateInput.value = todayReference;

  dateInput.addEventListener('change', (e) => {
    todayReference = e.target.value || getFormattedTodayDate();
    renderTable();
    showToast(`Comparison date updated to ${todayReference}`, 'info');
  });

  btnSetToday.addEventListener('click', () => {
    todayReference = getFormattedTodayDate();
    dateInput.value = todayReference;
    renderTable();
    showToast(`Reset comparison date to today (${todayReference})`, 'info');
  });

  // Attach event listeners
  addItemForm.addEventListener('submit', handleAddItem);
  btnRemoveExpired.addEventListener('click', handleRemoveExpired);
  btnLoadSample.addEventListener('click', handleLoadSamples);
  btnClearAll.addEventListener('click', handleClearAll);
  searchInput.addEventListener('input', renderTable);
  filterStatus.addEventListener('change', renderTable);

  btnModeClean.addEventListener('click', () => setLoopMode('clean'));
  btnModeBuggy.addEventListener('click', () => setLoopMode('buggy'));
  btnSimulateLoop.addEventListener('click', runDoorbellLoopSimulation);

  // Initial load & render
  loadInventory();
  renderTable();

  // Expose delete handler to window scope for onclick bindings
  window.handleDeleteItem = handleDeleteItem;
});
