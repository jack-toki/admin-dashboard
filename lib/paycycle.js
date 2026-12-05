const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function londonParts(date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const pick = (type) => Number(parts.find((part) => part.type === type)?.value);
  return { year: pick('year'), month: pick('month'), day: pick('day') };
}

function shiftMonth(year, month, delta) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function payMonth(date = new Date()) {
  const parts = londonParts(date);
  const named = parts.day >= 25 ? shiftMonth(parts.year, parts.month, 1) : parts;
  const key = `${named.year}-${String(named.month).padStart(2, '0')}`;
  return { key, name: MONTHS[named.month - 1], year: named.year, month: named.month };
}

export function payWindow(key) {
  const match = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return { key: '', name: '', range: '' };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const start = shiftMonth(year, month, -1);
  return {
    key: `${year}-${String(month).padStart(2, '0')}`,
    name: MONTHS[month - 1],
    range: `25 ${SHORT[start.month - 1]} – 24 ${SHORT[month - 1]}`,
  };
}

export function addPayMonths(key, count) {
  const match = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const next = shiftMonth(Number(match[1]), Number(match[2]), count);
  return `${next.year}-${String(next.month).padStart(2, '0')}`;
}
