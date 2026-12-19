(() => {
  'use strict';

  const STORAGE_KEYS = {
    BUDGETS: 'rupeeflow_budgets_v1',
    EXPENSES: 'rupeeflow_expenses_v1',
  };

  const CATEGORY_META = {
    Food: { color: '#ea580c', bg: '#fff7ed', icon: '🍽️' },
    Transportation: { color: '#0284c7', bg: '#f0f9ff', icon: '🚌' },
    Shopping: { color: '#9333ea', bg: '#faf5ff', icon: '🛍️' },
    Education: { color: '#2563eb', bg: '#eff6ff', icon: '📚' },
    Entertainment: { color: '#db2777', bg: '#fdf2f8', icon: '🎬' },
    'Bills & Recharge': { color: '#0d9488', bg: '#f0fdfa', icon: '📱' },
    Health: { color: '#dc2626', bg: '#fef2f2', icon: '🩺' },
    Other: { color: '#475569', bg: '#f8fafc', icon: '📦' },
  };

  const MONTH_NAMES_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  const MONTH_NAMES_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // State
  let budgetsByMonth = loadJSON(STORAGE_KEYS.BUDGETS, {});
  let expenses = loadJSON(STORAGE_KEYS.EXPENSES, []);
  let activeMonth = getTodayMonthKey();
  let toastTimer = null;

  // DOM Elements
  const els = {
    monthPicker: document.getElementById('monthPicker'),
    monthLabel: document.getElementById('monthLabel'),
    prevMonthBtn: document.getElementById('prevMonthBtn'),
    nextMonthBtn: document.getElementById('nextMonthBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),

    totalBudgetDisplay: document.getElementById('totalBudgetDisplay'),
    budgetHint: document.getElementById('budgetHint'),
    editBudgetBtn: document.getElementById('editBudgetBtn'),
    budgetFormWrap: document.getElementById('budgetFormWrap'),
    budgetInput: document.getElementById('budgetInput'),
    cancelBudgetBtn: document.getElementById('cancelBudgetBtn'),

    totalSpentDisplay: document.getElementById('totalSpentDisplay'),
    expenseCountBadge: document.getElementById('expenseCountBadge'),
    spentMeta: document.getElementById('spentMeta'),

    balanceCard: document.getElementById('balanceCard'),
    remainingBalanceDisplay: document.getElementById('remainingBalanceDisplay'),
    budgetStatusPill: document.getElementById('budgetStatusPill'),
    balanceMeta: document.getElementById('balanceMeta'),

    budgetPercentDisplay: document.getElementById('budgetPercentDisplay'),
    budgetProgressBarWrap: document.getElementById('budgetProgressBarWrap'),
    budgetProgressFill: document.getElementById('budgetProgressFill'),
    percentMeta: document.getElementById('percentMeta'),

    formHeading: document.getElementById('formHeading'),
    formSubtitle: document.getElementById('formSubtitle'),
    cancelEditExpenseBtn: document.getElementById('cancelEditExpenseBtn'),
    expenseForm: document.getElementById('expenseForm'),
    editingExpenseId: document.getElementById('editingExpenseId'),
    expenseAmount: document.getElementById('expenseAmount'),
    expenseCategory: document.getElementById('expenseCategory'),
    expenseDate: document.getElementById('expenseDate'),
    expenseDescription: document.getElementById('expenseDescription'),
    submitBtnText: document.getElementById('submitBtnText'),

    amountError: document.getElementById('amountError'),
    categoryError: document.getElementById('categoryError'),
    dateError: document.getElementById('dateError'),
    descriptionError: document.getElementById('descriptionError'),

    categoryBreakdownList: document.getElementById('categoryBreakdownList'),

    historySubtitle: document.getElementById('historySubtitle'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    clearMonthBtn: document.getElementById('clearMonthBtn'),
    searchInput: document.getElementById('searchInput'),
    filterCategory: document.getElementById('filterCategory'),
    sortOrder: document.getElementById('sortOrder'),

    expenseTableBody: document.getElementById('expenseTableBody'),
    emptyState: document.getElementById('emptyState'),
    emptyStateTitle: document.getElementById('emptyStateTitle'),
    emptyStateDesc: document.getElementById('emptyStateDesc'),
    tableFooter: document.getElementById('tableFooter'),
    filteredSummary: document.getElementById('filteredSummary'),
    filteredTotal: document.getElementById('filteredTotal'),

    toast: document.getElementById('toast'),
  };

  // Initialization
  function init() {
    els.monthPicker.value = activeMonth;
    syncDefaultExpenseDate();
    bindEvents();
    renderAll();
  }

  function bindEvents() {
    els.monthPicker.addEventListener('change', (e) => {
      if (e.target.value) {
        setActiveMonth(e.target.value);
      }
    });

    els.prevMonthBtn.addEventListener('click', () => shiftMonth(-1));
    els.nextMonthBtn.addEventListener('click', () => shiftMonth(1));

    // Budget editing
    els.editBudgetBtn.addEventListener('click', openBudgetEditor);
    els.cancelBudgetBtn.addEventListener('click', closeBudgetEditor);
    els.budgetFormWrap.addEventListener('submit', handleBudgetSave);

    // Expense form
    els.expenseForm.addEventListener('submit', handleExpenseSubmit);
    els.cancelEditExpenseBtn.addEventListener('click', resetExpenseForm);

    // Clear validation error on input
    els.expenseAmount.addEventListener('input', () => (els.amountError.textContent = ''));
    els.expenseCategory.addEventListener('change', () => (els.categoryError.textContent = ''));
    els.expenseDate.addEventListener('change', () => (els.dateError.textContent = ''));
    els.expenseDescription.addEventListener('input', () => (els.descriptionError.textContent = ''));

    // Table filtering & sorting
    els.searchInput.addEventListener('input', renderTable);
    els.filterCategory.addEventListener('change', renderTable);
    els.sortOrder.addEventListener('change', renderTable);

    // Table row actions (event delegation)
    els.expenseTableBody.addEventListener('click', handleTableAction);

    // Utility buttons
    els.loadSampleBtn.addEventListener('click', handleLoadSampleData);
    els.clearMonthBtn.addEventListener('click', handleClearMonth);
    els.exportCsvBtn.addEventListener('click', handleExportCsv);
  }

  // Date & Currency Helpers
  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayMonthKey() {
    return getTodayDateString().slice(0, 7);
  }

  function formatMonthLong(monthKey) {
    const [yearStr, monthStr] = monthKey.split('-');
    const monthIndex = Number(monthStr) - 1;
    const monthName = MONTH_NAMES_LONG[monthIndex] || monthStr;
    return `${monthName} ${yearStr}`;
  }

  function formatDisplayDate(dateStr) {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts;
    const monthShort = MONTH_NAMES_SHORT[Number(month) - 1] || month;
    return `${day} ${monthShort} ${year}`;
  }

  function formatINR(amount) {
    const isNegative = amount < 0;
    const absVal = Math.abs(amount);
    const hasDecimals = Math.round(absVal * 100) % 100 !== 0;

    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(absVal);

    return `${isNegative ? '-' : ''}₹${formatted}`;
  }

  function shiftMonth(delta) {
    const [year, month] = activeMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    const nextKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setActiveMonth(nextKey);
  }

  function setActiveMonth(monthKey) {
    activeMonth = monthKey;
    els.monthPicker.value = activeMonth;
    closeBudgetEditor();
    if (!els.editingExpenseId.value) {
      syncDefaultExpenseDate();
    }
    renderAll();
  }

  function syncDefaultExpenseDate() {
    const today = getTodayDateString();
    if (today.startsWith(activeMonth)) {
      els.expenseDate.value = today;
    } else {
      els.expenseDate.value = `${activeMonth}-01`;
    }
  }

  // Storage Helpers
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveBudgets() {
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgetsByMonth));
  }

  function saveExpenses() {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  }

  // Budget Actions
  function getActiveBudget() {
    const val = Number(budgetsByMonth[activeMonth]);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }

  function openBudgetEditor() {
    const current = getActiveBudget();
    els.budgetInput.value = current > 0 ? String(current) : '';
    els.budgetFormWrap.hidden = false;
    els.editBudgetBtn.setAttribute('aria-expanded', 'true');
    els.budgetInput.focus();
    els.budgetInput.select();
  }

  function closeBudgetEditor() {
    els.budgetFormWrap.hidden = true;
    els.editBudgetBtn.setAttribute('aria-expanded', 'false');
  }

  function handleBudgetSave(e) {
    e.preventDefault();
    const rawVal = Number(els.budgetInput.value);
    if (!Number.isFinite(rawVal) || rawVal < 0) {
      showToast('Please enter a valid non-negative budget amount.');
      return;
    }

    if (rawVal === 0) {
      delete budgetsByMonth[activeMonth];
    } else {
      budgetsByMonth[activeMonth] = Math.round(rawVal * 100) / 100;
    }

    saveBudgets();
    closeBudgetEditor();
    renderSummary();
    showToast(`Budget updated for ${formatMonthLong(activeMonth)}.`);
  }

  // Expense Actions
  function handleExpenseSubmit(e) {
    e.preventDefault();

    const amount = Number(els.expenseAmount.value);
    const category = els.expenseCategory.value.trim();
    const date = els.expenseDate.value.trim();
    const description = els.expenseDescription.value.trim();

    let isValid = true;
    els.amountError.textContent = '';
    els.categoryError.textContent = '';
    els.dateError.textContent = '';
    els.descriptionError.textContent = '';

    if (!Number.isFinite(amount) || amount <= 0) {
      els.amountError.textContent = 'Enter an amount greater than ₹0.';
      isValid = false;
    }
    if (!category) {
      els.categoryError.textContent = 'Select a category.';
      isValid = false;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      els.dateError.textContent = 'Choose a valid date.';
      isValid = false;
    }
    if (!description) {
      els.descriptionError.textContent = 'Enter a short description.';
      isValid = false;
    }

    if (!isValid) return;

    const roundedAmount = Math.round(amount * 100) / 100;
    const editingId = els.editingExpenseId.value;
    const expenseMonth = date.slice(0, 7);

    if (editingId) {
      const idx = expenses.findIndex((item) => item.id === editingId);
      if (idx !== -1) {
        expenses[idx] = {
          ...expenses[idx],
          amount: roundedAmount,
          category,
          date,
          description,
        };
      }
      showToast('Expense updated.');
    } else {
      const newExpense = {
        id: generateId(),
        amount: roundedAmount,
        category,
        date,
        description,
        createdAt: Date.now(),
      };
      expenses.push(newExpense);
      showToast(`Added ${formatINR(roundedAmount)} for ${description}.`);
    }

    saveExpenses();
    resetExpenseForm();

    if (expenseMonth !== activeMonth) {
      activeMonth = expenseMonth;
      els.monthPicker.value = activeMonth;
      syncDefaultExpenseDate();
      showToast(`Switched to ${formatMonthLong(activeMonth)} to show your expense.`);
    }

    renderAll();
  }

  function resetExpenseForm() {
    els.editingExpenseId.value = '';
    els.expenseForm.reset();
    syncDefaultExpenseDate();
    els.formHeading.textContent = 'Add Daily Expense';
    els.formSubtitle.textContent = 'Log a new expense for your selected month';
    els.submitBtnText.textContent = 'Add Expense';
    els.cancelEditExpenseBtn.hidden = true;
    els.amountError.textContent = '';
    els.categoryError.textContent = '';
    els.dateError.textContent = '';
    els.descriptionError.textContent = '';
  }

  function startEditExpense(id) {
    const target = expenses.find((item) => item.id === id);
    if (!target) return;

    els.editingExpenseId.value = target.id;
    els.expenseAmount.value = String(target.amount);
    els.expenseCategory.value = target.category;
    els.expenseDate.value = target.date;
    els.expenseDescription.value = target.description;

    els.formHeading.textContent = 'Edit Expense';
    els.formSubtitle.textContent = `Updating entry from ${formatDisplayDate(target.date)}`;
    els.submitBtnText.textContent = 'Update Expense';
    els.cancelEditExpenseBtn.hidden = false;

    els.expenseAmount.focus();
    els.expenseForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function deleteExpense(id) {
    const target = expenses.find((item) => item.id === id);
    if (!target) return;

    expenses = expenses.filter((item) => item.id !== id);
    if (els.editingExpenseId.value === id) {
      resetExpenseForm();
    }
    saveExpenses();
    renderAll();
    showToast(`Deleted "${target.description}".`);
  }

  function handleTableAction(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'edit') {
      startEditExpense(id);
    } else if (action === 'delete') {
      deleteExpense(id);
    }
  }

  function handleLoadSampleData() {
    const hasMonthExpenses = getMonthExpenses().length > 0;
    if (hasMonthExpenses && !confirm(`Add sample expenses to ${formatMonthLong(activeMonth)}?`)) {
      return;
    }

    if (getActiveBudget() === 0) {
      budgetsByMonth[activeMonth] = 15000;
      saveBudgets();
    }

    const sampleRows = [
      { day: '01', category: 'Food', description: 'Lunch', amount: 100 },
      { day: '02', category: 'Transportation', description: 'Bus fare', amount: 40 },
      { day: '03', category: 'Shopping', description: 'T-shirt', amount: 500 },
      { day: '05', category: 'Bills & Recharge', description: 'Mobile recharge', amount: 299 },
      { day: '07', category: 'Education', description: 'Course notebook & pens', amount: 340 },
      { day: '09', category: 'Health', description: 'Pharmacy essentials', amount: 420 },
      { day: '11', category: 'Entertainment', description: 'Movie tickets', amount: 560 },
      { day: '13', category: 'Food', description: 'Groceries & fruits', amount: 850 },
    ];

    const baseTime = Date.now();
    sampleRows.forEach((row, index) => {
      expenses.push({
        id: generateId(),
        amount: row.amount,
        category: row.category,
        description: row.description,
        date: `${activeMonth}-${row.day}`,
        createdAt: baseTime + index,
      });
    });

    saveExpenses();
    renderAll();
    showToast(`Loaded sample expenses for ${formatMonthLong(activeMonth)}.`);
  }

  function handleClearMonth() {
    const monthItems = getMonthExpenses();
    if (monthItems.length === 0) return;
    if (!confirm(`Delete all ${monthItems.length} expenses in ${formatMonthLong(activeMonth)}?`)) {
      return;
    }

    expenses = expenses.filter((item) => !item.date.startsWith(activeMonth));
    if (els.editingExpenseId.value) {
      resetExpenseForm();
    }
    saveExpenses();
    renderAll();
    showToast(`Cleared all expenses for ${formatMonthLong(activeMonth)}.`);
  }

  function handleExportCsv() {
    const monthItems = sortExpenses(getMonthExpenses(), els.sortOrder.value);
    if (monthItems.length === 0) {
      showToast('No expenses to export for this month.');
      return;
    }

    const header = ['Date', 'Category', 'Description', 'Amount (INR)'];
    const lines = [
      header.join(','),
      ...monthItems.map((item) => [
        csvCell(formatDisplayDate(item.date)),
        csvCell(item.category),
        csvCell(item.description),
        item.amount,
      ].join(',')),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `expenses-${activeMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Exported ${monthItems.length} expenses to CSV.`);
  }

  function csvCell(value) {
    const str = String(value).replace(/"/g, '""');
    return `"${str}"`;
  }

  // Query & Sort Helpers
  function getMonthExpenses() {
    return expenses.filter((item) => item.date.startsWith(`${activeMonth}-`));
  }

  function sortExpenses(list, order) {
    return [...list].sort((a, b) => {
      if (order === 'oldest') {
        return a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0);
      }
      if (order === 'highest') {
        return b.amount - a.amount || b.date.localeCompare(a.date);
      }
      if (order === 'lowest') {
        return a.amount - b.amount || b.date.localeCompare(a.date);
      }
      // Default: newest first
      return b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  // Rendering
  function renderAll() {
    els.monthLabel.textContent = formatMonthLong(activeMonth);
    renderSummary();
    renderCategoryBreakdown();
    renderTable();
  }

  function renderSummary() {
    const monthExpenses = getMonthExpenses();
    const budget = getActiveBudget();
    const totalSpent = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
    const remaining = budget - totalSpent;
    const count = monthExpenses.length;

    // Monthly Budget Card
    els.totalBudgetDisplay.textContent = formatINR(budget);
    els.budgetHint.textContent = budget > 0
      ? `Budget set for ${formatMonthLong(activeMonth)}`
      : `Click "Edit Budget" to set a budget for ${formatMonthLong(activeMonth)}`;

    // Total Spent Card
    els.totalSpentDisplay.textContent = formatINR(totalSpent);
    els.expenseCountBadge.textContent = `${count} ${count === 1 ? 'expense' : 'expenses'}`;
    if (count === 0) {
      els.spentMeta.textContent = 'No expenses logged this month';
    } else {
      const avg = totalSpent / count;
      els.spentMeta.textContent = `Average ${formatINR(avg)} per expense`;
    }

    // Remaining Balance & Budget Used %
    els.balanceCard.classList.remove('over-budget');
    els.budgetStatusPill.className = 'status-pill';
    els.budgetPercentDisplay.className = 'percent-text';
    els.budgetProgressFill.className = 'progress-fill';

    if (budget <= 0) {
      els.remainingBalanceDisplay.textContent = totalSpent > 0 ? formatINR(-totalSpent) : '₹0';
      els.budgetStatusPill.textContent = 'No Budget';
      els.budgetStatusPill.classList.add('neutral');
      els.balanceMeta.textContent = 'Set a monthly budget to see remaining balance';

      els.budgetPercentDisplay.textContent = '0%';
      els.budgetProgressFill.style.width = '0%';
      els.budgetProgressBarWrap.setAttribute('aria-valuenow', '0');
      els.percentMeta.textContent = 'Waiting for monthly budget';
      return;
    }

    const rawPercent = (totalSpent / budget) * 100;
    const displayPercent = rawPercent >= 10 || rawPercent === 0
      ? `${Math.round(rawPercent * 10) / 10}%`
      : `${rawPercent.toFixed(1)}%`;
    const clampedBar = Math.min(rawPercent, 100);

    els.remainingBalanceDisplay.textContent = formatINR(remaining);
    els.budgetPercentDisplay.textContent = displayPercent;
    els.budgetProgressFill.style.width = `${clampedBar}%`;
    els.budgetProgressBarWrap.setAttribute('aria-valuenow', String(Math.round(clampedBar)));

    if (rawPercent >= 100) {
      els.balanceCard.classList.add('over-budget');
      els.budgetStatusPill.textContent = 'Over Budget';
      els.budgetStatusPill.classList.add('danger');
      els.balanceMeta.textContent = `Exceeded budget by ${formatINR(Math.abs(remaining))}`;

      els.budgetPercentDisplay.classList.add('danger');
      els.budgetProgressFill.classList.add('danger');
      els.percentMeta.textContent = 'Monthly budget limit reached';
    } else if (rawPercent >= 75) {
      els.budgetStatusPill.textContent = 'Near Limit';
      els.budgetStatusPill.classList.add('warning');
      els.balanceMeta.textContent = 'Approaching your monthly budget limit';

      els.budgetPercentDisplay.classList.add('warning');
      els.budgetProgressFill.classList.add('warning');
      els.percentMeta.textContent = `${formatINR(remaining)} remaining before limit`;
    } else {
      els.budgetStatusPill.textContent = 'On Track';
      els.balanceMeta.textContent = 'Available to spend this month';
      els.percentMeta.textContent = `${formatINR(remaining)} left in your budget`;
    }
  }

  function renderCategoryBreakdown() {
    const monthExpenses = getMonthExpenses();
    const container = els.categoryBreakdownList;
    container.innerHTML = '';

    if (monthExpenses.length === 0) {
      const p = document.createElement('p');
      p.className = 'empty-mini';
      p.textContent = 'Add expenses to see category distribution.';
      container.appendChild(p);
      return;
    }

    const totalSpent = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
    const totalsByCat = {};
    monthExpenses.forEach((item) => {
      totalsByCat[item.category] = (totalsByCat[item.category] || 0) + item.amount;
    });

    const sortedCats = Object.entries(totalsByCat).sort((a, b) => b[1] - a[1]);

    sortedCats.forEach(([category, amount]) => {
      const meta = CATEGORY_META[category] || CATEGORY_META.Other;
      const pct = totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;

      const itemEl = document.createElement('div');
      itemEl.className = 'breakdown-item';

      const row = document.createElement('div');
      row.className = 'breakdown-row';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'breakdown-name';

      const dot = document.createElement('span');
      dot.className = 'breakdown-dot';
      dot.style.backgroundColor = meta.color;

      const label = document.createTextNode(`${meta.icon} ${category}`);
      nameSpan.append(dot, label);

      const amountSpan = document.createElement('span');
      amountSpan.className = 'breakdown-amount';
      amountSpan.textContent = `${formatINR(amount)} (${pct}%)`;

      row.append(nameSpan, amountSpan);

      const track = document.createElement('div');
      track.className = 'breakdown-bar-track';

      const fill = document.createElement('div');
      fill.className = 'breakdown-bar-fill';
      fill.style.width = `${pct}%`;
      fill.style.backgroundColor = meta.color;

      track.appendChild(fill);
      itemEl.append(row, track);
      container.appendChild(itemEl);
    });
  }

  function renderTable() {
    const monthExpenses = getMonthExpenses();
    const searchQuery = els.searchInput.value.trim().toLowerCase();
    const selectedCategory = els.filterCategory.value;
    const sortBy = els.sortOrder.value;

    const sortLabels = {
      newest: 'Showing newest expenses first',
      oldest: 'Showing oldest expenses first',
      highest: 'Showing highest amounts first',
      lowest: 'Showing lowest amounts first',
    };
    els.historySubtitle.textContent = sortLabels[sortBy] || sortLabels.newest;
    els.clearMonthBtn.hidden = monthExpenses.length === 0;

    const filtered = monthExpenses.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch = !searchQuery ||
        item.description.toLowerCase().includes(searchQuery) ||
        item.category.toLowerCase().includes(searchQuery);
      return matchesCat && matchesSearch;
    });

    const sorted = sortExpenses(filtered, sortBy);
    els.expenseTableBody.innerHTML = '';

    if (sorted.length === 0) {
      els.emptyState.hidden = false;
      els.tableFooter.hidden = true;

      if (monthExpenses.length === 0) {
        els.emptyStateTitle.textContent = `No expenses in ${formatMonthLong(activeMonth)}`;
        els.emptyStateDesc.textContent = 'Add your first daily expense using the form on the left, or load sample data to try it out.';
      } else {
        els.emptyStateTitle.textContent = 'No matching expenses';
        els.emptyStateDesc.textContent = 'Try clearing your search text or selecting All Categories.';
      }
      return;
    }

    els.emptyState.hidden = true;
    els.tableFooter.hidden = false;

    let filteredSum = 0;

    sorted.forEach((item) => {
      filteredSum += item.amount;
      const meta = CATEGORY_META[item.category] || CATEGORY_META.Other;

      const tr = document.createElement('tr');

      // Date cell
      const dateTd = document.createElement('td');
      dateTd.className = 'date-cell';
      dateTd.textContent = formatDisplayDate(item.date);

      // Category cell
      const catTd = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = 'category-pill';
      pill.style.backgroundColor = meta.bg;
      pill.style.color = meta.color;
      pill.textContent = `${meta.icon} ${item.category}`;
      catTd.appendChild(pill);

      // Description cell
      const descTd = document.createElement('td');
      descTd.className = 'desc-cell';
      descTd.textContent = item.description;

      // Amount cell
      const amtTd = document.createElement('td');
      amtTd.className = 'amount-cell text-right';
      amtTd.textContent = formatINR(item.amount);

      // Actions cell
      const actTd = document.createElement('td');
      actTd.className = 'actions-cell text-right';

      const actWrap = document.createElement('div');
      actWrap.className = 'row-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'row-btn edit';
      editBtn.dataset.action = 'edit';
      editBtn.dataset.id = item.id;
      editBtn.title = 'Edit expense';
      editBtn.setAttribute('aria-label', `Edit ${item.description}`);
      editBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'row-btn delete';
      delBtn.dataset.action = 'delete';
      delBtn.dataset.id = item.id;
      delBtn.title = 'Delete expense';
      delBtn.setAttribute('aria-label', `Delete ${item.description}`);
      delBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';

      actWrap.append(editBtn, delBtn);
      actTd.appendChild(actWrap);

      tr.append(dateTd, catTd, descTd, amtTd, actTd);
      els.expenseTableBody.appendChild(tr);
    });

    els.filteredSummary.textContent = `Showing ${sorted.length} of ${monthExpenses.length} ${monthExpenses.length === 1 ? 'expense' : 'expenses'}`;
    els.filteredTotal.textContent = `Total: ${formatINR(filteredSum)}`;
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 3000);
  }

  init();
})();
