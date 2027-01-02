import React from 'react';
import { render, screen } from '@testing-library/react';
import { PreferencesPageClient } from '../../app/preferences/PreferencesPageClient';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('../../hooks/useAuthGuard', () => ({
  useAuthGuard: () => ({ user: { id: 'player-1' }, loading: false }),
}));
jest.mock('../../hooks/useGameGuard', () => ({
  usePreferredGames: () => ({ preferredGames: ['pokemon-tcg'], loading: false }),
}));
jest.mock('../../components/preferences/LanguagePreferences', () => ({ LanguagePreferences: () => null }));
jest.mock('../../components/preferences/GamePreferences', () => ({ GamePreferences: () => null }));
jest.mock('../../components/preferences/ChangeEmailSection', () => ({ ChangeEmailSection: () => null }));
jest.mock('../../components/preferences/DeleteAccountSection', () => ({ DeleteAccountSection: () => null }));
jest.mock('../../components/avatar/AvatarSelector', () => ({ AvatarSelector: () => null }));
jest.mock('../../components/screen-name/ScreenNameEditable', () => ({ ScreenNameEditable: () => null }));

// Signed-in players never see the login page, so this is their only way to a new password.
test('Preferences links a signed-in player to the password reset page', () => {
  render(<PreferencesPageClient avatarImages={[]} />);
  expect(screen.getByRole('link', { name: 'Reset Password' }).getAttribute('href')).toBe('/forgot-password');
});
