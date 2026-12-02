import { identifyRunAccount, loadRunSummary } from '../automations/publicRuns.js';
import { priceZaps } from '../automations/savings.js';
import { readRateRows } from '../cockpit/rates.js';
import { db } from '../supabase.js';
import { anonymiseSummary, anonymiseTicker, sampleResults } from './anonymise.js';

// Builds the public, anonymised client-results payload. Shared by the API route
// (so the page can refresh on the client) and the /live page server component
// (so the dashboard renders with real data on first paint, never blank while it
// waits for a client-side fetch to fire). Always returns a payload with ok:true;
// anything missing or failing falls back to clearly-labelled sample data so the
// page is never empty.
export async function buildResults(range = 'this-month') {
  // No run log configured, or nothing published yet → clearly-labelled sample so
  // the page still renders. Never passed off as real (payload carries isSample).
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    return { ok: true, ...sampleResults() };
  }

  let client;
  try { client = db(); } catch { return { ok: true, ...sampleResults() }; }

  // Keep any per-Zap minute overrides (the client-stated time, so time saved
  // matches the cockpit) but drop client-specific hourly rates, so £ saved is the
  // flat £50/hr used for anonymising.
  let flatRates = [];
  try { flatRates = (await readRateRows()).filter((rate) => !String(rate?.id || '').startsWith('client:')); } catch { flatRates = []; }

  const loaded = await loadRunSummary(({ from, to, offset, pageSize }) => client
    .from('runs')
    .select('account,zap_id,zap_title,ts,counts')
    .gte('ts', from)
    .lt('ts', to)
    .order('ts', { ascending: true })
    .range(offset, offset + pageSize - 1), new Date(), flatRates, range);

  if (!loaded.ok) return { ok: true, ...sampleResults() };

  const pricedZaps = priceZaps(loaded.summary.zapRows, flatRates);
  const { clients, totals, rate } = anonymiseSummary(loaded.summary, pricedZaps);

  // No client switched on yet → sample, so the preview is never empty.
  if (!clients.length) return { ok: true, ...sampleResults() };

  // Recent runs for the ticker: last 7 days, newest first, anonymised.
  let ticker = [];
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const recent = await client
      .from('runs')
      .select('account,ts')
      .gte('ts', since)
      .order('ts', { ascending: false })
      .range(0, 200);
    if (!recent.error) ticker = anonymiseTicker(recent.data || [], (a) => identifyRunAccount(a), undefined, 40);
  } catch { ticker = []; }

  return { ok: true, clients, totals, ticker, rate, isSample: false, asOf: new Date().toISOString() };
}
