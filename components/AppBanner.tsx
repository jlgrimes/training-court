'use client';

import { trackEvent } from '@/lib/analytics';
import { track } from '@vercel/analytics';
import { T, useGT } from 'gt-react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

// The marketing site's banner uses the same key, so closing either one hides both.
const STORAGE_KEY = 'tc-app-banner-dismissed';

const STORE_URLS = {
  ios: 'https://apps.apple.com/app/id6845843711',
  android: 'https://play.google.com/store/apps/details?id=app.trainingcourt.mobile',
};

type Platform = keyof typeof STORE_URLS;

function getPlatform(): Platform | null {
  const userAgent = navigator.userAgent;
  if (/Android/.test(userAgent)) return 'android';

  const isAppleMobile =
    /iPhone|iPod|iPad/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1);
  // Safari shows its own banner from the apple-itunes-app tag in app/layout.tsx.
  return isAppleMobile && /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(userAgent) ? 'ios' : null;
}

function wasDismissed() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Offers the mobile app in phone browsers that have no built-in app banner. */
export function AppBanner() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const gt = useGT();

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || wasDismissed()) return;
    const nextPlatform = getPlatform();
    setPlatform(nextPlatform);
    if (nextPlatform) trackEvent('app_banner_viewed');
  }, []);

  if (!platform) return null;

  function handleDismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch {
      // Still close the banner when storage is unavailable.
    }
    setPlatform(null);
    trackEvent('app_banner_dismissed');
  }

  return (
    <div
      role='region'
      aria-label={gt('Get the Training Court app', { $id: 'appBanner.label' })}
      className='flex items-center gap-3 border-b bg-neutral-100 px-3 py-2.5 dark:bg-zinc-900 md:hidden'
    >
      <button
        type='button'
        className='-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted'
        aria-label={gt('Close', { $id: 'common.close' })}
        onClick={handleDismiss}
      >
        <X aria-hidden='true' className='h-4 w-4' />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src='/images/app-icon.png'
        alt=''
        width={40}
        height={40}
        className='h-10 w-10 shrink-0 rounded-[10px]'
      />
      <div className='min-w-0 flex-1 leading-tight'>
        <p className='truncate text-sm font-semibold'>Training Court</p>
        <p className='truncate text-xs text-muted-foreground'>
          {platform === 'ios' ? (
            <T id="appBanner.appStore">On the App Store</T>
          ) : (
            <T id="appBanner.googlePlay">Get it on Google Play</T>
          )}
        </p>
      </div>
      <a
        href={STORE_URLS[platform]}
        target='_blank'
        rel='noopener noreferrer'
        className='shrink-0 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90'
        onClick={() => {
          track('App Banner Clicked', { platform });
          trackEvent('app_banner_clicked');
        }}
      >
        <T id="appBanner.get">Get</T>
      </a>
    </div>
  );
}
