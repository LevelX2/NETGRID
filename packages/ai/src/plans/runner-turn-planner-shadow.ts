import { boundRunnerLeavePlayProjection } from "../runner/resource-lifecycle/resource-lifecycle-signals";
import { boundOptionalGripInstallProjection } from "../runner/hand-development/optional-grip-install";
import { PlanResolutionFailure } from "./plan-resolution-failure";
import { boundRunnerCleanupDiscard } from "../runner/defense-recovery/runner-discard-choice-plan";
import { boundHandDiscardProjection } from "../runner/hand-development/hand-discard-choice";
import { boundStackInspectionProjection } from "../runner/hand-development/stack-inspection";
import { boundRunSpendDeclarationProjection } from "../runner/run-window/run-window-spend-declaration";
import { boundRunStartExposureProjection } from "../runner/run-window/run-window-start-exposure";
import { boundRunnerRdReorderProjection } from "../runner/run-window/run-window-rd-reorder-choice";
import { currentPostPassCounterFacts } from "../actions/post-pass-counter-facts";
import { currentRunnerProgramSwapFacts } from "../actions/runner-program-swap-facts";
import { runnerInstallSourceInstanceId } from "../runtime/runner-action-source-facts";
import { isRemoteServerId } from "@netgrid/shared";
import {
  type AiDecision,
  type AiDecisionInput,
  type AiTurnPlanningDebug,
  type LegalAction,
} from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { runnerStrategicExchangeRequiresBoundParent } from "../runtime/runner-strategic-exchange";
import { currentTurnPlanningInvocationVariants } from "./corp-turn-planner-shadow";
import type { PlanModuleId } from "./plan-kernel-types";
import { comparePlanIdentities } from "./compact-plan-identity";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";
import {
  enumerateCurrentPlanSchedulerRoutes,
  type PlanSchedulerContext,
  type PlanSchedulerPlanningRouteCandidate,
  type PlanSchedulerResult,
  type SidePlanRegistry,
} from "./plan-scheduler";
import {
  compareValidatedPlanAssessments,
  type ValidatedPlanAssessment,
} from "./plan-assessment";
import {
  matchPlanStepCandidate,
  type PlanRouteStep,
  type SemanticContinuation,
} from "./plan-route";
import { runnerCoveragePlanHandDisposition } from "../runner/rig-coverage/coverage-plan-module";
import { runnerDelayedInstallReplanningBoundary } from "./runner-delayed-install-replanning-boundary";
import { debugForRunnerPlanner } from "./runner-turn-planner-debug";
import {
  boundedRunnerTurnUtility,
  runnerEvaluationValues,
} from "./runner-turn-planner-values";
import {
  buildRunnerTurnPlanningCoverageReport,
  runnerTurnPlanningModuleCoverage,
  type RunnerTurnPlanningCoverageReport,
} from "./runner-turn-planning-coverage";
import {
  PlanningActionSet,
  turnPlanningFingerprint,
  type CampaignMilestoneQuote,
  type PlanningRulesContext,
  type PlanningStateIdentity,
  type PriorityCoverage,
  type TurnPlanningHeadCandidate,
} from "./turn-planning-contracts";
import {
  applyCertifiedTurnProjectionDelta,
  assessTurnObservationBoundary,
  boundCurrentStepProjection,
  buildProjectedDecisionFrame,
  certifiedTurnProjectionDeltaFromCandidate,
  type BoundaryActionAssessment,
  type ProjectedDecisionFrame,
  type ProjectedHandDisposition,
} from "./turn-projection";
import {
  searchDeterministicRemainderTurnPlans,
  type PreparedTurnPlanner,
  type TurnRemainderSearchLine,
  type TurnRemainderSearchOffer,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

export const RUNNER_TURN_PLANNER_SHADOW_SCHEMA_VERSION =
  "runner-turn-planner-shadow-v1" as const;

type PlanningInput = AiDecisionInput & {
  planningRulesContext?: PlanningRulesContext;
  planningStateIdentity?: PlanningStateIdentity;
};

type RunnerPlanningHeadRecord = {
  head: TurnPlanningHeadCandidate;
  route: PlanSchedulerPlanningRouteCandidate;
  dependencyCandidateIds: string[];
};

export type RunnerTurnPlannerShadowResult = {
  schemaVersion: typeof RUNNER_TURN_PLANNER_SHADOW_SCHEMA_VERSION;
  debug: AiTurnPlanningDebug;
  coverage: RunnerTurnPlanningCoverageReport;
  liveActionId: string;
  shadowActionId?: string;
  agreement: boolean;
  heads: TurnPlanningHeadCandidate[];
  lines: TurnRemainderSearchLine[];
  rejectedCurrentSteps: TurnRemainderSearchResult["rejectedCurrentSteps"];
  selectedLine?: TurnRemainderSearchLine;
  selectedHead?: TurnPlanningHeadCandidate;
  selectedPlanInstanceId?: string;
  headBindings: Array<{
    candidateId: string;
    planInstanceId: string;
    assessment: ValidatedPlanAssessment;
    step: PlanRouteStep;
    continuation?: SemanticContinuation;
  }>;
};

export function buildRunnerTurnPlannerShadow(
  params: Parameters<typeof prepareRunnerTurnPlanner>[0],
): RunnerTurnPlannerShadowResult | undefined {
  return prepareRunnerTurnPlanner(params)?.finish();
}

export function prepareRunnerTurnPlanner(params: {
  input: AiDecisionInput;
  actionSet?: PlanningActionSet;
  context: PlanSchedulerContext;
  registry: SidePlanRegistry;
  runtimeResult: Extract<PlanSchedulerResult, { lane: "plan" }>;
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
  authorityMode?: "shadow" | "cutover";
}): PreparedTurnPlanner<RunnerTurnPlannerShadowResult> | undefined {
  const input = params.input as PlanningInput;
  const rulesContext = input.planningRulesContext;
  const stateIdentity = input.planningStateIdentity;
  if (input.side !== "runner" || !rulesContext || !stateIdentity) {
    return undefined;
  }

  const actionSet = PlanningActionSet.forActions(
    input.legalActions,
    params.actionSet,
  );
  const enumeration = enumerateCurrentPlanSchedulerRoutes({
    context: params.context,
    registry: params.registry,
    portfolio: params.runtimeResult.portfolio,
  });
  const entryFrame = buildProjectedDecisionFrame({
    input,
    rulesContext,
    stateIdentity,
    turnKey: params.context.turnKey,
    handDispositions: runnerPlanHandDispositions(input),
  });
  const currentRecords: RunnerPlanningHeadRecord[] =
    enumeration.candidates.flatMap((route) =>
      headsForRoute({
        input,
        stateIdentity,
        semanticActionSetFingerprint: actionSet.fingerprint,
        entryFrame,
        route,
        portfolio: params.runtimeResult.portfolio,
        selectedChoicesForDecision: params.selectedChoicesForDecision,
      }).map((head) => ({ head, route, dependencyCandidateIds: [] })),
    );
  const continuationRecords = currentRecords.flatMap((record) =>
    headsForProjectedSemanticContinuation({
      input,
      stateIdentity,
      semanticActionSetFingerprint: actionSet.fingerprint,
      entryFrame,
      record,
      candidates: params.context.actionCandidates,
      portfolio: params.runtimeResult.portfolio,
      selectedChoicesForDecision: params.selectedChoicesForDecision,
    }),
  );
  const records = bindRunnerHeadDependencies(
    deduplicateHeadRecords([...currentRecords, ...continuationRecords]),
  );
  const heads = records.map((record) => record.head);
  const coveredActionIds = new Set(
    heads.map((head) => head.currentBinding.actionId),
  );
  const dispositions = runnerCoverageDispositions({
    input,
    existing: params.context.actionDispositions ?? [],
    candidates: params.context.actionCandidates,
    coveredActionIds,
  });
  const coverage = buildRunnerTurnPlanningCoverageReport({
    input,
    stateIdentity,
    candidates: params.context.actionCandidates,
    heads,
    dispositions,
    engineWindowActionIds: [],
    actionSet,
  });
  const urgentPriorityClass = highestUrgentPriorityClass(heads);
  const offers = offersForHeads({
    input,
    moduleSelectedActionId: params.runtimeResult.route.head.actionId,
    records,
    urgentPriorityClass,
    protectedRootPlanInstanceId:
      params.runtimeResult.portfolio.turnPlanCommitment
        ?.sequenceRootPlanInstanceId,
  });
  function currentStepSearch(candidateId: string): TurnRemainderSearchResult {
    return searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: offers.filter((offer) => offer.head.candidateId === candidateId),
      budget: { maximumDepth: 1 },
    });
  }

  return {
    heads,
    coverage,
    actionSet,
    currentStepSearch,
    finish(currentStep) {
      const search =
        currentStep ??
        searchDeterministicRemainderTurnPlans({ entryFrame, offers });
      const selectedLine = search.lines.find(
        (line) => line.lineId === search.selectedLineId,
      );
      const selectedHead = selectedLine?.steps[0]
        ? heads.find(
            (head) => head.candidateId === selectedLine.steps[0]!.candidateId,
          )
        : undefined;
      const selectedPlanInstanceId = selectedHead
        ? records.find(
            (record) => record.head.candidateId === selectedHead.candidateId,
          )?.route.instance.instanceId
        : undefined;
      const liveActionId = params.runtimeResult.route.head.actionId;
      const debug = debugForRunnerPlanner({
        input,
        rulesContext,
        stateIdentity,
        heads,
        records,
        coverage,
        search,
        selectedLine,
        liveActionId,
        selectedHead,
        plannerSchemaVersion: RUNNER_TURN_PLANNER_SHADOW_SCHEMA_VERSION,
        authorityMode: params.authorityMode ?? "shadow",
      });
      return {
        schemaVersion: RUNNER_TURN_PLANNER_SHADOW_SCHEMA_VERSION,
        debug,
        coverage,
        liveActionId,
        ...(selectedHead
          ? { shadowActionId: selectedHead.currentBinding.actionId }
          : {}),
        agreement: selectedHead?.currentBinding.actionId === liveActionId,
        heads: structuredClone(heads),
        lines: structuredClone(search.lines),
        rejectedCurrentSteps: search.rejectedCurrentSteps,
        ...(selectedLine
          ? { selectedLine: structuredClone(selectedLine) }
          : {}),
        ...(selectedHead
          ? { selectedHead: structuredClone(selectedHead) }
          : {}),
        ...(selectedPlanInstanceId ? { selectedPlanInstanceId } : {}),
        headBindings: records.map((record) => ({
          candidateId: record.head.candidateId,
          planInstanceId: record.route.instance.instanceId,
          assessment: structuredClone(record.route.assessment),
          step: structuredClone(record.route.step),
          ...(record.route.continuation
            ? { continuation: structuredClone(record.route.continuation) }
            : {}),
        })),
      };
    },
  };
}

