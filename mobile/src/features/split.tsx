import { createContext, useContext, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Like NavigationSplitView on iPhone: two columns only when the window is landscape AND tall enough
 * to be a large display (iPhone Duo unfolded in landscape is about 678 x 466 pt). Portrait Duo and
 * every regular iPhone (18 Pro landscape is 874 x 402, Pro Max 956 x 440) keep the normal stack.
 */
export const useIsSplit = () => {
  const { width, height } = useWindowDimensions();
  return width > height && width >= 600 && height >= 450;
};

type Selection = { selectedId: string | null; select: (id: string) => void };
const SplitContext = createContext<Selection | null>(null);

export function SplitProvider({ value, children }: { value: Selection; children: ReactNode }) {
  return <SplitContext.Provider value={value}>{children}</SplitContext.Provider>;
}

export const useSplitSelection = () => useContext(SplitContext);
