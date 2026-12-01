import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, LIMITS } from '../shared/expense';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = process.env.DB_PATH ?? resolve(projectRoot, 'data', 'expenses.db');

mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

const categoryList = CATEGORIES.map((c) => `'${c}'`).join(', ');

// The CHECK constraints mirror server/validation.ts. Validation gives friendly messages;
// the constraints guarantee bad data can never be stored even if validation has a bug.
db.exec(`
  CREATE TABLE IF NOT EXISTS expenses (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND ${LIMITS.TITLE_MAX}),
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0 AND amount_paise <= ${LIMITS.AMOUNT_MAX_RUPEES * 100}),
    category     TEXT    NOT NULL CHECK (category IN (${categoryList})),
    date         TEXT    NOT NULL CHECK (date(date) IS date),
    note         TEXT             CHECK (note IS NULL OR length(note) <= ${LIMITS.NOTE_MAX}),
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
`);

export { dbPath };
