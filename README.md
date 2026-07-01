# PocketSmith Budget

Chrome extension popup for quick lookups of your PocketSmith account balances and this month's budget status.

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
- Budget data comes from PocketSmith's `budget_summary` endpoint for the current calendar month.
