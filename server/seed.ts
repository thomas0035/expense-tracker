// Inserts sample expenses for this month and last month so the app has something to show.
// Usage: npm run seed   (skips if the database already has data; pass --force to add anyway)
import { db, dbPath } from './db';
import type { Category } from '../shared/expense';

const force = process.argv.includes('--force');
const { n } = db.prepare('SELECT COUNT(*) AS n FROM expenses').get() as { n: number };
if (n > 0 && !force) {
  console.log(`Database already has ${n} expenses - not seeding. Use "npm run seed -- --force" to add anyway.`);
  process.exit(0);
}

const pad = (n: number) => String(n).padStart(2, '0');
const today = new Date();

/**
 * A local date in this month (monthsBack = 0) or last month (1).
 * Days in the current month are clamped to today so the seed never creates future expenses,
 * which keeps the monthly summary populated whatever day it is run.
 */
function dateIn(monthsBack: 0 | 1, day: number): string {
  const d = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1);
  const maxDay = monthsBack === 0 ? today.getDate() : 28;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(Math.min(day, maxDay))}`;
}

const samples: [string, number, Category, 0 | 1, number, string | null][] = [
  ['Coffee at Starbucks', 320, 'food', 0, 28, null],
  ['Metro card recharge', 500, 'transport', 0, 25, null],
  ['Electricity bill', 1845.5, 'bills', 0, 22, 'KSEB bi-monthly bill'],
  ['Groceries', 2190.75, 'food', 0, 18, 'Weekly vegetables, milk, rice'],
  ['Movie tickets', 600, 'entertainment', 0, 15, '2 tickets, evening show'],
  ['Uber to airport', 742, 'transport', 0, 12, null],
  ['Running shoes', 3499, 'shopping', 0, 9, 'Sale - 30% off'],
  ['Lunch with team', 950, 'food', 0, 6, null],
  ['Mobile recharge', 299, 'bills', 0, 3, null],
  ['Birthday gift', 1200, 'other', 0, 1, null],
  ['Internet bill', 799, 'bills', 1, 26, null],
  ['Dinner at restaurant', 1450, 'food', 1, 20, null],
  ['Concert pass', 2500, 'entertainment', 1, 14, null],
  ['Auto rickshaw', 120, 'transport', 1, 8, null],
  ['T-shirts', 1598, 'shopping', 1, 2, '2 pack'],
];

const insert = db.prepare(
  'INSERT INTO expenses (title, amount_paise, category, date, note) VALUES (?, ?, ?, ?, ?)',
);
db.transaction(() => {
  for (const [title, rupees, category, monthsBack, day, note] of samples) {
    insert.run(title, Math.round(rupees * 100), category, dateIn(monthsBack, day), note);
  }
})();

console.log(`Seeded ${samples.length} expenses into ${dbPath}`);
