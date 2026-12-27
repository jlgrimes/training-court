import { createContext, useContext, useEffect, type ReactNode } from 'react';

import { nav, type Entry } from '../nav';

export const ParamsContext = createContext<Entry['params']>({});

export const router = {
  push: jest.fn((to: any) => nav.push(to)),
  navigate: jest.fn((to: any) => nav.push(to)),
  replace: jest.fn((to: any) => nav.replace(to)),
  back: jest.fn(() => nav.back()),
  dismiss: jest.fn(() => nav.back()),
  canGoBack: () => nav.stack.length > 1,
};

export const useRouter = () => router;
export const useLocalSearchParams = () => useContext(ParamsContext);
export const useGlobalSearchParams = useLocalSearchParams;
export const usePathname = () => nav.top.pathname;
export const useFocusEffect = () => undefined;
export const useIsFocused = () => true;
export const Link = ({ children }: { children: ReactNode }) => <>{children}</>;
export const Redirect = ({ href }: { href: string }) => {
  useEffect(() => nav.replace(href), [href]);
  return null;
};
const Screen = () => null;
export const Stack = Object.assign(({ children }: { children?: ReactNode }) => <>{children}</>, { Screen, Protected: ({ children }: { children?: ReactNode }) => <>{children}</> });
export const DefaultTheme = { colors: {} };
export const DarkTheme = { colors: {} };
export const ThemeProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