export function runnerCoverageDispositions(params: {
  input: AiDecisionInput;
  existing: readonly NonNullable<
    PlanSchedulerContext["actionDispositions"]
  >[number][];
  candidates: readonly ActionSemanticCandidate[];
  coveredActionIds: ReadonlySet<string>;
}) {
  const dispositions = params.existing
    .filter((entry) => !params.coveredActionIds.has(entry.actionId))
    .map((entry) => structuredClone(entry));
  const classified = new Set([
    ...params.coveredActionIds,
    ...dispositions.map((entry) => entry.actionId),
  ]);
  for (const candidate of params.candidates) {
    if (classified.has(candidate.actionId)) continue;
    const action = params.input.legalActions.find(
      (legalAction) => legalAction.actionId === candidate.actionId,
    );
    const unboundDeckHostSwitch = action?.payload?.cardImplementationEffectKind === "park_and_switch_hosted_deck" &&
      candidate.semanticActionType === "card_ability.trigger";
    const unboundProgramSwap =
      action?.runnerProgramSwapQuote !== undefined &&
      currentRunnerProgramSwapFacts(params.input, action) !== undefined;
    const optionalTrashTarget =
      action?.payload?.runnerProgramTrashBeforeInstall === true
        ? runnerInstallSourceInstanceId(candidate, action)
        : undefined;
    const hasBoundDirectSwap =
      optionalTrashTarget !== undefined &&
      params.input.legalActions.some(
        (alternative) =>
          params.coveredActionIds.has(alternative.actionId) &&
          alternative.payload?.runnerProgramTrashBeforeInstall !== true &&
          currentRunnerProgramSwapFacts(params.input, alternative)?.target
            .instanceId === optionalTrashTarget,
      );
    const isUnboundBreakerSubtypeChange =
      action?.type === "trigger_ability" &&
      action.payload?.runnerAbility === "change_icebreaker_subtype";
    const isUnboundStrategicExchange =
      runnerStrategicExchangeRequiresBoundParent(candidate);
    const runAbilityServerId =
      candidate.semanticActionType.startsWith("card_ability.") &&
      (candidate.effectTargets ?? []).some(
        (target) =>
          target === "make_run" ||
          target === "make_chosen_server_run" ||
          (target.startsWith("make_") && target.endsWith("_run")),
      )
        ? (action?.payload?.accessServerId ??
          action?.payload?.runServerId ??
          action?.payload?.serverId)
        : undefined;
    const runAbilityOwnerModuleId =
      typeof runAbilityServerId === "string"
        ? isRemoteServerId(runAbilityServerId)
          ? ("runner.contest_remote" as const)
          : runAbilityServerId === "hq" ||
              runAbilityServerId === "rd" ||
              runAbilityServerId === "archives"
            ? ("runner.pressure_central" as const)
            : undefined
        : undefined;
    const ownerModuleId = hasBoundDirectSwap
      ? ("runner.rig_and_coverage" as const)
      : unboundProgramSwap || unboundDeckHostSwitch
        ? ("runner.develop_board_and_hand" as const)
        : isUnboundStrategicExchange
          ? ("runner.economy" as const)
          : candidate.semanticActionType.startsWith("search.") ||
              isUnboundBreakerSubtypeChange
            ? ("runner.rig_and_coverage" as const)
            : runAbilityOwnerModuleId
              ? runAbilityOwnerModuleId
              : candidate.semanticActionType === "play.runner_event"
                ? ("runner.develop_board_and_hand" as const)
                : undefined;
    if (!ownerModuleId) continue;
    dispositions.push({
      actionId: candidate.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId,
      evidenceCode: hasBoundDirectSwap
        ? "runner_program_trash_install_has_exact_bound_direct_swap_route"
        : unboundDeckHostSwitch
          ? "runner_deck_host_switch_has_no_current_valuable_destination"
          : unboundProgramSwap
            ? "runner_program_swap_has_no_current_bound_install_route"
          : isUnboundStrategicExchange
            ? "runner_strategic_exchange_requires_current_exact_parent_head"
            : isUnboundBreakerSubtypeChange
              ? "runner_breaker_subtype_change_requires_current_bound_run_coverage_head"
              : runAbilityOwnerModuleId
                ? `runner_card_run_ability_has_no_current_bound_route:${runAbilityServerId}`
                : candidate.semanticActionType.startsWith("search.")
                  ? "runner_search_has_no_current_bound_coverage_or_development_need"
                  : "runner_event_has_no_current_bound_run_or_development_route",
    });
    classified.add(candidate.actionId);
  }
  return dispositions;
}

