import { applyRunAccessInstallationEvaluations } from "./run-access-installation";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { finiteHardwareEvaluation } from "./hardware-demand";
import { shouldDeferGenericRecycling } from "./recycle-coverage";
import { installationRewardEvaluation } from "./installation-reward-development";
import { isSingleUseProgramSearchSource } from "../../actions/single-use-program-search-profile";
import { isPureMaintenanceSupport } from "../../actions/maintenance-discount-profile";
import { applyMaintenanceDiscountEvaluations } from "./maintenance-discount-development";
import { currentTagCreditExchangeQuote } from "../../actions/runner-tag-credit-exchange-quote";
import { assessTagCreditExchange } from "../run-window/tag-credit-exchange-assessment";
import {
  actionClickCost,
  nonNegativeActionCreditCost,
} from "../../runtime/action-cost";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  currentRunnerInstallOption,
  currentRunnerDevelopmentCards,
} from "../../actions/current-runner-install-option";
import {
  runnerVisibleSearchCoverageNeed,
  visibleCardCoversRequiredCoverage,
} from "../rig-coverage/runner-search-coverage-need";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate";
import type {
  BreakerCapability,
  BreakerCoverageKind,
  DeckCapabilityProfile,
} from "../../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { RUNTIME_CARDS, AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import {
  actionAppliesPersistentInstallFitNow,
  persistentDevelopmentActionProjection,
} from "../../actions/persistent-development-action";
import { randomBreakOrDamageRiskProfileForDefinitionId } from "../../actions/risk-action-projection";
import { runnerDrawProjectionFor } from "../../actions/action-economy-projection";
import {
  RUNNER_HAND_DEVELOPMENT_EVALUATION_SCHEMA_VERSION,
  RUNNER_PERSISTENT_INSTALL_EVALUATION_SCHEMA_VERSION,
  type EvaluateRunnerHandDevelopmentParams,
  type RunnerHandDevelopmentActivationPrerequisite,
  type RunnerHandDevelopmentAvailability,
  type RunnerHandDevelopmentCurrentNeed,
  type RunnerHandDevelopmentDeferReason,
  type RunnerHandDevelopmentEvaluation,
  type RunnerHandDevelopmentFundingNeed,
  type RunnerHandDevelopmentLiquidityTiming,
  type RunnerHandDevelopmentRigDemandBinding,
  type RunnerHandRetentionCounterfactual,
  type RunnerHandDevelopmentRole,
  type RunnerHandDevelopmentStrategicFit,
  type RunnerPersistentInstallCapabilityDelta,
  type RunnerPersistentInstallDuplicateRole,
  type RunnerPersistentEngineAssessment,
  type RunnerPersistentEngineCapability,
  type RunnerPersistentEngineConsumptionBlocker,
  type RunnerPersistentEngineKind,
  type RunnerPersistentEngineReadiness,
  type RunnerPersistentDeckReplacementAssessment,
  type RunnerPersistentDeckReplacementStatus,
  type RunnerPersistentInstallEvaluation,
  type RunnerPersistentInstallStackabilityClass,
} from "./runner-hand-development-types";
import type { RunnerRigRoleDemand } from "../rig-demand/runner-rig-demand-projection";
import {
  runnerHasOnlyProgramInstallActionBundle,
  runnerRestrictedRunCreditProfile,
} from "../../runtime/runner-canonical-card-facts";
import { assessHostedBreakerDevelopment } from "./hosted-breaker-development";
import { applyMaintenanceFundingEvaluations } from "./maintenance-funding-development";
import { applyInstallDiscountEvaluations } from "./install-discount-development";
import { applyTrashCostReductionEvaluations } from "./trash-cost-reduction-development";
import { hasRunnerTrashCostReduction } from "../../actions/runner-trash-cost-reduction-facts";
import { runnerReactiveDefenseOutputFacts } from "./reactive-defense-role-facts";
import { runnerTraceDefenseFunctionalCoverage } from "./runner-trace-defense-facts";
import { cheaperIncomeRepairInsteadOfReplacement } from "./repairable-income-replacement";

export {
  RUNNER_HAND_DEVELOPMENT_EVALUATION_SCHEMA_VERSION,
  RUNNER_PERSISTENT_INSTALL_EVALUATION_SCHEMA_VERSION,
  type EvaluateRunnerHandDevelopmentParams,
  type RunnerHandDevelopmentActivationPrerequisite,
  type RunnerHandDevelopmentAvailability,
  type RunnerHandDevelopmentCurrentNeed,
  type RunnerHandDevelopmentDeferReason,
  type RunnerHandDevelopmentEvaluation,
  type RunnerHandDevelopmentFundingNeed,
  type RunnerHandDevelopmentLiquidityTiming,
  type RunnerHandDevelopmentRigDemandBinding,
  type RunnerHandRetentionCounterfactual,
  type RunnerHandDevelopmentRole,
  type RunnerHandDevelopmentStrategicFit,
  type RunnerPersistentInstallCapabilityDelta,
  type RunnerPersistentInstallDuplicateRole,
  type RunnerPersistentEngineAssessment,
  type RunnerPersistentEngineCapability,
  type RunnerPersistentEngineConsumptionBlocker,
  type RunnerPersistentEngineKind,
  type RunnerPersistentEngineReadiness,
  type RunnerPersistentDeckReplacementAssessment,
  type RunnerPersistentDeckReplacementStatus,
  type RunnerPersistentInstallEvaluation,
  type RunnerPersistentInstallStackabilityClass,
} from "./runner-hand-development-types";

export function runnerHandDevelopmentBreaksProtectedReserve(
  evaluation: RunnerHandDevelopmentEvaluation,
): boolean {
  return (
    evaluation.persistentInstallEvaluation !== undefined &&
    evaluation.persistentInstallEvaluation.reservePenalty <= -900 &&
    evaluation.liquidityTiming !== "immediate"
  );
}

import type {
  CardContext,
  CardSignals,
} from "./runner-hand-development-internal-types";
import {
  actionCreditCost,
  actionMatchesCard,
  availabilityPriority,
  breakerVariantAssessment,
  candidateMatchesCard,
  capabilityDeltaForPersistentInstall,
  clampPriority,
  duplicateRoleForPersistentInstall,
  desiredCreditReserveForPersistentEngine,
  fitPriority,
  handBufferPenaltyForPersistentInstall,
  hostableIcebreakerAvailableAfterInstall,
  intentHasPressure,
  looksLikeAccessPayoff,
  looksLikeBankTool,
  looksLikeBreaker,
  looksLikeDefense,
  looksLikeDelayedInstallEngine,
  looksLikeDrawOrSearch,
  looksLikeEconomyTool,
  looksLikeMemorySupport,
  looksLikeRunEvent,
  looksPotentiallyPlayable,
  looksRepeatUseful,
  marginalUtilityScoreForPersistentInstall,
  memoryAvailableFor,
  memoryBlocked,
  minimumCreditFloorForPersistentInstall,
  muPressurePenaltyForPersistentInstall,
  needPriority,
  opportunityPenaltyForPersistentInstall,
  persistentCoverageAlreadyPresent,
  persistentDeckReplacementAssessment,
  persistentFunctionalProfileForCard,
  persistentInstallEvidence,
  persistentIncomeInstallRecovery,
  persistentEngineAssessmentForInstall,
  persistentInstallRouteBlocked,
  persistentProfilesOverlap,
  proactiveHandCapacitySetupMaySpendReserve,
  reservePenaltyForPersistentInstall,
  roleMatchesStrategicIntent,
  rolePriority,
  runnerDelayedInstallDemandCount,
  runnerHasDelayedInstallDoctrine,
  runnerStagedShellCounterDemand,
  runnerNeedsCoverageFromHand,
  signalsForCard,
  sortedUnique,
  stackabilityClassForPersistentInstall,
  visibleOrRuntimeNumber,
} from "./runner-persistent-install-evaluation";
import {
  visibleRunnerTagThreat,
  visibleRunnerTraceThreat,
  visibleRunnerThreat,
} from "../visible-runner-threat";
import {
  runnerEffectsProvideCorpForcedDraw,
  runnerEffectsHaveOnlyTagClearCreditPool,
  runnerEffectsOnlyTaxCorpIceInstalls,
  runnerEffectsProvideDamagePrevention,
  runnerEffectsDamagePreventionTypes,
  runnerEffectsProvideBreakerCredits,
  runnerEffectsProvideExposeInformation,
  runnerEffectsProvideMultiaccess,
  runnerEffectsProvidePostBreakIceTrash,
  runnerEffectsProvideEncounterIceDerez,
  runnerEffectsProvideAccessTriggeredInstalledExpose,
  runnerEffectsProvideNonNoisyBreakerCredits,
  runnerEffectsProvideProgramTrashPrevention,
  runnerEffectsProvideSearch,
  runnerEffectsHaveOnlySearchOutput,
  runnerEffectsProvideTagPrevention,
  runnerEffectsProvideTopTrashRecovery,
} from "../../runner-canonical-hint-semantics";

import { successfulRunStrengthCounter } from "./strategic-support-development";
import {
  currentNormalMaintenanceDrawPreparation,
  onlyNormalMaintenanceDraw,
  providesNormalMaintenanceFunding,
} from "../../actions/runner-normal-maintenance-preparation-facts";
import { postPassCounterProfile } from "../../run-analysis/post-pass-counter-profile";
import { persistentEconomicFunctions } from "./persistent-economic-functions";

/** Reuses the card and route facts shared by both rig-demand evaluations. */
export function prepareRunnerHandCards(
  params: EvaluateRunnerHandDevelopmentParams,
) {
  type CardFacts = {
    context: CardContext;
    investment: ReturnType<typeof assessHostedBreakerDevelopment>;
  };
  const factsByCard = new Map<VisibleCard, CardFacts>();
  let minimumCreditFloor: number | undefined;
  return (card: VisibleCard): CardFacts => {
    const existing = factsByCard.get(card);
    if (existing) return existing;
    const facts = {
      context: buildCardContext(params, card),
      investment: assessHostedBreakerDevelopment(
        params.input,
        card,
        (minimumCreditFloor ??= minimumCreditFloorForPersistentInstall(
          params.input,
        )),
      ),
    };
    factsByCard.set(card, facts);
    return facts;
  };
}

