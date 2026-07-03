import { computeBudgetTotals, partitionBudgetItems, filterBudgetByHiddenCategories } from "./budget-utils.js";
import { splitAccountsIntoPanels, groupAccountsByType } from "./account-utils.js";
import { buildExchangeRates, convertAccountsToCurrency, convertBudgetToCurrency } from "./currency-utils.js";

const API_BASE = "https://api.pocketsmith.com/v2";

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
  openOptions: document.getElementById("open-options"),
  settingsLink: document.getElementById("settings-link"),
  addCashBtn: document.getElementById("add-cash-btn"),
  currencyToggleBtn: document.getElementById("currency-toggle-btn"),
  addCashOverlay: document.getElementById("add-cash-overlay"),
  addCashForm: document.getElementById("add-cash-form"),
  cashPayee: document.getElementById("cash-payee"),
  cashType: document.getElementById("cash-type"),
  cashAmount: document.getElementById("cash-amount"),
  cashCategory: document.getElementById("cash-category"),
  cashDate: document.getElementById("cash-date"),
  cashError: document.getElementById("cash-error"),
  cashSaveBtn: document.getElementById("cash-save-btn"),
  cashCancelBtn: document.getElementById("cash-cancel-btn"),
};

const state = {
  apiKey: null,
  userId: null,
  baseCurrency: null,
  selectedMonth: startOfMonth(new Date()),
  budgetStructure: null,
  scenarioIds: null,
  cashAccountId: null,
  categories: null,
  hiddenBudgetCategoryIds: new Set(),
  hiddenAccountIds: new Set(),
  rawAccounts: [],
  rawBudget: null,
  exchangeRates: new Map(),
  currencyA: null,
  currencyB: null,
  displayCurrency: null,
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

async function apiPost(path, apiKey, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "X-Developer-Key": apiKey,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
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
// Positive means under budget for expenses / above target for income.
function formatDiff(diff, currencyCode) {
  return `${diff >= 0 ? "+" : "-"}${formatMoney(Math.abs(diff), currencyCode)}`;
}

// Applies the current display-currency toggle (if any) and re-renders the
// accounts panels from the last-fetched raw account data. Safe to call
// repeatedly with no API calls — used both after a fresh load and when the
// user cycles the currency toggle.
function renderAccountsDisplay() {
  const accounts = convertAccountsToCurrency(state.rawAccounts, state.displayCurrency, state.exchangeRates);
  renderAccounts(accounts, state.displayCurrency || state.baseCurrency, state.hiddenAccountIds);
}

// Same idea as renderAccountsDisplay(), but for the budget panel.
function renderBudgetDisplay() {
  if (!state.rawBudget) return;
  const budget = convertBudgetToCurrency(state.rawBudget, state.displayCurrency, state.exchangeRates);
  renderBudgetForecast(filterBudgetByHiddenCategories(budget, state.hiddenBudgetCategoryIds));
}

// Shows/hides the header currency toggle and updates its label based on the
// configured currency pair (from Settings) and the currently active choice.
function updateCurrencyToggle() {
  const hasPair = Boolean(state.currencyA && state.currencyB && state.currencyA !== state.currencyB);
  els.currencyToggleBtn.classList.toggle("hidden", !hasPair);
  if (!hasPair) {
    state.displayCurrency = null;
    return;
  }

  if (state.displayCurrency && state.displayCurrency !== state.currencyA && state.displayCurrency !== state.currencyB) {
    state.displayCurrency = null;
  }

  els.currencyToggleBtn.textContent = state.displayCurrency
    ? `⇄ ${state.displayCurrency.toUpperCase()}`
    : `⇄ ${state.currencyA.toUpperCase()}/${state.currencyB.toUpperCase()}`;
  els.currencyToggleBtn.title = state.displayCurrency
    ? `Showing amounts converted to ${state.displayCurrency.toUpperCase()}. Click to cycle.`
    : `Click to show all amounts converted to ${state.currencyA.toUpperCase()} or ${state.currencyB.toUpperCase()}.`;
}

// Cycles: native (mixed currencies) -> Currency A -> Currency B -> native.
async function cycleDisplayCurrency() {
  if (!(state.currencyA && state.currencyB)) return;

  const order = [null, state.currencyA, state.currencyB];
  const idx = order.indexOf(state.displayCurrency);
  state.displayCurrency = order[(idx + 1) % order.length];

  await chrome.storage.local.set({ activeDisplayCurrency: state.displayCurrency || "" });
  updateCurrencyToggle();
  renderAccountsDisplay();
  renderBudgetDisplay();
}

function renderAccounts(accounts, baseCurrency, hiddenAccountIds) {
  const visibleAccounts = accounts.filter((account) => !hiddenAccountIds.has(String(account.id)));

  const nonZeroAccounts = visibleAccounts.filter((account) => {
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
      // For expenses: over budget is bad. For income: under received is bad.
      const over = isIncome ? actual < forecast : actual > forecast;
      // Favourable variance is positive: money left for expenses, surplus for income.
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

  // When net is negative, income exceeds expenses — display as a surplus.
  const isSurplus = forecast < 0;
  const displayActual = Math.abs(actual);
  const displayForecast = Math.abs(forecast);
  const label = isSurplus ? "Net Surplus" : "Net Spend";

  // Bar: how much of the planned surplus/spend has been realised.
  const percent = displayForecast ? Math.min(100, (displayActual / displayForecast) * 100) : 0;
  // Over budget (spend) or under surplus (income) — both are unfavourable.
  const unfavourable = isSurplus ? displayActual < displayForecast : displayActual > displayForecast;
  // Favourable variance is positive: spending under plan or surplus above plan.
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

// Flattens the category tree into a depth-ordered list for a <select>,
// skipping transfer categories (not meaningful for a manual cash entry).
function flattenCategories(categories, depth = 0) {
  const flat = [];
  for (const category of categories) {
    if (!category.is_transfer) flat.push({ id: category.id, title: category.title, depth });
    flat.push(...flattenCategories(category.children || [], depth + 1));
  }
  return flat;
}

async function getCategories() {
  if (state.categories) return state.categories;
  const categories = await apiFetch(`/users/${state.userId}/categories`, state.apiKey);
  state.categories = flattenCategories(categories);
  return state.categories;
}

function updateAddCashButtonState() {
  if (!state.apiKey) {
    els.addCashBtn.disabled = false;
    els.addCashBtn.title = "Add cash transaction";
  } else if (!state.cashAccountId) {
    els.addCashBtn.disabled = true;
    els.addCashBtn.title = "Select a cash account in Settings first";
  } else {
    els.addCashBtn.disabled = false;
    els.addCashBtn.title = "Add cash transaction";
  }
}

async function openAddCashModal() {
  if (!state.apiKey) {
    chrome.runtime.openOptionsPage();
    return;
  }

  els.cashError.classList.add("hidden");
  els.cashError.textContent = "";
  els.addCashForm.reset();
  els.cashDate.value = formatDateParam(new Date());

  els.cashCategory.innerHTML = `<option value="">Loading…</option>`;
  els.addCashOverlay.classList.remove("hidden");

  try {
    const categories = await getCategories();
    const { lastCategoryId } = await chrome.storage.local.get("lastCategoryId");
    els.cashCategory.innerHTML = categories
      .map((c) => `<option value="${c.id}">${"  ".repeat(c.depth)}${escapeHtml(c.title)}</option>`)
      .join("");
    if (lastCategoryId && categories.some((c) => String(c.id) === String(lastCategoryId))) {
      els.cashCategory.value = lastCategoryId;
    }
  } catch (err) {
    els.cashError.textContent = err.message || "Failed to load categories.";
    els.cashError.classList.remove("hidden");
  }
}

function closeAddCashModal() {
  els.addCashOverlay.classList.add("hidden");
}

async function handleAddCashSubmit(e) {
  e.preventDefault();
  els.cashError.classList.add("hidden");
  els.cashError.textContent = "";

  if (!state.cashAccountId) {
    els.cashError.textContent = "Set a cash account in Settings first.";
    els.cashError.classList.remove("hidden");
    return;
  }

  const payee = els.cashPayee.value.trim();
  const amount = parseFloat(els.cashAmount.value);
  const categoryId = els.cashCategory.value;
  const date = els.cashDate.value;

  if (!payee || !Number.isFinite(amount) || amount <= 0 || !categoryId || !date) {
    els.cashError.textContent = "Please fill in all fields with a valid amount.";
    els.cashError.classList.remove("hidden");
    return;
  }

  const signedAmount = els.cashType.value === "expense" ? -Math.abs(amount) : Math.abs(amount);

  els.cashSaveBtn.disabled = true;
  els.cashSaveBtn.textContent = "Saving…";

  try {
    await apiPost(`/transaction_accounts/${state.cashAccountId}/transactions`, state.apiKey, {
      payee,
      amount: signedAmount,
      date,
      category_id: Number(categoryId),
    });
    await chrome.storage.local.set({ lastCategoryId: categoryId });
    closeAddCashModal();
    await load();
  } catch (err) {
    els.cashError.textContent = err.message || "Something went wrong.";
    els.cashError.classList.remove("hidden");
  } finally {
    els.cashSaveBtn.disabled = false;
    els.cashSaveBtn.textContent = "Save";
  }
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

// trend_analysis requires the scenarios to analyse across; they live on each
// account. Fetch and cache them (seeded by load() to avoid a duplicate call).
async function getScenarioIds() {
  if (state.scenarioIds) return state.scenarioIds;
  const accounts = await apiFetch(`/users/${state.userId}/accounts`, state.apiKey);
  state.scenarioIds = scenarioIdsFromAccounts(accounts);
  return state.scenarioIds;
}

// Rebuild budget packages for a past month. `/budget` only reports the current
// forecast period, so for each budgeted top-level category we ask trend_analysis
// for its subtree over the selected month. This returns PocketSmith's own actual
// (refunds netted) and the period forecast, matching the current-month view.
async function fetchPastBudget(month) {
  const [structure, scenarios] = await Promise.all([getBudgetStructure(), getScenarioIds()]);
  const startDate = formatDateParam(month);
  const endDate = formatDateParam(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const scenarioParam = scenarios.join(",");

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
  renderBudgetDisplay();
}

async function load() {
  showState("loading");

  const {
    apiKey,
    cashTransactionAccountId,
    hiddenDashboardAccountIds,
    hiddenBudgetCategoryIds,
    currencyConversionA,
    currencyConversionB,
    activeDisplayCurrency,
  } = await chrome.storage.local.get([
    "apiKey",
    "cashTransactionAccountId",
    "hiddenDashboardAccountIds",
    "hiddenBudgetCategoryIds",
    "currencyConversionA",
    "currencyConversionB",
    "activeDisplayCurrency",
  ]);
  state.apiKey = apiKey || null;
  state.cashAccountId = cashTransactionAccountId || null;
  state.hiddenBudgetCategoryIds = new Set(hiddenBudgetCategoryIds || []);
  state.hiddenAccountIds = new Set(hiddenDashboardAccountIds || []);
  state.currencyA = currencyConversionA || null;
  state.currencyB = currencyConversionB || null;
  state.displayCurrency = activeDisplayCurrency || null;
  updateAddCashButtonState();

  if (!apiKey) {
    showError("Add your PocketSmith developer API key to get started.");
    return;
  }
  state.budgetStructure = null;
  state.scenarioIds = null;
  state.categories = null;

  try {
    const me = await apiFetch("/me", apiKey);
    state.userId = me.id;
    state.baseCurrency = me.base_currency_code;

    const [accounts] = await Promise.all([
      apiFetch(`/users/${me.id}/accounts`, apiKey),
      loadBudget(),
    ]);

    state.scenarioIds = scenarioIdsFromAccounts(accounts);
    state.rawAccounts = accounts;
    state.exchangeRates = buildExchangeRates(accounts, state.baseCurrency);
    updateCurrencyToggle();
    renderAccountsDisplay();
    // Budget may have rendered (in loadBudget, above) before exchangeRates was
    // ready — re-render now that it's guaranteed to reflect the final rates.
    renderBudgetDisplay();

    els.updatedAt.textContent = `Updated ${new Date().toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    showState("content");
    chrome.runtime.sendMessage({ type: "refresh-badge" });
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
els.currencyToggleBtn.addEventListener("click", cycleDisplayCurrency);
els.addCashBtn.addEventListener("click", openAddCashModal);
els.cashCancelBtn.addEventListener("click", closeAddCashModal);
els.addCashForm.addEventListener("submit", handleAddCashSubmit);
els.addCashOverlay.addEventListener("click", (e) => {
  if (e.target === els.addCashOverlay) closeAddCashModal();
});

load();
