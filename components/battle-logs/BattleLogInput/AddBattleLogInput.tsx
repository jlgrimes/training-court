'use client';

import { trackEvent } from '@/lib/analytics';
import { useSetRecoilState } from 'recoil';
import { userDataAtom } from '@/app/recoil/atoms/user';
import { samePtcglUsername } from '@/lib/ptcgl-username';
import { track } from '@vercel/analytics';
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Database } from "@/database.types";
import { createClient } from "@/utils/supabase/client";
import { parseBattleLog } from "../utils/battle-log.utils";
import { getBattleLogMetadataFromLog } from './BattleLogInput.utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AddArchetype } from '@/components/archetype/AddArchetype/AddArchetype';
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { defaultLogFormat, LogFormats, logFormats } from '@/components/tournaments/Format/tournament-format.types';
import Cookies from 'js-cookie';
import { useArchetypeLock } from './useArchetypeLock';
import { ClipboardPaste, Lock, Unlock, X } from 'lucide-react';
import type { BattleLogListRecord } from '@/app/recoil/atoms/battle-logs';
import { BATTLE_LOG_LIST_COLUMNS } from '../utils/battle-log.server.utils';
import { DecklistSelect } from '@/components/ptcg/deckbuilder/DecklistSelect';
import { T, useGT } from 'gt-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface AddBattleLogInputProps {
  userData: Database['public']['Tables']['user data']['Row'] | null;
  /** Callback when a log is successfully added */
  onLogAdded?: (log: BattleLogListRecord) => void;
}

