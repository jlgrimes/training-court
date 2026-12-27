/** Demo data (dev builds, Maestro E2E) must behave like the server: edits return new objects. */
import { demoSource } from '@/data/demo-source';

jest.useFakeTimers();
const run = async <T,>(p: Promise<T>) => {
  jest.runAllTimers();
  return p;
};

test('demo logs and tournaments share one format without rotated Lugia decks', async () => {
  const logs = await run(demoSource.listLogs('demo-user'));
  const events = await run(demoSource.listTournaments('demo-user', 'ptcg'));
  const decks = logs.flatMap((log) => [log.archetype, log.opp_archetype]);
  for (const event of events) {
    const detail = (await run(demoSource.getTournament(event.id, 'ptcg')))!;
    decks.push(event.deck, ...detail.rounds.map((round) => round.deck));
  }
  expect(new Set([...logs, ...events].map((item) => item.format))).toEqual(new Set(['SVI-MEG']));
  expect(decks).not.toContain('lugia,archeops');
});

test('editing a round does not mutate rounds a previous read returned', async () => {
  const before = (await run(demoSource.getTournament('demo-t-1', 'ptcg')))!;
  const r1 = before.rounds[0];
  const snapshot = JSON.stringify(r1);
  await run(demoSource.saveRound('demo-user', 'ptcg', 'demo-t-1', { id: r1.id, roundNum: r1.round_num, result: ['T'], deck: null, turnOrders: [], matchEndReason: 'ID' }));
  expect(JSON.stringify(r1)).toBe(snapshot);
  const after = (await run(demoSource.getTournament('demo-t-1', 'ptcg')))!;
  expect(after.rounds.find((r) => r.id === r1.id)).toMatchObject({ result: ['T'], match_end_reason: 'ID' });
});

test('editing a tournament does not mutate a previous read', async () => {
  const before = (await run(demoSource.getTournament('demo-t-2', 'ptcg')))!;
  const name = before.tournament.name;
  await run(demoSource.saveTournament('demo-user', 'ptcg', { id: 'demo-t-2', name: 'Renamed', dateFrom: new Date(), dateTo: new Date(), category: null, placement: null, format: null }));
  expect(before.tournament.name).toBe(name);
  expect((await run(demoSource.getTournament('demo-t-2', 'ptcg')))!.tournament.name).toBe('Renamed');
});
