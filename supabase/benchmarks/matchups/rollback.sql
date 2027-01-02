-- Manual rollback for 20261227010000 only. Restore the original 20261204130000 RPC body.
-- Keep the guard, replacement, and identity checks atomic even in autocommit mode.
do $change$
declare
  target constant regprocedure := 'public.get_authenticated_user_matchup_aggregates_v1()'::regprocedure;
  original pg_catalog.pg_proc%rowtype;
  previous_timeout constant text := current_setting('lock_timeout');
begin
  set local lock_timeout = '3s';
  select * into strict original from pg_catalog.pg_proc where oid = target;
  if md5(original.prosrc) <> '7b342389f1bab4518f5d7d83d320d844'
     or original.prolang <> (select oid from pg_catalog.pg_language where lanname = 'sql')
     or not original.prosecdef or original.provolatile <> 's'
     or original.proconfig is distinct from array['search_path=""']
     or original.proisstrict or original.proleakproof or original.proparallel <> 'u'
     or original.procost <> 100 or original.prorows <> 1000 then
    raise exception 'Unexpected matchup RPC definition. Compare the live function with the reviewed baseline.';
  end if;
  if has_function_privilege('anon', target, 'execute')
     or not has_function_privilege('authenticated', target, 'execute')
     or not has_function_privilege('service_role', target, 'execute') then
    raise exception 'Unexpected matchup RPC permissions.';
  end if;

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

  if not exists (
    select 1 from pg_catalog.pg_proc
    where oid = target and proowner = original.proowner
      and proacl is not distinct from original.proacl
      and proconfig is not distinct from original.proconfig
      and prosecdef and provolatile = 's' and md5(prosrc) = 'ff7bf4b5ad6b6066d1fa430ea065f959'
  ) then
    raise exception 'Matchup RPC replacement failed verification.';
  end if;
  perform set_config('lock_timeout', previous_timeout, true);
end;
$change$;
