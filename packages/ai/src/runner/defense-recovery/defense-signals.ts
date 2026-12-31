import { runnerCyberPsychosisRemovalValues } from "./cyber-psychosis-removal";
import { runnerMurphyRemovalValues } from "./murphy-removal";
import { runnerRunQuotaRemovalValues } from "./run-quota-removal";
import { RUNNER_DEFENSE_PLAN_ID } from "./defense-identity";
import { onPlayTagRemovalBinding } from "./on-play-tag-removal";
import { currentDeferredTagRemovalPreparation } from "./deferred-tag-removal";
import { type AiDecisionInput } from "@netgrid/shared";
import { currentMaintenancePreventionSelection } from "../run-window/maintenance-prevention-choice";
import { runnerDamageReplacementBinding } from "./grip-damage-replacement";
import { runnerProgramTrashBackupBinding } from "./program-trash-backup";
import { isCurrentProgramInstallGrantAction } from "../../actions/action-capacity-projection";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/hand-development-evaluation";
import {
  quoteRunnerRunAfterHandBufferDraws,
  type RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { runnerEffectsProvideTopTrashRecovery } from "../../runner-canonical-hint-semantics";
import { randomBreakOrDamageRiskProfileForDefinitionId } from "../../actions/risk-action-projection";
import { runnerDrawTaxLiabilityProjection } from "../../runtime/runner-draw-tax-liability-score";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import type {
  RunnerDefenseSignals,
  RunnerDiscardChoiceBinding,
} from "./defense-types";
import type { CreateSideCreditDemandParams } from "../../plans/credit-demand";
import type { RunnerFundingRouteContract } from "../../plans/runner-funding-contracts";
import { uniqueBy } from "../../runtime/collection";
import { runnerPersistentHazardCounterFundingQuotes } from "./persistent-hazard-counter-funding";
import { hasExactNonNegativeCostProfile } from "../../runtime/exact-action-cost-facts";
import { currentRunnerTagReduction } from "../../actions/tag-effect-semantics";
import { quoteRunnerTagClearBankFunding } from "./tag-clear-bank-funding";
import { runnerNextCorpTurnThreat } from "./next-corp-turn-punish";
import {
  nextCorpTurnBufferDrawActionIds,
  nextCorpTurnCapacityInstalls,
} from "./next-corp-turn-grip";
import { canAvoidOneNextCorpTag } from "../../runtime/visible-runner-tag-prevention";
import { currentLegalActionResourceCost } from "../../runtime/visible-action-facts";

const BASE_HAND_BUFFER = 3;

export type RunnerDefenseServices = {
  findFundingRoute: (
    request: Pick<
      CreateSideCreditDemandParams,
      | "demandId"
      | "sourcePlanId"
      | "purpose"
      | "priority"
      | "hardness"
      | "deadline"
      | "targetCredits"
      | "evidence"
    > & {
      remainingClicks: number;
      allowIncrementalProgress: boolean;
      requiredEndTurnHandBuffer?: number;
    },
  ) => RunnerFundingRouteContract;
  runCanConvertNow: (target: RunnerRunTargetEvaluation) => boolean;
};
export function runnerDefenseSupportSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
) {
  const defenseSupportEvaluations = handDevelopment.filter(
    (evaluation) => evaluation.developmentRole === "defense_support",
  );
  const { own } = input.playerView;
  const canClearTagsOnLastClick =
    own.clicks === 1 &&
    own.tags > 0 &&
    own.gripOrHq.length <= own.maxHandSize &&
    candidates.some(
      (candidate) =>
        candidate.actionType === "remove_tag" &&
        candidate.semanticActionType === "tag.remove" &&
        currentRunnerTagReduction(candidate, own.tags) === own.tags,
    );
  const capacityOnlyInstalls = new Set(
    canClearTagsOnLastClick
      ? candidates
          .filter(
            (candidate) =>
              candidate.actionType === "install_card" &&
              candidate.costProfile.clickCost === own.clicks &&
              candidate.functionalEffects?.length &&
              candidate.functionalEffects.every(
                (effect) =>
                  effect.kind === "hand_size_modifier" &&
                  effect.scope === "runner" &&
                  effect.timing === "persistent" &&
                  (effect.amount ?? 0) > 0,
              ),
          )
          .map((candidate) => candidate.actionId)
      : [],
  );
  const defenseSupportInstallEvaluationActionIds = new Set(
    defenseSupportEvaluations.flatMap((evaluation) => {
      if (evaluation.legalActionId === undefined) return [];
      // Development owns both the committed step and its alternatives.
      // Defense can evaluate the same program again outside the grant.
      const action = input.legalActions.find(
        (a) => a.actionId === evaluation.legalActionId,
      );
      if (isCurrentProgramInstallGrantAction(input, action)) return [];
      const candidate = candidates.find(
        (entry) => entry.actionId === evaluation.legalActionId,
      );
      return candidate?.actionType === "install_card" &&
        candidate.semanticActionType === "install.card"
        ? [evaluation.legalActionId]
        : [];
    }),
  );
  const defenseSupportAllInstallActionIds = uniqueBy(
    defenseSupportEvaluations
      .map((evaluation) => evaluation.legalActionId)
      .filter(
        (actionId): actionId is string =>
          actionId !== undefined &&
          defenseSupportInstallEvaluationActionIds.has(actionId),
      ),
    (actionId) => actionId,
  );
  const defenseSupportInstallActionIds = defenseSupportEvaluations
    .filter(
      (evaluation) =>
        evaluation.legalActionId !== undefined &&
        defenseSupportInstallEvaluationActionIds.has(
          evaluation.legalActionId,
        ) &&
        !capacityOnlyInstalls.has(evaluation.legalActionId) &&
        evaluation.availability === "legal_now" &&
        evaluation.currentNeed !== "none" &&
        evaluation.deferReason === "none",
    )
    .map((evaluation) => evaluation.legalActionId!);
  const defenseSupportInstallActionIdSet = new Set(
    defenseSupportInstallActionIds,
  );
  const defenseSupportRejectedInstallActionIds =
    defenseSupportAllInstallActionIds.filter(
      (actionId) => !defenseSupportInstallActionIdSet.has(actionId),
    );
  const defenseSupportInstallValues = Object.fromEntries(
    defenseSupportEvaluations.flatMap((evaluation) =>
      evaluation.legalActionId &&
      defenseSupportInstallActionIdSet.has(evaluation.legalActionId)
        ? [
            [
              evaluation.legalActionId,
              evaluation.definitionId !== undefined &&
              runnerDefinitionProvidesTraceDefense(evaluation.definitionId)
                ? runnerTraceDefenseInstallValue(input, evaluation)
                : Math.max(1, 40 + evaluation.priority),
            ],
          ]
        : [],
    ),
  );
  return {
    defenseSupportAllInstallActionIds,
    defenseSupportInstallActionIds,
    defenseSupportRejectedInstallActionIds,
    defenseSupportInstallValues,
  };
}
export function runnerDefenseHandBufferFacts(
  input: AiDecisionInput,
  runTargets: readonly RunnerRunTargetEvaluation[],
  runCanConvertNow: RunnerDefenseServices["runCanConvertNow"],
) {
  const handSize = input.playerView.own.gripOrHq.length;
  const maxHandSize = Math.max(0, input.playerView.own.maxHandSize ?? 5);
  const damageThreat = runnerDamageThreatAssessment(input);
  const riskAdjustedHandBuffer = runnerRiskAdjustedHandBufferForAttractiveRuns(
    input,
    runTargets,
    runCanConvertNow,
  );
  const volatileBreakerFailureDamage = Math.max(
    0,
    ...(input.playerView.own.rig ?? []).map(
      (card) =>
        randomBreakOrDamageRiskProfileForDefinitionId(card.definitionId)
          ?.maxSingleFailureDamage ?? 0,
    ),
  );
  const volatileBreakerHandFloor =
    volatileBreakerFailureDamage > 0 ? volatileBreakerFailureDamage + 1 : 0;
  const minimumHandBuffer = Math.max(
    riskAdjustedHandBuffer.minimumHandBuffer,
    damageThreat.flatlineRisk.recommendedHandFloor,
    volatileBreakerHandFloor,
  );
  return {
    handSize,
    maxHandSize,
    damageThreat,
    riskAdjustedHandBuffer,
    volatileBreakerHandFloor,
    minimumHandBuffer,
  };
}
import { runnerAgendaScoreLicenseInstall } from "./agenda-score-license";
import { installsUsefulTrashShield } from "./installed-trash-shield";
import { installsUsefulProgramRipCounterShield } from "./program-rip-counter-shield";
import {
  runnerScoreBonusInterruptInstall,
  runnerScoreBonusResponse,
} from "./score-bonus-response";
import {
  runnerNegotiatedInitiatingAction,
  runnerNegotiatedResponse,
} from "./negotiated-response";

