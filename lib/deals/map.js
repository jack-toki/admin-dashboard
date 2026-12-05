import { DEAL_STATUS } from '../forecastMath.js';

export const SHEET_TO_STATUS = {
  75: 'verbal',
  50: 'proposal',
  25: 'call',
  10: 'lead',
  radar: 'lead',
  dead: 'lost',
};

export const STATUS_TO_SHEET = {
  lead: '10',
  call: '25',
  proposal: '50',
  verbal: '75',
  lost: 'dead',
};

export function prepareDeal(input) {
  const name = String(input?.name || '').trim().replace(/\s+/g, ' ');
  const type = input?.type === 'retainer' || input?.type === 'project' ? input.type : '';
  const status = DEAL_STATUS.some((item) => item.id === input?.status) ? input.status : '';
  const value = Number(String(input?.value ?? '').replace(/£/g, '').replace(/,/g, ''));
  const start = String(input?.startMonth || '').slice(0, 7);
  if (!name || !type || !status || !Number.isFinite(value) || value < 0 || !/^\d{4}-\d{2}$/.test(start)) {
    return { ok: false, error: 'invalid' };
  }
  return {
    ok: true,
    row: {
      name,
      type,
      monthly_or_one_off_value: value,
      start_month: `${start}-01`,
      status,
      notes: String(input?.notes || '').trim(),
    },
  };
}

export function dealsFromPlan(plan) {
  const labels = plan?.months || [];
  const keys = plan?.monthKeys || [];
  const byLabel = new Map(labels.map((label, index) => [label, keys[index]]));
  const rows = plan?.rows || [];
  const stages = plan?.stages || {};
  return Object.values(stages).flatMap((stage) => (stage.deals || []).map((deal) => {
    const status = SHEET_TO_STATUS[deal.stage];
    if (!status || !deal.name) return null;
    const hit = (deal.months || []).find((month) => month.minor != null);
    const startMonth = (hit && byLabel.get(hit.header)) || plan?.monthKeys?.[0] || '';
    const section = rows.find((row) => row.row === deal.row)?.section || '';
    const notes = [deal.source, deal.work, deal.stage === 'radar' ? 'On Radar' : ''].filter(Boolean).join(' · ');
    return {
      name: deal.name,
      type: /retainer/i.test(section) ? 'retainer' : 'project',
      value: hit ? hit.minor / 100 : 0,
      startMonth,
      status,
      notes,
    };
  })).filter(Boolean);
}
