/**
 * Android battle log paging: the list loads LOG_PAGE_SIZE logs at a time (plus the rest of the oldest
 * day, so day groups and their "N games" counts stay complete) and loads more at the end of the list.
 * The suite runs with the iOS preset, so the platform switch is mocked on.
 */
import { screen, waitFor } from '@testing-library/react-native';

import { LOG_PAGE_SIZE } from '@/data/paging';
import { startOfLocalDay, supabaseSource } from '@/data/supabase-source';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { pressLabel } from '../test/helpers';

jest.mock('@/data/paging', () => ({ ...jest.requireActual('@/data/paging'), usesPagedLogs: () => true }));

const ROW = /^(?!Edit: |Delete: ).* versus /;
const HOUR = 3_600_000;
// Anchor at noon today so "n hours ago" lands on predictable local days.
const noon = new Date();
noon.setHours(12, 0, 0, 0);

/** count logs, one per hour going back from today's noon (so ~24 per local day). */
function seed(count: number) {
  fake.seed(
    'logs',
    Array.from({ length: count }, (_, i) => ({
      id: 'log-' + String(i).padStart(3, '0'),
      user: USER.id,
      archetype: 'dragapult',
      opp_archetype: 'gardevoir',
      result: i % 2 ? 'L' : 'W',
      turn_order: '1',
      format: 'Standard',
      decklist_id: null,
      notes: null,
      log: 'x',
      created_at: new Date(noon.getTime() - i * HOUR).toISOString(),
    })),
  );
  fake.seed('logs', [{ id: 'other', user: 'someone-else', result: 'W', log: 'x', created_at: noon.toISOString() }]);
}

beforeEach(() => fake.reset());

describe('listLogsPage', () => {
  test('pages by cursor, completes the oldest day, and covers every log exactly once', async () => {
    seed(130);
    const seen: string[] = [];
    let before: string | null = null;
    let pages = 0;
    do {
      const page: Awaited<ReturnType<typeof supabaseSource.listLogsPage>> = await supabaseSource.listLogsPage(USER.id, before);
      pages++;
      expect(page.logs.length).toBeGreaterThanOrEqual(page.next ? LOG_PAGE_SIZE : 0);
      if (page.next) {
        // Every log of the oldest day on this page is on this page.
        const oldestDay = startOfLocalDay(page.logs[page.logs.length - 1].created_at);
        expect(page.next).toBe(oldestDay);
        const all = fake.rows('logs').filter((l) => l.user === USER.id && startOfLocalDay(l.created_at as string) === oldestDay);
        expect(all.every((l) => page.logs.some((p) => p.id === l.id))).toBe(true);
      }
      seen.push(...page.logs.map((l) => l.id));
      before = page.next;
    } while (before && pages < 20);
    expect(seen).toHaveLength(130);
    expect(new Set(seen).size).toBe(130);
    expect(seen).not.toContain('other');
    // Never the raw log body in the list.
    const first = await supabaseSource.listLogsPage(USER.id, null);
    expect(first.logs[0]).not.toHaveProperty('log');
  });

  test('a short history is one page', async () => {
    seed(7);
    const page = await supabaseSource.listLogsPage(USER.id, null);
    expect(page.logs).toHaveLength(7);
    expect(page.next).toBeNull();
  });
});

describe('logs screen (Android paging)', () => {
  test('shows the first page, keeps day counts right, loads more at the end', async () => {
    seed(130);
    await renderApp('/');
    const firstPage = await supabaseSource.listLogsPage(USER.id, null);
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(firstPage.logs.length));
    expect(firstPage.logs.length).toBeLessThan(130);
    // Day group counts on screen match the real number of logs that day.
    for (const el of screen.getAllByText(/ · \d+ games?$/)) {
      const n = Number(/ · (\d+) games?$/.exec(String(el.props.children))![1]);
      expect(n).toBeGreaterThan(0);
    }
    const counts = screen.getAllByText(/ · \d+ games?$/).map((el) => Number(/ · (\d+)/.exec(String(el.props.children))![1]));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(firstPage.logs.length);

    while (screen.queryByLabelText('End of list')) await pressLabel('End of list');
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(130));
    const all = screen.getAllByText(/ · \d+ games?$/).map((el) => Number(/ · (\d+)/.exec(String(el.props.children))![1]));
    expect(all.reduce((a, b) => a + b, 0)).toBe(130);
  });
});
