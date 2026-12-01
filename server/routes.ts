import { Router, type Response } from 'express';
import { db } from './db';
import { isValidMonth, parseId, validateExpense, validateFilters, type FieldErrors } from '../shared/validation';
import { CATEGORIES, type Category, type Expense, type MonthlySummary } from '../shared/expense';

interface ExpenseRow {
  id: number;
  title: string;
  amount_paise: number;
  category: Category;
  date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id,
  title: r.title,
  amount: r.amount_paise / 100,
  category: r.category,
  date: r.date,
  note: r.note,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const badRequest = (res: Response, fields: FieldErrors) =>
  res.status(400).json({ error: fields._ ?? 'Please fix the highlighted fields', fields });
const notFound = (res: Response) => res.status(404).json({ error: 'Expense not found. It may have been deleted.' });

/** Escape LIKE wildcards so a search for "50%" matches literally. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (ch) => `\\${ch}`);

const stmts = {
  getById: db.prepare<[number], ExpenseRow>('SELECT * FROM expenses WHERE id = ?'),
  insert: db.prepare(
    `INSERT INTO expenses (title, amount_paise, category, date, note)
     VALUES (@title, @amountPaise, @category, @date, @note)`,
  ),
  update: db.prepare(
    `UPDATE expenses
     SET title = @title, amount_paise = @amountPaise, category = @category, date = @date, note = @note,
         updated_at = datetime('now')
     WHERE id = @id`,
  ),
  delete: db.prepare<[number]>('DELETE FROM expenses WHERE id = ?'),
  summary: db.prepare<[string, string], { category: Category; total: number; count: number }>(
    `SELECT category, SUM(amount_paise) AS total, COUNT(*) AS count
     FROM expenses WHERE date BETWEEN ? AND ?
     GROUP BY category`,
  ),
};

export const api = Router();

// List with optional filters, most recent first.
api.get('/expenses', (req, res) => {
  const parsed = validateFilters(req.query as Record<string, unknown>);
  if (!parsed.ok) return badRequest(res, parsed.errors);
  const { category, from, to, q } = parsed.value;

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (category) { where.push('category = ?'); params.push(category); }
  if (from) { where.push('date >= ?'); params.push(from); }
  if (to) { where.push('date <= ?'); params.push(to); }
  if (q) { where.push("title LIKE ? ESCAPE '\\'"); params.push(`%${escapeLike(q)}%`); }

  const sql = `SELECT * FROM expenses ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY date DESC, id DESC`;
  const rows = db.prepare<typeof params, ExpenseRow>(sql).all(...params);
  res.json(rows.map(toExpense));
});

api.get('/expenses/:id', (req, res) => {
  const id = parseId(req.params.id);
  const row = id && stmts.getById.get(id);
  if (!row) return notFound(res);
  res.json(toExpense(row));
});

api.post('/expenses', (req, res) => {
  const parsed = validateExpense(req.body);
  if (!parsed.ok) return badRequest(res, parsed.errors);
  const info = stmts.insert.run(parsed.value);
  const row = stmts.getById.get(Number(info.lastInsertRowid))!;
  res.status(201).json(toExpense(row));
});

api.put('/expenses/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const parsed = validateExpense(req.body);
  if (!parsed.ok) return badRequest(res, parsed.errors);
  const info = stmts.update.run({ ...parsed.value, id });
  if (info.changes === 0) return notFound(res);
  res.json(toExpense(stmts.getById.get(id)!));
});

api.delete('/expenses/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id || stmts.delete.run(id).changes === 0) return notFound(res);
  res.status(204).end();
});

// Monthly summary. The client passes ?month=YYYY-MM (its local month); defaults to the server's current month.
api.get('/summary', (req, res) => {
  const now = new Date();
  const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = req.query.month === undefined ? fallback : req.query.month;
  if (!isValidMonth(month)) return badRequest(res, { month: 'Month must be in YYYY-MM format' });

  // Dates are stored as validated YYYY-MM-DD strings, so a string range covers the whole month.
  const rows = stmts.summary.all(`${month}-01`, `${month}-31`);
  const byCategory = CATEGORIES.map((category) => {
    const r = rows.find((x) => x.category === category);
    return { category, total: (r?.total ?? 0) / 100, count: r?.count ?? 0 };
  });
  const summary: MonthlySummary = {
    month,
    total: rows.reduce((sum, r) => sum + r.total, 0) / 100,
    count: rows.reduce((sum, r) => sum + r.count, 0),
    byCategory,
  };
  res.json(summary);
});

// Unknown /api routes get a JSON 404 instead of the SPA's index.html.
api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
