import Cookies from 'js-cookie';
import { useEffect, useState } from 'react';

// Browsers can cap persistent cookies, so renew the preference on each review.
const options = { expires: 3650, sameSite: 'lax' } as const;

export function useArchetypeLock(userId: string | undefined, review: { archetype: string | null } | null) {
  const key = userId ? `ptcg-log-archetype-${userId}` : null;
  const [locked, setLocked] = useState(false);
  const [archetype, setValue] = useState('');

  useEffect(() => {
    const saved = key && review ? Cookies.get(key) : undefined;
    setLocked(saved !== undefined);
    setValue(saved ?? review?.archetype ?? '');
    if (key && saved !== undefined) Cookies.set(key, saved, options);
  }, [key, review]);

  const setArchetype = (value: string) => {
    setValue(value);
    // Clearing a sprite while replacing it must not toggle the lock.
    if (key && locked) Cookies.set(key, value, options);
  };

  const toggle = () => {
    if (!key) return;
    if (locked) Cookies.remove(key);
    else Cookies.set(key, archetype, options);
    setLocked(Cookies.get(key) !== undefined);
  };

  return { archetype, setArchetype, locked, toggle };
}
