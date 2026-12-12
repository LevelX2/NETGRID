import {
  type AiPlanFirstDecisionDebug,
  AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION,
  type AiPlanFirstDebugStepBinding,
  type AiPlanFirstDebugSelectedRunQuote,
  type AiPlanFirstDebugExecutionOrigin,
  type AiPlanFirstDebugPlanInstance,
  type AiPlanFirstDebugPriority,
  type AiPlanFirstDebugRoute,
  type AiPlanFirstDebugDisposition,
} from "./ai-plan-first-debug";
import {
  sanitizeAiDecisionDebugJson,
  hasOnlyAiPlanFirstFields,
} from "./ai-debug-fields";
import { isAiTurnPlanningDebug } from "./ai-turn-planning-validation";

export function sanitizeAiPlanFirstDecisionDebug(
  value: unknown,
): AiPlanFirstDecisionDebug | undefined {
  const sanitized = sanitizeAiDecisionDebugJson(value, 0, {
    maxDepth: 16,
    arrayEntries: 128,
    objectEntries: 64,
  });
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return undefined;
  }
  const candidate = sanitized as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(candidate, [
      "schemaVersion",
      "stateVersion",
      "lane",
      "selectionAuthority",
      "rootPlanInstanceId",
      "leafExecutorInstanceId",
      "executionOrigin",
      "selectedStep",
      "selectedRunQuote",
      "selectedPlan",
      "priority",
      "route",
      "engineWindowAction",
      "strategicContext",
      "engineQuoteEvidence",
      "assessmentEvidenceCodes",
      "dispositions",
      "portfolio",
      "turnPlanning",
    ]) ||
    candidate.schemaVersion !== AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION ||
    typeof candidate.stateVersion !== "number" ||
    !Number.isFinite(candidate.stateVersion) ||
    (candidate.lane !== "plan" && candidate.lane !== "engine_window") ||
    (candidate.selectionAuthority !== "resident_plan_instance" &&
      candidate.selectionAuthority !== "turn_plan_commitment" &&
      candidate.selectionAuthority !== "engine_window") ||
    typeof candidate.rootPlanInstanceId !== "string" ||
    typeof candidate.leafExecutorInstanceId !== "string" ||
    !isAiPlanFirstExecutionOrigin(candidate.executionOrigin) ||
    candidate.executionOrigin.rootPlanInstanceId !==
      candidate.rootPlanInstanceId ||
    candidate.executionOrigin.leafPlanInstanceId !==
      candidate.leafExecutorInstanceId ||
    candidate.executionOrigin.stateVersion !== candidate.stateVersion ||
    !isAiPlanFirstStepBinding(candidate.selectedStep) ||
    (candidate.selectedRunQuote !== undefined &&
      !isAiPlanFirstSelectedRunQuote(candidate.selectedRunQuote)) ||
    !isAiPlanFirstStrategicContext(candidate.strategicContext) ||
    !isAiPlanFirstQuoteEvidence(candidate.engineQuoteEvidence) ||
    !Array.isArray(candidate.assessmentEvidenceCodes) ||
    !candidate.assessmentEvidenceCodes.every(
      (entry) => typeof entry === "string",
    ) ||
    !Array.isArray(candidate.dispositions) ||
    !candidate.dispositions.every(isAiPlanFirstDisposition) ||
    !Array.isArray(candidate.portfolio) ||
    !candidate.portfolio.every(isAiPlanFirstPlanInstance) ||
    (candidate.turnPlanning !== undefined &&
      !isAiTurnPlanningDebug(candidate.turnPlanning))
  ) {
    return undefined;
  }
  if (
    candidate.lane === "plan" &&
    ((candidate.selectionAuthority !== "resident_plan_instance" &&
      candidate.selectionAuthority !== "turn_plan_commitment") ||
      candidate.engineWindowAction !== undefined ||
      !isAiPlanFirstPlanInstance(candidate.selectedPlan) ||
      !isAiPlanFirstPriority(candidate.priority) ||
      !isAiPlanFirstRoute(candidate.route) ||
      candidate.selectedStep.planInstanceId !==
        candidate.route.planInstanceId ||
      candidate.selectedStep.stepId !== candidate.route.stepId ||
      candidate.selectedPlan.instanceId !== candidate.route.planInstanceId ||
      candidate.selectedPlan.instanceId !== candidate.leafExecutorInstanceId ||
      candidate.route.stateVersion !== candidate.stateVersion)
  ) {
    return undefined;
  }
  if (
    candidate.lane === "engine_window" &&
    (candidate.selectionAuthority !== "engine_window" ||
      candidate.selectedPlan !== undefined ||
      candidate.priority !== undefined ||
      candidate.route !== undefined ||
      candidate.selectedRunQuote !== undefined ||
      !isAiPlanFirstEngineWindowAction(candidate.engineWindowAction))
  ) {
    return undefined;
  }
  return sanitized as AiPlanFirstDecisionDebug;
}