/** Current purpose of a visible prepared card, without a fabricated hand or install action. */
export function runnerPreparedCardNeed(
  params: EvaluateRunnerHandDevelopmentParams,
  card: VisibleCard,
) {
  const context = buildCardContext(params, card);
  const developmentRole = roleForCard(context, params);
  return {
    developmentRole,
    currentNeed: currentNeedForCard(params, context, developmentRole),
  };
}

export function evaluateRunnerHandDevelopment(
  params: EvaluateRunnerHandDevelopmentParams,
  handCards?: ReturnType<typeof prepareRunnerHandCards>,
): RunnerHandDevelopmentEvaluation[] {
  if (params.input.side !== "runner") return [];
  const cardFacts = handCards ?? prepareRunnerHandCards(params);
  const evaluations = currentRunnerDevelopmentCards(params.input)
    .filter((card) => card.known !== false)
    .map((card): RunnerHandDevelopmentEvaluation => {
      const { context, investment } = cardFacts(card);
      const evaluation = installationRewardEvaluation(
        params.input,
        context.legalAction,
        maintenanceRewardEvaluation(
          params.input,
          context,
          evaluateHandCard(params, context),
        ),
      );
      if (!investment)
        return finiteHardwareEvaluation(
          params.input,
          context.legalAction,
          evaluation,
        );
      if (!investment.admitted)
        return {
          ...evaluation,
          ...(card.type === "hardware"
            ? { deferReason: "no_current_need" as const }
            : {}),
          hostedBreakerDevelopment: investment,
          evidence: [...evaluation.evidence, ...investment.evidenceCodes],
        };
      const { fundingNeed: _fundingNeed, ...readyEvaluation } = evaluation;
      const installAction = params.input.legalActions.find(
        (a) => a.actionId === investment.actionId,
      )!;
      const installCost = nonNegativeActionCreditCost(installAction);
      return {
        ...readyEvaluation,
        hostedBreakerDevelopment: investment,
        legalActionId: investment.actionId!,
        availability: "legal_now" as const,
        developmentRole:
          card.type === "hardware"
            ? ("economy_engine" as const)
            : ("breaker_or_rig_piece" as const),
        currentNeed: "useful_now" as const,
        deferReason: "none" as const,
        priority: investment.value,
        activationPrerequisites: evaluation.activationPrerequisites.map((p) =>
          p.kind === "hosted_icebreaker" ? { ...p, satisfied: true } : p,
        ),
        ...(evaluation.persistentInstallEvaluation
          ? {
              persistentInstallEvaluation: {
                ...evaluation.persistentInstallEvaluation,
                actionId: investment.actionId!,
                installCost,
                creditsAfterInstall:
                  params.input.playerView.own.credits - installCost,
                memoryAfterInstall:
                  params.input.playerView.own.memoryLimit! -
                  params.input.playerView.own.memoryUsed!,
                capabilityDelta: "cost_upgrade" as const,
                duplicateRole:
                  evaluation.persistentInstallEvaluation
                    .installedSameDefinitionCount > 0
                    ? ("useful_backup" as const)
                    : ("none" as const),
                marginalUtilityScore: investment.value,
                opportunityPenalty: 0,
                reservePenalty: 0,
                muPressurePenalty: 0,
                displacementPenalty: 0,
                finalInstallFit: investment.value,
                evidence: investment.evidenceCodes,
              },
            }
          : {}),
        evidence: investment.evidenceCodes,
      };
    });
  return applyRunnerHandRetentionCounterfactuals(
    params,
    applyRunAccessInstallationEvaluations(
      params,
      applyInstallDiscountEvaluations(
        params.input,
        applyMaintenanceDiscountEvaluations(
          params.input,
          applyMaintenanceFundingEvaluations(
            params.input,
            applyTrashCostReductionEvaluations(params.input, evaluations),
          ),
        ),
      ),
    ),
  ).sort(
    (left, right) =>
      right.priority - left.priority ||
      left.developmentRole.localeCompare(right.developmentRole) ||
      left.cardInstanceId.localeCompare(right.cardInstanceId),
  );
}

/** Conditional reward setup competes inside Development using a current,
 * fully paid repair witness. The general draw/search label is no readiness proof. */
function maintenanceRewardEvaluation(
  input: AiDecisionInput,
  context: CardContext,
  evaluation: RunnerHandDevelopmentEvaluation,
): RunnerHandDevelopmentEvaluation {
  const funding = providesNormalMaintenanceFunding(
    context.signals.structuredEffects,
  );
  if (!funding && !onlyNormalMaintenanceDraw(context.signals.structuredEffects))
    return evaluation;
  if (
    context.legalAction &&
    input.playerView.timingPoint === "runner_action.main" &&
    !input.playerView.run &&
    !input.playerView.pendingChoice &&
    !context.legalAction.runnerNormalMaintenancePreparationQuote
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [context.legalAction.type],
      unresolvedActionIds: [context.legalAction.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the Engine's conditional normal-maintenance preparation quote before valuing setup.",
    });
  const option =
    context.legalAction &&
    currentNormalMaintenanceDrawPreparation(input, context.legalAction);
  const admitted =
    !!option &&
    (funding ||
      (evaluation.persistentInstallEvaluation?.reservePenalty ?? 0) > -900) &&
    evaluation.persistentInstallEvaluation?.duplicateRole !==
      "redundant_duplicate" &&
    evaluation.availability !== "missing_mu";
  const value = admitted
    ? 560 +
      option.draw.projectedNetHandDelta * 30 -
      option.repairCost.credits * 10
    : 0;
  const { fundingNeed: _fundingNeed, ...withoutFunding } = evaluation;
  return {
    ...(funding ? withoutFunding : evaluation),
    ...(funding
      ? {
          liquidityTiming: "none" as const,
          ...(admitted
            ? {
                installPreparation: {
                  kind: "normal_maintenance_funding" as const,
                  actionId: context.legalAction!.actionId,
                  receiverCardIds: [option.targetCardId],
                  priorityClass: "P4" as const,
                  value:
                    option.draw.projectedNetHandDelta * 100 -
                    context.installOrPlayCost! * 10,
                },
              }
            : {}),
        }
      : {}),
    currentNeed: admitted ? "useful_now" : "none",
    deferReason: admitted ? "none" : "no_current_need",
    priority: value,
    ...(evaluation.persistentInstallEvaluation
      ? {
          persistentInstallEvaluation: {
            ...evaluation.persistentInstallEvaluation,
            finalInstallFit: admitted ? value : -900,
            ...(funding ? { reservePenalty: 0 } : {}),
            evidence: [
              ...evaluation.persistentInstallEvaluation.evidence,
              admitted
                ? "normal_maintenance_draw_funded_repair"
                : "normal_maintenance_draw_no_funded_repair",
            ],
          },
        }
      : {}),
    evidence: [
      ...evaluation.evidence,
      admitted
        ? "normal_maintenance_draw_funded_repair"
        : "normal_maintenance_draw_no_funded_repair",
    ],
  };
}

