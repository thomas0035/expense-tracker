import { useState, type FormEvent } from 'react';
import { CATEGORIES, CATEGORY_LABELS, LIMITS, type Expense, type ExpenseInput } from '../../shared/expense';
import { validateExpense } from '../../shared/validation';
import { ApiError, api } from '../api';
import { localToday } from '../lib/dates';

interface Props {
  /** When set, the form edits this expense; otherwise it adds a new one. */
  editing: Expense | null;
  onSaved: (expense: Expense, mode: 'added' | 'updated') => void;
  onCancelEdit: () => void;
  /** Called when the expense being edited no longer exists on the server. */
  onEditTargetMissing: () => void;
}

interface FormState {
  title: string;
  amount: string;
  category: string;
  date: string;
  note: string;
}

const emptyForm = (): FormState => ({ title: '', amount: '', category: '', date: localToday(), note: '' });

const fromExpense = (e: Expense): FormState => ({
  title: e.title,
  amount: String(e.amount),
  category: e.category,
  date: e.date,
  note: e.note ?? '',
});

const inputClass = (hasError: boolean) =>
  `mt-1 w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 ${
    hasError ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-indigo-200'
  }`;

export function ExpenseForm({ editing, onSaved, onCancelEdit, onEditTargetMissing }: Props) {
  // App passes key={editing?.id}, so this initial state is re-created whenever the edit target changes.
  const [form, setForm] = useState<FormState>(() => (editing ? fromExpense(editing) : emptyForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof FormState) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors(({ [field]: _removed, ...rest }) => rest); // clear that field's error as the user fixes it
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    const input = { ...form, note: form.note || null } as ExpenseInput;
    const check = validateExpense(input); // same validator the server runs
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }

    setSaving(true);
    try {
      const saved = editing ? await api.update(editing.id, input) : await api.create(input);
      setErrors({});
      if (!editing) setForm((f) => ({ ...emptyForm(), date: f.date })); // keep the date for quick multi-entry
      onSaved(saved, editing ? 'updated' : 'added');
    } catch (err) {
      if (err instanceof ApiError && err.status === 404 && editing) {
        onEditTargetMissing();
        return;
      }
      if (err instanceof ApiError) {
        setErrors(err.fields);
        setFormError(err.message);
      } else {
        setFormError('Unexpected error while saving');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{editing ? 'Edit expense' : 'Add expense'}</h2>

      <div className="mt-4 space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Title
          <input
            type="text"
            value={form.title}
            onChange={set('title')}
            maxLength={LIMITS.TITLE_MAX}
            placeholder="e.g. Coffee at Starbucks"
            className={inputClass(!!errors.title)}
          />
          {errors.title && <span className="mt-1 block text-xs text-red-600">{errors.title}</span>}
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium text-slate-700">
            Amount (₹)
            <input
              type="text"
              inputMode="decimal"
              value={form.amount}
              onChange={set('amount')}
              placeholder="0.00"
              className={inputClass(!!errors.amount)}
            />
            {errors.amount && <span className="mt-1 block text-xs text-red-600">{errors.amount}</span>}
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Date
            <input type="date" value={form.date} onChange={set('date')} className={inputClass(!!errors.date)} />
            {errors.date && <span className="mt-1 block text-xs text-red-600">{errors.date}</span>}
          </label>
        </div>

        <label className="block text-sm font-medium text-slate-700">
          Category
          <select value={form.category} onChange={set('category')} className={inputClass(!!errors.category)}>
            <option value="" disabled>
              Select a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          {errors.category && <span className="mt-1 block text-xs text-red-600">{errors.category}</span>}
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Note <span className="font-normal text-slate-400">(optional)</span>
          <textarea
            value={form.note}
            onChange={set('note')}
            rows={3}
            maxLength={LIMITS.NOTE_MAX}
            className={inputClass(!!errors.note)}
          />
          {errors.note && <span className="mt-1 block text-xs text-red-600">{errors.note}</span>}
        </label>
      </div>

      {formError && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}
        </button>
        {editing && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
