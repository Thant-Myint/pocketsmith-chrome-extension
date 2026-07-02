import { splitAccountsIntoPanels, groupAccountsByType } from "./account-utils.js";

const API_BASE = "https://api.pocketsmith.com/v2";

const input = document.getElementById("api-key");
const status = document.getElementById("status");
const cashAccountSelect = document.getElementById("cash-account-select");
const cashAccountStatus = document.getElementById("cash-account-status");
const dashboardAccountsList = document.getElementById("dashboard-accounts-list");
const dashboardAccountsStatus = document.getElementById("dashboard-accounts-status");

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
    groupHeading.className = "account-group-heading";
    groupHeading.textContent = label;
    column.appendChild(groupHeading);

    for (const account of group) {
      const item = document.createElement("label");
      item.className = "account-checkbox";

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

chrome.storage.local.get("apiKey", ({ apiKey }) => {
  if (apiKey) input.value = apiKey;
  loadCashAccounts(apiKey);
  loadDashboardAccounts(apiKey);
});

document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const apiKey = input.value.trim();
  chrome.storage.local.set({ apiKey }, () => {
    status.textContent = "Saved.";
    setTimeout(() => (status.textContent = ""), 2000);
    loadCashAccounts(apiKey);
    loadDashboardAccounts(apiKey);
  });
});

cashAccountSelect.addEventListener("change", () => {
  chrome.storage.local.set({ cashTransactionAccountId: cashAccountSelect.value }, () => {
    cashAccountStatus.textContent = "Saved.";
    setTimeout(() => (cashAccountStatus.textContent = ""), 2000);
  });
});
