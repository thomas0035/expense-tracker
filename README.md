# Expense Tracker

A small personal expense tracker. You can add, edit, delete, filter and list expenses, and see a summary for the current month. It runs entirely on your machine with a single-file SQLite database.

## How to run

Requirements: **Node.js 20 or newer** (tested on Node 24, npm 11).

```bash
npm install
npm start
```

Then open **http://localhost:3001**.

`npm start` builds the React UI and starts one Express server that serves both the UI and the API. The database file is created automatically at `data/expenses.db` on first run.

Optional:

```bash
npm run seed       # adds ~15 sample expenses (this month + last month); skipped if the DB already has data
npm run dev        # development mode with hot reload: UI on http://localhost:5173, API on :3001
npm run typecheck  # TypeScript check for client, server and shared code
```

- To use a different port: `PORT=4000 npm start` (PowerShell: `$env:PORT=4000; npm start`).
- To reset all data, stop the server and delete the `data/` folder.

## Stack and why

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript + Vite | What I'm fastest in. Vite builds in under a second. |
| Styling | Tailwind CSS v4 | Quick, consistent styling without writing a stylesheet. |
| API | Express 5 + TypeScript (run with `tsx`) | Minimal and well known. `tsx` runs TypeScript directly, so there's no separate server build step. |
| DB | SQLite via `better-sqlite3` | Zero setup and a single file. Ships prebuilt binaries for Windows/macOS/Linux, so `npm install` doesn't need a compiler. The synchronous API keeps the route code simple. |

**Tradeoffs considered**

- **SQLite vs Postgres or a hosted DB.** A hosted DB (Supabase etc.) would need accounts and keys, and Postgres needs a running service. For a single-user local app, SQLite is the right size.
- **SQLite vs a JSON file.** A JSON file would need hand-written filtering, sorting and concurrency handling. SQLite gives real queries, indexes and constraints for free.
- **`better-sqlite3` vs built-in `node:sqlite`.** The built-in module would remove a dependency but requires Node ≥ 22.13. I chose broader Node compatibility.
- **One package, one port.** Reviewers run two commands. There's no separate frontend/backend setup and no CORS.

## Project structure

```
shared/
  expense.ts      categories, limits and TypeScript types used by both client and server
  validation.ts   the one validator, run by the UI for instant feedback and by the API as the authority
server/
  db.ts           opens data/expenses.db and creates the table and index
  routes.ts       REST endpoints
  index.ts        Express app, error handling, serves the built UI
  seed.ts         sample data
src/
  App.tsx         page state: filters, list, summary, edit mode
  api.ts          typed fetch wrapper
  components/     ExpenseForm, ExpenseList, FilterBar, MonthlySummary
  lib/            date and currency formatting, debounce hook
```

## Data model

```sql
CREATE TABLE expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0 AND amount_paise <= 1000000000),
  category     TEXT    NOT NULL CHECK (category IN ('food','transport','shopping','bills','entertainment','other')),
  date         TEXT    NOT NULL CHECK (date(date) IS date),   -- YYYY-MM-DD
  note         TEXT             CHECK (note IS NULL OR length(note) <= 1000),
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_expenses_date ON expenses(date);
```

