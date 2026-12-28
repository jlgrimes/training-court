-- Keep the snapshot under the same ownership, retention and deletion rules as the log.
alter table public.logs add column if not exists archetype_corrections jsonb;
