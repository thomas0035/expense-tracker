const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Today's date as YYYY-MM-DD in the user's local timezone.
 * (new Date().toISOString() would give UTC - in IST that's still "yesterday" before 5:30am.)
 */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Current month as YYYY-MM in local time. */
export function currentMonth(): string {
  return localToday().slice(0, 7);
}