function applyRunnerHandRetentionCounterfactuals(
  params: EvaluateRunnerHandDevelopmentParams,
  evaluations: readonly RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation[] {
  const handAtOrAboveCapacity =
    params.input.playerView.own.gripOrHq.length >=
    params.input.playerView.own.maxHandSize;
  return evaluations.map((evaluation) => {
    const retentionProtected = runnerRigRetentionProtected(evaluation);
    const persistent = evaluation.persistentInstallEvaluation;
    const bestAlternative = evaluations
      .filter(
        (candidate) =>
          candidate.cardInstanceId !== evaluation.cardInstanceId &&
          !runnerRigRetentionProtected(candidate) &&
          candidate.priority < evaluation.priority,
      )
      .sort(
        (left, right) =>
          left.priority - right.priority ||
          left.cardInstanceId.localeCompare(right.cardInstanceId),
      )[0];
    const installationAvoidsProtectedCleanup =
      handAtOrAboveCapacity &&
      retentionProtected &&
      persistent !== undefined &&
      evaluation.legalActionId !== undefined &&
      !bestAlternative;
    const installValueAdjustment = installationAvoidsProtectedCleanup ? 140 : 0;
    const retentionCounterfactual: RunnerHandRetentionCounterfactual = {
      handAtOrAboveCapacity,
      retentionProtected,
      ...(bestAlternative
        ? {
            bestKnownCleanupAlternativeCardInstanceId:
              bestAlternative.cardInstanceId,
          }
        : {}),
      installationAvoidsProtectedCleanup,
      installValueAdjustment,
    };
    return {
      ...evaluation,
      retentionCounterfactual,
      priority: clampPriority(evaluation.priority + installValueAdjustment),
      ...(persistent
        ? {
            persistentInstallEvaluation: {
              ...persistent,
              finalInstallFit:
                persistent.finalInstallFit + installValueAdjustment,
              evidence: [
                ...persistent.evidence,
                `runner_hand_retention_install_adjustment:${installValueAdjustment}`,
              ],
            },
          }
        : {}),
      evidence: [
        ...evaluation.evidence,
        `runner_hand_retention_protected:${retentionProtected}`,
        `runner_hand_at_or_above_capacity:${handAtOrAboveCapacity}`,
        ...(bestAlternative
          ? [
              `runner_hand_best_cleanup_alternative:${bestAlternative.cardInstanceId}`,
            ]
          : []),
        `runner_hand_retention_install_adjustment:${installValueAdjustment}`,
      ],
    };
  });
}

function runnerRigRetentionProtected(
  evaluation: RunnerHandDevelopmentEvaluation,
): boolean {
  return (
    evaluation.rigDemandBinding?.retentionValue === "required" ||
    evaluation.rigDemandBinding?.retentionValue === "preferred"
  );
}

export function redactedRunnerHandDevelopmentFacts(
  evaluations: readonly RunnerHandDevelopmentEvaluation[],
): string[] {
  return evaluations
    .slice(0, 10)
    .map((evaluation) =>
      [
        `runner_hand_development:${evaluation.developmentRole}`,
        `availability:${evaluation.availability}`,
        `need:${evaluation.currentNeed}`,
        `liquidity:${evaluation.liquidityTiming}`,
        `fit:${evaluation.strategicFit}`,
        `priority:${evaluation.priority}`,
        ...(evaluation.fundingNeed
          ? [
              `missing_credits:${evaluation.fundingNeed.missingCredits}`,
              `target_credits:${evaluation.fundingNeed.targetCredits}`,
              `funding_reason:${evaluation.fundingNeed.reason}`,
            ]
          : []),
        `defer:${evaluation.deferReason}`,
        ...(evaluation.persistentInstallEvaluation
          ? [
              `stackability:${evaluation.persistentInstallEvaluation.stackabilityClass}`,
              `delta:${evaluation.persistentInstallEvaluation.capabilityDelta}`,
              `duplicate:${evaluation.persistentInstallEvaluation.duplicateRole}`,
              `install_fit:${evaluation.persistentInstallEvaluation.finalInstallFit}`,
            ]
          : []),
      ].join("|"),
    );
}

function evaluateHandCard(
  params: EvaluateRunnerHandDevelopmentParams,
  context: CardContext,
): RunnerHandDevelopmentEvaluation {
  const { card } = context;
  const rigDemandBinding = runnerRigDemandBindingForCard(params, card);
  const unboundProgramSearchSetup =
    context.legalAction?.type === "install_card" &&
    isSingleUseProgramSearchSource(card.definitionId) &&
    !context.answersVisibleCoverageNeed &&
    (rigDemandBinding?.boundDemandIds.length ?? 0) === 0;
  const prospectiveRecoveryInfrastructure =
    doctrineSupportsProspectiveRecoveryInfrastructure(params, context);
  const initialDevelopmentRole = roleForCard(context, params);
  const initialAvailability = availabilityForCard(
    context,
    initialDevelopmentRole,
  );
  const initialBaseNeed = currentNeedForCard(
    params,
    context,
    initialDevelopmentRole,
  );
  const initialPersistentInstallEvaluation = evaluateRunnerPersistentInstall(
    params,
    context,
    initialDevelopmentRole,
    initialBaseNeed,
  );
  const developmentRole = roleAdjustedByPersistentInstall(
    initialDevelopmentRole,
    initialPersistentInstallEvaluation,
    context,
    params,
  );
  const availability =
    developmentRole === initialDevelopmentRole
      ? initialAvailability
      : availabilityForCard(context, developmentRole);
  const baseNeed =
    developmentRole === initialDevelopmentRole
      ? initialBaseNeed
      : currentNeedForCard(params, context, developmentRole);
  const persistentInstallEvaluation =
    developmentRole === initialDevelopmentRole
      ? initialPersistentInstallEvaluation
      : evaluateRunnerPersistentInstall(
          params,
          context,
          developmentRole,
          baseNeed,
        );
  if (unboundProgramSearchSetup && persistentInstallEvaluation) {
    persistentInstallEvaluation.finalInstallFit = -900;
    persistentInstallEvaluation.evidence.push(
      "single_use_search_setup_has_no_bound_consumer",
    );
  }
  const adjustedNeed =
    (developmentRole === "draw_or_search_engine" &&
      recoveryOnlySearchHasNoVisibleTarget(params.input, context)) ||
    runnerEffectsProvidePostBreakIceTrash(context.signals.structuredEffects) ||
    runnerEffectsProvideEncounterIceDerez(context.signals.structuredEffects) ||
    (developmentRole === "access_payoff" &&
      runnerEffectsProvideAccessTriggeredInstalledExpose(
        context.signals.structuredEffects,
      ))
      ? baseNeed
      : currentNeedAdjustedByPersistentInstall(
          baseNeed,
          persistentInstallEvaluation,
        );
  const currentNeed = unboundProgramSearchSetup
    ? "none"
    : developmentRole === "defense_support" &&
        context.legalAction?.type === "install_card" &&
        defenseSupportNeed(params.input, context) === "none"
      ? "none"
      : params.rigDemandProjection &&
          runnerRigDemandScopedCard(context.card, developmentRole) &&
          (rigDemandBinding?.boundDemandIds.length ?? 0) === 0 &&
          !context.answersVisibleCoverageNeed &&
          // The projection owns MU need, not an independent ready engine.
          !(
            developmentRole === "memory_support" &&
            persistentInstallEvaluation?.engineAssessment.readiness ===
              "ready_now" &&
            persistentInstallEvaluation.finalInstallFit > 0 &&
            adjustedNeed !== "none"
          )
        ? "none"
        : params.rigDemandProjection &&
            rigDemandBinding &&
            !restrictedRunCreditParentReady(
              params,
              rigDemandBinding.boundDemandIds,
            )
          ? "none"
          : adjustedNeed;
  const strategicFit = strategicFitForCard(
    params.strategicIntent,
    availability,
    developmentRole,
    currentNeed,
    persistentInstallEvaluation,
  );
  const fundingNeed = unboundProgramSearchSetup
    ? undefined
    : fundingNeedForCard(
        params.input,
        context,
        availability,
        persistentInstallEvaluation,
      );
  const liquidityTiming = liquidityTimingForCard(context, developmentRole);
  const deferReason = unboundProgramSearchSetup
    ? "no_current_need"
    : context.signals.requiresHostedIcebreaker &&
        context.hostableIcebreakerAvailable !== true
      ? "no_current_need"
      : deferReasonForCard(
          availability,
          developmentRole,
          currentNeed,
          liquidityTiming,
          persistentInstallEvaluation,
          fundingNeed,
        );
  const priority = unboundProgramSearchSetup
    ? 0
    : priorityForCard({
        availability,
        developmentRole,
        strategicFit,
        currentNeed,
        ...(persistentInstallEvaluation ? { persistentInstallEvaluation } : {}),
      });
  const activationPrerequisites: RunnerHandDevelopmentActivationPrerequisite[] =
    [
      ...(context.signals.requiresSameTurnAccess
        ? [
            {
              kind: "same_turn_access" as const,
              satisfied: context.sameTurnAccessFollowupAvailable === true,
            },
          ]
        : []),
      ...(context.signals.requiresHostedIcebreaker
        ? [
            {
              kind: "hosted_icebreaker" as const,
              satisfied: context.hostableIcebreakerAvailable === true,
            },
          ]
        : []),
    ];

  if (context.signals.structuredEffects?.some((e) => e.tagCreditExchange)) {
    const q = context.legalAction
      ? currentTagCreditExchangeQuote(context.legalAction)
      : undefined;
    activationPrerequisites.push({
      kind: "first_successful_run",
      satisfied: q?.eligible === true,
    });
    const runClickCosts = params.input.legalActions
      .filter((a) => a.type === "start_run")
      .map(actionClickCost);
    activationPrerequisites.push({
      kind: "safe_tag_receipt",
      satisfied: !!(
        q?.complete &&
        context.legalAction &&
        runClickCosts.length &&
        assessTagCreditExchange(
          q,
          q.after.own.credits,
          params.input.playerView.own.clicks -
            actionClickCost(context.legalAction) -
            Math.min(...runClickCosts),
        )
      ),
    });
  }
  return {
    schemaVersion: RUNNER_HAND_DEVELOPMENT_EVALUATION_SCHEMA_VERSION,
    cardInstanceId: card.instanceId,
    ...(card.definitionId ? { definitionId: card.definitionId } : {}),
    ...(card.title ? { title: card.title } : {}),
    ...(card.type ? { cardType: card.type } : {}),
    availability,
    developmentRole,
    strategicFit,
    currentNeed,
    liquidityTiming,
    priority,
    ...(fundingNeed ? { fundingNeed } : {}),
    activationPrerequisites,
    deferReason,
    ...(context.legalAction && !context.installChoiceActionId
      ? { legalActionId: context.legalAction.actionId }
      : {}),
    ...(rigDemandBinding ? { rigDemandBinding } : {}),
    ...(persistentInstallEvaluation ? { persistentInstallEvaluation } : {}),
    evidence: redactedEvidenceForCard({
      context,
      developmentRole,
      availability,
      strategicFit,
      currentNeed,
      liquidityTiming,
      ...(fundingNeed ? { fundingNeed } : {}),
      ...(persistentInstallEvaluation ? { persistentInstallEvaluation } : {}),
    }).concat(
      rigDemandBinding
        ? [
            `runner_rig_retention:${rigDemandBinding.retentionValue}`,
            `runner_rig_install_readiness:${rigDemandBinding.installReadiness}`,
            ...rigDemandBinding.boundDemandIds.map(
              (demandId) => `runner_rig_bound_demand:${demandId}`,
            ),
          ]
        : [],
      prospectiveRecoveryInfrastructure
        ? [
            "runner_engine_doctrine:prospective_recovery_infrastructure",
            "runner_engine_owner:runner.develop_board_and_hand",
          ]
        : [],
    ),
  };
}

function roleAdjustedByPersistentInstall(
  role: RunnerHandDevelopmentRole,
  evaluation: RunnerPersistentInstallEvaluation | undefined,
  context: CardContext,
  params: EvaluateRunnerHandDevelopmentParams,
): RunnerHandDevelopmentRole {
  if (
    role === "duplicate_or_low_value" &&
    evaluation?.newFunctionalCoverage.includes("install_stack_inspection") &&
    evaluation.finalInstallFit > 0
  ) {
    // A previous installation has already consumed its own private observation.
    return roleForCard({ ...context, duplicateInstalled: false }, params);
  }
  if (
    role === "duplicate_or_low_value" &&
    evaluation?.stackabilityClass === "cumulative_capacity" &&
    evaluation.capabilityDelta === "cumulative_capacity" &&
    evaluation.duplicateRole === "useful_backup" &&
    evaluation.finalInstallFit > 0
  ) {
    // The typed marginal assessment has established additive utility. The
    // initial same-definition shortcut must not veto it again downstream.
    return roleForCard({ ...context, duplicateInstalled: false }, params);
  }
  if (
    role === "duplicate_or_low_value" &&
    evaluation?.stackabilityClass === "risk_mitigation" &&
    evaluation.capabilityDelta === "risk_reduction" &&
    evaluation.duplicateRole === "useful_backup" &&
    evaluation.finalInstallFit > 0
  ) {
    return "breaker_or_rig_piece";
  }
  return role;
}

function buildCardContext(
  params: EvaluateRunnerHandDevelopmentParams,
  card: VisibleCard,
): CardContext {
  const installOption = currentRunnerInstallOption(
    params.input,
    card,
    params.installChoiceOptionId,
  );
  const coverageNeed = installOption
    ? runnerVisibleSearchCoverageNeed(params.input)
    : undefined;
  const matchingCandidates = (params.actionCandidates ?? []).filter(
    (candidate) => candidateMatchesCard(candidate, card),
  );
  const matchingLegalActions = params.input.legalActions.filter((action) =>
    actionMatchesCard(action, card),
  );
  const legalAction =
    installOption?.quote ??
    matchingLegalActions.reduce<LegalAction | undefined>(
      (preferred, action) => {
        if (!preferred) return action;
        return runnerHandDevelopmentActionRouteRank(action) >
          runnerHandDevelopmentActionRouteRank(preferred)
          ? action
          : preferred;
      },
      undefined,
    ) ??
    matchingCandidates
      .filter((candidate) => candidate.sourceCardInstanceId === card.instanceId)
      .map((candidate) =>
        params.input.legalActions.find(
          (action) =>
            action.actionId === candidate.actionId &&
            action.side === params.input.side &&
            action.expiresAtStateVersion ===
              params.input.playerView.stateVersion,
        ),
      )
      .find((action): action is LegalAction => action !== undefined);
  const signals = signalsForCard(card, matchingCandidates);
  // A preparation offer can move the card now while leaving its installation cost due.
  const actionCost =
    legalAction === undefined
      ? undefined
      : legalAction.type === "install_card" || legalAction.type === "play_event"
        ? nonNegativeActionCreditCost(legalAction)
        : actionCreditCost(legalAction);
  const installOrPlayCost =
    actionCost ??
    visibleOrRuntimeNumber(card, "installCost") ??
    visibleOrRuntimeNumber(card, "cost");
  const memoryCost = visibleOrRuntimeNumber(card, "memoryCost");
  const memory =
    installOption && params.installChoiceOptionId === installOption.optionId
      ? params.installMemoryAssessment
      : undefined;
  if (
    memory &&
    (installOption?.quote.payload?.runnerProgramTrashBeforeInstall !== true ||
      !memory.canFreeRequiredMemory ||
      memory.selectedCandidates.some(
        (c) =>
          !c.acceptable ||
          !Number.isFinite(c.sacrificePenalty) ||
          c.sacrificePenalty < 0,
      ) ||
      memory.memoryFreedBySelectedCandidates < memory.requiredMemoryToFree)
  )
    throw Error("runner_install_choice_memory_projection_unbound");
  const currentMemoryAvailable = memoryAvailableFor(params);
  const memoryAvailable =
    currentMemoryAvailable === undefined
      ? undefined
      : currentMemoryAvailable + (memory?.memoryFreedBySelectedCandidates ?? 0);
  const duplicateInstalled =
    card.definitionId !== undefined &&
    (params.input.playerView.own.rig ?? []).some(
      (installed) => installed.definitionId === card.definitionId,
    );
  const sameTurnAccessFollowupAvailable = signals.requiresSameTurnAccess
    ? legalAction !== undefined &&
      sameTurnAccessFollowupAvailableAfter(params.input, legalAction)
    : undefined;
  const hostableIcebreakerAvailable = signals.requiresHostedIcebreaker
    ? hostableIcebreakerAvailableAfterInstall(params.input, card, legalAction)
    : undefined;

  return {
    card,
    ...(installOption ? { installChoiceActionId: installOption.actionId } : {}),
    ...(coverageNeed
      ? {
          answersVisibleCoverageNeed: visibleCardCoversRequiredCoverage(
            card,
            coverageNeed.requiredCoverage,
          ),
        }
      : {}),
    ...(legalAction ? { legalAction } : {}),
    matchingCandidates,
    signals,
    currentCredits: params.input.playerView.own.credits,
    ...(installOrPlayCost !== undefined ? { installOrPlayCost } : {}),
    ...(memoryCost !== undefined ? { memoryCost } : {}),
    ...(memoryAvailable !== undefined ? { memoryAvailable } : {}),
    ...(memory
      ? {
          installSacrificePenalty: memory.selectedCandidates.reduce(
            (sum, candidate) => sum + candidate.sacrificePenalty,
            0,
          ),
        }
      : {}),
    duplicateInstalled,
    ...(sameTurnAccessFollowupAvailable !== undefined
      ? { sameTurnAccessFollowupAvailable }
      : {}),
    ...(hostableIcebreakerAvailable !== undefined
      ? { hostableIcebreakerAvailable }
      : {}),
  };
}

function runnerHandDevelopmentActionRouteRank(action: LegalAction): number {
  if (action.type !== "install_card") return 1;
  if (action.payload?.runnerProgramTrashBeforeInstall === true) {
    return 0;
  }
  return typeof action.payload?.hostOnCardId === "string" ? 2 : 3;
}

function liquidityTimingForCard(
  context: CardContext,
  role: RunnerHandDevelopmentRole,
): RunnerHandDevelopmentLiquidityTiming {
  if (role !== "economy_engine" && role !== "bank_tool") return "none";
  const immediateCreditGain = Math.max(
    0,
    finiteRunnerHandNumber(context.legalAction?.payload?.gainCreditsAmount),
    finiteRunnerHandNumber(context.legalAction?.payload?.gainedCredits),
  );
  if (
    immediateCreditGain > 0 ||
    context.signals.candidateSignals.includes("economy.gain_credit") ||
    context.signals.effectTargets.some((target) =>
      target.includes("immediate_credit"),
    )
  ) {
    return "immediate";
  }
  if (
    context.signals.effectTargets.some(
      (target) =>
        target.includes("installment_credit") ||
        target.includes("turn_start_credit") ||
        target.includes("deferred_credit"),
    )
  ) {
    return "delayed";
  }
  return "none";
}

function finiteRunnerHandNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function reactiveDefenseRole(
  context: CardContext,
): RunnerHandDevelopmentRole | undefined {
  const outputs = runnerReactiveDefenseOutputFacts(
    context.signals.structuredEffects,
  );
  if (!outputs) return undefined;
  if (outputs.drawOrSearch && !outputs.economy) return "draw_or_search_engine";
  return outputs.economy || outputs.actionEconomy
    ? undefined
    : "defense_support";
}

function roleForCard(
  context: CardContext,
  params: EvaluateRunnerHandDevelopmentParams,
): RunnerHandDevelopmentRole {
  const text = context.signals.text;
  if (
    context.card.definitionId !== undefined &&
    planningCardByDefinitionId(context.card.definitionId)?.engine
      .runnerCentralPileShunt
  )
    return "access_payoff";
  if (hasRunnerTrashCostReduction(context.card.definitionId))
    return "access_payoff";
  if (isPureMaintenanceSupport(context.card.definitionId))
    return "maintenance_support";
  // The opponent's mandatory draw is pressure, not our own draw/search.
  if (runnerEffectsProvideCorpForcedDraw(context.signals.structuredEffects))
    return "access_payoff";
  // Paying an ICE's rez price is a removal cost, not an income capability.
  if (runnerEffectsProvidePostBreakIceTrash(context.signals.structuredEffects))
    return "access_payoff";
  // Increasing the opponent's future install price is denial, not our income.
  if (runnerEffectsOnlyTaxCorpIceInstalls(context.signals.structuredEffects))
    return "access_payoff";
  if (successfulRunStrengthCounter(context.card.definitionId))
    return "breaker_or_rig_piece";
  const hint = context.card.definitionId
    ? AI_HINTS_BY_CARD.get(context.card.definitionId)
    : undefined;
  const economyFunctions = persistentEconomicFunctions(hint);
  if (hint?.programReserve && !economyFunctions.permitsGeneralEconomy)
    return "breaker_or_rig_piece";
  if (
    postPassCounterProfile(context.card.definitionId) &&
    !economyFunctions.permitsGeneralEconomy
  )
    return "access_payoff";
  if (looksLikeDelayedInstallEngine(context.signals)) {
    return "delayed_install_engine";
  }
  if (context.duplicateInstalled && !looksRepeatUseful(text)) {
    return "duplicate_or_low_value";
  }
  if (runnerEffectsHaveOnlySearchOutput(context.signals.structuredEffects))
    return "draw_or_search_engine";
  if (runnerEffectsProvideBreakerCredits(context.signals.structuredEffects)) {
    // Restricted funding is an independent function, not a reason to hide an
    // acute MU requirement from the existing rig owner.
    const memoryNeed = currentNeedForCard(params, context, "memory_support");
    if (
      looksLikeMemorySupport(context.card, text) &&
      (memoryNeed === "acute" || memoryNeed === "useful_now")
    )
      return "memory_support";
    return "economy_engine";
  }
  if (looksLikeMemorySupport(context.card, text)) {
    const outputs = runnerReactiveDefenseOutputFacts(
      context.signals.structuredEffects,
    );
    // Spare MU does not erase the independent current defensive purpose of a
    // restricted Link pool. An acute MU demand keeps its existing Rig owner.
    if (
      runnerTraceDefenseFunctionalCoverage(
        context.signals.structuredEffects,
      ).includes("trace_credit_support") &&
      visibleRunnerTraceThreat(params.input) &&
      currentNeedForCard(params, context, "memory_support") !== "acute" &&
      outputs &&
      !outputs.economy &&
      !outputs.drawOrSearch &&
      !outputs.actionEconomy
    )
      return "defense_support";
    return "memory_support";
  }
  if (looksLikeRunEvent(context.card, context.card.rulesText ?? text))
    return "run_event";
  if (runnerEffectsProvideEncounterIceDerez(context.signals.structuredEffects))
    return "access_payoff";
  if (
    cardProvidesTraceDefense(context) &&
    // Typed reactive functions share the independent-output guard below.
    // A real income/draw capability must survive an additional trace role.
    runnerReactiveDefenseOutputFacts(context.signals.structuredEffects) ===
      undefined
  )
    return "defense_support";
  if (looksLikeBreaker(context.card, text)) return "breaker_or_rig_piece";
  if (
    runnerEffectsHaveOnlyTagClearCreditPool(context.signals.structuredEffects)
  )
    return "defense_support";
  const reactiveRole = reactiveDefenseRole(context);
  if (reactiveRole) return reactiveRole;
  if (looksLikeBankTool(text)) return "bank_tool";
  if (economyFunctions.permitsGeneralEconomy && looksLikeEconomyTool(text))
    return "economy_engine";
  if (
    runnerEffectsProvideSearch(context.signals.structuredEffects) ||
    runnerEffectsProvideTopTrashRecovery(context.signals.structuredEffects) ||
    looksLikeDrawOrSearch(text)
  )
    return "draw_or_search_engine";
  if (
    runnerEffectsProvideProgramTrashPrevention(
      context.signals.structuredEffects,
    ) ||
    looksLikeDefense(text)
  )
    return "defense_support";
  if (
    context.signals.planRoles.includes("information") ||
    context.signals.planRoles.includes("protect_virus_counters") ||
    runnerEffectsProvideExposeInformation(context.signals.structuredEffects) ||
    runnerEffectsProvideMultiaccess(context.signals.structuredEffects) ||
    looksLikeAccessPayoff(text)
  )
    return "access_payoff";
  if (context.duplicateInstalled) return "duplicate_or_low_value";
  return "unknown";
}

function availabilityForCard(
  context: CardContext,
  role: RunnerHandDevelopmentRole,
): RunnerHandDevelopmentAvailability {
  if (
    context.legalAction &&
    context.signals.requiresSameTurnAccess &&
    context.sameTurnAccessFollowupAvailable !== true
  ) {
    return "timing_blocked";
  }
  if (context.legalAction) return "legal_now";
  if (role === "duplicate_or_low_value" || role === "unknown") {
    return "not_relevant_now";
  }
  if (memoryBlocked(context)) return "missing_mu";
  if (
    context.installOrPlayCost !== undefined &&
    context.installOrPlayCost > 0 &&
    context.installOrPlayCost > context.currentCredits
  ) {
    return "missing_credits";
  }
  if (looksPotentiallyPlayable(context.card, context.signals.text)) {
    return "timing_blocked";
  }
  return "not_relevant_now";
}

function currentNeedForCard(
  params: EvaluateRunnerHandDevelopmentParams,
  context: CardContext,
  role: RunnerHandDevelopmentRole,
): RunnerHandDevelopmentCurrentNeed {
  // A one-shot event's printed credit vocabulary is not a guaranteed income
  // quote. Random/unquoted output cannot establish an acute economy engine.
  // Current positive liquid routes remain with the existing Economy owner.
  if (
    role === "economy_engine" &&
    context.card.type === "event" &&
    !context.matchingCandidates.some(
      (candidate) =>
        candidate.economyProjection?.kind === "immediate_liquid" &&
        candidate.economyProjection.reliability === "guaranteed" &&
        candidate.economyProjection.creditRestriction === "general" &&
        (candidate.economyProjection.netLiquidCreditGain ?? 0) > 0,
    )
  )
    return "none";
  // The Engine omits this event when its restricted install window has no
  // current target. Its expiring install bit cannot create an acute general
  // credit need merely because the printed text contains "gain".
  if (
    !context.legalAction &&
    runnerHasOnlyProgramInstallActionBundle(context.card.definitionId)
  ) {
    return "none";
  }
  const intent = params.strategicIntent;
  const setupEngine = new Set(intent?.setupEngine ?? []);
  const credits = params.input.playerView.own.credits;
  const removesCurrentTags = context.matchingCandidates.some(
    (candidate) =>
      candidate.tagEffectProfile?.kind === "remove_tags" &&
      candidate.tagEffectProfile.acuteTagRemoval,
  );
  if (removesCurrentTags) {
    return params.input.playerView.own.tags > 0 ? "acute" : "none";
  }
  if (context.answersVisibleCoverageNeed) return "useful_now";
  const rigDemandNeed = runnerRigDemandNeedForCard(params, context.card, role);
  if (rigDemandNeed !== undefined) return rigDemandNeed;
  if (
    role === "draw_or_search_engine" &&
    shouldDeferGenericRecycling(params, context)
  ) {
    return "none";
  }
  if (
    role === "draw_or_search_engine" &&
    context.legalAction?.type === "play_event" &&
    (context.legalAction.payload?.drawCardsAmount === 0 ||
      runnerDrawProjectionFor(context.legalAction)?.projectedNetHandDelta === 0)
  ) {
    return "none";
  }
  if (
    role === "draw_or_search_engine" &&
    context.legalAction?.type === "play_event" &&
    context.matchingCandidates.some(
      (candidate) =>
        candidate.actionId === context.legalAction?.actionId &&
        candidate.economyProjection?.timing === "immediate" &&
        candidate.economyProjection.netHandDelta !== undefined &&
        candidate.economyProjection.netHandDelta >
          Math.max(
            0,
            params.input.playerView.own.maxHandSize -
              params.input.playerView.own.gripOrHq.length,
          ),
    )
  ) {
    // A generic draw-engine label cannot justify forced excess cards. Exact
    // answer draws remain bound to their Coverage/Defense owner independently.
    return "none";
  }
  if (
    role === "draw_or_search_engine" &&
    recoveryOnlySearchHasNoVisibleTarget(params.input, context) &&
    !doctrineSupportsProspectiveRecoveryInfrastructure(params, context)
  ) {
    return "none";
  }
  if (
    role === "economy_engine" &&
    context.signals.requiresHostedIcebreaker &&
    context.hostableIcebreakerAvailable !== true
  ) {
    return "later";
  }
  if (
    role === "economy_engine" &&
    selfDamageEconomyWouldBreakRequiredHandBuffer(params.input, context)
  ) {
    return "none";
  }
  switch (role) {
    case "maintenance_support":
      return "none";
    case "delayed_install_engine":
      return runnerDelayedInstallDemandCount(params.input) > 0 ||
        runnerStagedShellCounterDemand(params.input) > 0
        ? "useful_now"
        : runnerHasDelayedInstallDoctrine(params)
          ? "setup"
          : "none";
    case "memory_support":
      return params.deckCapabilities?.runner?.memoryProfile
        .missingMemoryPressure || context.memoryAvailable === 0
        ? "acute"
        : setupEngine.has("runner.rig_first")
          ? "useful_now"
          : "setup";
    case "breaker_or_rig_piece":
      return runnerNeedsCoverageFromHand(params.deckCapabilities)
        ? "acute"
        : setupEngine.has("runner.rig_first") ||
            setupEngine.has("runner.search_breaker_setup")
          ? "useful_now"
          : "setup";
    case "economy_engine":
    case "bank_tool":
      return credits <= 2
        ? "acute"
        : setupEngine.has("runner.economy_setup_before_pressure")
          ? "useful_now"
          : "setup";
    case "draw_or_search_engine":
      return setupEngine.has("runner.draw_or_search_setup") ||
        setupEngine.has("runner.search_breaker_setup")
        ? "useful_now"
        : "setup";
    case "access_payoff":
      if (
        runnerEffectsProvidePostBreakIceTrash(
          context.signals.structuredEffects,
        ) ||
        runnerEffectsProvideEncounterIceDerez(context.signals.structuredEffects)
      ) {
        // Preparation needs the run owner's complete manipulation sequence.
        // Derez is not permanent removal; its follow-up remains a separate
        // investment question. Generic setup must not invent that consumer.
        return "none";
      }
      if (
        context.signals.planRoles.includes("information") ||
        runnerEffectsProvideAccessTriggeredInstalledExpose(
          context.signals.structuredEffects,
        )
      ) {
        return runnerInformationDevelopmentNeed(params.input, context);
      }
      return intentHasPressure(intent) ? "useful_now" : "setup";
    case "run_event":
      return intent?.executionStyle === "runner.run_event_tempo"
        ? "useful_now"
        : intentHasPressure(intent)
          ? "setup"
          : "later";
    case "defense_support":
      return defenseSupportNeed(params.input, context);
    case "duplicate_or_low_value":
    case "unknown":
      return context.legalAction ? "later" : "none";
  }
}

function runnerInformationDevelopmentNeed(
  input: AiDecisionInput,
  context: CardContext,
): RunnerHandDevelopmentCurrentNeed {
  const exposesInstalledRoots =
    runnerEffectsProvideAccessTriggeredInstalledExpose(
      context.signals.structuredEffects,
    );
  const unknownInstalledTargetCount = input.playerView.servers.reduce(
    (count, server) =>
      count +
      [...server.ice, ...(exposesInstalledRoots ? server.root : [])].filter(
        (card) => card.known === false && card.rezzed !== true,
      ).length,
    0,
  );
  if (unknownInstalledTargetCount <= 0) return "none";

  // One-shot information events are emitted as LegalActions only when the
  // Engine has a current, rule-valid exposure target. Persistent information
  // tools instead establish the same plan purpose while unknown ICE remains.
  if (context.card.type === "event") {
    return context.legalAction ? "useful_now" : "none";
  }
  return "useful_now";
}

function doctrineSupportsProspectiveRecoveryInfrastructure(
  params: EvaluateRunnerHandDevelopmentParams,
  context: CardContext,
): boolean {
  const definitionId = context.card.definitionId;
  if (
    !definitionId ||
    !params.strategicIntent?.engineLineIds?.includes(
      "runner.engine.consumption_recovery",
    )
  ) {
    return false;
  }
  const provider = params.strategicIntent.engineProviders?.find(
    (entry) =>
      entry.cardId === definitionId &&
      entry.capabilities.includes("runner.recovery.program_or_hardware") &&
      entry.additivity === "redundant_by_default",
  );
  if (!provider) return false;
  const installedProviderIds = new Set(
    (params.input.playerView.own.rig ?? [])
      .map((card) => card.definitionId)
      .filter((entry) => entry !== undefined),
  );
  return !params.strategicIntent.engineProviders?.some(
    (entry) =>
      entry.capabilities.includes("runner.recovery.program_or_hardware") &&
      installedProviderIds.has(entry.cardId),
  );
}

function defenseSupportNeed(
  input: AiDecisionInput,
  context: CardContext,
): RunnerHandDevelopmentCurrentNeed {
  const damage = runnerDamageThreatAssessment(input).flatlineRisk;
  if (cardHasHandSizeSupport(context)) {
    const handSizeBonus = Math.max(0, context.card.maxHandSizeBonus ?? 0);
    if (handSizeBonus <= 0 || input.playerView.own.stackOrRdCount <= 0) {
      return "none";
    }
    if (
      damage.level === "confirmed" ||
      damage.level === "critical" ||
      damage.effectiveMaxHandSize < damage.uncappedRecommendedHandFloor
    ) {
      return "useful_now";
    }
    return "setup";
  }
  const damagePrevention = runnerEffectsProvideDamagePrevention(
    context.signals.structuredEffects,
  );
  if (damagePrevention) {
    const types = runnerEffectsDamagePreventionTypes(
      context.signals.structuredEffects,
    );
    const compatibleDamage =
      types.length === 3
        ? damage
        : runnerDamageThreatAssessment(input, undefined, types).flatlineRisk;
    if (
      compatibleDamage.level === "confirmed" ||
      compatibleDamage.level === "critical"
    ) {
      return "acute";
    }
    if (compatibleDamage.level === "suspected") return "setup";
  }
  const tagPrevention = runnerEffectsProvideTagPrevention(
    context.signals.structuredEffects,
  );
  if (tagPrevention && visibleRunnerTagThreat(input)) {
    return input.playerView.own.tags > 0 ? "none" : "setup";
  }
  if (cardProvidesTraceDefense(context) && visibleRunnerTraceThreat(input)) {
    return "setup";
  }
  if (damagePrevention || tagPrevention || cardProvidesTraceDefense(context)) {
    return "none";
  }
  if (!visibleRunnerThreat(input)) return "none";
  return "setup";
}

function cardProvidesTraceDefense(context: CardContext): boolean {
  return (
    context.signals.functionSignals.includes("defense.trace_defense") ||
    context.signals.structuredEffects.some(
      (effect) =>
        effect.timing === "trace_window" &&
        (effect.kind === "base_link" || effect.kind === "link"),
    )
  );
}

function cardHasHandSizeSupport(context: CardContext): boolean {
  return (
    context.signals.effectTargets.some((target) =>
      target.includes("hand_size"),
    ) ||
    context.signals.roles.includes("handlimit") ||
    context.signals.text.includes("hand_size")
  );
}

function selfDamageEconomyWouldBreakRequiredHandBuffer(
  input: AiDecisionInput,
  context: CardContext,
): boolean {
  const selfUnpreventableDamage =
    context.signals.effectTargets.some((target) =>
      target.includes("self_unpreventable_brain_damage"),
    ) ||
    (context.legalAction?.payload?.damageCannotBePrevented === true &&
      context.legalAction.payload.damageType === "core");
  if (!selfUnpreventableDamage) return false;
  const minimumDamage = Math.min(
    ...input.legalActions
      .filter((action) => actionMatchesCard(action, context.card))
      .map((action) => action.payload?.damageAmount)
      .filter(
        (amount): amount is number =>
          typeof amount === "number" && Number.isFinite(amount) && amount > 0,
      ),
  );
  if (!Number.isFinite(minimumDamage)) return true;
  const risk = runnerDamageThreatAssessment(input).flatlineRisk;
  return (
    risk.handCount - minimumDamage < risk.recommendedHandFloor ||
    risk.effectiveMaxHandSize - minimumDamage <
      risk.uncappedRecommendedHandFloor
  );
}

function recoveryOnlySearchHasNoVisibleTarget(
  input: AiDecisionInput,
  context: CardContext,
): boolean {
  const recoveryOnly =
    runnerEffectsProvideTopTrashRecovery(context.signals.structuredEffects) &&
    !context.signals.structuredEffects.some(
      (effect) =>
        effect.kind === "draw" ||
        (effect.kind === "search" && effect.target !== "top_trash_card"),
    );
  if (!recoveryOnly) return false;
  const boundRecoveryTarget =
    typeof context.legalAction?.payload?.targetCardId === "string" ||
    typeof context.legalAction?.payload?.targetCardDefinitionId === "number";
  if (context.card.type === "event" && !boundRecoveryTarget) return true;
  return input.playerView.own.heapOrArchives.length === 0;
}

function currentNeedAdjustedByPersistentInstall(
  currentNeed: RunnerHandDevelopmentCurrentNeed,
  evaluation: RunnerPersistentInstallEvaluation | undefined,
): RunnerHandDevelopmentCurrentNeed {
  if (!evaluation) return currentNeed;
  if (evaluation.engineAssessment.readiness === "blocked") {
    return currentNeed === "acute" ? "later" : "none";
  }
  if (evaluation.finalInstallFit <= -650) {
    if (persistentInstallRouteBlocked(evaluation)) return currentNeed;
    return currentNeed === "acute" ? "later" : "none";
  }
  if (
    currentNeed === "none" &&
    (evaluation.capabilityDelta === "cumulative_capacity" ||
      evaluation.capabilityDelta === "risk_reduction" ||
      evaluation.capabilityDelta === "stable_upgrade") &&
    evaluation.finalInstallFit >= 350
  ) {
    return "useful_now";
  }
  if (currentNeed === "later" && evaluation.finalInstallFit >= 500) {
    return "setup";
  }
  if (
    currentNeed === "none" &&
    evaluation.engineAssessment.readiness === "ready_now" &&
    evaluation.finalInstallFit > 0
  ) {
    return "setup";
  }
  return currentNeed;
}

function evaluateRunnerPersistentInstall(
  params: EvaluateRunnerHandDevelopmentParams,
  context: CardContext,
  role: RunnerHandDevelopmentRole,
  currentNeed: RunnerHandDevelopmentCurrentNeed,
): RunnerPersistentInstallEvaluation | undefined {
  const action = context.legalAction;
  if (!action || !actionAppliesPersistentInstallFitNow(action))
    return undefined;
  if (!isPersistentRunnerCard(context.card)) return undefined;

  const profile = persistentFunctionalProfileForCard(
    context.card,
    context.signals.text,
    params.input.playerView.own.stackOrRdCount > 0,
  );
  const installedPersistentCards = (params.input.playerView.own.rig ?? [])
    .filter((card) => card.known !== false)
    .map((card) => ({
      card,
      profile: persistentFunctionalProfileForCard(
        card,
        signalsForCard(card, []).text,
      ),
    }));
  const installedProfiles = installedPersistentCards.map(
    ({ profile: installedProfile }) => installedProfile,
  );
  const existingFunctionalCoverage = sortedUnique(
    installedProfiles.flatMap((installed) => installed.functionalCoverage),
  );
  const newFunctionalCoverage = sortedUnique(
    profile.functionalCoverage.filter(
      (coverage) =>
        !persistentCoverageAlreadyPresent(coverage, existingFunctionalCoverage),
    ),
  );
  const installedSameDefinitionCount = context.card.definitionId
    ? (params.input.playerView.own.rig ?? []).filter(
        (installed) => installed.definitionId === context.card.definitionId,
      ).length
    : 0;
  const installedSameFunctionalGroupCount = installedProfiles.filter(
    (installed) => persistentProfilesOverlap(profile, installed),
  ).length;
  const engineAssessment = persistentEngineAssessmentForInstall({
    params,
    profile,
    installedSameDefinitionCount,
    installedSameFunctionalGroupCount,
  });
  const replacementAssessment = persistentDeckReplacementAssessment({
    candidateCard: context.card,
    candidateProfile: profile,
    installed: installedPersistentCards,
  });
  const installedSameRandomBreakProfileCount =
    profile.randomBreakOrDamageProfileId
      ? installedProfiles.filter(
          (installed) =>
            installed.randomBreakOrDamageProfileId ===
            profile.randomBreakOrDamageProfileId,
        ).length
      : 0;
  const breakerVariant = breakerVariantAssessment(
    params,
    context.card,
    profile,
  );
  const stackabilityClass = stackabilityClassForPersistentInstall(
    params,
    profile,
    installedProfiles,
    installedSameDefinitionCount,
    installedSameFunctionalGroupCount,
  );
  const capabilityDelta = capabilityDeltaForPersistentInstall({
    params,
    profile,
    installedProfiles,
    existingFunctionalCoverage,
    newFunctionalCoverage,
    stackabilityClass,
    installedSameDefinitionCount,
    installedSameFunctionalGroupCount,
    currentNeed,
    breakerVariant,
  });
  const cheaperRepair = cheaperIncomeRepairInsteadOfReplacement(
    params.input,
    context.card,
    action,
  );
  const duplicateRole = cheaperRepair
    ? "redundant_duplicate"
    : duplicateRoleForPersistentInstall({
        params,
        profile,
        installedProfiles,
        capabilityDelta,
        installedSameDefinitionCount,
        installedSameFunctionalGroupCount,
        currentNeed,
        breakerVariant,
      });
  const installCost = Math.max(
    0,
    context.installOrPlayCost ?? actionCreditCost(action) ?? 0,
  );
  const engineNeedsProtectedReserve =
    engineAssessment.readiness === "ready_now" ||
    engineAssessment.readiness === "setup";
  const creditsAfterInstall = params.input.playerView.own.credits - installCost;
  const handAfterInstall = Math.max(
    0,
    params.input.playerView.own.gripOrHq.length -
      Number(
        params.input.playerView.own.gripOrHq.some(
          (c) => c.instanceId === context.card.instanceId,
        ),
      ),
  );
  const handCapacityMaySpendReserve = proactiveHandCapacitySetupMaySpendReserve(
    {
      params,
      profile,
      card: context.card,
      action,
      installCost,
      creditsAfterInstall,
      handAfterInstall,
    },
  );
  const protectedCreditReserve =
    engineNeedsProtectedReserve && !handCapacityMaySpendReserve
      ? engineAssessment.kind === "successful_run_followup_engine" &&
        engineAssessment.outputCapabilities.length === 1 &&
        engineAssessment.outputCapabilities[0] === "credits"
        ? minimumCreditFloorForPersistentInstall(params.input)
        : desiredCreditReserveForPersistentEngine(params.input)
      : undefined;
  const incomeRecovery = persistentIncomeInstallRecovery(
    params.input,
    context.card,
    action,
    installCost,
    creditsAfterInstall,
  );
  const safeInstallTargetCredits =
    protectedCreditReserve !== undefined
      ? Math.max(
          installCost,
          installCost +
            protectedCreditReserve -
            (incomeRecovery?.creditGain ?? 0),
        )
      : undefined;
  const memoryCost = context.memoryCost;
  const memoryAfterInstall =
    context.memoryAvailable !== undefined && memoryCost !== undefined
      ? context.memoryAvailable - memoryCost
      : undefined;
  const marginalUtilityScore = marginalUtilityScoreForPersistentInstall({
    params,
    profile,
    capabilityDelta,
    duplicateRole,
    installedSameFunctionalGroupCount,
    currentNeed,
    handSizeBonus: Math.max(0, context.card.maxHandSizeBonus ?? 0),
  });
  const opportunityPenalty = opportunityPenaltyForPersistentInstall({
    profile,
    capabilityDelta,
    duplicateRole,
    installCost,
    newFunctionalCoverage,
  });
  const acuteDamagePreventionReserveSpend =
    role === "defense_support" &&
    currentNeed === "acute" &&
    profile.damagePrevention &&
    creditsAfterInstall >= 0;
  const reservePenalty = acuteDamagePreventionReserveSpend
    ? 0
    : reservePenaltyForPersistentInstall({
        params,
        profile,
        card: context.card,
        action,
        installCost,
        creditsAfterInstall,
        handAfterInstall,
      });
  const handBufferPenalty = handBufferPenaltyForPersistentInstall({
    params,
    profile,
    handAfterInstall,
    duplicateRole,
  });
  const muPressurePenalty = muPressurePenaltyForPersistentInstall({
    card: context.card,
    ...(memoryAfterInstall !== undefined ? { memoryAfterInstall } : {}),
  });
  const displacementPenalty =
    (action.payload?.runnerProgramTrashBeforeInstall === true
      ? -(context.installSacrificePenalty ?? 1200)
      : 0) +
    (replacementAssessment.status === "blocked_unvalued_loss" ? -1600 : 0);
  const rigDemandBinding = runnerRigDemandBindingForCard(params, context.card);
  const rigDemandFitScore = Math.max(
    runnerRigDemandFitScore(params, rigDemandBinding),
    context.answersVisibleCoverageNeed
      ? runnerRigDemandFitForDemand({
          sourceKind: "visible_threat",
          horizon: "current_step",
          requirement: "required_simultaneously",
          capabilityId: "breaker_coverage",
        })
      : 0,
  );
  const finalInstallFit =
    marginalUtilityScore +
    opportunityPenalty +
    reservePenalty +
    handBufferPenalty +
    muPressurePenalty +
    displacementPenalty +
    rigDemandFitScore;

  return {
    schemaVersion: RUNNER_PERSISTENT_INSTALL_EVALUATION_SCHEMA_VERSION,
    actionId: action.actionId,
    ...(context.card.definitionId ? { cardId: context.card.definitionId } : {}),
    ...(context.card.title ? { title: context.card.title } : {}),
    ...(context.card.type ? { cardType: context.card.type } : {}),
    installCost,
    creditsAfterInstall,
    handAfterInstall,
    ...(memoryCost !== undefined ? { memoryCost } : {}),
    ...(memoryAfterInstall !== undefined ? { memoryAfterInstall } : {}),
    ...(protectedCreditReserve !== undefined ? { protectedCreditReserve } : {}),
    ...(safeInstallTargetCredits !== undefined
      ? { safeInstallTargetCredits }
      : {}),
    ...(incomeRecovery ? { incomeRecovery } : {}),
    installedSameDefinitionCount,
    installedSameFunctionalGroupCount,
    engineAssessment,
    replacementAssessment,
    existingFunctionalCoverage,
    newFunctionalCoverage,
    capabilityDelta,
    stackabilityClass,
    duplicateRole,
    marginalUtilityScore,
    opportunityPenalty,
    reservePenalty,
    handBufferPenalty,
    muPressurePenalty,
    displacementPenalty,
    rigDemandFitScore,
    boundRigDemandIds: rigDemandBinding?.boundDemandIds ?? [],
    finalInstallFit: cheaperRepair
      ? Math.min(-900, finalInstallFit)
      : finalInstallFit,
    evidence: persistentInstallEvidence({
      profile,
      engineAssessment,
      replacementAssessment,
      capabilityDelta,
      stackabilityClass,
      duplicateRole,
      installedSameDefinitionCount,
      installedSameFunctionalGroupCount,
      newFunctionalCoverage,
      installCost,
      creditsAfterInstall,
      handAfterInstall,
      ...(memoryAfterInstall !== undefined ? { memoryAfterInstall } : {}),
      ...(protectedCreditReserve !== undefined
        ? { protectedCreditReserve }
        : {}),
      ...(safeInstallTargetCredits !== undefined
        ? { safeInstallTargetCredits }
        : {}),
      marginalUtilityScore,
      opportunityPenalty,
      reservePenalty,
      handBufferPenalty,
      muPressurePenalty,
      displacementPenalty,
      rigDemandFitScore,
      finalInstallFit,
      handSizeBonus: Math.max(0, context.card.maxHandSizeBonus ?? 0),
      role,
      installedSameRandomBreakProfileCount,
      breakerVariantEvidence: breakerVariant.evidence,
    }).concat(
      cheaperRepair
        ? [
            `runner_unique_income_repair_dominates_replacement:${cheaperRepair.actionId}`,
          ]
        : [],
      acuteDamagePreventionReserveSpend
        ? ["persistent_install_acute_damage_prevention_reserve_spend"]
        : [],
      incomeRecovery
        ? [
            "persistent_install_guaranteed_income_recovery",
            `persistent_install_recovery_clicks:${incomeRecovery.recoveryClicks}`,
            `persistent_install_recovery_credit_gain:${incomeRecovery.creditGain}`,
            "persistent_install_future_income_not_current_cash",
          ]
        : [],
      rigDemandBinding
        ? [
            `runner_rig_demand_retention:${rigDemandBinding.retentionValue}`,
            `runner_rig_demand_install_readiness:${rigDemandBinding.installReadiness}`,
            ...rigDemandBinding.boundDemandIds.map(
              (demandId) => `runner_rig_bound_demand:${demandId}`,
            ),
          ]
        : [],
    ),
  };
}

function runnerRigDemandBindingForCard(
  params: EvaluateRunnerHandDevelopmentParams,
  card: VisibleCard,
): RunnerHandDevelopmentRigDemandBinding | undefined {
  const fact = params.rigDemandProjection?.cardRetentionFacts.find(
    (candidate) => candidate.cardInstanceId === card.instanceId,
  );
  if (!fact) return undefined;
  return {
    boundDemandIds: [...fact.boundDemandIds],
    retentionValue: fact.retentionValue,
    installReadiness: fact.installReadiness,
  };
}

function runnerRigDemandNeedForCard(
  params: EvaluateRunnerHandDevelopmentParams,
  card: VisibleCard,
  role: RunnerHandDevelopmentRole,
): RunnerHandDevelopmentCurrentNeed | undefined {
  if (!params.rigDemandProjection || !runnerRigDemandScopedCard(card, role)) {
    return undefined;
  }
  const fact = params.rigDemandProjection.cardRetentionFacts.find(
    (candidate) => candidate.cardInstanceId === card.instanceId,
  );
  if (!fact || fact.boundDemandIds.length === 0) return "none";
  if (fact.installReadiness === "current_step_legal") return "acute";
  if (fact.installReadiness === "next_milestone_legal") {
    return restrictedRunCreditParentReady(params, fact.boundDemandIds)
      ? "useful_now"
      : "none";
  }
  if (fact.retentionValue === "required") return "later";
  if (fact.retentionValue === "preferred") return "later";
  return "none";
}

function restrictedRunCreditParentReady(
  params: EvaluateRunnerHandDevelopmentParams,
  boundDemandIds: readonly string[],
): boolean {
  const projection = params.rigDemandProjection;
  if (!projection) return true;
  const restrictedSupportDemands = projection.roleDemands.filter(
    (demand) =>
      boundDemandIds.includes(demand.demandId) &&
      demand.capabilityId.startsWith("restricted_run_credit:") &&
      demand.requirement === "conditional_support",
  );
  if (restrictedSupportDemands.length === 0) return true;
  return restrictedSupportDemands.some((supportDemand) => {
    const parent = projection.roleDemands.find(
      (demand) => demand.demandId === supportDemand.sourceNeedId,
    );
    return parent?.providers.some((provider) =>
      ["installed", "in_hand"].includes(provider.acquisitionState),
    );
  });
}

function runnerRigDemandScopedCard(
  card: VisibleCard,
  role: RunnerHandDevelopmentRole,
): boolean {
  return (
    role === "memory_support" ||
    role === "breaker_or_rig_piece" ||
    runnerRestrictedRunCreditProfile(card.definitionId) !== undefined
  );
}

function runnerRigDemandFitScore(
  params: EvaluateRunnerHandDevelopmentParams,
  binding: RunnerHandDevelopmentRigDemandBinding | undefined,
): number {
  if (!binding || binding.boundDemandIds.length === 0) return 0;
  const demands = params.rigDemandProjection?.roleDemands.filter((demand) =>
    binding.boundDemandIds.includes(demand.demandId),
  );
  if (!demands || demands.length === 0) return 0;
  return Math.max(...demands.map(runnerRigDemandFitForDemand));
}

function runnerRigDemandFitForDemand(
  demand: Pick<
    RunnerRigRoleDemand,
    "sourceKind" | "horizon" | "requirement" | "capabilityId"
  >,
): number {
  if (demand.sourceKind === "deck_doctrine") return 0;
  if (
    demand.capabilityId.startsWith("restricted_run_credit:") &&
    demand.requirement === "conditional_support"
  ) {
    return demand.horizon === "current_step" ? 320 : 240;
  }
  if (
    demand.horizon === "current_step" &&
    demand.requirement === "required_simultaneously"
  ) {
    return 520;
  }
  if (
    demand.horizon === "next_rig_milestone" &&
    demand.requirement === "required_simultaneously"
  ) {
    return 340;
  }
  if (demand.requirement === "preferred_simultaneously") return 220;
  if (
    demand.requirement === "alternative_provider" ||
    demand.requirement === "conditional_support"
  ) {
    return 80;
  }
  return 0;
}

function strategicFitForCard(
  intent: RunnerStrategicIntentProfile | undefined,
  availability: RunnerHandDevelopmentAvailability,
  role: RunnerHandDevelopmentRole,
  currentNeed: RunnerHandDevelopmentCurrentNeed,
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation,
): RunnerHandDevelopmentStrategicFit {
  if (
    persistentInstallEvaluation &&
    persistentInstallEvaluation.finalInstallFit <= -650
  ) {
    return "weak";
  }
  if (availability === "missing_credits" || availability === "missing_mu") {
    return currentNeed === "acute" || currentNeed === "useful_now"
      ? "blocked"
      : "medium";
  }
  if (role === "duplicate_or_low_value" || role === "unknown") return "weak";
  if (currentNeed === "none") return "weak";
  if (roleMatchesStrategicIntent(role, intent)) return "strong";
  if (currentNeed === "acute" || currentNeed === "useful_now") return "strong";
  if (currentNeed === "setup") return "medium";
  return "weak";
}

function fundingNeedForCard(
  input: AiDecisionInput,
  context: CardContext,
  availability: RunnerHandDevelopmentAvailability,
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation,
): RunnerHandDevelopmentFundingNeed | undefined {
  const installOrPlayCost = context.installOrPlayCost;
  if (installOrPlayCost === undefined) return undefined;
  const safeInstallTargetCredits =
    persistentInstallEvaluation?.safeInstallTargetCredits;
  const hardFloorTargetCredits =
    persistentInstallEvaluation !== undefined &&
    persistentInstallEvaluation.reservePenalty <= -900
      ? installOrPlayCost + minimumCreditFloorForPersistentInstall(input)
      : undefined;
  // The funding goal must include the same protected floor before an
  // affordable LegalAction exists. This is a budget, not a future action.
  const breakerFloorTargetCredits =
    context.card.type === "program" &&
    installOrPlayCost > 0 &&
    looksLikeBreaker(context.card, context.signals.text)
      ? installOrPlayCost + minimumCreditFloorForPersistentInstall(input)
      : undefined;
  const targetCredits = Math.max(
    installOrPlayCost,
    safeInstallTargetCredits ?? 0,
    hardFloorTargetCredits ?? 0,
    breakerFloorTargetCredits ?? 0,
  );
  if (
    availability !== "missing_credits" &&
    input.playerView.own.credits >= targetCredits
  ) {
    return undefined;
  }
  return {
    installOrPlayCost,
    targetCredits,
    missingCredits: Math.max(0, targetCredits - input.playerView.own.credits),
    reason:
      availability === "missing_credits"
        ? "cannot_pay"
        : desiredCreditReserveForPersistentEngine(input) >= 6
          ? "would_break_run_reserve"
          : "would_break_floor",
  };
}

function deferReasonForCard(
  availability: RunnerHandDevelopmentAvailability,
  role: RunnerHandDevelopmentRole,
  currentNeed: RunnerHandDevelopmentCurrentNeed,
  liquidityTiming: RunnerHandDevelopmentLiquidityTiming,
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation,
  fundingNeed?: RunnerHandDevelopmentFundingNeed,
): RunnerHandDevelopmentDeferReason {
  if (
    persistentInstallEvaluation?.duplicateRole === "redundant_duplicate" ||
    persistentInstallEvaluation?.replacementAssessment.status ===
      "already_satisfied"
  ) {
    return "duplicate";
  }
  if (
    persistentInstallEvaluation?.replacementAssessment.status ===
    "blocked_unvalued_loss"
  ) {
    return "replacement_conflict";
  }
  if (
    availability === "legal_now" &&
    fundingNeed !== undefined &&
    fundingNeed.reason !== "cannot_pay" &&
    liquidityTiming !== "immediate"
  ) {
    return "preserve_credit_floor";
  }
  if (
    persistentInstallEvaluation &&
    persistentInstallEvaluation.reservePenalty <= -900 &&
    liquidityTiming !== "immediate"
  ) {
    return "preserve_credit_floor";
  }
  if (
    persistentInstallEvaluation &&
    persistentInstallEvaluation.finalInstallFit <= 0
  ) {
    if (
      persistentInstallEvaluation.displacementPenalty < 0 ||
      persistentInstallEvaluation.muPressurePenalty < 0
    ) {
      return "missing_mu";
    }
    if (
      availability === "legal_now" &&
      (currentNeed === "acute" || currentNeed === "useful_now") &&
      persistentInstallEvaluation.finalInstallFit === 0
    ) {
      return "none";
    }
    return "stronger_override";
  }
  if (role === "duplicate_or_low_value") return "duplicate";
  if (availability === "missing_credits") return "missing_credits";
  if (availability === "missing_mu") return "missing_mu";
  if (availability === "timing_blocked") return "timing";
  if (currentNeed === "none") return "no_current_need";
  return "none";
}

function priorityForCard(params: {
  availability: RunnerHandDevelopmentAvailability;
  developmentRole: RunnerHandDevelopmentRole;
  strategicFit: RunnerHandDevelopmentStrategicFit;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation;
}): number {
  const installFitPriority =
    params.persistentInstallEvaluation !== undefined
      ? Math.round(params.persistentInstallEvaluation.finalInstallFit / 3)
      : 0;
  return clampPriority(
    rolePriority(params.developmentRole) +
      availabilityPriority(params.availability) +
      fitPriority(params.strategicFit) +
      needPriority(params.currentNeed) +
      installFitPriority,
  );
}

function redactedEvidenceForCard(params: {
  context: CardContext;
  developmentRole: RunnerHandDevelopmentRole;
  availability: RunnerHandDevelopmentAvailability;
  strategicFit: RunnerHandDevelopmentStrategicFit;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  liquidityTiming: RunnerHandDevelopmentLiquidityTiming;
  fundingNeed?: RunnerHandDevelopmentFundingNeed;
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation;
}): string[] {
  const persistent = params.persistentInstallEvaluation;
  return [
    "source:own_runner_hand",
    `card_type:${params.context.card.type ?? "unknown"}`,
    `hand_role:${params.developmentRole}`,
    `availability:${params.availability}`,
    `strategic_fit:${params.strategicFit}`,
    `current_need:${params.currentNeed}`,
    `liquidity_timing:${params.liquidityTiming}`,
    `legal_action_present:${params.context.legalAction !== undefined}`,
    `matching_action_candidates:${params.context.matchingCandidates.length}`,
    `duplicate_installed:${params.context.duplicateInstalled}`,
    ...(runnerEffectsProvideBreakerCredits(
      params.context.signals.structuredEffects,
    )
      ? ["breaker_recurring_economy"]
      : []),
    ...(params.context.signals.requiresSameTurnAccess
      ? [
          "same_turn_access_required:true",
          `same_turn_access_followup_available:${params.context.sameTurnAccessFollowupAvailable === true}`,
        ]
      : []),
    ...(params.context.signals.requiresHostedIcebreaker
      ? [
          "hosted_icebreaker_required:true",
          `hostable_icebreaker_available:${params.context.hostableIcebreakerAvailable === true}`,
        ]
      : []),
    ...(params.context.memoryAvailable !== undefined
      ? [`memory_available:${params.context.memoryAvailable}`]
      : []),
    ...(params.context.memoryCost !== undefined
      ? [`memory_cost:${params.context.memoryCost}`]
      : []),
    ...(params.fundingNeed
      ? [
          `funding_install_or_play_cost:${params.fundingNeed.installOrPlayCost}`,
          `funding_target_credits:${params.fundingNeed.targetCredits}`,
          `funding_missing_credits:${params.fundingNeed.missingCredits}`,
          `funding_reason:${params.fundingNeed.reason}`,
        ]
      : []),
    ...(persistent
      ? [
          "persistent_install_evaluation:true",
          `stackability_class:${persistent.stackabilityClass}`,
          `capability_delta:${persistent.capabilityDelta}`,
          `duplicate_role:${persistent.duplicateRole}`,
          `persistent_engine_kind:${persistent.engineAssessment.kind}`,
          `persistent_engine_readiness:${persistent.engineAssessment.readiness}`,
          `deck_replacement_status:${persistent.replacementAssessment.status}`,
          `installed_same_definition_count:${persistent.installedSameDefinitionCount}`,
          `installed_same_functional_group_count:${persistent.installedSameFunctionalGroupCount}`,
          `marginal_utility_score:${persistent.marginalUtilityScore}`,
          `opportunity_penalty:${persistent.opportunityPenalty}`,
          `reserve_penalty:${persistent.reservePenalty}`,
          `hand_buffer_penalty:${persistent.handBufferPenalty}`,
          `mu_pressure_penalty:${persistent.muPressurePenalty}`,
          `displacement_penalty:${persistent.displacementPenalty}`,
          `final_install_fit:${persistent.finalInstallFit}`,
          ...persistent.evidence.slice(0, 12),
        ]
      : []),
  ];
}

function sameTurnAccessFollowupAvailableAfter(
  input: AiDecisionInput,
  preparationAction: LegalAction,
): boolean {
  const remainingClicks =
    input.playerView.own.clicks - actionClickCost(preparationAction);
  if (remainingClicks <= 0) return false;
  const remainingCredits =
    input.playerView.own.credits - (actionCreditCost(preparationAction) ?? 0);
  return input.legalActions.some(
    (action) =>
      action.actionId !== preparationAction.actionId &&
      actionCanInitiateRunnerAccess(action) &&
      actionClickCost(action) <= remainingClicks &&
      (actionCreditCost(action) ?? 0) <= remainingCredits,
  );
}

function actionCanInitiateRunnerAccess(action: LegalAction): boolean {
  return (
    action.side === "runner" &&
    (action.type === "start_run" ||
      action.payload?.runnerEventRun === true ||
      action.payload?.effectKind === "run")
  );
}

function isPersistentRunnerCard(card: VisibleCard): boolean {
  return (
    card.type === "program" ||
    card.type === "hardware" ||
    card.type === "resource"
  );
}
