'use client';

import { HistoryLoadError } from '@/components/HistoryLoadError';

import { useCallback, useEffect, useMemo } from "react";
import { useOwnedLogWriter } from '@/hooks/logs/useOwnedLogWriter';
import { useSWRConfig } from "swr";
import { Header } from "@/components/ui/header";
import { AddBattleLogInput } from "../BattleLogInput/AddBattleLogInput";
import { BattleLogsByDayPreview } from "./BattleLogsByDayPreview";
import { battleLogListRecordToPreview } from "../utils/battle-log.utils";
import { TranslatedText } from "@/components/general-translation/TranslatedText";
import { useRecoilValue } from "recoil";
import { userDataAtom } from "@/app/recoil/atoms/user";
import { usePaginatedLiveLogs } from "@/hooks/logs/usePaginatedLiveLogs";
import { battleLogsAtom, BattleLogListRecord } from "@/app/recoil/atoms/battle-logs";
import { isBattleLogCacheKeyForUser, isPrimaryBattleLogCacheKeyForUser } from "@/lib/swr-options";

interface BattleLogsHomePreviewProps {
  userId: string;
}

/**
 * Self-contained client widget for battle logs - can be placed on any page.
 */
export function BattleLogsHomePreview({ userId }: BattleLogsHomePreviewProps) {
  const profile = useRecoilValue(userDataAtom);
  const userData = profile?.id === userId ? profile : null;
  const { data: fetchedBattleLogs, error, mutate: retry } = usePaginatedLiveLogs(userId, 0, 50);
  const battleLogRows = useRecoilValue(battleLogsAtom);
  const setBattleLogs = useOwnedLogWriter(userId);
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (!fetchedBattleLogs) return;
    if (!fetchedBattleLogs.length) {
      setBattleLogs([]);
      return;
    }

    setBattleLogs((prev) => {
      const seen = new Set(prev.map((log) => log.id));
      const next = [...prev];
      let changed = false;

      for (const log of fetchedBattleLogs) {
        if (!seen.has(log.id)) {
          next.push(log);
          changed = true;
        }
      }

      return changed ? sortLogsByCreatedAt(next) : prev;
    });
  }, [fetchedBattleLogs, setBattleLogs]);

  const handleLogAdded = useCallback(
    (saved: BattleLogListRecord) => {
      setBattleLogs((prev) =>
        prev.some((log) => log.id === saved.id)
          ? prev
          : sortLogsByCreatedAt([saved, ...prev])
      );
      void (async () => {
        await mutate(
          (key) => isBattleLogCacheKeyForUser(key, userId),
          undefined,
          { revalidate: false }
        );
        await mutate((key) => isPrimaryBattleLogCacheKeyForUser(key, userId));
      })();
    },
    [mutate, setBattleLogs, userId]
  );

  const recentBattleLogs = useMemo(
    () => getRecentLogsByDistinctDays(
      battleLogRows.filter((log) => log.user === userId),
      4
    ),
    [battleLogRows, userId]
  );

  if (!userId) return null;

  const parsedLogs = recentBattleLogs.map((log) =>
    battleLogListRecordToPreview(log, userData?.live_screen_name)
  );

  return (
    <div className="flex flex-col gap-4">
      <Header><TranslatedText id="battleLogs.header">PTCG Logs</TranslatedText></Header>
      <div className="flex flex-col gap-4">
        {error && <HistoryLoadError retry={retry} />}
        {userData?.live_screen_name && parsedLogs.length > 0 && (
          <BattleLogsByDayPreview
            userData={userData}
            battleLogs={parsedLogs}
          />
        )}
        <AddBattleLogInput userData={userData ?? null} onLogAdded={handleLogAdded} />
      </div>
    </div>
  );
}

function sortLogsByCreatedAt<T extends BattleLogListRecord>(logs: T[]) {
  return [...logs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

function getRecentLogsByDistinctDays(logs: BattleLogListRecord[], daysToShow: number) {
  const sorted = sortLogsByCreatedAt(logs);
  const selectedDays = new Set<string>();

  return sorted.filter((log) => {
    const day = new Date(log.created_at).toDateString();
    if (!selectedDays.has(day) && selectedDays.size >= daysToShow) {
      return false;
    }

    selectedDays.add(day);
    return true;
  });
}
