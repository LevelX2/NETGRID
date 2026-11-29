import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { isRunId } from "@netgrid/shared";
import { nonNegativeActionCreditCost } from "../runtime/action-cost";
import { currentEncounteredIceCard } from "../runtime/current-encounter";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

export function validateRunnerEncounterIceStrengthQuote(action: LegalAction) {
  const q = action.runnerEncounterIceStrengthQuote;
  if (q === undefined && !(action.side === "runner" && action.type === "activated_card_ability" && action.payload?.encounterStrengthRunId !== undefined)) return;
  if (
    !q ||
    Object.keys(q).length !== 11 ||
    q.schemaVersion !== "runner-encounter-ice-strength-v1" ||
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "run.encounter_ice" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    !Number.isSafeInteger(q.sourceDefinitionId) ||
    !isRunId(q.runId) ||
    q.sourceTrashed !== true ||
    q.creditCost !== nonNegativeActionCreditCost(action) ||
    q.targetIceId !== action.payload?.targetCardId ||
    action.payload.encounterStrengthRunId !== q.runId ||
    action.payload.encounterStrengthStateVersion !== q.stateVersion ||
    !q.projectedIce?.known ||
    q.projectedIce.instanceId !== q.targetIceId ||
    !q.projectedIce.effectiveRunQuote ||
    q.projectedIce.effectiveRunQuote.iceInstanceId !== q.targetIceId ||
    q.projectedIce.effectiveRunQuote.iceDefinitionId !==
      q.projectedIce.definitionId ||
    !Number.isSafeInteger(q.projectedIce.effectiveRunQuote.effectiveStrength) ||
    !Array.isArray(q.projectedRig) ||
    q.projectedRig.some(
      (c) =>
        !c.known ||
        c.instanceId === q.sourceCardInstanceId ||
        c.controller !== "runner",
    ) ||
    new Set(q.projectedRig.map((c) => c.instanceId)).size !==
      q.projectedRig.length
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the exact current self-trash, target ICE and Engine encounter result.",
    });
  return structuredClone(q);
}

export function applyRunnerEncounterIceStrengthFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateRunnerEncounterIceStrengthQuote(action);
  if (
    !q ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.sourceDefinitionId !== q.sourceDefinitionId ||
    candidate.stateVersion !== q.stateVersion ||
    candidate.abilityBindingMethod !== "canonical_capability_id"
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "card_ability.reduce_current_ice_strength",
    primaryProjectionStatus: "projected",
    confidence: "high",
    projectionIssues: candidate.projectionIssues.filter(
      (i) => i !== "ability_unresolved",
    ),
    evidence: [
      ...candidate.evidence,
      "Current source-trash and encounter ICE outcome certified by Engine",
    ],
  };
}

/** Consume the Engine result of the exact current self-consuming action. */
export function currentRunnerEncounterIceStrengthFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerEncounterIceStrengthQuote(action);
  if (
    !q ||
    input.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    !input.legalActions.includes(action) ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run?.phase !== "encounter_ice"
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const ice = currentEncounteredIceCard(input);
  const currentIds = input.playerView.own.rig
    ?.filter((c) => c.instanceId !== action.source)
    .map((c) => c.instanceId);
  if (
    q.schemaVersion !== "runner-encounter-ice-strength-v1" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.runId !== input.playerView.run.runId ||
    !source?.known ||
    source.maintenance ||
    source.rezzed !== true ||
    q.sourceCardInstanceId !== source.instanceId ||
    q.sourceDefinitionId !== source.definitionId ||
    q.targetIceId !== ice?.instanceId ||
    action.payload?.targetCardId !== ice.instanceId ||
    action.payload.encounterStrengthRunId !== q.runId ||
    action.payload.encounterStrengthStateVersion !== q.stateVersion ||
    action.payload.encounterStrengthSourceServerId !==
      input.playerView.run.position?.serverId ||
    q.sourceTrashed !== true ||
    q.creditCost !== nonNegativeActionCreditCost(action) ||
    q.projectedIce.instanceId !== ice.instanceId ||
    q.projectedIce.definitionId !== ice.definitionId ||
    !q.projectedIce.effectiveRunQuote ||
    !Number.isSafeInteger(q.projectedIce.effectiveRunQuote.effectiveStrength) ||
    !currentIds ||
    q.projectedRig.length !== currentIds.length ||
    new Set(q.projectedRig.map((c) => c.instanceId)).size !==
      currentIds.length ||
    q.projectedRig.some((c) => !currentIds.includes(c.instanceId))
  )
    return;
  return q;
}