- **Money is stored as integer paise**, not a float, so ₹0.10 + ₹0.20 is exactly ₹0.30. The input string `"120.50"` is converted to `12050` with string arithmetic, never through a float. The API sends and receives rupees.
- **Dates are stored as `YYYY-MM-DD` text.** It sorts correctly as a string, works with SQLite date functions, and has no timezone ambiguity. An expense has a calendar date, not a timestamp.
- **Validation lives in two layers.** `shared/validation.ts` gives friendly messages per field. The DB `CHECK` constraints guarantee bad data can't be stored even if a bug slips past validation.
- **Category is a fixed list** because the spec defines it. It's a `CHECK` constraint rather than a lookup table, since there's nothing else to store about a category.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/expenses?category=&from=&to=&q=` | All filters optional and combined with AND. Sorted by date (newest first), then by id (newest first). |
| GET | `/api/expenses/:id` | |
| POST | `/api/expenses` | `{ title, amount, category, date, note? }` → `201` + the created expense |
| PUT | `/api/expenses/:id` | Full update → `200`, or `404` if it doesn't exist |
| DELETE | `/api/expenses/:id` | `204`, or `404` |
| GET | `/api/summary?month=YYYY-MM` | Total, count and per-category breakdown (all 6 categories, zeros included) |

Errors always look like `{ "error": "message", "fields": { "amount": "..." } }`, with status `400`, `404` or `413`.

## What's done

All five requirements:

1. **Add an expense.** Title, amount (₹), category, date (defaults to today) and an optional note.
2. **List all expenses.** Newest first, showing every field. The header shows the count and the total of what's listed.
3. **Edit or delete.** Edit loads the row into the same form. Delete asks for confirmation.
4. **Monthly summary.** The current month's total plus a breakdown by category (amount, count, % bar). It refreshes after every change.
5. **Filters.** Category, from/to date range and a partial title match, all combinable. Search is debounced by 300 ms.

### Edge cases handled

- **Amount:**
  - Rejects empty, non-numeric (`abc`, `1e3`), zero or negative values, and more than 2 decimal places.
  - Rejects anything above ₹1,00,00,000 per entry (almost certainly a typo).
- **Title:** surrounding whitespace is trimmed. Whitespace-only titles are rejected. Maximum 100 characters.
- **Note:** optional. A blank note is stored as `NULL`. Maximum 1000 characters.
- **Category:** must be one of the six. Matching ignores case (`"Food"` is accepted and stored as `food`).
- **Date:**
  - Rejects impossible dates like `2026-02-30`, and years outside 1900–2100.
  - Future dates are allowed, e.g. a bill you've already paid for next week.
- **"Today" uses local time.** `new Date().toISOString()` would give UTC, which in India is still *yesterday* until 5:30 am. The same applies to the summary: the client sends its local month to the API.
- **Filters:**
  - A "From" date later than "To" shows an inline error and doesn't query. The API also returns `400`.
  - The date pickers limit each other.
- **Search:**
  - It's a case-insensitive partial match.
  - `%` and `_` are escaped, so searching `50%` matches "50% off" literally instead of acting as a wildcard.
- **Stale responses:** typing quickly in search aborts older requests, so an old, slow response can't overwrite newer results.
- **Edit/delete conflicts:** editing or deleting an expense that no longer exists (e.g. deleted in another tab) shows a message and refreshes the list instead of failing silently.
- **Double submit:** the Save button is disabled while a request is in flight.
- **Bad requests:**
  - Malformed JSON, a non-object body, or a non-numeric id gets a clear `400`/`404`, never a `500`.
  - All SQL uses bound parameters.
- **Empty states:** "No expenses yet" is shown separately from "No expenses match your filters", which comes with a Clear link.
- **Port already in use:** the server prints a readable message instead of a stack trace.

## Skipped, and why

- **Pagination:** a personal tracker has hundreds or low thousands of rows, so one indexed query is fine. I'd add it if the list grew large.
- **Summary for other months:** the spec asks for the current month. The API already accepts `?month=YYYY-MM`, so a month picker would be a small UI addition.
- **Custom categories, multi-currency, recurring expenses, CSV export, charts:** not in the spec. I kept scope tight.
- **Migrations:** the schema is created with `CREATE TABLE IF NOT EXISTS`. A real app would use versioned migrations.

## Known rough edges

- **Case-insensitive search only covers ASCII.** SQLite's `LIKE` ignores case for A–Z only, so non-Latin titles match case-sensitively.
- **The summary month doesn't roll over by itself.** If the page stays open across midnight at a month boundary, the summary updates on the next add/edit/delete or page reload.
- **No undo for delete.** There's only a confirmation prompt.
- **The list is a table that scrolls sideways on narrow screens.** It works on mobile but isn't optimised for it.
- **Server and DB timestamps differ.** `created_at`/`updated_at` are stored in UTC (SQLite `datetime('now')`) and aren't shown in the UI. The expense's own `date` is the user's local calendar date.
- **Concurrent edits are last-write-wins.** There's no optimistic locking. That's acceptable for a single user.

## AI usage

I built this with an AI coding assistant (Claude), as the brief allowed. I made the design decisions myself: the stack, the data model, storing money as paise, validation in both layers, and which edge cases matter.
