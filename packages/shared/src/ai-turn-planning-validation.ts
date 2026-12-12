import {
  type AiTurnPlanningDebug,
  AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION,
} from "./ai-turn-planning-debug";
import { hasOnlyAiPlanFirstFields } from "./ai-debug-fields";
import {
  isAiTurnPlanningDebugHead,
  isAiTurnPlanningDebugLine,
  isAiTurnPlanningDebugBoundary,
} from "./ai-turn-line-validation";
import {
  isAiTurnPlanningAgendaComparison,
  isAiTurnPlanningDefenseComparison,
} from "./ai-turn-comparison-validation";
import { isMatchEventId } from "./identifiers";

export function isAiTurnPlanningDebug(
  value: unknown,
): value is AiTurnPlanningDebug {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(candidate, [
      "schemaVersion",
      "mode",
      "stateVersion",
      "sideSafePlanningFingerprint",
      "planningRulesFingerprint",
      "turnKey",
      "candidateAudit",
      "heads",
      "selectedLine",
      "commitment",
      "boundary",
      "agendaComparison",
      "defenseComparison",
      "campaigns",
      "shadowComparison",
      "coverage",
      "search",
      "consideredLines",
      "pruneEvents",
      "evidenceCodes",
    ]) ||
    candidate.schemaVersion !== AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION ||
    (candidate.mode !== "projection_contract" &&
      candidate.mode !== "shadow" &&
      candidate.mode !== "cutover") ||
    typeof candidate.stateVersion !== "number" ||
    !Number.isFinite(candidate.stateVersion) ||
    typeof candidate.sideSafePlanningFingerprint !== "string" ||
    typeof candidate.planningRulesFingerprint !== "string" ||
    typeof candidate.turnKey !== "string" ||
    (candidate.candidateAudit !== undefined &&
      !isAiTurnPlanningCandidateAudit(candidate.candidateAudit)) ||
    !Array.isArray(candidate.heads) ||
    !candidate.heads.every(isAiTurnPlanningDebugHead) ||
    !isAiTurnPlanningDebugLine(candidate.selectedLine) ||
    (candidate.commitment !== undefined &&
      !isAiTurnPlanningDebugCommitment(candidate.commitment)) ||
    (candidate.boundary !== undefined &&
      !isAiTurnPlanningDebugBoundary(candidate.boundary)) ||
    (candidate.agendaComparison !== undefined &&
      !isAiTurnPlanningAgendaComparison(candidate.agendaComparison)) ||
    (candidate.defenseComparison !== undefined &&
      !isAiTurnPlanningDefenseComparison(candidate.defenseComparison)) ||
    (candidate.campaigns !== undefined &&
      !isAiTurnPlanningCampaigns(candidate.campaigns)) ||
    (candidate.shadowComparison !== undefined &&
      !isAiTurnPlanningShadowComparison(candidate.shadowComparison)) ||
    (candidate.coverage !== undefined &&
      !isAiTurnPlanningCoverage(candidate.coverage)) ||
    (candidate.search !== undefined &&
      !isAiTurnPlanningSearch(candidate.search)) ||
    (candidate.consideredLines !== undefined &&
      !isAiTurnPlanningConsideredLines(candidate.consideredLines)) ||
    !Array.isArray(candidate.pruneEvents) ||
    !candidate.pruneEvents.every(isAiTurnPlanningPruneEvent) ||
    !Array.isArray(candidate.evidenceCodes) ||
    !candidate.evidenceCodes.every((entry) => typeof entry === "string")
  ) {
    return false;
  }
  return true;
}

function isAiTurnPlanningCandidateAudit(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["schemaVersion", "provenance"]) &&
    candidate.schemaVersion === "ai-turn-planning-candidate-audit-v1" &&
    candidate.provenance === "persisted_at_decision"
  );
}

