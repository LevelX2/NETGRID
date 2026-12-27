import type { Side } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { AiHintStructuredEffect } from "../hint-ontology";
import type { PlanTargetRef } from "./plan-kernel-types";
import {
  PlanResolutionFailure,
  type PlanResolutionFailureCode,
} from "./plan-resolution-failure";

export type FunctionalEffectRequirement = {
  kind: AiHintStructuredEffect["kind"];
  timing?: AiHintStructuredEffect["timing"];
  scope?: AiHintStructuredEffect["scope"];
  resource?: NonNullable<AiHintStructuredEffect["resource"]>;
  target?: string;
  economyMode?: NonNullable<AiHintStructuredEffect["economyMode"]>;
  repeatable?: boolean;
  finite?: boolean;
};

export type PlanStepCapability = {
  capabilityId: string;
  semanticActionTypes: string[];
  legalActionTypes?: string[];
  requiredActionSignals?: string[];
  requiredCardSignals?: string[];
  requiredFunctionalEffects?: FunctionalEffectRequirement[];
  /** Exact source identity only; never use this field as a capability proxy. */
  requiredSourceDefinitionIds?: number[];
  requiredSourceRoles?: string[];
};

export type PlanRouteStep = {
  /** The current action itself has a certified game-ending outcome. */
  endsGame?: true;
  stepId: string;
  capability: PlanStepCapability;
  target?: PlanTargetRef;
  purpose: string;
};

export type SemanticContinuation = {
  continuationId: string;
  trigger:
    | "action_applied"
    | "choice_window_opened"
    | "run_window_opened"
    | "outcome_observed";
  nextCapability: PlanStepCapability;
  target?: PlanTargetRef;
  purpose: string;
};

export type PlanRouteHead = {
  planInstanceId: string;
  stepId: string;
  actionId: string;
  actionType: string;
  semanticActionType: string;
  stateVersion: number;
  target?: PlanTargetRef;
};

export type PlanRoute = {
  planInstanceId: string;
  step: PlanRouteStep;
  head: PlanRouteHead;
  continuation?: SemanticContinuation;
};

export type PlanRouteCandidate = {
  candidate: ActionSemanticCandidate;
  sourceRoles?: readonly string[];
  stepValue: number;
  /** Owner order within equal steps. Never added to turn utility. */
  bindingPreference?: number;
};

export type BindPlanRouteParams = {
  side: Side;
  stateVersion: number;
  timingPoint: string;
  planInstanceId: string;
  step: PlanRouteStep;
  candidates: readonly PlanRouteCandidate[];
  continuation?: SemanticContinuation;
};

type MatchResult =
  | { status: "compatible" }
  | {
      status: "incompatible";
      code:
        | "stale_or_future_action_reference"
        | "missing_action_semantics"
        | "step_capability_mismatch"
        | "step_target_mismatch";
    };

export function bindBestCurrentPlanRoute(
  params: BindPlanRouteParams,
): PlanRoute {
  assertSemanticContinuation(params, params.continuation);
  const currentIds = params.candidates.map(
    ({ candidate }) => candidate.actionId,
  );
  if (new Set(currentIds).size !== currentIds.length) {
    throw routeFailure("stale_or_future_action_reference", params, 0);
  }
  const matches = params.candidates.map((entry) => ({
    entry,
    match: matchPlanStepCandidate(
      params.step,
      entry.candidate,
      entry.sourceRoles ?? [],
      params.stateVersion,
      params.side,
    ),
  }));
  const compatible = matches
    .filter(
      (item): item is typeof item & { match: { status: "compatible" } } =>
        item.match.status === "compatible",
    )
    .map((item) => item.entry)
    .sort(comparePlanRouteCandidates);

  const selected = compatible[0];
  if (!selected) {
    throw routeFailure(
      mostSpecificFailureCode(matches.map((item) => item.match)),
      params,
      0,
    );
  }

  const candidate = selected.candidate;
  const route: PlanRoute = {
    planInstanceId: params.planInstanceId,
    step: structuredClone(params.step),
    head: {
      planInstanceId: params.planInstanceId,
      stepId: params.step.stepId,
      actionId: candidate.actionId,
      actionType: candidate.actionType,
      semanticActionType: candidate.semanticActionType,
      stateVersion: params.stateVersion,
      ...(params.step.target
        ? { target: structuredClone(params.step.target) }
        : {}),
    },
    ...(params.continuation
      ? { continuation: structuredClone(params.continuation) }
      : {}),
  };
  assertCurrentPlanRoute(route, params);
  return route;
}

