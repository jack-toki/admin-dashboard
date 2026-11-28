const test = require('node:test');
const assert = require('node:assert');
const { monthlyFiguresStatus, monthLabel, monthShift } = require('../lib/planning/monthlyFigures.js');

test('monthLabel turns a period into a month name', () => {
  assert.equal(monthLabel('2026-11'), 'November 2026');
  assert.equal(monthLabel('2026-01-01'), 'January 2026');
  assert.equal(monthShift('2026-01', -1), '2025-12');
});

test('last month nags once it is over; current month only from the 30th', () => {
  // Mid-month, both months missing → only last month nags.
  const mid = monthlyFiguresStatus({ now: new Date('2026-11-15T12:00:00Z'), tokiCells: [], jrlEntries: [] });
  assert.equal(mid.needed, true);
  assert.deepEqual(mid.months.map((m) => m.period), ['2026-10']);

  // On the 30th, the current month joins.
  const late = monthlyFiguresStatus({ now: new Date('2026-11-30T12:00:00Z'), tokiCells: [], jrlEntries: [] });
  assert.deepEqual(late.months.map((m) => m.period), ['2026-10', '2026-11']);
});

test('a month with Toki inputs and a JRL entry in is complete', () => {
  const jrlEntries = [{ period: '2026-10-01', tax_in: 100 }];
  // No Toki cells → nothing missing → Toki counts as done.
  const status = monthlyFiguresStatus({ now: new Date('2026-11-15T12:00:00Z'), tokiCells: [], jrlEntries });
  assert.equal(status.needed, false);
  assert.deepEqual(status.months, []);
});

test('a missing JRL entry keeps the month in the list', () => {
  const status = monthlyFiguresStatus({ now: new Date('2026-11-15T12:00:00Z'), tokiCells: [], jrlEntries: [] });
  assert.equal(status.months[0].jrlDone, false);
  assert.equal(status.months[0].label, 'October 2026');
});
