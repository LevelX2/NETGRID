import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
export function validateRunnerActivatedDrawQuote(action: LegalAction) {
  const q = action.runnerActivatedDrawQuote;
  if (q === undefined) return;
  const card =
    q && Number.isSafeInteger(q.sourceDefinitionId)
      ? planningCardByDefinitionId(q.sourceDefinitionId)
      : undefined;
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        q.sourceAbilityId,
  );
  if (
    !q ||
    q.schemaVersion !== 1 ||
    q.context !== "after_activation_costs_before_draw" ||
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    q.sourceAbilityId !== action.abilityRef?.sourceAbilityId ||
    q.sourceCardInstanceId !== action.abilityRef?.sourceCardInstanceId ||
    !integer(q.handLimitBefore) ||
    !integer(q.handLimitAfterCosts) ||
    !q.cost ||
    !integer(q.cost.clicks) ||
    !integer(q.cost.credits) ||
    !ability ||
    ability.kind !== "activated" ||
    ability.effects.length === 0 ||
    !ability.effects.every(
      (e) =>
        e.kind === "draw_cards" &&
        (e.recipient === "runner" || e.recipient === "controller"),
    ) ||
    !ability.costs.every((c) =>
      ["action", "credit", "enter_maintenance"].includes(c.kind),
    ) ||
    ability.costs
      .filter((c) => c.kind === "action")
      .reduce((n, c) => n + c.amount, 0) !== q.cost.clicks ||
    ability.costs
      .filter((c) => c.kind === "credit")
      .reduce((n, c) => n + c.amount, 0) !== q.cost.credits ||
    (ability.costs.some((c) => c.kind === "enter_maintenance")
      ? q.cost.maintenanceSourceCardId !== action.source
      : q.cost.maintenanceSourceCardId !== undefined) ||
    action.costs.some(
      (c) =>
        Object.keys(c).some(
          (k) => !["clicks", "credits", "maintenanceSourceCardId"].includes(k),
        ) ||
        (c.maintenanceSourceCardId !== undefined &&
          c.maintenanceSourceCardId !== q.cost.maintenanceSourceCardId),
    ) ||
    actionClickCost(action) !== q.cost.clicks ||
    actionCreditCost(action) !== q.cost.credits ||
    action.costs.filter((c) => c.maintenanceSourceCardId !== undefined)
      .length !== (q.cost.maintenanceSourceCardId ? 1 : 0)
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind direct draw to its canonical ability, full current payment and post-cost hand capacity.",
    });
  return structuredClone(q);
}
export function currentRunnerActivatedDrawFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerActivatedDrawQuote(action);
  if (!q) return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.timingPoint !== "runner_action.main" ||
    q.stateVersion !== input.playerView.stateVersion ||
    !source?.known ||
    source.maintenance ||
    source.controller !== "runner" ||
    source.owner !== "runner" ||
    source.definitionId !== q.sourceDefinitionId ||
    q.handLimitBefore !== input.playerView.own.maxHandSize
  )
    return;
  return q;
}
export function runnerDrawHandCapacityGap(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
) {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const q = action && currentRunnerActivatedDrawFacts(input, action);
  return (
    (q?.handLimitAfterCosts ?? input.playerView.own.maxHandSize) -
    input.playerView.own.gripOrHq.length
  );
}
