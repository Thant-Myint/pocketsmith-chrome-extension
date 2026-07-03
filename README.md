# PocketSmith Budget

Chrome extension popup for quick lookups of your PocketSmith account balances and budget status, side by side.

## Features

- **Accounts** — bank accounts and mortgages (with any account named "Home Loans" broken out into its own group), subtotaled per currency, with a grand total per currency. Zero-balance accounts are hidden, and any account can be excluded from the dashboard entirely via Settings.
- **Cards & Loans** — credit cards and other loans, grouped and subtotaled the same way as Accounts.
- **Budget** — a Net Spend/Surplus bar plus a per-category breakdown split into Incomes and Expenses, with `‹ ›` buttons to browse other months. Each section also gets its own bold Incomes/Expenses Total row when it has more than one budgeted category. Any category can be excluded from the dashboard (and the toolbar badge's pace calculation) via Settings.
- Every month shows actual vs budgeted for each category, along with the signed variance (`+` favourable — under budget for expenses or above target for income; `−` unfavourable). The current month comes straight from PocketSmith's budget forecast; past months are reconstructed per category so the figures match PocketSmith's own budget page (actuals with refunds netted).

## Setup

1. Get a developer API key from PocketSmith: **Settings → Security → Developer Keys** (or https://my.pocketsmith.com/security).
2. Load the extension:
   - Open `chrome://extensions`
   - Enable **Developer mode** (top right)
   - Click **Load unpacked** and select this folder
3. Click the extension icon, then **Open Settings** to paste in your API key.
4. Click the icon again to see your balances and budget.

## Development

- Extension code lives at the repo root (`popup.*`, `options.*`, shared `*-utils.js`, and `background.js`).
- PWA code lives in `pwa/` and reuses the same shared utility modules as the extension.
- This project currently calls `https://api.pocketsmith.com/v2` directly from the client (extension and PWA). There is no backend service in this repository.

## PWA (beta)

The dashboard also runs as an installable web app, so the same snapshot is reachable from any browser, phone, or desktop — not just Chrome. It lives in `pwa/` and reuses `account-utils.js`, `budget-utils.js`, and `currency-utils.js` unchanged from the extension. Feature set matches the extension: Accounts, Cards & Loans, Budget with month navigation, the currency-conversion toggle, the "+ Cash" transaction form, and a Settings page (`pwa/settings.html`) for the API key, cash account, currency pair, and per-account/per-category dashboard visibility.

To try it locally: serve the repo root with any static file server (e.g. `python3 -m http.server`) and open `/pwa/index.html`. It talks directly to `api.pocketsmith.com` from the browser (PocketSmith's API allows cross-origin requests), so no backend is needed. Settings are stored in `localStorage` rather than `chrome.storage.local`.

## Store Assets & Packaging

Use the script below to regenerate Chrome Web Store screenshots and rebuild the extension zip:

```bash
./scripts/render-store-assets.sh
```

What it does:

- Uses a local Chrome/Chromium binary (or `CHROME_PATH` if set) to render `store-assets/screenshot1.html` and `store-assets/screenshot2.html` into PNGs.
- Reads the current extension version from `manifest.json`.
- Rebuilds `store-assets/pocketsmith-budget-v<version>.zip` from the extension files and icons.

Generated outputs:

- `store-assets/screenshot1.png`
- `store-assets/screenshot2.png`
- `store-assets/pocketsmith-budget-v2.7.0.zip` (versioned filename changes with `manifest.json`)

## Version History

- **2.7.0** — Bring the PWA to feature parity with the extension: a Settings page (API key, cash account, currency pair, dashboard account/category visibility), the currency-conversion toggle, and the "+ Cash" transaction form. No changes to the extension itself.
- **2.6.0** — Add a read-only PWA dashboard (`pwa/`) covering Accounts, Cards & Loans, and Budget with month navigation, installable from any browser on desktop or mobile. No changes to the extension itself.
- **2.5.0** — Add a "Dashboard Budget Categories" setting to choose which budgeted categories appear on the popup's budget panel, grouped as Incomes and Expenses like the dashboard. All categories are shown by default, and the toolbar badge's pace status now reflects the same picks.
- **2.4.0** — Add a "Dashboard Accounts" setting to choose which accounts appear on the popup, laid out in the same Accounts / Cards & Loans columns as the dashboard. All accounts are shown by default.
- **2.3.0** — The cash account setting no longer defaults to an arbitrary account; the "+ Cash" button is greyed out with a tooltip until a cash account is chosen in Settings.
- **2.2.0** — Add a "+ Cash" button to record manual cash transactions (payee, amount, category, backdatable date) directly to PocketSmith, with a configurable cash account in Settings.
- **2.1.1** — Fix non-zero account balances (e.g. cash-type accounts) being silently dropped from the dashboard.
- **2.1.0** — Add a pace-adjusted budget status badge (colour + %) to the toolbar icon, backed by a background service worker.
- **2.0.0** — Redesign the popup with side-by-side Accounts / Cards & Loans / Budget columns, per-currency subtotals, an overall budget status bar, rounded whole-dollar amounts, and section totals for multi-category budgets.
- **1.0.0** — Initial release: PocketSmith account balances and monthly budget lookup popup.

## Notes

- The API key is stored locally via `chrome.storage.local` and only ever sent to `api.pocketsmith.com`.
- The current month's budget comes from PocketSmith's `budget` endpoint (rolled up by parent category). Past months use the `trend_analysis` endpoint per budgeted category — the `budget` endpoint only reports the current forecast period, so each category's subtree is queried across all scenarios for the selected month.
