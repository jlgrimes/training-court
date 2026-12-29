import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';

import { BattleLogPreview } from '@/components/battle-logs/BattleLogDisplay/BattleLogPreview';
import { getWinRate } from '@/components/battle-logs/BattleLogGroups/battle-log-groups.utils';
import { battleLogListRecordToPreview } from '@/components/battle-logs/utils/battle-log.utils';
import { getRecord } from '@/components/tournaments/utils/tournaments.utils';

jest.mock('gt-react', () => ({ T: ({ children }: any) => children, useGT: () => (text: string) => text }));
jest.mock('../../components/HoverPrefetchLink', () => ({ HoverPrefetchLink: ({ children }: any) => <div>{children}</div> }));

const log = (result: string | null) => battleLogListRecordToPreview({
  id: `log-${result}`, created_at: '2024-10-01T00:00:00.000Z', user: 'user-id', archetype: 'gardevoir', opp_archetype: 'charizard',
  result, turn_order: null, format: 'Standard', decklist_id: null, notes: null,
}, 'Player One');

// Logs from before November 2024 were saved with no result, and the list showed them all as wins.
it.each([[null, 'No result'], ['W', 'Win'], ['L', 'Loss']])('a log saved with result %s reads "%s"', (result, text) => {
  render(<BattleLogPreview battleLog={log(result)} currentUserScreenName="Player One" />);
  expect(screen.getByText(`${text} vs Charizard`)).toBeInTheDocument();
});

it('leaves games with no result out of the record and the win rate', () => {
  const logs = [log('W'), log('L'), log(null), log(null)];
  expect(getRecord(logs.map((l) => ({ result: [l.players[0].result ?? ''] })))).toBe('1-1');
  expect(getWinRate(logs)).toBe(0.5);
});