function isAiTurnPlanningCampaigns(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const campaign = entry as Record<string, unknown>;
    if (
      !hasOnlyAiPlanFirstFields(campaign, [
        "campaignId",
        "kind",
        "status",
        "rootPlanInstanceId",
        "moduleId",
        "milestoneId",
        "targetServerId",
        "targetCardInstanceId",
        "openingRushOpportunityKey",
        "requoteStatus",
        "requoteReasonCode",
        "reactionStatus",
        "openReactionWindowKinds",
        "reactionDeadline",
        "claimDisposition",
        "reactionReasonCode",
        "publicOutcomes",
        "evidenceCodes",
      ]) ||
      ![
        "campaignId",
        "rootPlanInstanceId",
        "moduleId",
        "milestoneId",
        "requoteReasonCode",
        "reactionReasonCode",
      ].every((field) => typeof campaign[field] === "string") ||
      ![
        "targetServerId",
        "targetCardInstanceId",
        "openingRushOpportunityKey",
      ].every(
        (field) =>
          campaign[field] === undefined || typeof campaign[field] === "string",
      ) ||
      !["agenda", "defense", "opening_rush"].includes(String(campaign.kind)) ||
      ![
        "awaiting_opponent_outcome",
        "continuable",
        "blocked",
        "completed",
        "abandoned",
      ].includes(String(campaign.status)) ||
      ![
        "current",
        "awaiting_next_own_turn",
        "required_now",
        "not_applicable",
      ].includes(String(campaign.requoteStatus)) ||
      !["idle", "paused", "resumable", "expired", "terminal"].includes(
        String(campaign.reactionStatus),
      ) ||
      !["none", "current_run_end", "next_own_turn"].includes(
        String(campaign.reactionDeadline),
      ) ||
      !["active", "reserved", "requote_required", "released"].includes(
        String(campaign.claimDisposition),
      ) ||
      !Array.isArray(campaign.openReactionWindowKinds) ||
      !campaign.openReactionWindowKinds.every((kind) =>
        ["rez", "trace", "prevention", "ambush"].includes(String(kind)),
      ) ||
      !Array.isArray(campaign.evidenceCodes) ||
      !campaign.evidenceCodes.every((code) => typeof code === "string") ||
      !Array.isArray(campaign.publicOutcomes)
    ) {
      return false;
    }
    return campaign.publicOutcomes.every((outcome) => {
      if (!outcome || typeof outcome !== "object" || Array.isArray(outcome))
        return false;
      const record = outcome as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(record, [
          "outcomeId",
          "eventId",
          "eventType",
          "stateVersionAfter",
          "kind",
          "milestoneId",
          "origin",
          "targetServerId",
          "targetCardInstanceId",
          "evidenceCode",
        ]) &&
        ["outcomeId", "eventType", "milestoneId", "evidenceCode"].every(
          (field) => typeof record[field] === "string",
        ) &&
        isMatchEventId(record.eventId) &&
        typeof record.stateVersionAfter === "number" &&
        Number.isFinite(record.stateVersionAfter) &&
        [
          "run_declared",
          "run_completed",
          "rez_window_opened",
          "rez_window_resolved",
          "corp_rez",
          "trace_started",
          "trace_resolved",
          "prevention_window_opened",
          "prevention_window_resolved",
          "ambush_triggered",
          "ambush_resolved",
          "access_resolved",
          "card_trashed",
          "remote_compromised",
        ].includes(String(record.kind)) &&
        ["public_event", "visible_state_derivation"].includes(
          String(record.origin),
        ) &&
        ["targetServerId", "targetCardInstanceId"].every(
          (field) =>
            record[field] === undefined || typeof record[field] === "string",
        )
      );
    });
  });
}

function isAiTurnPlanningShadowComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "liveActionId",
      "shadowActionId",
      "shadowRootPlanInstanceId",
      "boundedBaselineActionId",
      "agreement",
      "comparisonClass",
      "twoStepChangedHead",
    ]) &&
    typeof candidate.liveActionId === "string" &&
    [
      "shadowActionId",
      "shadowRootPlanInstanceId",
      "boundedBaselineActionId",
    ].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    typeof candidate.agreement === "boolean" &&
    [
      "agreement",
      "two_step_changes_head",
      "different_current_head",
      "no_shadow_line",
    ].includes(String(candidate.comparisonClass)) &&
    typeof candidate.twoStepChangedHead === "boolean"
  );
}

function isAiTurnPlanningCoverage(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "status",
      "coveragePercent",
      "legalActionCount",
      "productiveActionCount",
      "explicitlyNonproductiveActionCount",
      "assessmentUnknownActionCount",
      "engineWindowActionCount",
      "missingActionCount",
      "conflictingActionCount",
      "issueCodes",
      "missingActionIds",
      "conflictingActionIds",
      "progressRoots",
    ]) &&
    (candidate.status === "pass" || candidate.status === "fail") &&
    [
      "coveragePercent",
      "legalActionCount",
      "productiveActionCount",
      "explicitlyNonproductiveActionCount",
      "assessmentUnknownActionCount",
      "engineWindowActionCount",
      "missingActionCount",
      "conflictingActionCount",
    ].every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    Array.isArray(candidate.issueCodes) &&
    candidate.issueCodes.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.missingActionIds) &&
    candidate.missingActionIds.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.conflictingActionIds) &&
    candidate.conflictingActionIds.every(
      (entry) => typeof entry === "string",
    ) &&
    (candidate.progressRoots === undefined ||
      (Array.isArray(candidate.progressRoots) &&
        candidate.progressRoots.every(isAiTurnPlanningProgressRoot)))
  );
}

function isAiTurnPlanningProgressRoot(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "moduleId",
      "planInstanceId",
      "blocked",
      "blockerCode",
      "needId",
      "witnessKind",
      "providerInstanceId",
      "providerActionId",
      "waitingConditionCode",
      "deadline",
      "reasonCode",
      "needBefore",
      "needAfter",
      "parentProgress",
    ]) &&
    ["corp.score_agenda", "corp.establish_scoring_remote"].includes(
      String(candidate.moduleId),
    ) &&
    typeof candidate.planInstanceId === "string" &&
    typeof candidate.blocked === "boolean" &&
    [
      "blockerCode",
      "needId",
      "providerInstanceId",
      "providerActionId",
      "waitingConditionCode",
      "deadline",
      "reasonCode",
    ].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    (candidate.witnessKind === undefined ||
      [
        "self_head",
        "support_head",
        "waiting_condition",
        "replan",
        "retarget",
        "abandon",
      ].includes(String(candidate.witnessKind))) &&
    ["needBefore", "needAfter"].every(
      (field) =>
        candidate[field] === undefined ||
        (typeof candidate[field] === "number" &&
          Number.isFinite(candidate[field])),
    ) &&
    (candidate.parentProgress === undefined ||
      typeof candidate.parentProgress === "boolean")
  );
}

function isAiTurnPlanningSearch(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const fields = [
    "headCount",
    "lineCount",
    "expandedNodeCount",
    "protectedPartitionCount",
    "conservativeBaselineCount",
    "maximumDepth",
    "maximumExpandedNodes",
    "maximumBranchesPerPartition",
    "maximumParetoLinesPerPartition",
    "selectedLineScalarValue",
    "selectedLineStepCount",
  ];
  return (
    hasOnlyAiPlanFirstFields(candidate, fields) &&
    fields.every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    )
  );
}

