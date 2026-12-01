const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** 123456.5 -> "₹1,23,456.50" */
export const formatINR = (amount: number) => inr.format(amount);

/** "2026-12-01" -> "1 Dec 2026". Parsed as a local date to avoid a UTC off-by-one. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2026-12" -> "December 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
