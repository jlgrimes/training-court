'use client';

import { useState } from 'react';
import { T, useGT } from 'gt-react';
import { TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { createClient } from '@/utils/supabase/client';

interface BattleLogDeleteButtonProps {
  logId: string;
  userId: string;
  iconOnly?: boolean;
}

export function BattleLogDeleteButton({ logId, userId, iconOnly }: BattleLogDeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();
  const gt = useGT();
  const label = gt('Delete match', { $id: 'battleLogs.delete.action' });

  const deleteMatch = async () => {
    if (isDeleting) return;
    setIsDeleting(true);

    try {
      const { data, error } = await createClient()
        .from('logs')
        .delete()
        .eq('id', logId)
        .eq('user', userId)
        .select('id')
        .maybeSingle();

      if (error || !data) {
        throw error ?? new Error('No match was deleted');
      }

      // Reload the list so all its cached pages and account stats use the new data.
      window.location.replace('/ptcg/logs');
    } catch {
      setIsDeleting(false);
      toast({
        variant: 'destructive',
        title: gt('Could not delete the match.', { $id: 'battleLogs.delete.error' }),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!isDeleting) setOpen(nextOpen);
    }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={iconOnly ? 'ghost' : 'outline'}
          size={iconOnly ? 'icon' : 'sm'}
          className={iconOnly ? 'absolute right-0' : undefined}
          aria-label={iconOnly ? label : undefined}
          title={iconOnly ? label : undefined}
        >
          <TrashIcon className="h-4 w-4" aria-hidden="true" />
          {!iconOnly && <span className="ml-2">{label}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent aria-busy={isDeleting}>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            <T id="battleLogs.delete.description">This will permanently delete this match and its notes from your account.</T>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isDeleting}>
              <T id="common.cancel">Cancel</T>
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={deleteMatch} disabled={isDeleting}>
            {label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
