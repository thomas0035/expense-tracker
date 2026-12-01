import { CATEGORY_LABELS, type MonthlySummary as Summary } from '../../shared/expense';
import { CATEGORY_COLORS } from '../lib/categoryColors';
import { formatINR, formatMonth } from '../lib/format';

interface Props {
  summary: Summary | null;
  error: string | null;
}

export function MonthlySummary({ summary, error }: Props) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">
        This month{summary ? ` · ${formatMonth(summary.month)}` : ''}
      </h2>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {!summary && !error && <p className="mt-3 text-sm text-slate-400">Loading…</p>}

      {summary && (
        <>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{formatINR(summary.total)}</p>
          <p className="text-sm text-slate-500">
            {summary.count} {summary.count === 1 ? 'expense' : 'expenses'}
          </p>

          <ul className="mt-4 space-y-3">
            {[...summary.byCategory]
              .sort((a, b) => b.total - a.total)
              .map(({ category, total, count }) => {
                const pct = summary.total > 0 ? (total / summary.total) * 100 : 0;
                return (
                  <li key={category} className={total === 0 ? 'opacity-50' : ''}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-slate-700">
                        {CATEGORY_LABELS[category]}
                        {count > 0 && <span className="ml-1 text-xs text-slate-400">×{count}</span>}
                      </span>
                      <span className="tabular-nums text-slate-900">
                        {formatINR(total)}
                        {total > 0 && <span className="ml-2 text-xs text-slate-400">{pct.toFixed(0)}%</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className={`h-1.5 rounded-full ${CATEGORY_COLORS[category].bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
          </ul>
        </>
      )}
    </section>
  );
}
