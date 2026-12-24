-- Paani Alert required features:
-- 1) leak reports + any report type can be "in progress" (dispatched)
-- 2) AI urgency rating from Gemini photo triage
-- 3) community water tanker request queue

alter table public.reports drop constraint if exists reports_type_check;
alter table public.reports
  add constraint reports_type_check
  check (type in ('leak', 'flood', 'missed_water', 'got_water', 'pothole'));

alter table public.reports drop constraint if exists reports_dispatched_only_missed;

alter table public.reports
  add column if not exists ai_urgency text
  check (ai_urgency is null or ai_urgency in ('low', 'medium', 'high', 'critical'));

create table if not exists public.tanker_requests (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  area_id uuid not null references public.areas(id) on delete cascade,
  note text check (note is null or char_length(note) <= 280),
  status text not null default 'queued' check (status in ('queued', 'dispatched', 'completed', 'cancelled')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  dispatched_at timestamptz,
  completed_at timestamptz
);

-- A device can have only one active (queued / dispatched) tanker request at a time.
create unique index if not exists tanker_one_active_per_device_idx
  on public.tanker_requests (device_id)
  where status in ('queued', 'dispatched');

create index if not exists tanker_status_created_idx on public.tanker_requests (status, created_at);
create index if not exists tanker_area_idx on public.tanker_requests (area_id);

drop trigger if exists tanker_requests_set_updated_at on public.tanker_requests;
create trigger tanker_requests_set_updated_at
  before update on public.tanker_requests
  for each row execute function public.set_updated_at();

alter table public.tanker_requests enable row level security;
revoke all on table public.tanker_requests from anon, authenticated;
