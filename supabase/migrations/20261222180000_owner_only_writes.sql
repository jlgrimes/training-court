-- Close writes that let people change or add rows that aren't theirs,
-- and stop feedback, which holds email addresses, from being readable by everyone.
drop policy "Enable insert for authenticated users only" on public."feedback";
drop policy "Enable read access for all users" on public."feedback";
drop policy "Enable read access for authenticated users" on public."feedback";
drop policy "Enable update for users based on email" on public."feedback";
drop policy "Enable insert for authenticated users only" on public."final_deck_list_cards";
drop policy "Enable insert access for all users" on public."final_major_tournaments";
drop policy "Enable update access for all users" on public."final_major_tournaments";
drop policy "Enable insert for authenticated users only" on public."friend requests";
drop policy "Enable insert for authenticated users only" on public."logs";
drop policy "Enable insert for authenticated users only" on public."pocket_games";
drop policy "Enable insert for authenticated users only" on public."user data";
drop policy "Enable update for authenticated users only" on public."user data";

-- Profiles: players add and change only their own.
create policy "Players add their own profile" on public."user data"
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Players change their own profile" on public."user data"
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Feedback holds email addresses: players send their own, only admins read or mark it fixed.
-- Same admins as isUserAnAdmin (components/admin/admin.utils.ts).
create policy "Players send their own feedback" on public."feedback"
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Admins read feedback" on public."feedback"
  for select to authenticated using ((select auth.uid()) in ('01a36333-aa26-47e1-bec6-bbdd596a7020', '830cc5da-0dc2-44cf-a2b4-676090922637', 'f0a37b75-3ecb-4aaa-a5ac-ecb679685ed2'));
create policy "Admins update feedback" on public."feedback"
  for update to authenticated using ((select auth.uid()) in ('01a36333-aa26-47e1-bec6-bbdd596a7020', '830cc5da-0dc2-44cf-a2b4-676090922637', 'f0a37b75-3ecb-4aaa-a5ac-ecb679685ed2')) with check ((select auth.uid()) in ('01a36333-aa26-47e1-bec6-bbdd596a7020', '830cc5da-0dc2-44cf-a2b4-676090922637', 'f0a37b75-3ecb-4aaa-a5ac-ecb679685ed2'));

-- Battle logs and Pocket games can only be added to your own account.
create policy "Players add their own logs" on public."logs"
  for insert to authenticated with check ((select auth.uid()) = "user");
create policy "Players add their own Pocket games" on public."pocket_games"
  for insert to authenticated with check ((select auth.uid()) = "user");

-- Friend links: create your own. Accepting someone else's only counts down its uses.
create policy "Players create their own friend requests" on public."friend requests"
  for insert to authenticated with check ((select auth.uid()) = user_sending);
revoke update on public."friend requests" from anon, authenticated;
grant update (uses_remaining) on public."friend requests" to authenticated;
