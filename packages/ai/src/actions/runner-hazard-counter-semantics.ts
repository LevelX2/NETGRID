import type { LegalAction } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

const REMOVABLE_RUNNER_HAZARD_COUNTERS = new Set([
  "trace_tag_counter",
  "baskerville",
  "cerberus",
  "mastiff",
  "doppelganger",
  "rip",
  "murphy",
  "obsolescence",
]);

export function isRemovableRunnerHazardCounterType(
  counterType: string,
): boolean {
  return REMOVABLE_RUNNER_HAZARD_COUNTERS.has(counterType);
}

export function applyRunnerHazardCounterSemantics(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.side === "runner" &&
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind ===
      "mutate_chosen_runner_icebreaker_counter" &&
    action.payload.counterType === "breaker_strength_bonus" &&
    action.payload.counterDelta === 1
  )
    return {
      ...candidate,
      semanticActionType: "card_state.repair",
      confidence: "high",
      primaryProjectionStatus: "projected",
      evidence: [
        ...candidate.evidence,
        "targeted_permanent_breaker_strength_counter",
      ],
    };
  if (
    action.side === "runner" &&
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "remove_runner_run_quota" &&
    Number.isSafeInteger(action.payload.runnerRunQuotaProgramDefinitionId) &&
    Number.isSafeInteger(action.payload.runnerRunQuotaMarkers)
  )
    return {
      ...candidate,
      semanticActionType: "counter.remove_runner_hazard",
      confidence: "high",
      primaryProjectionStatus: "projected",
      actionTacticSignals: uniqueStrings([
        ...candidate.actionTacticSignals,
        "survival.runner_run_quota",
      ]),
    };
  if (
    action.side === "runner" &&
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "remove_runner_cyber_psychosis" &&
    Number.isSafeInteger(action.payload.cyberPsychosisMarkers) &&
    Number.isSafeInteger(action.payload.cyberPsychosisHardwareDefinitionId)
  ) {
    return {
      ...candidate,
      semanticActionType: "counter.remove_runner_hazard",
      confidence: "high",
      primaryProjectionStatus: "projected",
      actionTacticSignals: uniqueStrings([
        ...candidate.actionTacticSignals,
        "survival.runner_cyber_psychosis",
      ]),
    };
  }
  if (!removesPersistentRunnerHazardCounter(action)) return candidate;
  const traceTagCounter = removesPersistentTraceTagCounter(action);
  return {
    ...candidate,
    semanticActionType: traceTagCounter
      ? "counter.remove_trace_tag"
      : "counter.remove_runner_hazard",
    confidence: "high",
    primaryProjectionStatus: "projected",
    actionTacticSignals: uniqueStrings([
      ...candidate.actionTacticSignals,
      "counter.remove_runner_hazard",
      "survival.persistent_runner_hazard_counter",
      ...(action.payload?.counterType === "murphy"
        ? ["survival.murphy_marked_program"]
        : []),
      ...(traceTagCounter
        ? ["counter.remove_trace_tag", "survival.persistent_trace_counter"]
        : []),
    ]),
    evidence: [
      ...candidate.evidence,
      `LegalAction payload removes persistent Runner hazard counter: ${String(action.payload?.counterType)}`,
    ],
  };
}

export function removesPersistentRunnerHazardCounter(
  action: LegalAction,
): boolean {
  const payload = action.payload;
  return (
    action.side === "runner" &&
    (action.type === "trigger_ability" ||
      (action.type === "activated_card_ability" &&
        payload?.cardImplementationEffectKind ===
          "mutate_chosen_runner_icebreaker_counter" &&
        payload.counterType === "rip" &&
        payload.counterDelta === -1 &&
        typeof payload.targetCardId === "string")) &&
    (payload?.runnerAbility === "remove_runner_trace_counter" ||
      (payload?.runnerAbility === "remove_program_murphy_counter" &&
        payload.counterType === "murphy") ||
      (payload?.runnerAbility === "remove_icebreaker_rip_counter" &&
        payload.counterType === "rip") ||
      payload?.cardImplementationEffectKind ===
        "mutate_chosen_runner_icebreaker_counter") &&
    typeof payload.counterType === "string" &&
    isRemovableRunnerHazardCounterType(payload.counterType) &&
    typeof payload.removeCounterAmount === "number" &&
    Number.isSafeInteger(payload.removeCounterAmount) &&
    payload.removeCounterAmount > 0
  );
}

export function removesPersistentTraceTagCounter(action: LegalAction): boolean {
  return (
    removesPersistentRunnerHazardCounter(action) &&
    action.payload?.counterType === "trace_tag_counter"
  );
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)];
}
