'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

const AUTH_PAGES = new Set([
  '/login',
  '/forgot-password',
  '/reset-password',
  '/auth/confirm',
]);

/** Leaves out app navigation on the sign-in and password pages. */
export function HideOnAuthPages({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return AUTH_PAGES.has(pathname) ? null : <>{children}</>;
}
