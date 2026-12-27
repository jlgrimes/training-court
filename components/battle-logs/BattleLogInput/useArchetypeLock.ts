import { useEffect, useState } from 'react';

const day = 24 * 60 * 60 * 1000;
type Lock = { value: string; expires: number };

function readLock(key: string): Lock | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const lock = JSON.parse(raw);
    const remaining = lock?.expires - Date.now();
    if (typeof lock?.value === 'string' && lock.value.trim() && remaining > 0 && remaining <= day) {
      return lock;
    }
    localStorage.removeItem(key);
  } catch {
    // Invalid or unavailable storage must not prevent importing.
  }
  return null;
}

export function useArchetypeLock(userId: string | undefined, review: { archetype: string | null } | null) {
  const key = userId ? `ptcg-log-archetype:${userId}` : null;
  const [lock, setLock] = useState<Lock | null>(null);
  const [manual, setManual] = useState<string>();

  useEffect(() => {
    setManual(undefined);
    setLock(key && review ? readLock(key) : null);
  }, [key, review]);

  useEffect(() => {
    if (!lock || !key) return;
    const timer = window.setTimeout(() => setLock(readLock(key)), lock.expires - Date.now());
    return () => window.clearTimeout(timer);
  }, [key, lock]);

  const persist = (next: Lock | null) => {
    if (!key) return;
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      setLock(next);
    } catch {
      // Keep manual selection usable when storage is unavailable.
    }
  };

  const archetype = manual ?? lock?.value ?? review?.archetype ?? '';
  const setArchetype = (value: string) => {
    setManual(value);
    if (lock) persist(value.trim() ? { ...lock, value } : null);
  };
  const toggle = () => {
    persist(lock ? null : { value: archetype, expires: Date.now() + day });
    if (lock) setManual(undefined);
  };
  return { archetype, setArchetype, locked: !!lock, toggle };
}
