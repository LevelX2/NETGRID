import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";

const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

export function validateCorpActivatedDrawQuote(action: LegalAction) {
  const q = action.corpActivatedDrawQuote;
  if (q === undefined) return;
  const card = q && planningCardByDefinitionId(q.sourceDefinitionId);
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        q.sourceAbilityId,
  );
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !count(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.abilityRef?.sourceCardInstanceId ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    q.sourceAbilityId !== action.abilityRef?.sourceAbilityId ||
    q.sourceAbilityId !== action.payload?.cardImplementationAbilityId ||
    !count(q.handLimitAfterCosts) ||
    !q.cost ||
    !count(q.cost.clicks) ||
    !count(q.cost.credits) ||
    typeof q.cost.consumesSource !== "boolean" ||
    !ability ||
    ability.kind !== "activated" ||
    ability.capabilityKey !== action.payload?.cardImplementationAbilityKey ||
    ability.timing !== "corp_main" ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "draw_cards" ||
    !["corp", "controller"].includes(ability.effects[0].recipient) ||
    !ability.costs.every((c) =>
      [
        "action",
        "credit",
        "trash_source",
        "remove_source",
        "enter_maintenance",
      ].includes(c.kind),
    ) ||
    ability.costs
      .filter((c) => c.kind === "action")
      .reduce((n, c) => n + c.amount, 0) !== q.cost.clicks ||
    ability.costs
      .filter((c) => c.kind === "credit")
      .reduce((n, c) => n + c.amount, 0) !== q.cost.credits ||
    ability.costs.some(
      (c) => c.kind === "trash_source" || c.kind === "remove_source",
    ) !== q.cost.consumesSource ||
    action.costs.some(
      (c) =>
        Object.keys(c).some(
          (k) => !["clicks", "credits", "maintenanceSourceCardId"].includes(k),
        ) ||
        (c.maintenanceSourceCardId !== undefined &&
          c.maintenanceSourceCardId !== action.source),
    ) ||
    actionClickCost(action) !== q.cost.clicks ||
    actionCreditCost(action) !== q.cost.credits ||
    (q.complete !== true &&
      (q.complete !== false ||
        q.reason !== "activation_cost_response_required"))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind pure activated draw to its current ability, full source cost and post-cost hand capacity.",
    });
  return {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    sourceAbilityId: q.sourceAbilityId,
    cost: {
      clicks: q.cost.clicks,
      credits: q.cost.credits,
      consumesSource: q.cost.consumesSource,
    },
    handLimitAfterCosts: q.handLimitAfterCosts,
    ...(q.complete
      ? ({ complete: true } as const)
      : ({ complete: false, reason: q.reason } as const)),
  };
}

export function currentCorpActivatedDrawFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateCorpActivatedDrawQuote(action);
  if (!q) return;
  const source = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === q.sourceCardInstanceId);
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "corp_action.main" ||
    q.stateVersion !== input.playerView.stateVersion ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.controller !== "corp" ||
    source.definitionId !== q.sourceDefinitionId
  )
    return;
  return q;
}
