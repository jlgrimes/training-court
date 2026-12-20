'use client';

import { useState } from 'react';
import { T } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/utils/supabase/client';
import { CardPicker, Preview, title } from './CardPicker';
import { today, type Choices } from './data';

type Props = {
  choices: Choices;
  ensureCatalog: () => Promise<Choices>;
  saved: () => void;
  cancel?: () => void;
};

export function NewTournament({ choices, ensureCatalog, saved, cancel }: Props) {
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [legend, setLegend] = useState<string[]>([]);
  const [fields, setFields] = useState<string[]>([]);
  const [kind, setKind] = useState<'legend' | 'battlefield'>('legend');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const selected = [...legend, ...fields].map(k => choices.cards.find(c => c.id === k)!);
  const needsAdmin = !choices.admin && !Object.keys(choices.archetypes).length;
  const ready = !needsAdmin && !!name.trim() && !!date && !!legend.length;
  async function save() {
    if (busy || !ready) return;
    setBusy(true);
    setError(false);
    try {
      const { archetypes } = await ensureCatalog();
      if (!archetypes[legend[0]]) throw Error('missing_legend');
      const { error } = await createClient().from('riftbound_tournaments').insert({
        id, name: name.trim(), date_from: date, date_to: date, archetype_id: archetypes[legend[0]],
        battlefield_1_id: fields[0] ?? null, battlefield_2_id: fields[1] ?? null, battlefield_3_id: fields[2] ?? null,
      });
      if (error && error.code !== '23505') throw error;
      saved();
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return <section className="space-y-4 rounded-xl border bg-card p-3 sm:p-5">
    <h2 className="font-semibold"><T id="rift.new">New tournament</T></h2>
    <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
      <label className="min-w-0 space-y-1 text-sm">
        <span><T id="rift.name">Tournament name</T></span>
        <Input required value={name} maxLength={160} onChange={e => setName(e.target.value)} />
      </label>
      <label className="min-w-0 space-y-1 text-sm">
        <span><T id="common.date">Date</T></span>
        <Input type="date" required value={date} onChange={e => setDate(e.target.value)} />
      </label>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant={kind === 'legend' ? 'default' : 'outline'} aria-pressed={kind === 'legend'}
        onClick={() => setKind('legend')}><T id="rift.legend">Your Legend</T> · {legend.length}/1</Button>
      <Button size="sm" variant={kind === 'battlefield' ? 'default' : 'outline'} aria-pressed={kind === 'battlefield'}
        onClick={() => setKind('battlefield')}><T id="rift.fields">Battlefields</T> · {fields.length}/3</Button>
    </div>
    {selected.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/60 p-2">
      {selected.map(c => <div key={c.id} className="flex items-center gap-2">
        <Preview small card={c} />
        <button className="max-w-32 text-left text-xs hover:underline" onClick={() =>
          c.type === 'legend' ? setLegend([]) : setFields(fields.filter(f => f !== c.id))}>
          <span className="sr-only"><T id="admin.rift.remove">Remove</T> </span>{title(c)} ×
        </button>
      </div>)}
    </div>}
    <CardPicker key={kind} cards={choices.cards} kind={kind} limit={kind === 'legend' ? 1 : 3}
      selected={kind === 'legend' ? legend : fields} onChange={kind === 'legend' ? setLegend : setFields} />
    {needsAdmin && <p role="status"><T id="rift.pending">An admin needs to save the first tournament to import the cards.</T></p>}
    {error && <p role="alert" className="text-sm text-destructive"><T id="rift.error">Could not save. Please try again.</T></p>}
    <div className="flex flex-wrap justify-end gap-2">
      {cancel && <Button variant="outline" disabled={busy} onClick={cancel}><T id="common.cancel">Cancel</T></Button>}
      <Button onClick={save} disabled={!ready || busy}>
        {busy ? <T id="admin.rift.loading">Loading…</T> : <T id="rift.save">Save tournament</T>}
      </Button>
    </div>
  </section>;
}
