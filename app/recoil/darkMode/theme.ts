export const DARK_MODE_KEY = 'darkMode';
export const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)';

/** The theme picked with the toggle, or null when the player never picked one. */
export const savedDarkMode = (): boolean | null => {
  try {
    const stored = localStorage.getItem(DARK_MODE_KEY);
    return stored === null ? null : stored === 'true';
  } catch {
    return null;
  }
};

export const systemDarkMode = () => window.matchMedia?.(SYSTEM_DARK_QUERY).matches ?? false;

/**
 * Runs in <head> before the first paint, so dark mode doesn't flash white while React loads.
 * Same rule as darkModeState: the saved choice, otherwise the device setting.
 */
export const themeScript = `(function(){try{var s=localStorage.getItem('${DARK_MODE_KEY}');if(s===null?matchMedia('${SYSTEM_DARK_QUERY}').matches:s==='true')document.documentElement.classList.add('dark')}catch(e){}})()`;
