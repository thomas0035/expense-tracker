import { CATEGORY_LABELS, type Expense } from '../../shared/expense';
import { CATEGORY_COLORS } from '../lib/categoryColors';
import { formatDate, formatINR } from '../lib/format';

interface Props {
  expenses: Expense[];
  loading: boolean;
  error: string | null;
  filtersActive: boolean;
  editingId: number | null;
  deletingId: number | null;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  onClearFilters: () => void;
}

export function ExpenseList(props: Props) {
  const { expenses, loading, error, filtersActive, editingId, deletingId, onEdit, onDelete, onClearFilters } = props;
  const total = expenses.reduce((sum, e) => sum + Math.round(e.amount * 100), 0) / 100;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-baseline justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-slate-900">
          Expenses{' '}
          <span className="text-sm font-normal text-slate-500">
            {expenses.length} {filtersActive ? 'matching' : 'total'}
            {loading && ' · loading…'}
          </span>
        </h2>
        <span className="text-sm tabular-nums text-slate-700">{formatINR(total)}</span>
      </header>

      {error && <p className="px-4 py-6 text-center text-sm text-red-600">{error}</p>}

      {!error && !loading && expenses.length === 0 && (
        <div className="px-4 py-10 text-center text-sm text-slate-500">
          {filtersActive ? (
            <>
              No expenses match your filters.{' '}
              <button onClick={onClearFilters} className="text-indigo-600 underline">
                Clear filters
              </button>
            </>
          ) : (
            'No expenses yet. Add your first one using the form.'
          )}
        </div>
      )}

      {!error && expenses.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Title / note</th>
                <th className="px-4 py-2 font-medium">Category</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((e) => (
                <tr key={e.id} className={e.id === editingId ? 'bg-indigo-50' : 'hover:bg-slate-50'}>
                  <td className="whitespace-nowrap px-4 py-3 align-top text-slate-600">{formatDate(e.date)}</td>
                  <td className="max-w-xs px-4 py-3 align-top">
                    <div className="break-words font-medium text-slate-900">{e.title}</div>
                    {e.note && <div className="mt-0.5 whitespace-pre-wrap break-words text-xs text-slate-500">{e.note}</div>}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[e.category].badge}`}>
                      {CATEGORY_LABELS[e.category]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-top tabular-nums text-slate-900">
                    {formatINR(e.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                    <button onClick={() => onEdit(e)} className="text-indigo-600 hover:underline">
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(e)}
                      disabled={deletingId === e.id}
                      className="ml-3 text-red-600 hover:underline disabled:opacity-50"
                    >
                      {deletingId === e.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