export function buildRunnerDefenseSignals(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  runTargets: readonly RunnerRunTargetEvaluation[];
  strategicIntent: RunnerStrategicIntentProfile;
  handBuffer: ReturnType<typeof runnerDefenseHandBufferFacts>;
  support: ReturnType<typeof runnerDefenseSupportSignals>;
  exactCoverageRecoveryActionIds: ReadonlySet<string>;
  forgoTerminalDeckPressureCapacity: boolean;
  discardChoiceBinding: RunnerDiscardChoiceBinding | undefined;
  services: RunnerDefenseServices;
}) {
  const {
    input,
    candidates,
    runTargets,
    strategicIntent,
    exactCoverageRecoveryActionIds,
    forgoTerminalDeckPressureCapacity,
    discardChoiceBinding,
    services,
  } = params;
  const {
    handSize,
    maxHandSize,
    damageThreat,
    riskAdjustedHandBuffer,
    volatileBreakerHandFloor,
    minimumHandBuffer,
  } = params.handBuffer;
  const {
    defenseSupportInstallActionIds,
    defenseSupportRejectedInstallActionIds,
    defenseSupportInstallValues,
  } = params.support;
  const currentCredits = input.playerView.own.credits;
  const nextCorpTurn = runnerNextCorpTurnThreat(input);
  const riskAdjustedHandBufferOpen = handSize < minimumHandBuffer;
  const boundContestDrawNeeded =
    riskAdjustedHandBuffer.sameTurnRunPreparation &&
    riskAdjustedHandBuffer.minimumHandBuffer < BASE_HAND_BUFFER &&
    handSize < riskAdjustedHandBuffer.minimumHandBuffer;
  const useBoundContestDraw =
    boundContestDrawNeeded &&
    minimumHandBuffer === riskAdjustedHandBuffer.minimumHandBuffer;
  const boundContestDrawId = useBoundContestDraw
    ? input.legalActions.find((action) => action.type === "draw_card")?.actionId
    : undefined;
  const damageBufferForecast =
    damageThreat.flatlineRisk.level === "critical" ||
    damageThreat.flatlineRisk.level === "confirmed" ||
    runTargets.some(
      (evaluation) =>
        evaluation.recommendation === "draw_for_damage_buffer" ||
        evaluation.pathPassability ===
          "blocked_by_random_break_damage_hand_buffer" ||
        evaluation.pathPassability ===
          "blocked_by_visible_damage_hand_buffer" ||
        (evaluation.riskyUniversalCoverage && handSize < 3) ||
        evaluation.randomBreakOrDamageRiskAssessment?.blockedByHandBuffer ===
          true ||
        evaluation.randomBreakOrDamageRiskAssessment?.riskSeverity === "high" ||
        evaluation.randomBreakOrDamageRiskAssessment?.riskSeverity === "lethal",
    ) ||
    (handSize < 3 &&
      input.playerView.servers.some((server) =>
        server.ice.some(
          (ice) =>
            ice.rezzed === true &&
            ((strategicIntent.riskProfile ?? []).includes(
              "runner.risky_universal_breaker_pressure",
            ) ||
              rolesForDeckDoctrineCard(ice.definitionId).includes(
                "sentry_ice",
              )),
        ),
      ));
  const productiveLegalActions = input.legalActions.filter(
    (action) => action.type !== "end_turn",
  );
  const runOnlyActionCapacity =
    productiveLegalActions.length > 0 &&
    productiveLegalActions.every((action) => action.type === "start_run") &&
    (input.playerView.own.clicks === 0 ||
      productiveLegalActions.every(
        (action) =>
          action.source !== "basic_action" &&
          action.costs.reduce(
            (total, cost) => total + Math.max(0, cost.clicks ?? 0),
            0,
          ) === 0,
      ));
  const visibleImmediatePayoffRunAvailable = runTargets.some(
    (evaluation) =>
      evaluation.pathPassability === "reachable" &&
      evaluation.recommendation === "run_now" &&
      ["agenda", "score_threat", "trash_affordable", "fresh"].includes(
        evaluation.accessPayoff,
      ),
  );
  const directlyConvertibleBypassEventRunAvailable = runTargets.some(
    (evaluation) =>
      evaluation.runActionProjection?.sourceKind === "event" &&
      evaluation.runActionProjection?.bypassFirstIce === true &&
      evaluation.bypassedFirstIce === true &&
      evaluation.recommendation === "run_now" &&
      services.runCanConvertNow(evaluation),
  );
  const visiblySafePositiveRunAvailable = runTargets.some((evaluation) => {
    const visibleServer = input.playerView.servers.find(
      (server) => server.id === evaluation.targetServerId,
    );
    const noUnrezzedIceVisible =
      visibleServer !== undefined &&
      visibleServer.ice.every((ice) => ice.rezzed === true);
    return (
      evaluation.pathPassability === "reachable" &&
      evaluation.score > 0 &&
      (evaluation.recommendation === "run_now" ||
        evaluation.recommendation === "run_if_free") &&
      noUnrezzedIceVisible &&
      (evaluation.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
      evaluation.visibleTraceTagHazardUnavoidable !== true &&
      evaluation.randomBreakOrDamageRiskAssessment?.blockedByHandBuffer !==
        true &&
      evaluation.randomBreakOrDamageRiskAssessment?.riskSeverity !== "high" &&
      evaluation.randomBreakOrDamageRiskAssessment?.riskSeverity !== "lethal"
    );
  });
  const forgoUnsafeRunCapacity =
    runOnlyActionCapacity &&
    riskAdjustedHandBufferOpen &&
    !visiblySafePositiveRunAvailable &&
    !visibleImmediatePayoffRunAvailable;
  const forgoExhaustedStandardCapacity =
    input.playerView.own.clicks > 0 &&
    input.playerView.own.stackOrRdCount === 0;
  const confirmedDamageTaxedDrawActionIds =
    damageThreat.flatlineRisk.level === "confirmed" ||
    damageThreat.flatlineRisk.level === "critical"
      ? candidates
          .filter((candidate) => {
            const legalAction = input.legalActions.find(
              (action) => action.actionId === candidate.actionId,
            );
            if (!legalAction) return false;
            const liability = runnerDrawTaxLiabilityProjection(
              input,
              legalAction,
              candidate,
            );
            return (
              liability.knowledge === "unknown" ||
              liability.projectedTagsAdded > 0
            );
          })
          .map((candidate) => candidate.actionId)
      : [];
  const confirmedDamageTaxedDrawActionIdSet = new Set(
    confirmedDamageTaxedDrawActionIds,
  );
  const tagClearTargetCredits = 2;
  const tags = input.playerView.own.tags;
  const deferredTagRemovalPreparations = input.legalActions.flatMap(
    (action) => {
      const preparation = currentDeferredTagRemovalPreparation(input, action);
      return preparation &&
        candidates.some((c) => c.actionId === action.actionId)
        ? [preparation]
        : [];
    },
  );
  const bankTagClearFunding = quoteRunnerTagClearBankFunding(input, candidates);
  const taggedDamageBufferRequired =
    tags > 0 &&
    (damageThreat.flatlineRisk.level === "confirmed" ||
      damageThreat.flatlineRisk.level === "critical") &&
    damageThreat.flatlineRisk.uncappedRecommendedHandFloor <= maxHandSize;
  // Quote the complete cleanup horizon, rather than treating funding for one
  // tag as proof that all tags can disappear before the opponent's turn.
  const fullTagClearFunding =
    taggedDamageBufferRequired && tags <= input.playerView.own.clicks
      ? services.findFundingRoute({
          demandId: "runner-defense-complete-tag-clear-funding",
          sourcePlanId: "runner.defense_and_recovery:runner",
          purpose: "foreground_plan",
          priority: "acute_hard_plan_blocker",
          hardness: "hard",
          deadline: "end_of_current_turn",
          targetCredits: tagClearTargetCredits * tags,
          remainingClicks: input.playerView.own.clicks - tags,
          allowIncrementalProgress: false,
          evidence: ["runner_complete_tag_clear_horizon"],
        }).routeAssessment
      : undefined;
  const completeTagClearAvailable =
    deferredTagRemovalPreparations.some((p) => p.removableTags === tags) ||
    bankTagClearFunding !== undefined ||
    (tags > 0 &&
      candidates.some(
        (candidate) =>
          candidate.semanticActionType === "tag.remove" &&
          !confirmedDamageTaxedDrawActionIdSet.has(candidate.actionId) &&
          currentRunnerTagReduction(candidate, tags) === tags,
      )) ||
    (fullTagClearFunding !== undefined &&
      (fullTagClearFunding.status === "funded" ||
        (fullTagClearFunding.status === "covered_guaranteed" &&
          fullTagClearFunding.reliability === "guaranteed" &&
          fullTagClearFunding.horizon === "same_turn" &&
          fullTagClearFunding.projectedGap === 0)));
  const broadPreserveHandBeforeIncompleteTagClear =
    taggedDamageBufferRequired && !completeTagClearAvailable;
  const runQuotaRemovalValues = runnerRunQuotaRemovalValues(input);
  const cyberPsychosisRemovalValues = runnerCyberPsychosisRemovalValues(input);
  const murphyRemovalValues = runnerMurphyRemovalValues(input);
  const persistentHazardCounterRemovalAvailable = candidates.some(
    (candidate) =>
      candidate.semanticActionType === "counter.remove_trace_tag" ||
      (candidate.semanticActionType === "counter.remove_runner_hazard" &&
        (!candidate.actionTacticSignals.includes("survival.runner_run_quota") ||
          runQuotaRemovalValues[candidate.actionId] !== undefined) &&
        (!candidate.actionTacticSignals.includes("survival.murphy_marked_program") ||
          murphyRemovalValues[candidate.actionId] !== undefined) &&
        (!candidate.actionTacticSignals.includes("survival.runner_cyber_psychosis") ||
          cyberPsychosisRemovalValues[candidate.actionId] !== undefined)),
  );
  const conditionalNextCorpTurnDamage =
    nextCorpTurn?.conditionalMeatDamage ?? 0;
  const exactNextCorpTurnDamage = nextCorpTurn?.incomingMeatDamage ?? 0;
  const knownThreatDamage = Math.max(
    exactNextCorpTurnDamage,
    conditionalNextCorpTurnDamage,
  );
  const preserveAgainstNextCorpTurn =
    !completeTagClearAvailable || nextCorpTurn?.retagsAfterClear === true;
  const observedPayoffDamage = nextCorpTurn?.observedPayoffMeatDamage ?? 0;
  // A historical payoff is evidence of risk, with no current HQ binding.
  // Prefer a reachable free draw while leaving the existing bank available
  // for Breaks, Steal costs and reactive defense.
  const observedPayoffDrawActions =
    observedPayoffDamage > Math.max(knownThreatDamage, handSize) &&
    observedPayoffDamage <= maxHandSize &&
    preserveAgainstNextCorpTurn &&
    !persistentHazardCounterRemovalAvailable
      ? nextCorpTurnBufferDrawActionIds(
          input,
          candidates,
          observedPayoffDamage,
          exactCoverageRecoveryActionIds,
          0,
        )
      : [];
  const nextCorpTurnDamage =
    observedPayoffDrawActions.length > 0
      ? observedPayoffDamage
      : knownThreatDamage;
  const protectNextCorpTurn =
    nextCorpTurnDamage > handSize && preserveAgainstNextCorpTurn;
  const nextTurnDrawActions =
    observedPayoffDrawActions.length > 0
      ? observedPayoffDrawActions
      : protectNextCorpTurn &&
          nextCorpTurnDamage <= maxHandSize &&
          (conditionalNextCorpTurnDamage === 0 ||
            !persistentHazardCounterRemovalAvailable)
        ? nextCorpTurnBufferDrawActionIds(
            input,
            candidates,
            nextCorpTurnDamage,
            exactCoverageRecoveryActionIds,
          )
        : [];
  const nextTurnTagProtection =
    nextCorpTurn?.tagPreventionNeeded ||
    (nextCorpTurn?.conditionalTagPreventionNeeded &&
      !persistentHazardCounterRemovalAvailable)
      ? nextCorpTurnTagProtectionActions(
          input,
          candidates,
          minimumHandBuffer,
          nextCorpTurn.postProtectionMeatDamage,
          exactNextCorpTurnDamage > handSize && preserveAgainstNextCorpTurn,
        )
      : [];
  const nextTurnTagProtectionIds = new Set(
    nextTurnTagProtection.map((entry) => entry.actionId),
  );
  const nextCorpTurnBufferTarget =
    preserveAgainstNextCorpTurn &&
    nextCorpTurnDamage > 0 &&
    nextCorpTurnDamage <= maxHandSize &&
    (handSize >= nextCorpTurnDamage || nextTurnDrawActions.length > 0)
      ? nextCorpTurnDamage
      : undefined;
  const preservesBuiltNextTurnGrip =
    nextCorpTurnBufferTarget !== undefined &&
    handSize >= nextCorpTurnBufferTarget &&
    !canRepairGripAfterAnotherAction(input);
  const preserveHandBeforeIncompleteTagClear =
    broadPreserveHandBeforeIncompleteTagClear ||
    (tags > 0 &&
      nextTurnDrawActions.length > 0 &&
      nextCorpTurn?.retagsAfterClear === true);
  const handFloor = damageThreat.flatlineRisk.recommendedHandFloor;
  const survivalDraw = input.legalActions.find(
    (action) =>
      action.type === "draw_card" &&
      action.source === "basic_action" &&
      action.side === "runner" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      confirmedDamageTaxedDrawActionIdSet.has(action.actionId) &&
      !exactCoverageRecoveryActionIds.has(action.actionId) &&
      candidates.some(
        (candidate) =>
          candidate.actionId === action.actionId &&
          candidate.semanticActionType === "draw.card" &&
          candidate.economyProjection?.netHandDelta === 1 &&
          candidate.economyProjection.clickCost === 1,
      ),
  );
  // The draw tax deepens an existing tag liability here. Funding each
  // future draw instead would consume the clicks needed for the hand buffer.
  // Keep the current draw bound to Defense and re-evaluate after observation.
  const acceptMarginalDrawTaxForSurvival =
    survivalDraw !== undefined &&
    preserveHandBeforeIncompleteTagClear &&
    damageThreat.flatlineRisk.recentResolvedCorpDamageEvents > 0 &&
    damageThreat.flatlineRisk.activeDamageSourceCount === 0 &&
    damageThreat.flatlineRisk.activeDamagePayoffCount === 0 &&
    handSize < handFloor &&
    handFloor - handSize <=
      Math.min(
        input.playerView.own.clicks,
        input.playerView.own.stackOrRdCount,
      ) &&
    defenseSupportInstallActionIds.length === 0 &&
    !candidates.some(
      (candidate) =>
        !confirmedDamageTaxedDrawActionIdSet.has(candidate.actionId) &&
        candidate.economyProjection?.timing === "immediate" &&
        (candidate.economyProjection.netHandDelta ?? 0) > 0,
    );
  if (acceptMarginalDrawTaxForSurvival) {
    confirmedDamageTaxedDrawActionIdSet.delete(survivalDraw.actionId);
  }
  const endTurnBuffer = preserveHandBeforeIncompleteTagClear
    ? {
        requiredEndTurnHandBuffer:
          damageThreat.flatlineRisk.uncappedRecommendedHandFloor,
      }
    : {};
  const directTagClearAvailable =
    candidates.some(
      (candidate) =>
        candidate.semanticActionType === "tag.remove" &&
        currentRunnerTagReduction(candidate, tags) > 0 &&
        !confirmedDamageTaxedDrawActionIdSet.has(candidate.actionId),
    ) || deferredTagRemovalPreparations.length > 0;
  const handCapacityDeferredForTagClear =
    !preserveAgainstNextCorpTurn && exactNextCorpTurnDamage > handSize
      ? defenseSupportInstallActionIds.filter((id) => {
          const install = input.legalActions.find(
            (action) => action.actionId === id,
          );
          return input.playerView.own.gripOrHq.some(
            (card) =>
              card.instanceId === install?.source &&
              (card.maxHandSizeBonus ?? 0) > 0,
          );
        })
      : [];
  const tagClearFundingOpen =
    input.playerView.own.tags > 0 &&
    !directTagClearAvailable &&
    input.playerView.own.credits < tagClearTargetCredits &&
    input.playerView.own.clicks > 1;
  const tagClearFundingActionIds = !tagClearFundingOpen
    ? []
    : bankTagClearFunding?.firstStepActionId
      ? [bankTagClearFunding.firstStepActionId]
      : services.findFundingRoute({
          demandId: "runner-defense-tag-clear-funding",
          sourcePlanId: "runner.defense_and_recovery:runner",
          purpose: "foreground_plan",
          priority: "acute_hard_plan_blocker",
          hardness: "hard",
          deadline: "end_of_current_turn",
          targetCredits: tagClearTargetCredits,
          remainingClicks: input.playerView.own.clicks - 1,
          allowIncrementalProgress: false,
          ...endTurnBuffer,
          evidence: ["runner_visible_tag_punish_requires_clear_funding"],
        }).routeActionIds;
  const tagClearFundingNeed: RunnerDefenseSignals["tagClearFundingNeed"] =
    tagClearFundingActionIds.length > 0
      ? {
          needId: "runner-defense-tag-clear-funding",
          parentPlanInstanceId: RUNNER_DEFENSE_PLAN_ID,
          targetCredits:
            tagClearTargetCredits * (bankTagClearFunding ? tags : 1),
          currentCreditsAtRevalidation: currentCredits,
          gap: Math.max(
            0,
            tagClearTargetCredits * (bankTagClearFunding ? tags : 1) -
              currentCredits,
          ),
          actionIds: tagClearFundingActionIds,
          ...(bankTagClearFunding
            ? {
                bankFunding: {
                  activeTags: tags,
                  routeAssessment: bankTagClearFunding,
                },
              }
            : {}),
          revalidation: {
            stateVersion: input.playerView.stateVersion,
            status: "defense_parent_open",
          },
          evidenceCode: "runner_visible_tag_punish_requires_clear_funding",
        }
      : undefined;
  const reactionReserveTargetCredits = 10;
  const persistentHazardCounterFundingNeed =
    runnerPersistentHazardCounterFundingQuotes(input).flatMap((quote) => {
      if (
        persistentHazardCounterRemovalAvailable ||
        currentCredits >= quote.credits ||
        input.playerView.own.clicks <= 0
      )
        return [];
      const route = services.findFundingRoute({
        demandId: "runner-defense-persistent-hazard-counter-funding",
        sourcePlanId: "runner.defense_and_recovery:runner",
        purpose: "foreground_plan",
        priority: "acute_hard_plan_blocker",
        hardness: "hard",
        deadline: "end_of_current_turn",
        targetCredits: quote.credits,
        // The final click may prepare the removal in the following own turn.
        remainingClicks: input.playerView.own.clicks,
        allowIncrementalProgress: true,
        ...endTurnBuffer,
        evidence: ["runner_persistent_hazard_counter_requires_funding"],
      });
      return route.routeActionIds.length === 0
        ? []
        : [
            {
              needId:
                "runner-defense-persistent-hazard-counter-funding" as const,
              parentPlanInstanceId: RUNNER_DEFENSE_PLAN_ID,
              counterType: quote.counterType,
              observedAmount: quote.observedAmount,
              targetCredits: quote.credits,
              currentCreditsAtRevalidation: currentCredits,
              gap: quote.credits - currentCredits,
              actionIds: route.routeActionIds,
              revalidation: {
                stateVersion: input.playerView.stateVersion,
                status: "defense_parent_open" as const,
              },
              evidenceCode: "runner_persistent_hazard_counter_requires_funding",
            },
          ];
    })[0];
  const nextTurnCapacityInstallIds =
    preserveAgainstNextCorpTurn &&
    nextCorpTurnDamage > maxHandSize &&
    nextTurnTagProtection.length === 0 &&
    !directTagClearAvailable &&
    !tagClearFundingNeed &&
    !persistentHazardCounterRemovalAvailable &&
    !persistentHazardCounterFundingNeed
      ? nextCorpTurnCapacityInstalls(
          input,
          candidates,
          nextCorpTurnDamage,
          exactCoverageRecoveryActionIds,
        )
      : [];
  const criticalDamageAtHandFloor =
    damageThreat.flatlineRisk.level === "critical" &&
    damageThreat.flatlineRisk.handCount <=
      damageThreat.flatlineRisk.recommendedHandFloor;
  const confirmedDamageAtLockedHand =
    (damageThreat.flatlineRisk.level === "confirmed" ||
      damageThreat.flatlineRisk.level === "critical") &&
    damageThreat.flatlineRisk.effectiveMaxHandSize <=
      damageThreat.flatlineRisk.recommendedHandFloor &&
    damageThreat.flatlineRisk.handCount >=
      damageThreat.flatlineRisk.effectiveMaxHandSize &&
    damageThreat.flatlineRisk.handBufferHeadroom === 0;
  const reactionReserveOpen =
    damageThreat.deckBelief.level === "confirmed" &&
    (criticalDamageAtHandFloor || confirmedDamageAtLockedHand) &&
    input.playerView.own.clicks > 0 &&
    input.playerView.own.credits < 10 &&
    !visibleImmediatePayoffRunAvailable &&
    !directlyConvertibleBypassEventRunAvailable;
  const reactionReserveActionIds = reactionReserveOpen ? services.findFundingRoute({
    demandId: "runner-defense-reaction-reserve",
    sourcePlanId: "runner.defense_and_recovery:runner",
    purpose: "tactical_reserve",
    priority: "tactical_reserve",
    hardness: "soft",
    deadline: "end_of_current_turn",
    targetCredits: reactionReserveTargetCredits,
    remainingClicks: input.playerView.own.clicks,
    allowIncrementalProgress: true,
    ...endTurnBuffer,
    evidence: ["runner_damage_locked_hand_reaction_reserve"],
  }).routeActionIds : [];
  const reactionReserveNeed: RunnerDefenseSignals["reactionReserveNeed"] =
    reactionReserveActionIds.length > 0
      ? {
          needId: "runner-defense-reaction-reserve",
          parentPlanInstanceId: RUNNER_DEFENSE_PLAN_ID,
          targetCredits: reactionReserveTargetCredits,
          currentCreditsAtRevalidation: currentCredits,
          gap: Math.max(0, reactionReserveTargetCredits - currentCredits),
          actionIds: reactionReserveActionIds,
          revalidation: {
            stateVersion: input.playerView.stateVersion,
            status: "defense_parent_open",
          },
          evidenceCode: "runner_damage_locked_hand_reaction_reserve",
        }
      : undefined;
  const damageReplacementBinding = runnerDamageReplacementBinding(input);
  const programTrashBackupBinding = runnerProgramTrashBackupBinding(input);
  // The Defense owner evaluates the actual packet outside an own Run.
  const prevention =
    !input.playerView.run || input.playerView.activeSide !== "runner"
      ? currentMaintenancePreventionSelection(input)
      : undefined;
  const tagRemovalBinding = onPlayTagRemovalBinding(input);
  const trashShieldInstallActionId = installsUsefulTrashShield(
    input,
    candidates,
  );
  const ripCounterShieldInstallActionId = trashShieldInstallActionId
    ? undefined
    : installsUsefulProgramRipCounterShield(input, candidates);
  const scoreBonusBinding = runnerScoreBonusResponse(input);
  const scoreBonusInstallActionId = runnerScoreBonusInterruptInstall(
    input,
    candidates,
  );
  const negotiatedChoiceBinding = runnerNegotiatedResponse(input, candidates);
  const agendaScoreLicenseInstallActionId = runnerAgendaScoreLicenseInstall(
    input,
    candidates,
  );
  const negotiatedInitiatorActionId = runnerNegotiatedInitiatingAction(
    input,
    candidates,
  );
  const defense: RunnerDefenseSignals = {
    ...(trashShieldInstallActionId ? { trashShieldInstallActionId } : {}),
    ...(ripCounterShieldInstallActionId ? { ripCounterShieldInstallActionId } : {}),
    ...(scoreBonusBinding ? { scoreBonusBinding } : {}),
    ...(scoreBonusInstallActionId ? { scoreBonusInstallActionId } : {}),
    ...(deferredTagRemovalPreparations.length
      ? { deferredTagRemovalPreparations }
      : {}),
    ...(prevention
      ? {
          maintenancePreventionChoice: {
            actionId: prevention.action.actionId,
            choiceId: prevention.choice.choiceId,
            stateVersion: input.playerView.stateVersion,
            optionId: prevention.selected.option.id,
            ...(prevention.selected.card
              ? { sourceId: prevention.selected.card.instanceId }
              : {}),
            ...(prevention.selected.index !== undefined
              ? { sourceIndex: prevention.selected.index }
              : {}),
            creditCost: prevention.selected.credits,
            poolCreditCost: prevention.selected.poolCreditCost,
            entersMaintenance: prevention.selected.entersMaintenance,
            drawAmount: prevention.selected.drawAmount,
            ...("endsRunOnUse" in prevention.selected.quote && prevention.selected.quote.endsRunOnUse === true ? { endsRunOnUse: true as const } : {}),
          },
        }
      : {}),
    ...(programTrashBackupBinding ? { programTrashBackupBinding } : {}),
    ...(tagRemovalBinding
      ? { onPlayTagRemovalBinding: tagRemovalBinding }
      : {}),
    activeTags: input.playerView.own.tags,
    visibleTagPunish: input.playerView.own.tags > 0,
    persistentHazardCounterRemovalAvailable,
    ...(Object.keys(murphyRemovalValues).length ? { murphyRemovalValues } : {}),
    ...(Object.keys(cyberPsychosisRemovalValues).length ? { cyberPsychosisRemovalValues } : {}),
    ...(Object.keys(runQuotaRemovalValues).length
      ? { runQuotaRemovalValues }
      : {}),
    pendingDamage: visiblePendingDamage(candidates),
    damagePreventionNeeded: candidates.some(
      (candidate) =>
        candidate.semanticActionType.startsWith("damage.prevent") ||
        candidate.actionTacticSignals.includes("damage_prevention"),
    ),
    handSize,
    minimumHandBuffer: Math.max(
      minimumHandBuffer,
      nextCorpTurnBufferTarget ?? 0,
    ),
    ...(nextCorpTurnBufferTarget !== undefined
      ? {
          nextCorpTurnBufferTarget,
          ...(exactNextCorpTurnDamage > handSize && !completeTagClearAvailable &&
          tags > 0 && nextTurnDrawActions.length > 0
            ? { nextCorpTurnPartialTagClearIds: candidates.filter((candidate) =>
                candidate.actionType === "remove_tag" &&
                candidate.semanticActionType === "tag.remove" &&
                candidate.stateVersion === input.playerView.stateVersion &&
                candidate.actorSide === "runner" &&
                candidate.costProfile.costKnownStatus === "known" &&
                hasExactNonNegativeCostProfile(candidate) &&
                currentRunnerTagReduction(candidate, tags) < tags
              ).map((candidate) => candidate.actionId) }
            : {}),
          ...(preservesBuiltNextTurnGrip
            ? { nextCorpTurnGripPreservation: true as const }
            : {}),
        }
      : {}),
    ...(nextTurnTagProtection.length > 0
      ? { nextCorpTurnTagProtectionActionIds: [...nextTurnTagProtectionIds] }
      : {}),
    ...(nextTurnCapacityInstallIds.length > 0
      ? { nextCorpTurnCapacityInstallActionIds: nextTurnCapacityInstallIds }
      : {}),
    ...(nextCorpTurn?.additionalRunEnablesPunish
      ? { optionalRunEnablesNextCorpPunish: true }
      : {}),
    preserveHandBeforeIncompleteTagClear,
    drawAllowed:
      input.playerView.own.stackOrRdCount > 0 &&
      candidates.some(
        (candidate) =>
          candidate.semanticActionType === "draw.card" &&
          (candidate.economyProjection?.netHandDelta ?? 0) > 0 &&
          (handSize < maxHandSize ||
            riskAdjustedHandBuffer.sameTurnRunPreparation),
      ),
    handBufferActionIds:
      nextTurnDrawActions.length > 0
        ? nextTurnDrawActions
        : candidates
            .filter((candidate) => {
              return (
                (handSize < maxHandSize ||
                  riskAdjustedHandBuffer.sameTurnRunPreparation) &&
                handSize < minimumHandBuffer &&
                (!useBoundContestDraw ||
                  candidate.actionId === boundContestDrawId) &&
                !exactCoverageRecoveryActionIds.has(candidate.actionId) &&
                !confirmedDamageTaxedDrawActionIdSet.has(candidate.actionId) &&
                ((input.playerView.own.stackOrRdCount > 0 &&
                  (candidate.economyProjection?.netHandDelta ?? 0) > 0 &&
                  (candidate.semanticActionType === "draw.card" ||
                    (candidate.economyProjection?.timing === "immediate" &&
                      candidate.semanticActionType !== "install.card"))) ||
                  ((candidate.actionType === "activated_card_ability" ||
                    candidate.actionType === "trigger_ability") &&
                    runnerEffectsProvideTopTrashRecovery(
                      candidate.functionalEffects,
                    )))
              );
            })
            .map((candidate) => candidate.actionId),
    confirmedDamageTaxedDrawActionIds: [...confirmedDamageTaxedDrawActionIdSet],
    forgoUnsafeRunCapacity,
    forgoExhaustedStandardCapacity,
    forgoTerminalDeckPressureCapacity,
    ...(discardChoiceBinding ? { discardChoiceBinding } : {}),
    ...(negotiatedChoiceBinding ? { negotiatedChoiceBinding } : {}),
    ...(agendaScoreLicenseInstallActionId
      ? { agendaScoreLicenseInstallActionId }
      : {}),
    ...(negotiatedInitiatorActionId
      ? {
          negotiatedInitiatorActionId,
          ...(input.playerView.own.credits <= 2
            ? { negotiatedInitiatorLowPool: true as const }
            : {}),
        }
      : {}),
    ...(damageReplacementBinding ? { damageReplacementBinding } : {}),
    ...(tagClearFundingNeed ? { tagClearFundingNeed } : {}),
    ...(persistentHazardCounterFundingNeed
      ? { persistentHazardCounterFundingNeed }
      : {}),
    ...(reactionReserveNeed ? { reactionReserveNeed } : {}),
    defenseSupportInstallActionIds: [
      ...new Set([
        ...defenseSupportInstallActionIds.filter(
          (id) => !handCapacityDeferredForTagClear.includes(id),
        ),
        ...nextTurnTagProtectionIds,
      ]),
    ],
    defenseSupportRejectedInstallActionIds: [
      ...defenseSupportRejectedInstallActionIds.filter(
        (id) =>
          !nextTurnTagProtectionIds.has(id) &&
          !nextTurnCapacityInstallIds.includes(id),
      ),
      ...handCapacityDeferredForTagClear,
    ],
    defenseSupportInstallValues: {
      ...defenseSupportInstallValues,
      ...Object.fromEntries(
        nextTurnTagProtection.map(({ actionId, value }) => [actionId, value]),
      ),
    },
    handBufferPriorityClass:
      riskAdjustedHandBufferOpen &&
      (riskAdjustedHandBuffer.minimumHandBuffer > BASE_HAND_BUFFER ||
        boundContestDrawNeeded)
        ? "P3"
        : (damageThreat.flatlineRisk.level === "critical" ||
              damageThreat.flatlineRisk.criticalRunSuppression) &&
            handSize < damageThreat.flatlineRisk.recommendedHandFloor
          ? "P3"
          : volatileBreakerHandFloor > 0 && handSize < volatileBreakerHandFloor
            ? "P4"
            : "P5",
    evidenceCodes: [
      ...(nextTurnTagProtection.length > 0
        ? ["runner_next_corp_turn_tag_protection"]
        : []),
      ...(nextTurnDrawActions.length > 0
        ? [`runner_next_corp_turn_damage_hand_buffer:${nextCorpTurnDamage}`]
        : []),
      ...(nextTurnCapacityInstallIds.length > 0
        ? [`runner_next_corp_turn_extend_hand_limit:${nextCorpTurnDamage}`]
        : []),
      ...(observedPayoffDrawActions.length > 0
        ? ["runner_next_corp_turn_observed_damage_payoff"]
        : []),
      ...(knownThreatDamage > exactNextCorpTurnDamage &&
      (nextTurnDrawActions.length > 0 ||
        nextTurnTagProtection.length > 0 ||
        nextTurnCapacityInstallIds.length > 0)
        ? ["runner_next_corp_turn_concealed_tag_source"]
        : []),
      ...(persistentHazardCounterFundingNeed
        ? ["runner_persistent_hazard_counter_requires_funding"]
        : []),
      ...(preserveHandBeforeIncompleteTagClear
        ? ["runner_incomplete_tag_clear_requires_preserved_hand_buffer"]
        : []),
      ...(candidates.some(
        (candidate) =>
          candidate.semanticActionType === "counter.remove_trace_tag" ||
          candidate.semanticActionType === "counter.remove_runner_hazard",
      )
        ? ["runner_persistent_trace_counter_removal_available"]
        : []),
      ...(forgoUnsafeRunCapacity
        ? ["runner_restricted_run_capacity_below_hand_buffer"]
        : []),
      ...(forgoTerminalDeckPressureCapacity
        ? ["runner_match_point_favorable_deck_race_wait_available"]
        : []),
      ...(reactionReserveNeed
        ? ["runner_damage_locked_hand_reaction_reserve"]
        : []),
      ...(tagClearFundingNeed
        ? ["runner_visible_tag_punish_requires_clear_funding"]
        : []),
      ...(defenseSupportInstallActionIds.length > 0
        ? ["runner_defense_support_current_need"]
        : ["runner_no_defense_support_current_need"]),
      ...(discardChoiceBinding?.evidenceCodes ?? []),
      ...(riskAdjustedHandBufferOpen
        ? [
            volatileBreakerHandFloor === minimumHandBuffer
              ? `runner_volatile_breaker_hand_buffer:${minimumHandBuffer}`
              : minimumHandBuffer > riskAdjustedHandBuffer.minimumHandBuffer
                ? `runner_damage_threat_hand_buffer:${minimumHandBuffer}`
                : riskAdjustedHandBuffer.evidenceCode,
          ]
        : []),
      ...(damageBufferForecast
        ? [
            damageThreat.flatlineRisk.level === "critical" ||
            damageThreat.flatlineRisk.level === "confirmed"
              ? `runner_flatline_risk:${damageThreat.flatlineRisk.level}`
              : "runner_run_target_requires_damage_buffer",
          ]
        : ["runner_visible_defense_state"]),
    ],
  };

  bindVisibleDrawTaxPreparation(input, defense, services);
  return {
    defense,
    forgoUnsafeRunCapacity,
    runOnlyActionCapacity,
    confirmedDamageTaxedDrawActionIdSet,
  };
}

function canRepairGripAfterAnotherAction(input: AiDecisionInput): boolean {
  const { own } = input.playerView;
  return (
    own.stackOrRdCount > 0 &&
    input.legalActions.some(
      (action) =>
        action.type === "draw_card" &&
        action.source === "basic_action" &&
        currentLegalActionResourceCost(action, "clicks") < own.clicks &&
        runnerDrawTaxLiabilityProjection(input, action).sourceCount === 0,
    )
  );
}

function nextCorpTurnTagProtectionActions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  minimumHandBuffer: number,
  residualDamage: number,
  confirmedDamage: boolean,
): { actionId: string; value: number }[] {
  const { own, stateVersion, timingPoint } = input.playerView;
  const hand = own.gripOrHq.length;
  const handAfterInstall = hand - 1;
  const minimumAfterInstall = Math.max(
    residualDamage,
    Math.min(
      own.maxHandSize,
      minimumHandBuffer,
      confirmedDamage ? handAfterInstall : hand,
    ),
  );
  const basicDraw = input.legalActions.find(
    (action) => action.type === "draw_card" && action.source === "basic_action",
  );
  return candidates.flatMap((candidate) => {
    if (
      candidate.actionType !== "install_card" ||
      candidate.semanticActionType !== "install.card" ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length > 0 ||
      (candidate.costProfile.selfDamage?.length ?? 0) > 0 ||
      (candidate.costProfile.selfTag ?? 0) > 0
    )
      return [];
    const install = input.legalActions.find(
      (action) =>
        action.actionId === candidate.actionId &&
        action.side === "runner" &&
        action.timingPoint === timingPoint &&
        action.expiresAtStateVersion === stateVersion &&
        (action.choiceRequirements?.length ?? 0) === 0,
    );
    const card = own.gripOrHq.find(
      (entry) => entry.instanceId === install?.source,
    );
    if (!install || !card) return [];
    const credits = currentLegalActionResourceCost(install, "credits");
    const clicks = currentLegalActionResourceCost(install, "clicks");
    const remainingCredits = own.credits - credits;
    const drawsNeeded = Math.max(0, minimumAfterInstall - handAfterInstall);
    if (
      remainingCredits < 0 ||
      clicks > own.clicks ||
      (!confirmedDamage && (credits > 0 || clicks > 1)) ||
      (drawsNeeded > 0 &&
        (!basicDraw ||
          clicks +
            drawsNeeded * currentLegalActionResourceCost(basicDraw, "clicks") >
            own.clicks ||
          own.stackOrRdCount < drawsNeeded ||
          runnerDrawTaxLiabilityProjection(input, basicDraw).sourceCount >
            0)) ||
      !canAvoidOneNextCorpTag(card, remainingCredits, !confirmedDamage)
    )
      return [];
    return [
      {
        actionId: install.actionId,
        value: Math.max(1, 160 - credits * 3 - clicks * 4),
      },
    ];
  });
}