export const AddBattleLogInput = (props: AddBattleLogInputProps) => {
  const [log, setLog] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  // Same rule as the mobile app: the current format unless you last picked Expanded.
  const [format, setFormat] = useState<LogFormats>(() => defaultLogFormat(Cookies.get("format")));
  const [parsedLogDetails, setParsedLogDetails] = useState<{
    archetype: string | null;
    opp_archetype: string | null;
    turn_order: string | null;
    result: string | null;
  } | null>(null);
  const { archetype, setArchetype, decklistId, setDecklistId, locked, toggle } = useArchetypeLock(props.userData?.id, parsedLogDetails);
  const [oppArchetype, setOppArchetype] = useState<string | undefined>();
  const setUserData = useSetRecoilState(userDataAtom);
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState('');
  const [needsSelection, setNeedsSelection] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const username = props.userData?.live_screen_name;
  const [lastSavedUsername, setLastSavedUsername] = useState<string>();
  useEffect(() => { setLastSavedUsername(undefined); }, [username, props.userData?.id]);

  const reviewLog = (text: string) => {
    trackEvent('log_import_opened');
    let parsed;
    try {
      parsed = parseBattleLog(text, '', '', '', '', null);
    } catch (error) {
      trackEvent('battle_log_parse_failed');
      throw error;
    }
    const names = parsed.players.map((player) => player.name);
    const match = names.find((name) => samePtcglUsername(name, lastSavedUsername ?? username)) ?? '';
    setPlayerNames(names);
    setSelectedPlayer(match);
    setNeedsSelection(!match);
    setParsedLogDetails(getBattleLogMetadataFromLog(parsed, match));
    setShowDialog(true);
  };

  const selectPlayer = (name: string) => {
    setSelectedPlayer(name);
    setParsedLogDetails(getBattleLogMetadataFromLog(parseBattleLog(log, '', '', '', '', null), name));
  };
  const { toast } = useToast();
  const gt = useGT();
  const lockLabel = locked
    ? gt("Unlock this deck", { $id: "battleLogs.input.unlock" })
    : gt("Lock this deck", { $id: "battleLogs.input.lock" });

  useEffect(() => {
    if (parsedLogDetails) {
      setOppArchetype(parsedLogDetails.opp_archetype ?? '');
    }
  }, [parsedLogDetails]);

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = event.clipboardData.getData('Text');
    event.preventDefault();
    setLog(pastedText);

    try {
      reviewLog(pastedText);
    } catch (error) {
      toast({
        variant: "destructive",
        title: gt("Your battle log was unable to be parsed.", { $id: "battleLogs.input.parseError" }),
        description: `${error}`
      });
    }
  };

  const handleClear = () => {
    setLog('');
    setParsedLogDetails(null);
    setShowDialog(false);
  };

  const handleAddButtonClick = async () => {
    if (isSaving || !selectedPlayer || !props.userData?.id) return;
    let parsedLog;
    try {
      parsedLog = parseBattleLog(log, '', '', '', '', null);
    } catch(error) {
      setLog('');
      return toast({
        variant: "destructive",
        title: gt("Your battle log was unable to be parsed.", { $id: "battleLogs.input.parseError" }),
        description: `${error}`
      })
    }

    const supabase = createClient();

    const { turn_order, result } = getBattleLogMetadataFromLog(parsedLog, selectedPlayer);
    if (!result || !turn_order) return;
    setIsSaving(true);
    let saved: BattleLogListRecord;
    try {
      const { data, error } = await supabase.from('logs').insert({
        user: props.userData.id,
        archetype: archetype ?? null,
        opp_archetype: oppArchetype ?? null,
        decklist_id: decklistId,
        log,
        turn_order,
        result,
        format,
      }).select(BATTLE_LOG_LIST_COLUMNS).single();
      if (error || !data) throw error ?? new Error('Import failed');
      saved = data;
    } catch (error) {
      trackEvent('battle_log_save_failed');
      toast({
        variant: "destructive",
        title: gt("Uh oh! Something went wrong.", { $id: "common.errorTitle" }),
        description: error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error),
      });
      setIsSaving(false);
      return;
    }

    if (locked) trackEvent('battle_log_imported', { locked: true });
    else trackEvent('battle_log_imported');

    const trimmedUsername = selectedPlayer.trim();
    let usernameSaved = false;
    try {
      const { data, error } = await supabase.from('user data')
        .update({ live_screen_name: trimmedUsername })
        .eq('id', props.userData.id)
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('Preferences update failed');
      usernameSaved = true;
      setLastSavedUsername(trimmedUsername);
      setUserData((current) => current && current.id === props.userData?.id
        ? { ...current, live_screen_name: trimmedUsername }
        : !current && props.userData ? { ...props.userData, live_screen_name: trimmedUsername } : current);
    } catch {
      toast({
        variant: "destructive",
        title: gt("Your log was saved, but your username couldn't be updated. Please update it in Preferences.", { $id: "battleLogs.input.usernameUpdateFailed" }),
      });
    }

    // The log is already saved even if updating Preferences failed. Close the review
    // so retrying the username update cannot insert the same log again.
    setIsSaving(false);
    setLog('');
    setParsedLogDetails(null);
    setShowDialog(false);
    props.onLogAdded?.(saved);
    track('Import battle log');
    if (usernameSaved) toast({ title: gt("Battle log successfully imported!", { $id: "battleLogs.input.importSuccess" }) });

    Cookies.set("format", format, { expires: 30 });
  };



  return (
    <div className="relative">
      <Textarea
        className="resize-none"
        disabled={!props.userData?.id}
        placeholder={gt("Paste PTCGL log here", { $id: "battleLogs.input.placeholder" })}
        value={log}
        onPaste={handlePaste}
        onChange={(e) => setLog(e.target.value)}
      />
      {!log &&
      <Button
      size="sm"
      disabled={!props.userData?.id}
      className="absolute top-2 right-2 z-10"
      onClick={async () => {
          let text: string;
          try {
            text = await navigator.clipboard.readText();
          } catch {
            // The browser refused (permission denied, or an in-app browser without clipboard access).
            return toast({
              variant: "destructive",
              title: gt("Couldn't read your clipboard", { $id: "battleLogs.input.clipboardBlocked" }),
              description: gt("Paste your battle log into the box instead.", { $id: "battleLogs.input.clipboardBlockedHint" }),
            });
          }

          try {
            if (!text) {
              return toast({
                variant: "destructive",
                title: gt("Clipboard is empty", { $id: "battleLogs.input.clipboardEmpty" }),
                description: gt("Please copy a battle log first.", { $id: "battleLogs.input.copyFirst" })
              });
            }

            setLog(text);
            reviewLog(text);
          } catch (error) {
            toast({
              variant: "destructive",
              title: gt("Failed to parse clipboard contents", { $id: "battleLogs.input.clipboardParseFailed" }),
              description: `${error}`,
            });
          }
        }}
        >
      <ClipboardPaste className="mr-2 h-4 w-4" />
        <T id="battleLogs.input.addLog">Add Log</T>
      </Button>
      }

      {log && (
        <Button
          size="sm"
          variant="outline"
          className="absolute top-2 right-2 z-10"
          onClick={handleClear}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
      
      <Dialog open={showDialog} onOpenChange={(open) => { if (!isSaving) setShowDialog(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle><T id="battleLogs.input.reviewTitle">Review Battle Log</T></DialogTitle>
            <DialogDescription>
              <T id="battleLogs.input.reviewDescription">Confirm to add this result to your logs.</T>
            </DialogDescription>
          </DialogHeader>
          {needsSelection && (
            <div className="space-y-2">
              <Label htmlFor="log-player"><T id="battleLogs.input.selectPlayer">Which player are you?</T></Label>
              <p className="text-sm text-muted-foreground"><T id="battleLogs.input.playerPreference">Your selected username will be saved to Preferences when you import this log.</T></p>
              <Select value={selectedPlayer} onValueChange={selectPlayer} disabled={isSaving}>
                <SelectTrigger id="log-player"><SelectValue placeholder={gt("Select your username", { $id: "battleLogs.input.selectPlayerPlaceholder" })} /></SelectTrigger>
                <SelectContent>{playerNames.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {(selectedPlayer && parsedLogDetails && (
            <>
              <div className="grid grid-cols-[auto_1fr] items-center gap-x-1 gap-y-4 [&>:last-child]:col-span-full">
                <TooltipProvider delayDuration={200} disableHoverableContent>
                  <Tooltip>
                    {/* The dialog can autofocus the lock. Keep focus without opening the tooltip. */}
                    <TooltipTrigger asChild onFocus={(event) => event.preventDefault()}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="col-start-2 row-start-1 -my-2 h-8 w-8 text-muted-foreground aria-pressed:text-foreground"
                        aria-label={lockLabel}
                        aria-pressed={locked}
                        disabled={isSaving || (!locked && !archetype.trim())}
                        onClick={toggle}
                      >
                        {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent align="start" collisionPadding={12} className="max-w-64">
                      {gt("Locking will keep the same sprites and deck list for future imports.", { $id: "battleLogs.input.lockHint" })}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <Label><T id="battleLogs.input.yourDeck">Your deck</T></Label>
                <AddArchetype archetype={archetype} setArchetype={setArchetype} />

              </div>
                {props.userData?.id && (
                  <>
                    <Label><T id="battleLogs.input.decklist">Decklist</T></Label>
                    <DecklistSelect
                      userId={props.userData.id}
                      value={decklistId}
                      noneLabel={gt("No decklist", { $id: "deckbuilder.noDecklist" })}
                      onChange={(decklist) => setDecklistId(decklist?.id ?? null)}
                    />
                  </>
                )}
                 
                <Label><T id="battleLogs.input.opponentsDeck">Opponent&apos;s Deck</T></Label>
                <AddArchetype archetype={oppArchetype} setArchetype={setOppArchetype} />

                <Label><T id="battleLogs.input.format">Format</T></Label>
                  <Select value={format} onValueChange={(value) => setFormat(value as LogFormats)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={gt("Select format", { $id: "common.selectFormat" })} />
                  </SelectTrigger>
                  <SelectContent>
                    {logFormats.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>


              <div className={`w-full rounded-md px-4 py-3 text-sm font-semibold ${
                parsedLogDetails.result === 'W'
                  ? 'bg-emerald-100 text-black dark:bg-emerald-900 dark:text-white'
                  : 'bg-red-100 text-black dark:bg-red-900 dark:text-white'
              }`}>
                <T id="battleLogs.input.result">Result:</T> {parsedLogDetails.result}
              </div>
            </>
            )
          )}
          <DialogFooter className="mt-4">
            <Button disabled={isSaving} variant="secondary" onClick={() => setShowDialog(false)}><T id="common.close">Close</T></Button>
            <Button disabled={isSaving || !selectedPlayer || !parsedLogDetails?.result} onClick={handleAddButtonClick}><T id="common.confirm">Confirm</T></Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