function isAiTurnPlanningConsideredLines(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const line = entry as Record<string, unknown>;
    return (
      hasOnlyAiPlanFirstFields(line, [
        "lineId",
        "firstActionId",
        "rootPlanInstanceId",
        "stepCount",
        "scalarValue",
        "upperBoundValue",
        "partitionKey",
        "priorityClass",
        "stopReason",
        "violatedObligationCount",
        "steps",
        "projectedEndState",
        "evaluationValues",
        "evidenceCodes",
      ]) &&
      ["lineId", "firstActionId", "rootPlanInstanceId"].every(
        (field) => typeof line[field] === "string",
      ) &&
      ["stepCount", "scalarValue", "violatedObligationCount"].every(
        (field) =>
          typeof line[field] === "number" && Number.isFinite(line[field]),
      ) &&
      (line.upperBoundValue === undefined ||
        (typeof line.upperBoundValue === "number" &&
          Number.isFinite(line.upperBoundValue))) &&
      (line.partitionKey === undefined ||
        typeof line.partitionKey === "string") &&
      (line.priorityClass === undefined ||
        typeof line.priorityClass === "string") &&
      Array.isArray(line.steps) &&
      line.steps.every((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry))
          return false;
        const step = entry as Record<string, unknown>;
        return (
          hasOnlyAiPlanFirstFields(step, [
            "candidateId",
            "semanticActionType",
            "rootPlanInstanceId",
            "nextMilestoneId",
            "currentActionId",
            "actionId",
          ]) &&
          [
            "candidateId",
            "semanticActionType",
            "rootPlanInstanceId",
            "nextMilestoneId",
          ].every((field) => typeof step[field] === "string") &&
          (step.currentActionId === undefined ||
            typeof step.currentActionId === "string") &&
          (step.actionId === undefined || typeof step.actionId === "string")
        );
      }) &&
      (line.projectedEndState === undefined ||
        isAiTurnPlanningProjectedEndState(line.projectedEndState)) &&
      Boolean(
        line.evaluationValues &&
        typeof line.evaluationValues === "object" &&
        !Array.isArray(line.evaluationValues) &&
        Object.values(line.evaluationValues).every(
          (entry) => typeof entry === "number" && Number.isFinite(entry),
        ),
      ) &&
      Array.isArray(line.evidenceCodes) &&
      line.evidenceCodes.every((entry) => typeof entry === "string") &&
      [
        "projected_game_end",
        "projected_turn_end",
        "observation_boundary",
        "projection_not_supported",
        "projected_plan_discovery_required",
        "bounded_search_horizon",
      ].includes(String(line.stopReason))
    );
  });
}

function isAiTurnPlanningProjectedEndState(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const numericFields = [
    "creditMinimum",
    "creditMaximum",
    "unrestrictedActionMinimum",
    "unrestrictedActionMaximum",
    "handMinimum",
    "handMaximum",
  ];
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      ...numericFields,
      "pendingBoundaryKind",
    ]) &&
    numericFields.every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    (candidate.pendingBoundaryKind === undefined ||
      typeof candidate.pendingBoundaryKind === "string")
  );
}

function isAiTurnPlanningPruneEvent(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "candidateId",
      "reasonCode",
      "partitionKey",
      "prefixLineId",
    ]) &&
    typeof candidate.candidateId === "string" &&
    typeof candidate.reasonCode === "string" &&
    (candidate.partitionKey === undefined ||
      typeof candidate.partitionKey === "string") &&
    (candidate.prefixLineId === undefined ||
      typeof candidate.prefixLineId === "string")
  );
}

