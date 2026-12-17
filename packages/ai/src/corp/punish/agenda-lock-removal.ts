import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

export function removingAgendaLockWouldGiveRunnerVictory(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  targetId?: string,
): boolean {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    !action ||
    !view.runnerAgendaWinBlocked ||
    view.opponent.agendaPoints < view.agendaPointsToWin
  )
    return false;
  const id =
    targetId ??
    (typeof action.payload?.cardId === "string" &&
    action.type === "trash_resource"
      ? action.payload.cardId
      : undefined);
  const target = id
    ? view.opponent.rig?.find((card) => card.instanceId === id)
    : undefined;
  return (
    !!target?.known &&
    target.definitionId !== undefined &&
    planningCardByDefinitionId(target.definitionId)?.engine
      .runnerAgendaScoreLicense !== undefined
  );
}