export function assertCurrentPlanRoute(
  route: PlanRoute,
  current: Pick<
    BindPlanRouteParams,
    "side" | "stateVersion" | "timingPoint" | "candidates"
  >,
): void {
  const matching = current.candidates.filter(
    (entry) => entry.candidate.actionId === route.head.actionId,
  );
  const currentCandidate =
    matching.length === 1 ? matching[0]?.candidate : undefined;
  if (
    route.head.planInstanceId !== route.planInstanceId ||
    route.head.stepId !== route.step.stepId ||
    currentCandidate?.actorSide !== current.side ||
    route.head.stateVersion !== current.stateVersion ||
    currentCandidate?.stateVersion !== current.stateVersion ||
    currentCandidate.actionType !== route.head.actionType ||
    currentCandidate.semanticActionType !== route.head.semanticActionType
  ) {
    throw new PlanResolutionFailure("stale_or_future_action_reference", {
      side: current.side,
      stateVersion: current.stateVersion,
      timingPoint: current.timingPoint,
      legalActionTypes: current.candidates.map(
        (entry) => entry.candidate.actionType,
      ),
      owner: "action_semantics",
      removalCondition:
        "Rebind the route head from candidates projected for the current state version.",
      planInstanceId: route.planInstanceId,
      stepId: route.step.stepId,
      candidateCount: current.candidates.length,
      routeCount: 1,
    });
  }
}

export function matchPlanStepCandidate(
  step: PlanRouteStep,
  candidate: ActionSemanticCandidate,
  sourceRoles: readonly string[],
  stateVersion: number,
  side?: Side,
): MatchResult {
  if (
    candidate.stateVersion !== stateVersion ||
    (side !== undefined && candidate.actorSide !== side)
  ) {
    return {
      status: "incompatible",
      code: "stale_or_future_action_reference",
    };
  }
  if (
    candidate.primaryProjectionStatus === "neutral_projected" ||
    candidate.primaryProjectionStatus === "schema_gap" ||
    candidate.primaryProjectionStatus === "blocked" ||
    candidate.primaryProjectionStatus === "hidden_info_blocked" ||
    candidate.semanticActionType === "unknown"
  ) {
    return { status: "incompatible", code: "missing_action_semantics" };
  }

  const capability = step.capability;
  const legalActionTypeMatches =
    capability.legalActionTypes === undefined ||
    capability.legalActionTypes.includes(candidate.actionType);
  const semanticTypeMatches = capability.semanticActionTypes.includes(
    candidate.semanticActionType,
  );
  const actionSignalsMatch = allRequiredPresent(
    capability.requiredActionSignals,
    candidate.actionTacticSignals,
  );
  const cardSignalsMatch = allRequiredPresent(
    capability.requiredCardSignals,
    candidate.cardContextSignals,
  );
  const functionalEffectsMatch = allRequiredFunctionalEffectsPresent(
    capability.requiredFunctionalEffects,
    candidate.functionalEffects,
  );
  const sourceDefinitionMatches =
    capability.requiredSourceDefinitionIds === undefined ||
    (candidate.sourceDefinitionId !== undefined &&
      capability.requiredSourceDefinitionIds.includes(
        candidate.sourceDefinitionId,
      ));
  const sourceRolesMatch = allRequiredPresent(
    capability.requiredSourceRoles,
    sourceRoles,
  );
  if (
    !legalActionTypeMatches ||
    !semanticTypeMatches ||
    !actionSignalsMatch ||
    !cardSignalsMatch ||
    !functionalEffectsMatch ||
    !sourceDefinitionMatches ||
    !sourceRolesMatch
  ) {
    return { status: "incompatible", code: "step_capability_mismatch" };
  }

  if (step.target && !candidateMatchesTarget(candidate, step.target)) {
    return { status: "incompatible", code: "step_target_mismatch" };
  }
  return { status: "compatible" };
}

function allRequiredFunctionalEffectsPresent(
  requirements: readonly FunctionalEffectRequirement[] | undefined,
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  if (requirements === undefined) return true;
  if (effects === undefined) return requirements.length === 0;
  return requirements.every((requirement) =>
    effects.some((effect) => functionalEffectMatches(effect, requirement)),
  );
}

function functionalEffectMatches(
  effect: AiHintStructuredEffect,
  requirement: FunctionalEffectRequirement,
): boolean {
  return (
    effect.kind === requirement.kind &&
    optionalRequirementMatches(requirement.timing, effect.timing) &&
    optionalRequirementMatches(requirement.scope, effect.scope) &&
    optionalRequirementMatches(requirement.resource, effect.resource) &&
    optionalRequirementMatches(requirement.target, effect.target) &&
    optionalRequirementMatches(requirement.economyMode, effect.economyMode) &&
    optionalRequirementMatches(requirement.repeatable, effect.repeatable) &&
    optionalRequirementMatches(requirement.finite, effect.finite)
  );
}

function optionalRequirementMatches<T>(
  required: T | undefined,
  actual: T | undefined,
): boolean {
  return required === undefined || required === actual;
}