function headsForRoute(params: {
  semanticActionSetFingerprint: string;
  input: AiDecisionInput;
  stateIdentity: PlanningStateIdentity;
  entryFrame: ProjectedDecisionFrame;
  route: PlanSchedulerPlanningRouteCandidate;
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"];
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
}): TurnPlanningHeadCandidate[] {
  const action = params.input.legalActions.find(
    (candidate) => candidate.actionId === params.route.candidate.actionId,
  );
  const moduleCoverage = runnerTurnPlanningModuleCoverage(
    params.route.instance.moduleId,
  );
  if (!action || !moduleCoverage) return [];
  const invocations = currentTurnPlanningInvocationVariants({
    stateIdentity: params.stateIdentity,
    action,
    candidate: params.route.candidate,
    selectedChoices: params.selectedChoicesForDecision(
      params.input,
      action,
      params.portfolio,
    ),
    allowEngineOnlyTargetRequirements:
      params.route.instance.moduleId === "runner.expose_information",
  });
  if (invocations.length === 0) return [];
  const rootPlanInstanceId = findRootPlanInstanceId(
    params.route.instance.instanceId,
    params.portfolio,
  );
  const campaignCapable =
    moduleCoverage.horizonCapability === "campaign_capable";
  const cleanupProjection = params.route.step.endsGame
    ? { handQualityAdjustment: 0, evidenceCodes: [] }
    : runnerCandidateCleanupProjection(
        params.input,
        params.entryFrame,
        params.route.candidate,
        params.route.instance.moduleState,
      );
  const counterFacts =
    params.route.instance.moduleId === "runner.convert_run_window"
      ? currentPostPassCounterFacts(params.input, action)
      : undefined;
  // The admitted persistent effect is not the common access payoff. Keep its
  // current owner utility and its own milestone, without claiming the run's
  // within-class value again while the actual access is still unresolved.
  const counterMilestone =
    counterFacts?.quote.complete &&
    counterFacts.afterInput &&
    (counterFacts.strengthReduction ?? 0) > 0
      ? turnPlanningFingerprint("runner-post-pass-counter-effect", {
          runId: counterFacts.quote.runId,
          source: counterFacts.source.instanceId,
          target: counterFacts.target.instanceId,
        })
      : undefined;
  const evaluationValues = runnerEvaluationValues(
    params.route.instance.moduleId,
    params.route.stepValue +
      (counterMilestone ? 0 : params.route.assessment.withinClassValue),
    cleanupProjection.handQualityAdjustment,
    params.route.assessment.expectedOutcome.terminal,
  );
  return invocations.map((invocation) => {
    // Ending the run cannot dominate continued access by saving its entry cost.
    const nextMilestoneId =
      counterMilestone ??
      (action.type === "jack_out" &&
      action.timingPoint === "run.jack_out_window"
        ? params.route.candidate.semanticActionType
        : params.route.step.capability.capabilityId);
    const stepFingerprint = turnPlanningFingerprint(
      "runner-planning-head-step",
      {
        moduleId: params.route.instance.moduleId,
        planInstanceId: params.route.instance.instanceId,
        rootPlanInstanceId,
        step: params.route.step,
        invocationKey: invocation.invocationKey,
      },
    );
    const campaignQuote = campaignCapable
      ? runnerCampaignQuote({
          route: params.route,
          stateIdentity: params.stateIdentity,
          rootPlanInstanceId,
          nextMilestoneId,
        })
      : undefined;
    return {
      candidateId: turnPlanningFingerprint("runner-planning-head", {
        sideSafePlanningFingerprint:
          params.stateIdentity.sideSafePlanningFingerprint,
        rootPlanInstanceId,
        planInstanceId: params.route.instance.instanceId,
        stepFingerprint,
        invocationKey: invocation.invocationKey,
      }),
      side: "runner" as const,
      moduleId: params.route.instance.moduleId,
      rootPlanInstanceId,
      nextMilestoneId,
      stepFingerprint,
      horizonCapability: moduleCoverage.horizonCapability,
      instanceHorizon: campaignCapable
        ? ("multi_turn" as const)
        : ("current_turn" as const),
      priorityClass: params.route.assessment.priorityValidation.effectiveClass,
      invocation,
      currentBinding: {
        actionId: action.actionId,
        stateVersion: params.stateIdentity.stateVersion,
        semanticActionSetFingerprint: params.semanticActionSetFingerprint,
        invocationKey: invocation.invocationKey,
      },
      executableWitness: {
        stateVersion: params.stateIdentity.stateVersion,
        sideSafePlanningFingerprint:
          params.stateIdentity.sideSafePlanningFingerprint,
        semanticActionSetFingerprint: params.semanticActionSetFingerprint,
        stepFingerprint,
        invocationKey: invocation.invocationKey,
        quoteIds: campaignQuote ? [campaignQuote.quoteId] : [],
        safetyPolicyVersion: RUNNER_TURN_PLANNER_SHADOW_SCHEMA_VERSION,
        allRouteDefiningChoicesBound: true,
      },
      ...(campaignQuote ? { campaignQuote } : {}),
      evaluationValues,
      valueClaims: runnerMilestoneValueClaims({
        evaluationValues,
        route: params.route,
        rootPlanInstanceId,
        nextMilestoneId,
        invocationKey: invocation.invocationKey,
        ...(counterMilestone ? { counterEffect: true } : {}),
      }),
      evidenceCodes: [
        "runner_current_plan_module_head",
        ...(counterMilestone
          ? ["runner_post_pass_counter_incremental_effect"]
          : []),
        ...cleanupProjection.evidenceCodes,
        `runner_vertical_slice:${moduleCoverage.ownerKind}`,
        ...(params.route.continuation
          ? [
              "runner_run_plan_continuation_integrated_as_domain_context",
              "semantic_continuation_projected_from_current_legal_action",
            ]
          : ["future_projection_not_supported"]),
        `plan_instance:${params.route.instance.instanceId}`,
        `root_plan_instance:${rootPlanInstanceId}`,
        ...params.route.instance.evidenceRefs.map(
          (reference) => reference.code,
        ),
      ],
    };
  });
}

