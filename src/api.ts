import type { ApiErrorBody, Expense, ExpenseFilters, ExpenseInput, MonthlySummary } from '../shared/expense';

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.error ?? `Request failed (${status})`);
    this.status = status;
    this.fields = body.fields ?? {};
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0, { error: 'Could not reach the server. Is it running?' });
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export const api = {
  list(filters: ExpenseFilters, signal?: AbortSignal) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }
    const qs = params.toString();
    return request<Expense[]>(`/expenses${qs ? `?${qs}` : ''}`, { signal });
  },
  create: (input: ExpenseInput) => request<Expense>('/expenses', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: ExpenseInput) =>
    request<Expense>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/expenses/${id}`, { method: 'DELETE' }),
  summary: (month: string) => request<MonthlySummary>(`/summary?month=${month}`),
};
