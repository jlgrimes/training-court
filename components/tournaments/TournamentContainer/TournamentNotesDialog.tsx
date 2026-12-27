'use client';

import { trackEvent } from '@/lib/analytics';
import { useEffect, useRef, useState } from 'react';
import { NotepadText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { createClient } from '@/utils/supabase/client';
import { TournamentGameConfig } from '../utils/tournament-game-config';

interface TournamentNotesDialogProps {
  tournamentId: string;
  tournamentName: string;
  tournamentNotes: string | null;
  config: TournamentGameConfig;
}

async function loadNotes(tournamentId: string, tableName: string): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from(tableName)
    .select('notes')
    .eq('id', tournamentId)
    .maybeSingle();
  if (error) throw error;
  return (data?.notes ?? '') as string;
}

async function saveNotes(tournamentId: string, notes: string, tableName: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from(tableName)
    .update({ notes })
    .eq('id', tournamentId);
  if (error) throw error;
}

export function TournamentNotesDialog({
  tournamentId,
  tournamentName,
  tournamentNotes,
  config,
}: TournamentNotesDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [text, setText] = useState<string>(tournamentNotes ?? '');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Tiny autosave: save after 1.2s of inactivity when open
  const autosaveTimer = useRef<number | null>(null);
  const draft = useRef<'clean' | 'pending' | 'saving' | 'failed'>('clean');
  const visit = useRef(0);

  // Autosave can write many times while someone types. Count one save per visit.
  const saveTracked = useRef(false);
  const trackSave = () => {
    if (saveTracked.current) return;
    saveTracked.current = true;
    trackEvent('tournament_notes_saved', { game: config.gameId });
  };

  // Always fetch the freshest notes when dialog opens
  useEffect(() => {
    if (!open) return;
    setSaving(false);
    saveTracked.current = false;
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const latest = await loadNotes(tournamentId, config.tournamentsTable);
        if (!alive) return;
        setText(latest);
      } catch (e: any) {
        toast({
          variant: 'destructive',
          title: 'Failed to load notes',
          description: e?.message ?? String(e),
        });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      visit.current++;
      draft.current = 'clean';
    };
  }, [open, tournamentId, toast]);

  const save = async (manual: boolean) => {
    const currentVisit = visit.current;
    if (autosaveTimer.current !== null) window.clearTimeout(autosaveTimer.current);
    const pending = draft.current === 'pending';
    draft.current = 'saving';
    setSaving(true);
    try {
      await saveNotes(tournamentId, text, config.tournamentsTable);
      if (visit.current !== currentVisit) return;
      trackSave();
      // Typing during the request queues a new draft. Leave it open for autosave.
      if (draft.current !== 'saving') return;
      draft.current = 'clean';
      if (manual) {
        toast({ title: 'Notes saved' });
        setOpen(false);
      }
    } catch (e: any) {
      if (visit.current !== currentVisit) return;
      if (draft.current === 'saving') {
        draft.current = manual && pending ? 'pending' : 'failed';
      }
      toast({
        variant: 'destructive',
        title: manual ? 'Save failed' : 'Autosave failed',
        description: e?.message ?? String(e),
      });
    } finally {
      if (visit.current === currentVisit) setSaving(false);
    }
  };

  useEffect(() => {
    if (!open || saving || draft.current !== 'pending') return;
    const timer = window.setTimeout(() => void save(false), 1200);
    autosaveTimer.current = timer;
    return () => window.clearTimeout(timer);
  }, [text, open, saving, tournamentId, toast]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="w-8 h-8" aria-label="Open notes">
          <NotepadText className="h-4 w-4" color="gray"/>
        </Button>
      </DialogTrigger>

      <DialogContent className="w-[min(92vw,720px)] sm:rounded-2xl">
        <DialogHeader className="pb-1">
          <DialogTitle>{tournamentName} Notes</DialogTitle>
        </DialogHeader>

        <div className="mt-2">
          <Textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              draft.current = 'pending';
            }}
            placeholder="Start typing… (Markdown is supported)"
            className="min-h-[55vh] resize-vertical"
            disabled={loading}
          />
         <div className="mt-2 text-xs text-muted-foreground h-4">
          {loading
            ? 'Loading…'
            : draft.current !== 'clean'
            ? 'Unsaved changes'
            : 'All changes saved'}
        </div>
        </div>

        <DialogFooter className="mt-2">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={saving}>
              Close
            </Button>
          </DialogClose>
          <Button onClick={() => void save(true)} disabled={saving || loading}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
