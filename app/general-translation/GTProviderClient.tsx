'use client';

import { Suspense, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { GTContext } from '@generaltranslation/react-core';
import { GTProvider, useLocale } from 'gt-react';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { useUserData } from '@/hooks/user-data/useUserData';
import { appLanguages, isArtworkLanguage, resolveSystemCardLanguage } from '@/lib/language-preferences';
import gtConfig from '../../gt.config.json';
import loadTranslations from './loadTranslations';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';

function KeepPreviousTranslations({ children }: { children: ReactNode }) {
  const context = useContext(GTContext);
  const previous = useRef(context);
  const last = previous.current;
  // GT briefly exposes the previous bundle under the new locale before clearing it.
  const ready = context?.locale && (!context.translationRequired || (
    context.translations && (context.locale === last?.locale || context.translations !== last?.translations)
  ));
  useEffect(() => {
    if (ready) previous.current = context;
  }, [context, ready]);

  return <GTContext.Provider value={ready ? context : last ?? context}>{children}</GTContext.Provider>;
}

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
      <KeepPreviousTranslations>
        <CardLanguageProvider preference={data?.card_language}>{children}</CardLanguageProvider>
      </KeepPreviousTranslations>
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
