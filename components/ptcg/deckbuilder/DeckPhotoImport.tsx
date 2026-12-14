'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { T, useGT } from 'gt-react';
import { LocalizedCardImage } from '@/components/ptcg/LocalizedCardImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { PhotoRow } from '@/lib/ptcg/deck-photo';
import type { DeckbuilderCatalogCard } from '@/lib/server/ptcg-card-catalog';

type Entries = Array<DeckbuilderCatalogCard & { qty: number }>;

type Props = {
  disabled: boolean;
  replacing: boolean;
  onApply: (entries: Entries) => boolean;
};

async function prepareImage(file: File) {
  // Re-encode to remove photo metadata and stay under the upload limit.
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error();
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  for (const quality of [0.93, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= 3 * 1024 * 1024) return blob;
  }
  throw new Error();
}

function CardLabel({ card }: { card: DeckbuilderCatalogCard }) {
  return (
    <>
      <LocalizedCardImage card={card} src={card.imageUrl || card.imageUrlHiRes} alt=""
        loading="lazy" className="w-10 shrink-0 rounded-sm" />
      <span className="min-w-0 break-words text-left text-sm">
        {card.name}
        <span className="block text-xs text-muted-foreground">
          {card.metadata.setCode || card.metadata.setId} {card.metadata.number || card.localId}
        </span>
      </span>
    </>
  );
}

