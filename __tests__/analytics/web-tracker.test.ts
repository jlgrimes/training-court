import { createWebTracker } from '../../lib/analytics';

const config = { token: 'phc_test', project: '826101' };
const bodies = (send: jest.Mock) => send.mock.calls.map(([, request]) => JSON.parse(request.body));

it('sends exactly the fixed fields, to the Training Court project only', () => {
  const send = jest.fn().mockResolvedValue(undefined);
  for (const override of [{ token: '' }, { token: 'private' }, { project: '' }, { project: 'other' }]) {
    const off = createWebTracker({ ...config, ...override }, send);
    off.identify('player');
    off.trackEvent('tournament_created');
  }
  expect(send).not.toHaveBeenCalled();

  const { identify, trackEvent } = createWebTracker(config, send);
  identify('player');
  trackEvent('tournament_created', { game: 'pokemon-tcg' });
  trackEvent('tournament_created', { game: 'pokemon-pocket' });
  const [url, request] = send.mock.calls[0];
  expect(url).toBe('https://us.i.posthog.com/i/v0/e/');
  expect(request).toMatchObject({ keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' });
  const properties = { platform: 'web', device: 'computer', $geoip_disable: true };
  expect(bodies(send)).toEqual([
    { api_key: 'phc_test', event: 'tournament_created', distinct_id: 'player', properties },
    { api_key: 'phc_test', event: 'tournament_created', distinct_id: 'player', properties: { ...properties, game: 'pokemon-pocket' } },
  ]);
});

it('holds events until the saved session is known, and drops them for signed-out visitors', () => {
  const send = jest.fn().mockResolvedValue(undefined);
  const player = createWebTracker(config, send);
  player.trackEvent('app_banner_viewed');
  expect(send).not.toHaveBeenCalled();
  player.identify('player');
  player.identify('player');
  expect(bodies(send).map(({ event, distinct_id }) => [event, distinct_id])).toEqual([['app_banner_viewed', 'player']]);

  send.mockClear();
  const visitor = createWebTracker(config, send);
  visitor.trackEvent('tournament_viewed');
  visitor.identify(null);
  visitor.trackEvent('tournament_viewed');
  visitor.identify('later');
  expect(send).not.toHaveBeenCalled();
});

it('never breaks the page when the request fails', () => {
  const send = jest.fn().mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => { throw new Error('blocked'); });
  const { identify, trackEvent } = createWebTracker(config, send);
  identify('player');
  expect(() => { trackEvent('stats_viewed'); trackEvent('stats_viewed'); }).not.toThrow();
  expect(send).toHaveBeenCalledTimes(2);
});
