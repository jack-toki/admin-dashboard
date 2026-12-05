export const DEAL_STATUS = [
  { id: 'lead', label: 'Lead', probability: 0.1 },
  { id: 'call', label: 'Call', probability: 0.25 },
  { id: 'proposal', label: 'Proposal', probability: 0.5 },
  { id: 'verbal', label: 'Verbal yes', probability: 0.75 },
  { id: 'won', label: 'Won', probability: 1 },
  { id: 'lost', label: 'Lost', probability: 0 },
];

export function retainerEndMonth(currentKey, totalPayments, paid = 1) {
  const match = String(currentKey || '').match(/^(\d{4})-(\d{2})$/);
  const total = Number(totalPayments);
  const done = Number(paid);
  if (!match || !Number.isFinite(total) || total < 1 || !Number.isFinite(done)) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + (total - done), 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function weightedDeal(value, probability) {
  const amount = Number(value) || 0;
  const chance = Number(probability) || 0;
  return Math.round(amount * chance);
}
