import type { AiTurnPlanningDebug } from "./ai-turn-planning-debug";

export const AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION =
  "ai-plan-first-decision-debug-v1" as const;

export type AiPlanFirstDebugTarget = {
  kind: string;
  id: string;
  label?: string;
};

export type AiPlanFirstDebugSignal = {
  signalId: string;
  kind: "goal" | "threat";
  scope: "strategic" | "tactical";
  planModuleId: string;
  planDedupeKey: string;
  evidenceCode: string;
  guarantee: string;
  target?: AiPlanFirstDebugTarget;
};

export type AiPlanFirstDebugPlanInstance = {
  instanceId: string;
  dedupeKey: string;
  moduleId: string;
  moduleVersion: string;
  viability: string;
  portfolioRole: string;
  executionState: string;
  persistencePolicy: string;
  phase: string;
  milestone: string;
  target?: AiPlanFirstDebugTarget;
  parentInstanceId?: string;
  parentNeedId?: string;
  openNeedIds: string[];
  blockers: string[];
  evidenceCodes: string[];
};

export type AiPlanFirstDebugPriority = {
  requestedClass: "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
  effectiveClass: "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
  reasonCode: string;
  horizon: string;
  readiness: string;
  intentFit: "aligned" | "tactical_override" | "none";
  validationReasonCodes: string[];
  delegatedFromPlanInstanceId?: string;
  parentNeedId?: string;
  witness?: {
    kind: string;
    evidenceCode: string;
    guarantee: string;
    target?: AiPlanFirstDebugTarget;
  };
  p6Contract?:
    | "temporary_bounded_liquidity_transition"
    | "turn_completion"
    | "bounded_plan_contract";
};

export type AiPlanFirstDebugRoute = {
  planInstanceId: string;
  stepId: string;
  capabilityId: string;
  purpose: string;
  actionId: string;
  actionType: string;
  semanticActionType: string;
  stateVersion: number;
  target?: AiPlanFirstDebugTarget;
  continuation?: {
    continuationId: string;
    trigger: string;
    nextCapabilityId: string;
    purpose: string;
    target?: AiPlanFirstDebugTarget;
  };
};

export type AiPlanFirstDebugDisposition = {
  actionId: string;
  disposition: "explicitly_nonproductive" | "assessment_unknown";
  ownerModuleId: string;
  evidenceCode: string;
};

export type AiPlanFirstDebugExecutionOrigin = {
  rootPlanInstanceId: string;
  leafPlanInstanceId: string;
  commitmentId?: string;
  side: "runner" | "corp";
  windowKind:
    | "automatic_resolution"
    | "mandatory_choice"
    | "optional_ability"
    | "main_action"
    | "run"
    | "access"
    | "trace"
    | "pass_decline";
  windowId: string;
  stateVersion: number;
  timingPoint: string;
};

export type AiPlanFirstDebugStepBinding = {
  planInstanceId: string;
  stepId: string;
  parentInstanceId?: string;
  needId?: string;
  supportAssignmentId?: string;
};

export type AiPlanFirstDebugPrerunReserveQuote = {
  purpose: "information" | "access" | "multiaccess" | "contest";
  status: "not_required" | "satisfied" | "information_probe_only" | "blocked";
  riskTolerance:
    | "standard"
    | "matchpoint_with_stable_universal_coverage"
    | "terminal_remote_last_chance";
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  corpRezCredits: number;
  visibleCoverage:
    | "stable_universal"
    | "risky_universal"
    | "typed_only"
    | "none";
  requiredCredits: number;
  creditGap: number;
  requiredHandBuffer: number;
  handBufferGap: number;
  evidence: string[];
};

export type AiPlanFirstDebugSelectedRunQuote = {
  schemaVersion: "ai-selected-run-quote-v1";
  actionId: string;
  serverId: string;
  targetKind: string;
  purpose: "information" | "access" | "multiaccess" | "contest";
  recommendation: string;
  pathPassability: string;
  pathCost: number;
  creditsBeforeRun: number;
  creditsAfterRun: number;
  score: number;
  reachable: boolean;
  runCommitment: "probe_only" | "full_path";
  supportNeedId?: string;
  routePreparation?: string;
  routeValue?: {
    rawRouteScore: number;
    opportunityCost: number;
    effectiveRouteScore: number;
  };
  reserveQuote?: AiPlanFirstDebugPrerunReserveQuote;
  riskContract?: {
    schemaVersion: "runner-run-risk-contract-v1";
    observedAtStateVersion: number;
    unrezzedIceRisk: number;
    runnerCreditsAtEntry: number;
    runnerHandCountAtEntry: number;
    visibleDuringRunRezSupport: boolean;
    reserveQuote: AiPlanFirstDebugPrerunReserveQuote;
    evidenceCodes: string[];
  };
  evidenceCodes: string[];
};

export type AiPlanFirstDecisionDebug = {
  schemaVersion: typeof AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION;
  stateVersion: number;
  lane: "plan" | "engine_window";
  selectionAuthority:
    | "resident_plan_instance"
    | "turn_plan_commitment"
    | "engine_window";
  rootPlanInstanceId: string;
  leafExecutorInstanceId: string;
  executionOrigin: AiPlanFirstDebugExecutionOrigin;
  selectedStep: AiPlanFirstDebugStepBinding;
  selectedRunQuote?: AiPlanFirstDebugSelectedRunQuote;
  selectedPlan?: AiPlanFirstDebugPlanInstance;
  priority?: AiPlanFirstDebugPriority;
  route?: AiPlanFirstDebugRoute;
  engineWindowAction?: {
    actionId: string;
    actionType: string;
    reasonCode: string;
  };
  strategicContext: {
    authority: "diagnostic_only";
    primaryStrategyId?: string;
    phase?: string;
    intentFit?: "aligned" | "tactical_override" | "none";
    signals: AiPlanFirstDebugSignal[];
  };
  engineQuoteEvidence: {
    status: "certified" | "unknown" | "not_reported";
    evidenceCodes: string[];
  };
  assessmentEvidenceCodes: string[];
  dispositions: AiPlanFirstDebugDisposition[];
  portfolio: AiPlanFirstDebugPlanInstance[];
  turnPlanning?: AiTurnPlanningDebug;
};
