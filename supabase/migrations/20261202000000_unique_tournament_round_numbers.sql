-- If either index reports a duplicate key, review the affected rows before retrying.
-- Compare their match details and resolve them without discarding valid matches.
-- To check beforehand, run this query against each rounds table:
-- select tournament, round_num, array_agg(id) as round_ids
-- from public."tournament rounds"
-- group by tournament, round_num having count(*) > 1;
begin;

create unique index if not exists tournament_rounds_tournament_round_num_uidx
  on public."tournament rounds" (tournament, round_num);

create unique index if not exists pocket_tournament_rounds_tournament_round_num_uidx
  on public.pocket_tournament_rounds (tournament, round_num);

commit;
