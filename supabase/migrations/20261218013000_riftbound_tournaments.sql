-- Requires 20261217130000_riftbound_feature_access.sql.
-- Game visibility is a UI preference. Data access depends on the grant and ownership.
begin;

-- Stable, language-independent keys are assigned by the catalog importer.
-- Retire a card instead of deleting its identity from historical results.
create table public.riftbound_cards (
  id text primary key check (btrim(id) <> ''),
  card_type text not null check (btrim(card_type) <> '' and card_type = lower(card_type)),
  name text not null check (btrim(name) <> ''),
  domains text[] not null default '{}',
  rules_text text,
  attributes jsonb not null default '{}' check (jsonb_typeof(attributes) = 'object'),
  is_active boolean not null default true,
  unique (id, card_type)
);

create table public.riftbound_card_printings (
  id text primary key check (btrim(id) <> ''),
  card_id text not null references public.riftbound_cards(id),
  set_code text not null check (btrim(set_code) <> ''),
  collector_number text not null check (btrim(collector_number) <> ''),
  variant text,
  rarity text,
  image_url text,
  thumbnail_url text
);

create index riftbound_printings_card_idx on public.riftbound_card_printings (card_id);
create index riftbound_printings_set_idx on public.riftbound_card_printings (set_code, collector_number);

create table public.riftbound_card_localizations (
  printing_id text not null references public.riftbound_card_printings(id) on delete cascade,
  locale text not null check (btrim(locale) <> ''),
  name text not null check (btrim(name) <> ''),
  rules_text text,
  image_url text,
  thumbnail_url text,
  primary key (printing_id, locale)
);

-- Alternate art, reprints and translations of a Legend share one archetype.
-- Generated discriminators prevent a non-Legend or non-Battlefield from being used.
create table public.riftbound_archetypes (
  id uuid primary key default gen_random_uuid(),
  legend_card_id text not null unique,
  legend_type text generated always as ('legend'::text) stored,
  constraint riftbound_archetype_legend_fk foreign key (legend_card_id, legend_type)
    references public.riftbound_cards (id, card_type)
);

create table public.riftbound_tournaments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (btrim(name) <> ''),
  date_from date not null,
  date_to date not null,
  category text,
  format text,
  set_environment text,
  match_structure text,
  placement text,
  notes text,
  archetype_id uuid not null references public.riftbound_archetypes(id),
  battlefield_1_id text,
  battlefield_2_id text,
  battlefield_3_id text,
  battlefield_type text generated always as ('battlefield'::text) stored,
  constraint riftbound_registered_1_fk foreign key (battlefield_1_id, battlefield_type)
    references public.riftbound_cards (id, card_type),
  constraint riftbound_registered_2_fk foreign key (battlefield_2_id, battlefield_type)
    references public.riftbound_cards (id, card_type),
  constraint riftbound_registered_3_fk foreign key (battlefield_3_id, battlefield_type)
    references public.riftbound_cards (id, card_type),
  check (date_to >= date_from),
  check (battlefield_1_id <> battlefield_2_id and battlefield_1_id <> battlefield_3_id
         and battlefield_2_id <> battlefield_3_id),
  unique (id, user_id)
);

create index riftbound_tournaments_history_idx
  on public.riftbound_tournaments (user_id, date_from desc, id);

-- One independently editable match result per round. Zero game rows is valid.
create table public.riftbound_tournament_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  tournament_id uuid not null,
  round_num integer not null check (round_num > 0),
  opponent_name text,
  opponent_archetype_id uuid references public.riftbound_archetypes(id),
  match_result text not null check (match_result in ('W', 'L', 'T')),
  match_end_reason text,
  notes text,
  created_at timestamptz not null default now(),
  constraint riftbound_round_parent_fk foreign key (tournament_id, user_id)
    references public.riftbound_tournaments (id, user_id) on delete cascade,
  unique (tournament_id, round_num),
  unique (id, user_id)
);

create index riftbound_rounds_owner_idx on public.riftbound_tournament_rounds (user_id, tournament_id);

create table public.riftbound_tournament_games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  round_id uuid not null,
  game_num integer not null check (game_num > 0),
  result text not null check (result in ('W', 'L', 'T')),
  turn_order smallint check (turn_order in (1, 2)),
  battlefield_id text,
  opponent_battlefield_id text,
  battlefield_type text generated always as ('battlefield'::text) stored,
  points integer check (points >= 0),
  opponent_points integer check (opponent_points >= 0),
  created_at timestamptz not null default now(),
  constraint riftbound_game_parent_fk foreign key (round_id, user_id)
    references public.riftbound_tournament_rounds (id, user_id) on delete cascade,
  constraint riftbound_game_field_fk foreign key (battlefield_id, battlefield_type)
    references public.riftbound_cards (id, card_type),
  constraint riftbound_game_opponent_field_fk foreign key (opponent_battlefield_id, battlefield_type)
    references public.riftbound_cards (id, card_type),
  unique (round_id, game_num)
);

create index riftbound_games_owner_idx on public.riftbound_tournament_games (user_id, round_id);

-- Scope grants explicitly even when the project has permissive default privileges.
-- Owner keys in both child FKs prevent attaching a row to another user's parent.
do $policies$
declare
  relation_name text;
begin
  foreach relation_name in array array[
    'riftbound_cards', 'riftbound_card_printings',
    'riftbound_card_localizations', 'riftbound_archetypes'
  ] loop
    execute format('alter table public.%I enable row level security', relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation_name);
    execute format('grant select on public.%I to authenticated', relation_name);
    execute format('grant select, insert, update, delete on public.%I to service_role', relation_name);
    execute format($policy$
      create policy catalog_read on public.%I for select to authenticated
      using ((select public.has_feature_access('riftbound')))
    $policy$, relation_name);
  end loop;

  foreach relation_name in array array[
    'riftbound_tournaments', 'riftbound_tournament_rounds', 'riftbound_tournament_games'
  ] loop
    execute format('alter table public.%I enable row level security', relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', relation_name);
    execute format($policy$
      create policy owner_access on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and (select public.has_feature_access('riftbound')))
      with check (user_id = (select auth.uid()) and (select public.has_feature_access('riftbound')))
    $policy$, relation_name);
  end loop;
end;
$policies$;

commit;
