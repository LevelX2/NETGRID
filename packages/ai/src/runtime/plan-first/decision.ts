import { boundCorpPaidBreakCountertraceBid } from "../../corp/defense/paid-break-countertrace";
import type { scoreBluffVariation } from "../../corp/score/score-bluff-variation";
import {
  type AiDecisionInput,
  type AiTurnPlanningDebug,
  type AiDecision,
  AI_DECISION_DEBUG_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type {
  PlanSchedulerContext,
  PlanSchedulerResult,
  SidePlanRegistry,
} from "../../plans/plan-scheduler";
import type { PlanFirstLiveDependencies } from "./contracts";
import type { AiDecisionRuntimeOptions } from "../choose-ai-action";
import {
  type RunnerCentralAccessVariation,
  runnerCentralAccessVariationCommand,
} from "../../plans/runner-central-access-variation";
import { boundRulesRunnerTraceStartChoices } from "../../runner/run-window/run-window-trace-continuation";
import { boundCorpSubroutineModeTraceChoices } from "../../corp/defense/subroutine-mode-trace-binding";
import { boundCorpPunishTraceChoices } from "../../corp/punish/punish-trace-binding";
import { assessTraceBidCandidates } from "../trace-bid-assessment";
import { latestTraceContext } from "../trace-context";
import { assessSecretGuessCandidates } from "../secret-guess-assessment";
import { runnerRunWindowEncounterRequiredHandFloor } from "../../runner/run-window/run-window-assessment";
import { activeRunRootPlan } from "../../runner/run-window/run-window-origin";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { semanticRuntimeDecisionDebugTopLevelWhyNot } from "../../diagnostics/semantic-runtime-decision-debug";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { planFirstDecisionDebug } from "../plan-first-decision-debug";
import { planDecisionWindowKindForSemantic } from "./windows";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { AiDecisionInputWithDeckCapabilities } from "../ai-decision-input";
import { buildCorpAgendaTurnPlanningSlice } from "../../corp/score/corp-agenda-turn-planning";

export function decisionFromScheduler(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  context: PlanSchedulerContext,
  result: PlanSchedulerResult,
  registry: SidePlanRegistry,
  dependencies: PlanFirstLiveDependencies,
  options: AiDecisionRuntimeOptions,
  turnPlanningDebug?: AiTurnPlanningDebug,
  runnerAccessVariation?: RunnerCentralAccessVariation,
  bluffVariation?: ReturnType<typeof scoreBluffVariation>,
): AiDecision {
  const randomizedIceInstallNearTie =
    result.lane === "plan"
      ? result.engineRandomizedIceInstallNearTie
      : undefined;
  const actionId =
    result.lane === "plan" ? result.route.head.actionId : result.actionId;
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === actionId,
  );
  if (!action) throw new Error("plan_first_selected_action_not_legal");
  const pendingChoice = input.playerView.pendingChoice;
  const boundTraceChoices =
    result.lane === "engine_window"
      ? (boundRulesRunnerTraceStartChoices(input, action, result.origin) ??
        boundCorpSubroutineModeTraceChoices(
          input,
          action,
          result.origin,
          result.portfolio,
        ) ??
        boundCorpPaidBreakCountertraceBid(
          input,
          action,
          result.origin,
          result.portfolio,
        ) ??
        boundCorpPunishTraceChoices(
          input,
          action,
          result.origin,
          result.portfolio,
        ))
      : undefined;
  const traceBidAssessment =
    pendingChoice && !boundTraceChoices
      ? assessTraceBidCandidates(
          input,
          pendingChoice,
          latestTraceContext(input),
        )
      : undefined;
  const randomizedBidAssessment =
    (pendingChoice
      ? assessSecretGuessCandidates(input, pendingChoice)
      : undefined) ?? traceBidAssessment;
  const selectedChoices = randomizedIceInstallNearTie
    ? undefined
    : (boundTraceChoices ??
      (randomizedBidAssessment
        ? randomizedBidAssessment.candidates.length === 1
          ? {
              choiceId: pendingChoice!.choiceId,
              selectedOptionIds: [randomizedBidAssessment.selectedOptionId],
            }
          : undefined
        : dependencies.selectedChoicesForDecision(
            input,
            action,
            result.portfolio,
          )));
  const planId =
    result.lane === "plan"
      ? result.selectedAssessment.instanceId
      : result.origin.leafPlanInstanceId;
  const planKind =
    result.lane === "plan"
      ? result.portfolio.instances.find(
          (instance) => instance.instanceId === planId,
        )?.moduleId
      : (result.portfolio?.instances.find(
          (instance) => instance.instanceId === planId,
        )?.moduleId ?? "engine_window");
  const selectedPlanActionAssessment =
    result.lane === "plan"
      ? (
          result.portfolio.instances.find(
            (instance) => instance.instanceId === planId,
          )?.moduleState as
            | {
                signal?: {
                  actionAssessments?: Record<
                    string,
                    {
                      admissible: boolean;
                      value?: number;
                      evidenceCodes: string[];
                    }
                  >;
                };
              }
            | undefined
        )?.signal?.actionAssessments?.[actionId]
      : undefined;
  const planEvidence =
    result.lane === "plan"
      ? [
          `plan_module:${planKind ?? "unknown"}`,
          `plan_step_id:${result.route.step.stepId}`,
          `plan_step_capability:${result.route.step.capability.capabilityId}`,
          `plan_priority_class:${result.selectedAssessment.priorityValidation.effectiveClass}`,
          `plan_priority_reason:${result.selectedAssessment.priorityClaim.reasonCode}`,
          ...result.selectedAssessment.priorityValidation.reasonCodes.map(
            (code) => `plan_priority_validation:${code}`,
          ),
          ...(result.selectedAssessment.priorityValidation
            .delegatedFromPlanInstanceId
            ? [
                `plan_priority_delegated_from:${result.selectedAssessment.priorityValidation.delegatedFromPlanInstanceId}`,
              ]
            : []),
          ...(result.selectedAssessment.priorityValidation.needId
            ? [
                `plan_priority_need:${result.selectedAssessment.priorityValidation.needId}`,
              ]
            : []),
          `plan_within_class_value:${result.selectedAssessment.withinClassValue}`,
          ...result.selectedAssessment.evidenceCodes.map(
            (code) => `plan_assessment_evidence:${code}`,
          ),
          ...(selectedPlanActionAssessment
            ? [
                `plan_action_assessment_admissible:${selectedPlanActionAssessment.admissible}`,
                ...(selectedPlanActionAssessment.value !== undefined
                  ? [
                      `plan_action_assessment_value:${selectedPlanActionAssessment.value}`,
                    ]
                  : []),
                ...selectedPlanActionAssessment.evidenceCodes.map(
                  (code) => `plan_action_assessment_evidence:${code}`,
                ),
              ]
            : []),
        ]
      : [];
  const previewEvidence =
    options.persistTacticalPlanMemory === false
      ? ["resident_plan_portfolio_preview_only:true"]
      : [];
  const blockedPortfolioEvidence =
    result.lane === "plan"
      ? result.portfolio.instances
          .filter((instance) => instance.viability === "blocked")
          .flatMap((instance) => [
            `plan_portfolio_blocked:${instance.instanceId}`,
            ...instance.evidenceRefs.map(
              (reference) =>
                `plan_portfolio_blocked_evidence:${instance.instanceId}:${reference.code}`,
            ),
            ...instance.blockers.map(
              (blocker) =>
                `plan_portfolio_blocker:${instance.instanceId}:${blocker.code}`,
            ),
          ])
      : [];
  const evidence = [
    "plan_first_runtime:true",
    `plan_first_lane:${result.lane}`,
    `plan_first_root:${
      result.lane === "plan"
        ? (result.portfolio.rootForegroundInstanceId ?? planId)
        : result.origin.rootPlanInstanceId
    }`,
    `plan_first_executor:${planId}`,
    ...planEvidence,
    ...previewEvidence,
    ...blockedPortfolioEvidence,
    ...result.diagnostics.map(
      (event) =>
        `plan_scheduler:${event.stage}:${event.code}:${event.instanceId ?? "none"}`,
    ),
  ];
  const debugActionWindow = input.legalActions.slice(0, 32);
  if (!debugActionWindow.some((candidate) => candidate.actionId === actionId)) {
    debugActionWindow[debugActionWindow.length - 1] = action;
  }
  const actionAlternatives = debugActionWindow.map((alternative, index) => {
    const randomizedCandidate =
      (
        runnerAccessVariation?.candidates ??
        randomizedIceInstallNearTie?.candidates
      )?.some((candidate) => candidate.actionId === alternative.actionId) ??
      false;
    const selected =
      runnerAccessVariation === undefined &&
      randomizedIceInstallNearTie === undefined &&
      alternative.actionId === actionId;
    const semanticCandidate = candidates.find(
      (candidate) => candidate.actionId === alternative.actionId,
    );
    const actionDisposition = context.actionDispositions?.find(
      (disposition) => disposition.actionId === alternative.actionId,
    );
    const planActionAssessment =
      result.lane === "plan"
        ? (
            result.portfolio.instances.find(
              (instance) => instance.instanceId === planId,
            )?.moduleState as
              | {
                  signal?: {
                    actionAssessments?: Record<
                      string,
                      {
                        admissible: boolean;
                        value?: number;
                        evidenceCodes: string[];
                      }
                    >;
                  };
                }
              | undefined
          )?.signal?.actionAssessments?.[alternative.actionId]
        : undefined;
    // The owner revalidates the paid continuation after the local ICE check.
    const encounterExclusion =
      planActionAssessment?.admissible !== true &&
      input.side === "runner" &&
      (alternative.type === "pump_breaker" ||
        alternative.type === "break_subroutine")
        ? dependencies.runnerEncounterActionExclusion(
            input,
            alternative,
            runnerRunWindowEncounterRequiredHandFloor(
              activeRunRootPlan(result.portfolio, input),
              input,
            ),
          )
        : undefined;
    const rejectionEvidence = encounterExclusion
      ? [
          `encounter_action_excluded:${encounterExclusion.key}`,
          ...encounterExclusion.reason
            .split("|")
            .map((entry) => entry.trim())
            .filter(Boolean),
        ]
      : [];
    const planActionAssessmentEvidence = planActionAssessment
      ? [
          `plan_action_assessment_admissible:${planActionAssessment.admissible}`,
          ...(planActionAssessment.value !== undefined
            ? [`plan_action_assessment_value:${planActionAssessment.value}`]
            : []),
          ...planActionAssessment.evidenceCodes.map(
            (code) => `plan_action_assessment_evidence:${code}`,
          ),
        ]
      : [];
    const candidateTargets = semanticCandidate
      ? candidateTargetIds(semanticCandidate)
      : [];
    const sourceDefinitionTargetId =
      semanticCandidate?.sourceDefinitionId !== undefined
        ? String(semanticCandidate.sourceDefinitionId)
        : undefined;
    const relatedResidentPlans = (result.portfolio?.instances ?? []).filter(
      (instance) =>
        instance.instanceId !== planId &&
        instance.target !== undefined &&
        ((instance.target.kind === "server" &&
          candidateTargets.includes(instance.target.id)) ||
          (instance.target.kind === "bank" &&
            (sourceDefinitionTargetId === instance.target.id ||
              semanticCandidate?.sourceCardId === instance.target.id)) ||
          (instance.target.kind === "card" &&
            sourceDefinitionTargetId === instance.target.id)),
    );
    const residentPlanEvidence = relatedResidentPlans.flatMap((instance) => [
      `candidate_plan:${instance.instanceId}:${instance.viability}`,
      ...instance.evidenceRefs.map(
        (reference) => `candidate_plan_evidence:${reference.code}`,
      ),
      ...instance.blockers.map(
        (blocker) => `candidate_plan_blocker:${blocker.code}`,
      ),
    ]);
    const planRouteEvidence = (result.portfolio?.instances ?? []).flatMap(
      (instance) => {
        const moduleState = instance.moduleState as
          | {
              kind?: unknown;
              signal?: {
                runActionEvidence?: Record<string, string[]>;
                runActionExclusions?: Record<string, string[]>;
                runActionAssessments?: Record<
                  string,
                  {
                    evidenceCodes?: string[];
                  }
                >;
              };
            }
          | undefined;
        if (moduleState?.kind === "central_pressure") {
          return [
            ...(moduleState.signal?.runActionEvidence?.[alternative.actionId] ??
              []),
            ...(!selected
              ? (moduleState.signal?.runActionExclusions?.[
                  alternative.actionId
                ] ?? [])
              : []),
          ];
        }
        if (moduleState?.kind === "remote_contest") {
          return (
            moduleState.signal?.runActionAssessments?.[alternative.actionId]
              ?.evidenceCodes ?? []
          );
        }
        return [];
      },
    );
    const planRouteDiagnostic = (result.portfolio?.instances ?? [])
      .flatMap((instance) => {
        const moduleState = instance.moduleState as
          | {
              kind?: unknown;
              signal?: {
                runActionRouteDiagnostics?: Record<
                  string,
                  {
                    rawRouteScore: number;
                    opportunityCost: number;
                    effectiveRouteScore: number;
                  }
                >;
                runActionAssessments?: Record<
                  string,
                  {
                    routeDiagnostic?: {
                      rawRouteScore: number;
                      opportunityCost: number;
                      effectiveRouteScore: number;
                    };
                  }
                >;
              };
            }
          | undefined;
        const diagnostic =
          moduleState?.kind === "central_pressure"
            ? moduleState.signal?.runActionRouteDiagnostics?.[
                alternative.actionId
              ]
            : moduleState?.kind === "remote_contest"
              ? moduleState.signal?.runActionAssessments?.[alternative.actionId]
                  ?.routeDiagnostic
              : undefined;
        return diagnostic ? [diagnostic] : [];
      })
      .sort(
        (left, right) =>
          right.effectiveRouteScore - left.effectiveRouteScore ||
          right.rawRouteScore - left.rawRouteScore,
      )[0];
    return {
      rank: index + 1,
      actionId: alternative.actionId,
      actionType: alternative.type,
      label: alternative.label,
      source: String(alternative.source),
      selected,
      ...(planRouteDiagnostic
        ? {
            score: planRouteDiagnostic.effectiveRouteScore,
            scoreBreakdown: [
              {
                key: "run_route_raw_score",
                label: "Run route before card opportunity cost",
                value: planRouteDiagnostic.rawRouteScore,
              },
              {
                key: "consumable_run_opportunity_cost",
                label: "Consumable run-card opportunity cost",
                value: -planRouteDiagnostic.opportunityCost,
              },
            ],
          }
        : {}),
      ...(encounterExclusion ||
      actionDisposition ||
      planActionAssessment?.admissible === false
        ? { excluded: true }
        : {}),
      ...(selected
        ? {
            whyChosen: [
              `selected_by_plan:${planId}`,
              ...(result.lane === "plan"
                ? [
                    `selected_for_step:${result.route.step.capability.capabilityId}`,
                  ]
                : []),
              ...planRouteEvidence,
              ...planActionAssessmentEvidence,
            ],
          }
        : randomizedCandidate
          ? {
              whyNot: [
                `pending_engine_randomized_selection:${planId}`,
                ...planActionAssessmentEvidence,
              ],
            }
          : {
              whyNot: [
                ...(encounterExclusion
                  ? rejectionEvidence
                  : actionDisposition
                    ? [
                        `${actionDisposition.disposition}:${actionDisposition.ownerModuleId}:${actionDisposition.evidenceCode}`,
                        ...residentPlanEvidence,
                        ...planRouteEvidence,
                        ...planActionAssessmentEvidence,
                      ]
                    : [
                        `not_selected_by_plan:${planId}`,
                        ...residentPlanEvidence,
                        ...planRouteEvidence,
                        ...planActionAssessmentEvidence,
                      ]),
              ],
            }),
    };
  });
  const topLevelWhyNot =
    semanticRuntimeDecisionDebugTopLevelWhyNot(actionAlternatives);
  const runtimeWhyNotSection =
    topLevelWhyNot.length > 0
      ? [
          {
            id: "runtime_why_not",
            title: "Runtime why not",
            items: topLevelWhyNot,
          },
        ]
      : [];
  const corpHandInventoryFacts =
    input.side === "corp"
      ? (context.domain as CorpPlanDomain | undefined)?.handInventoryFacts
      : undefined;
  const corpHandInventorySection = corpHandInventoryFacts
    ? [
        {
          id: "corp_hand_inventory",
          title: "Corp-private hand inventory",
          items: [
            `authority:${corpHandInventoryFacts.authority}`,
            `selection_influence:${corpHandInventoryFacts.selectionInfluence}`,
            `pressure:${corpHandInventoryFacts.pressure.status}|hand:${corpHandInventoryFacts.pressure.handSize}|maximum:${corpHandInventoryFacts.pressure.maximumHandSize}|available_slots:${corpHandInventoryFacts.pressure.availableSlots}|overflow:${corpHandInventoryFacts.pressure.overflowCount}`,
            `cleanup:hand_if_end_now:${corpHandInventoryFacts.cleanupProjection.handSizeIfTurnEndedNow}|required_discards:${corpHandInventoryFacts.cleanupProjection.requiredDiscardsIfTurnEndedNow}|single_draw_increases_discard:${corpHandInventoryFacts.cleanupProjection.singleCardDrawWouldIncreaseDiscard}`,
            ...corpHandInventoryFacts.records.map(
              (record) =>
                `${record.sourceInstanceId}|definition:${record.sourceDefinitionId}|duplicates:${record.duplicateCount}|actions:${record.legalActionIds.join(",") || "none"}|claims:${
                  record.domainClaims
                    .map(
                      (claim) =>
                        `${claim.ownerModuleId}:${claim.readiness}:${claim.planInstanceId}`,
                    )
                    .join(",") || "none"
                }|dispositions:${record.dispositions.join(",") || "none"}`,
            ),
          ],
        },
      ]
    : [];
  const corpDrawArbitrations =
    input.side === "corp"
      ? ((context.domain as CorpPlanDomain | undefined)?.drawArbitrations ?? [])
      : [];
  const corpDrawArbitrationSection =
    corpDrawArbitrations.length > 0
      ? [
          {
            id: "corp_draw_arbitration",
            title: "Corp-private draw admission",
            items: corpDrawArbitrations.map(
              (assessment) =>
                `${assessment.routeId}|action:${assessment.actionId}|purpose:${assessment.purpose}|priority:${assessment.priorityClass}|attempts:${assessment.remainingAttempts}|net_hand:${assessment.netHandDelta}|projected_overflow:${assessment.projectedEndTurnOverflow}|capacity_release:${assessment.exactCapacityReleaseActionIds.join(",") || "none"}|disposition:${assessment.disposition}`,
            ),
          },
        ]
      : [];
  const planFirstDecision = planFirstDecisionDebug({
    input,
    context,
    result,
    action,
    planId,
    assessmentEvidenceCodes: planEvidence,
    planWindowKind: planDecisionWindowKindForSemantic(
      result.lane === "plan" ? result.route.head.semanticActionType : "",
    ),
    ...(turnPlanningDebug ? { turnPlanningDebug } : {}),
  });
  const detailSections =
    result.lane === "plan"
      ? [
          {
            id: "plan_execution",
            title: "Plan execution",
            items: [
              `instance:${planId}`,
              `module:${planKind ?? "unknown"}`,
              `step:${result.route.step.stepId}`,
              `capability:${result.route.step.capability.capabilityId}`,
              `purpose:${planFirstDecision.route?.purpose ?? result.route.step.purpose}`,
              `priority_class:${result.selectedAssessment.priorityValidation.effectiveClass}`,
              `priority_reason:${result.selectedAssessment.priorityClaim.reasonCode}`,
              `within_class_value:${result.selectedAssessment.withinClassValue}`,
              ...result.selectedAssessment.evidenceCodes.map(
                (code) => `assessment_evidence:${code}`,
              ),
            ],
          },
          {
            id: "plan_portfolio",
            title: "Resident plan portfolio",
            items: result.portfolio.instances.flatMap((instance) => [
              `${instance.instanceId}|module:${instance.moduleId}|phase:${instance.phase}|viability:${instance.viability}`,
              ...instance.blockers.map(
                (blocker) =>
                  `${instance.instanceId}|blocker:${blocker.code}|owner:${blocker.owner}|removable:${blocker.removable}`,
              ),
              ...instance.evidenceRefs.map(
                (reference) =>
                  `${instance.instanceId}|evidence:${reference.code}|source:${reference.source}`,
              ),
            ]),
          },
          {
            id: "plan_action_routes",
            title: "Plan action routes",
            items: actionAlternatives.flatMap((alternative) =>
              alternative.selected
                ? [
                    `selected:${alternative.actionId}|${
                      "whyChosen" in alternative
                        ? alternative.whyChosen.join("|")
                        : ""
                    }`,
                  ]
                : [
                    `rejected:${alternative.actionId}|${
                      "whyNot" in alternative
                        ? alternative.whyNot.join("|")
                        : ""
                    }`,
                  ],
            ),
          },
          ...corpHandInventorySection,
          ...corpDrawArbitrationSection,
          ...runtimeWhyNotSection,
        ]
      : [
          {
            id: "engine_window",
            title: "Engine window",
            items: [`leaf_plan:${planId}`, `selected_action:${actionId}`],
          },
          ...corpHandInventorySection,
          ...corpDrawArbitrationSection,
          ...runtimeWhyNotSection,
        ];
  const decisionBase = {
    reasonCode:
      result.lane === "plan"
        ? `plan_first.${planKind ?? "unknown"}`
        : planKind !== "engine_window"
          ? `plan_first.${planKind}`
          : "plan_first.engine_window",
    explanation:
      result.lane === "plan"
        ? `Plan ${planKind ?? planId} materialized the current ${result.route.head.semanticActionType} route.`
        : "The engine/window lane resolved the sole current mandatory action.",
    consideredActionIds: input.legalActions.map(
      (alternative) => alternative.actionId,
    ),
    fallbackUsed: false,
    confidence: 1,
    evidence,
    decisionDebug: {
      schemaVersion: AI_DECISION_DEBUG_SCHEMA_VERSION,
      aiLevel: difficultyLevel(input),
      summary: "Authoritative plan-first runtime selection",
      planFirstDecision,
      planId,
      ...(planKind ? { planKind } : {}),
      selectedActionType: action.type,
      confidence: 1,
      visibleReasons: evidence,
      actionAlternatives,
      whyNot: topLevelWhyNot,
      detailSections,
      fallbackUsed: false,
      timeoutUsed: false,
      profileId: input.profileId,
      memoryVersion: "resident-plan-portfolio-v2",
      evidence,
    } satisfies NonNullable<AiDecision["decisionDebug"]>,
    timeoutUsed: false,
    profileId: input.profileId,
    difficulty: input.difficulty,
    reason:
      result.lane === "plan"
        ? `plan_first.${planKind ?? "unknown"}`
        : planKind !== "engine_window"
          ? `plan_first.${planKind}`
          : "plan_first.engine_window",
  };
  const randomizedAgendaSlice = agendaSliceForRandomizedSelection({
    input,
    context,
    result,
  });
  if (
    randomizedBidAssessment &&
    randomizedBidAssessment.candidates.length >= 2
  ) {
    const matchId = input.matchId?.trim();
    const quoteSelection = options.quoteRandomizedTraceBidSelection;
    const planStepId =
      result.lane === "plan"
        ? result.route.step.stepId
        : result.origin.windowId;
    if (!matchId || !quoteSelection || !pendingChoice) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: planStepId,
        removalCondition:
          "A bid or secret guess with multiple admissible candidates requires the state-bound atomic Engine selection quote.",
      });
    }
    const quote = quoteSelection({
      schemaVersion: ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
      matchId,
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      actionId: action.actionId,
      choiceId: pendingChoice.choiceId,
      planStepId,
      assessment: randomizedBidAssessment.assessment,
      candidates: randomizedBidAssessment.candidates,
    });
    if (!quote.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: planStepId,
        removalCondition:
          "The Engine must revalidate the exact resolve_choice action, Choice and every weighted bid or guess before consuming randomness.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_trace_bid_selection",
      engineCommand: {
        kind: "engine_randomized_trace_bid_selection",
        quote: quote.quote,
      },
    };
  }
  if (runnerAccessVariation) {
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: runnerCentralAccessVariationCommand(
        input,
        options,
        runnerAccessVariation,
      ),
    };
  }
  if (bluffVariation)
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: bluffVariation,
    };
  if (randomizedAgendaSlice) {
    const matchId = input.matchId?.trim();
    const quoteSelection = options.quoteRandomizedTurnPlanSelection;
    if (!matchId || !quoteSelection) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedAgendaSlice.lines.map(
          (line) => line.currentActionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        removalCondition:
          "An admissible Opening-Rush posture mix requires the separate Engine TurnPlan RNG domain.",
      });
    }
    const familyLines = [
      randomizedAgendaSlice.lines
        .filter(
          (line) =>
            line.family === "pure_rush" || line.family === "combined_rush",
        )
        .sort(
          (left, right) =>
            right.evaluation.expectedValue - left.evaluation.expectedValue ||
            right.evaluation.worstCaseFloor - left.evaluation.worstCaseFloor ||
            left.lineId.localeCompare(right.lineId),
        )[0],
      randomizedAgendaSlice.lines.find((line) => line.family === "safe_setup"),
    ].filter((line): line is NonNullable<typeof line> => line !== undefined);
    const quote = quoteSelection({
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId,
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      opportunityKey: randomizedAgendaSlice.opportunityKey,
      candidates: familyLines.map((line) => ({
        familyKey: line.family,
        lineId: line.lineId,
        actionId: line.currentActionId,
        weight: 1,
      })),
    });
    if (!quote.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: familyLines.map((line) => line.currentActionId),
        owner: "rules_contract",
        planInstanceId: planId,
        removalCondition:
          "The Engine must revalidate every weighted Opening-Rush family head before consuming planner randomness.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: {
        kind: "engine_randomized_turn_plan_selection",
        quote: quote.quote,
      },
    };
  }
  if (randomizedIceInstallNearTie) {
    if (result.lane !== "plan") {
      throw new Error(
        "engine_randomized_ice_install_near_tie_requires_plan_lane",
      );
    }
    const matchId = input.matchId?.trim();
    const quoteRandomizedIceInstallSelection =
      options.quoteRandomizedIceInstallSelection;
    if (
      input.side !== "corp" ||
      !matchId ||
      !quoteRandomizedIceInstallSelection
    ) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedIceInstallNearTie.candidates.map(
          (candidate) => candidate.actionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: result.route.step.stepId,
        removalCondition:
          "A randomized central ICE-install near tie requires an actor-private match binding and the Engine quote service; it must never degrade to the scheduler's technical route head.",
      });
    }
    const quoteResult = quoteRandomizedIceInstallSelection({
      schemaVersion: ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
      matchId,
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      planStepId: result.route.step.stepId,
      candidates: randomizedIceInstallNearTie.candidates,
    });
    if (!quoteResult.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedIceInstallNearTie.candidates.map(
          (candidate) => candidate.actionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: result.route.step.stepId,
        removalCondition:
          "The Engine must certify the complete current HQ/R&D ICE-install candidate set before randomness can be consumed.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_ice_install_selection",
      engineCommand: {
        kind: "engine_randomized_ice_install_selection",
        quote: quoteResult.quote,
      },
    };
  }
  return {
    ...decisionBase,
    selectionKind: "direct",
    actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  };
}

