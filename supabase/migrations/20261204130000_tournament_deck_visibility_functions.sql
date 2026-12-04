-- Step 1 of 2 (additive, safe to apply before the app deploy): functions that return a tournament's
-- deck only to its owner, or to anyone once the tournament is over. The app reads decks through these.
-- Step 2 (20261204140000_lock_tournament_deck_columns.sql) then revokes direct SELECT on the deck columns.

-- Over = the end of date_to's calendar day in the latest timezone on Earth (UTC-12, which POSIX names
-- 'Etc/GMT+12'), i.e. (date_to + 1 day) 12:00 UTC. That never reveals a deck while any timezone is still
-- on the last day. The web client shows the question mark until the viewer's own local midnight, which
-- is never later than this, so the server never hides a deck the client would show.
create or replace function public.tournament_deck_is_visible(owner uuid, date_to date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.uid()) = owner, false)
      or now() >= ((date_to + 1)::timestamp at time zone 'Etc/GMT+12')
$$;

-- PTCG: deck and statler_code are hidden (null) until visible. decklist_id stays a plain column:
-- it points at an owner-only decklists row, so it reveals nothing on its own.
create or replace function public.get_tournament_decks(ids uuid[])
returns table (id uuid, deck text, statler_code text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    case when public.tournament_deck_is_visible(t."user", t.date_to) then t.deck end,
    case when public.tournament_deck_is_visible(t."user", t.date_to) then t.statler_code end
  from public.tournaments t
  where t.id = any(ids)
$$;

create or replace function public.get_pocket_tournament_decks(ids uuid[])
returns table (id uuid, deck text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    case when public.tournament_deck_is_visible(t."user", t.date_to) then t.deck end
  from public.pocket_tournaments t
  where t.id = any(ids)
$$;

revoke all on function public.tournament_deck_is_visible(uuid, date) from public;
revoke all on function public.get_tournament_decks(uuid[]) from public;
revoke all on function public.get_pocket_tournament_decks(uuid[]) from public;
grant execute on function public.tournament_deck_is_visible(uuid, date) to anon, authenticated, service_role;
grant execute on function public.get_tournament_decks(uuid[]) to anon, authenticated, service_role;
grant execute on function public.get_pocket_tournament_decks(uuid[]) to anon, authenticated, service_role;

-- The two stats RPCs the app calls read tournaments.deck. Once the column is revoked they must run as
-- definer, and they apply the same visibility rule so they can't be used to read hidden decks.

-- Matchups for the signed-in user (unchanged except the deck/decklist visibility wrap and security definer).
create or replace function public.get_authenticated_user_matchup_aggregates_v1()
returns table(source text, deck text, decklist_id uuid, opp_deck text, format text, wins integer, losses integer, ties integer, going_first_wins integer, going_first_losses integer, going_first_ties integer, going_second_wins integer, going_second_losses integer, going_second_ties integer, last_played timestamp with time zone)
language sql
stable
security definer
set search_path = ''
as $function$
  with viewer as materialized (
    select auth.uid() as uuid_id
  ),
  tournament_rows as (
    -- Rounds owned directly by the authenticated user.
    select
      coalesce(case when public.tournament_deck_is_visible(t."user", t.date_to) then t.deck end, '')::text as deck,
      t.decklist_id,
      coalesce(tr.deck, '')::text as opp_deck,
      tr.result as results,
      coalesce(tr.match_end_reason, '')::text as match_end_reason,
      tr.turn_orders,
      t.date_from::timestamptz as played_at,
      coalesce(t.format, '')::text as format
    from public."tournament rounds" tr
    join public.tournaments t on t.id = tr.tournament
    cross join viewer v
    where v.uuid_id is not null
      and tr."user" = v.uuid_id::text

    union all

    -- Preserve v5 behavior for legacy rows whose round owner differs
    -- from the tournament owner, without returning duplicates.
    select
      coalesce(case when public.tournament_deck_is_visible(t."user", t.date_to) then t.deck end, '')::text,
      t.decklist_id,
      coalesce(tr.deck, '')::text,
      tr.result,
      coalesce(tr.match_end_reason, '')::text,
      tr.turn_orders,
      t.date_from::timestamptz,
      coalesce(t.format, '')::text
    from public.tournaments t
    join public."tournament rounds" tr on tr.tournament = t.id
    cross join viewer v
    where v.uuid_id is not null
      and t."user" = v.uuid_id
      and tr."user" is distinct from v.uuid_id::text
  ),
  source_rows as (
    select
      'Battle Logs'::text as source,
      coalesce(l.archetype, '')::text as deck,
      l.decklist_id,
      coalesce(l.opp_archetype, '')::text as opp_deck,
      coalesce(l.result, '')::text as result,
      ''::text as match_end_reason,
      coalesce(l.turn_order, '')::text as turn_order,
      l.created_at::timestamptz as played_at,
      coalesce(l.format, '')::text as format
    from public.logs l
    cross join viewer v
    where v.uuid_id is not null
      and l."user" = v.uuid_id

    union all

    select
      'Tournament Rounds'::text,
      tr.deck,
      tr.decklist_id,
      tr.opp_deck,
      coalesce(round_result.result, '')::text,
      tr.match_end_reason,
      coalesce(
        tr.turn_orders[round_result.idx::integer],
        ''
      )::text,
      tr.played_at,
      tr.format
    from tournament_rows tr
    cross join lateral unnest(tr.results)
      with ordinality as round_result(result, idx)
  )
  select
    sr.source,
    sr.deck,
    sr.decklist_id,
    sr.opp_deck,
    sr.format,
    count(*) filter (where sr.result = 'W')::integer,
    count(*) filter (where sr.result = 'L')::integer,
    count(*) filter (
      where sr.result not in ('W', 'L')
    )::integer,
    count(*) filter (
      where sr.turn_order = '1' and sr.result = 'W'
    )::integer,
    count(*) filter (
      where sr.turn_order = '1' and sr.result = 'L'
    )::integer,
    count(*) filter (
      where sr.turn_order = '1'
        and sr.result not in ('W', 'L')
    )::integer,
    count(*) filter (
      where sr.turn_order = '2' and sr.result = 'W'
    )::integer,
    count(*) filter (
      where sr.turn_order = '2' and sr.result = 'L'
    )::integer,
    count(*) filter (
      where sr.turn_order = '2'
        and sr.result not in ('W', 'L')
    )::integer,
    max(sr.played_at)
  from source_rows sr
  where sr.deck <> ''
    and sr.match_end_reason not in ('ID', 'No show', 'Bye')
  group by
    sr.source,
    sr.deck,
    sr.decklist_id,
    sr.opp_deck,
    sr.format;
$function$;

revoke all on function public.get_authenticated_user_matchup_aggregates_v1() from public, anon;
grant execute on function public.get_authenticated_user_matchup_aggregates_v1() to authenticated, service_role;

-- Premium per-deck chart (same output; hidden decks are excluded instead of leaking via the userid arg).
create or replace function public.getusertournamentresults(userid uuid)
returns table(tournament_deck text, round_deck text, total_wins integer, total_losses integer, total_ties integer, total_matches integer, win_rate numeric, tie_rate numeric)
language plpgsql
security definer
set search_path = ''
as $function$
begin
    return query
    select t.deck as tournament_deck,
           unr.deck as round_deck,
           sum(case when result_value = 'W' then 1 else 0 end)::int as total_wins,
           sum(case when result_value = 'L' then 1 else 0 end)::int as total_losses,
           sum(case when result_value = 'T' then 1 else 0 end)::int as total_ties,
           count(result_value)::int as total_matches,
           round(sum(case when result_value = 'W' then 1 else 0 end)::numeric / count(result_value) * 100, 2) as win_rate,
           round(sum(case when result_value = 'T' then 1 else 0 end)::numeric / count(result_value) * 100, 2) as tie_rate
    from public.tournaments t
    join (
        select tr.tournament, tr.deck, unnest(tr.result) as result_value
        from public."tournament rounds" tr
    ) unr on t.id = unr.tournament
    where t."user" = userid
      and public.tournament_deck_is_visible(t."user", t.date_to)
      and unr.deck != ''
    group by t.deck, unr.deck
    order by total_matches desc, t.deck, unr.deck;
end;
$function$;
