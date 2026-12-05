import { canAccess, readSession } from '../../../../lib/auth.js';
import { dealsFromPlan, STATUS_TO_SHEET } from '../../../../lib/deals/map.js';
import { importMissingDeals, listDeals, saveDeal } from '../../../../lib/deals/store.js';
import { readPipelinePlan, savePipelineDeal } from '../../../../lib/forecast/pipelineRead.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function denied(session) {
  if (!session) return Response.json({ error: 'unauthenticated' }, { status: 401 });
  if (!canAccess(session, 'toki')) return Response.json({ error: 'forbidden' }, { status: 403 });
  return null;
}

export async function GET(req) {
  const block = denied(readSession(req));
  if (block) return block;
  const read = await listDeals();
  if (!read.ok) return Response.json({ ok: false, error: read.error, deals: [] }, { status: 503 });
  let deals = read.deals;
  try {
    const sheet = await readPipelinePlan();
    if (sheet.ok) {
      const imported = await importMissingDeals(dealsFromPlan(sheet.plan));
      if (imported.ok) deals = imported.deals;
    }
  } catch { /* the sheet is optional; the table is the record */ }
  return Response.json({ ok: true, deals });
}

async function mirrorDeal(deal) {
  const stage = STATUS_TO_SHEET[deal.status];
  if (!stage) return { sheet: 'kept' };
  const read = await readPipelinePlan();
  if (!read.ok) return { sheet: 'kept' };
  const existing = Object.values(read.plan.stages || {}).flatMap((stageRow) => stageRow.deals || [])
    .find((item) => item.name.toLowerCase() === deal.name.toLowerCase());
  const written = await savePipelineDeal({
    plan: read.plan,
    input: {
      row: existing?.row,
      name: deal.name,
      source: existing?.source || '',
      work: existing?.work || '',
      stage,
    },
  });
  return { sheet: written.status === 'written' ? 'written' : 'kept', reason: written.reason || written.status };
}

export async function POST(req) {
  const block = denied(readSession(req));
  if (block) return block;
  let body = {};
  try { body = await req.json(); } catch { body = {}; }
  const saved = await saveDeal(body);
  if (!saved.ok) return Response.json({ ok: false, error: saved.error }, { status: saved.error === 'invalid' ? 400 : 503 });
  let sheet = { sheet: 'kept' };
  try { sheet = await mirrorDeal(saved.deal); } catch { sheet = { sheet: 'kept' }; }
  return Response.json({ ok: true, deal: saved.deal, ...sheet });
}
