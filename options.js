const API_BASE = "https://api.pocketsmith.com/v2";

const input = document.getElementById("api-key");
const status = document.getElementById("status");
const cashAccountSelect = document.getElementById("cash-account-select");
const cashAccountStatus = document.getElementById("cash-account-status");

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

chrome.storage.local.get("apiKey", ({ apiKey }) => {
  if (apiKey) input.value = apiKey;
  loadCashAccounts(apiKey);
});

document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const apiKey = input.value.trim();
  chrome.storage.local.set({ apiKey }, () => {
    status.textContent = "Saved.";
    setTimeout(() => (status.textContent = ""), 2000);
    loadCashAccounts(apiKey);
  });
});

cashAccountSelect.addEventListener("change", () => {
  chrome.storage.local.set({ cashTransactionAccountId: cashAccountSelect.value }, () => {
    cashAccountStatus.textContent = "Saved.";
    setTimeout(() => (cashAccountStatus.textContent = ""), 2000);
  });
});
