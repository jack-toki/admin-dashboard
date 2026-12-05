-- Applied on toki-admin-dash (hcjybjpimqzsueyslxvl), schema cockpit.
-- The forecast reads and writes these rows. A matching line is also written
-- on Pipeline Forecast V2 when that stage has a free row.

begin;

create table if not exists cockpit.deals (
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
