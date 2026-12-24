import { act, fireEvent, render, screen } from '@testing-library/react';
import { LogOutButton } from '../../components/app-bar/LogOutButton';
import { trackEvent } from '../../lib/analytics';

let mockUser: string | undefined;
const mockSignOut = jest.fn();
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn(), getAnalyticsUser: () => mockUser }));
jest.mock('../../utils/supabase/client', () => ({ createClient: () => ({ auth: { signOut: mockSignOut } }) }));
jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));
jest.mock('gt-react', () => ({ T: ({ children }: any) => children }));
jest.mock('../../components/ui/dropdown-menu', () => ({ DropdownMenuItem: (props: any) => <button {...props} /> }));

it.each([[null, [['sign_out_completed', { userId: 'player' }]]], [{ message: 'offline' }, []]])(
  'credits a sign-out to the player who left, only when it worked', async (error, events) => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(trackEvent).mockClear();
    mockUser = 'player';
    // Signing out clears the session before the button hears back.
    mockSignOut.mockImplementation(async () => { if (!error) mockUser = undefined; return { error }; });
    render(<LogOutButton />);
    await act(async () => { fireEvent.click(screen.getByRole('button')); });
    expect(jest.mocked(trackEvent).mock.calls).toEqual(events);
  });
