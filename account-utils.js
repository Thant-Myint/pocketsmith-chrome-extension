// Shared account grouping used by both popup.js (dashboard) and options.js
// (the account-visibility picker), so both stay in sync on how accounts are
// classified and grouped into the "Accounts" vs "Cards & Loans" panels.

export const ACCOUNT_TYPE_LABELS = {
  bank: "Banks",
  mortgage: "Mortgages",
  home_loans: "Home Loans",
  credits: "Credit Cards",
  loans: "Loans",
  cash: "Cash",
  stocks: "Stocks",
  vehicle: "Vehicles",
  property: "Property",
  insurance: "Insurance",
  other_asset: "Other Assets",
  other_liability: "Other Liabilities",
};

export const ACCOUNT_TYPE_ORDER = Object.keys(ACCOUNT_TYPE_LABELS);

// Types shown in the "Cards & Loans" panel; every other type (including any
// not explicitly listed in ACCOUNT_TYPE_LABELS) falls into the "Accounts" panel,
// so no account type can be silently dropped from the dashboard.
export const PANEL_DEBT_TYPES = ["credits", "loans"];

export function isHomeLoanAccount(account) {
  return account.type === "loans" && (account.title || "").trim().toLowerCase() === "home loans";
}

// Reclassifies the dedicated "Home Loans" account so it groups on its own,
// then splits accounts into the two dashboard panels.
export function splitAccountsIntoPanels(accounts) {
  const normalized = accounts.map((account) =>
    isHomeLoanAccount(account) ? { ...account, type: "home_loans" } : account
  );

  return {
    accountsPanel: normalized.filter((account) => !PANEL_DEBT_TYPES.includes(account.type)),
    debtsPanel: normalized.filter((account) => PANEL_DEBT_TYPES.includes(account.type)),
  };
}

// Groups accounts by type, ordered per ACCOUNT_TYPE_ORDER (unknown types sort last).
export function groupAccountsByType(accounts) {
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

  return orderedTypes.map((type) => ({
    type,
    label: ACCOUNT_TYPE_LABELS[type] || type,
    accounts: groups.get(type),
  }));
}
