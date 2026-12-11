import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { engineQuoteContractFailure } from "./engine-quote-contract-failure";
import {
  planningCardByDefinitionId,
  canonicalCapabilityId,
} from "@netgrid/cards/planning";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";

export function validateRunnerInstalledCardCostQuote(action: LegalAction) {
  const q = action.runnerInstalledCardCostQuote;
  const targets = action.costs.flatMap((c) =>
    c.trashInstalledCardId ? [c.trashInstalledCardId] : [],
  );
  if (
    !q &&
    !(
      action.type === "play_event" &&
      action.side === "runner" &&
      targets.length
    )
  )
    return;
  const fail = (): never => {
    throw engineQuoteContractFailure(
      action,
      "Bind the installed-card play cost, source, target and before/after boards to the current native offer.",
    );
  };
  if (!q) return fail();
  const keys = [
    "schemaVersion",
    "actionId",
    "stateVersion",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "targetCardInstanceId",
    "targetDefinitionId",
    "assumption",
    "complete",
    ...(q.complete ? ["normalCreditsSpent", "before", "after"] : ["reason"]),
  ];
  if (Object.keys(q).some((k) => !keys.includes(k))) return fail();
  const ability = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.abilities?.find(
    (a) =>
      a.kind === "on_play" &&
      a.capabilityKey === action.payload?.cardImplementationAbilityKey,
  );
  if (
    q.schemaVersion !== 1 ||
    q.actionId !== action.actionId ||
    action.side !== "runner" ||
    action.type !== "play_event" ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    q.targetCardInstanceId !== action.payload?.onPlayTrashCardId ||
    targets.length !== 1 ||
    targets[0] !== q.targetCardInstanceId ||
    !ability ||
    ability.kind !== "on_play" ||
    ability.costs === "printed" ||
    ability.costs.additionalInstalledCardTrash?.cardType !== "hardware" ||
    ability.costs.additionalInstalledCardTrash.amount !== 1 ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(q.sourceDefinitionId, ability.capabilityKey) ||
    q.assumption !== "after_printed_and_installed_card_costs_before_effects"
  )
    return fail();
  if (q.complete === false) {
    if (
      !["payment_support_required", "unresolved_cost"].includes(q.reason) ||
      "after" in q ||
      "before" in q ||
      "normalCreditsSpent" in q
    )
      return fail();
  } else if (
    q.complete !== true ||
    !Number.isSafeInteger(q.normalCreditsSpent) ||
    q.normalCreditsSpent < 0 ||
    !validRunnerRunContinuationBoard(q.before, q.stateVersion) ||
    !validRunnerRunContinuationBoard(q.after, q.stateVersion) ||
    q.after.own.rig?.some((c) => c.instanceId === q.targetCardInstanceId) ||
    !q.before.own.rig?.some(
      (c) =>
        c.instanceId === q.targetCardInstanceId &&
        c.definitionId === q.targetDefinitionId,
    ) ||
    q.before.own.credits - q.after.own.credits !== q.normalCreditsSpent
  )
    return fail();
  return q;
}

export function currentRunnerInstalledCardCostQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerInstalledCardCostQuote(action);
  if (!q) return;
  if (
    input.side !== "runner" ||
    input.playerView.stateVersion !== q.stateVersion ||
    !input.playerView.own.gripOrHq.some(
      (c) =>
        c.instanceId === action.source &&
        c.definitionId === q.sourceDefinitionId,
    ) ||
    !input.playerView.own.rig?.some(
      (c) =>
        c.instanceId === q.targetCardInstanceId &&
        c.definitionId === q.targetDefinitionId,
    )
  )
    throw engineQuoteContractFailure(
      action,
      "Rebind the installed-card play cost to the current source, target and state version.",
    );
  return q;
}
