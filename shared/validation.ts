import { CATEGORY_LABELS, LIMITS, isCategory, type Category } from './expense';

export type FieldErrors = Record<string, string>;
export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/** Validated, normalised expense ready to be written to the DB. */
export interface CleanExpense {
  title: string;
  amountPaise: number;
  category: Category;
  date: string;
  note: string | null;
}

export interface CleanFilters {
  category: Category | null;
  from: string | null;
  to: string | null;
  q: string | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30, 2026-13-01, ...). */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < LIMITS.YEAR_MIN || y > LIMITS.YEAR_MAX) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidMonth(value: unknown): value is string {
  return typeof value === 'string' && MONTH_RE.test(value);
}

/**
 * Parses a rupee amount into integer paise using string arithmetic,
 * so "0.1" + "0.2" style floating-point errors never reach the DB.
 */
export function parseAmountToPaise(value: unknown): { paise: number } | { error: string } {
  if (value === null || value === undefined || value === '') return { error: 'Amount is required' };
  if (typeof value !== 'number' && typeof value !== 'string') return { error: 'Amount must be a number' };

  const text = String(value).trim();
  if (AMOUNT_RE.test(text)) {
    const [whole, frac = ''] = text.split('.');
    const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
    if (paise <= 0) return { error: 'Amount must be greater than 0' };
    if (paise > LIMITS.AMOUNT_MAX_RUPEES * 100) {
      return { error: `Amount can't exceed ₹${LIMITS.AMOUNT_MAX_RUPEES.toLocaleString('en-IN')}` };
    }
    return { paise };
  }

  const n = Number(text);
  if (text !== '' && Number.isFinite(n) && n <= 0) return { error: 'Amount must be greater than 0' };
  if (/^\d+\.\d{3,}$/.test(text)) return { error: 'Amount can have at most 2 decimal places' };
  return { error: 'Amount must be a number like 250 or 99.50' };
}

export function validateExpense(body: unknown): Result<CleanExpense> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, errors: { _: 'Request body must be a JSON object' } };
  }
  const input = body as Record<string, unknown>;
  const errors: FieldErrors = {};

  // Title
  let title = '';
  if (typeof input.title !== 'string' || input.title.trim() === '') {
    errors.title = 'Title is required';
  } else {
    title = input.title.trim();
    if (title.length > LIMITS.TITLE_MAX) errors.title = `Title must be at most ${LIMITS.TITLE_MAX} characters`;
  }

  // Amount
  let amountPaise = 0;
  const amount = parseAmountToPaise(input.amount);
  if ('error' in amount) errors.amount = amount.error;
  else amountPaise = amount.paise;

  // Category (accept any casing, store lowercase)
  const category = typeof input.category === 'string' ? input.category.trim().toLowerCase() : input.category;
  if (!isCategory(category)) {
    errors.category = `Category must be one of: ${Object.values(CATEGORY_LABELS).join(', ')}`;
  }

  // Date
  if (!input.date) errors.date = 'Date is required';
  else if (!isValidDate(input.date)) errors.date = 'Date must be a valid date (YYYY-MM-DD)';

  // Note (optional; blank -> null)
  let note: string | null = null;
  if (input.note !== undefined && input.note !== null) {
    if (typeof input.note !== 'string') errors.note = 'Note must be text';
    else {
      note = input.note.trim() || null;
      if (note && note.length > LIMITS.NOTE_MAX) errors.note = `Note must be at most ${LIMITS.NOTE_MAX} characters`;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { title, amountPaise, category: category as Category, date: input.date as string, note },
  };
}

/** Validates list filters from the query string. Every filter is optional. */
export function validateFilters(query: Record<string, unknown>): Result<CleanFilters> {
  const errors: FieldErrors = {};
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  const categoryRaw = str(query.category).toLowerCase();
  const from = str(query.from);
  const to = str(query.to);
  const q = str(query.q);

  if (categoryRaw && !isCategory(categoryRaw)) errors.category = 'Unknown category';
  if (from && !isValidDate(from)) errors.from = '"From" must be a valid date (YYYY-MM-DD)';
  if (to && !isValidDate(to)) errors.to = '"To" must be a valid date (YYYY-MM-DD)';
  if (from && to && !errors.from && !errors.to && from > to) errors.to = '"To" date must be on or after "From" date';
  if (q.length > LIMITS.SEARCH_MAX) errors.q = `Search text must be at most ${LIMITS.SEARCH_MAX} characters`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      category: (categoryRaw || null) as Category | null,
      from: from || null,
      to: to || null,
      q: q || null,
    },
  };
}

/** Route params come in as strings; only accept positive integers. */
export function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
