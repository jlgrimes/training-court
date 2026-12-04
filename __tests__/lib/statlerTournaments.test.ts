import {
  buildStatlerTournamentInsert,
  fetchStatlerTournaments,
  filterNewStatlerTournaments,
  getStatlerSuggestionWindow,
  mapStatlerCategory,
  parseStatlerTournament,
  StatlerTournament,
} from '@/lib/statler';

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

const apiEvent = (overrides: Record<string, unknown> = {}) => ({
  id: 10000586,
  name: 'Regional Las Vegas, NV',
  date_from: '2026-12-05',
  date_to: '2026-12-07',
  status: 'upcoming',
  city: 'Las Vegas',
  country: 'US',
  category: 'regional',
  game: 'tcg',
  rk9_url: 'https://rk9.gg/event/LV01',
  limitless_url: 'https://limitlesstcg.com/tournaments/586',
  statler_url: null,
  ...overrides,
});

const event = (overrides: Partial<StatlerTournament> = {}): StatlerTournament => ({
  id: 10000586,
  name: 'Regional Las Vegas, NV',
  dateFrom: '2026-12-05',
  dateTo: '2026-12-07',
  status: 'upcoming',
  city: 'Las Vegas',
  country: 'US',
  category: 'regional',
  ...overrides,
});

describe('parseStatlerTournament', () => {
  it('maps a valid API tournament', () => {
    expect(parseStatlerTournament(apiEvent())).toEqual(event());
  });

  it('trims strings, nulls empty city/country and accepts numeric string ids', () => {
    expect(parseStatlerTournament(apiEvent({ id: '10000586', name: '  Foo  ', city: ' ', country: null }))).toEqual(
      event({ name: 'Foo', city: null, country: null }),
    );
  });

  it('treats unknown categories as other', () => {
    expect(parseStatlerTournament(apiEvent({ category: 'invitational' }))?.category).toBe('other');
  });

  it.each([
    ['null', null],
    ['string', 'x'],
    ['missing id', apiEvent({ id: undefined })],
    ['float id', apiEvent({ id: 1.5 })],
    ['zero id', apiEvent({ id: 0 })],
    ['non-numeric string id', apiEvent({ id: 'abc' })],
    ['empty name', apiEvent({ name: ' ' })],
    ['bad date', apiEvent({ date_from: '2026-13-40' })],
    ['non-iso date', apiEvent({ date_from: '12/05/2026' })],
    ['end before start', apiEvent({ date_from: '2026-12-07', date_to: '2026-12-05' })],
    ['unknown status', apiEvent({ status: 'cancelled' })],
    ['non-tcg game', apiEvent({ game: 'pocket' })],
  ])('rejects %s', (_label, raw) => {
    expect(parseStatlerTournament(raw)).toBeNull();
  });
});

describe('getStatlerSuggestionWindow', () => {
  it('is today -3 .. today +3 on the local calendar date', () => {
    expect(getStatlerSuggestionWindow(new Date(2026, 11, 4, 14, 51))).toEqual({
      from: '2026-12-01',
      to: '2026-12-07',
    });
  });

  it('ignores the time of day', () => {
    const early = getStatlerSuggestionWindow(new Date(2026, 11, 4, 0, 0, 1));
    const late = getStatlerSuggestionWindow(new Date(2026, 11, 4, 23, 59, 59));
    expect(early).toEqual(late);
  });

  it('crosses month and year boundaries', () => {
    expect(getStatlerSuggestionWindow(new Date(2026, 11, 30))).toEqual({ from: '2026-12-27', to: '2027-01-02' });
    expect(getStatlerSuggestionWindow(new Date(2026, 2, 2))).toEqual({ from: '2026-02-27', to: '2026-03-05' });
  });

  it('is not shifted by a DST change', () => {
    // US DST ends 2026-11-01 (local calendar days still step by exactly one)
    expect(getStatlerSuggestionWindow(new Date(2026, 10, 2))).toEqual({ from: '2026-10-30', to: '2026-11-05' });
  });
});

