/**
 * Doorbell Loop Inventory Management - Frontend Logic
 * Replicates and visualizes the remove_expired_items(items, today) logic from inventory.py
 */

// Storage key for persisting items
const STORAGE_KEY = 'doorbell_loop_inventory_items';

// Default sample data inspired by test_inventory.py
const DEFAULT_SAMPLES = [
  { id: '1', name: 'Organic Bananas', category: 'Produce', expiryDate: '2027-01-01' },
  { id: '2', name: 'Fresh Milk', category: 'Dairy', expiryDate: '2026-11-20' },
  { id: '3', name: 'Brown Eggs', category: 'Dairy', expiryDate: '2026-12-05' },
  { id: '4', name: 'Artisan Sourdough', category: 'Bakery', expiryDate: '2023-12-01' },
  { id: '5', name: 'Red Apples', category: 'Produce', expiryDate: '2023-01-01' },
  { id: '6', name: 'Orange Juice', category: 'Beverages', expiryDate: '2023-06-01' }
];

// Application State
let inventory = [];
let todayReference = getFormattedTodayDate();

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
 * Core Algorithm - Mirroring inventory.py:
 * def remove_expired_items(items, today):
 *     result = []
 *     for i in range(len(items)):
 *         name, expiry_date = items[i]
 *         if expiry_date > today:
 *             result.append((name, expiry_date))
 *     return result
 */
function removeExpiredItems(items, today) {
  return items.filter(item => item.expiryDate > today);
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

    filteredItems.forEach(item => {
      const { label, badgeClass } = getItemStatus(item.expiryDate, todayReference);

      const row = document.createElement('tr');
      row.className = 'hover:bg-slate-50/70 border-b border-slate-100 transition-colors';
      row.innerHTML = `
        <td class="py-3 px-4">
          <div class="font-semibold text-slate-800">${escapeHtml(item.name)}</div>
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

  inventory.unshift(newItem);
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
    saveInventory();
    renderTable();
    showToast(`Removed "${deleted.name}".`, 'info');
  }
}

/**
 * Purge expired items using the exact logic from inventory.py
 */
function handleRemoveExpired() {
  const initialCount = inventory.length;
  // Apply removeExpiredItems algorithm
  inventory = removeExpiredItems(inventory, todayReference);
  const removedCount = initialCount - inventory.length;

  saveInventory();
  renderTable();

  if (removedCount > 0) {
    showToast(`Successfully removed ${removedCount} expired item(s).`, 'success');
  } else {
    showToast('No expired items found for the selected comparison date.', 'info');
  }
}

/**
 * Reset items to default samples
 */
function handleLoadSamples() {
  inventory = [...DEFAULT_SAMPLES];
  saveInventory();
  renderTable();
  showToast('Loaded unit test sample items.', 'info');
}

/**
 * Clear all items
 */
function handleClearAll() {
  if (inventory.length === 0) return;
  if (confirm('Are you sure you want to clear all inventory items?')) {
    inventory = [];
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
    info: 'bg-slate-900 text-white shadow-slate-300'
  }[type] || 'bg-slate-900 text-white shadow-slate-300';

  const iconName = {
    success: 'check-circle-2',
    error: 'alert-circle',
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
  }, 3200);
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

  // Initial load & render
  loadInventory();
  renderTable();

  // Expose delete handler to window scope for onclick bindings
  window.handleDeleteItem = handleDeleteItem;
});
