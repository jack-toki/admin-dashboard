const test = require('node:test');
const assert = require('node:assert/strict');
const { personalHealth, tokiHealth, healthLabel } = require('../lib/health');
const { payMonth, payWindow, addPayMonths } = require('../lib/paycycle');
const { retainerEndMonth, weightedDeal } = require('../lib/forecastMath');

test('a pay month runs from the 25th to the 24th and is named, not dated', () => {
  assert.equal(payMonth(new Date('2026-11-24T12:00:00Z')).name, 'November');
  assert.equal(payMonth(new Date('2026-11-25T12:00:00Z')).name, 'December');
  assert.equal(payWindow('2026-12').range, '25 Nov – 24 Dec');
  assert.equal(payWindow('2026-12').name, 'December');
  assert.equal(addPayMonths('2026-12', 3), '2027-03');
  assert.equal(String(payWindow('2026-12').range).includes('w/c'), false);
});

test('personal and Toki health are four checks of 25', () => {
  const personal = personalHealth({ logged: 3, savings: 500, taxWithdrawn: 0, isaPaid: 10000 });
  assert.equal(personal.score, 100);
  assert.equal(personal.label, 'Healthy');
  assert.equal(personal.checks.length, 4);
  const thin = personalHealth({ logged: 0, savings: 0, taxWithdrawn: 1, isaPaid: 0 });
  assert.equal(thin.label, 'At risk');
  const toki = tokiHealth({ revenue: 10000, kept: 6000, retainers: 10000, retainersLater: 10000, biggest: 2000 });
  assert.equal(toki.score, 100);
  assert.equal(healthLabel(60), 'Needs attention');
});

test('a retainer ends after its payment count and pipeline is weighted', () => {
  assert.equal(retainerEndMonth('2026-12', 6, 3), '2027-03');
  assert.equal(weightedDeal(2000, 0.75), 1500);
  assert.equal(weightedDeal(2000, 0), 0);
});