describe('fetchStatlerTournaments', () => {
  it('requests upcoming, ongoing and completed events in the window', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, { tournaments: [] }));
    await fetchStatlerTournaments('2026-12-01', '2026-12-07', fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://statler.gg/api/v1/tournaments?status=upcoming,ongoing,completed&from=2026-12-01&to=2026-12-07',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('returns validated events sorted by start date, skipping bad and duplicate entries', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        tournaments: [
          apiEvent({ id: 10000600, name: 'Later', date_from: '2026-12-06', date_to: '2026-12-06' }),
          apiEvent({ id: 10000590, name: 'Earlier', date_from: '2026-12-02', date_to: '2026-12-03', status: 'completed' }),
          apiEvent({ id: 'bad' }),
          apiEvent({ id: 10000600, name: 'Duplicate', date_from: '2026-12-06', date_to: '2026-12-06' }),
          null,
        ],
      }),
    );
    const result = await fetchStatlerTournaments('2026-12-01', '2026-12-07', fetchImpl as unknown as typeof fetch);
    expect(result.map((e) => e.name)).toEqual(['Earlier', 'Later']);
  });

  it('drops events that do not overlap the window', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        tournaments: [
          apiEvent({ id: 1, date_from: '2026-11-20', date_to: '2026-11-22' }),
          apiEvent({ id: 2, date_from: '2026-11-29', date_to: '2026-12-01' }), // ends on the window start
          apiEvent({ id: 3, date_from: '2026-12-07', date_to: '2026-12-09' }), // starts on the window end
          apiEvent({ id: 4, date_from: '2026-12-08', date_to: '2026-12-09' }),
        ],
      }),
    );
    const result = await fetchStatlerTournaments('2026-12-01', '2026-12-07', fetchImpl as unknown as typeof fetch);
    expect(result.map((e) => e.id)).toEqual([2, 3]);
  });

  it.each([
    ['network error', () => Promise.reject(new Error('offline'))],
    ['500', () => Promise.resolve(jsonResponse(500, {}))],
    ['503 unavailable', () => Promise.resolve(jsonResponse(503, { error: 'unavailable' }))],
    ['404', () => Promise.resolve(jsonResponse(404, { error: 'not_found', message: 'x' }))],
    ['invalid json', () => Promise.resolve({ ok: true, status: 200, json: async () => { throw new Error('bad'); } } as unknown as Response)],
    ['no tournaments array', () => Promise.resolve(jsonResponse(200, { tournaments: 'nope' }))],
    ['null body', () => Promise.resolve(jsonResponse(200, null))],
  ])('resolves to an empty list on %s', async (_label, impl) => {
    const fetchImpl = jest.fn(impl);
    await expect(
      fetchStatlerTournaments('2026-12-01', '2026-12-07', fetchImpl as unknown as typeof fetch),
    ).resolves.toEqual([]);
  });

  it('does not call the API for an invalid window', async () => {
    const fetchImpl = jest.fn();
    await expect(fetchStatlerTournaments('nope', '2026-12-07', fetchImpl as unknown as typeof fetch)).resolves.toEqual([]);
    await expect(fetchStatlerTournaments('2026-12-07', '2026-12-01', fetchImpl as unknown as typeof fetch)).resolves.toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('fetchStatlerTournaments with the live response shape', () => {
  it('parses the live Las Vegas event (extra fields, accented name)', async () => {
    const live = {
      id: 10000587,
      name: '2027 Las Vegas Pokémon Regional Championships',
      date_from: '2026-12-04',
      date_to: '2026-12-06',
      city: 'Las Vegas',
      country: 'US',
      category: 'regional',
      game: 'tcg',
      rk9_url: 'https://www.rk9.gg/event/pokemon-las-vegas-2027',
      limitless_url: 'https://limitlesstcg.com/tournaments/587',
      status: 'ongoing',
      statler_url: null,
    };
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, { tournaments: [live] }));
    const window = getStatlerSuggestionWindow(new Date(2026, 11, 4));
    const result = await fetchStatlerTournaments(window.from, window.to, fetchImpl as unknown as typeof fetch);
    expect(result).toEqual([
      expect.objectContaining({ id: 10000587, status: 'ongoing', category: 'regional', dateFrom: '2026-12-04', dateTo: '2026-12-06' }),
    ]);
  });
});

describe('filterNewStatlerTournaments', () => {
  const events = [event({ id: 1 }), event({ id: 2 }), event({ id: 3 })];

  it('hides events the user already has', () => {
    expect(filterNewStatlerTournaments(events, [2, null, undefined]).map((e) => e.id)).toEqual([1, 3]);
  });

  it('matches bigint ids that come back from the DB as strings', () => {
    expect(filterNewStatlerTournaments(events, ['1', '3']).map((e) => e.id)).toEqual([2]);
  });

  it('returns everything when nothing was added and caps the list', () => {
    expect(filterNewStatlerTournaments(events, [])).toHaveLength(3);
    expect(filterNewStatlerTournaments(events, [], 2)).toHaveLength(2);
  });
});

describe('mapStatlerCategory / buildStatlerTournamentInsert', () => {
  it.each([
    ['regional', 'regional'],
    ['international', 'international'],
    ['worlds', 'world'],
    ['special', null],
    ['other', null],
  ] as const)('maps %s to %s', (statler, app) => {
    expect(mapStatlerCategory(statler)).toBe(app);
  });

  it('builds the same row shape as the New Tournament flow plus the Statler id', () => {
    expect(buildStatlerTournamentInsert(event(), 'user-1')).toEqual({
      name: 'Regional Las Vegas, NV',
      date_from: '2026-12-05T12:00:00.000Z',
      date_to: '2026-12-07T12:00:00.000Z',
      user: 'user-1',
      category: 'regional',
      placement: null,
      format: null,
      decklist_id: null,
      statler_tournament_id: 10000586,
    });
  });

  it('leaves the category null when none fits', () => {
    expect(buildStatlerTournamentInsert(event({ category: 'special' }), 'u').category).toBeNull();
  });
});
