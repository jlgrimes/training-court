-- A player's own name, used on TC Wrapped. It has its own table because "user data" is readable by everyone.
create table public.player_names (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60)
);

alter table public.player_names enable row level security;

revoke all on public.player_names from anon, authenticated;
grant select, insert, update, delete on public.player_names to authenticated;

create policy "Players read their own name" on public.player_names
  for select to authenticated using ((select auth.uid()) = id);
create policy "Players add their own name" on public.player_names
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Players change their own name" on public.player_names
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Players remove their own name" on public.player_names
  for delete to authenticated using ((select auth.uid()) = id);
