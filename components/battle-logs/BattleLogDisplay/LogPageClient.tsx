'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useRecoilValue } from 'recoil';
import useSWR from 'swr';
import { formatDistanceToNowStrict } from 'date-fns';
import { userAtom, authLoadingAtom, userDataAtom } from '@/app/recoil/atoms/user';
import { createClient } from '@/utils/supabase/client';
import { Database } from '@/database.types';
import { Sprite } from '@/components/archetype/sprites/Sprite';
import { BattleLogCarousel } from './BattleLogCarousel';
import { Notes } from '@/components/battle-logs/Notes/Notes';
import { parseStoredBattleLog } from '@/components/battle-logs/utils/battle-log.utils';
import { BattleLogReplayViewer } from '@/components/battle-logs/Replay/BattleLogReplayViewer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { T, useGT } from 'gt-react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { BattleLogDeleteButton } from './BattleLogEdit/BattleLogDeleteButton';
import { HISTORICAL_SWR_OPTIONS } from '@/lib/swr-options';
import { isReplaySupported } from '@/lib/i18n/battle-log';

type LogRow = Database['public']['Tables']['logs']['Row'];

interface LogPageClientProps {
  logId: string;
  /** When true, unauthenticated visitors are sent to /login (legacy /logs/[id] behavior) */
  requireAuth?: boolean;
  initialLog?: LogRow | null;
}

/**
 * Client-side body shared by the battle log share pages. The page files keep
 * a server-side generateMetadata for link previews; everything else loads here.
 */
export function LogPageClient({ logId, requireAuth = false, initialLog }: LogPageClientProps) {
  const user = useRecoilValue(userAtom);
  const authLoading = useRecoilValue(authLoadingAtom);
  const userData = useRecoilValue(userDataAtom);
  const router = useRouter();
  const gt = useGT();
  const { toast } = useToast();

  const { data: logData, isLoading } = useSWR(
    ['log', logId],
    async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('logs')
        .select()
        .eq('id', logId)
        .returns<LogRow[]>()
        .maybeSingle();
      return data ?? null;
    },
    initialLog !== undefined
      ? { ...HISTORICAL_SWR_OPTIONS, fallbackData: initialLog, revalidateOnMount: false }
      : HISTORICAL_SWR_OPTIONS
  );

  const battleLog = useMemo(() => logData
    ? parseStoredBattleLog(logData, userData?.live_screen_name ?? null)
    : null, [logData, userData?.live_screen_name]);

  useEffect(() => {
    if (requireAuth && !authLoading && !user) {
      router.push('/login');
    }
  }, [requireAuth, authLoading, user, router]);

  useEffect(() => {
    if (!isLoading && logData === null) {
      router.push('/');
    }
  }, [isLoading, logData, router]);

  if (requireAuth && (authLoading || !user)) return null;
  if (isLoading || !logData || !battleLog) return null;

  const copyOriginalLog = async () => {
    try {
      await navigator.clipboard.writeText(logData.log);
      toast({ title: gt('Original log copied.', { $id: 'battleLogs.copy.success' }) });
    } catch {
      toast({
        variant: 'destructive',
        title: gt('Could not copy the original log.', { $id: 'battleLogs.copy.error' }),
      });
    }
  };

  return (
    <div className="flex-1 flex min-w-0 flex-col w-full max-w-6xl gap-2">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center justify-evenly gap-3 w-full">
            <div className="flex min-w-0 items-center gap-2">
              <Sprite name={logData.archetype} />
              <h2 className="truncate text-sm font-semibold">{battleLog.players[0].name}</h2>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <Sprite name={logData.opp_archetype ? logData.opp_archetype : battleLog.players[1].deck} />
              <h2 className="truncate text-sm font-semibold">{battleLog.players[1].name}</h2>
            </div>
          </div>
          <h3 className="text-[11px] text-muted-foreground">
            {formatDistanceToNowStrict(battleLog.date)} ago
          </h3>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={copyOriginalLog}>
            <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
            <T id="battleLogs.copy.action">Copy original log</T>
          </Button>
          {user?.id === logData.user && (
            <BattleLogDeleteButton logId={logData.id} userId={user.id} />
          )}
        </div>
        {user && (user.id === logData.user) && (
          <Notes logId={logData.id} serverLoadedNotes={logData.notes} />
        )}
        <div className="min-w-0">
          {/* The replay only understands English logs; open other languages on the Log tab
              instead of an empty board. */}
          <Tabs defaultValue={isReplaySupported(battleLog.language) ? 'replay' : 'log'} className="w-full">
            <TabsList>
              <TabsTrigger value="replay">
                <T id="battleLogs.replay.title">Replay (Beta)</T>
              </TabsTrigger>
              <TabsTrigger value="log">
                <T id="battleLogs.replay.logView">Log</T>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="replay">
              <BattleLogReplayViewer
                battleLog={battleLog}
                perspectivePlayerName={battleLog.players[0].name}
              />
            </TabsContent>
            <TabsContent value="log">
              <BattleLogCarousel battleLog={battleLog} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
