-- NOT APPLIED. Proposed only. Toki project, schema cockpit.
-- Pipeline deals are not a table yet. Forecast lines still live on the Sheet.
-- Do not run this until the owner approves it.

begin;

create table cockpit.deals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('retainer', 'project')),
  monthly_or_one_off_value numeric(12,2) not null default 0 check (monthly_or_one_off_value >= 0),
  start_month date not null,
  status text not null check (status in ('lead', 'call', 'proposal', 'verbal', 'won', 'lost')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table cockpit.deals enable row level security;
alter table cockpit.deals force row level security;
revoke all on table cockpit.deals from public, anon, authenticated;
grant select, insert, update, delete on table cockpit.deals to service_role;

commit;
