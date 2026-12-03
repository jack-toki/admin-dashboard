import { buildResults } from '../../../../lib/public/results.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public, anonymised client results. No auth. Everything that could identify a
// client (name, log account, Zap titles) is stripped in buildResults before it
// leaves here, and only clients switched on in CLIENT_LABELS appear.
// Cached at the edge for 60s so the "live" feel never hammers the run log.
// The data is already public and fully anonymised, so it is safe to read from
// any origin. CORS lets the Webflow site (withtoki.co.uk) fetch the all-time
// totals cross-origin from results.withtoki.co.uk for the facts strip.
const headers = {
  'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function GET(req) {
  const range = new URL(req.url).searchParams.get('range') || 'this-month';
  const payload = await buildResults(range);
  return Response.json(payload, { headers });
}
