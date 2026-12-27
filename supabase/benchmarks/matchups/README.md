# Matchup RPC rollout

Keep this change in draft until production sampling and owner approval. Preview deployments share production Supabase. Do not apply migrations through a preview to test this change.

## Evidence

A is the deployed v1 SQL body. B filters out ineligible rounds, preserves both disjoint ownership paths and resolves deck visibility once per distinct referenced event. Rounds retain their multiplicity and their result and turn-order arrays stay aligned. The extra materialization can cost time on small profiles or spill to disk with large histories.

A single production account returned 561 groups with zero differences. Six alternating warm pairs measured 15.188 ms versus 5.203 ms median execution and 2,397 versus 1,305 average buffer accesses. Neither body needed shared reads. This measures SQL execution only. API latency, cold reads, plan caching inside the RPC and savings across the customer population remain unmeasured.

## Before deployment

1. Run the offline test using the commands in regression.mjs. It loads the existing migration into an isolated PostgreSQL engine with mock identities, verifies the actual replacement and rollback, then runs benchmark.sql on 50 synthetic profiles. It deliberately includes a profile above the local API cap. No production credentials are used.
2. Confirm the live Data API row limit. In the Supabase SQL Editor, use postgres and run **benchmark.sql only** with the actual limit in api_cap. The editor needs direct table access because authenticated clients cannot read deck columns. The script sets both transaction-local identity claims for each player and verifies auth.uid(). It never returns player identifiers or matchup contents. Use trusted SQL only. The live function body and candidate must match the expected source fingerprints exactly, including whitespace.
3. Run off peak. The default is one repeatable-read sample of 50 profiles. For a lighter first pass set first_slot and last_slot to 1. Each slot includes five profiles. The benchmark groups recent database contents by log and directly owned round counts. The ten highest combined totals form the power cohort. Among remaining accounts, small means at most ten combined records, logs and rounds mean at least a 3:1 ratio, and mixed covers the rest. A deterministic shuffle selects the other cohorts. Each invocation counts source rows again. On timeout roll back any open transaction and use smaller disjoint ranges, e.g. 1–2 through 9–10. Keep the same snapshot on a production-like clone for strict repeatability. Membership can shift between separate runs on live data.
4. Require all 50 profiles and zero differences. Both variants must match the live RPC in both directions using EXCEPT ALL before timings start. Empty results are valid. Four alternating pairs per account exclude planning and network time. The p95 columns summarize account medians within this sample. Use paired_ms arrays of [A, B] from cohort rows to combine batches, never average medians. Positive paired savings favor B. Aim for at least 25% median paired savings, no material p95 regression and no small-account slowdown over 3 ms. Review candidate temporary writes and shared reads. This deliberately stratified sample cannot predict production traffic weights.
5. Stop on any mismatch, incomplete cohort or unexpected permissions. If at_or_above_cap is positive, compare full counts and client-visible rows against the actual Data API on a separate staging project before proceeding. Both clients request unordered unpaginated results. Even equal SQL outputs can return different subsets under truncation. Check known large histories beyond the sample. Verify the web Stats view and mobile Stats tab with a signed-in test account and compare totals, ties, turn order and hidden deck handling.

## Release and recovery

After explicit approval, save the live definition, owner and grants. Check for competing schema changes. Apply only 20261227010000_matchup_event_data.sql through the normal migration workflow. It replaces v1 in place and verifies the owner, permissions, settings and body. The migration and rollback both check their starting version and use a short lock timeout. On a guard failure inspect the drift before retrying. No client releases are required.

Take the following read-only snapshot before release, at release, after 15 minutes, 24 hours and seven days. Use the same query ID and role across a window, and discard comparisons across statistics resets or evictions. Divide the change in total_exec_time by the change in calls. Compare equivalent pre- and post-release traffic windows. Check API errors and client response counts separately. Do not reset production statistics.

```sql
select now() as observed_at, queryid, calls, total_exec_time,
       shared_blks_hit, shared_blks_read, temp_blks_written
from extensions.pg_stat_statements
where userid = 'authenticated'::regrole
  and dbid = (select oid from pg_database where datname = current_database())
  and query ilike '%get_authenticated_user_matchup_aggregates_v1%'
  and query ilike '%pgrst_source%';
```

If the extension lives elsewhere use its installed schema. On a visibility violation, missing groups, grant failure, sustained latency regression or new RPC errors, halt rollout. With owner approval run rollback.sql against the reviewed candidate only and record the reversal in migration history before future deployments. Recheck grants, RPC results and error rates. Rollback changes the function only.
