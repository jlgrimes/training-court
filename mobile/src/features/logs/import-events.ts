type Listener = () => void;
const listeners = new Set<Listener>();
/** The Logs header "+" lives in the stack layout (so it is there on the first frame); the screen owns the import state. */
export const importRequests = {
  emit: () => listeners.forEach((l) => l()),
  subscribe: (l: Listener) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
