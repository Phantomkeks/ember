-- Run in the Supabase SQL Editor. Safe to run again.
create table if not exists public.workouts (
  id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  workout_date date not null,
  comment text not null default '' check (char_length(comment) <= 10000),
  template text check (template in ('A', 'B')),
  phase text not null default 'custom' check (phase in ('intro', 'target', 'custom')),
  exercises jsonb not null default '[]'::jsonb
    check (jsonb_typeof(exercises) = 'array' and jsonb_array_length(exercises) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- IDs are unique per account, so the same backup can be imported into several accounts.
  primary key (user_id, id)
);

-- Upgrades installations created with a primary key on id alone.
do $$
declare
  old_key text;
begin
  select conname into old_key
  from pg_constraint
  where conrelid = 'public.workouts'::regclass
    and contype = 'p'
    and pg_get_constraintdef(oid) = 'PRIMARY KEY (id)';
  if old_key is not null then
    execute format('alter table public.workouts drop constraint %I', old_key);
    alter table public.workouts add primary key (user_id, id);
  end if;
end;
$$;

create index if not exists workouts_user_date_idx on public.workouts (user_id, workout_date desc);
alter table public.workouts enable row level security;

revoke all on public.workouts from anon;
grant select, insert, update, delete on public.workouts to authenticated;

drop policy if exists "Read own workouts" on public.workouts;
create policy "Read own workouts" on public.workouts
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Insert own workouts" on public.workouts;
create policy "Insert own workouts" on public.workouts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Update own workouts" on public.workouts;
create policy "Update own workouts" on public.workouts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Delete own workouts" on public.workouts;
create policy "Delete own workouts" on public.workouts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_workout_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workout_updated_at on public.workouts;
create trigger workout_updated_at
  before update on public.workouts
  for each row execute function public.set_workout_updated_at();

-- Optional session tracking; also upgrades existing installations.
alter table public.workouts
  add column if not exists session jsonb not null default '{}'::jsonb
  check (jsonb_typeof(session) = 'object');
