import { computeBudgetTotals, partitionBudgetItems } from "../budget-utils.js";
import { splitAccountsIntoPanels, groupAccountsByType } from "../account-utils.js";

const API_BASE = "https://api.pocketsmith.com/v2";
const SETTINGS_KEY = "pocketsmithPwaSettings";

const els = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  errorMessage: document.getElementById("error-message"),
  content: document.getElementById("content"),
  accountsList: document.getElementById("accounts-list"),
  debtsList: document.getElementById("debts-list"),
  budgetList: document.getElementById("budget-list"),
  budgetTitle: document.getElementById("budget-title"),
  budgetModeNote: document.getElementById("budget-mode-note"),
  budgetTotal: document.getElementById("budget-total"),
  prevMonth: document.getElementById("prev-month"),
  nextMonth: document.getElementById("next-month"),
  updatedAt: document.getElementById("updated-at"),
  refreshBtn: document.getElementById("refresh-btn"),
  openSettings: document.getElementById("open-settings"),
  settingsLink: document.getElementById("settings-link"),
  settingsOverlay: document.getElementById("settings-overlay"),
  settingsForm: document.getElementById("settings-form"),
  apiKeyInput: document.getElementById("api-key-input"),
  settingsError: document.getElementById("settings-error"),
  settingsSaveBtn: document.getElementById("settings-save-btn"),
  settingsCancelBtn: document.getElementById("settings-cancel-btn"),
};

const state = {
  apiKey: null,
  userId: null,
  baseCurrency: null,
  selectedMonth: startOfMonth(new Date()),
  budgetStructure: null,
  scenarioIds: null,
  rawBudget: null,
};

const CATEGORY_COLORS = [
  "#22875a", "#2d9cdb", "#f2994a", "#eb5757", "#9b51e0",
  "#f2c94c", "#27ae60", "#56ccf2", "#bb6bd9", "#219653",
];

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveSettings(partial) {
  const current = loadSettings();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, ...partial }));
}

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
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return Math.round(amount).toString();
  }
}

// Signed variance, e.g. "+$300" (favourable) or "-$88" (unfavourable).
function formatDiff(diff, currencyCode) {
  return `${diff >= 0 ? "+" : "-"}${formatMoney(Math.abs(diff), currencyCode)}`;
}

function renderAccounts(accounts, baseCurrency) {
  const nonZeroAccounts = accounts.filter((account) => {
    const balance = account.current_balance ?? 0;
    return Math.abs(balance) > 1e-9;
  });

  const { accountsPanel, debtsPanel } = splitAccountsIntoPanels(nonZeroAccounts);

  renderAccountPanel(els.accountsList, accountsPanel, baseCurrency);
  renderAccountPanel(els.debtsList, debtsPanel, baseCurrency);
}

function renderAccountPanel(listEl, accounts, baseCurrency) {
  listEl.innerHTML = "";
  if (!accounts.length) {
    listEl.innerHTML = `<li class="item-name">No accounts found.</li>`;
    return;
  }

  const grandTotalsByCurrency = new Map();

  for (const { label, accounts: group } of groupAccountsByType(accounts)) {
    const heading = document.createElement("li");
    heading.className = "group-heading";
    heading.textContent = label;
    listEl.appendChild(heading);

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
        listEl.appendChild(li);
      }

      const existingCurrencyTotal = grandTotalsByCurrency.get(currency) ?? 0;
      grandTotalsByCurrency.set(currency, existingCurrencyTotal + currencyTotal);

      const subtotal = document.createElement("li");
      subtotal.className = "subtotal-row";
      subtotal.innerHTML = `
        <span class="item-name">Subtotal (${currency})</span>
        <span class="item-amount ${currencyTotal < 0 ? "amount-negative" : ""}">
          ${formatMoney(currencyTotal, currency)}
        </span>
      `;
      listEl.appendChild(subtotal);
    }
  }

  const orderedGrandTotals = [...grandTotalsByCurrency.entries()].sort(
    (a, b) => Math.abs(b[1]) - Math.abs(a[1])
  );

  orderedGrandTotals.forEach(([currency, totalAmount], idx) => {
    const total = document.createElement("li");
    total.className = `grand-total-row${idx > 0 ? " grand-total-row-extra" : ""}`;
    total.innerHTML = `
      <span class="item-name">Total (${currency})</span>
      <span class="item-amount ${totalAmount < 0 ? "amount-negative" : "amount-positive"}">
        ${formatMoney(totalAmount, currency)}
      </span>
    `;
    listEl.appendChild(total);
  });
}