function isAiPlanFirstStepBinding(
  value: unknown,
): value is AiPlanFirstDebugStepBinding {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "planInstanceId",
      "stepId",
      "parentInstanceId",
      "needId",
      "supportAssignmentId",
    ]) &&
    typeof candidate.planInstanceId === "string" &&
    typeof candidate.stepId === "string" &&
    [
      candidate.parentInstanceId,
      candidate.needId,
      candidate.supportAssignmentId,
    ]
      .filter((entry) => entry !== undefined)
      .every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstSelectedRunQuote(
  value: unknown,
): value is AiPlanFirstDebugSelectedRunQuote {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.schemaVersion === "ai-selected-run-quote-v1" &&
    typeof candidate.actionId === "string" &&
    typeof candidate.serverId === "string" &&
    typeof candidate.targetKind === "string" &&
    ["information", "access", "multiaccess", "contest"].includes(
      String(candidate.purpose),
    ) &&
    typeof candidate.recommendation === "string" &&
    typeof candidate.pathPassability === "string" &&
    [
      candidate.pathCost,
      candidate.creditsBeforeRun,
      candidate.creditsAfterRun,
      candidate.score,
    ].every((entry) => typeof entry === "number" && Number.isFinite(entry)) &&
    typeof candidate.reachable === "boolean" &&
    (candidate.runCommitment === "probe_only" ||
      candidate.runCommitment === "full_path") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstExecutionOrigin(
  value: unknown,
): value is AiPlanFirstDebugExecutionOrigin {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "rootPlanInstanceId",
      "leafPlanInstanceId",
      "commitmentId",
      "side",
      "windowKind",
      "windowId",
      "stateVersion",
      "timingPoint",
    ]) &&
    typeof candidate.rootPlanInstanceId === "string" &&
    typeof candidate.leafPlanInstanceId === "string" &&
    (candidate.commitmentId === undefined ||
      typeof candidate.commitmentId === "string") &&
    (candidate.side === "runner" || candidate.side === "corp") &&
    [
      "automatic_resolution",
      "mandatory_choice",
      "optional_ability",
      "main_action",
      "run",
      "access",
      "trace",
      "pass_decline",
    ].includes(String(candidate.windowKind)) &&
    typeof candidate.windowId === "string" &&
    typeof candidate.stateVersion === "number" &&
    Number.isFinite(candidate.stateVersion) &&
    typeof candidate.timingPoint === "string"
  );
}

function isAiPlanFirstPlanInstance(
  value: unknown,
): value is AiPlanFirstDebugPlanInstance {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "instanceId",
      "dedupeKey",
      "moduleId",
      "moduleVersion",
      "viability",
      "portfolioRole",
      "executionState",
      "persistencePolicy",
      "phase",
      "milestone",
      "target",
      "parentInstanceId",
      "parentNeedId",
      "openNeedIds",
      "blockers",
      "evidenceCodes",
    ]) &&
    [
      "instanceId",
      "dedupeKey",
      "moduleId",
      "moduleVersion",
      "viability",
      "portfolioRole",
      "executionState",
      "persistencePolicy",
      "phase",
      "milestone",
    ].every((field) => typeof candidate[field] === "string") &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target)) &&
    (candidate.parentInstanceId === undefined ||
      typeof candidate.parentInstanceId === "string") &&
    (candidate.parentNeedId === undefined ||
      typeof candidate.parentNeedId === "string") &&
    Array.isArray(candidate.openNeedIds) &&
    candidate.openNeedIds.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.blockers) &&
    candidate.blockers.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstPriority(
  value: unknown,
): value is AiPlanFirstDebugPriority {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const priorityClasses = new Set(["P1", "P2", "P3", "P4", "P5", "P6"]);
  const p6Contracts = new Set([
    "temporary_bounded_liquidity_transition",
    "turn_completion",
    "bounded_plan_contract",
  ]);
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "requestedClass",
      "effectiveClass",
      "reasonCode",
      "horizon",
      "readiness",
      "intentFit",
      "validationReasonCodes",
      "delegatedFromPlanInstanceId",
      "parentNeedId",
      "witness",
      "p6Contract",
    ]) &&
    typeof candidate.requestedClass === "string" &&
    priorityClasses.has(candidate.requestedClass) &&
    typeof candidate.effectiveClass === "string" &&
    priorityClasses.has(candidate.effectiveClass) &&
    typeof candidate.reasonCode === "string" &&
    typeof candidate.horizon === "string" &&
    typeof candidate.readiness === "string" &&
    (candidate.intentFit === "aligned" ||
      candidate.intentFit === "tactical_override" ||
      candidate.intentFit === "none") &&
    Array.isArray(candidate.validationReasonCodes) &&
    candidate.validationReasonCodes.every(
      (entry) => typeof entry === "string",
    ) &&
    (candidate.delegatedFromPlanInstanceId === undefined ||
      typeof candidate.delegatedFromPlanInstanceId === "string") &&
    (candidate.parentNeedId === undefined ||
      typeof candidate.parentNeedId === "string") &&
    (candidate.witness === undefined ||
      isAiPlanFirstWitness(candidate.witness)) &&
    (candidate.effectiveClass === "P6"
      ? typeof candidate.p6Contract === "string" &&
        p6Contracts.has(candidate.p6Contract)
      : candidate.p6Contract === undefined)
  );
}

