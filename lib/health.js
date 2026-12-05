export const HEALTH = {
  personal: { months: 3, buffer: 500, isaGoal: 10000 },
  toki: { marginFull: 0.5, clientCap: 0.2 },
  labels: { healthy: 75, attention: 50 },
};

function capPoints(ratio) {
  return Math.round(Math.max(0, Math.min(1, ratio)) * 25);
}

export function healthLabel(score) {
  if (score >= HEALTH.labels.healthy) return 'Healthy';
  if (score >= HEALTH.labels.attention) return 'Needs attention';
  return 'At risk';
}

export function personalHealth({ logged = 0, savings = 0, taxWithdrawn = 0, isaPaid = 0 } = {}) {
  const loggedPoints = capPoints(logged / HEALTH.personal.months);
  const bufferPoints = capPoints(savings / HEALTH.personal.buffer);
  const taxPoints = taxWithdrawn > 0 ? capPoints(1 - Math.min(1, taxWithdrawn)) : 25;
  const investPoints = capPoints(isaPaid / HEALTH.personal.isaGoal);
  const checks = [
    { id: 'logged', label: 'Logged on time', points: loggedPoints },
    { id: 'buffer', label: 'Emergency buffer', points: bufferPoints },
    { id: 'tax', label: 'Tax pot', points: taxPoints },
    { id: 'investing', label: 'Investing', points: investPoints },
  ];
  const score = checks.reduce((sum, check) => sum + check.points, 0);
  return { score, checks, label: healthLabel(score) };
}

export function tokiHealth({ revenue = 0, kept = 0, retainers = 0, retainersLater = 0, biggest = 0 } = {}) {
  const marginRatio = revenue > 0 ? kept / revenue : 0;
  const marginPoints = marginRatio >= HEALTH.toki.marginFull ? 25 : capPoints(marginRatio / HEALTH.toki.marginFull);
  const recurringPoints = revenue > 0 ? capPoints(retainers / revenue) : 0;
  const bookedPoints = retainers > 0 ? capPoints(retainersLater / retainers) : 0;
  const share = revenue > 0 ? biggest / revenue : 1;
  const spreadPoints = share <= HEALTH.toki.clientCap ? 25 : capPoints(HEALTH.toki.clientCap / share);
  const checks = [
    { id: 'margin', label: 'Margin', points: marginPoints },
    { id: 'recurring', label: 'Recurring', points: recurringPoints },
    { id: 'booked', label: 'Still booked in 6 months', points: bookedPoints },
    { id: 'spread', label: 'Spread', points: spreadPoints },
  ];
  const score = checks.reduce((sum, check) => sum + check.points, 0);
  return { score, checks, label: healthLabel(score) };
}
