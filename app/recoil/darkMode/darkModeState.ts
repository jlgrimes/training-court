import { atom } from 'recoil';
import { DARK_MODE_KEY, savedDarkMode, SYSTEM_DARK_QUERY, systemDarkMode } from './theme';

/** Follows the device's light/dark setting until the player picks a theme with the toggle. */
export const darkModeState = atom<boolean>({
  key: 'darkModeState',
  default: false,
  effects_UNSTABLE: [
    ({ setSelf, onSet }) => {
      if (typeof window === 'undefined') return;

      setSelf(savedDarkMode() ?? systemDarkMode());

      // Only runs for changes made in the app, so following the device never saves a choice.
      onSet((newValue) => {
        localStorage.setItem(DARK_MODE_KEY, String(newValue));
      });

      const media = window.matchMedia?.(SYSTEM_DARK_QUERY);
      const followDevice = (event: MediaQueryListEvent) => {
        if (savedDarkMode() === null) setSelf(event.matches);
      };
      media?.addEventListener?.('change', followDevice);
      return () => media?.removeEventListener?.('change', followDevice);
    },
  ],
});
