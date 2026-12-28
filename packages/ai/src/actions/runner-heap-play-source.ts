import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

/** Resolve the visible source of an Engine-authorized play from the heap. */
export function currentRunnerHeapPlaySource(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const grantId = action.payload?.runnerHeapTopPlayGrantSourceId;
  const definitionId = action.payload?.runnerHeapTopPlayGrantDefinitionId;
  if (
    typeof grantId !== "string" ||
    typeof definitionId !== "number" ||
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "play_event" ||
    action.payload?.cardId !== action.source
  )
    return;
  const top = input.playerView.own.heapOrArchives.at(-1);
  if (
    !top?.known ||
    !top.faceup ||
    top.instanceId !== action.source ||
    top.owner !== "runner" ||
    top.controller !== "runner"
  )
    return;
  const grant = input.playerView.own.rig?.find(
    (card) =>
      card.instanceId === grantId &&
      card.definitionId === definitionId &&
      card.known &&
      card.faceup &&
      !card.maintenance &&
      card.controller === "runner",
  );
  if (
    grant?.definitionId !== undefined &&
    planningCardByDefinitionId(grant.definitionId)?.engine.runnerPlayTopOfHeap
      ?.kind === "play_top_as_from_grip_exile_prep"
  )
    return top;
}
