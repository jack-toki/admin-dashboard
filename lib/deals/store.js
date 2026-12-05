import { db } from '../supabase.js';
import { supabaseGuard } from '../store/index.js';
import { prepareDeal } from './map.js';

function rowToDeal(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    value: Number(row.monthly_or_one_off_value),
    startMonth: String(row.start_month || '').slice(0, 7),
    status: row.status,
    notes: row.notes || '',
  };
}

function from(env) {
  const guard = supabaseGuard(env);
  if (!guard.ok) return { ok: false, error: guard.error };
  return { ok: true, client: db(env).schema('cockpit') };
}

export async function listDeals(env = process.env) {
  const opened = from(env);
  if (!opened.ok) return { ok: false, error: opened.error, deals: [] };
  const { data, error } = await opened.client.from('deals').select('*').order('created_at', { ascending: true });
  if (error) return { ok: false, error: 'store_failed', deals: [] };
  return { ok: true, deals: (data || []).map(rowToDeal) };
}

export async function saveDeal(input, env = process.env) {
  const opened = from(env);
  if (!opened.ok) return { ok: false, error: opened.error };
  const prepared = prepareDeal(input);
  if (!prepared.ok) return prepared;
  const row = { ...prepared.row, updated_at: new Date().toISOString() };
  const query = input.id
    ? opened.client.from('deals').update(row).eq('id', input.id).select('*').limit(1)
    : opened.client.from('deals').insert(row).select('*').limit(1);
  const { data, error } = await query;
  if (error || !data?.[0]) return { ok: false, error: 'store_failed' };
  return { ok: true, deal: rowToDeal(data[0]) };
}

export async function importMissingDeals(incoming, env = process.env) {
  const current = await listDeals(env);
  if (!current.ok) return current;
  const names = new Set(current.deals.map((deal) => deal.name.toLowerCase()));
  const deals = [...current.deals];
  for (const deal of incoming || []) {
    if (!deal?.name || names.has(deal.name.toLowerCase())) continue;
    const saved = await saveDeal(deal, env);
    if (!saved.ok) continue;
    names.add(saved.deal.name.toLowerCase());
    deals.push(saved.deal);
  }
  return { ok: true, deals };
}
