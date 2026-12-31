'use client';

import { T } from 'gt-react';
import { Button } from '@/components/ui/button';

export function HistoryLoadError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-lg border p-4">
      <T id="common.historyError">We couldn't load your match history.</T>
      <Button variant="outline" size="sm" onClick={() => retry()}>
        <T id="common.retry">Try again</T>
      </Button>
    </div>
  );
}
