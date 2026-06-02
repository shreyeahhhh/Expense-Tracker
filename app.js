(function () {
  "use strict";

  var STORAGE_KEY = "expense-tracker-mvp-v1";
  var PLAN_STORAGE_KEY = "expense-tracker-plan-v1";
  var CATEGORIES = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Other"];
  var CATEGORY_META = {
    Food: { shortLabel: "FD" },
    Transport: { shortLabel: "TR" },
    Shopping: { shortLabel: "SH" },
    Bills: { shortLabel: "BL" },
    Entertainment: { shortLabel: "EN" },
    Other: { shortLabel: "OT" }
  };
  var MAX_AMOUNT_CENTS = 99999999999;
  var state = {
    expenses: [],
    plan: null,
    editingId: "",
    storageAvailable: true,
    toastTimer: null
  };

  var els = {};

  document.addEventListener("DOMContentLoaded", function () {
    cacheElements();
    initializeDates();
    state.storageAvailable = canUseLocalStorage();
    state.expenses = loadExpenses();
    state.plan = loadPlan();
    bindEvents();
    populatePlanForm();
    updateNoteCount();
    render();

    if (!state.storageAvailable) {
      showToast("Storage is unavailable. The app works, but data will not persist after refresh.");
    }
  });

  function cacheElements() {
    els.form = document.getElementById("expenseForm");
    els.expenseId = document.getElementById("expenseId");
    els.title = document.getElementById("title");
    els.amount = document.getElementById("amount");
    els.category = document.getElementById("category");
    els.date = document.getElementById("date");
    els.note = document.getElementById("note");
    els.noteCount = document.getElementById("noteCount");
    els.submitBtn = document.getElementById("submitBtn");
    els.cancelEditBtn = document.getElementById("cancelEditBtn");
    els.formTitle = document.getElementById("formTitle");
    els.expenseRows = document.getElementById("expenseRows");
    els.emptyState = document.getElementById("emptyState");
    els.expenseCount = document.getElementById("expenseCount");
    els.allTimeTotal = document.getElementById("allTimeTotal");
    els.monthTotal = document.getElementById("monthTotal");
    els.safeToSpend = document.getElementById("safeToSpend");
    els.safeToSpendCard = document.getElementById("safeToSpendCard");
    els.planIncomeTotal = document.getElementById("planIncomeTotal");
    els.planRecurringTotal = document.getElementById("planRecurringTotal");
    els.planGoalTotal = document.getElementById("planGoalTotal");
    els.currentMonthLabel = document.getElementById("currentMonthLabel");
    els.monthlyChart = document.getElementById("monthlyChart");
    els.categoryCards = document.getElementById("categoryCards");
    els.planForm = document.getElementById("planForm");
    els.planIncome = document.getElementById("planIncome");
    els.savingsGoal = document.getElementById("savingsGoal");
    els.budgetInputs = Array.prototype.slice.call(document.querySelectorAll("[data-budget-category]"));
    els.recurringForm = document.getElementById("recurringForm");
    els.recurringTitle = document.getElementById("recurringTitle");
    els.recurringAmount = document.getElementById("recurringAmount");
    els.recurringCategory = document.getElementById("recurringCategory");
    els.recurringDay = document.getElementById("recurringDay");
    els.recurringList = document.getElementById("recurringList");
    els.recurringCount = document.getElementById("recurringCount");
    els.exportCsvBtn = document.getElementById("exportCsvBtn");
    els.importCsvInput = document.getElementById("importCsvInput");
    els.filterForm = document.getElementById("filterForm");
    els.filterTitle = document.getElementById("filterTitle");
    els.filterCategory = document.getElementById("filterCategory");
    els.filterFrom = document.getElementById("filterFrom");
    els.filterTo = document.getElementById("filterTo");
    els.clearFiltersBtn = document.getElementById("clearFiltersBtn");
    els.filterWarning = document.getElementById("filterWarning");
    els.toast = document.getElementById("toast");
    els.categoryCardTemplate = document.getElementById("categoryCardTemplate");
  }

  function initializeDates() {
    var today = todayIso();
    document.getElementById("date").value = today;
    document.getElementById("date").max = today;
    document.getElementById("filterFrom").max = today;
    document.getElementById("filterTo").max = today;
  }

  function bindEvents() {
    els.form.addEventListener("submit", handleSubmit);
    els.filterForm.addEventListener("submit", function (event) {
      event.preventDefault();
      render();
    });
    els.planForm.addEventListener("submit", handlePlanSubmit);
    els.recurringForm.addEventListener("submit", handleRecurringSubmit);
    els.recurringList.addEventListener("click", handleRecurringAction);
    els.exportCsvBtn.addEventListener("click", exportCsv);
    els.importCsvInput.addEventListener("change", importCsv);
    els.cancelEditBtn.addEventListener("click", resetForm);
    els.note.addEventListener("input", updateNoteCount);
    els.expenseRows.addEventListener("click", handleRowAction);

    [els.filterTitle, els.filterCategory, els.filterFrom, els.filterTo].forEach(function (input) {
      input.addEventListener("input", render);
      input.addEventListener("change", render);
    });

    els.clearFiltersBtn.addEventListener("click", function () {
      els.filterTitle.value = "";
      els.filterCategory.value = "";
      els.filterFrom.value = "";
      els.filterTo.value = "";
      render();
      showToast("Filters cleared.");
    });

    [els.title, els.amount, els.category, els.date, els.note].forEach(function (input) {
      input.addEventListener("input", function () {
        clearFieldError(input.id);
      });
    });

    [els.planIncome, els.savingsGoal, els.recurringTitle, els.recurringAmount, els.recurringCategory, els.recurringDay]
      .concat(els.budgetInputs)
      .forEach(function (input) {
        input.addEventListener("input", function () {
          input.classList.remove("invalid");
        });
      });
  }

  function handleSubmit(event) {
    event.preventDefault();

    var result = readForm();
    if (!result.valid) {
      return;
    }

    if (state.editingId) {
      var targetIndex = state.expenses.findIndex(function (expense) {
        return expense.id === state.editingId;
      });

      if (targetIndex === -1) {
        showToast("That expense no longer exists.");
        resetForm();
        return;
      }

      state.expenses[targetIndex] = Object.assign({}, state.expenses[targetIndex], result.expense, {
        updatedAt: new Date().toISOString()
      });
      showToast("Expense updated.");
    } else {
      state.expenses.push(Object.assign({}, result.expense, {
        id: makeId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
      showToast("Expense added.");
    }

    saveExpenses();
    resetForm();
    render();
  }

  function readForm() {
    clearAllErrors();

    var title = els.title.value.trim().replace(/\s+/g, " ");
    var amountResult = parseAmountToCents(els.amount.value);
    var category = els.category.value;
    var date = els.date.value;
    var note = els.note.value.trim();
    var valid = true;

    if (!title) {
      setFieldError("title", "Title is required.");
      valid = false;
    } else if (title.length > 120) {
      setFieldError("title", "Title must be 120 characters or less.");
      valid = false;
    }

    if (!amountResult.valid) {
      setFieldError("amount", amountResult.message);
      valid = false;
    }

    if (CATEGORIES.indexOf(category) === -1) {
      setFieldError("category", "Choose a valid category.");
      valid = false;
    }

    if (!isValidIsoDate(date)) {
      setFieldError("date", "Choose a valid date.");
      valid = false;
    } else if (date > todayIso()) {
      setFieldError("date", "Date cannot be in the future.");
      valid = false;
    }

    if (note.length > 1000) {
      setFieldError("note", "Note must be 1000 characters or less.");
      valid = false;
    }

    return {
      valid: valid,
      expense: {
        title: title,
        amountCents: amountResult.cents || 0,
        category: category,
        date: date,
        note: note
      }
    };
  }

  function parseAmountToCents(value) {
    var raw = String(value || "").trim();

    if (!raw) {
      return { valid: false, message: "Amount is required." };
    }

    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      return { valid: false, message: "Use a positive number with up to 2 decimals." };
    }

    var cents = Math.round(Number(raw) * 100);

    if (!Number.isFinite(cents) || cents <= 0) {
      return { valid: false, message: "Amount must be greater than 0." };
    }

    if (cents > MAX_AMOUNT_CENTS) {
      return { valid: false, message: "Amount is too large for this MVP." };
    }

    return { valid: true, cents: cents };
  }

  function parseOptionalAmountToCents(value, label) {
    var raw = String(value || "").trim();

    if (!raw) {
      return { valid: true, cents: 0 };
    }

    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      return { valid: false, message: label + " must be 0 or a positive number with up to 2 decimals." };
    }

    var cents = Math.round(Number(raw) * 100);

    if (!Number.isFinite(cents) || cents < 0) {
      return { valid: false, message: label + " cannot be negative." };
    }

    if (cents > MAX_AMOUNT_CENTS) {
      return { valid: false, message: label + " is too large for this MVP." };
    }

    return { valid: true, cents: cents };
  }

  function render() {
    var visibleExpenses = getFilteredExpenses();
    renderPlanOverview();
    renderSummary();
    renderMonthlyChart();
    renderRecurringList();
    renderRows(visibleExpenses);
    els.expenseCount.textContent = String(state.expenses.length);
    els.allTimeTotal.textContent = formatMoney(totalCents(state.expenses));
  }

  function getFilteredExpenses() {
    var titleNeedle = els.filterTitle.value.trim().toLowerCase();
    var category = els.filterCategory.value;
    var from = els.filterFrom.value;
    var to = els.filterTo.value;
    var filtersValid = true;

    els.filterWarning.classList.add("hidden");
    els.filterWarning.textContent = "";

    if (from && !isValidIsoDate(from)) {
      filtersValid = false;
      showFilterWarning("The From date is invalid.");
    }

    if (to && !isValidIsoDate(to)) {
      filtersValid = false;
      showFilterWarning("The To date is invalid.");
    }

    if (from && to && from > to) {
      filtersValid = false;
      showFilterWarning("From date is after To date. Fix the range or clear filters.");
    }

    if (!filtersValid) {
      return [];
    }

    return state.expenses
      .filter(function (expense) {
        if (titleNeedle && expense.title.toLowerCase().indexOf(titleNeedle) === -1) return false;
        if (category && expense.category !== category) return false;
        if (from && expense.date < from) return false;
        if (to && expense.date > to) return false;
        return true;
      })
      .sort(sortExpenses);
  }

  function handlePlanSubmit(event) {
    event.preventDefault();
    clearPlanInvalid();

    var income = parseOptionalAmountToCents(els.planIncome.value, "Monthly income");
    var goal = parseOptionalAmountToCents(els.savingsGoal.value, "Savings goal");
    var budgets = {};
    var firstInvalid = null;

    if (!income.valid) firstInvalid = markInvalid(els.planIncome, firstInvalid, income.message);
    if (!goal.valid) firstInvalid = markInvalid(els.savingsGoal, firstInvalid, goal.message);

    els.budgetInputs.forEach(function (input) {
      var category = input.dataset.budgetCategory;
      var result = parseOptionalAmountToCents(input.value, category + " budget");
      if (!result.valid) {
        firstInvalid = markInvalid(input, firstInvalid, result.message);
        return;
      }
      budgets[category] = result.cents;
    });

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    state.plan.incomeCents = income.cents;
    state.plan.savingsGoalCents = goal.cents;
    state.plan.budgets = Object.assign(defaultBudgets(), budgets);
    savePlan();
    render();
    showToast("Money plan saved.");
  }

  function handleRecurringSubmit(event) {
    event.preventDefault();
    clearRecurringInvalid();

    var title = els.recurringTitle.value.trim().replace(/\s+/g, " ");
    var amount = parseAmountToCents(els.recurringAmount.value);
    var category = els.recurringCategory.value;
    var dueDay = Number(els.recurringDay.value);
    var firstInvalid = null;

    if (!title) {
      firstInvalid = markInvalid(els.recurringTitle, firstInvalid, "Recurring service name is required.");
    }

    if (!amount.valid) {
      firstInvalid = markInvalid(els.recurringAmount, firstInvalid, amount.message);
    }

    if (CATEGORIES.indexOf(category) === -1) {
      firstInvalid = markInvalid(els.recurringCategory, firstInvalid, "Choose a valid category.");
    }

    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
      firstInvalid = markInvalid(els.recurringDay, firstInvalid, "Due day must be 1-31.");
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    state.plan.recurring.push({
      id: makeId(),
      title: title,
      amountCents: amount.cents,
      category: category,
      dueDay: dueDay,
      createdAt: new Date().toISOString()
    });
    savePlan();
    els.recurringForm.reset();
    els.recurringCategory.value = "Bills";
    render();
    showToast("Recurring service added.");
  }

  function handleRecurringAction(event) {
    var button = event.target.closest("button[data-recurring-action]");
    if (!button) return;

    var row = button.closest("[data-recurring-id]");
    var id = row ? row.dataset.recurringId : "";
    var recurring = state.plan.recurring.find(function (item) {
      return item.id === id;
    });

    if (!recurring) {
      showToast("Recurring service not found.");
      render();
      return;
    }

    if (button.dataset.recurringAction === "log") {
      state.expenses.push({
        id: makeId(),
        title: recurring.title,
        amountCents: recurring.amountCents,
        category: recurring.category,
        date: todayIso(),
        note: "Logged from recurring services.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      saveExpenses();
      render();
      showToast("Recurring service logged as an expense.");
    }

    if (button.dataset.recurringAction === "delete") {
      state.plan.recurring = state.plan.recurring.filter(function (item) {
        return item.id !== id;
      });
      savePlan();
      render();
      showToast("Recurring service removed.");
    }
  }

  function renderPlanOverview() {
    var monthlyExpenses = currentMonthExpenses();
    var recurringTotal = totalRecurringCents();
    var safeToSpend = state.plan.incomeCents - state.plan.savingsGoalCents - recurringTotal - totalCents(monthlyExpenses);

    els.safeToSpend.textContent = formatMoney(safeToSpend);
    els.safeToSpendCard.textContent = formatMoney(safeToSpend);
    els.planIncomeTotal.textContent = formatMoney(state.plan.incomeCents);
    els.planRecurringTotal.textContent = formatMoney(recurringTotal);
    els.planGoalTotal.textContent = formatMoney(state.plan.savingsGoalCents);

    [els.safeToSpend, els.safeToSpendCard].forEach(function (el) {
      el.classList.toggle("is-negative", safeToSpend < 0);
    });
  }

  function renderRecurringList() {
    var recurring = state.plan.recurring.slice().sort(function (a, b) {
      return a.dueDay - b.dueDay || a.title.localeCompare(b.title);
    });

    els.recurringCount.textContent = recurring.length + (recurring.length === 1 ? " tracked" : " tracked");
    els.recurringList.innerHTML = "";

    if (!recurring.length) {
      var empty = document.createElement("p");
      empty.className = "summary-empty compact-empty";
      empty.textContent = "No recurring services yet.";
      els.recurringList.appendChild(empty);
      return;
    }

    recurring.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "recurring-row";
      row.dataset.recurringId = item.id;
      row.innerHTML =
        '<div><strong>' + escapeHtml(item.title) + '</strong><span>' + escapeHtml(item.category) + " / due day " + escapeHtml(item.dueDay) + '</span></div>' +
        '<strong class="amount">' + escapeHtml(formatMoney(item.amountCents)) + '</strong>' +
        '<div class="row-actions">' +
          '<button type="button" class="icon-button" data-recurring-action="log" title="Log as expense" aria-label="Log ' + escapeAttribute(item.title) + ' as expense">' +
            '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>' +
          '</button>' +
          '<button type="button" class="icon-button delete-button" data-recurring-action="delete" title="Remove recurring service" aria-label="Remove ' + escapeAttribute(item.title) + '">' +
            '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>' +
          '</button>' +
        '</div>';
      els.recurringList.appendChild(row);
    });
  }

  function markInvalid(input, firstInvalid, message) {
    input.classList.add("invalid");
    showToast(message);
    return firstInvalid || input;
  }

  function clearPlanInvalid() {
    [els.planIncome, els.savingsGoal].concat(els.budgetInputs).forEach(function (input) {
      input.classList.remove("invalid");
    });
  }

  function clearRecurringInvalid() {
    [els.recurringTitle, els.recurringAmount, els.recurringCategory, els.recurringDay].forEach(function (input) {
      input.classList.remove("invalid");
    });
  }

  function exportCsv() {
    var rows = [["Title", "Amount", "Category", "Date", "Note"]];
    state.expenses.slice().sort(sortExpenses).forEach(function (expense) {
      rows.push([
        expense.title,
        (expense.amountCents / 100).toFixed(2),
        expense.category,
        expense.date,
        expense.note || ""
      ]);
    });

    var csv = rows.map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = window.URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "expenses.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    showToast("CSV exported.");
  }

  function importCsv(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var imported = parseExpenseCsv(String(reader.result || ""));
        if (!imported.length) {
          showToast("No valid expenses found in that CSV.");
          return;
        }

        state.expenses = state.expenses.concat(imported).sort(sortExpenses);
        saveExpenses();
        render();
        showToast(imported.length + " expense" + (imported.length === 1 ? "" : "s") + " imported.");
      } catch (error) {
        showToast("Could not import CSV. Use Title, Amount, Category, Date, Note columns.");
      } finally {
        els.importCsvInput.value = "";
      }
    };
    reader.readAsText(file);
  }

  function parseExpenseCsv(csv) {
    var rows = parseCsv(csv).filter(function (row) {
      return row.some(function (cell) {
        return String(cell).trim();
      });
    });

    if (!rows.length) return [];

    var header = rows[0].map(function (cell) {
      return String(cell).trim().toLowerCase();
    });
    var titleIndex = header.indexOf("title");
    var amountIndex = header.indexOf("amount");
    var categoryIndex = header.indexOf("category");
    var dateIndex = header.indexOf("date");
    var noteIndex = header.indexOf("note");

    if (titleIndex === -1 || amountIndex === -1 || categoryIndex === -1 || dateIndex === -1) {
      throw new Error("Missing required columns");
    }

    return rows.slice(1).map(function (row) {
      var amount = parseAmountToCents(row[amountIndex]);
      var title = String(row[titleIndex] || "").trim().replace(/\s+/g, " ");
      var category = String(row[categoryIndex] || "");
      var date = String(row[dateIndex] || "");
      var note = noteIndex === -1 ? "" : String(row[noteIndex] || "").trim();

      if (!title || title.length > 120) return null;
      if (!amount.valid) return null;
      if (CATEGORIES.indexOf(category) === -1) category = "Other";
      if (!isValidIsoDate(date) || date > todayIso()) return null;

      return {
        id: makeId(),
        title: title,
        amountCents: amount.cents,
        category: category,
        date: date,
        note: note.slice(0, 1000),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }).filter(Boolean);
  }

  function parseCsv(csv) {
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;

    for (var index = 0; index < csv.length; index += 1) {
      var char = csv[index];
      var next = csv[index + 1];

      if (char === '"' && inQuotes && next === '"') {
        cell += '"';
        index += 1;
        continue;
      }

      if (char === '"') {
        inQuotes = !inQuotes;
        continue;
      }

      if (char === "," && !inQuotes) {
        row.push(cell);
        cell = "";
        continue;
      }

      if ((char === "\n" || char === "\r") && !inQuotes) {
        if (char === "\r" && next === "\n") index += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        continue;
      }

      cell += char;
    }

    row.push(cell);
    rows.push(row);
    return rows;
  }

  function csvCell(value) {
    var cell = String(value == null ? "" : value);
    if (/[",\r\n]/.test(cell)) {
      return '"' + cell.replace(/"/g, '""') + '"';
    }
    return cell;
  }

  function showFilterWarning(message) {
    els.filterWarning.textContent = message;
    els.filterWarning.classList.remove("hidden");
  }

  function renderRows(expenses) {
    els.expenseRows.innerHTML = "";
    els.emptyState.classList.toggle("hidden", expenses.length > 0);

    expenses.forEach(function (expense) {
      var row = document.createElement("tr");
      row.dataset.id = expense.id;

      row.innerHTML =
        '<td data-label="Date">' + escapeHtml(formatDate(expense.date)) + '</td>' +
        '<td data-label="Title"><strong>' + escapeHtml(expense.title) + '</strong></td>' +
        '<td data-label="Category"><span class="category-pill">' + escapeHtml(expense.category) + '</span></td>' +
        '<td data-label="Amount" class="amount-cell">' + escapeHtml(formatMoney(expense.amountCents)) + '</td>' +
        '<td data-label="Note" class="note-cell">' + escapeHtml(expense.note || "-") + '</td>' +
        '<td data-label="Actions" class="actions-col">' +
          '<div class="row-actions">' +
            '<button type="button" class="icon-button edit-button" data-action="edit" title="Edit expense" aria-label="Edit ' + escapeAttribute(expense.title) + '">' +
              '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 20 9-9-4-4-9 9-2 6 6-2ZM15 6l4 4" /></svg>' +
            '</button>' +
            '<button type="button" class="icon-button delete-button" data-action="delete" title="Delete expense" aria-label="Delete ' + escapeAttribute(expense.title) + '">' +
              '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>' +
            '</button>' +
          '</div>' +
        '</td>';

      els.expenseRows.appendChild(row);
    });
  }

  function renderSummary() {
    var currentMonth = todayIso().slice(0, 7);
    var monthlyExpenses = currentMonthExpenses();
    var total = monthlyExpenses.reduce(function (sum, expense) {
      return sum + expense.amountCents;
    }, 0);
    var byCategory = CATEGORIES.map(function (category) {
      var cents = monthlyExpenses.reduce(function (sum, expense) {
        return sum + (expense.category === category ? expense.amountCents : 0);
      }, 0);
      return { category: category, cents: cents, budgetCents: state.plan.budgets[category] || 0 };
    }).filter(function (item) {
      return item.cents > 0 || item.budgetCents > 0;
    }).sort(function (a, b) {
      return b.cents - a.cents || a.category.localeCompare(b.category);
    });

    els.monthTotal.textContent = formatMoney(total);
    els.currentMonthLabel.textContent = monthLabel(currentMonth);
    els.categoryCards.innerHTML = "";

    if (!byCategory.length) {
      var empty = document.createElement("p");
      empty.className = "summary-empty";
      empty.textContent = "No expenses recorded for the current month.";
      els.categoryCards.appendChild(empty);
      return;
    }

    byCategory.forEach(function (item) {
      var meta = CATEGORY_META[item.category] || { shortLabel: item.category.slice(0, 2).toUpperCase() };
      var budgetMode = item.budgetCents > 0;
      var percent = budgetMode ? Math.round((item.cents / item.budgetCents) * 100) : (total ? Math.round((item.cents / total) * 100) : 0);
      var fragment = els.categoryCardTemplate.content.cloneNode(true);
      var card = fragment.querySelector(".category-card");
      fragment.querySelector(".category-icon").textContent = meta.shortLabel;
      fragment.querySelector(".category-name").textContent = item.category;
      fragment.querySelector(".category-total").textContent = budgetMode ? formatMoney(item.cents) + " / " + formatMoney(item.budgetCents) : formatMoney(item.cents);
      fragment.querySelector(".category-percent").textContent = percent + "%";
      fragment.querySelector(".bar-fill").style.width = Math.max(4, Math.min(100, percent)) + "%";
      card.classList.toggle("over-budget", budgetMode && item.cents > item.budgetCents);
      els.categoryCards.appendChild(fragment);
    });
  }

  function renderMonthlyChart() {
    var months = getVisibleMonths();
    var values = months.map(function (month) {
      return {
        label: month.label,
        cents: state.expenses.reduce(function (sum, expense) {
          return sum + (expense.date.slice(0, 7) === month.value ? expense.amountCents : 0);
        }, 0)
      };
    });
    var max = values.reduce(function (currentMax, item) {
      return Math.max(currentMax, item.cents);
    }, 0);

    els.monthlyChart.innerHTML = "";

    values.forEach(function (item) {
      var wrapper = document.createElement("div");
      var pair = document.createElement("div");
      var main = document.createElement("span");
      var guide = document.createElement("span");
      var label = document.createElement("span");
      var mainHeight = max ? Math.round((item.cents / max) * 220) : 10;
      var guideHeight = item.cents ? Math.max(18, Math.round(mainHeight * 0.42)) : 10;

      wrapper.className = "chart-bar";
      pair.className = "bar-pair";
      main.className = "bar-main";
      guide.className = "bar-bg";
      label.className = "chart-label";

      main.style.height = Math.max(10, mainHeight) + "px";
      guide.style.height = guideHeight + "px";
      label.textContent = item.label;
      wrapper.title = item.label + ": " + formatMoney(item.cents);

      pair.appendChild(main);
      pair.appendChild(guide);
      wrapper.appendChild(pair);
      wrapper.appendChild(label);
      els.monthlyChart.appendChild(wrapper);
    });
  }

  function getVisibleMonths() {
    var now = new Date();
    var year = now.getFullYear();
    var currentMonthIndex = now.getMonth();
    var startIndex = currentMonthIndex > 7 ? currentMonthIndex - 7 : 0;
    var formatter = new Intl.DateTimeFormat(undefined, { month: "short" });
    var months = [];

    for (var index = startIndex; index < startIndex + 8; index += 1) {
      var date = new Date(year, index, 1);
      months.push({
        value: date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0"),
        label: formatter.format(date).toUpperCase()
      });
    }

    return months;
  }

  function handleRowAction(event) {
    var button = event.target.closest("button[data-action]");
    if (!button) return;

    var row = button.closest("tr");
    var id = row ? row.dataset.id : "";
    var expense = state.expenses.find(function (item) {
      return item.id === id;
    });

    if (!expense) {
      showToast("Expense not found.");
      render();
      return;
    }

    if (button.dataset.action === "edit") {
      startEdit(expense);
    }

    if (button.dataset.action === "delete") {
      deleteExpense(expense);
    }
  }

  function startEdit(expense) {
    state.editingId = expense.id;
    els.expenseId.value = expense.id;
    els.title.value = expense.title;
    els.amount.value = (expense.amountCents / 100).toFixed(2);
    els.category.value = expense.category;
    els.date.value = expense.date;
    els.note.value = expense.note || "";
    els.formTitle.textContent = "Edit expense";
    els.submitBtn.querySelector("span").textContent = "Update expense";
    els.cancelEditBtn.classList.remove("hidden");
    updateNoteCount();
    clearAllErrors();
    els.title.focus();
  }

  function deleteExpense(expense) {
    var ok = window.confirm('Delete "' + expense.title + '"? This cannot be undone.');
    if (!ok) return;

    state.expenses = state.expenses.filter(function (item) {
      return item.id !== expense.id;
    });
    if (state.editingId === expense.id) {
      resetForm();
    }
    saveExpenses();
    render();
    showToast("Expense deleted.");
  }

  function resetForm() {
    state.editingId = "";
    els.expenseId.value = "";
    els.form.reset();
    els.date.value = todayIso();
    els.category.value = "Food";
    els.formTitle.textContent = "Add expense";
    els.submitBtn.querySelector("span").textContent = "Add expense";
    els.cancelEditBtn.classList.add("hidden");
    clearAllErrors();
    updateNoteCount();
  }

  function clearAllErrors() {
    ["title", "amount", "category", "date", "note"].forEach(clearFieldError);
  }

  function clearFieldError(id) {
    var input = document.getElementById(id);
    var error = document.getElementById(id + "Error");
    if (input) input.classList.remove("invalid");
    if (error) error.textContent = "";
  }

  function setFieldError(id, message) {
    var input = document.getElementById(id);
    var error = document.getElementById(id + "Error");
    if (input) input.classList.add("invalid");
    if (error) error.textContent = message;
  }

  function updateNoteCount() {
    els.noteCount.textContent = String(els.note.value.length);
  }

  function sortExpenses(a, b) {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  }

  function totalCents(expenses) {
    return expenses.reduce(function (sum, expense) {
      return sum + expense.amountCents;
    }, 0);
  }

  function currentMonthExpenses() {
    var currentMonth = todayIso().slice(0, 7);
    return state.expenses.filter(function (expense) {
      return expense.date.slice(0, 7) === currentMonth;
    });
  }

  function totalRecurringCents() {
    return state.plan.recurring.reduce(function (sum, item) {
      return sum + item.amountCents;
    }, 0);
  }

  function defaultPlan() {
    return {
      incomeCents: 0,
      savingsGoalCents: 0,
      budgets: defaultBudgets(),
      recurring: []
    };
  }

  function defaultBudgets() {
    return CATEGORIES.reduce(function (budgets, category) {
      budgets[category] = 0;
      return budgets;
    }, {});
  }

  function loadPlan() {
    if (!state.storageAvailable) {
      return defaultPlan();
    }

    try {
      var raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
      if (!raw) return defaultPlan();

      return normalizePlan(JSON.parse(raw));
    } catch (error) {
      window.localStorage.removeItem(PLAN_STORAGE_KEY);
      showToast("Saved plan data was invalid, so the planner started fresh.");
      return defaultPlan();
    }
  }

  function normalizePlan(plan) {
    var normalized = defaultPlan();

    if (!plan || typeof plan !== "object") {
      return normalized;
    }

    normalized.incomeCents = safePlanCents(plan.incomeCents);
    normalized.savingsGoalCents = safePlanCents(plan.savingsGoalCents);

    if (plan.budgets && typeof plan.budgets === "object") {
      CATEGORIES.forEach(function (category) {
        normalized.budgets[category] = safePlanCents(plan.budgets[category]);
      });
    }

    if (Array.isArray(plan.recurring)) {
      normalized.recurring = plan.recurring.map(normalizeRecurring).filter(Boolean);
    }

    return normalized;
  }

  function normalizeRecurring(item) {
    if (!item || typeof item !== "object") return null;

    var title = String(item.title || "").trim().replace(/\s+/g, " ");
    var amountCents = Number(item.amountCents);
    var category = CATEGORIES.indexOf(item.category) === -1 ? "Bills" : item.category;
    var dueDay = Number(item.dueDay);

    if (!title || title.length > 80) return null;
    if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) return null;
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return null;

    return {
      id: String(item.id || makeId()),
      title: title,
      amountCents: amountCents,
      category: category,
      dueDay: dueDay,
      createdAt: String(item.createdAt || new Date().toISOString())
    };
  }

  function safePlanCents(value) {
    var cents = Number(value);
    if (!Number.isInteger(cents) || cents < 0 || cents > MAX_AMOUNT_CENTS) {
      return 0;
    }
    return cents;
  }

  function savePlan() {
    if (!state.storageAvailable) return;

    try {
      window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(state.plan));
    } catch (error) {
      state.storageAvailable = false;
      showToast("Could not save plan data. The app will continue in memory.");
    }
  }

  function populatePlanForm() {
    els.planIncome.value = formatInputAmount(state.plan.incomeCents);
    els.savingsGoal.value = formatInputAmount(state.plan.savingsGoalCents);
    els.budgetInputs.forEach(function (input) {
      input.value = formatInputAmount(state.plan.budgets[input.dataset.budgetCategory] || 0);
    });
  }

  function formatInputAmount(cents) {
    return cents > 0 ? (cents / 100).toFixed(2) : "";
  }

  function loadExpenses() {
    if (!state.storageAvailable) {
      return [];
    }

    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];

      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        window.localStorage.removeItem(STORAGE_KEY);
        return [];
      }

      return parsed
        .map(normalizeExpense)
        .filter(Boolean)
        .sort(sortExpenses);
    } catch (error) {
      window.localStorage.removeItem(STORAGE_KEY);
      showToast("Saved data was invalid, so the tracker started fresh.");
      return [];
    }
  }

  function normalizeExpense(expense) {
    if (!expense || typeof expense !== "object") return null;

    var title = String(expense.title || "").trim().replace(/\s+/g, " ");
    var note = String(expense.note || "").trim();
    var category = CATEGORIES.indexOf(expense.category) === -1 ? "Other" : expense.category;
    var date = String(expense.date || "");
    var amountCents = Number(expense.amountCents);

    if (!title || title.length > 120) return null;
    if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) return null;
    if (!isValidIsoDate(date) || date > todayIso()) return null;

    return {
      id: String(expense.id || makeId()),
      title: title,
      amountCents: amountCents,
      category: category,
      date: date,
      note: note.slice(0, 1000),
      createdAt: String(expense.createdAt || new Date().toISOString()),
      updatedAt: String(expense.updatedAt || expense.createdAt || new Date().toISOString())
    };
  }

  function saveExpenses() {
    if (!state.storageAvailable) return;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.expenses));
    } catch (error) {
      state.storageAvailable = false;
      showToast("Could not save data. The app will continue in memory.");
    }
  }

  function canUseLocalStorage() {
    try {
      var testKey = STORAGE_KEY + "-test";
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  function isValidIsoDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var parts = value.split("-").map(Number);
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return date.getUTCFullYear() === parts[0] &&
      date.getUTCMonth() === parts[1] - 1 &&
      date.getUTCDate() === parts[2];
  }

  function todayIso() {
    var now = new Date();
    var local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function formatMoney(cents) {
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(cents / 100);
  }

  function formatDate(value) {
    var parts = value.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit"
    }).format(new Date(parts[0], parts[1] - 1, parts[2]));
  }

  function monthLabel(monthValue) {
    var parts = monthValue.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, {
      month: "long",
      year: "numeric"
    }).format(new Date(parts[0], parts[1] - 1, 1));
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "exp-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    state.toastTimer = window.setTimeout(function () {
      els.toast.classList.add("hidden");
    }, 3200);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }
})();
