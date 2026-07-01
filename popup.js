const API_BASE = "https://api.pocketsmith.com/v2";

const els = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  errorMessage: document.getElementById("error-message"),
  content: document.getElementById("content"),
  accountsList: document.getElementById("accounts-list"),
  budgetList: document.getElementById("budget-list"),
  budgetTitle: document.getElementById("budget-title"),
  updatedAt: document.getElementById("updated-at"),
  refreshBtn: document.getElementById("refresh-btn"),
  openOptions: document.getElementById("open-options"),
  settingsLink: document.getElementById("settings-link"),
};

function showState(state) {
  els.loading.classList.toggle("hidden", state !== "loading");
  els.error.classList.toggle("hidden", state !== "error");
  els.content.classList.toggle("hidden", state !== "content");
}

function showError(message) {
  els.errorMessage.textContent = message;
  showState("error");
}

async function apiFetch(path, apiKey) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "X-Developer-Key": apiKey,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error("Invalid API key. Please check your settings.");
    }
    throw new Error(`PocketSmith API error (${res.status}).`);
  }
  return res.json();
}

function formatMoney(amount, currencyCode) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: (currencyCode || "usd").toUpperCase(),
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

const ACCOUNT_TYPE_LABELS = {
  bank: "Bank",
  cash: "Cash",
  credits: "Credit Cards",
  loans: "Loans",
  mortgage: "Mortgages",
  stocks: "Stocks",
  vehicle: "Vehicles",
  property: "Property",
  insurance: "Insurance",
  other_asset: "Other Assets",
  other_liability: "Other Liabilities",
};

const ACCOUNT_TYPE_ORDER = Object.keys(ACCOUNT_TYPE_LABELS);

function renderAccounts(accounts) {
  els.accountsList.innerHTML = "";
  if (!accounts.length) {
    els.accountsList.innerHTML = `<li class="item-name">No accounts found.</li>`;
    return;
  }

  const groups = new Map();
  for (const account of accounts) {
    const type = account.type || "other_asset";
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(account);
  }

  const orderedTypes = [...groups.keys()].sort((a, b) => {
    const ia = ACCOUNT_TYPE_ORDER.indexOf(a);
    const ib = ACCOUNT_TYPE_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  for (const type of orderedTypes) {
    const group = groups.get(type).sort(
      (a, b) => (b.current_balance ?? 0) - (a.current_balance ?? 0)
    );

    const heading = document.createElement("li");
    heading.className = "group-heading";
    heading.textContent = ACCOUNT_TYPE_LABELS[type] || type;
    els.accountsList.appendChild(heading);

    for (const account of group) {
      const li = document.createElement("li");
      const balance = account.current_balance ?? 0;
      li.innerHTML = `
        <span class="item-name">${escapeHtml(account.title)}</span>
        <span class="item-amount ${balance < 0 ? "amount-negative" : "amount-positive"}">
          ${formatMoney(balance, account.currency_code)}
        </span>
      `;
      els.accountsList.appendChild(li);
    }
  }
}

function renderBudget(budget) {
  els.budgetList.innerHTML = "";

  const budgeted = budget.filter((item) => {
    if (item.is_transfer) return false;
    const expense = item.expense;
    return expense && expense.total_forecast_amount !== 0;
  });

  if (!budgeted.length) {
    els.budgetList.innerHTML = `<li class="item-name">No budgeted categories this month.</li>`;
    return;
  }

  for (const item of budgeted) {
    const expense = item.expense;
    const actual = Math.abs(expense.total_actual_amount);
    const forecast = Math.abs(expense.total_forecast_amount);
    const percent = forecast ? Math.min(100, (actual / forecast) * 100) : 0;
    const over = actual > forecast;

    const li = document.createElement("li");
    li.className = "budget-row";
    li.innerHTML = `
      <div class="budget-meta">
        <span class="item-name">${escapeHtml(item.category.title)}</span>
        <span class="item-amount ${over ? "amount-negative" : ""}">
          ${formatMoney(actual, expense.currency_code)} / ${formatMoney(forecast, expense.currency_code)}
        </span>
      </div>
      <div class="budget-bar-track">
        <div class="budget-bar-fill ${over ? "over" : ""}" style="width:${percent}%"></div>
      </div>
    `;
    els.budgetList.appendChild(li);
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

async function load() {
  showState("loading");

  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (!apiKey) {
    showError("Add your PocketSmith developer API key to get started.");
    return;
  }

  try {
    const me = await apiFetch("/me", apiKey);

    const [accounts, budget] = await Promise.all([
      apiFetch(`/users/${me.id}/accounts`, apiKey),
      apiFetch(`/users/${me.id}/budget?roll_up=1`, apiKey),
    ]);

    els.budgetTitle.textContent = "Current budget";

    renderAccounts(accounts);
    renderBudget(budget);

    els.updatedAt.textContent = `Updated ${new Date().toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    showState("content");
  } catch (err) {
    showError(err.message || "Something went wrong.");
  }
}

els.refreshBtn.addEventListener("click", load);
els.openOptions.addEventListener("click", () => chrome.runtime.openOptionsPage());
els.settingsLink.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

load();
