'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

const STANDALONE_PAGES = new Set([
  '/shared-deck',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/auth/confirm',
]);

/** Leaves out app navigation on standalone pages. */
export function HideOnAuthPages({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return STANDALONE_PAGES.has(pathname) ? null : <>{children}</>;
}
