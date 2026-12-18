# Riftbound tournament schema

## Rollout

Apply [the schema migration](../supabase/migrations/20261218013000_riftbound_tournaments.sql) once, after [feature access](RIFTBOUND_ACCESS.md). Leave the earlier migration alone if it is already installed. Check the target project first because staging shares production data. The migration runs in one transaction. It creates empty tables and preserves rollout mode, grants, preferences and existing games.

To verify installation, run this read-only query. Expect seven rows with row security enabled.

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename like 'riftbound\_%'
order by tablename;
```

To suspend access, set Riftbound to Off in Admin. Existing records remain available when access returns. The Games switch controls visibility. The database checks the authenticated owner and the feature grant independently of that switch.

## Data model

- Import canonical cards first. Use stable text keys independent of language and artwork. Use lowercase card types including `legend` and `battlefield`. Store source-specific fields in `attributes`. Retire cards with `is_active = false` to retain history.
- Assign each printing a stable unique key. Alternate art may share set and collector number. Localized text and image URLs are keyed by printing and locale. Use the printing's default image and canonical card name when a translation is missing.
- Upsert one archetype per Legend using `legend_card_id` as the conflict key. Preserve existing archetype UUIDs. Use the server's service role for catalog writes. Catalog synchronization and seed data are separate work.
- A tournament needs a name, both dates and an archetype. Use the same date twice for a single day. Up to three distinct registered battlefield IDs are optional. Category, format, set environment and match structure are independent optional snapshots, so past events can retain older labels.
- A round stores the editable match result (`W`, `L`, `T`) and an optional reason such as a bye, no-show or concession. Leave an unknown opponent archetype null. A round may have zero games. Editing the result does not change any game.
- Game numbers and round numbers start at one. Their uniqueness is scoped to the parent. Turn order (1 or 2), both battlefield IDs and both nonnegative final scores are independently optional. Delete a tournament to remove only its rounds and games.
- Omit `user_id` on signed-in inserts. Composite foreign keys require matching owners throughout the hierarchy. Account soft deletion and access revocation leave the rows in place. Hard deletion of the Auth user cascades.

## Reproduce the tests

Use an empty, disposable PostgreSQL 14+ cluster with no Supabase roles. The test creates mock roles and auth records and applies both migrations. Never run the test script against hosted Supabase. With the connection pointing at the disposable cluster, run from the repository root.

```sh
createdb riftbound_test
psql -X -v ON_ERROR_STOP=1 -d riftbound_test -f supabase/tests/riftbound_tournaments.sql
```

Expect `Riftbound schema and access checks passed`. The synthetic data rolls back. Discard the cluster after testing.
