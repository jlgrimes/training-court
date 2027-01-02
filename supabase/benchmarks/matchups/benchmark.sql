-- Run as postgres before deployment, off peak. Read-only. Narrow the slot range if needed.
begin transaction isolation level repeatable read read only;
set local statement_timeout = '40s';
set local lock_timeout = '2s';
set local search_path = '';
do $bench$
declare
  first_slot int := 1;
  last_slot int := 10;
  api_cap int := 1000; -- Confirm the live Data API limit separately.
  baseline text;
  candidate constant text := $sql$with viewer as materialized (
    select auth.uid() as uuid_id
  ),
  eligible as materialized (
    select r.tournament, r.deck, r.result, r.turn_orders, r.match_end_reason
    from public."tournament rounds" r
    join viewer v on r."user" = v.uuid_id::text
    where coalesce(r.match_end_reason, '') not in ('ID','No show','Bye')
    union all
    select r.tournament, r.deck, r.result, r.turn_orders, r.match_end_reason
    from public.tournaments t
    join viewer v on t."user" = v.uuid_id
    join public."tournament rounds" r on r.tournament = t.id
    where r."user" is distinct from v.uuid_id::text
      and coalesce(r.match_end_reason, '') not in ('ID','No show','Bye')
  ),
  event_data as materialized (
    select t.id, t.decklist_id, t.date_from, t.format,
      case when public.tournament_deck_is_visible(t."user", t.date_to)
           then t.deck end as deck
    from (select distinct tournament from eligible) ids
    join public.tournaments t on t.id = ids.tournament
  ),
  tournament_rows as (
    select coalesce(t.deck, '')::text as deck, t.decklist_id,
      coalesce(r.deck, '')::text as opp_deck, r.result as results,
      coalesce(r.match_end_reason, '')::text as match_end_reason,
      r.turn_orders, t.date_from::timestamptz as played_at,
      coalesce(t.format, '')::text as format
    from eligible r join event_data t on t.id = r.tournament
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
$sql$;
  sample record;
  samples jsonb := '[]';
  plan jsonb;
  variant int;
  diff bigint;
  n bigint;
begin
  if first_slot < 1 or last_slot > 10 or first_slot > last_slot or api_cap < 1 then
    raise exception 'Select slots 1 through 10 and a positive API limit';
  end if;
  select prosrc into strict baseline from pg_proc
  where oid = 'public.get_authenticated_user_matchup_aggregates_v1()'::regprocedure;
  if md5(baseline) <> 'ff7bf4b5ad6b6066d1fa430ea065f959'
     or md5(candidate) <> '7b342389f1bab4518f5d7d83d320d844' then
    raise exception 'Unexpected RPC source or benchmark text. Check version and line endings.';
  end if;
  -- Select only account keys. Top ten by combined volume first, then disjoint cohorts.
  for sample in
    with sizes as (
      select u.id, coalesce(l.n,0) as logs, coalesce(r.n,0) as rounds
      from auth.users u
      left join (select "user",count(*) n from public.logs group by 1) l on l."user" = u.id
      left join (select "user",count(*) n from public."tournament rounds" group by 1) r on r."user" = u.id::text
    ), ranked as (
      select *,row_number() over(order by logs+rounds desc,id) as volume_rank from sizes
    ), cohorts as (
      select *,case when volume_rank <= 10 then 'power'
        when logs+rounds <= 10 then 'small'
        when logs >= 3*rounds then 'logs'
        when rounds >= 3*logs then 'rounds'
        else 'mixed' end as cohort from ranked
    ), slots as (
      select *,row_number() over(partition by cohort order by
        case when cohort='power' then volume_rank end, md5(id::text),id) as slot from cohorts
    )
    select id,cohort,slot from slots where slot between first_slot and last_slot order by slot,cohort
  loop
    perform set_config('request.jwt.claim.sub',sample.id::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',sample.id,'role','authenticated')::text,true);
    if auth.uid() is distinct from sample.id then raise exception 'Viewer mismatch'; end if;
    -- Warm each body once and compare complete multisets with the deployed function.
    for i in 1..2 loop
      execute 'with live as materialized (select * from public.get_authenticated_user_matchup_aggregates_v1()),
        trial as materialized (' || rtrim(case i when 1 then baseline else candidate end,E'; \n\r\t') || '),
        delta as ((select * from live except all select * from trial)
          union all (select * from trial except all select * from live))
        select (select count(*) from live),count(*) from delta' into n,diff;
      if diff <> 0 then
        raise exception 'Mismatch, cohort %, slot %, variant %, differing rows %',sample.cohort,sample.slot,i,diff;
      end if;
    end loop;
    for pair in 1..4 loop
      for pos in 1..2 loop
        variant := case when pair%2=1 then pos else 3-pos end;
        execute 'explain (analyze,buffers,timing off,format json) ' ||
          case variant when 1 then baseline else candidate end into plan;
        samples := samples || jsonb_build_array(jsonb_build_object(
          'cohort',sample.cohort,'slot',sample.slot,'variant',variant,
          'at_cap',n>=api_cap,'empty_result',n=0,'ms',plan->0->'Execution Time',
          'buffers',(plan->0->'Plan'->>'Shared Hit Blocks')::bigint+(plan->0->'Plan'->>'Shared Read Blocks')::bigint,
          'reads',plan->0->'Plan'->'Shared Read Blocks','temp_writes',plan->0->'Plan'->'Temp Written Blocks'));
      end loop;
    end loop;
  end loop;
  if jsonb_array_length(samples) <> 5*(last_slot-first_slot+1)*8 then
    raise exception 'Incomplete sample. Check the number of available accounts in each cohort.';
  end if;
  perform set_config('bench.matchup_samples',samples::text,true);
end;
$bench$;

with measurements as (
  select * from jsonb_to_recordset(current_setting('bench.matchup_samples')::jsonb)
    as m(cohort text,slot int,variant int,at_cap boolean,empty_result boolean,ms numeric,buffers bigint,reads bigint,temp_writes bigint)
), per_account as (
  select cohort,slot,at_cap,empty_result,
    percentile_cont(0.5) within group (order by ms) filter (where variant=1) as a,
    percentile_cont(0.5) within group (order by ms) filter (where variant=2) as b,
    avg(buffers) filter (where variant=1) as buf_a,avg(buffers) filter (where variant=2) as buf_b,
    sum(reads) as reads,sum(temp_writes) filter(where variant=2) as temp_b
  from measurements group by 1,2,3,4
)
select coalesce(cohort,'ALL') as segment,count(*) as accounts,0 as differences,
  count(*) filter(where at_cap) as at_or_above_cap,count(*) filter(where empty_result) as empty_results,
  round((percentile_cont(0.5) within group(order by a))::numeric,3) as median_a_ms,
  round((percentile_cont(0.5) within group(order by b))::numeric,3) as median_b_ms,
  round((percentile_cont(0.5) within group(order by 100*(a-b)/nullif(a,0)))::numeric,1) as median_paired_pct_saved,
  round((percentile_cont(0.95) within group(order by a))::numeric,3) as p95_a_ms,
  round((percentile_cont(0.95) within group(order by b))::numeric,3) as p95_b_ms,
  round(max(b-a)::numeric,3) as worst_delta_ms, count(*) filter(where b>a+3) as slower_over_3ms,
  round(avg(buf_a),1) as buffers_a,round(avg(buf_b),1) as buffers_b,sum(reads) as shared_reads,
  sum(temp_b) as candidate_temp_writes,
  case when cohort is not null then jsonb_agg(jsonb_build_array(round(a::numeric,3),round(b::numeric,3)) order by slot) end as paired_ms
from per_account group by grouping sets ((cohort),()) order by 1;
rollback;
