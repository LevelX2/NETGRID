import {
  hasOnlyAiPlanFirstFields,
  recordHasExactStringFields,
} from "./ai-debug-fields";
import { isCorpScoreDevelopmentQuote } from "./corp-score-development-quote";

export function isAiTurnPlanningDebugHead(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "candidateId",
      "moduleId",
      "rootPlanInstanceId",
      "executorPlanInstanceId",
      "actionId",
      "semanticActionType",
      "invocationKey",
      "witnessValid",
      "selectedInLine",
      "rootEligible",
      "dependencyCandidateIds",
      "assessment",
      "scoreWindow",
      "ownsCurrentTurnScoreBudget",
      "currentObservationQuote",
    ]) &&
    [
      "candidateId",
      "moduleId",
      "rootPlanInstanceId",
      "actionId",
      "semanticActionType",
      "invocationKey",
    ].every((field) => typeof candidate[field] === "string") &&
    (candidate.executorPlanInstanceId === undefined ||
      typeof candidate.executorPlanInstanceId === "string") &&
    (candidate.scoreWindow === undefined ||
      candidate.scoreWindow === "same_turn_closeout" ||
      candidate.scoreWindow === "after_runner_response") &&
    (candidate.ownsCurrentTurnScoreBudget === undefined ||
      candidate.ownsCurrentTurnScoreBudget === true) &&
    (candidate.currentObservationQuote === undefined ||
      candidate.currentObservationQuote === true) &&
    typeof candidate.witnessValid === "boolean" &&
    (candidate.selectedInLine === undefined ||
      typeof candidate.selectedInLine === "boolean") &&
    (candidate.rootEligible === undefined ||
      typeof candidate.rootEligible === "boolean") &&
    (candidate.dependencyCandidateIds === undefined ||
      (Array.isArray(candidate.dependencyCandidateIds) &&
        candidate.dependencyCandidateIds.every(
          (entry) => typeof entry === "string",
        ))) &&
    (candidate.assessment === undefined ||
      isAiTurnPlanningHeadAssessment(candidate.assessment))
  );
}

function isAiTurnPlanningHeadAssessment(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "requestedPriorityClass",
      "effectivePriorityClass",
      "readiness",
      "intentFit",
      "withinClassValue",
      "stepValue",
      "resourceGaps",
      "blockers",
      "evidenceCodes",
    ]) &&
    [
      "requestedPriorityClass",
      "effectivePriorityClass",
      "readiness",
      "intentFit",
    ].every((field) => typeof candidate[field] === "string") &&
    ["withinClassValue", "stepValue"].every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    Array.isArray(candidate.resourceGaps) &&
    candidate.resourceGaps.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const gap = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(gap, [
          "needId",
          "capability",
          "minimum",
          "available",
          "deadline",
          "requirement",
        ]) &&
        (gap.requirement === undefined || gap.requirement === "optional") &&
        ["needId", "capability", "deadline"].every(
          (field) => typeof gap[field] === "string",
        ) &&
        ["minimum", "available"].every(
          (field) =>
            typeof gap[field] === "number" && Number.isFinite(gap[field]),
        )
      );
    }) &&
    Array.isArray(candidate.blockers) &&
    candidate.blockers.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const blocker = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(blocker, ["code", "owner", "removable"]) &&
        typeof blocker.code === "string" &&
        typeof blocker.owner === "string" &&
        typeof blocker.removable === "boolean"
      );
    }) &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

export function isAiTurnPlanningDebugLine(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const cursor = candidate.cursor;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "lineId",
      "stopReason",
      "projectedFrameKey",
      "cursor",
      "phases",
      "scoreDevelopment",
    ]) &&
    typeof candidate.lineId === "string" &&
    [
      "projected_game_end",
      "projected_turn_end",
      "observation_boundary",
      "projection_not_supported",
      "projected_plan_discovery_required",
      "bounded_search_horizon",
    ].includes(String(candidate.stopReason)) &&
    typeof candidate.projectedFrameKey === "string" &&
    Boolean(cursor && typeof cursor === "object" && !Array.isArray(cursor)) &&
    typeof (cursor as Record<string, unknown>).phaseIndex === "number" &&
    Number.isSafeInteger((cursor as Record<string, unknown>).phaseIndex) &&
    Number((cursor as Record<string, unknown>).phaseIndex) >= 0 &&
    typeof (cursor as Record<string, unknown>).nodeIndex === "number" &&
    Number.isSafeInteger((cursor as Record<string, unknown>).nodeIndex) &&
    Number((cursor as Record<string, unknown>).nodeIndex) >= 0 &&
    (candidate.scoreDevelopment === undefined ||
      (isCorpScoreDevelopmentQuote(candidate.scoreDevelopment) &&
        candidate.scoreDevelopment.complete)) &&
    Array.isArray(candidate.phases) &&
    candidate.phases.every(isAiTurnPlanningDebugPhase)
  );
}

function isAiTurnPlanningDebugPhase(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "phaseId",
      "rootPlanInstanceId",
      "rootModuleId",
      "rootProvenance",
      "entryFrameKey",
      "completionCode",
      "transitionKind",
      "supportBindings",
      "nodes",
    ]) &&
    [
      "phaseId",
      "rootPlanInstanceId",
      "rootModuleId",
      "entryFrameKey",
      "completionCode",
      "transitionKind",
    ].every((field) => typeof candidate[field] === "string") &&
    ["resident", "admitted_child", "admitted_support"].includes(
      String(candidate.rootProvenance),
    ) &&
    Array.isArray(candidate.supportBindings) &&
    candidate.supportBindings.every((entry) =>
      recordHasExactStringFields(entry, [
        "planInstanceId",
        "parentNeedId",
        "assignmentId",
      ]),
    ) &&
    Array.isArray(candidate.nodes) &&
    candidate.nodes.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const node = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(node, [
          "nodeId",
          "semanticActionType",
          "boundaryAfter",
        ]) &&
        typeof node.nodeId === "string" &&
        typeof node.semanticActionType === "string" &&
        (node.boundaryAfter === undefined ||
          typeof node.boundaryAfter === "string")
      );
    })
  );
}

export function isAiTurnPlanningDebugBoundary(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "kind",
      "residualTurnValueBasis",
      "optionalityUnit",
      "optionalityMinimum",
      "optionalityMaximum",
    ]) &&
    [
      "private_observation",
      "public_random_outcome",
      "opponent_response_window",
      "engine_continuation",
      "projection_not_supported",
      "projected_plan_discovery_required",
    ].includes(String(candidate.kind)) &&
    [
      "remaining_capacity",
      "open_need_hit_distribution",
      "hand_quality_distribution",
      "public_outcome_distribution",
    ].includes(String(candidate.residualTurnValueBasis)) &&
    [
      "usable_actions",
      "need_hit_probability",
      "hand_quality_band",
      "public_outcome_band",
    ].includes(String(candidate.optionalityUnit)) &&
    typeof candidate.optionalityMinimum === "number" &&
    Number.isFinite(candidate.optionalityMinimum) &&
    typeof candidate.optionalityMaximum === "number" &&
    Number.isFinite(candidate.optionalityMaximum)
  );
}