function runnerMilestoneValueClaims(params: {
  evaluationValues: Record<string, number>;
  route: PlanSchedulerPlanningRouteCandidate;
  rootPlanInstanceId: string;
  nextMilestoneId: string;
  invocationKey: string;
  counterEffect?: true;
}): TurnPlanningHeadCandidate["valueClaims"] {
  return Object.entries(params.evaluationValues).flatMap(
    ([dimensionId, amount]) =>
      amount === 0
        ? []
        : [
            {
              claimId: turnPlanningFingerprint("runner-milestone-value-claim", {
                rootPlanInstanceId: params.rootPlanInstanceId,
                nextMilestoneId: params.nextMilestoneId,
                invocationKey: params.invocationKey,
                dimensionId,
              }),
              campaignId: params.rootPlanInstanceId,
              ownerModuleId: params.route.instance.moduleId,
              objectiveKey: params.rootPlanInstanceId,
              componentKey: `${params.nextMilestoneId}:${dimensionId}`,
              evaluationDimensionId: dimensionId,
              aggregationMode: "exclusive" as const,
              contributionKind:
                params.counterEffect && dimensionId === "agenda_progress"
                  ? ("future_flexibility" as const)
                  : ("objective_payoff" as const),
              beforeQuoteId: `before:${params.rootPlanInstanceId}:${params.nextMilestoneId}`,
              afterQuoteId: `after:${params.rootPlanInstanceId}:${params.nextMilestoneId}`,
              amount,
              dependencyKeys: [],
              conflictKeys: [
                `${params.rootPlanInstanceId}:${params.nextMilestoneId}:${dimensionId}`,
              ],
              status: "quoted" as const,
            },
          ],
  );
}

