-- Lock tournament writes to the row's owner.
--
-- Before: any authenticated user could UPDATE any tournament (USING true, no WITH CHECK) and
-- INSERT a tournament for any "user" (WITH CHECK true). DELETE was already owner-only.
-- pocket_tournaments was already owner-only for INSERT/UPDATE/DELETE, so it is unchanged.
-- Read policies are intentionally left alone here. Safe to re-run: every policy is dropped if it exists first.

drop policy if exists "Enable update for authenticated users only" on public.tournaments;
drop policy if exists "Enable update for owners only" on public.tournaments;
create policy "Enable update for owners only"
  on public.tournaments
  for update
  to authenticated
  using ((select auth.uid()) = "user")
  with check ((select auth.uid()) = "user");

drop policy if exists "Enable insert for authenticated users only" on public.tournaments;
drop policy if exists "Enable insert for owners only" on public.tournaments;
create policy "Enable insert for owners only"
  on public.tournaments
  for insert
  to authenticated
  with check ((select auth.uid()) = "user");