function isAiPlanFirstRoute(value: unknown): value is AiPlanFirstDebugRoute {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "planInstanceId",
      "stepId",
      "capabilityId",
      "purpose",
      "actionId",
      "actionType",
      "semanticActionType",
      "stateVersion",
      "target",
      "continuation",
    ]) &&
    [
      "planInstanceId",
      "stepId",
      "capabilityId",
      "purpose",
      "actionId",
      "actionType",
      "semanticActionType",
    ].every((field) => typeof candidate[field] === "string") &&
    typeof candidate.stateVersion === "number" &&
    Number.isFinite(candidate.stateVersion) &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target)) &&
    (candidate.continuation === undefined ||
      isAiPlanFirstContinuation(candidate.continuation))
  );
}

function isAiPlanFirstStrategicContext(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "authority",
      "primaryStrategyId",
      "phase",
      "intentFit",
      "signals",
    ]) &&
    candidate.authority === "diagnostic_only" &&
    (candidate.primaryStrategyId === undefined ||
      typeof candidate.primaryStrategyId === "string") &&
    (candidate.phase === undefined || typeof candidate.phase === "string") &&
    (candidate.intentFit === undefined ||
      candidate.intentFit === "aligned" ||
      candidate.intentFit === "tactical_override" ||
      candidate.intentFit === "none") &&
    Array.isArray(candidate.signals) &&
    candidate.signals.every((signal) => {
      if (!signal || typeof signal !== "object" || Array.isArray(signal)) {
        return false;
      }
      const entry = signal as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(entry, [
          "signalId",
          "kind",
          "scope",
          "planModuleId",
          "planDedupeKey",
          "evidenceCode",
          "guarantee",
          "target",
        ]) &&
        typeof entry.signalId === "string" &&
        (entry.kind === "goal" || entry.kind === "threat") &&
        (entry.scope === "strategic" || entry.scope === "tactical") &&
        typeof entry.planModuleId === "string" &&
        typeof entry.planDedupeKey === "string" &&
        typeof entry.evidenceCode === "string" &&
        typeof entry.guarantee === "string" &&
        (entry.target === undefined || isAiPlanFirstTarget(entry.target))
      );
    })
  );
}

function isAiPlanFirstQuoteEvidence(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["status", "evidenceCodes"]) &&
    (candidate.status === "certified" ||
      candidate.status === "unknown" ||
      candidate.status === "not_reported") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstDisposition(
  value: unknown,
): value is AiPlanFirstDebugDisposition {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "actionId",
      "disposition",
      "ownerModuleId",
      "evidenceCode",
    ]) &&
    typeof candidate.actionId === "string" &&
    (candidate.disposition === "explicitly_nonproductive" ||
      candidate.disposition === "assessment_unknown") &&
    typeof candidate.ownerModuleId === "string" &&
    typeof candidate.evidenceCode === "string"
  );
}

function isAiPlanFirstEngineWindowAction(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "actionId",
      "actionType",
      "reasonCode",
    ]) &&
    typeof candidate.actionId === "string" &&
    typeof candidate.actionType === "string" &&
    typeof candidate.reasonCode === "string"
  );
}

function isAiPlanFirstTarget(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["kind", "id", "label"]) &&
    typeof candidate.kind === "string" &&
    typeof candidate.id === "string" &&
    (candidate.label === undefined || typeof candidate.label === "string")
  );
}

function isAiPlanFirstWitness(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "kind",
      "evidenceCode",
      "guarantee",
      "target",
    ]) &&
    typeof candidate.kind === "string" &&
    typeof candidate.evidenceCode === "string" &&
    typeof candidate.guarantee === "string" &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target))
  );
}

function isAiPlanFirstContinuation(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "continuationId",
      "trigger",
      "nextCapabilityId",
      "purpose",
      "target",
    ]) &&
    typeof candidate.continuationId === "string" &&
    typeof candidate.trigger === "string" &&
    typeof candidate.nextCapabilityId === "string" &&
    typeof candidate.purpose === "string" &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target))
  );
}
