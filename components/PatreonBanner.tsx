'use client';

import { trackEvent } from '@/lib/analytics';
import { track } from '@vercel/analytics';
import { T, useGT } from 'gt-react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'training-court:patreon-banner:next-show';
const DAY_MS = 24 * 60 * 60 * 1000;
const VIEW_COOLDOWN_MS = 7 * DAY_MS;
const ACTION_COOLDOWN_MS = 30 * DAY_MS;

export function PatreonBanner() {
  const [visibility, setVisibility] = useState<'hidden' | 'scheduled' | 'preview'>('hidden');
  const gt = useGT();

  useEffect(() => {
    if (
      process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' &&
      new URLSearchParams(window.location.search).get('previewPatreon') === '1'
    ) {
      setVisibility('preview');
      return;
    }

    const now = Date.now();

    try {
      const nextShow = Number(window.localStorage.getItem(STORAGE_KEY));
      if (nextShow > now) return;
      window.localStorage.setItem(STORAGE_KEY, String(now + VIEW_COOLDOWN_MS));
    } catch {
      // Skip the prompt if the browser cannot remember when it was shown.
      return;
    }

    setVisibility('scheduled');
    track('Patreon Banner Viewed');
    trackEvent('patreon_banner_viewed');
  }, []);

  function handleAction(event: 'Patreon Banner Clicked' | 'Patreon Banner Dismissed') {
    if (event === 'Patreon Banner Dismissed') setVisibility('hidden');
    if (visibility === 'preview') return;

    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now() + ACTION_COOLDOWN_MS));
    } catch {
      // Keep the link and dismiss button usable when storage is unavailable.
    }

    track(event);
    trackEvent(event === 'Patreon Banner Clicked' ? 'patreon_banner_clicked' : 'patreon_banner_dismissed');
  }

  if (visibility === 'hidden') return null;

  return (
    <div className='flex min-w-0 items-center justify-between gap-2 rounded-md border border-yellow-300 bg-yellow-100 px-3 text-sm text-yellow-950 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-100'>
      <a
        href='https://www.patreon.com/cw/TrainingCourt'
        target='_blank'
        rel='noopener noreferrer'
        className='flex min-w-0 items-center gap-2 rounded-sm py-2 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-current'
        onClick={() => handleAction('Patreon Banner Clicked')}
        onAuxClick={(event) => {
          if (event.button === 1) handleAction('Patreon Banner Clicked');
        }}
      >
        <svg aria-hidden='true' className='h-4 w-4 shrink-0 fill-current' viewBox='0 0 24 24'>
          <path d='M22.957 7.21c-.004-3.064-2.391-5.576-5.191-6.482-3.478-1.125-8.064-.962-11.384.604C2.357 3.231 1.093 7.391 1.046 11.54c-.039 3.411.302 12.396 5.369 12.46 3.765.047 4.326-4.804 6.068-7.141 1.24-1.662 2.836-2.132 4.801-2.618 3.376-.836 5.678-3.501 5.673-7.031Z' />
        </svg>
        <span className='min-w-0 underline underline-offset-4'>
          <T id="patreonBanner.link">Support Training Court on Patreon</T>
        </span>
      </a>
      <button
        type='button'
        className='-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md hover:bg-yellow-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current dark:hover:bg-yellow-900'
        aria-label={gt('Dismiss Patreon banner', { $id: 'patreonBanner.dismiss' })}
        onClick={() => handleAction('Patreon Banner Dismissed')}
      >
        <X aria-hidden='true' className='h-4 w-4' />
      </button>
    </div>
  );
}
