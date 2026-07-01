# PocketSmith Budget

Chrome extension popup for quick lookups of your PocketSmith account balances and budget status, side by side.

## Features

- **Accounts** — balances grouped by type (bank, cash, credit cards, loans, etc.), then subtotaled per currency within each group, with a grand total converted to your base currency.
- **Budget** — an overall progress bar plus a per-category breakdown, with `‹ ›` buttons to browse other months.
- For the current month, the overall bar and each category show actual spend against their PocketSmith forecast. Other months show actual spend only, grouped by top-level category, since PocketSmith's API only forecasts the current month.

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
- The current month's budget comes from PocketSmith's `budget` endpoint (rolled up by parent category). Other months are computed from that month's transactions grouped by top-level category, since PocketSmith has no endpoint for a specific month's per-category budget.
