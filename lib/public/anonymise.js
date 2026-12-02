import { COVERAGE_SNAPSHOT } from '../automations/coverage.js';

// Public, anonymised view of the client automation results.
//
// Nothing about a client reaches the public page unless it is switched on here.
// Each entry is keyed by the client's ingest slug (the stable id used in the
// coverage snapshot and the ACCOUNTS map). A client appears on the live page
// ONLY when `show: true` and it has runs on the ingest step in the window.
//
// `city` is town-level on purpose (Jack confirmed that is fine). Names, log
// accounts and Zap titles are never emitted.
//
// To publish a client: set show:true and confirm its sector + city below.
export const PUBLIC_FLAT_HOURLY_RATE = 50; // Flat £/hr applied to every client when anonymising.

export const CLIENT_LABELS = {
  'perfit-fitness': { sector: 'Independent Gym', city: 'Norwich', show: true },
  'harewood-surveyors': { sector: 'Property Surveyor', city: 'Chelmsford', show: true },
  'house-to-home': { sector: 'Solo Chartered Surveyor', city: 'Colchester', show: true },
  'aa-surveys': { sector: 'Solo Property Surveyor', city: 'Norwich', show: true },
  // Interim Digital: Harrogate-based "agency for agencies" / digital talent network.
  'interim-digital': { sector: 'Digital Talent Agency', city: 'Yorkshire', show: true },
  'temple-brown': { sector: 'Web Development Agency', city: 'Norwich', show: true },
};

// Accounts whose ingest step is in (runs are actually reported), from the
// coverage snapshot — used to keep the live page to clients genuinely using it.
const ON_INGEST = new Set(
  (COVERAGE_SNAPSHOT.clientAccounts || [])
    .filter((c) => (c.onWithIngest || 0) > 0)
    .map((c) => c.slug),
);

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Resolve an aggregated account row to its published label, or null to hide it.
export function labelForAccount(row, labels = CLIENT_LABELS) {
  const bySlug = row?.ingestSlug ? labels[row.ingestSlug] : null;
  const entry = bySlug || labels[slugify(row?.name)] || null;
  if (!entry || !entry.show) return null;
  return { sector: entry.sector, city: entry.city, slug: row?.ingestSlug || slugify(row?.name) };
}

export function publicLabelText(label) {
  if (!label) return '';
  return label.city && label.city !== 'TBC' ? `${label.sector} in ${label.city}` : label.sector;
}

export function relativeAgo(iso, now = Date.now()) {
  if (!iso) return 'No runs yet';
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return '—';
  const secs = Math.max(0, Math.floor((now - then) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

// Build the anonymised payload from a summariseRuns() result. `pricedZaps` is
// priceZaps(summary.zapRows, []) — per-Zap savings at the flat £50/hr rate
// (empty rates means every client is priced at the default £50/hr).
export function anonymiseSummary(summary, pricedZaps = [], labels = CLIENT_LABELS) {
  const accountRows = summary?.accountRows || [];
  // Per-account savings at the flat rate, grouped from the priced Zaps by account name.
  const savingsByName = new Map();
  for (const row of pricedZaps) {
    const current = savingsByName.get(row.account) || { hours: 0, pounds: 0 };
    current.hours += row.hours || 0;
    current.pounds += row.pounds || 0;
    savingsByName.set(row.account, current);
  }

  const clients = [];
  for (const row of accountRows) {
    const label = labelForAccount(row, labels);
    if (!label) continue;
    if (!(row.runs > 0)) continue;
    if (row.ingestSlug && !ON_INGEST.has(row.ingestSlug)) continue;
    const saved = savingsByName.get(row.name) || { hours: 0, pounds: 0 };
    clients.push({
      id: label.slug,
      label: publicLabelText(label),
      sector: label.sector,
      city: label.city,
      runs: row.runs,
      hours: Math.round((saved.hours || 0) * 10) / 10,
      pounds: Math.round(saved.pounds || 0),
      latest: row.latest || null,
    });
  }
  clients.sort((a, b) => b.pounds - a.pounds || b.runs - a.runs);

  const totals = clients.reduce(
    (acc, c) => ({ clients: acc.clients + 1, runs: acc.runs + c.runs, hours: acc.hours + c.hours, pounds: acc.pounds + c.pounds }),
    { clients: 0, runs: 0, hours: 0, pounds: 0 },
  );
  totals.hours = Math.round(totals.hours);
  totals.pounds = Math.round(totals.pounds);

  return { clients, totals, rate: PUBLIC_FLAT_HOURLY_RATE };
}

// Anonymise a list of recent raw runs ({account, ts}) into ticker events.
// Only runs belonging to a published client appear.
export function anonymiseTicker(rawRuns, identify, labels = CLIENT_LABELS, limit = 40) {
  const out = [];
  for (const run of rawRuns || []) {
    const identity = identify(run?.account);
    const label = labelForAccount(identity, labels);
    if (!label) continue;
    out.push({ label: publicLabelText(label), ts: run?.ts || null });
    if (out.length >= limit) break;
  }
  return out;
}

// Clearly-fake sample so the page renders before any real client is switched on.
// The page badges this as sample data; it is never passed off as real.
export function sampleResults(now = Date.now()) {
  const mins = (m) => new Date(now - m * 60000).toISOString();
  const clients = [
    { id: 's1', label: 'Property Surveyor in Chelmsford', sector: 'Property Surveyor', city: 'Chelmsford', runs: 312, hours: 41.6, pounds: 2080, latest: mins(3) },
    { id: 's2', label: 'Fitness Studio in Norwich', sector: 'Fitness Studio', city: 'Norwich', runs: 188, hours: 21.9, pounds: 1095, latest: mins(12) },
    { id: 's3', label: 'Chartered Surveyor in Leeds', sector: 'Chartered Surveyor', city: 'Leeds', runs: 274, hours: 32.4, pounds: 1620, latest: mins(27) },
    { id: 's4', label: 'Digital Agency in Manchester', sector: 'Digital Agency', city: 'Manchester', runs: 143, hours: 15.2, pounds: 760, latest: mins(54) },
    { id: 's5', label: 'Webflow Agency in London', sector: 'Webflow Agency', city: 'London', runs: 97, hours: 9.8, pounds: 490, latest: mins(96) },
  ];
  const totals = clients.reduce(
    (acc, c) => ({ clients: acc.clients + 1, runs: acc.runs + c.runs, hours: acc.hours + c.hours, pounds: acc.pounds + c.pounds }),
    { clients: 0, runs: 0, hours: 0, pounds: 0 },
  );
  totals.hours = Math.round(totals.hours);
  totals.pounds = Math.round(totals.pounds);
  const ticker = [
    { label: 'Property Surveyor in Chelmsford', ts: mins(3) },
    { label: 'Fitness Studio in Norwich', ts: mins(12) },
    { label: 'Chartered Surveyor in Leeds', ts: mins(27) },
    { label: 'Property Surveyor in Chelmsford', ts: mins(31) },
    { label: 'Digital Agency in Manchester', ts: mins(54) },
  ];
  return { clients, totals, ticker, rate: PUBLIC_FLAT_HOURLY_RATE, isSample: true };
}