function candidateMatchesTarget(
  candidate: ActionSemanticCandidate,
  target: PlanTargetRef,
): boolean {
  if (target.kind === "server") {
    return (
      candidate.runProjectionSummary?.serverId === target.id ||
      candidate.targetContext?.selectedTargets.some(
        (candidateTarget) =>
          candidateTarget.targetId === target.id &&
          candidateTarget.targetKind === "server",
      ) === true
    );
  }
  if (
    candidate.sourceCardInstanceId === target.id ||
    (candidate.sourceDefinitionId !== undefined &&
      String(candidate.sourceDefinitionId) === target.id)
  ) {
    return true;
  }
  return (
    candidate.targetContext?.selectedTargets.some(
      (candidateTarget) =>
        candidateTarget.targetId === target.id &&
        targetKindsCompatible(target.kind, candidateTarget.targetKind),
    ) ?? false
  );
}

function targetKindsCompatible(
  planKind: PlanTargetRef["kind"],
  candidateKind: string,
): boolean {
  if (planKind === candidateKind) return true;
  return (
    planKind === "card" &&
    ["ice", "program", "resource", "hardware", "agenda"].includes(candidateKind)
  );
}

function allRequiredPresent(
  required: readonly string[] | undefined,
  actual: readonly string[],
): boolean {
  return (
    required === undefined || required.every((value) => actual.includes(value))
  );
}

export function comparePlanRouteCandidates(
  left: PlanRouteCandidate,
  right: PlanRouteCandidate,
): number {
  const valueComparison = right.stepValue - left.stepValue;
  if (valueComparison !== 0) return valueComparison;
  const preference =
    (right.bindingPreference ?? 0) - (left.bindingPreference ?? 0);
  if (preference !== 0) return preference;
  if (semanticallyEquivalentCardCopies(left.candidate, right.candidate)) {
    const sourceComparison = left.candidate.sourceCardInstanceId!.localeCompare(
      right.candidate.sourceCardInstanceId!,
    );
    if (sourceComparison !== 0) return sourceComparison;
  }
  return left.candidate.actionId.localeCompare(right.candidate.actionId);
}

function semanticallyEquivalentCardCopies(
  left: ActionSemanticCandidate,
  right: ActionSemanticCandidate,
): boolean {
  return (
    left.sourceCardInstanceId !== undefined &&
    right.sourceCardInstanceId !== undefined &&
    left.sourceDefinitionId !== undefined &&
    left.sourceDefinitionId === right.sourceDefinitionId &&
    left.actionType === right.actionType &&
    left.semanticActionType === right.semanticActionType &&
    left.abilityId === right.abilityId &&
    left.abilityKey === right.abilityKey &&
    JSON.stringify(left.costProfile) === JSON.stringify(right.costProfile) &&
    JSON.stringify(left.targetContext) === JSON.stringify(right.targetContext)
  );
}

function mostSpecificFailureCode(
  matches: readonly MatchResult[],
): PlanResolutionFailureCode {
  if (matches.length === 0) return "no_current_route_head";
  const codes = matches
    .filter(
      (match): match is Extract<MatchResult, { status: "incompatible" }> =>
        match.status === "incompatible",
    )
    .map((match) => match.code);
  if (codes.includes("stale_or_future_action_reference"))
    return "stale_or_future_action_reference";
  if (codes.includes("step_target_mismatch")) return "step_target_mismatch";
  if (codes.includes("step_capability_mismatch"))
    return "step_capability_mismatch";
  return "missing_action_semantics";
}

function routeFailure(
  code: PlanResolutionFailureCode,
  params: BindPlanRouteParams,
  routeCount: number,
): PlanResolutionFailure {
  return new PlanResolutionFailure(code, {
    side: params.side,
    stateVersion: params.stateVersion,
    timingPoint: params.timingPoint,
    legalActionTypes: params.candidates.map(
      (entry) => entry.candidate.actionType,
    ),
    owner:
      code === "missing_action_semantics" ||
      code === "stale_or_future_action_reference"
        ? "action_semantics"
        : "plan_module",
    removalCondition:
      code === "no_current_route_head"
        ? "Materialize a current semantic route head for this plan step."
        : "Provide a current candidate whose projected capability and target exactly satisfy the plan step.",
    planInstanceId: params.planInstanceId,
    stepId: params.step.stepId,
    candidateCount: params.candidates.length,
    routeCount,
  });
}

function assertSemanticContinuation(
  params: BindPlanRouteParams,
  continuation: SemanticContinuation | undefined,
): void {
  if (!continuation) return;
  const forbiddenKeys = findActionReferenceKeys(continuation);
  if (forbiddenKeys.length === 0) return;
  throw new PlanResolutionFailure("stale_or_future_action_reference", {
    side: params.side,
    stateVersion: params.stateVersion,
    timingPoint: params.timingPoint,
    legalActionTypes: params.candidates.map(
      (entry) => entry.candidate.actionType,
    ),
    owner: "continuation",
    removalCondition:
      "Describe continuations with semantic capabilities only; bind action ids after the next state is observed.",
    planInstanceId: params.planInstanceId,
    stepId: params.step.stepId,
    candidateCount: params.candidates.length,
  });
}

function findActionReferenceKeys(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, nested]) => [
    ...(key.toLocaleLowerCase("en-US").includes("actionid") ? [key] : []),
    ...findActionReferenceKeys(nested),
  ]);
}
