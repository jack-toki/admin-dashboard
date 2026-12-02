import { buildResults } from '../../../../lib/public/results.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public, anonymised client results. No auth. Everything that could identify a
// client (name, log account, Zap titles) is stripped in buildResults before it
// leaves here, and only clients switched on in CLIENT_LABELS appear.
// Cached at the edge for 60s so the "live" feel never hammers the run log.
const headers = {
  'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
};

export async function GET(req) {
  const range = new URL(req.url).searchParams.get('range') || 'this-month';
  const payload = await buildResults(range);
  return Response.json(payload, { headers });
}
