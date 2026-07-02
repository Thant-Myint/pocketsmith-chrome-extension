# Chrome Web Store listing copy

Paste these directly into the Developer Dashboard when submitting.

## Short description (max 132 characters)

Quick lookup of your PocketSmith account balances and budget, side by side.

(75 characters)

## Detailed description

See your PocketSmith accounts and budget at a glance, without opening a browser tab.

PocketSmith Budget is a lightweight popup that shows:

- **Accounts**, grouped by type (bank, mortgages, etc.) and subtotaled per currency, with a grand total per currency. Zero-balance accounts are hidden.
- **Cards & Loans**, a separate panel for credit cards and other loans, grouped and subtotaled the same way.
- **Budget**, split into Incomes and Expenses with a running total for each, plus an overall Net Spend/Surplus bar — compared against your PocketSmith forecast, with progress bars showing what's on track and what's over.
- **Month navigation** — browse previous or future months. For months other than the current one, it shows actual spending per category matched against PocketSmith's own budget figures (PocketSmith's API only forecasts the current month).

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
Required to call the PocketSmith API directly from the browser to fetch the user's accounts, budget, and per-category spending trends. No other host is contacted.

## Data usage disclosure (Privacy practices tab)

**"What user data do you plan to collect from users now or in the future?" — checkboxes:**

- ☑ **Financial and payment information** — the extension fetches and displays the user's PocketSmith account balances, budget, and transactions.
- ☑ **Authentication information** — the user's PocketSmith developer API key (a credential) is stored in `chrome.storage.local`.
- ☐ Personally identifiable information — the `/me` API response includes name/email, but the extension never stores, displays, or transmits them; it only reads the user ID and base currency code.
- ☐ Health information, Personal communications, Location, Web history, User activity, Website content — none apply. No tracking, no content scripts, no analytics.

**"I certify that the following disclosures are true" — check all three:**

- ☑ I do not sell or transfer user data to third parties, apart from approved use cases — true; data only ever flows browser → api.pocketsmith.com via the user's own key, no developer-run server is involved.
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose — true.
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes — true.

## Support / contact email

thantzinmyint@gmail.com
