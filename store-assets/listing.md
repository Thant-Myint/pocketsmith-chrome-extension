# Chrome Web Store listing copy

Paste these directly into the Developer Dashboard when submitting.

## Short description (max 132 characters)

Quick lookup of your PocketSmith account balances and budget, side by side, with a spending pie chart.

(102 characters)

## Detailed description

See your PocketSmith accounts and budget at a glance, without opening a browser tab.

PocketSmith Budget is a lightweight popup that shows:

- **Account balances**, grouped by type (bank, credit cards, loans, etc.), with subtotals per group and a grand total converted to your base currency.
- **This month's budget**, compared against your PocketSmith forecast, with progress bars showing what's on track and what's over.
- **A spending pie chart** for any category breakdown.
- **Month navigation** — browse previous or future months. For months other than the current one, it shows actual spending per category (PocketSmith's API only forecasts the current month).

Setup takes under a minute: paste your PocketSmith developer API key (from PocketSmith → Settings → Security → Developer Keys) into the extension's settings page, and you're done.

Your API key is stored only on your device (chrome.storage.local) and is sent directly to api.pocketsmith.com — never to any server run by this extension's developer. See the privacy policy for details.

This is an independent, unofficial extension and is not affiliated with or endorsed by PocketSmith.

## Category

Productivity

## Language

English

## Privacy policy URL

https://thantzinmyint.github.io/pocketsmith-chrome-extension/privacy.html

## Single purpose description

(Required in the "Privacy practices" tab — describe the extension's single purpose.)

This extension's single purpose is to display a user's PocketSmith account balances and budget information in a browser popup, using the user's own PocketSmith developer API key.

## Permission justifications

**storage**
Used to save the user's PocketSmith developer API key locally on their device (chrome.storage.local), so they don't have to re-enter it every time they open the popup.

**host_permissions: https://api.pocketsmith.com/***
Required to call the PocketSmith API directly from the browser to fetch the user's accounts, categories, budget, and transactions. No other host is contacted.

## Data usage disclosure (Privacy practices tab)

- Does this extension collect or use any of the following: Personal communications, Location, Web history, User activity, Website content? **No.**
- Financial and payment information: PocketSmith account balance/budget/transaction data is fetched from the PocketSmith API using the user's own key, displayed in the popup, and never transmitted anywhere else or stored outside the user's device. If the dashboard requires disclosure here, describe it as: "Reads the user's own PocketSmith financial data via their API key, for display only; never transmitted to any server other than api.pocketsmith.com; not sold or shared."
- Certify compliance with the Developer Program Policies: Yes.

## Support / contact email

thantzinmyint@gmail.com
