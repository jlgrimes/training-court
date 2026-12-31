import { act, render, screen } from '@testing-library/react';
import { RecoilRoot, useRecoilState } from 'recoil';
import { darkModeState } from '@/app/recoil/darkMode/darkModeState';
import { themeScript } from '@/app/recoil/darkMode/theme';

let listeners: ((e: { matches: boolean }) => void)[] = [];
const setDevice = (dark: boolean) => {
  listeners = [];
  window.matchMedia = jest.fn().mockImplementation(() => ({
    matches: dark,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.push(fn),
    removeEventListener: (_: string, fn: unknown) => { listeners = listeners.filter((l) => l !== fn); },
  })) as unknown as typeof window.matchMedia;
};

const Probe = () => {
  const [dark, setDark] = useRecoilState(darkModeState);
  return <button onClick={() => setDark(!dark)}>{dark ? 'dark' : 'light'}</button>;
};
const show = () => render(<RecoilRoot><Probe /></RecoilRoot>);
const text = () => screen.getByRole('button').textContent;

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

test.each([
  [true, null, 'dark'],
  [false, null, 'light'],
  [true, 'false', 'light'],
  [false, 'true', 'dark'],
])('device dark=%s, saved=%s shows %s, before and after React loads', (device, saved, expected) => {
  setDevice(device);
  if (saved !== null) localStorage.setItem('darkMode', saved);
  // eslint-disable-next-line no-eval
  window.eval(themeScript);
  expect(document.documentElement.classList.contains('dark')).toBe(expected === 'dark');
  show();
  expect(text()).toBe(expected);
  expect(localStorage.getItem('darkMode')).toBe(saved);
});

test('follows a device change until the player picks a theme', () => {
  setDevice(false);
  show();
  act(() => listeners.forEach((l) => l({ matches: true })));
  expect(text()).toBe('dark');
  expect(localStorage.getItem('darkMode')).toBeNull();

  act(() => screen.getByRole('button').click());
  expect(text()).toBe('light');
  expect(localStorage.getItem('darkMode')).toBe('false');
  act(() => listeners.forEach((l) => l({ matches: true })));
  expect(text()).toBe('light');
});
