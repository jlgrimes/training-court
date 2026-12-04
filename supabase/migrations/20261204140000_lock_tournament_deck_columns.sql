-- Step 2 of 2. Apply ONLY after the app version that reads decks through get_tournament_decks /
-- get_pocket_tournament_decks is deployed (any client still selecting deck or * gets a permission error).
--
-- Rows stay publicly readable (shared links keep working), but the deck columns can no longer be selected
-- directly by anon/authenticated, including the owner. Decks are read through the step-1 functions, which
-- return them only to the owner or after the tournament is over.
--
-- NOTE: column grants are explicit. A column added to these tables later is NOT selectable by the app
-- until it is added to the grant below.

revoke select on public.tournaments from anon, authenticated;
grant select (
  id, created_at, "user", name, date_from, date_to, category, placement, format, notes,
  hat_type, decklist_id, statler_tournament_id
) on public.tournaments to anon, authenticated;

revoke select on public.pocket_tournaments from anon, authenticated;
grant select (
  id, created_at, "user", name, date_from, date_to, category, format, placement, notes
) on public.pocket_tournaments to anon, authenticated;

-- Rollback (if needed): grant select on public.tournaments, public.pocket_tournaments to anon, authenticated;
