-- Early reveal applies to sprites on the shared PTCG tournament page.
alter table public.tournaments
  add column if not exists sprites_public boolean not null default false;

create or replace function public.get_tournament_page_deck(tournament_id uuid)
returns table (deck text, statler_code text, sprites_public boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when t.sprites_public or visibility.can_read_private_deck then t.deck end,
    case when visibility.can_read_private_deck then t.statler_code end,
    t.sprites_public
  from public.tournaments t
  cross join lateral (
    select public.tournament_deck_is_visible(t."user", t.date_to) as can_read_private_deck
  ) visibility
  where t.id = tournament_id
$$;

revoke all on function public.get_tournament_page_deck(uuid) from public;
grant execute on function public.get_tournament_page_deck(uuid) to anon, authenticated, service_role;
