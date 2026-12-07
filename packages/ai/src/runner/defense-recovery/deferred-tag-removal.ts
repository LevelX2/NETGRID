import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentRunnerDrawTaxQuote } from "../../actions/runner-draw-tax-quote";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

/** Prepare a later same-card response without projecting tag removal across the draw barrier. */
export function currentDeferredTagRemovalPreparation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = currentRunnerDrawTaxQuote(input, action);
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    !actionMatchesCurrentDecision(input, action) ||
    !q?.complete ||
    !q.deferredTagRemoval ||
    input.playerView.own.tags <= 0 ||
    q.projectedTagsAdded !== 0
  )
    return;
  return {
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    removableTags: Math.min(
      input.playerView.own.tags,
      q.deferredTagRemoval.amount,
    ),
  };
}
