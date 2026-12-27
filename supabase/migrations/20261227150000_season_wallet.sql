begin;

create table public.season_cards (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game text not null check (game in ('pokemon-tcg', 'pokemon-pocket')),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  revision bigint not null default 1,
  primary key (user_id, game)
);

alter table public.season_cards enable row level security;
revoke all on public.season_cards from anon, authenticated, public;
grant select, insert, update on public.season_cards to authenticated;
create policy own_season_card on public.season_cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Keep the results grouped by game sequence so the shared record calculator
-- can switch between match and individual game scoring without another query.
create function public.season_summary(
  p_game text, p_start date, p_through date,
  p_log_start timestamptz, p_log_end timestamptz,
  p_rounds boolean, p_logs boolean
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  player uuid := auth.uid();
  tcg_owner public.tournaments."user"%type := player;
  pocket_owner public.pocket_tournaments."user"%type := player;
  round_owner public."tournament rounds"."user"%type := player;
  pocket_round_owner public.pocket_tournament_rounds."user"%type := player;
  log_owner public.logs."user"%type := player;
  awards jsonb;
  summary jsonb;
begin
  if player is null or p_game not in ('pokemon-tcg', 'pokemon-pocket') then
    raise exception 'Invalid player or game';
  end if;
  select settings->'awards' into awards from public.season_cards
    where user_id = player and game = p_game;

  with events as materialized (
    select id from public.tournaments
    where p_game = 'pokemon-tcg' and "user" = tcg_owner
      and date_from >= (p_start::timestamp at time zone 'UTC')
      and date_from < ((p_through + 1)::timestamp at time zone 'UTC')
    union all
    select id from public.pocket_tournaments
    where p_game = 'pokemon-pocket' and "user" = pocket_owner
      and date_from >= (p_start::timestamp at time zone 'UTC')
      and date_from < ((p_through + 1)::timestamp at time zone 'UTC')
  ), outcomes as (
    select r.result::text[] as result, count(*) as n
    from public."tournament rounds" r join events e on e.id = r.tournament
    where p_rounds and p_game = 'pokemon-tcg' and r."user" = round_owner
      and cardinality(r.result) > 0 group by r.result
    union all
    select r.result::text[], count(*)
    from public.pocket_tournament_rounds r join events e on e.id = r.tournament
    where p_rounds and p_game = 'pokemon-pocket' and r."user" = pocket_round_owner
      and cardinality(r.result) > 0 group by r.result
    union all
    select array[l.result::text], count(*) from public.logs l
    where p_logs and p_game = 'pokemon-tcg' and l."user" = log_owner
      and l.created_at >= p_log_start and l.created_at < p_log_end
      and l.result in ('W','L','T') group by l.result
  )
  select jsonb_build_object(
    'tournaments', count(*),
    'points', coalesce(sum((awards->(id::text)->>'points')::bigint), 0),
    'cents', coalesce(sum((awards->(id::text)->>'cents')::bigint), 0),
    'groups', coalesce((select jsonb_agg(o) from outcomes o), '[]'::jsonb)
  ) into summary from events;
  return summary;
end;
$$;

revoke all on function public.season_summary(text,date,date,timestamptz,timestamptz,boolean,boolean) from public, anon;
grant execute on function public.season_summary(text,date,date,timestamptz,timestamptz,boolean,boolean) to authenticated;

commit;
