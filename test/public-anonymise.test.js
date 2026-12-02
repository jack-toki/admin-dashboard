const test = require('node:test');
const assert = require('node:assert');
const {
  anonymiseSummary,
  anonymiseTicker,
  labelForAccount,
  publicLabelText,
  CLIENT_LABELS,
} = require('../lib/public/anonymise.js');

// A client is only published when switched on in the labels map.
const LABELS = {
  'harewood-surveyors': { sector: 'Property Surveyor', city: 'Chelmsford', show: true },
  'perfit-fitness': { sector: 'Fitness Studio', city: 'Norwich', show: true },
  'house-to-home': { sector: 'Chartered Surveyor', city: 'Leeds', show: false },
};

test('every published client has a sector + a real town (no TBC left on show:true)', () => {
  for (const key of Object.keys(CLIENT_LABELS)) {
    const entry = CLIENT_LABELS[key];
    if (!entry.show) continue;
    assert.ok(entry.sector && entry.sector.length > 1, `${key} needs a sector`);
    assert.ok(entry.city && entry.city !== 'TBC', `${key} needs a real town before going live`);
  }
});

test('labelForAccount hides clients not switched on, and never leaks the name', () => {
  assert.equal(labelForAccount({ ingestSlug: 'house-to-home', name: 'House to Home' }, LABELS), null);
  const shown = labelForAccount({ ingestSlug: 'harewood-surveyors', name: 'Harewood Surveyors Ltd' }, LABELS);
  assert.deepEqual(shown, { sector: 'Property Surveyor', city: 'Chelmsford', slug: 'harewood-surveyors' });
  assert.equal(publicLabelText(shown), 'Property Surveyor in Chelmsford');
});

test('anonymiseSummary emits only sector/city/figures — no name, account or zap title', () => {
  const summary = {
    accountRows: [
      { logAccount: 'Harewood Surveyors', name: 'Harewood Surveyors', ingestSlug: 'harewood-surveyors', runs: 100, latest: '2026-12-02T10:00:00Z' },
      { logAccount: 'House to Home', name: 'House to Home', ingestSlug: 'house-to-home', runs: 80, latest: '2026-12-02T09:00:00Z' },
    ],
  };
  const priced = [
    { account: 'Harewood Surveyors', hours: 20, pounds: 1000 },
    { account: 'House to Home', hours: 15, pounds: 750 },
  ];
  const { clients, totals, rate } = anonymiseSummary(summary, priced, LABELS);
  assert.equal(clients.length, 1, 'only the switched-on client appears');
  const c = clients[0];
  assert.equal(c.label, 'Property Surveyor in Chelmsford');
  assert.equal(c.runs, 100);
  assert.equal(c.pounds, 1000);
  assert.equal(rate, 50);
  // No identifying fields on the emitted object.
  const json = JSON.stringify(clients);
  assert.ok(!json.includes('Harewood'), 'client name must not leak');
  assert.ok(!json.includes('House to Home'), 'hidden client must not leak');
  assert.equal(totals.clients, 1);
});

test('anonymiseTicker drops runs from clients that are not published', () => {
  const identify = (account) => ({ ingestSlug: account, name: account });
  const raw = [
    { account: 'harewood-surveyors', ts: '2026-12-02T10:00:00Z' },
    { account: 'house-to-home', ts: '2026-12-02T09:59:00Z' },
    { account: 'perfit-fitness', ts: '2026-12-02T09:58:00Z' },
  ];
  const ticker = anonymiseTicker(raw, identify, LABELS, 40);
  assert.equal(ticker.length, 2);
  assert.deepEqual(ticker.map((t) => t.label), ['Property Surveyor in Chelmsford', 'Fitness Studio in Norwich']);
});
