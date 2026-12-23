import { buildWrapped } from '@training-court/core';
import { useEffect, useMemo, useState } from 'react';

import type { YearHistory } from '@/data/types';

import { WRAPPED_CASES } from './wrapped-cases';
import { wrappedSlides } from './wrapped-slides';
import { WrappedStory } from './wrapped-story';

/**
 * Dev only: `trainingcourt://wrapped?qa=all` (or a list of case names) shares every slide of every case
 * through the real share code and logs where each picture was saved.
 */
export function WrappedQa({ only, from, onClose }: { only: string; /** Address of a JSON file with more accounts: { [case]: YearHistory }. */ from?: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState<typeof WRAPPED_CASES>(from ? {} : WRAPPED_CASES);
  useEffect(() => {
    if (!from) return;
    void fetch(from)
      .then((r) => r.json() as Promise<Record<string, YearHistory>>)
      .then((all) => setLoaded(Object.fromEntries(Object.entries(all).map(([key, y]) => [key, { name: 'Trainer', data: () => buildWrapped(2026, y.logs, y.tournaments, y.rounds) }]))));
  }, [from]);
  const cases = Object.keys(loaded).filter((c) => only === 'all' || only.split(',').includes(c));
  const [[at, slide], setStep] = useState([0, 0]);
  const current = loaded[cases[at]];
  const data = useMemo(() => current?.data(), [current]);
  if (!current || !data) return null;
  const slides = wrappedSlides(data);
  return (
    <WrappedStory
      key={`${at}-${slide}`}
      data={data}
      name={current.name}
      onClose={onClose}
      still={slide}
      onExport={(uri) => {
        console.log(`WRAPPED_EXPORT|${cases[at]}|${String(slide).padStart(2, '0')}|${slides[slide].key}|${uri}`);
        const lastSlide = slide === slides.length - 1;
        if (lastSlide && at === cases.length - 1) console.log('WRAPPED_EXPORT_DONE');
        else setStep(lastSlide ? [at + 1, 0] : [at, slide + 1]);
      }}
    />
  );
}
