import { Platform } from 'react-native';
import { createTracker } from '@/lib/analytics';

const config = { token: 'phc_test', project: '826101', development: false };

test('only the dedicated release project sends minimal events for live accounts', async () => {
  const send = jest.fn().mockResolvedValue(undefined);
  for (const override of [{ development: true }, { token: '' }, { project: 'other' }, { token: 'private' }]) {
    createTracker({ ...config, ...override }, send)(['live', 'player'], 'tournament_created');
  }
  const track = createTracker(config, send);
  track(['demo', 'player'], 'stats_viewed');
  track(['live', null], 'stats_viewed');
  expect(send).not.toHaveBeenCalled();
  track(['live', 'player'], 'tournament_created');
  expect(send).toHaveBeenCalledTimes(1);
  const [url, request] = send.mock.calls[0];
  expect(url).toBe('https://us.i.posthog.com/i/v0/e/');
  expect(JSON.parse(request.body)).toEqual({
    api_key: config.token, event: 'tournament_created',
    distinct_id: 'player', properties: { platform: Platform.OS, app_version: expect.any(String), $geoip_disable: true },
  });
  track(['live', 'player'], 'pro_waitlist_joined', { feature: 'trends' });
  track(['live', 'player'], 'pro_feature_opened', { feature: 'free text' as never });
  expect(JSON.parse(send.mock.calls[1][1].body).properties.feature).toBe('trends');
  expect(JSON.parse(send.mock.calls[2][1].body).properties).not.toHaveProperty('feature');
  send.mockRejectedValueOnce(new Error('offline'));
  expect(track(['live', 'player'], 'stats_viewed')).toBeUndefined();
});