function bindVisibleDrawTaxPreparation(
  input: AiDecisionInput,
  defense: RunnerDefenseSignals,
  services: RunnerDefenseServices,
): void {
  if (
    input.playerView.run ||
    defense.reactionReserveNeed ||
    defense.activeTags > 0 ||
    defense.pendingDamage > 0 ||
    defense.handSize >= defense.minimumHandBuffer ||
    input.playerView.own.clicks < 2
  )
    return;
  const draw = input.legalActions.find(
    (action) =>
      action.type === "draw_card" &&
      action.source === "basic_action" &&
      action.side === "runner" &&
      action.expiresAtStateVersion === input.playerView.stateVersion,
  );
  if (
    !draw ||
    defense.handBufferActionIds?.length !== 1 ||
    defense.handBufferActionIds[0] !== draw.actionId
  )
    return;
  const liability = runnerDrawTaxLiabilityProjection(input, draw);
  if (liability.knowledge === "unknown") return;
  if (liability.projectedTagsAdded <= 0) return;
  const targetCredits =
    liability.projectedCreditsPaid + liability.projectedTagsAdded;
  const remainingClicks = input.playerView.own.clicks - 1;
  const route = services.findFundingRoute({
    demandId: "runner-defense-reaction-reserve",
    sourcePlanId: "runner.defense_and_recovery:runner",
    purpose: "foreground_plan",
    priority: "tactical_reserve",
    hardness: "hard",
    deadline: "end_of_current_turn",
    targetCredits,
    remainingClicks,
    allowIncrementalProgress: false,
    evidence: ["runner_visible_draw_tax_preparation"],
  });
  const quote = route.routeAssessment;
  if (
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.status !== "covered_guaranteed" ||
    quote.reliability !== "guaranteed" ||
    quote.horizon !== "same_turn" ||
    quote.projectedGap !== 0 ||
    quote.totalClickCost > remainingClicks ||
    route.routeActionIds.length === 0 ||
    !route.routeActionIds.every((id) =>
      input.legalActions.some(
        (action) =>
          action.actionId === id &&
          action.side === "runner" &&
          action.expiresAtStateVersion === input.playerView.stateVersion,
      ),
    )
  )
    return;
  defense.reactionReserveNeed = {
    needId: "runner-defense-reaction-reserve",
    parentPlanInstanceId: RUNNER_DEFENSE_PLAN_ID,
    targetCredits,
    currentCreditsAtRevalidation: input.playerView.own.credits,
    gap: targetCredits - input.playerView.own.credits,
    actionIds: route.routeActionIds,
    revalidation: {
      stateVersion: input.playerView.stateVersion,
      status: "defense_parent_open",
    },
    evidenceCode: "runner_visible_draw_tax_preparation",
  };
  // Preserve the hand-buffer goal, but execute its proven funding first.
  // A new state revalidates the actual draw and its Engine payment choice.
  defense.handBufferActionIds = [];
  defense.evidenceCodes.unshift("runner_visible_draw_tax_preparation");
}
function runnerDefinitionProvidesTraceDefense(definitionId: number): boolean {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  return (
    hint?.functionSignals?.includes("defense.trace_defense") === true ||
    hint?.effects?.some(
      (effect) =>
        effect.timing === "trace_window" &&
        (effect.kind === "base_link" || effect.kind === "link"),
    ) === true
  );
}

