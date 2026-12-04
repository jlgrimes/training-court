-- Optional Statler tournament id (10000000 + the Limitless event id, e.g. 10000586) for a
-- tournament created from a Statler event suggestion. Null for tournaments entered by hand.
-- Many users log the same real event, so the id is NOT unique across the table.
alter table public.tournaments
  add column if not exists statler_tournament_id bigint;

comment on column public.tournaments.statler_tournament_id is
  'Statler tournament id (10000000 + Limitless event id) when created from a Statler event suggestion; null otherwise.';

-- One row per (user, Statler event): guards against double-clicks / two tabs adding the same
-- event twice. Partial, so the many existing (and future manual) rows with a null id are
-- unaffected. It also serves as the lookup index for "which suggested events does this user
-- already have" (user = ? and statler_tournament_id in (...)).
create unique index if not exists tournaments_user_statler_tournament_id_key
  on public.tournaments ("user", statler_tournament_id)
  where statler_tournament_id is not null;
