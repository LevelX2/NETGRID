import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function validateRunnerLicenseRdDeckPressureQuote(action: LegalAction) {
  const q = action.runnerLicenseRdDeckPressureQuote;
  if (!q) return;
  if (
    !planningCardByDefinitionId(q.sourceDefinitionId)?.engine
      .runnerRdTopTrashAfterSuccess ||
    q.corpDeckCountBefore !== 1 ||
    action.side !== "runner" ||
    action.actionId !== q.actionId ||
    action.expiresAtStateVersion !== q.stateVersion ||
    (q.kind === "mill"
      ? action.type !== "trigger_ability" ||
        action.payload?.runnerAbility !== "license_trash_rd_top"
      : q.kind !== "install" || action.type !== "install_card")
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the visible last-card R&D pressure to the current legal license action.",
    });
  const {
    actionId,
    stateVersion,
    sourceDefinitionId,
    corpDeckCountBefore,
    kind,
  } = q;
  return {
    actionId,
    stateVersion,
    sourceDefinitionId,
    corpDeckCountBefore,
    kind,
  };
}

export function currentRunnerLicenseRdDeckPressure(
  input: AiDecisionInput,
  action: LegalAction | undefined,
) {
  if (
    !action ||
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.opponent.deckCount !== 1 ||
    input.playerView.run ||
    input.playerView.pendingChoice
  )
    return;
  const q = validateRunnerLicenseRdDeckPressureQuote(action);
  if (!q) return;
  const cards =
    q.kind === "install"
      ? input.playerView.own.gripOrHq
      : (input.playerView.own.rig ?? []);
  return cards.some(
    (c) =>
      c.instanceId === action.source && c.definitionId === q.sourceDefinitionId,
  )
    ? q
    : undefined;
}
