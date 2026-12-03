-- Cloud sync table for Ditya Hub personal state (Quran checks, daily rhythm, custom schedule, reminder preference).
-- Follows Supabase RLS security checklist: RLS enabled, explicit TO authenticated, ownership predicate in USING & WITH CHECK.

create table if not exists public.ditya_hub_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  quran_checks jsonb not null default '{}'::jsonb,
  rhythm_checks jsonb not null default '{}'::jsonb,
  custom_schedule jsonb,
  reminders_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.ditya_hub_state add column if not exists custom_schedule jsonb;
alter table public.ditya_hub_state add column if not exists reminders_enabled boolean not null default false;

alter table public.ditya_hub_state enable row level security;

drop policy if exists "Users can read own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can read own Ditya Hub state"
on public.ditya_hub_state
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can insert own Ditya Hub state"
on public.ditya_hub_state
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can update own Ditya Hub state"
on public.ditya_hub_state
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
