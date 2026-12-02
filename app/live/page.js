import Live from './Live';
import { buildResults } from '../../lib/public/results.js';

export const dynamic = 'force-dynamic';

export default async function LivePage() {
  // Fetch the initial "this month" data on the server so the dashboard renders
  // with real numbers on first paint, rather than depending on a client-side
  // fetch firing after hydration (which could leave it stuck on "Loading…").
  let initialData = null;
  try { initialData = await buildResults('this-month'); } catch { initialData = null; }
  return <Live initialData={initialData} />;
}
