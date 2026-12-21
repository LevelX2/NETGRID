import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

/** Mechanical offer projection only; current installation/benefit belongs to Coverage. */
export function applyMaintenanceBundleSemantics(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const def = candidate.sourceDefinitionId;
  if (
    action.type !== "activated_card_ability" ||
    action.side !== "runner" ||
    !def ||
    action.payload?.cardImplementationEffectKind !==
      "repair_maintained_cards" ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== action.source ||
    candidate.stateVersion !== action.expiresAtStateVersion
  )
    return candidate;
  const abilities = planningCardByDefinitionId(def)?.engine.abilities?.filter(
    (a) =>
      a.kind === "activated" &&
      a.capabilityKey === action.payload?.cardImplementationAbilityKey &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "repair_maintained_cards",
  );
  const a = abilities?.length === 1 ? abilities[0] : undefined,
    e = a?.effects[0];
  if (
    a?.kind !== "activated" ||
    e?.kind !== "repair_maintained_cards" ||
    a.timing !== "runner_main" ||
    a.condition ||
    a.limit ||
    action.payload.cardImplementationAbilityId !==
      canonicalCapabilityId(def, a.capabilityKey)
  )
    return candidate;
  const targetIds = [
      action.payload.maintenanceRepairTargetId,
      ...(action.payload.maintenanceRepairSecondTargetId === undefined
        ? []
        : [action.payload.maintenanceRepairSecondTargetId]),
    ],
    defs = [
      action.payload.maintenanceRepairTargetDefinitionId,
      ...(action.payload.maintenanceRepairSecondTargetDefinitionId === undefined
        ? []
        : [action.payload.maintenanceRepairSecondTargetDefinitionId]),
    ];
  if (
    targetIds.length !== defs.length ||
    targetIds.length < e.minTargets ||
    targetIds.length > e.maxTargets ||
    targetIds.some((id) => typeof id !== "string" || id === action.source) ||
    new Set(targetIds).size !== targetIds.length ||
    e.payment.modifiers !== "ignore"
  )
    return candidate;
  let credits = 0;
  for (const id of defs) {
    const price =
      typeof id === "number"
        ? planningCardByDefinitionId(id)?.engine.maintenance?.repair.credits
        : undefined;
    if (price === undefined || !Number.isSafeInteger(price) || price < 0)
      return candidate;
    credits +=
      e.payment.kind === "fixed_per_target"
        ? e.payment.credits
        : Math.max(
            e.payment.minimumPerTarget,
            price - e.payment.reductionPerTarget,
          );
  }
  if (
    credits !== action.payload.maintenanceRepairCredits ||
    candidate.costProfile.creditCost !== credits ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.additionalCosts.length !== 1 ||
    candidate.costProfile.additionalCosts[0] !== "maintenanceSourceCardId" ||
    action.costs[1]?.maintenanceSourceCardId !== action.source ||
    a.costs.length !== 2 ||
    a.costs[0]?.kind !== "action" ||
    a.costs[0].amount !== 1 ||
    a.costs[1]?.kind !== "enter_maintenance" ||
    a.costs[1].amount !== 1
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    confidence: "high",
    evidence: [
      ...candidate.evidence,
      "Exact canonical maintenance repair offer; target benefit remains plan-owned",
    ],
  };
}