function headsForProjectedSemanticContinuation(params: {
  semanticActionSetFingerprint: string;
  input: AiDecisionInput;
  stateIdentity: PlanningStateIdentity;
  entryFrame: ProjectedDecisionFrame;
  record: RunnerPlanningHeadRecord;
  candidates: readonly ActionSemanticCandidate[];
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"];
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
}): RunnerPlanningHeadRecord[] {
  const continuation = params.record.route.continuation;
  if (!continuation || continuation.trigger !== "action_applied") return [];
  const step: PlanRouteStep = {
    stepId: continuation.continuationId,
    capability: structuredClone(continuation.nextCapability),
    ...(continuation.target
      ? { target: structuredClone(continuation.target) }
      : {}),
    purpose: continuation.purpose,
  };
  return params.candidates.flatMap((candidate) => {
    if (
      matchPlanStepCandidate(
        step,
        candidate,
        [],
        params.stateIdentity.stateVersion,
      ).status !== "compatible"
    ) {
      return [];
    }
    const route: PlanSchedulerPlanningRouteCandidate = {
      instance: structuredClone(params.record.route.instance),
      assessment: structuredClone(params.record.route.assessment),
      step,
      candidate: structuredClone(candidate),
      stepValue: params.record.route.stepValue,
    };
    return headsForRoute({
      input: params.input,
      stateIdentity: params.stateIdentity,
      semanticActionSetFingerprint: params.semanticActionSetFingerprint,
      entryFrame: params.entryFrame,
      route,
      portfolio: params.portfolio,
      selectedChoicesForDecision: params.selectedChoicesForDecision,
    }).map((head) => ({
      head: {
        ...head,
        evidenceCodes: [
          ...head.evidenceCodes.filter(
            (code) => code !== "future_projection_not_supported",
          ),
          "projected_semantic_continuation",
          `continuation_predecessor:${params.record.head.candidateId}`,
        ],
      },
      route,
      dependencyCandidateIds: [params.record.head.candidateId],
    }));
  });
}

function bindRunnerHeadDependencies(
  records: readonly RunnerPlanningHeadRecord[],
): RunnerPlanningHeadRecord[] {
  return records.map((record) => {
    const providerCandidateIds = (
      record.route.dependencyPlanInstanceIds ?? []
    ).flatMap((providerInstanceId) =>
      records
        .filter(
          (candidate) =>
            candidate.route.instance.instanceId === providerInstanceId,
        )
        .map((candidate) => candidate.head.candidateId),
    );
    return {
      ...record,
      dependencyCandidateIds: [
        ...new Set([...record.dependencyCandidateIds, ...providerCandidateIds]),
      ].sort(),
    };
  });
}