function renderBudgetForecast(budget) {
  els.budgetList.innerHTML = "";

  const { incomes, expenses } = partitionBudgetItems(budget);
  const budgeted = [...incomes, ...expenses];

  if (!budgeted.length) {
    els.budgetList.innerHTML = `<li class="item-name">No budgeted categories this month.</li>`;
    els.budgetTotal.innerHTML = "";
    return;
  }

  const { totalActual, totalForecast } = computeBudgetTotals(budget);
  renderBudgetTotal(totalActual, totalForecast, budgeted[0].analysis.currency_code);

  const renderSection = (entries, label, colorOffset) => {
    if (!entries.length) return;
    const heading = document.createElement("li");
    heading.className = "group-heading";
    heading.textContent = label;
    els.budgetList.appendChild(heading);

    entries.forEach(({ item, analysis, isIncome }, i) => {
      const actual = Math.abs(analysis.total_actual_amount);
      const forecast = Math.abs(analysis.total_forecast_amount);
      const percent = forecast ? Math.min(100, (actual / forecast) * 100) : 0;
      const over = isIncome ? actual < forecast : actual > forecast;
      const diff = isIncome ? actual - forecast : forecast - actual;
      const color = item.category.colour || CATEGORY_COLORS[(colorOffset + i) % CATEGORY_COLORS.length];

      const li = document.createElement("li");
      li.className = "budget-row";
      li.innerHTML = `
        <div class="budget-meta">
          <span class="item-name"><span class="budget-dot" style="background:${color}"></span>${escapeHtml(item.category.title)}</span>
          <span class="item-amount budget-amount-line ${over ? "amount-negative" : ""}">
            <span>${formatMoney(actual, analysis.currency_code)} / ${formatMoney(forecast, analysis.currency_code)}</span>
            <span class="budget-diff ${diff >= 0 ? "amount-positive" : "amount-negative"}">${formatDiff(diff, analysis.currency_code)}</span>
          </span>
        </div>
        <div class="budget-bar-track">
          <div class="budget-bar-fill ${over ? "over" : ""}" style="width:${percent}%"></div>
        </div>
      `;
      els.budgetList.appendChild(li);
    });

    if (entries.length > 1) {
      const isIncome = entries[0].isIncome;
      const totalActual = entries.reduce((sum, { analysis }) => sum + Math.abs(analysis.total_actual_amount), 0);
      const totalForecast = entries.reduce((sum, { analysis }) => sum + Math.abs(analysis.total_forecast_amount), 0);
      const over = isIncome ? totalActual < totalForecast : totalActual > totalForecast;
      const diff = isIncome ? totalActual - totalForecast : totalForecast - totalActual;
      const currencyCode = entries[0].analysis.currency_code;

      const subtotal = document.createElement("li");
      subtotal.className = "budget-row budget-subtotal-row";
      subtotal.innerHTML = `
        <div class="budget-meta">
          <span class="item-name">${label} Total</span>
          <span class="item-amount budget-amount-line ${over ? "amount-negative" : ""}">
            <span>${formatMoney(totalActual, currencyCode)} / ${formatMoney(totalForecast, currencyCode)}</span>
            <span class="budget-diff ${diff >= 0 ? "amount-positive" : "amount-negative"}">${formatDiff(diff, currencyCode)}</span>
          </span>
        </div>
      `;
      els.budgetList.appendChild(subtotal);
    }
  };

  renderSection(incomes, "Incomes", 0);
  renderSection(expenses, "Expenses", incomes.length);
}

