import React from 'react';
import { render, screen } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import { userDataAtom, userDataLoadingAtom, type UserData } from '../../app/recoil/atoms/user';
import { SidebarAccountName } from '../../components/sidebar/SidebarAccountName';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const row = (live_screen_name: string | null): UserData => ({
  id: 'user-1',
  avatar: null,
  app_language: null,
  card_language: null,
  created_at: '2026-01-01T00:00:00.000Z',
  live_screen_name,
  preferred_games: ['pokemon-tcg'],
});

function label(userData: UserData | null, loading = false) {
  render(
    <RecoilRoot
      initializeState={({ set }) => {
        set(userDataAtom, userData);
        set(userDataLoadingAtom, loading);
      }}
    >
      <SidebarAccountName userId="user-1" />
    </RecoilRoot>,
  );
  return screen.getByTestId('sidebar-account-name').textContent;
}

describe('sidebar account name (feedback 907, 1043)', () => {
  it('shows the PTCG Live screen name', () => {
    expect(label(row(' Ash '))).toBe('Ash');
  });

  it('says "My account" when no screen name is saved', () => {
    expect(label(row('   '))).toBe('My account');
  });

  it('stays blank while the profile loads', () => {
    expect(label(null, true)).toBe('');
  });
});
