import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NewTournament } from '../../app/riftbound/tournaments/NewTournament';
import { MatchDialog } from '../../app/riftbound/tournaments/MatchDialog';
import type { EventRow, Round } from '../../app/riftbound/tournaments/data';
import { createClient } from '../../utils/supabase/client';
import { matchScans } from '../../lib/riftbound-scans';
import { catalogRows } from '../../lib/riftbound-seed';

jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../utils/supabase/client', () => ({ createClient: jest.fn() }));

const url = 'https://cmsassets.rgpub.io/sanity/images/example.png?accountingTag=RB';
const legend = { id: 'one', type: 'legend', tags: ['Ahri'], domains: ['mind'], names: {},
  name: 'Nine-Tailed Fox', code: 'OGN-255' };
const field = { ...legend, type: 'battlefield', id: 'two', tags: [], code: 'UNL-205', name: 'Abandoned Hall' };
const gallery = [legend, field].map(c => ({ name: c.name, publicCode: c.code + '/298',
  cardType: { type: [{ id: c.type }] }, cardImage: { url } }));
const cards = matchScans([legend, field], gallery);
const choices = { admin: true, cards, archetypes: { one: 'uuid' } };
const insert = jest.fn();
const button = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  Object.defineProperty(global.crypto, 'randomUUID', { configurable: true, value: () => 'fake-id' });
  insert.mockReset().mockResolvedValue({ error: null });
  (createClient as jest.Mock).mockReturnValue({ from: () => ({ insert }) });
});

it('rejects foreign images and preserves identity when seeding the canonical scan', () => {
  expect(matchScans([legend], [{ ...gallery[0], cardImage: { url: 'https://example.org/scan' } }])).toEqual([]);
  expect(catalogRows(cards).legends).toEqual([{ legend_card_id: 'one' }]);
  expect(catalogRows(cards).printings.find(p => p.card_id === 'one')?.image_url).toBe(url);
});

it('shows scans immediately, zooms, searches and saves the selected Legend and battlefield', async () => {
  const saved = jest.fn();
  render(<NewTournament choices={choices} ensureCatalog={async () => choices} saved={saved} />);
  expect(screen.getByAltText(/Ahri/).getAttribute('src')).toContain('w=320');
  fireEvent.click(button(/Enlarge card/));
  expect(screen.getByRole('dialog').querySelector('img')?.getAttribute('src')).toBe(url);
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.change(screen.getByLabelText('Tournament name'), { target: { value: 'Local' } });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'OGN-255' } });
  fireEvent.click(button(/^Ahri/));
  fireEvent.click(button(/^Battlefields/));
  expect(screen.getByAltText(/Abandoned Hall/).getAttribute('src')).toContain('w=480');
  fireEvent.click(button(/^Abandoned Hall/));
  fireEvent.click(button(/Save tournament/));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({
    archetype_id: 'uuid', name: 'Local', battlefield_1_id: 'two',
  }));
});

const event = { id: 'event', rounds: [], battlefield_1_id: 'two' } as unknown as EventRow;
it('records an opponent and a match result', async () => {
  const close = jest.fn();
  render(<MatchDialog event={event} choices={choices} close={close} />);
  fireEvent.click(button(/Win/));
  fireEvent.click(button(/^Ahri/));
  fireEvent.click(button(/Save round/));
  await waitFor(() => expect(close).toHaveBeenCalledWith(true));
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({
    round_num: 1, match_result: 'W', tournament_id: 'event', opponent_archetype_id: 'uuid',
  }));
});

it('records game scores and battlefield separately from the match result', async () => {
  const round = { id: 'round', round_num: 1, games: [] } as unknown as Round;
  const close = jest.fn();
  render(<MatchDialog event={event} round={round} choices={choices} close={close} />);
  fireEvent.click(button(/Loss/));
  fireEvent.click(button(/Went first/));
  fireEvent.change(screen.getByLabelText('Your points'), { target: { value: '0' } });
  fireEvent.click(button(/^Abandoned Hall/));
  fireEvent.click(button(/Save game/));
  await waitFor(() => expect(close).toHaveBeenCalledWith(true));
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({
    round_id: 'round', result: 'L', turn_order: 1, points: 0, battlefield_id: 'two', game_num: 1,
  }));
});
