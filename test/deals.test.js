const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');
const { parsePipelinePlan } = require('../lib/forecast/pipelinePlan');
const { prepareDeal, dealsFromPlan, STATUS_TO_SHEET } = require('../lib/deals/map');

test('a deal row is ready for cockpit.deals, and a bad month is refused', () => {
  const ready = prepareDeal({ name: '  Like Zero  ', type: 'project', value: '£1,200.50', startMonth: '2026-12', status: 'verbal', notes: 'Waiting' });
  assert.equal(ready.ok, true);
  assert.equal(ready.row.name, 'Like Zero');
  assert.equal(ready.row.monthly_or_one_off_value, 1200.5);
  assert.equal(ready.row.start_month, '2026-12-01');
  assert.equal(ready.row.status, 'verbal');
  assert.equal(prepareDeal({ name: 'Like Zero', type: 'project', value: '10', startMonth: 'Dec', status: 'lead' }).ok, false);
  assert.equal(prepareDeal({ name: 'Like Zero', type: 'retainer', value: '-1', startMonth: '2026-12', status: 'lead' }).ok, false);
  assert.equal(STATUS_TO_SHEET.verbal, '75');
  assert.equal(STATUS_TO_SHEET.won, undefined);
});

test('sheet stages become deal rows, and retainers stay off the pipeline list', () => {
  const values = [
    [],
    ['', 'Source', 'Work', 'TOTAL', 'Dec-26', 'Jan-26'],
    ['Retainers', '', '', ''],
    ['Louise', '', '', 2000, 2000, ''],
    ['75% High Side', '', '', ''],
    ['Like Zero', 'ClickUp', 'Build', 4000, '', 4000],
    ['On Radar', '', '', ''],
    ['Harbour', 'Referral', 'Watching', 0, 0, ''],
    ['Dead', '', '', ''],
    ['Old Co', '', '', 0, 0, ''],
  ];
  const plan = parsePipelinePlan(values, values.map(() => []));
  const deals = dealsFromPlan(plan);
  const like = deals.find((deal) => deal.name === 'Like Zero');
  assert.equal(like.status, 'verbal');
  assert.equal(like.type, 'project');
  assert.equal(like.value, 4000);
  assert.equal(like.startMonth, '2026-01');
  assert.equal(like.notes, 'ClickUp · Build');
  assert.equal(deals.find((deal) => deal.name === 'Harbour').notes.includes('On Radar'), true);
  assert.equal(deals.find((deal) => deal.name === 'Harbour').status, 'lead');
  assert.equal(deals.find((deal) => deal.name === 'Old Co').status, 'lost');
  assert.equal(deals.some((deal) => deal.name === 'Louise'), false);
});

test('the deals table is the applied cockpit migration and the forecast reads it', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../supabase/deals.sql'), 'utf8');
  assert.match(sql, /create table if not exists cockpit\.deals/);
  assert.match(sql, /status in \('lead', 'call', 'proposal', 'verbal', 'won', 'lost'\)/);
  assert.equal(sql.includes('NOT APPLIED'), false);
  const home = fs.readFileSync(path.join(__dirname, '../app/cockpit/ui/HomeDash.js'), 'utf8');
  assert.match(home, /\/api\/cockpit\/deals/);
  const route = fs.readFileSync(path.join(__dirname, '../app/api/cockpit/deals/route.js'), 'utf8');
  assert.match(route, /importMissingDeals/);
  assert.match(route, /savePipelineDeal/);
});
