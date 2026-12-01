// Shared between server and client so both agree on categories, limits and shapes.

export const CATEGORIES = ['food', 'transport', 'shopping', 'bills', 'entertainment', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  food: 'Food',
  transport: 'Transport',
  shopping: 'Shopping',
  bills: 'Bills',
  entertainment: 'Entertainment',
  other: 'Other',
};

export const LIMITS = {
  TITLE_MAX: 100,
  NOTE_MAX: 1000,
  SEARCH_MAX: 100,
  AMOUNT_MAX_RUPEES: 10_000_000, // ₹1 crore per entry - anything above is almost certainly a typo
  YEAR_MIN: 1900,
  YEAR_MAX: 2100,
} as const;

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

/** An expense as returned by the API. `amount` is in rupees (stored as integer paise in the DB). */
export interface Expense {
  id: number;
  title: string;
  amount: number;
  category: Category;
  date: string; // YYYY-MM-DD
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Body for POST / PUT. Amount may be sent as a number or a string like "120.50". */
export interface ExpenseInput {
  title: string;
  amount: number | string;
  category: Category;
  date: string;
  note?: string | null;
}

export interface CategoryTotal {
  category: Category;
  total: number;
  count: number;
}

export interface MonthlySummary {
  month: string; // YYYY-MM
  total: number;
  count: number;
  byCategory: CategoryTotal[];
}

export interface ExpenseFilters {
  category?: Category | '';
  from?: string;
  to?: string;
  q?: string;
}

/** Error body for every non-2xx API response. */
export interface ApiErrorBody {
  error: string;
  fields?: Record<string, string>;
}
