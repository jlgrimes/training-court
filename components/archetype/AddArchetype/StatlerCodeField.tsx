'use client';

import React, { useState } from 'react';
import { useGT } from 'gt-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { fetchStatlerList, StatlerError, StatlerListResult } from '@/lib/statler';

export interface StatlerCodeFieldProps {
  /** Called with the validated list only after the Statler API confirmed it. */
  onResolved: (result: StatlerListResult) => void;
  /** Code currently linked to the deck, if any. */
  linkedCode?: string | null;
}

export const StatlerCodeField = ({ onResolved, linkedCode }: StatlerCodeFieldProps) => {
  const gt = useGT();
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async () => {
    if (loading) return;
    setError(null);
    setSuccess(null);

    if (!value.trim()) {
      setError(gt('Enter a Statler deck code or link', { $id: 'tournaments.deck.statler.empty' }));
      return;
    }

    setLoading(true);
    try {
      const result = await fetchStatlerList(value);
      onResolved(result);
      setValue('');
      setSuccess(`${gt('Loaded from Statler:', { $id: 'tournaments.deck.statler.loaded' })} ${result.archetypeName}`);
    } catch (e) {
      const kind = e instanceof StatlerError ? e.kind : 'network';
      if (kind === 'network' || kind === 'invalid_response') {
        setError(gt("Couldn't reach Statler. Please try again.", { $id: 'tournaments.deck.statler.networkError' }));
      } else {
        setError(gt('Deck list not found, check the code', { $id: 'tournaments.deck.statler.notFound' }));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Input
          value={value}
          disabled={loading}
          aria-label={gt('Statler deck code or link', { $id: 'tournaments.deck.statler.label' })}
          aria-invalid={error ? true : undefined}
          placeholder={gt('Statler code or link (e.g. pult-5vq)', { $id: 'tournaments.deck.statler.placeholder' })}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
            setSuccess(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button type="button" variant="secondary" disabled={loading} onClick={submit}>
          {loading
            ? gt('Checking...', { $id: 'tournaments.deck.statler.checking' })
            : gt('Submit', { $id: 'tournaments.deck.statler.submit' })}
        </Button>
      </div>
      {error && <p role="alert" className="my-0 text-sm text-destructive">{error}</p>}
      {!error && success && <p role="status" className="my-0 text-sm text-muted-foreground">{success}</p>}
      {!error && !success && linkedCode && (
        <p className="my-0 text-sm text-muted-foreground">
          {gt('Linked to Statler list', { $id: 'tournaments.deck.statler.linked' })}{' '}
          <a
            className="underline"
            href={`https://statler.gg/lists/${encodeURIComponent(linkedCode)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {linkedCode}
          </a>
        </p>
      )}
    </div>
  );
};
