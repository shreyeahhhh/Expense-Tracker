# Personal Expense Tracker MVP

Small local web app for the practical-test brief. It is dependency-free and stores expenses in the browser with `localStorage`.

## Run

Recommended:

```bash
node server.js
```

Then open:

```text
http://127.0.0.1:8000
```

Fallback: open `index.html` directly in a browser. The app still works, but browser storage behavior for `file:` pages can vary, so the local server is the safer option.

## What is done

- Redesigned dashboard UI inspired by modern finance/Figma dashboard patterns: side rail, card-style entry area, transaction ledger, search/filter bar, monthly bar chart, and category spend cards.
- Market-inspired planning layer: monthly income, savings goal, per-category budgets, recurring services/subscriptions, safe-to-spend balance, budget usage cards, and CSV import/export.
- Add an expense with title, amount, category, date, and optional note.
- Date defaults to today and future dates are blocked.
- View all expenses sorted by date, most recent first.
- Edit and delete expenses.
- Current-month summary with total spent and category breakdown.
- Filter by category, from/to date range, and partial title match.
- Empty states, inline validation, reversed date range warnings, storage fallback, and recovery from malformed saved data.

## Stack and tradeoffs

- Plain HTML, CSS, and JavaScript.
- No framework or build step to keep the app easy to run under time pressure.
- `localStorage` is enough for a single-user MVP, but it is browser-local. A production version should use a backend or a database file/API if data sharing, backups, or multiple users matter.
- Amounts are stored as integer cents to avoid common floating-point rounding issues.
- The app formats numbers with the browser locale and intentionally does not support multiple currencies.
- Bank sync, automatic subscription cancellation, account aggregation, credit reports, and notifications are documented market features, but they are intentionally not faked here. This MVP implements local/manual equivalents that can be demonstrated reliably.

## Edge cases covered

- Empty title, amount, category, or date.
- Amounts that are zero, negative, too large, scientific notation, or have more than 2 decimals.
- Future dates and invalid calendar dates.
- Reversed filter ranges.
- Optional notes up to 1000 characters.
- Plan inputs with invalid numbers, oversized values, and malformed recurring due days.
- CSV import with invalid rows skipped and malformed files rejected.
- Corrupt saved JSON in browser storage.

## Market feature mapping

- YNAB-style planning: category budgets and assigning income toward spending/saving priorities.
- PocketGuard/Simplifi-style overview: a safe-to-spend number based on income, savings goal, recurring services, and current-month spending.
- Rocket Money-style subscription awareness: manually track recurring services and log them into expenses.
- Monarch/Simplifi-style dashboard: charts, spending cards, and clean transaction search/filtering.
- Tiller/spreadsheet-style portability: CSV export and import.

## References checked

- Figma: [Dashboard design templates & inspiration](https://www.figma.com/templates/dashboard-designs/)
- TitanUI: [BankDash responsive finance dashboard UI kit for Figma](https://www.titanui.com/129140-bankdash-dashboard-ui-kit-for-figma/)
- shadcncraft: [Dashboard blocks with matching Figma patterns](https://shadcncraft.com/blocks/official-shadcn/dashboard)
- Forbes Advisor: [Best Budgeting Apps](https://www.forbes.com/advisor/banking/best-budgeting-apps/)
- YNAB: [The YNAB Method](https://www.ynab.com/the-four-rules)
- Quicken Simplifi Help: [Understanding Your Spending Plan](https://support.simplifi.quicken.com/en/articles/4212702-using-the-simplifi-spending-plan)
- PocketGuard: [Budgeting App & Finance Planner](https://pocketguard.com/)
- Rocket Money: [Subscription Management](https://www.rocketmoney.com/feature/manage-subscriptions)
- MDN: [Using the Web Storage API](https://developer.mozilla.org/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API)
- MDN: [`Window.localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
- MDN: [`<input type="date">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)
- MDN: [Using HTML form validation and the Constraint Validation API](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation)
