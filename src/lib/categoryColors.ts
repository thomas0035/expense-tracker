import type { Category } from '../../shared/expense';

/** Tailwind classes per category: badge (bg + text) and bar fill. */
export const CATEGORY_COLORS: Record<Category, { badge: string; bar: string }> = {
  food: { badge: 'bg-orange-100 text-orange-800', bar: 'bg-orange-400' },
  transport: { badge: 'bg-sky-100 text-sky-800', bar: 'bg-sky-400' },
  shopping: { badge: 'bg-pink-100 text-pink-800', bar: 'bg-pink-400' },
  bills: { badge: 'bg-amber-100 text-amber-800', bar: 'bg-amber-400' },
  entertainment: { badge: 'bg-violet-100 text-violet-800', bar: 'bg-violet-400' },
  other: { badge: 'bg-slate-200 text-slate-700', bar: 'bg-slate-400' },
};
