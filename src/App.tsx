import { useCallback, useEffect, useRef, useState } from 'react';
import type { Category, Expense, MonthlySummary as Summary } from '../shared/expense';
import { ApiError, api } from './api';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseList } from './components/ExpenseList';
import { EMPTY_FILTERS, FilterBar, type FilterState } from './components/FilterBar';
import { MonthlySummary } from './components/MonthlySummary';
import { currentMonth } from './lib/dates';
import { useDebounced } from './lib/useDebounced';

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');

export default function App() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const debouncedQ = useDebounced(filters.q.trim(), 300);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  // Bumped after every add/edit/delete so both the list and the summary re-fetch.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const formRef = useRef<HTMLDivElement>(null);

  const rangeError =
    filters.from && filters.to && filters.from > filters.to ? '"To" date must be on or after "From" date' : null;
  const filtersActive = Object.values(filters).some(Boolean);

  // Load the list whenever filters change. Abort the previous request so a slow,
  // stale response can never overwrite newer results.
  useEffect(() => {
    if (rangeError) return;
    const ctrl = new AbortController();
    setListLoading(true);
    api
      .list({ category: filters.category as Category | '', from: filters.from, to: filters.to, q: debouncedQ }, ctrl.signal)
      .then((rows) => {
        setExpenses(rows);
        setListError(null);
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) setListError(errorMessage(err));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setListLoading(false);
      });
    return () => ctrl.abort();
  }, [filters.category, filters.from, filters.to, debouncedQ, rangeError, version]);

  // Summary is always for the current (local) month, independent of list filters.
  useEffect(() => {
    let cancelled = false;
    api
      .summary(currentMonth())
      .then((s) => {
        if (cancelled) return;
        setSummary(s);
        setSummaryError(null);
      })
      .catch((err) => !cancelled && setSummaryError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [version]);

  // Auto-hide notices.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  function handleEdit(expense: Expense) {
    setEditing(expense);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSaved(_expense: Expense, mode: 'added' | 'updated') {
    setEditing(null);
    setNotice({ text: mode === 'added' ? 'Expense added' : 'Expense updated', tone: 'ok' });
    refresh();
  }

  function handleEditTargetMissing() {
    setEditing(null);
    setNotice({ text: 'That expense no longer exists. It may have been deleted.', tone: 'warn' });
    refresh();
  }

  async function handleDelete(expense: Expense) {
    if (!window.confirm(`Delete "${expense.title}"? This cannot be undone.`)) return;
    setDeletingId(expense.id);
    try {
      await api.remove(expense.id);
      setNotice({ text: 'Expense deleted', tone: 'ok' });
    } catch (err) {
      const alreadyGone = err instanceof ApiError && err.status === 404;
      setNotice({ text: alreadyGone ? 'That expense was already deleted.' : errorMessage(err), tone: 'warn' });
    } finally {
      setDeletingId(null);
      if (editing?.id === expense.id) setEditing(null);
      refresh();
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <h1 className="text-xl font-semibold">Expense Tracker</h1>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-10 rounded-md px-4 py-2 text-sm shadow ${
            notice.tone === 'ok' ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <div ref={formRef} className="scroll-mt-4">
            <ExpenseForm
              key={editing?.id ?? 'new'}
              editing={editing}
              onSaved={handleSaved}
              onCancelEdit={() => setEditing(null)}
              onEditTargetMissing={handleEditTargetMissing}
            />
          </div>
          <MonthlySummary summary={summary} error={summaryError} />
        </div>

        <div className="min-w-0 space-y-4">
          <FilterBar
            filters={filters}
            onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
            onClear={() => setFilters(EMPTY_FILTERS)}
            error={rangeError}
          />
          <ExpenseList
            expenses={rangeError ? [] : expenses}
            loading={listLoading && !rangeError}
            error={rangeError ? null : listError}
            filtersActive={filtersActive}
            editingId={editing?.id ?? null}
            deletingId={deletingId}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onClearFilters={() => setFilters(EMPTY_FILTERS)}
          />
        </div>
      </main>
    </div>
  );
}
