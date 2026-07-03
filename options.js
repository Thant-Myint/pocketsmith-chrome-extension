import { splitAccountsIntoPanels, groupAccountsByType } from "./account-utils.js";
import { partitionBudgetItems } from "./budget-utils.js";

const API_BASE = "https://api.pocketsmith.com/v2";

const input = document.getElementById("api-key");
const status = document.getElementById("status");
const cashAccountSelect = document.getElementById("cash-account-select");
const cashAccountStatus = document.getElementById("cash-account-status");
const dashboardAccountsList = document.getElementById("dashboard-accounts-list");
const dashboardAccountsStatus = document.getElementById("dashboard-accounts-status");
const dashboardBudgetList = document.getElementById("dashboard-budget-list");
const dashboardBudgetStatus = document.getElementById("dashboard-budget-status");
const currencyASelect = document.getElementById("currency-a-select");
const currencyBSelect = document.getElementById("currency-b-select");
const currencyConversionStatus = document.getElementById("currency-conversion-status");

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

async function apiFetch(path, apiKey) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "X-Developer-Key": apiKey, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`PocketSmith API error (${res.status}).`);
  return res.json();
}

async function loadCashAccounts(apiKey) {
  if (!apiKey) {
    cashAccountSelect.innerHTML = `<option value="">Add your API key above first…</option>`;
    cashAccountSelect.disabled = true;
    return;
  }

  try {
    const me = await apiFetch("/me", apiKey);
    const accounts = await apiFetch(`/users/${me.id}/transaction_accounts`, apiKey);
    const { cashTransactionAccountId } = await chrome.storage.local.get("cashTransactionAccountId");

    const options = accounts
      .map((a) => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.type)})</option>`)
      .join("");
    // No option is selected by default — the user must explicitly choose one.
    cashAccountSelect.innerHTML = `<option value="">— Select an account —</option>${options}`;
    cashAccountSelect.disabled = false;

    if (cashTransactionAccountId && accounts.some((a) => String(a.id) === String(cashTransactionAccountId))) {
      cashAccountSelect.value = cashTransactionAccountId;
    }
  } catch (err) {
    cashAccountSelect.innerHTML = `<option value="">${escapeHtml(err.message || "Failed to load accounts.")}</option>`;
    cashAccountSelect.disabled = true;
  }
}

async function loadDashboardAccounts(apiKey) {
  if (!apiKey) {
    dashboardAccountsList.innerHTML = `<p class="muted">Add your API key above first…</p>`;
    return;
  }

  try {
    const me = await apiFetch("/me", apiKey);
    const accounts = await apiFetch(`/users/${me.id}/accounts`, apiKey);
    const { hiddenDashboardAccountIds } = await chrome.storage.local.get("hiddenDashboardAccountIds");
    renderDashboardAccounts(accounts, new Set(hiddenDashboardAccountIds || []));
  } catch (err) {
    dashboardAccountsList.innerHTML = `<p class="muted">${escapeHtml(err.message || "Failed to load accounts.")}</p>`;
  }
}

function renderDashboardAccounts(accounts, hiddenAccountIds) {
  const { accountsPanel, debtsPanel } = splitAccountsIntoPanels(accounts);
  dashboardAccountsList.innerHTML = "";
  dashboardAccountsList.appendChild(buildAccountColumn("Accounts", accountsPanel, hiddenAccountIds));
  dashboardAccountsList.appendChild(buildAccountColumn("Cards & Loans", debtsPanel, hiddenAccountIds));
}

function buildAccountColumn(title, accounts, hiddenAccountIds) {
  const column = document.createElement("div");
  column.className = "account-column";

  const heading = document.createElement("h3");
  heading.textContent = title;
  column.appendChild(heading);

  if (!accounts.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No accounts.";
    column.appendChild(empty);
    return column;
  }

  for (const { label, accounts: group } of groupAccountsByType(accounts)) {
    const groupHeading = document.createElement("div");
    groupHeading.className = "option-group-heading";
    groupHeading.textContent = label;
    column.appendChild(groupHeading);

    for (const account of group) {
      const item = document.createElement("label");
      item.className = "option-checkbox";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = !hiddenAccountIds.has(String(account.id));
      checkbox.addEventListener("change", () => toggleDashboardAccount(account.id, checkbox.checked));

      item.appendChild(checkbox);
      item.appendChild(document.createTextNode(account.title));
      column.appendChild(item);
    }
  }

  return column;
}

async function toggleDashboardAccount(accountId, visible) {
  const { hiddenDashboardAccountIds } = await chrome.storage.local.get("hiddenDashboardAccountIds");
  const hidden = new Set(hiddenDashboardAccountIds || []);
  const id = String(accountId);

  if (visible) hidden.delete(id);
  else hidden.add(id);

  await chrome.storage.local.set({ hiddenDashboardAccountIds: [...hidden] });
  dashboardAccountsStatus.textContent = "Saved.";
  setTimeout(() => (dashboardAccountsStatus.textContent = ""), 2000);
}

async function loadDashboardBudgetCategories(apiKey) {
  if (!apiKey) {
    dashboardBudgetList.innerHTML = `<p class="muted">Add your API key above first…</p>`;
    return;
  }

  try {
    const me = await apiFetch("/me", apiKey);
    const budget = await apiFetch(`/users/${me.id}/budget?roll_up=1`, apiKey);
    const { hiddenBudgetCategoryIds } = await chrome.storage.local.get("hiddenBudgetCategoryIds");
    renderDashboardBudgetCategories(budget, new Set(hiddenBudgetCategoryIds || []));
  } catch (err) {
    dashboardBudgetList.innerHTML = `<p class="muted">${escapeHtml(err.message || "Failed to load budget categories.")}</p>`;
  }
}

function renderDashboardBudgetCategories(budget, hiddenCategoryIds) {
  const { incomes, expenses } = partitionBudgetItems(budget);
  dashboardBudgetList.innerHTML = "";

  if (!incomes.length && !expenses.length) {
    dashboardBudgetList.innerHTML = `<p class="muted">No budgeted categories this month.</p>`;
    return;
  }

  if (incomes.length) dashboardBudgetList.appendChild(buildBudgetGroup("Incomes", incomes, hiddenCategoryIds));
  if (expenses.length) dashboardBudgetList.appendChild(buildBudgetGroup("Expenses", expenses, hiddenCategoryIds));
}

function buildBudgetGroup(label, entries, hiddenCategoryIds) {
  const fragment = document.createDocumentFragment();

  const groupHeading = document.createElement("div");
  groupHeading.className = "option-group-heading";
  groupHeading.textContent = label;
  fragment.appendChild(groupHeading);

  for (const { item } of entries) {
    const checkboxItem = document.createElement("label");
    checkboxItem.className = "option-checkbox";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = !hiddenCategoryIds.has(String(item.category.id));
    checkbox.addEventListener("change", () => toggleDashboardBudgetCategory(item.category.id, checkbox.checked));

    checkboxItem.appendChild(checkbox);
    checkboxItem.appendChild(document.createTextNode(item.category.title));
    fragment.appendChild(checkboxItem);
  }

  return fragment;
}

async function toggleDashboardBudgetCategory(categoryId, visible) {
  const { hiddenBudgetCategoryIds } = await chrome.storage.local.get("hiddenBudgetCategoryIds");
  const hidden = new Set(hiddenBudgetCategoryIds || []);
  const id = String(categoryId);

  if (visible) hidden.delete(id);
  else hidden.add(id);

  await chrome.storage.local.set({ hiddenBudgetCategoryIds: [...hidden] });
  dashboardBudgetStatus.textContent = "Saved.";
  setTimeout(() => (dashboardBudgetStatus.textContent = ""), 2000);
}

async function loadCurrencyConversionOptions(apiKey) {
  if (!apiKey) {
    currencyASelect.innerHTML = `<option value="">Add your API key above first…</option>`;
    currencyBSelect.innerHTML = currencyASelect.innerHTML;
    currencyASelect.disabled = true;
    currencyBSelect.disabled = true;
    return;
  }

  try {
    const me = await apiFetch("/me", apiKey);
    const accounts = await apiFetch(`/users/${me.id}/accounts`, apiKey);
    const currencies = [...new Set(accounts.map((a) => (a.currency_code || "").toLowerCase()).filter(Boolean))].sort();
    const { currencyConversionA, currencyConversionB } = await chrome.storage.local.get([
      "currencyConversionA",
      "currencyConversionB",
    ]);

    const options =
      `<option value="">— None —</option>` +
      currencies.map((c) => `<option value="${c}">${c.toUpperCase()}</option>`).join("");
    currencyASelect.innerHTML = options;
    currencyBSelect.innerHTML = options;
    currencyASelect.disabled = false;
    currencyBSelect.disabled = false;

    if (currencies.includes(currencyConversionA)) currencyASelect.value = currencyConversionA;
    if (currencies.includes(currencyConversionB)) currencyBSelect.value = currencyConversionB;
  } catch (err) {
    currencyASelect.innerHTML = `<option value="">${escapeHtml(err.message || "Failed to load accounts.")}</option>`;
    currencyBSelect.innerHTML = currencyASelect.innerHTML;
    currencyASelect.disabled = true;
    currencyBSelect.disabled = true;
  }
}

async function saveCurrencyConversionSelection() {
  const a = currencyASelect.value;
  const b = currencyBSelect.value;

  if (a && b && a === b) {
    currencyConversionStatus.textContent = "Choose two different currencies.";
    return;
  }

  await chrome.storage.local.set({ currencyConversionA: a, currencyConversionB: b });
  currencyConversionStatus.textContent = "Saved.";
  setTimeout(() => (currencyConversionStatus.textContent = ""), 2000);
}

chrome.storage.local.get("apiKey", ({ apiKey }) => {
  if (apiKey) input.value = apiKey;
  loadCashAccounts(apiKey);
  loadDashboardAccounts(apiKey);
  loadDashboardBudgetCategories(apiKey);
  loadCurrencyConversionOptions(apiKey);
});

document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const apiKey = input.value.trim();
  chrome.storage.local.set({ apiKey }, () => {
    status.textContent = "Saved.";
    setTimeout(() => (status.textContent = ""), 2000);
    loadCashAccounts(apiKey);
    loadDashboardAccounts(apiKey);
    loadDashboardBudgetCategories(apiKey);
    loadCurrencyConversionOptions(apiKey);
  });
});

cashAccountSelect.addEventListener("change", () => {
  chrome.storage.local.set({ cashTransactionAccountId: cashAccountSelect.value }, () => {
    cashAccountStatus.textContent = "Saved.";
    setTimeout(() => (cashAccountStatus.textContent = ""), 2000);
  });
});

currencyASelect.addEventListener("change", saveCurrencyConversionSelection);
currencyBSelect.addEventListener("change", saveCurrencyConversionSelection);
