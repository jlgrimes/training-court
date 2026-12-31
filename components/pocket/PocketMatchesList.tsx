'use client';

import { HistoryLoadError } from '@/components/HistoryLoadError';

import { usePocketGames } from '@/hooks/pocket/usePocketGames';
import { Card } from '../ui/card';
import { Sprite } from '../archetype/sprites/Sprite';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCallback, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useToast } from '../ui/use-toast';
import { useSWRConfig } from 'swr';
import { formatDistanceToNowStrict } from 'date-fns';
import type { PocketGame } from '@/lib/server/home-data';
import { T, useGT } from 'gt-react';
import { Button } from '@/components/ui/button';

interface PocketMatchesListProps {
  userId: string | undefined;
  limit?: number | undefined;
  /** Optional pre-fetched games - if provided, skips SWR fetch */
  initialGames?: PocketGame[];
}

export const PocketMatchesList = ({
  userId,
  limit,
  initialGames,
}: PocketMatchesListProps) => {
  const { toast } = useToast();
  const gt = useGT();
  const { mutate } = useSWRConfig();
  const [visibleLimit, setVisibleLimit] = useState(limit ?? 50);
  const queryLimit = limit ?? visibleLimit + 1;
  // Only fetch via SWR if no initial games provided
  const { data: swrGames, error, mutate: retry } = usePocketGames(initialGames ? undefined : userId, queryLimit);

  const games = initialGames ?? swrGames;
  const hasMore = !limit && (games?.length ?? 0) > visibleLimit;
  const visibleGames = limit ? games?.slice(0, limit) : games?.slice(0, visibleLimit);

  const handleDeletePocketGame = useCallback(
    async (gameId: number) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('pocket_games')
        .delete()
        .eq('id', gameId)
        .select();

      if (error) {
        toast({
          variant: 'destructive',
          title: gt('Uh oh! Something went wrong.', { $id: 'common.errorTitle' }),
          description: error.message,
        });
      } else {
        await mutate(
          (key) => Array.isArray(key) && key[0] === 'pocket-games' && key[1] === userId
        );
      }
    },
    [userId, toast, mutate]
  );

  if (error) return <HistoryLoadError retry={retry} />;

  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead><T id="common.date">Date</T></TableHead>
          <TableHead className='pl-4'><T id="pocket.matches.myDeck">My deck</T></TableHead>
          <TableHead className='w-[40px] text-center'><T id="common.result">Result</T></TableHead>
          <TableHead className='pl-3 text-right'><T id="common.opponent">Opponent</T></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {visibleGames?.map((game, idx) => (
          <TableRow key={`pocket-game-${idx}`} result={game.result} className={cn(
              'font-bold',
              game.result === 'W' && 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200 dark:bg-emerald-900 dark:text-emerald-300',
              game.result === 'T' && 'bg-yellow-100 text-yellow-600 hover:bg-yellow-200 dark:bg-yellow-900 dark:text-yellow-300',
              game.result === 'L' && 'bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900 dark:text-red-300',
            )}>
            <TableCell className='text-muted-foreground'>
              {formatDistanceToNowStrict(game.created_at, {
                addSuffix: true,
              })}
            </TableCell>
            <TableCell>
              <Sprite name={game.deck} shouldFill />
            </TableCell>
            <TableCell
              className={cn(
                'w-[40px] font-bold text-center',
                game.result === 'W' && 'text-emerald-600',
                game.result === 'L' && 'text-red-600'
              )}
            >
              {game.result}
            </TableCell>
            <TableCell className='flex justify-end'>
              <Sprite name={game.opp_deck} shouldFill />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    {hasMore && (
      <div className="flex justify-center pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setVisibleLimit((current) => current + 50)}
        >
          <T id="common.loadMore">Load more</T>
        </Button>
      </div>
    )}
    </>
  );
};