function runnerTraceDefenseInstallValue(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
): number {
  const hint = evaluation.definitionId
    ? AI_HINTS_BY_CARD.get(evaluation.definitionId)
    : undefined;
  const installedBaseLink = Math.max(
    0,
    ...(
      input.playerView.own.runnerTraceSupportQuote?.baseLinkOptions ?? []
    ).map((option) => option.baseLink),
  );
  const efficiencies = (hint?.actionCapabilitySemantics ?? []).flatMap(
    (capability) => {
      const activationCost = Math.max(1, capability.costProfile?.credits ?? 0);
      return (capability.effects ?? []).flatMap((effect) => {
        if (effect.timing !== "trace_window") return [];
        if (effect.kind === "base_link") {
          return [
            Math.max(0, (effect.amount ?? 0) - installedBaseLink) /
              activationCost,
          ];
        }
        if (effect.kind === "link") {
          return [Math.max(0, effect.amount ?? 0) / activationCost];
        }
        return [];
      });
    },
  );
  const bestEfficiency = Math.max(0, ...efficiencies);
  const card = input.playerView.own.gripOrHq.find(
    (entry) => entry.instanceId === evaluation.cardInstanceId,
  );
  const installCost = Math.max(0, card?.installCost ?? card?.cost ?? 0);
  const memoryCost = Math.max(0, card?.memoryCost ?? 0);
  const establishesHigherBaseLink = (hint?.effects ?? []).some(
    (effect) =>
      effect.kind === "base_link" && (effect.amount ?? 0) > installedBaseLink,
  );
  return Math.max(
    1,
    Math.round(
      40 +
        bestEfficiency * 30 +
        (establishesHigherBaseLink ? 10 : 0) -
        installCost * 5 -
        memoryCost * 5,
    ),
  );
}

