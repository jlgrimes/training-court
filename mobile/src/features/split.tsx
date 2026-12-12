import { createContext, useContext, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

/** Wide layouts (iPhone Duo unfolded, landscape Pro Max) split list | detail; regular iPhones keep the stack. */
export const SPLIT_MIN_WIDTH = 460;
export const useIsSplit = () => useWindowDimensions().width >= SPLIT_MIN_WIDTH;

type Selection = { selectedId: string | null; select: (id: string) => void };
const SplitContext = createContext<Selection | null>(null);

export function SplitProvider({ value, children }: { value: Selection; children: ReactNode }) {
  return <SplitContext.Provider value={value}>{children}</SplitContext.Provider>;
}

/** Non-null only inside the left pane of a split layout: rows select instead of pushing. */
export const useSplitSelection = () => useContext(SplitContext);