function runnerCampaignQuote(params: {
  route: PlanSchedulerPlanningRouteCandidate;
  stateIdentity: PlanningStateIdentity;
  rootPlanInstanceId: string;
  nextMilestoneId: string;
}): CampaignMilestoneQuote {
  const campaignId = turnPlanningFingerprint("runner-campaign", {
    rootPlanInstanceId: params.rootPlanInstanceId,
    moduleId: params.route.instance.moduleId,
    dedupeKey: params.route.instance.dedupeKey,
  });
  return {
    quoteId: turnPlanningFingerprint("runner-campaign-quote", {
      campaignId,
      stateVersion: params.stateIdentity.stateVersion,
      nextMilestoneId: params.nextMilestoneId,
    }),
    campaignId,
    quoteVersion: "runner-campaign-quote-v1",
    basis: {
      kind: "actual_state",
      stateVersion: params.stateIdentity.stateVersion,
      sideSafePlanningFingerprint:
        params.stateIdentity.sideSafePlanningFingerprint,
    },
    currentMilestoneId: params.route.instance.milestone,
    nextMilestoneId: params.nextMilestoneId,
    commitment: "soft",
    remainingValue: boundedRunnerTurnUtility(
      params.route.assessment.withinClassValue + params.route.stepValue,
    ),
    expiresAt: "next_own_turn",
    revalidationCodes: [
      "runner_domain_plan_revalidated",
      "runner_run_context_revalidated",
    ],
  };
}

function runnerPlanHandDispositions(
  input: AiDecisionInput,
): ReadonlyMap<string, ProjectedHandDisposition> {
  return new Map(
    input.playerView.own.gripOrHq.flatMap((card) => {
      const disposition = runnerCoveragePlanHandDisposition(input, card);
      return disposition ? [[card.instanceId, disposition] as const] : [];
    }),
  );
}

function runnerCandidateCleanupProjection(
  input: AiDecisionInput,
  entryFrame: ProjectedDecisionFrame,
  candidate: ActionSemanticCandidate,
  moduleState: unknown,
): {
  handQualityAdjustment: number;
  evidenceCodes: string[];
} {
  try {
    const delta = certifiedTurnProjectionDeltaFromCandidate({
      frame: entryFrame,
      candidate,
      currentStepProjection:
        boundRunnerCleanupDiscard(input, candidate, moduleState) ??
        boundCurrentStepProjection(input, candidate),
    });
    const projected = applyCertifiedTurnProjectionDelta(entryFrame, delta);
    if (
      projected.actionCapacityLedger.unrestricted.maximum > 0 ||
      projected.actionCapacityLedger.restrictedTokens.some(
        (token) => token.remaining > 0,
      )
    ) {
      return {
        handQualityAdjustment: 0,
        evidenceCodes: [
          "runner_cleanup_projection:future_action_capacity_remains",
        ],
      };
    }
    const requiredDiscards =
      projected.projectedCleanup.requiredDiscardRange.minimum;
    const protectedKnownCards = projected.ownHand.dispositions.filter(
      (entry) =>
        entry.disposition === "current_plan_route" ||
        entry.disposition === "support_for_need" ||
        entry.disposition === "campaign_hold",
    ).length;
    const unavoidableProtectedDiscards = Math.max(
      0,
      requiredDiscards -
        Math.max(0, projected.ownHand.count.minimum - protectedKnownCards),
    );
    const handQualityAdjustment = -(
      requiredDiscards * 500 +
      unavoidableProtectedDiscards * 2_000
    );
    return {
      handQualityAdjustment,
      evidenceCodes: [
        "runner_cleanup_projection:certified_turn_end",
        `runner_cleanup_projection:required_discards:${requiredDiscards}`,
        `runner_cleanup_projection:protected_known_cards:${protectedKnownCards}`,
        `runner_cleanup_projection:unavoidable_protected_discards:${unavoidableProtectedDiscards}`,
      ],
    };
  } catch {
    return {
      handQualityAdjustment: 0,
      evidenceCodes: ["runner_cleanup_projection:not_certified"],
    };
  }
}

function deduplicateHeadRecords<
  T extends {
    head: TurnPlanningHeadCandidate;
    route: PlanSchedulerPlanningRouteCandidate;
  },
>(records: readonly T[]): T[] {
  const unique = [
    ...[...records]
      .sort(
        (left, right) =>
          compareValidatedPlanAssessments(
            left.route.assessment,
            right.route.assessment,
          ) ||
          comparePlanIdentities(left.route.instance, right.route.instance) ||
          left.head.candidateId.localeCompare(right.head.candidateId),
      )
      .reduce((byKey, record) => {
        const key = [
          record.head.currentBinding.actionId,
          record.head.moduleId,
          record.head.invocation.invocationKey,
        ].join(":");
        if (!byKey.has(key)) byKey.set(key, record);
        return byKey;
      }, new Map<string, T>())
      .values(),
  ];
  const authoritativeModuleByActionId = new Map<string, PlanModuleId>();
  for (const record of unique) {
    if (
      !authoritativeModuleByActionId.has(record.head.currentBinding.actionId)
    ) {
      authoritativeModuleByActionId.set(
        record.head.currentBinding.actionId,
        record.head.moduleId,
      );
    }
  }
  return unique.filter(
    (record) =>
      authoritativeModuleByActionId.get(record.head.currentBinding.actionId) ===
      record.head.moduleId,
  );
}

