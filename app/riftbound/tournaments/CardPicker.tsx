'use client';

import { useState } from 'react';
import { T } from 'gt-react';
import { Check, Search, ZoomIn } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { PlayCard } from '@/lib/riftbound-scans';

const colors: Record<string, string> = {
  fury: '#e04740', calm: '#22a66f', mind: '#3895ee', body: '#ef892e', chaos: '#a268dd', order: '#e3b32e',
};
const fold = (s: string) => s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f’'\s-]/g, '');
export const title = (card: PlayCard) => [card.champion, card.name, card.code].filter(Boolean).join(' · ');

function Scan({ card, full = false }: { card: PlayCard; full?: boolean }) {
  const [original, setOriginal] = useState(false);
  const landscape = card.type === 'battlefield';
  return <img src={full || original ? card.image : card.thumbnail} alt={title(card)}
    width={landscape ? 1039 : 744} height={landscape ? 744 : 1039}
    loading={full ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer"
    onError={() => setOriginal(true)}
    className={'w-full rounded-[5%] object-contain ' + (full ? 'max-h-[76dvh]' : '')} />;
}

export function Preview({ card, small = false }: { card: PlayCard; small?: boolean }) {
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" className={small
        ? 'w-14 shrink-0 rounded-md shadow-sm transition hover:scale-105'
        : 'absolute right-2 top-2 rounded-full bg-black/75 p-2 text-white hover:bg-black'}>
        <span className="sr-only"><T id="rift.zoom">Enlarge card</T> {title(card)}</span>
        {small ? <Scan card={card} /> : <ZoomIn size={16} />}
      </button>
    </DialogTrigger>
    <DialogContent className="w-[94vw] max-w-2xl rounded-xl p-4" aria-describedby={undefined}>
      <DialogTitle className="pr-7 text-base">{title(card)}</DialogTitle>
      <Scan full card={card} />
    </DialogContent>
  </Dialog>;
}

type Props = {
  cards: PlayCard[];
  kind: PlayCard['type'];
  selected: string[];
  onChange: (ids: string[]) => void;
  limit?: number;
};

export function CardPicker({ cards, kind, selected, onChange, limit = 1 }: Props) {
  const [search, setSearch] = useState('');
  const legend = kind === 'legend';
  const options = cards.filter(c => c.type === kind &&
    fold([title(c), ...c.domains].join(' ')).includes(fold(search)));
  return <div className="min-w-0 space-y-3">
    <label className="relative block">
      <Search size={16} className="absolute left-3 top-3 text-muted-foreground" />
      <span className="sr-only"><T id="rift.search">Search by champion, card name or code</T></span>
      <input type="search" value={search} onChange={e => setSearch(e.target.value)}
        className="peer h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-base sm:text-sm" />
      {!search && <span aria-hidden className="pointer-events-none absolute inset-x-9 top-2.5 truncate text-sm text-muted-foreground peer-focus:hidden">
        <T id="rift.search">Search by champion, card name or code</T>
      </span>}
    </label>
    {!options.length && <p className="text-sm"><T id="rift.empty">No matching cards.</T></p>}
    <div className={'grid max-h-[52dvh] grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-1 ' +
        (legend ? 'sm:grid-cols-4 xl:grid-cols-5' : 'sm:grid-cols-3 xl:grid-cols-4')}>
      {options.map(card => {
        const picked = selected.includes(card.id);
        return <div key={card.id} className="relative min-w-0">
          <button type="button" aria-pressed={picked} aria-label={title(card)}
            disabled={!picked && limit > 1 && selected.length >= limit}
            onClick={() => onChange(picked ? selected.filter(id => id !== card.id)
              : limit === 1 ? [card.id] : [...selected, card.id])}
            className={'group flex h-full w-full flex-col gap-2 rounded-xl border p-1.5 text-left transition disabled:opacity-50 ' +
              (picked ? 'border-primary bg-accent ring-2 ring-primary' : 'border-transparent hover:border-muted-foreground/60 hover:bg-muted')}>
            <Scan card={card} />
            {picked && <span className="absolute left-2 top-2 rounded-full bg-primary p-1.5 text-primary-foreground"><Check size={16} /></span>}
            <div className="w-full px-1 pb-1">
              <div className="flex items-center justify-between gap-1 text-sm font-semibold">
                {card.champion || card.name}
                <span className="flex shrink-0 gap-1">{card.domains.map(domain => colors[domain] &&
                  <span key={domain} title={domain} className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors[domain] }} />)}</span>
              </div>
              <div className="text-xs text-muted-foreground">{card.champion && <span className="block">{card.name}</span>}<span className="font-mono">{card.code}</span></div>
            </div>
          </button>
          <Preview card={card} />
        </div>;
      })}
    </div>
  </div>;
}
