'use client';

import { track } from '@vercel/analytics';
import { T, useGT } from 'gt-react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'training-court:patreon-banner:next-show';
const DAY_MS = 24 * 60 * 60 * 1000;
const VIEW_COOLDOWN_MS = 7 * DAY_MS;
const ACTION_COOLDOWN_MS = 30 * DAY_MS;

export function PatreonBanner() {
  const [visible, setVisible] = useState(false);
  const gt = useGT();

  useEffect(() => {
    const now = Date.now();

    try {
      const nextShow = Number(window.localStorage.getItem(STORAGE_KEY));
      if (nextShow > now) return;
      window.localStorage.setItem(STORAGE_KEY, String(now + VIEW_COOLDOWN_MS));
    } catch {
      // Skip the prompt if the browser cannot remember when it was shown.
      return;
    }

    setVisible(true);
    track('Patreon Banner Viewed');
  }, []);

  function handleAction(event: 'Patreon Banner Clicked' | 'Patreon Banner Dismissed') {
    if (event === 'Patreon Banner Dismissed') setVisible(false);

    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now() + ACTION_COOLDOWN_MS));
    } catch {
      // Keep the link and dismiss button usable when storage is unavailable.
    }

    track(event);
  }

  if (!visible) return null;

  return (
    <div className='flex min-w-0 items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 text-sm'>
      <a
        href='https://www.patreon.com/cw/TrainingCourt'
        target='_blank'
        rel='noopener noreferrer'
        className='min-w-0 py-2 font-medium underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
        onClick={() => handleAction('Patreon Banner Clicked')}
        onAuxClick={(event) => {
          if (event.button === 1) handleAction('Patreon Banner Clicked');
        }}
      >
        <T id="patreonBanner.link">Support Training Court on Patreon</T>
      </a>
      <button
        type='button'
        className='-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
        aria-label={gt('Dismiss Patreon banner', { $id: 'patreonBanner.dismiss' })}
        onClick={() => handleAction('Patreon Banner Dismissed')}
      >
        <X aria-hidden='true' className='h-4 w-4' />
      </button>
    </div>
  );
}
