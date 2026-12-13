/**
 * A tiny stand-in for the Expo Router stack: router.push / back / replace move through a stack of
 * { pathname, params } entries and test/app.tsx renders the top entry with the real screen.
 */
export type Entry = { pathname: string; params: Record<string, string> };

type Listener = () => void;
let stack: Entry[] = [{ pathname: '/', params: {} }];
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

const toEntry = (to: string | { pathname: string; params?: Record<string, unknown> }): Entry => {
  if (typeof to === 'string') return { pathname: to, params: {} };
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(to.params ?? {})) if (v !== undefined && v !== null) params[k] = String(v);
  return { pathname: to.pathname, params };
};

export const nav = {
  get stack() {
    return stack;
  },
  get top() {
    return stack[stack.length - 1];
  },
  reset(entry: Entry = { pathname: '/', params: {} }) {
    stack = [entry];
    emit();
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  push(to: Parameters<typeof toEntry>[0]) {
    stack = [...stack, toEntry(to)];
    emit();
  },
  replace(to: Parameters<typeof toEntry>[0]) {
    stack = [...stack.slice(0, -1), toEntry(to)];
    emit();
  },
  back() {
    if (stack.length > 1) stack = stack.slice(0, -1);
    emit();
  },
};
