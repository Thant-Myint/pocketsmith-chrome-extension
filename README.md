# PocketSmith Budget

Chrome extension popup for quick lookups of your PocketSmith account balances and budget status, side by side.

## Features

- **Accounts** — bank accounts and mortgages (with any account named "Home Loans" broken out into its own group), subtotaled per currency, with a grand total per currency. Zero-balance accounts are hidden.
- **Cards & Loans** — credit cards and other loans, grouped and subtotaled the same way as Accounts.
- **Budget** — a Net Spend/Surplus bar plus a per-category breakdown split into Incomes and Expenses, with `‹ ›` buttons to browse other months. Each section also gets its own bold Incomes/Expenses Total row when it has more than one budgeted category.
- Every month shows actual vs budgeted for each category, along with the signed variance (`+` favourable — under budget for expenses or above target for income; `−` unfavourable). The current month comes straight from PocketSmith's budget forecast; past months are reconstructed per category so the figures match PocketSmith's own budget page (actuals with refunds netted).

## Setup

1. Get a developer API key from PocketSmith: **Settings → Security → Developer Keys** (or https://my.pocketsmith.com/security).
2. Load the extension:
   - Open `chrome://extensions`
   - Enable **Developer mode** (top right)
   - Click **Load unpacked** and select this folder
3. Click the extension icon, then **Open Settings** to paste in your API key.
4. Click the icon again to see your balances and budget.

## Notes

- The API key is stored locally via `chrome.storage.local` and only ever sent to `api.pocketsmith.com`.
- The current month's budget comes from PocketSmith's `budget` endpoint (rolled up by parent category). Past months use the `trend_analysis` endpoint per budgeted category — the `budget` endpoint only reports the current forecast period, so each category's subtree is queried across all scenarios for the selected month.
