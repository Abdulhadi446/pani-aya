-- Pani Aya? initial schema
-- Community reports of missed water, arrived water, flooding and potholes in Karachi.
-- Security model: RLS enabled on all tables, no anon/authenticated policies or grants.
-- All access goes through the Next.js server using the server-only secret key.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.areas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ur text not null,
  lat double precision not null,
  lng double precision not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.areas(id) on delete cascade,
  type text not null check (type in ('missed_water', 'got_water', 'flood', 'pothole')),
  status text not null default 'new' check (status in ('new', 'seen', 'dispatched', 'resolved')),
  note text check (note is null or char_length(note) <= 280),
  photo_url text,
  ai_label text,
  ai_confidence numeric check (ai_confidence is null or (ai_confidence >= 0 and ai_confidence <= 1)),
  ai_reason text,
  lat double precision,
  lng double precision,
  device_id text not null,
  admin_note text,
  eta_text text,
  report_date date not null default ((now() at time zone 'Asia/Karachi')::date),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint reports_dispatched_only_missed check (status <> 'dispatched' or type = 'missed_water')
);

create table if not exists public.confirmations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  device_id text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes / constraints
-- ---------------------------------------------------------------------------

-- One report per anonymous device, area, type and Karachi calendar day.
create unique index if not exists reports_dedupe_idx
  on public.reports (device_id, area_id, type, report_date);

create index if not exists reports_area_date_idx on public.reports (area_id, report_date);
create index if not exists reports_status_idx on public.reports (status);
create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_type_date_idx on public.reports (type, report_date);

create unique index if not exists confirmations_report_device_idx
  on public.confirmations (report_id, device_id);

create index if not exists confirmations_report_id_idx on public.confirmations (report_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reports_set_updated_at on public.reports;
create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS and privileges: server-only access
-- ---------------------------------------------------------------------------

alter table public.areas enable row level security;
alter table public.reports enable row level security;
alter table public.confirmations enable row level security;

revoke all on table public.areas from anon, authenticated;
revoke all on table public.reports from anon, authenticated;
revoke all on table public.confirmations from anon, authenticated;

-- No policies are created for anon or authenticated on purpose.
-- The server uses the Supabase secret key (service role), which bypasses RLS.
