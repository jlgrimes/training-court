'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { T } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Catalog } from '@/lib/riftbound-catalog';

type Preview = {
  catalog: Catalog['summary'];
  database: { riftbound_cards: number | null };
};

async function fetchPreview(url: string): Promise<Preview> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('catalog_unavailable');
  return response.json();
}

const searchKey = (s: string) => s.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f'’]/g, '').trim();

const languageNames: Record<string, string> = {
  en: 'English', fr: 'Français', ko: '한국어', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文',
};

export function RiftboundCatalog() {
  const { data, error, mutate, isValidating } = useSWR('/api/admin/riftbound-catalog', fetchPreview, {
    revalidateOnFocus: false, shouldRetryOnError: false,
  });
  const [kind, setKind] = useState<'legend' | 'battlefield'>('legend');
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('en');

  if (error) return (
    <div role="alert" className="flex flex-wrap items-center gap-3 py-4">
      <T id="admin.catalog.error">Could not load the OpenRift catalog.</T>
      <Button variant="outline" disabled={isValidating} onClick={() => void mutate()}>
        <T id="admin.rift.retry">Reload</T>
      </Button>
    </div>
  );
  if (!data) return <p role="status" className="py-4"><T id="admin.rift.loading">Loading…</T></p>;

  const { catalog, database } = data;
  const query = searchKey(search);
  const visible = catalog.choices.filter(card => card.type === kind &&
    [card.name, card.code, ...card.tags, ...Object.values(card.names)].some(s => searchKey(s).includes(query)));
  const label = (card: typeof visible[number]) => card.tags[0] || card.names[language] || card.name;
  visible.sort((a, b) => label(a).localeCompare(label(b), language));

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-lg">
          <T id="admin.catalog.title">Card catalog preview</T>
        </CardTitle>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <a className="underline underline-offset-4" href="https://openrift.app/developers" target="_blank" rel="noreferrer">OpenRift</a>
          <span>{catalog.cards} <T id="admin.catalog.cards">cards</T></span>
          <span>{catalog.printings} <T id="admin.catalog.printings">printings</T></span>
          <span>{catalog.sets} <T id="admin.catalog.sets">sets</T></span>
          <span><T id="admin.catalog.db">Cards in Supabase</T> · {database.riftbound_cards ?? '—'}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" aria-pressed={kind === 'legend'} variant={kind === 'legend' ? 'default' : 'outline'}
            onClick={() => setKind('legend')}>
            <T id="admin.catalog.legends">Legends</T> ({catalog.legends})
          </Button>
          <Button size="sm" aria-pressed={kind === 'battlefield'} variant={kind === 'battlefield' ? 'default' : 'outline'}
            onClick={() => setKind('battlefield')}>
            <T id="admin.catalog.fields">Battlefields</T> ({catalog.battlefields})
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="space-y-1 text-sm">
            <span><T id="admin.catalog.search">Search by champion, card name or code</T></span>
            <Input type="search" value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span><T id="preferences.languages.cards">Card language</T></span>
            <select className="block h-10 w-full rounded-md border bg-background px-3" value={language}
              onChange={e => setLanguage(e.target.value)}>
              {catalog.languages.map(code => <option key={code} value={code}>{languageNames[code] ?? code}</option>)}
            </select>
          </label>
        </div>
        {language !== 'en' && <p className="text-sm text-muted-foreground">
          <T id="admin.catalog.fallback">Missing translations appear in English.</T>
        </p>}
        {!visible.length && <p role="status" className="text-sm"><T id="admin.catalog.empty">No matching cards.</T></p>}
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(card => (
            <li key={card.id} className="flex min-w-0 items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
              <div className="min-w-0 break-words">
                {!!card.tags.length && <div className="font-semibold">{card.tags.join(' · ')}</div>}
                <div lang={card.names[language] ? language : 'en'}>{card.names[language] || card.name}</div>
              </div>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{card.code}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
