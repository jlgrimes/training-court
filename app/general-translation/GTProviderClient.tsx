'use client';

import { Suspense, type ReactNode } from 'react';
import { GTProvider } from 'gt-react';
import gtConfig from '../../gt.config.json';
import loadTranslations from './loadTranslations';

interface GTProviderClientProps {
  children: ReactNode;
}

export default function GTProviderClient({ children }: GTProviderClientProps) {
  // Keep the same page tree during translation loading. Handle page-level
  // suspension inside it so the provider never mounts a second copy as fallback.
  const content = <Suspense fallback={null}>{children}</Suspense>;

  return (
    <GTProvider config={gtConfig} loadTranslations={loadTranslations} fallback={content}>
      {content}
    </GTProvider>
  );
}
