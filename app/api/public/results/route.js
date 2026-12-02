import { identifyRunAccount, loadRunSummary } from '../../../../lib/automations/publicRuns.js';
import { priceZaps } from '../../../../lib/automations/savings.js';
import { readRateRows } from '../../../../lib/cockpit/rates.js';
import { db } from '../../../../lib/supabase.js';
import { anonymiseSummary, anonymiseTicker, sampleResults } from '../../../../lib/public/anonymise.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public, anonymised client results. No auth. Everything that could identify a
// client (name, log account, Zap titles) is stripped in anonymiseSummary before
// it leaves here, and only clients switched on in CLIENT_LABELS appear.
// Cached at the edge for 60s so the "live" feel never hammers the run log.
const headers = {
  'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
};

export async function GET(req) {
  const range = new URL(req.url).searchParams.get('range') || 'this-month';

  // No run log configured, or nothing published yet → clearly-labelled sample so
  // the page still renders. Never passed off as real (payload carries isSample).
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    return Response.json({ ok: true, ...sampleResults() }, { headers });
  }

  let client;
  try { client = db(); } catch { return Response.json({ ok: true, ...sampleResults() }, { headers }); }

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

  if (!loaded.ok) return Response.json({ ok: true, ...sampleResults() }, { headers });

  const pricedZaps = priceZaps(loaded.summary.zapRows, flatRates);
  const { clients, totals, rate } = anonymiseSummary(loaded.summary, pricedZaps);

  // No client switched on yet → sample, so the preview is never empty.
  if (!clients.length) return Response.json({ ok: true, ...sampleResults() }, { headers });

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

  return Response.json({ ok: true, clients, totals, ticker, rate, isSample: false, asOf: new Date().toISOString() }, { headers });
}