function renderBudgetTotal(actual, forecast, currencyCode) {
  if (forecast === 0) {
    els.budgetTotal.innerHTML = "";
    return;
  }

  const isSurplus = forecast < 0;
  const displayActual = Math.abs(actual);
  const displayForecast = Math.abs(forecast);
  const label = isSurplus ? "Net Surplus" : "Net Spend";

  const percent = displayForecast ? Math.min(100, (displayActual / displayForecast) * 100) : 0;
  const unfavourable = isSurplus ? displayActual < displayForecast : displayActual > displayForecast;
  const diff = isSurplus ? displayActual - displayForecast : displayForecast - displayActual;

  els.budgetTotal.innerHTML = `
    <div class="budget-total-meta">
      <span>${label}</span>
      <span class="budget-amount-line ${unfavourable ? "amount-negative" : "amount-positive"}">
        <span>${formatMoney(displayActual, currencyCode)} / ${formatMoney(displayForecast, currencyCode)}</span>
        <span class="budget-diff">${formatDiff(diff, currencyCode)}</span>
      </span>
    </div>
    <div class="budget-bar-track">
      <div class="budget-bar-fill ${unfavourable ? "over" : ""}" style="width:${percent}%"></div>
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// The budget structure (which categories are budgeted, income vs expense) is
// month-independent, so fetch it once. `/budget` always returns figures for the
// current forecast period; past months need trend_analysis for their actuals.
async function getBudgetStructure() {
  if (state.budgetStructure) return state.budgetStructure;
  state.budgetStructure = await apiFetch(`/users/${state.userId}/budget?roll_up=1`, state.apiKey);
  return state.budgetStructure;
}

function flattenCategoryIds(category) {
  const ids = [category.id];
  for (const child of category.children || []) {
    ids.push(...flattenCategoryIds(child));
  }
  return ids;
}

function scenarioIdsFromAccounts(accounts) {
  const ids = new Set();
  for (const account of accounts) {
    for (const scenario of account.scenarios || []) ids.add(scenario.id);
  }
  return [...ids];
}

// Rebuild budget packages for a past month. `/budget` only reports the current
// forecast period, so for each budgeted top-level category we ask trend_analysis
// for its subtree over the selected month.
async function fetchPastBudget(month) {
  const structure = await getBudgetStructure();
  const startDate = formatDateParam(month);
  const endDate = formatDateParam(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const scenarioParam = (state.scenarioIds || []).join(",");

  const packages = await Promise.all(
    structure.map(async (pkg) => {
      const ids = flattenCategoryIds(pkg.category).join(",");
      const analysis = await apiFetch(
        `/users/${state.userId}/trend_analysis?period=months&interval=1&start_date=${startDate}&end_date=${endDate}&categories=${ids}&scenarios=${scenarioParam}`,
        state.apiKey
      ).catch(() => null);
      if (!analysis) return null;
      return {
        category: pkg.category,
        is_transfer: pkg.is_transfer,
        expense: analysis.expense,
        income: analysis.income,
      };
    })
  );

  return packages.filter(Boolean);
}

async function loadBudget() {
  els.budgetTitle.textContent = monthLabel(state.selectedMonth);
  const isCurrent = isSameMonth(state.selectedMonth, new Date());
  els.budgetModeNote.textContent = isCurrent ? "" : "Actual vs budget";

  state.rawBudget = isCurrent ? await getBudgetStructure() : await fetchPastBudget(state.selectedMonth);
  renderBudgetForecast(state.rawBudget);
}

async function load() {
  showState("loading");

  const { apiKey } = loadSettings();
  state.apiKey = apiKey || null;

  if (!state.apiKey) {
    showError("Add your PocketSmith developer API key to get started.");
    return;
  }
  state.budgetStructure = null;
  state.scenarioIds = null;

  try {
    const me = await apiFetch("/me", state.apiKey);
    state.userId = me.id;
    state.baseCurrency = me.base_currency_code;

    const [accounts] = await Promise.all([
      apiFetch(`/users/${me.id}/accounts`, state.apiKey),
      loadBudget(),
    ]);

    state.scenarioIds = scenarioIdsFromAccounts(accounts);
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

function openSettingsModal() {
  els.settingsError.classList.add("hidden");
  els.settingsError.textContent = "";
  els.apiKeyInput.value = loadSettings().apiKey || "";
  els.settingsOverlay.classList.remove("hidden");
}

function closeSettingsModal() {
  els.settingsOverlay.classList.add("hidden");
}

function handleSettingsSubmit(e) {
  e.preventDefault();
  const apiKey = els.apiKeyInput.value.trim();
  if (!apiKey) {
    els.settingsError.textContent = "Please enter an API key.";
    els.settingsError.classList.remove("hidden");
    return;
  }
  saveSettings({ apiKey });
  closeSettingsModal();
  load();
}

els.refreshBtn.addEventListener("click", load);
els.prevMonth.addEventListener("click", () => changeMonth(-1));
els.nextMonth.addEventListener("click", () => changeMonth(1));
els.openSettings.addEventListener("click", openSettingsModal);
els.settingsLink.addEventListener("click", (e) => {
  e.preventDefault();
  openSettingsModal();
});
els.settingsCancelBtn.addEventListener("click", closeSettingsModal);
els.settingsForm.addEventListener("submit", handleSettingsSubmit);
els.settingsOverlay.addEventListener("click", (e) => {
  if (e.target === els.settingsOverlay) closeSettingsModal();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  });
}

load();
