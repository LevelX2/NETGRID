import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { validateRunnerNormalMaintenancePreparationQuote } from "./runner-normal-maintenance-preparation-facts";

const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
export function validateRunnerMaintenanceHandRepairQuote(action: LegalAction) {
  const q = action.runnerMaintenanceHandRepairQuote;
  if (q === undefined) return undefined;
  if (
    !q ||
    Object.keys(q).length !== 8 ||
    q.schemaVersion !== "runner-maintenance-hand-repair-v1" ||
    !integer(q.stateVersion) ||
    typeof q.actionId !== "string" ||
    q.actionId.length === 0 ||
    typeof q.sourceCardInstanceId !== "string" ||
    q.sourceCardInstanceId.length === 0 ||
    action.side !== "runner" ||
    action.type !== "repair_card" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    !q.sourceDefinitionId ||
    !q.cost ||
    Object.keys(q.cost).length !== 2 ||
    !integer(q.cost.clicks) ||
    !integer(q.cost.credits) ||
    !integer(q.handLimitBefore) ||
    !integer(q.handLimitAfter) ||
    q.handLimitAfter <= q.handLimitBefore ||
    action.costs.some(
      (c) =>
        Object.keys(c).some((k) => k !== "clicks" && k !== "credits") ||
        (c.clicks !== undefined && !integer(c.clicks)) ||
        (c.credits !== undefined && !integer(c.credits)),
    ) ||
    action.costs.reduce((s, c) => s + (c.clicks ?? 0), 0) !== q.cost.clicks ||
    (runnerMaintenancePayment(action)?.poolCredits ??
      action.costs.reduce((s, c) => s + (c.credits ?? 0), 0)) !== q.cost.credits
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the exact current Runner state-action hand-repair receipt.",
    });
  return structuredClone(q);
}
export function currentRunnerHandRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerMaintenanceHandRepairQuote(action);
  if (!q) return undefined;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.timingPoint !== "runner_action.main" ||
    q.stateVersion !== input.playerView.stateVersion ||
    !source?.maintenance ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.definitionId !== q.sourceDefinitionId ||
    input.playerView.own.maxHandSize !== q.handLimitBefore
  )
    return undefined;
  return q;
}
export function applyRunnerHandRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.type === "repair_card" &&
    action.side === "runner" &&
    candidate.sourceDefinitionId !== undefined &&
    planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
      .uniqueDirectLongtail?.kind === "runner_start_grip_install_then_overload"
  ) {
    const repair = validateRunnerNormalMaintenancePreparationQuote(action);
    if (
      repair?.complete &&
      repair.mode === "normal_repair" &&
      candidate.actionId === repair.actionId &&
      candidate.sourceCardInstanceId === repair.sourceCardInstanceId &&
      candidate.stateVersion === repair.stateVersion &&
      action.payload?.cardId === repair.sourceCardInstanceId &&
      candidate.actorSide === "runner" &&
      candidate.semanticActionType === "card_state.repair" &&
      candidate.costProfile.additionalCosts.length === 0 &&
      candidate.costProfile.clickCost ===
        action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0) &&
      candidate.costProfile.creditCost ===
        (runnerMaintenancePayment(action)?.poolCredits ??
          action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)) &&
      candidate.primaryProjectionStatus === "schema_gap" &&
      candidate.projectionIssues.every(
        (issue) => issue === "card_semantics_unavailable",
      )
    )
      return {
        ...candidate,
        primaryProjectionStatus: "projected",
        projectionIssues: [],
        confidence: "high",
        evidence: [
          ...candidate.evidence,
          "Normal repair restores the Runner start installation offer",
        ],
      };
    return candidate;
  }
  const q = validateRunnerMaintenanceHandRepairQuote(action);
  if (
    !q ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.sourceDefinitionId !== q.sourceDefinitionId ||
    candidate.stateVersion !== q.stateVersion ||
    candidate.actorSide !== "runner" ||
    candidate.costProfile.creditCost !== q.cost.credits ||
    candidate.costProfile.clickCost !== q.cost.clicks ||
    candidate.costProfile.additionalCosts.length !== 0 ||
    candidate.primaryProjectionStatus !== "schema_gap" ||
    candidate.projectionIssues.some(
      (issue) => issue !== "card_semantics_unavailable",
    )
  )
    return candidate;
  return {
    ...candidate,
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    confidence: "high",
    evidence: [
      ...candidate.evidence,
      "Current Runner state-action repair and hand-capacity outcome certified",
    ],
  };
}
