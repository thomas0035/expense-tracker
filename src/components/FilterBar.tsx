import { CATEGORIES, CATEGORY_LABELS, LIMITS } from '../../shared/expense';

export interface FilterState {
  category: string;
  from: string;
  to: string;
  q: string;
}

export const EMPTY_FILTERS: FilterState = { category: '', from: '', to: '', q: '' };

interface Props {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  onClear: () => void;
  error: string | null;
}

const fieldClass =
  'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-200';

export function FilterBar({ filters, onChange, onClear, error }: Props) {
  const active = Object.values(filters).some(Boolean);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1.2fr_1fr_1fr_auto] md:items-end">
        <label className="col-span-2 block text-xs font-medium text-slate-600 md:col-span-1">
          Search title
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value })}
            maxLength={LIMITS.SEARCH_MAX}
            placeholder="e.g. coffee"
            className={fieldClass}
          />
        </label>

        <label className="col-span-2 block text-xs font-medium text-slate-600 md:col-span-1">
          Category
          <select value={filters.category} onChange={(e) => onChange({ category: e.target.value })} className={fieldClass}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium text-slate-600">
          From
          <input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => onChange({ from: e.target.value })}
            className={fieldClass}
          />
        </label>

        <label className="block text-xs font-medium text-slate-600">
          To
          <input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => onChange({ to: e.target.value })}
            className={fieldClass}
          />
        </label>

        <button
          type="button"
          onClick={onClear}
          disabled={!active}
          className="col-span-2 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 md:col-span-1"
        >
          Clear
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </section>
  );
}
