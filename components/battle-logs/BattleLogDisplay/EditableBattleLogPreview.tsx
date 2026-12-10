import { BattleLogPreview, BattleLogPreviewProps } from "./BattleLogPreview";
import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { BattleLogDeleteButton } from "./BattleLogEdit/BattleLogDeleteButton";
import { BattleLogEditButton } from "./BattleLogEdit/BattleLogEditButton";

interface EditableBattleLogPreviewProps extends BattleLogPreviewProps {
  isEditing: boolean;
  userId: string;
}

export const EditableBattleLogPreview = (props: EditableBattleLogPreviewProps) => {
  const userIsNotInTheBattleLog = useMemo(() => {
    return (props.currentUserScreenName?.toLowerCase() !== props.battleLog.players[0].name.toLowerCase()) && (props.currentUserScreenName?.toLowerCase() !== props.battleLog.players[1].name.toLowerCase());
  }, [props.battleLog.players[0].name, props.battleLog.players[1].name, props.currentUserScreenName])


  return (
    <div className="relative flex items-center gap-2">
      <div className={cn(
        props.isEditing ? 'w-5/6' : 'w-full',
        'transition-all ease-out'
      )}>
        <BattleLogPreview battleLog={props.battleLog} currentUserScreenName={props.currentUserScreenName} />
      </div>
      <BattleLogEditButton isEditing={props.isEditing} log={props.battleLog} userId={props.userId} currentPlayer={(props.battleLog.players[0].name.toLowerCase() === props.currentUserScreenName?.toLowerCase()) ? props.battleLog.players[0] : props.battleLog.players[1]}
        shouldDisable={userIsNotInTheBattleLog} />
      {props.isEditing && (
        <BattleLogDeleteButton logId={props.battleLog.id} userId={props.userId} iconOnly />
      )}
    </div>
  )
}