function runnerRiskAdjustedHandBufferForAttractiveRuns(
  input: AiDecisionInput,
  runTargets: readonly RunnerRunTargetEvaluation[],
  runCanConvertNow: RunnerDefenseServices["runCanConvertNow"],
): {
  minimumHandBuffer: number;
  evidenceCode: string;
  sameTurnRunPreparation: boolean;
} {
  let minimumHandBuffer = BASE_HAND_BUFFER;
  let evidenceCode = `runner_base_hand_buffer:${BASE_HAND_BUFFER}`;
  let strongestRisk = -1;
  let sameTurnRunPreparation = false;

  // For quoted draw preparation, a ready route keeps its own reserve.
  // Concrete agenda/score consumers can still request preparation. The
  // second pass accounts separately for pressure from multiple unknown ICE.
  const currentRunAvailable = runTargets.some(
    (target) =>
      (target.recommendation === "run_now" ||
        target.recommendation === "run_if_free") &&
      runCanConvertNow(target),
  );
  const optionalAlternative = (target: RunnerRunTargetEvaluation) =>
    currentRunAvailable &&
    target.accessPayoff !== "agenda" &&
    target.accessPayoff !== "score_threat";

  for (const evaluation of runTargets) {
    if (optionalAlternative(evaluation)) continue;
    const quote = evaluation.prerunReserveQuote;
    const action = input.legalActions.find(
      (a) => a.actionId === evaluation.actionId,
    );
    const runClicks = action?.costs.reduce((n, c) => n + (c.clicks ?? 0), 0);
    const prepared =
      quote?.status === "blocked" && quote.handBufferGap > 0
        ? quoteRunnerRunAfterHandBufferDraws(input, evaluation)
        : undefined;
    const admittedPreparation =
      prepared?.pathPassability === "reachable" &&
      prepared.score > 0 &&
      (["run_now", "run_if_free"].includes(prepared.recommendation) ||
        (prepared.accessPayoff === "score_threat" &&
          runCanConvertNow(prepared))) &&
      prepared.prerunReserveQuote?.status !== "blocked" &&
      prepared.accessPayoffContestable !== false;
    if (
      !quote ||
      quote.status !== "blocked" ||
      quote.handBufferGap <= 0 ||
      quote.creditGap !== 0 ||
      (!admittedPreparation &&
        (evaluation.pathPassability !== "reachable" ||
          evaluation.score <= 0 ||
          (!["agenda", "score_threat"].includes(evaluation.accessPayoff) &&
            quote.purpose !== "information"))) ||
      evaluation.accessPayoffContestable === false ||
      !runClicks ||
      quote.handBufferGap + runClicks > input.playerView.own.clicks ||
      quote.handBufferGap > input.playerView.own.stackOrRdCount
    )
      continue;
    const requiredStartingHand =
      input.playerView.own.gripOrHq.length + quote.handBufferGap;
    const bindsContestBeforeBaselineDraw =
      !sameTurnRunPreparation &&
      admittedPreparation &&
      evaluation.accessPayoff === "score_threat";
    if (
      requiredStartingHand >= minimumHandBuffer ||
      bindsContestBeforeBaselineDraw
    ) {
      minimumHandBuffer = requiredStartingHand;
      sameTurnRunPreparation = true;
      evidenceCode = `runner_quoted_prerun_hand_buffer:${minimumHandBuffer}|server:${evaluation.targetServerId}|action:${evaluation.actionId}`;
    }
  }

  for (const evaluation of runTargets) {
    if (
      evaluation.pathPassability !== "reachable" ||
      !["run_now", "run_if_free"].includes(evaluation.recommendation) ||
      evaluation.score <= 0
    )
      continue;
    const unknownIce = evaluation.unknownUnrezzedIceCount ?? 0;
    const risk = evaluation.unrezzedIceRisk ?? 0;
    if (unknownIce < 2 || risk < 0.75) continue;

    const requiredBuffer =
      evaluation.multiaccessAvailable || unknownIce >= 3 ? 5 : 4;
    if (
      requiredBuffer < minimumHandBuffer ||
      (requiredBuffer === minimumHandBuffer && risk <= strongestRisk)
    )
      continue;

    if (requiredBuffer > minimumHandBuffer) sameTurnRunPreparation = false;
    minimumHandBuffer = requiredBuffer;
    strongestRisk = risk;
    evidenceCode = [
      `runner_high_risk_run_hand_buffer:${requiredBuffer}`,
      `unknown_unrezzed_ice:${unknownIce}`,
      `unrezzed_ice_risk:${risk}`,
      `multiaccess:${evaluation.multiaccessAvailable}`,
      `server:${evaluation.targetServerId}`,
    ].join("|");
  }

  return { minimumHandBuffer, evidenceCode, sameTurnRunPreparation };
}

function visiblePendingDamage(
  candidates: readonly ActionSemanticCandidate[],
): number {
  return candidates.some(
    (candidate) =>
      candidate.semanticActionType.startsWith("damage.prevent") ||
      candidate.actionTacticSignals.includes("damage_prevention"),
  )
    ? 1
    : 0;
}
