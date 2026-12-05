-- Naung usage log (User mode). Run once in the Supabase SQL editor.
-- The backend writes with the service key (bypasses RLS); nobody else can read or write.

create table if not exists public.usage_events (
  id          bigint generated always as identity primary key,
  session_id  text        not null check (char_length(session_id) between 8 and 64),
  event       text        not null check (event in ('session_start', 'timetable_added', 'route_viewed', 'route_started', 'arrived', 'helped')),
  props       jsonb       not null default '{}'::jsonb,
  ts          timestamptz not null,
  created_at  timestamptz not null default now()
);

create index if not exists usage_events_session_idx on public.usage_events (session_id);
create index if not exists usage_events_event_idx on public.usage_events (event);

alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

-- Counts for GET /usage/summary: one row per event, per "Did this help?" answer, plus distinct sessions.
create or replace view public.usage_summary as
  select event as key, count(*)::int as n from public.usage_events group by event
  union all
  select 'helped:' || (props->>'answer'), count(*)::int
    from public.usage_events where event = 'helped' and props ? 'answer' group by props->>'answer'
  union all
  select '_sessions', count(distinct session_id)::int from public.usage_events;

revoke all on public.usage_summary from anon, authenticated;
