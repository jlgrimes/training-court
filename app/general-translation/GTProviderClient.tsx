'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { GTProvider, useLocale } from 'gt-react';
import { useRecoilValue } from 'recoil';
import { userAtom } from '@/app/recoil/atoms/user';
import { useUserData } from '@/hooks/user-data/useUserData';
import { appLanguages, isArtworkLanguage, resolveSystemCardLanguage } from '@/lib/language-preferences';
import gtConfig from '../../gt.config.json';
import loadTranslations from './loadTranslations';
import { CardLanguageContext } from '@/components/ptcg/card-language-context';

function CardLanguageProvider({ preference, onReady, children }: {
  preference?: string | null;
  onReady: (ready: boolean) => void;
  children: ReactNode;
}) {
  const locale = useLocale();
  useEffect(() => onReady(true), [onReady]);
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
  const [ready, setReady] = useState(false);
  const content = <CardLanguageProvider preference={data?.card_language} onReady={setReady}>{children}</CardLanguageProvider>;
  return (
    <GTProvider config={gtConfig} loadTranslations={loadTranslations}
      locale={manual && appLanguages.includes(manual) ? manual : undefined}
      localeCookieName={manual ? 'training-court-manual-locale' : undefined}
      fallback={ready ? content : undefined}>
      {content}
    </GTProvider>
  );
}
