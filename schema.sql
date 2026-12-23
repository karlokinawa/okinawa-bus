create table public.bus_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 65536),
  updated_at timestamptz not null default now()
);
alter table public.bus_profiles enable row level security;
revoke all on public.bus_profiles from anon, authenticated;
grant select, insert, update, delete on public.bus_profiles to authenticated;
create policy "own profile select" on public.bus_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "own profile insert" on public.bus_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own profile update" on public.bus_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own profile delete" on public.bus_profiles for delete to authenticated using ((select auth.uid()) = user_id);