function isAiTurnPlanningDebugCommitment(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const cursor = candidate.cursor;
  const phaseEntry = candidate.phaseEntry;
  const rematerialization = candidate.rematerialization;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "commitmentId",
      "status",
      "cursor",
      "phaseEntry",
      "rematerialization",
      "observationClass",
      "replanReason",
      "continuation",
    ]) &&
    typeof candidate.commitmentId === "string" &&
    [
      "prospective",
      "active",
      "awaiting_observation",
      "completed",
      "replanned",
      "invalidated",
    ].includes(String(candidate.status)) &&
    Boolean(cursor && typeof cursor === "object" && !Array.isArray(cursor)) &&
    hasOnlyAiPlanFirstFields(cursor as Record<string, unknown>, [
      "phaseIndex",
      "nodeIndex",
      "phaseId",
      "nodeId",
    ]) &&
    ["phaseIndex", "nodeIndex"].every(
      (field) =>
        typeof (cursor as Record<string, unknown>)[field] === "number" &&
        Number.isSafeInteger(
          (cursor as Record<string, unknown>)[field] as number,
        ) &&
        Number((cursor as Record<string, unknown>)[field]) >= 0,
    ) &&
    ["phaseId", "nodeId"].every(
      (field) => typeof (cursor as Record<string, unknown>)[field] === "string",
    ) &&
    Boolean(
      phaseEntry &&
      typeof phaseEntry === "object" &&
      !Array.isArray(phaseEntry),
    ) &&
    hasOnlyAiPlanFirstFields(phaseEntry as Record<string, unknown>, [
      "phaseId",
      "status",
      "reasonCode",
    ]) &&
    typeof (phaseEntry as Record<string, unknown>).phaseId === "string" &&
    ["projection_only", "validated", "pending", "invalid"].includes(
      String((phaseEntry as Record<string, unknown>).status),
    ) &&
    typeof (phaseEntry as Record<string, unknown>).reasonCode === "string" &&
    Boolean(
      rematerialization &&
      typeof rematerialization === "object" &&
      !Array.isArray(rematerialization),
    ) &&
    hasOnlyAiPlanFirstFields(rematerialization as Record<string, unknown>, [
      "status",
      "actionId",
      "leaseId",
      "reasonCode",
    ]) &&
    ["not_attempted", "executable", "replan_required"].includes(
      String((rematerialization as Record<string, unknown>).status),
    ) &&
    ["actionId", "leaseId", "reasonCode"].every(
      (field) =>
        (rematerialization as Record<string, unknown>)[field] === undefined ||
        typeof (rematerialization as Record<string, unknown>)[field] ===
          "string",
    ) &&
    (candidate.observationClass === undefined ||
      [
        "expected_progress",
        "expected_phase_transition",
        "expected_no_material_change",
        "plan_internal_continuation_boundary",
        "scheduled_information_boundary",
        "material_cost_or_target_drift",
        "material_outcome_deviation",
        "urgent_interrupt",
        "phase_milestone_reached",
        "runtime_restarted",
        "commitment_invalidated",
      ].includes(String(candidate.observationClass))) &&
    (candidate.replanReason === undefined ||
      [
        "runtime_restarted",
        "rules_context_changed",
        "turn_changed",
        "state_identity_stale",
        "current_step_not_legal",
        "current_step_ambiguous",
        "material_cost_drift",
        "material_target_drift",
        "material_choice_drift",
        "material_outcome_deviation",
        "scheduled_information_boundary",
        "route_completed",
        "route_unavailable",
        "urgent_interrupt",
        "higher_priority_plan_available",
        "phase_entry_invalid",
        "hard_plan_commitment_invalid",
        "campaign_requote_invalid",
        "commitment_contract_invalid",
      ].includes(String(candidate.replanReason))) &&
    (candidate.continuation === undefined ||
      isAiTurnPlanningDebugContinuation(candidate.continuation))
  );
}

function isAiTurnPlanningDebugContinuation(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "status",
      "previousCommitmentId",
      "previousOwnerRootPlanInstanceId",
      "intendedNextMilestoneId",
      "boundaryKind",
      "nextCommitmentId",
      "takeoverRootPlanInstanceId",
      "evidenceCodes",
    ]) &&
    ["retained", "preempted", "released"].includes(String(candidate.status)) &&
    [
      "previousCommitmentId",
      "previousOwnerRootPlanInstanceId",
      "intendedNextMilestoneId",
    ].every((field) => typeof candidate[field] === "string") &&
    [
      "plan_internal_continuation",
      "route_completed",
      "route_unavailable",
      "higher_priority_plan_available",
      "urgent_interrupt",
    ].includes(String(candidate.boundaryKind)) &&
    ["nextCommitmentId", "takeoverRootPlanInstanceId"].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}
