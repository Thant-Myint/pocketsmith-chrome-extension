const API_BASE = "https://api.pocketsmith.com/v2";

const els = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  errorMessage: document.getElementById("error-message"),
  content: document.getElementById("content"),
  accountsList: document.getElementById("accounts-list"),
  budgetList: document.getElementById("budget-list"),
  budgetTitle: document.getElementById("budget-title"),
  budgetModeNote: document.getElementById("budget-mode-note"),
  budgetTotal: document.getElementById("budget-total"),
  prevMonth: document.getElementById("prev-month"),
  nextMonth: document.getElementById("next-month"),
  updatedAt: document.getElementById("updated-at"),
  refreshBtn: document.getElementById("refresh-btn"),
  openOptions: document.getElementById("open-options"),
  settingsLink: document.getElementById("settings-link"),
};

const state = {
  apiKey: null,
  userId: null,
  baseCurrency: null,
  selectedMonth: startOfMonth(new Date()),
  categoryMap: null,
};

const CATEGORY_COLORS = [
  "#22875a", "#2d9cdb", "#f2994a", "#eb5757", "#9b51e0",
  "#f2c94c", "#27ae60", "#56ccf2", "#bb6bd9", "#219653",
];

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function formatDateParam(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function monthLabel(date) {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function isSameMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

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

function renderAccounts(accounts, baseCurrency) {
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

  let grandTotal = 0;

  for (const type of orderedTypes) {
    const group = groups.get(type);

    const heading = document.createElement("li");
    heading.className = "group-heading";
    heading.textContent = ACCOUNT_TYPE_LABELS[type] || type;
    els.accountsList.appendChild(heading);

    const currencyGroups = new Map();
    for (const account of group) {
      const currency = (account.currency_code || baseCurrency || "").toUpperCase();
      if (!currencyGroups.has(currency)) currencyGroups.set(currency, []);
      currencyGroups.get(currency).push(account);
    }

    const currencyTotalInBase = (accountsForCurrency) =>
      accountsForCurrency.reduce(
        (sum, account) => sum + (account.current_balance_in_base_currency ?? account.current_balance ?? 0),
        0
      );

    const orderedCurrencies = [...currencyGroups.keys()].sort(
      (a, b) => Math.abs(currencyTotalInBase(currencyGroups.get(b))) - Math.abs(currencyTotalInBase(currencyGroups.get(a)))
    );

    for (const currency of orderedCurrencies) {
      const accountsForCurrency = currencyGroups.get(currency).sort(
        (a, b) => (b.current_balance ?? 0) - (a.current_balance ?? 0)
      );

      if (orderedCurrencies.length > 1) {
        const currencyHeading = document.createElement("li");
        currencyHeading.className = "currency-heading";
        currencyHeading.textContent = currency;
        els.accountsList.appendChild(currencyHeading);
      }

      let currencyTotal = 0;

      for (const account of accountsForCurrency) {
        const li = document.createElement("li");
        const balance = account.current_balance ?? 0;
        currencyTotal += balance;
        li.innerHTML = `
          <span class="item-name">${escapeHtml(account.title)}</span>
          <span class="item-amount ${balance < 0 ? "amount-negative" : "amount-positive"}">
            ${formatMoney(balance, account.currency_code)}
          </span>
        `;
        els.accountsList.appendChild(li);
      }

      grandTotal += currencyTotalInBase(accountsForCurrency);

      const subtotal = document.createElement("li");
      subtotal.className = "subtotal-row";
      subtotal.innerHTML = `
        <span class="item-name">Subtotal (${currency})</span>
        <span class="item-amount ${currencyTotal < 0 ? "amount-negative" : ""}">
          ${formatMoney(currencyTotal, currency)}
        </span>
      `;
      els.accountsList.appendChild(subtotal);
    }
  }

  const total = document.createElement("li");
  total.className = "grand-total-row";
  total.innerHTML = `
    <span class="item-name">Total (${(baseCurrency || "").toUpperCase()})</span>
    <span class="item-amount ${grandTotal < 0 ? "amount-negative" : "amount-positive"}">
      ${formatMoney(grandTotal, baseCurrency)}
    </span>
  `;
  els.accountsList.appendChild(total);
}

function renderBudgetForecast(budget) {
  els.budgetList.innerHTML = "";

  // Each item may have an `expense` or `income` budget analysis (or both).
  // Normalise to a flat list of renderable entries.
  const budgeted = [];
  for (const item of budget) {
    if (item.is_transfer) continue;
    if (item.expense && item.expense.total_forecast_amount !== 0) {
      budgeted.push({ item, analysis: item.expense, isIncome: false });
    } else if (item.income && item.income.total_forecast_amount !== 0) {
      budgeted.push({ item, analysis: item.income, isIncome: true });
    }
  }

  if (!budgeted.length) {
    els.budgetList.innerHTML = `<li class="item-name">No budgeted categories this month.</li>`;
    els.budgetTotal.innerHTML = "";
    return;
  }

  // Net totals: expenses add, income subtracts from the net spend figure.
  const totalActual = budgeted.reduce((sum, { analysis, isIncome }) =>
    sum + (isIncome ? -Math.abs(analysis.total_actual_amount) : Math.abs(analysis.total_actual_amount)), 0);
  const totalForecast = budgeted.reduce((sum, { analysis, isIncome }) =>
    sum + (isIncome ? -Math.abs(analysis.total_forecast_amount) : Math.abs(analysis.total_forecast_amount)), 0);
  renderBudgetTotal(totalActual, totalForecast, budgeted[0].analysis.currency_code);

  budgeted.forEach(({ item, analysis, isIncome }, i) => {
    const actual = Math.abs(analysis.total_actual_amount);
    const forecast = Math.abs(analysis.total_forecast_amount);
    const percent = forecast ? Math.min(100, (actual / forecast) * 100) : 0;
    // For expenses: over budget is bad. For income: under received is bad.
    const over = isIncome ? actual < forecast : actual > forecast;
    const color = item.category.colour || CATEGORY_COLORS[i % CATEGORY_COLORS.length];

    const li = document.createElement("li");
    li.className = "budget-row";
    li.innerHTML = `
      <div class="budget-meta">
        <span class="item-name"><span class="budget-dot" style="background:${color}"></span>${escapeHtml(item.category.title)}${isIncome ? ' <span class="budget-income-tag">income</span>' : ""}</span>
        <span class="item-amount ${over ? "amount-negative" : ""}">
          ${formatMoney(actual, analysis.currency_code)} / ${formatMoney(forecast, analysis.currency_code)}
        </span>
      </div>
      <div class="budget-bar-track">
        <div class="budget-bar-fill ${over ? "over" : ""}" style="width:${percent}%"></div>
      </div>
    `;
    els.budgetList.appendChild(li);
  });
}

function renderBudgetTotal(actual, forecast, currencyCode) {
  if (forecast === 0) {
    els.budgetTotal.innerHTML = "";
    return;
  }

  // With signed values, the bar only makes sense when forecast is positive (net spend).
  const percent = forecast > 0 ? Math.min(100, (actual / forecast) * 100) : 0;
  const over = forecast > 0 ? actual > forecast : actual < forecast;

  els.budgetTotal.innerHTML = `
    <div class="budget-total-meta">
      <span>Overall</span>
      <span class="${over ? "amount-negative" : ""}">
        ${formatMoney(actual, currencyCode)} / ${formatMoney(forecast, currencyCode)}
      </span>
    </div>
    <div class="budget-bar-track">
      <div class="budget-bar-fill ${over ? "over" : ""}" style="width:${percent}%"></div>
    </div>
  `;
}

function renderBudgetActual(categories) {
  els.budgetList.innerHTML = "";
  els.budgetTotal.innerHTML = "";

  if (!categories.length) {
    els.budgetList.innerHTML = `<li class="item-name">No spending recorded this month.</li>`;
    return;
  }

  categories.forEach((cat, i) => {
    const color = cat.colour || CATEGORY_COLORS[i % CATEGORY_COLORS.length];
    const li = document.createElement("li");
    li.className = "budget-row";
    li.innerHTML = `
      <div class="budget-meta">
        <span class="item-name"><span class="budget-dot" style="background:${color}"></span>${escapeHtml(cat.title)}</span>
        <span class="item-amount">${formatMoney(cat.amount, state.baseCurrency)}</span>
      </div>
    `;
    els.budgetList.appendChild(li);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

async function ensureCategoryMap() {
  if (state.categoryMap) return state.categoryMap;
  const categories = await apiFetch(`/users/${state.userId}/categories`, state.apiKey);
  const map = new Map();
  for (const category of categories) map.set(category.id, category);
  state.categoryMap = map;
  return map;
}

function topCategory(map, id) {
  let category = map.get(id);
  if (!category) return null;
  while (category.parent_id && map.has(category.parent_id)) {
    category = map.get(category.parent_id);
  }
  return category;
}

async function fetchMonthSpending(month) {
  const map = await ensureCategoryMap();
  const startDate = formatDateParam(month);
  const endDate = formatDateParam(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const totals = new Map();
  const perPage = 100;
  const maxPages = 10;

  for (let page = 1; page <= maxPages; page++) {
    const batch = await apiFetch(
      `/users/${state.userId}/transactions?start_date=${startDate}&end_date=${endDate}&type=debit&per_page=${perPage}&page=${page}`,
      state.apiKey
    );

    for (const tx of batch) {
      if (tx.is_transfer) continue;
      const amount = Math.abs(tx.amount_in_base_currency ?? tx.amount ?? 0);
      if (!amount) continue;

      let key, title, colour;
      if (tx.category) {
        const top = topCategory(map, tx.category.id) || tx.category;
        key = top.id;
        title = top.title;
        colour = top.colour;
      } else {
        key = "uncategorised";
        title = "Uncategorised";
        colour = "#999999";
      }

      const existing = totals.get(key) || { title, colour, amount: 0 };
      existing.amount += amount;
      totals.set(key, existing);
    }

    if (batch.length < perPage) break;
  }

  return [...totals.values()].sort((a, b) => b.amount - a.amount);
}

async function loadBudget() {
  els.budgetTitle.textContent = monthLabel(state.selectedMonth);
  const isCurrent = isSameMonth(state.selectedMonth, new Date());
  els.budgetModeNote.textContent = isCurrent ? "" : "Actual spending (PocketSmith only forecasts the current month)";

  if (isCurrent) {
    const budget = await apiFetch(`/users/${state.userId}/budget?roll_up=1`, state.apiKey);
    renderBudgetForecast(budget);
  } else {
    const categories = await fetchMonthSpending(state.selectedMonth);
    renderBudgetActual(categories);
  }
}

async function load() {
  showState("loading");

  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (!apiKey) {
    showError("Add your PocketSmith developer API key to get started.");
    return;
  }
  state.apiKey = apiKey;

  try {
    const me = await apiFetch("/me", apiKey);
    state.userId = me.id;
    state.baseCurrency = me.base_currency_code;

    const [accounts] = await Promise.all([
      apiFetch(`/users/${me.id}/accounts`, apiKey),
      loadBudget(),
    ]);

    renderAccounts(accounts, state.baseCurrency);

    els.updatedAt.textContent = `Updated ${new Date().toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    showState("content");
  } catch (err) {
    showError(err.message || "Something went wrong.");
  }
}

async function changeMonth(delta) {
  state.selectedMonth = startOfMonth(
    new Date(state.selectedMonth.getFullYear(), state.selectedMonth.getMonth() + delta, 1)
  );
  try {
    await loadBudget();
  } catch (err) {
    showError(err.message || "Something went wrong.");
  }
}

els.refreshBtn.addEventListener("click", load);
els.prevMonth.addEventListener("click", () => changeMonth(-1));
els.nextMonth.addEventListener("click", () => changeMonth(1));
els.openOptions.addEventListener("click", () => chrome.runtime.openOptionsPage());
els.settingsLink.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

load();