function CardPicker({ initial, select }: { initial: string; select: (card: DeckbuilderCatalogCard) => void }) {
  const gt = useGT();
  const [query, setQuery] = useState(initial);
  const [cards, setCards] = useState<DeckbuilderCatalogCard[]>([]);
  const [status, setStatus] = useState<'loading' | 'done' | 'error'>('loading');
  useEffect(() => {
    if (!query.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ query: query.trim(), limit: '200' });
        const response = await fetch('/api/ptcg/cards/search?' + params, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const payload = await response.json();
        if (controller.signal.aborted) return;
        setCards(payload.cards);
        setStatus('done');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const label = gt('Search by English name or ID', { $id: 'deckPhoto.search' });
  return (
    <div className="space-y-2 rounded-md bg-muted p-2">
      <Input autoFocus value={query} placeholder={label} aria-label={label}
        onChange={event => { setQuery(event.target.value); setStatus('loading'); }} />
      {query.trim() && (
        <div className="max-h-56 overflow-y-auto text-sm">
          {status === 'loading' && <Loader2 className="mx-auto h-4 w-4 animate-spin" />}
          {status === 'error' && <T id="deckPhoto.failed">Couldn’t load results. Try again.</T>}
          {status === 'done' && !cards.length && <T id="deckPhoto.empty">No matches</T>}
          {status === 'done' && cards.map(card => (
            <button key={card.id} type="button" onClick={() => select(card)}
              className="flex w-full items-center gap-2 rounded p-1 hover:bg-background focus:bg-background">
              <CardLabel card={card} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DeckPhotoImport({ disabled, replacing, onApply }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={disabled}>
          <Camera className="h-4 w-4" /><T id="deckPhoto.title">Scan photo</T>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[94dvh] w-[96vw] max-w-4xl overflow-y-auto rounded-lg p-4 sm:p-6">
        {open && <PhotoReview replacing={replacing} onApply={entries => {
          const applied = onApply(entries);
          if (applied) setOpen(false);
          return applied;
        }} />}
      </DialogContent>
    </Dialog>
  );
}

function PhotoReview({ replacing, onApply }: Omit<Props, 'disabled'>) {
  const gt = useGT();
  const [photo, setPhoto] = useState<Blob>();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<PhotoRow[]>([]);
  const [invalidRows, setInvalidRows] = useState<PhotoRow[]>();
  const [editing, setEditing] = useState<number | null>(null);
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!photo) return;
    const src = URL.createObjectURL(photo);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [photo]);

  async function choose(file?: File) {
    if (!file) return;
    setBusy(true);
    setError('');
    setRows([]);
    setEditing(null);
    setPhoto(undefined);
    setUrl('');
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error();
      setPhoto(await prepareImage(file));
    } catch {
      setError(gt('Choose a JPG, PNG or WebP up to 25 MB.', { $id: 'deckPhoto.invalid' }));
    } finally {
      setBusy(false);
    }
  }

  async function scan() {
    if (!photo || busy) return;
    setBusy(true);
    setError('');
    request.current = new AbortController();
    try {
      const response = await fetch('/api/ptcg/cards/photo', {
        method: 'POST', body: photo, signal: request.current.signal,
      });
      if (response.status === 422) {
        setError(gt('No cards found. Try a closer photo.', { $id: 'deckPhoto.none' }));
      } else if (response.status === 429) {
        setError(gt('Please try again in a minute.', { $id: 'deckPhoto.wait' }));
      } else if (response.status === 503) {
        setError(gt('Photo scanning is unavailable.', { $id: 'deckPhoto.unavailable' }));
      } else if (!response.ok) {
        throw new Error();
      } else {
        setRows((await response.json()).rows);
      }
    } catch {
      setError(gt('Couldn’t load results. Try again.', { $id: 'deckPhoto.failed' }));
    } finally {
      setBusy(false);
    }
  }

  const patch = (index: number, change: Partial<PhotoRow>) => {
    setRows(current => current.map((row, i) => i === index ? { ...row, ...change } : row));
  };
  const total = rows.reduce((sum, row) => sum + (row.qty ?? 0), 0);
  const pending = rows.filter(row => !row.card || row.needsReview || !row.qty).length;
  const review = rows.length > 0;
  const chooseLabel = gt('Choose photo', { $id: 'deckPhoto.choose' });
  const qtyLabel = gt('Quantity', { $id: 'deckPhoto.quantity' });
  const removeLabel = gt('Remove', { $id: 'deckPhoto.remove' });
  const confirmLabel = gt('Confirm card', { $id: 'deckPhoto.confirm' });
  const pickLabel = gt('Choose card', { $id: 'deckPhoto.pick' });

  return (
    <>
      <DialogHeader className="pr-6">
        <DialogTitle><T id="deckPhoto.title">Scan photo</T></DialogTitle>
        <DialogDescription>
          {review ? <T id="deckPhoto.review">Check counts and printings. Tap a card to change it.</T>
            : <T id="deckPhoto.help">Lay cards face up with each copy visible. Avoid glare. The scanner detects the language.</T>}
        </DialogDescription>
      </DialogHeader>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="block rounded-lg bg-muted">
              <img src={url} alt={chooseLabel} className="mx-auto max-h-[24dvh] object-contain md:max-h-[52dvh]" />
            </a>
          )}
          {!review && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-sm hover:bg-muted focus-within:ring-2">
              <Camera className="h-6 w-6" />{chooseLabel}
              <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={event => { void choose(event.target.files?.[0]); event.target.value = ''; }} />
            </label>
          )}
        </div>
        {!review ? (
          <div className="flex flex-col justify-center gap-3">
            <p className="text-sm text-muted-foreground">
              <T id="deckPhoto.notice">Scanning sends this photo to OpenAI through Vercel AI Gateway. Crop out personal details first.</T>
            </p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="button" onClick={scan} disabled={!photo || busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <T id="deckPhoto.title">Scan photo</T>
            </Button>
          </div>
        ) : (
          <div className="min-w-0 space-y-2">
            <div className="flex justify-between gap-2 text-sm font-medium" aria-live="polite">
              <span className={total > 60 ? 'text-destructive' : ''}>{total} / 60</span>
              {pending > 0 && <span className="text-amber-700 dark:text-amber-400">
                <T id="deckPhoto.check">To check</T> · {pending}
              </span>}
            </div>
            <div className="max-h-[40dvh] divide-y overflow-y-auto overscroll-contain md:max-h-[52dvh]">
              {rows.map((row, i) => (
                <div key={i} className="space-y-1 py-2">
                  <div className="flex items-center gap-1">
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-2 rounded p-1 hover:bg-muted"
                      aria-expanded={editing === i} onClick={() => setEditing(editing === i ? null : i)}>
                      {row.card ? <CardLabel card={row.card} /> : <span className="text-sm underline">{pickLabel}</span>}
                    </button>
                    {row.needsReview && row.card && (
                      <Button type="button" size="icon" variant="outline" title={confirmLabel} aria-label={confirmLabel}
                        className="h-8 w-8 shrink-0 border-amber-500 text-amber-700 dark:text-amber-400"
                        onClick={() => { patch(i, { needsReview: false }); setEditing(null); }}><Check className="h-4 w-4" /></Button>
                    )}
                    <Input type="number" min={1} max={60} inputMode="numeric" className="h-9 w-14 px-1 text-center"
                      aria-label={qtyLabel} aria-invalid={!row.qty} value={row.qty ?? ''}
                      onChange={event => {
                        const qty = event.target.valueAsNumber;
                        patch(i, { qty: Number.isInteger(qty) && qty > 0 && qty <= 60 ? qty : null });
                      }} />
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                      aria-label={removeLabel} onClick={() => {
                        setEditing(null);
                        setRows(rows.filter((_, index) => index !== i));
                      }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <p className="break-words text-xs text-muted-foreground" dir="auto">
                    {row.source || row.englishName}
                  </p>
                  {editing === i && <CardPicker initial={row.card?.name || row.englishName}
                    select={card => { patch(i, { card, needsReview: false }); setEditing(null); }} />}
                </div>
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" disabled={rows.length >= 60 || editing !== null} onClick={() => {
              setEditing(0);
              setRows([{ source: '', englishName: '', card: null, qty: 1, needsReview: true }, ...rows]);
            }}><Plus className="mr-1 h-4 w-4" /><T id="deckPhoto.add">Add card</T></Button>
            {invalidRows === rows && <p role="alert" className="text-sm text-destructive">
              <T id="deckPhoto.limit">Check the four-copy limit across printings.</T>
            </p>}
            <Button type="button" className="w-full" disabled={!!pending || total > 60 || editing !== null}
              onClick={() => {
                if (!onApply(rows.map(row => ({ ...row.card!, qty: row.qty! })))) setInvalidRows(rows);
              }}>
              {replacing ? <T id="deckPhoto.replace">Replace editor contents</T>
                : <T id="deckPhoto.apply">Open in deck editor</T>}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
