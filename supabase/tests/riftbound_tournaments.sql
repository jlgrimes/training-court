-- psql integration test for an EMPTY, disposable PostgreSQL 14+ cluster.
-- Do not run against an existing Supabase instance. No real accounts are needed.
\set ON_ERROR_STOP on
do $$
begin
  if current_database() <> 'riftbound_test' or to_regnamespace('auth') is not null then
    raise exception 'Use a clean test cluster with a database named riftbound_test';
  end if;
end;
$$;

create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key, deleted_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth, public to authenticated, anon, service_role;
-- Exercise default grants like those in a hosted project.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

\ir ../migrations/20261217130000_riftbound_feature_access.sql
\ir ../migrations/20261218013000_riftbound_tournaments.sql

begin;

create function pg_temp.must_be(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'Failed: %', label; end if;
end;
$$;
create function pg_temp.reject(stmt text, expected text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Unexpected success: %', stmt;
end;
$$;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into public.feature_access(feature, user_id) select 'riftbound', id from auth.users;

set local role service_role;
insert into public.riftbound_cards(id, card_type, name) values
  ('a','legend','Legend A'), ('b','battlefield','Field B'),
  ('c','battlefield','Field C'), ('d','battlefield','Field D');
insert into public.riftbound_card_printings(id, card_id, set_code, collector_number) values
  ('p1','a','SET','001'), ('p2','a','SET','001');
insert into public.riftbound_card_localizations(printing_id, locale, name) values
  ('p1','en','Legend A'), ('p1','ja','A'), ('p2','en','Legend A');
insert into public.riftbound_archetypes(id, legend_card_id) values
  ('10000000-0000-4000-8000-000000000001','a');
select pg_temp.reject($q$insert into riftbound_archetypes(legend_card_id) values ('b')$q$, '23503');
select pg_temp.reject($q$insert into riftbound_archetypes(legend_card_id) values ('a')$q$, '23505');

set local role anon;
select pg_temp.reject('select * from riftbound_cards', '42501');
select pg_temp.reject('select * from riftbound_tournaments', '42501');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select pg_temp.must_be(not exists(select from riftbound_cards), 'off hides catalog even from invitees');
reset role;
update feature_releases set mode = 'invited' where feature = 'riftbound';
set local role authenticated;
select pg_temp.must_be((select count(*) from riftbound_card_localizations) = 3, 'localized printings');
select pg_temp.reject('delete from riftbound_cards', '42501');

insert into riftbound_tournaments(id, name, date_from, date_to, archetype_id,
  battlefield_1_id, battlefield_2_id, battlefield_3_id)
values ('20000000-0000-4000-8000-000000000001','Test Cup','2026-12-01','2026-12-02',
  '10000000-0000-4000-8000-000000000001','b','c','d');
select pg_temp.reject($q$update riftbound_tournaments set battlefield_1_id = 'a'$q$, '23503');
select pg_temp.reject($q$update riftbound_tournaments set battlefield_1_id = 'c'$q$, '23514');
select pg_temp.reject($q$update riftbound_tournaments set date_to = '2025-12-01'$q$, '23514');
select pg_temp.reject($q$update riftbound_tournaments set user_id = '00000000-0000-4000-8000-000000000002'$q$, '42501');

insert into riftbound_tournament_rounds(tournament_id, round_num, match_result, match_end_reason)
  select id, 1, 'W', 'bye' from riftbound_tournaments;
insert into riftbound_tournament_rounds(id, tournament_id, round_num, match_result)
  select '30000000-0000-4000-8000-000000000001', id, 2, 'T' from riftbound_tournaments;
select pg_temp.reject($q$update riftbound_tournament_rounds set round_num=1 where round_num=2$q$, '23505');
insert into riftbound_tournament_games(round_id, game_num, result)
  select id, n, 'T' from riftbound_tournament_rounds cross join generate_series(1,7) n where round_num=2;
update riftbound_tournament_games set points=8, opponent_points=5, turn_order=1,
  battlefield_id='b', opponent_battlefield_id='c', result='W' where game_num=7;
update riftbound_tournament_rounds set match_result='L' where round_num=2;
select pg_temp.must_be((select count(*) from riftbound_tournament_games)=7, 'unlimited games and match override');
select pg_temp.reject('update riftbound_tournament_games set game_num=2 where game_num=1', '23505');
select pg_temp.reject('update riftbound_tournament_games set points=-1', '23514');
select pg_temp.reject('update riftbound_tournament_games set turn_order=3', '23514');
select pg_temp.reject($q$update riftbound_tournament_games set result='X'$q$, '23514');
select pg_temp.reject($q$update riftbound_tournament_games set battlefield_id='a'$q$, '23503');

-- Another invited user cannot read, delete, impersonate or attach to the first user's rows.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select pg_temp.must_be(not exists(select from riftbound_tournaments)
  and not exists(select from riftbound_tournament_rounds)
  and not exists(select from riftbound_tournament_games), 'owner isolation');
delete from riftbound_tournaments;
select pg_temp.reject($q$insert into riftbound_tournament_rounds(tournament_id, round_num, match_result)
  values ('20000000-0000-4000-8000-000000000001',3,'W')$q$, '23503');
select pg_temp.reject($q$insert into riftbound_tournament_games(round_id,game_num,result)
  values ('30000000-0000-4000-8000-000000000001',8,'W')$q$, '23503');
select pg_temp.reject($q$insert into riftbound_tournament_games(user_id,round_id,game_num,result)
  values ('00000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',8,'W')$q$, '42501');

reset role;
delete from feature_access where user_id='00000000-0000-4000-8000-000000000001';
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.must_be(not exists(select from riftbound_tournaments)
  and not exists(select from riftbound_tournament_rounds)
  and not exists(select from riftbound_tournament_games)
  and not exists(select from riftbound_archetypes), 'revocation hides existing records');
select pg_temp.reject($q$insert into riftbound_tournaments(name,date_from,date_to,archetype_id)
  values ('Blocked',current_date,current_date,'10000000-0000-4000-8000-000000000001')$q$, '42501');
reset role;
update feature_releases set mode='all' where feature='riftbound';
set local role authenticated;
select pg_temp.must_be((select count(*) from riftbound_tournament_games)=7, 'access restored without data loss');
delete from riftbound_tournaments;
reset role;
select pg_temp.must_be(not exists(select from riftbound_tournament_rounds)
  and not exists(select from riftbound_tournament_games)
  and exists(select from riftbound_cards), 'cascade only tournament data');
rollback;
\echo Riftbound schema and access checks passed
