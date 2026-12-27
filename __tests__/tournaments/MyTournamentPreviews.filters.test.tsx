/**
 * My Tournaments filters (feedback 988, 991, 1024): the list loads 25 tournaments at a time, and the
 * category/format filters and their counts used to run only over that loaded page. A player with
 * 30 newer locals and 8 older cups saw "Cup (0)" and "No tournaments found".
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { MyTournamentPreviews } from '@/components/tournaments/Preview/MyTournamentPreviews';
import { summarizeTournamentFacets, tournamentFilterKey } from '@/hooks/tournaments/useTournaments.utils';

type Row = { id: string; user: string; name: string; date_from: string; category: string | null; format: string | null };

const USER_ID = 'user-1';
const day = (n: number) => new Date(Date.UTC(2026, 11, 1) - n * 86_400_000).toISOString().slice(0, 10);
// Newest first: 30 locals, then 8 older cups and 2 older regionals (anonymized shape of a reporter's history).
const rows: Row[] = [
  ...Array.from({ length: 30 }, (_, i) => ({ category: 'local', format: 'TEF-DLR' })),
  ...Array.from({ length: 8 }, () => ({ category: 'cup', format: 'SVI-MEG' })),
  ...Array.from({ length: 2 }, () => ({ category: 'regional', format: 'SVI-MEG' })),
].map((row, i) => ({ ...row, id: `t-${i + 1}`, user: USER_ID, name: `Event ${i + 1}`, date_from: day(i) }));

const queries: { table: string; calls: [string, unknown[]][] }[] = [];

function builder(table: string) {
  const calls: [string, unknown[]][] = [];
  queries.push({ table, calls });
  let result = rows.slice();
  let selected = '*';
  const api: any = {
    select: (cols: string) => { calls.push(['select', [cols]]); selected = cols; return api; },
    eq: (col: keyof Row, value: unknown) => { calls.push(['eq', [col, value]]); result = result.filter((r) => r[col] === value); return api; },
    in: (col: keyof Row, values: unknown[]) => { calls.push(['in', [col, values]]); result = result.filter((r) => values.includes(r[col])); return api; },
    order: (col: keyof Row, opts: { ascending: boolean }) => {
      calls.push(['order', [col, opts]]);
      result = result.slice().sort((a, b) => String(b[col]).localeCompare(String(a[col])) * (opts.ascending ? -1 : 1));
      return api;
    },
    limit: (n: number) => { calls.push(['limit', [n]]); result = result.slice(0, n); return api; },
    returns: () => api,
    then: (resolve: (v: unknown) => void) => {
      const data = selected === 'category,format' ? result.map(({ category, format }) => ({ category, format })) : result;
      resolve({ data, error: null });
    },
  };
  return api;
}

jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    from: (table: string) => builder(table),
    rpc: () => Promise.resolve({ data: [], error: null }),
  }),
}));
jest.mock('../../hooks/tournaments/useTournamentRounds', () => ({ useTournamentRounds: () => ({ data: [] }) }));
jest.mock('../../components/tournaments/Preview/TournamentPreview', () => ({
  __esModule: true,
  default: ({ tournament }: { tournament: Row }) => <div data-testid="tournament">{tournament.name}</div>,
}));
jest.mock('../../components/tournaments/Category/TournamentCategoryIcon', () => ({ TournamentCategoryIcon: () => null }));
jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
// Stand-in for the popover multi-select: one button per option, labelled with the option's text.
jest.mock('../../components/ui/multi-select', () => ({
  __esModule: true,
  default: ({ options, value, onChange }: { options: { label: string; value: string }[]; value: string[]; onChange: (v: string[]) => void }) => (
    <div>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value])}>
          {o.label}
        </button>
      ))}
    </div>
  ),
}));

const renderList = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MyTournamentPreviews user={{ id: USER_ID } as any} />
    </SWRConfig>
  );

beforeEach(() => {
  queries.length = 0;
});

describe('My Tournaments filters', () => {
  it('counts every tournament in the category menu, not just the 25 loaded (feedback 988)', async () => {
    renderList();
    expect(await screen.findByRole('button', { name: 'Cup (8)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Regs (2)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Locals (30)' })).toBeTruthy();
    expect(await screen.findAllByTestId('tournament')).toHaveLength(25);
  });

  it('filters in the query, so older tournaments past the first page show up (feedback 1024)', async () => {
    renderList();
    fireEvent.click(await screen.findByRole('button', { name: 'Cup (8)' }));

    await waitFor(() => expect(screen.getAllByTestId('tournament')).toHaveLength(8));
    expect(screen.getAllByTestId('tournament').map((el) => el.textContent)).toEqual(
      Array.from({ length: 8 }, (_, i) => `Event ${31 + i}`)
    );
    expect(screen.queryByText('No tournaments found for the selected category and format.')).toBeNull();

    const filtered = queries.find((q) => q.calls.some(([name, args]) => name === 'in' && args[0] === 'category'));
    expect(filtered?.calls).toEqual(expect.arrayContaining([
      ['eq', ['user', USER_ID]],
      ['in', ['category', ['cup']]],
      ['limit', [26]],
    ]));
  });
});

describe('tournament filter helpers', () => {
  it('summarizes categories within the selected format and every format with its count', () => {
    const facets = [
      { category: 'cup', format: 'TEF-DLR' },
      { category: 'cup', format: 'SVI-MEG' },
      { category: 'local', format: 'TEF-DLR' },
      { category: null, format: null },
    ];
    expect(summarizeTournamentFacets(facets, 'All')).toEqual({
      total: 4,
      categoryCounts: { cup: 2, local: 1 },
      formatCounts: { 'TEF-DLR': 2, 'SVI-MEG': 1 },
      formats: ['TEF-DLR', 'SVI-MEG'],
    });
    expect(summarizeTournamentFacets(facets, 'SVI-MEG').categoryCounts).toEqual({ cup: 1 });
  });

  it('keeps the unfiltered cache key unchanged and orders categories stably', () => {
    expect(tournamentFilterKey()).toBe('');
    expect(tournamentFilterKey({ categories: [], format: 'All' })).toBe('');
    expect(tournamentFilterKey({ categories: ['regional', 'cup'] })).toBe(tournamentFilterKey({ categories: ['cup', 'regional'], format: 'All' }));
  });
});
