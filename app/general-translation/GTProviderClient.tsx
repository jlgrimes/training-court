'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { GTProvider, useLocale } from 'gt-react';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { useUserData } from '@/hooks/user-data/useUserData';
import { appLanguages, isArtworkLanguage, resolveSystemCardLanguage } from '@/lib/language-preferences';
import gtConfig from '../../gt.config.json';
import loadTranslations from './loadTranslations';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';

function CardLanguageProvider({ preference, children }: { preference?: string | null; children: ReactNode }) {
  const locale = useLocale();
  const [systemLanguage, setSystemLanguage] = useState('en');
  useEffect(() => {
    const updateSystemLanguage = () => setSystemLanguage(resolveSystemCardLanguage(
      navigator.languages?.length ? navigator.languages : [navigator.language]
    ));
    updateSystemLanguage();
    window.addEventListener('languagechange', updateSystemLanguage);
    return () => window.removeEventListener('languagechange', updateSystemLanguage);
  }, []);
  const language = preference === 'app' ? systemLanguage : preference ?? systemLanguage;
  useEffect(() => {
    document.documentElement.lang = locale || gtConfig.defaultLocale;
  }, [locale]);

  return (
    <CardLanguageContext.Provider value={language && isArtworkLanguage(language) ? language : 'en'}>
      {children}
    </CardLanguageContext.Provider>
  );
}

export default function GTProviderClient({ children }: { children: ReactNode }) {
  const user = useRecoilValue(userAtom);
  const { data } = useUserData(user?.id);
  const manual = data?.app_language;
  // Render one page tree even when the account locale arrives after session restoration.
  // Keep page-level suspension inside it so GT never mounts a second copy as fallback.
  const content = (
    <Suspense fallback={null}>
      <CardLanguageProvider preference={data?.card_language}>{children}</CardLanguageProvider>
    </Suspense>
  );
  return (
    <GTProvider config={gtConfig} loadTranslations={loadTranslations}
      locale={manual && appLanguages.includes(manual) ? manual : undefined}
      localeCookieName={manual ? 'training-court-manual-locale' : undefined}
      fallback={content}>
      {content}
    </GTProvider>
  );
}
