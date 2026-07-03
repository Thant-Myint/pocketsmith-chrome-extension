// Shared currency-conversion math used by popup.js (dashboard + budget
// display). Conversion rides on PocketSmith's own per-account
// `current_balance_exchange_rate` (native currency -> base currency), so no
// external FX API or extra host permissions are needed.

// Builds a map of currency code (lowercase) -> rate to base currency, taken
// from whichever account holds each currency. The base currency itself is 1;
// PocketSmith reports `current_balance_exchange_rate: null` for accounts
// already in the base currency, so it can't be read directly from those.
export function buildExchangeRates(accounts, baseCurrency) {
  const rates = new Map();
  const base = (baseCurrency || "").toLowerCase();
  if (base) rates.set(base, 1);

  for (const account of accounts) {
    const currency = (account.currency_code || "").toLowerCase();
    if (!currency || rates.has(currency)) continue;
    const rate = account.current_balance_exchange_rate;
    if (typeof rate === "number" && rate > 0) rates.set(currency, rate);
  }

  return rates;
}

// Converts an amount from one currency to another via the base-currency rate
// map. Returns null if either currency's rate isn't known (e.g. no account
// currently holds that currency), so callers can fall back to leaving the
// amount in its native currency rather than showing a wrong number.
export function convertAmount(amount, fromCurrency, toCurrency, rates) {
  const from = (fromCurrency || "").toLowerCase();
  const to = (toCurrency || "").toLowerCase();
  if (!to || from === to) return amount;

  const fromRate = rates.get(from);
  const toRate = rates.get(to);
  if (!fromRate || !toRate) return null;

  return (amount * fromRate) / toRate;
}

// Returns a copy of `accounts` with balances converted into `targetCurrency`
// wherever a rate is known. Accounts whose currency can't be converted are
// left in their native currency so they don't silently disappear.
export function convertAccountsToCurrency(accounts, targetCurrency, rates) {
  if (!targetCurrency) return accounts;

  return accounts.map((account) => {
    const converted = convertAmount(account.current_balance, account.currency_code, targetCurrency, rates);
    if (converted === null) return account;
    return { ...account, currency_code: targetCurrency, current_balance: converted };
  });
}

// Returns a copy of a `/budget` (or reconstructed past-month) response with
// every expense/income analysis figure converted into `targetCurrency`.
// Budget figures are always reported in the account holder's base currency,
// so a single scalar rate applies across the whole response.
export function convertBudgetToCurrency(budget, targetCurrency, rates) {
  if (!targetCurrency) return budget;

  return budget.map((pkg) => {
    const converted = { ...pkg };
    for (const key of ["expense", "income"]) {
      const analysis = pkg[key];
      if (!analysis) continue;
      const rate = convertAmount(1, analysis.currency_code, targetCurrency, rates);
      if (rate === null) continue;
      converted[key] = {
        ...analysis,
        currency_code: targetCurrency,
        total_actual_amount: analysis.total_actual_amount * rate,
        total_forecast_amount: analysis.total_forecast_amount * rate,
      };
    }
    return converted;
  });
}
