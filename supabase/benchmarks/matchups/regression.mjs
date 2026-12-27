// Offline only. From the repo root, install the test engine outside the checkout:
// deps=$(mktemp -d)
// npm install --prefix "$deps" --ignore-scripts @electric-sql/pglite@0.6.4
// NODE_PATH="$deps/node_modules" node supabase/benchmarks/matchups/regression.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite');
const db = new PGlite();
const sql = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const rpc = 'public.get_authenticated_user_matchup_aggregates_v1()';
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [alice, bob, empty] = [1, 2, 3].map(id);

async function asPlayer(player) {
  return db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [player ?? '']);
    return (await tx.query(`select * from ${rpc} order by source, deck, decklist_id, opp_deck, format`)).rows;
  });
}

async function snapshot() {
  const [metadata] = (await db.query(`
    select oid, proowner, proacl::text, proconfig::text, prosecdef, provolatile,
           pg_get_function_result(oid) as result, prosrc
    from pg_proc where oid = '${rpc}'::regprocedure`)).rows;
  assert.equal(metadata.prosecdef, true);
  assert.equal(metadata.provolatile, 's');
  assert.deepEqual((await db.query(`
    select has_function_privilege('anon', '${rpc}', 'execute') as anon,
           has_function_privilege('service_role', '${rpc}', 'execute') as service,
           has_column_privilege('authenticated', 'public.tournaments', 'deck', 'select') as direct`)).rows,
    [{ anon: false, service: true, direct: false }]);
  assert.deepEqual(await asPlayer(null), []);
  assert.deepEqual(await asPlayer(empty), []);
  const owner = await asPlayer(alice);
  const guest = await asPlayer(bob);
  assert.deepEqual(owner.map(r => r.opp_deck), ['logs', 'direct', 'legacy', 'unowned', 'finished']);
  assert.deepEqual(guest.map(r => r.opp_deck), ['finished']);
  assert.equal(guest[0].deck, 'past');
  assert.deepEqual(owner.find(r => r.opp_deck === 'direct'), {
    source: 'Tournament Rounds', deck: 'hidden', decklist_id: id(30), opp_deck: 'direct',
    format: 'S', wins: 2, losses: 1, ties: 1,
    going_first_wins: 1, going_first_losses: 0, going_first_ties: 1,
    going_second_wins: 0, going_second_losses: 1, going_second_ties: 0,
    last_played: new Date('2026-01-01T00:00:00Z'),
  });
  const { prosrc, ...contract } = metadata;
  return { prosrc, contract, owner, guest };
}

try {
  await db.exec(`
    set timezone = 'UTC';
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.tournaments (id uuid primary key, "user" uuid, date_from date, date_to date,
      deck text, decklist_id uuid, format text, statler_code text, sprites_public boolean);
    create table public.pocket_tournaments (id uuid, "user" uuid, date_to date, deck text);
    create table public."tournament rounds" (tournament uuid, "user" text, deck text, result text[],
      turn_orders text[], match_end_reason text);
    create table public.logs ("user" uuid, archetype text, opp_archetype text, decklist_id uuid,
      result text, turn_order text, created_at timestamptz, format text);
    grant select (id, "user", date_from, date_to) on public.tournaments to authenticated;
    insert into public.logs values
      ('${alice}', 'A', 'logs', null, 'T', '2', now(), 'S'),
      ('${bob}', '', 'excluded', null, 'W', null, now(), 'S');
    insert into public.tournaments values
      ('${id(10)}', '${alice}', '2026-01-01', current_date + 2, 'hidden', '${id(30)}', 'S', null, true),
      ('${id(11)}', '${alice}', '2026-01-01', current_date - 3, 'past', null, 'S', null, false);
    insert into public."tournament rounds" values
      ('${id(10)}', '${alice}', 'direct', '{W,L,T}', '{1,2,1}', null),
      ('${id(10)}', '${alice}', 'direct', '{W}', null, ''),
      ('${id(10)}', '${bob}', 'legacy', '{L}', '{2}', null),
      ('${id(10)}', null, 'unowned', '{W}', '{1}', null),
      ('${id(11)}', '${bob}', 'finished', '{W}', '{2}', null);
    insert into public."tournament rounds"
      select '${id(10)}', '${alice}', 'skip', '{W}', '{2}', reason
      from unnest(array['ID','Bye','No show']) reason;`);
  const baseline = sql('../../migrations/20261204130000_tournament_deck_visibility_functions.sql');
  await db.exec(baseline.split('-- Premium per-deck chart')[0]);
  const before = await snapshot();
  await db.exec(sql('../../migrations/20261227010000_matchup_event_data.sql'));
  const after = await snapshot();
  assert.notEqual(after.prosrc, before.prosrc);
  assert.deepEqual({ ...after, prosrc: before.prosrc }, before);
  await db.exec(sql('rollback.sql'));
  assert.deepEqual(await snapshot(), before);
  console.log('PASS: RPC contract, grants, visibility, aggregate values and exact rollback');
  // Exercise all five cohorts, including an empty profile and a result above 1,000 groups.
  await db.exec(`
    create table auth.users(id uuid primary key);
    insert into auth.users select md5(i::text)::uuid from generate_series(1,50) i;
    insert into public.logs
      select md5(i::text)::uuid, 'deck', 'opp'||j, null, 'W','1',now(),'S'
      from generate_series(1,50) i cross join lateral generate_series(1,
        case when i<=10 then 0 when i<=20 then 100 when i<=30 then 0
             when i<=40 then 50 when i=50 then 1010 else 300 end) j;
    insert into public.tournaments(id,"user",date_from,date_to,deck)
      select md5('event'||i)::uuid,md5(i::text)::uuid,current_date,current_date,'deck'
      from generate_series(21,50) i;
    insert into public."tournament rounds"
      select md5('event'||i)::uuid,md5(i::text)::uuid::text,'opp'||(j%20),'{W,L}','{1,2}',null
      from generate_series(21,50) i cross join lateral generate_series(1,
        case when i<=30 then 100 when i<=40 then 50 else 200 end) j;
    create index on public.logs ("user",created_at desc);
    create index on public."tournament rounds" ("user",tournament);
    create index on public."tournament rounds" (tournament);
    create index on public.tournaments ("user",date_from desc);
    analyze;
  `);
  const run = sql('benchmark.sql');
  const [{rows}] = (await db.exec(run)).filter(r => r.rows.length);
  console.table(rows);
  assert.equal(rows.length, 6);
  assert.equal(rows[0].segment, 'ALL');
  assert.equal(Number(rows[0].accounts), 50);
  assert.equal(Number(rows[0].at_or_above_cap), 1);
  assert.equal(Number(rows[0].empty_results), 10);
  assert.ok(rows.every(r => r.differences === 0));
} finally {
  await db.close();
}