function offersForHeads(params: {
  input: AiDecisionInput;
  moduleSelectedActionId: string;
  records: readonly RunnerPlanningHeadRecord[];
  urgentPriorityClass: string | undefined;
  protectedRootPlanInstanceId: string | undefined;
}): TurnRemainderSearchOffer[] {
  const heads = params.records.map((record) => record.head);
  const candidateIdsByActionId = new Map<string, string[]>();
  for (const head of heads) {
    candidateIdsByActionId.set(head.currentBinding.actionId, [
      ...(candidateIdsByActionId.get(head.currentBinding.actionId) ?? []),
      head.candidateId,
    ]);
  }
  const urgentHeadIds = params.urgentPriorityClass
    ? heads
        .filter((head) => head.priorityClass === params.urgentPriorityClass)
        .map((head) => head.candidateId)
    : [];
  return params.records.flatMap((record) => {
    const head = record.head;
    const candidate = record.route.candidate;
    if (candidate.actionId !== head.currentBinding.actionId)
      throw new PlanResolutionFailure("stale_or_future_action_reference", {
        side: params.input.side,
        stateVersion: params.input.playerView.stateVersion,
        timingPoint: params.input.playerView.timingPoint,
        legalActionTypes: params.input.legalActions.map((a) => a.type),
        unresolvedActionIds: [head.currentBinding.actionId],
        owner: "continuation",
        removalCondition:
          "Project the exact candidate already bound by this materialized owner route.",
      });
    const currentStepProjection =
      boundOptionalGripInstallProjection(
        params.input,
        params.input.legalActions.find(
          (a) => a.actionId === candidate.actionId,
        )!,
        record.route.instance.moduleState,
      ) ??
      boundRunnerCleanupDiscard(params.input, candidate, record.route.instance.moduleState) ??
      boundHandDiscardProjection(
        params.input,
        record.route.instance.moduleState,
      ) ??
      boundStackInspectionProjection(
        params.input,
        record.route.instance.moduleState,
      ) ??
      boundRunnerLeavePlayProjection(params.input, candidate) ??
      boundRunSpendDeclarationProjection(record.route.instance.moduleState) ??
      boundRunnerRdReorderProjection(
        params.input,
        record.route.instance.moduleState,
      ) ??
      boundRunStartExposureProjection(
        params.input,
        record.route.instance.moduleState,
      ) ??
      boundCurrentStepProjection(params.input, candidate, undefined, {
        terminalWin: record.route.step.endsGame === true &&
          record.route.instance.moduleId === "runner.secure_terminal_win",
      });
    const dependencyVariants =
      record.dependencyCandidateIds.length > 0
        ? [record.dependencyCandidateIds]
        : params.urgentPriorityClass &&
            head.rootPlanInstanceId !== params.protectedRootPlanInstanceId &&
            head.priorityClass !== params.urgentPriorityClass
          ? urgentHeadIds.map((candidateId) => [candidateId])
          : [[]];
    return dependencyVariants.map((dependencyCandidateIds) => {
      const priorityCoverage = priorityCoverageForHead(
        params.urgentPriorityClass,
      );
      const boundary =
        boundaryForRunnerCandidate(params.input, candidate) ??
        semanticContinuationReplanningBoundary(params.input, candidate, head);
      const commutativeKey = boundary
        ? undefined
        : commutativeGroupKey(candidate);
      return {
        head,
        candidate,
        ...(record.route.step.endsGame ? { endsGame: true as const } : {}),
        moduleCandidatePreferenceRank:
          head.currentBinding.actionId === params.moduleSelectedActionId
            ? 1
            : 0,
        obligationSignature:
          priorityCoverage.requiredObligationIds.join(",") || "no_urgent",
        priorityCoverage,
        continuationScope: "same_root",
        ...(dependencyCandidateIds.length > 0
          ? { dependencyCandidateIds, rootEligible: false }
          : {}),
        incompatibleCandidateIds: (
          candidateIdsByActionId.get(head.currentBinding.actionId) ?? []
        )
          .filter((candidateId) => candidateId !== head.candidateId)
          .sort(),
        ...(commutativeKey
          ? {
              commutativeGroupKey: commutativeKey,
              commutativityCertified: true,
            }
          : {}),
        ...(boundary ? { boundaryAfter: boundary } : {}),
        ...(currentStepProjection ? { currentStepProjection } : {}),
      };
    });
  });
}

function semanticContinuationReplanningBoundary(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  head: TurnPlanningHeadCandidate,
): BoundaryActionAssessment | undefined {
  if (
    !head.evidenceCodes.includes("semantic_continuation_requires_real_state")
  ) {
    return undefined;
  }
  const remainingActions = Math.max(
    0,
    input.playerView.own.clicks - (candidate.costProfile.clickCost ?? 0),
  );
  return assessTurnObservationBoundary({
    boundaryKind: "projected_plan_discovery_required",
    remainingActionCapacity: {
      minimum: remainingActions,
      maximum: remainingActions,
    },
    residualTurnValueBasis: "remaining_capacity",
    immediateOutcomeCodes: [
      "semantic_continuation_source_state_changed",
      "current_legal_action_rematerialization_required",
    ],
    uncertainty: [{ code: "post_action_capability_revalidation_required" }],
    assumptionIds: ["semantic_continuation_requires_current_engine_action"],
  });
}

function boundaryForRunnerCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): BoundaryActionAssessment | undefined {
  const remainingActionCapacity = {
    minimum: Math.max(
      0,
      input.playerView.own.clicks - (candidate.costProfile.clickCost ?? 0),
    ),
    maximum: Math.max(
      0,
      input.playerView.own.clicks - (candidate.costProfile.clickCost ?? 0),
    ),
  };
  if (
    candidate.semanticActionType === "turn_flow.pass_restricted_install_window"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "opponent_response_window",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["runner_restricted_install_priority_passed"],
      uncertainty: [{ code: "next_priority_requires_current_legal_actions" }],
    });
  }
  if (
    candidate.actionType === "draw_card" ||
    (candidate.economyProjection?.cardsDrawn ?? 0) > 0
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity,
      residualTurnValueBasis: "hand_quality_distribution",
      immediateOutcomeCodes: ["runner_draw_identity_observed"],
      uncertainty: [{ code: "post_draw_replanning_required" }],
      assumptionIds: ["runner_draw_route_executable"],
    });
  }
  if (
    candidate.semanticActionType === "run.start" ||
    candidate.actionType === "initiate_run"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "opponent_response_window",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["runner_run_declared"],
      uncertainty: [{ code: "corp_rez_and_response_unknown" }],
      assumptionIds: ["runner_run_route_executable"],
    });
  }
  if (
    input.legalActions.find((a) => a.actionId === candidate.actionId)
      ?.runnerStrengthBoostQuote?.mode === "die"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "public_random_outcome",
      remainingActionCapacity,
      residualTurnValueBasis: "public_outcome_distribution",
      immediateOutcomeCodes: ["runner_strength_support_roll_observed"],
      uncertainty: [{ code: "post_random_replanning_required" }],
      assumptionIds: ["runner_strength_support_all_outcomes_preserve_parent"],
    });
  }
  if (
    candidate.semanticActionType.startsWith("run.") ||
    candidate.semanticActionType.startsWith("access.") ||
    candidate.semanticActionType.startsWith("breaker.") ||
    candidate.semanticActionType.startsWith("icebreaker.")
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "engine_continuation",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["runner_run_step_applied"],
      uncertainty: [{ code: "run_state_revalidation_required" }],
      assumptionIds: ["runner_run_plan_context_current"],
    });
  }
  if (
    candidate.semanticActionType === "install.card" &&
    candidate.functionalEffects?.some(
      (effect) =>
        effect.kind === "topdeck_info" &&
        effect.scope === "stack" &&
        effect.timing === "install",
    )
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity,
      residualTurnValueBasis: "hand_quality_distribution",
      immediateOutcomeCodes: ["runner_installed_stack_inspection_opened"],
      uncertainty: [
        { code: "inspected_stack_identities_and_acquisition_unknown" },
      ],
      assumptionIds: ["current_install_route_opens_private_stack_inspection"],
    });
  }
  const delayedInstallBoundary = runnerDelayedInstallReplanningBoundary(
    input,
    candidate,
    remainingActionCapacity,
  );
  if (delayedInstallBoundary) return delayedInstallBoundary;
  if ((candidate.costProfile.hostedCreditCost ?? 0) > 0) {
    return assessTurnObservationBoundary({
      boundaryKind: "projected_plan_discovery_required",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["runner_install_payment_pool_consumed"],
      uncertainty: [
        { code: "post_install_payment_pool_revalidation_required" },
      ],
      assumptionIds: ["current_engine_install_payment_binding_exact"],
    });
  }
  if (
    candidate.randomBadPublicityModel?.randomOutcome ||
    candidate.actionCapacityProjection?.reliability === "random"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "public_random_outcome",
      remainingActionCapacity,
      residualTurnValueBasis: "public_outcome_distribution",
      immediateOutcomeCodes: ["runner_public_random_result_observed"],
      uncertainty: [{ code: "post_random_replanning_required" }],
      assumptionIds: ["runner_random_route_executable"],
    });
  }
  return undefined;
}

function commutativeGroupKey(
  candidate: ActionSemanticCandidate,
): string | undefined {
  if (
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.sourceKind === "basic_action"
  ) {
    return "runner-basic-credit";
  }
  if (
    candidate.semanticActionType === "install.card" &&
    candidate.costProfile.costKnownStatus === "known" &&
    (candidate.costProfile.hostedCreditCost ?? 0) === 0
  ) {
    return "runner-independent-current-install";
  }
  return undefined;
}

function highestUrgentPriorityClass(
  heads: readonly TurnPlanningHeadCandidate[],
): string | undefined {
  return heads
    .map((head) => head.priorityClass)
    .filter((priorityClass) => ["P1", "P2", "P3"].includes(priorityClass))
    .sort()[0];
}

function priorityCoverageForHead(
  urgentPriorityClass: string | undefined,
): PriorityCoverage {
  if (!urgentPriorityClass) {
    return {
      requiredObligationIds: [],
      satisfiedObligationIds: [],
      violatedObligationIds: [],
      deferredObligationIds: [],
    };
  }
  const obligationId = `priority-band:${urgentPriorityClass}`;
  return {
    requiredObligationIds: [obligationId],
    satisfiedObligationIds: [obligationId],
    violatedObligationIds: [],
    deferredObligationIds: [],
  };
}

function findRootPlanInstanceId(
  instanceId: string,
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"],
): string {
  let current = portfolio.instances.find(
    (instance) => instance.instanceId === instanceId,
  );
  const visited = new Set<string>();
  while (current?.parentInstanceId && !visited.has(current.instanceId)) {
    visited.add(current.instanceId);
    current = portfolio.instances.find(
      (instance) => instance.instanceId === current?.parentInstanceId,
    );
  }
  return current?.instanceId ?? instanceId;
}
