import { currentTokiMonth, missingForecastInputs } from './autoTasks.js';

// "Monthly Figures needed" — from the 30th of each month, prompt Jack to fill
// in the month's figures for Toki (forecast inputs) and JRL (the ledger), and
// keep prompting until both are in. The last (just-ended) month nags as soon as
// it is over; the current month only nags from the 30th.

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function monthLabel(period) {
  const match = String(period || '').match(/^(\d{4})-(\d{2})/);
  if (!match) return String(period || '');
  const year = match[1];
  const month = Number(match[2]) - 1;
  return `${MONTH_NAMES[month] || ''} ${year}`.trim();
}

export function monthShift(period, delta) {
  if (!/^\d{4}-\d{2}/.test(period || '')) return null;
  const date = new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function londonDayOfMonth(now = new Date()) {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric' }).format(now);
  return Number(part) || 0;
}

// Period format differs: Toki uses 'YYYY-MM', JRL entries use 'YYYY-MM-01'.
// Both are matched on the 'YYYY-MM' prefix.
function assess(period, tokiCells, jrlEntries) {
  const tokiMissing = missingForecastInputs(tokiCells || [], period);
  const tokiDone = tokiMissing.length === 0;
  const jrlDone = (jrlEntries || []).some((row) => String(row.period || '').startsWith(period));
  return {
    period,
    label: monthLabel(period),
    tokiDone,
    jrlDone,
    tokiMissing,
    done: tokiDone && jrlDone,
  };
}

export function monthlyFiguresStatus({ now = new Date(), tokiCells = [], jrlEntries = [], dayThreshold = 30 } = {}) {
  const current = currentTokiMonth(now);
  const previous = monthShift(current, -1);
  const day = londonDayOfMonth(now);
  const prev = previous ? assess(previous, tokiCells, jrlEntries) : null;
  const curr = assess(current, tokiCells, jrlEntries);
  const months = [];
  // Last month is overdue the moment it is over — nag regardless of date.
  if (prev && !prev.done) months.push({ ...prev, overdue: true });
  // The current, still-running month only nags from the 30th.
  if (!curr.done && day >= dayThreshold) months.push({ ...curr, overdue: false });
  return { needed: months.length > 0, months, day, current, previous };
}