function agendaSliceForRandomizedSelection(params: {
  input: AiDecisionInput;
  context: PlanSchedulerContext;
  result: PlanSchedulerResult;
}) {
  if (
    params.input.side !== "corp" ||
    params.result.lane !== "plan" ||
    params.result.selectedAssessment.priorityValidation.effectiveClass ===
      "P1" ||
    params.result.selectedAssessment.priorityValidation.effectiveClass === "P2"
  ) {
    return undefined;
  }
  const extended = params.input as AiDecisionInputWithDeckCapabilities;
  if (!extended.planningRulesContext || !extended.planningStateIdentity) {
    return undefined;
  }
  const domain = params.context.domain as CorpPlanDomain | undefined;
  return domain?.scoreProjects
    .filter((project) => project.openingRush?.status === "qualified")
    .map((project) =>
      buildCorpAgendaTurnPlanningSlice({
        input: params.input,
        project,
        candidates: params.context.actionCandidates,
        defenseNeeds: domain.defenseNeeds,
        economyNeeds: domain.economyNeeds,
        rulesContext: extended.planningRulesContext!,
        stateIdentity: extended.planningStateIdentity!,
      }),
    )
    .filter(
      (slice) =>
        slice.randomizationEligibility !== undefined &&
        new Set(slice.lines.map((line) => line.currentActionId)).size >= 2,
    )
    .sort((left, right) =>
      left.opportunityKey.localeCompare(right.opportunityKey),
    )[0];
}

function difficultyLevel(input: AiDecisionInput): number {
  if (input.difficulty === "easy") return 1;
  if (input.difficulty === "hard") return 3;
  return 2;
}
