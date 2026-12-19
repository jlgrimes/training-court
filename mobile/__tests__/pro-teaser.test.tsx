/**
 * Pro "coming soon" interest test: the Stats card lists three unbuilt ideas, opening one shows its
 * details, and "Get early access" records interest locally plus one analytics event. No prices, no purchase.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { screen } from '@testing-library/react-native';

import { resetProTeaserForTests } from '@/features/pro/pro-teaser';
import { statsFilter } from '@/features/stats/stats-view';
import { track } from '@/lib/analytics';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { press, waitForRoute } from '../test/helpers';
import { nav } from '../test/nav';

jest.mock('@/lib/analytics', () => ({ ...jest.requireActual('@/lib/analytics'), track: jest.fn() }));

beforeEach(async () => {
  fake.reset();
  statsFilter.reset();
  resetProTeaserForTests();
  jest.mocked(track).mockClear();
  await AsyncStorage.clear();
  fake.seed('logs', [{ id: 'l-1', user: USER.id, archetype: 'dragapult', opp_archetype: 'gardevoir', result: 'W', turn_order: '1', format: 'SVI-MEG', decklist_id: null, notes: null, log: '', created_at: '2026-03-01T10:00:00.000Z' }]);
});

const proEvents = () => jest.mocked(track).mock.calls.filter(([, e]) => String(e).startsWith('pro_'));

test('the Stats card shows three ideas once per launch, with no price', async () => {
  await renderApp('/stats');
  expect(await screen.findByTestId('pro-teaser')).toBeTruthy();
  for (const f of ['event_prep', 'trends', 'ai_review']) expect(screen.getByTestId('pro-idea-' + f)).toBeTruthy();
  expect(screen.queryByText(/\$|€|£|\/mo|per month|subscribe/i)).toBeNull();
  expect(proEvents()).toEqual([[['live', USER.id], 'pro_teaser_viewed']]);
});

test('opening an idea and joining sends the feature, keeps the choice, and shows the confirmation', async () => {
  await renderApp('/stats');
  await press(await screen.findByTestId('pro-idea-trends'));
  await waitForRoute('/pro-preview');
  expect(nav.top.params).toEqual({ feature: 'trends' });
  await press(await screen.findByTestId('pro-join'));
  expect(await screen.findByTestId('pro-joined')).toBeTruthy();
  expect(proEvents()).toEqual([
    [['live', USER.id], 'pro_teaser_viewed'],
    [['live', USER.id], 'pro_feature_opened', { feature: 'trends' }],
    [['live', USER.id], 'pro_waitlist_joined', { feature: 'trends' }],
  ]);
  expect(JSON.parse((await AsyncStorage.getItem('tc.pro.waitlist.v1'))!)).toEqual(['trends']);
});
