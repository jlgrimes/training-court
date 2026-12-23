import { act, render, screen } from '@testing-library/react-native';
import { createContext, useContext } from 'react';
import { demoSource } from '@/data/demo-source';
import { requestTournamentShare, TournamentShareHost } from '@/features/tournaments/share-tournament';

const mockFocus = createContext(false);
function mockUseIsFocused() { return useContext(mockFocus); }
jest.mock('expo-router', () => ({ ...require('../test/mocks/expo-router'), useIsFocused: mockUseIsFocused }));
jest.mock('expo-image', () => ({ Image: { prefetch: async () => true } }));
jest.mock('@/features/tournaments/share-card', () => ({
  SHARE_CARD_WIDTH: 360,
  TournamentShareCard: () => require('react').createElement(require('react-native').Text, null, 'Capturing'),
}));

it('only the focused copy of a repeated tournament responds, including after popping back', async () => {
  const data = await demoSource.getTournament('demo-t-1', 'ptcg');
  if (!data) throw new Error('Missing Las Vegas fixture');
  const stack = (top: boolean) => <>
    <mockFocus.Provider value={!top}><TournamentShareHost id="demo-t-1" {...data} /></mockFocus.Provider>
    {top && <mockFocus.Provider value={top}><TournamentShareHost id="demo-t-1" {...data} /></mockFocus.Provider>}
  </>;
  const view = await render(stack(true));
  const cards = () => screen.queryAllByText('Capturing', { includeHiddenElements: true });
  await act(() => requestTournamentShare('demo-t-1'));
  expect(cards()).toHaveLength(1);
  await view.rerender(stack(false));
  expect(cards()).toHaveLength(0);
  await act(() => requestTournamentShare('demo-t-1'));
  expect(cards()).toHaveLength(1);
});
