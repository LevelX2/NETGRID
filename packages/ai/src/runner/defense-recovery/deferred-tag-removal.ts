import { validateRunnerTagClearInstallationQuote } from "../../actions/runner-tag-clear-installation-facts";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentRunnerDrawTaxQuote } from "../../actions/runner-draw-tax-quote";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

/** Prepare a later same-card response without projecting tag removal across the draw barrier. */
export function currentDeferredTagRemovalPreparation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const installedQuote = validateRunnerTagClearInstallationQuote(action);
  if (
    installedQuote &&
    actionMatchesCurrentDecision(input, action) &&
    input.side === "runner" &&
    !input.playerView.pendingChoice &&
    !input.playerView.run &&
    installedQuote.removableTags === input.playerView.own.tags &&
    installedQuote.totalClickCost <= input.playerView.own.clicks &&
    installedQuote.totalCreditCost <= input.playerView.own.credits &&
    input.playerView.own.gripOrHq.some(
      (c) =>
        c.instanceId === action.source &&
        c.definitionId === installedQuote.sourceDefinitionId,
    )
  )
    return {
      actionId: action.actionId,
      stateVersion: installedQuote.stateVersion,
      removableTags: installedQuote.removableTags,
    };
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
