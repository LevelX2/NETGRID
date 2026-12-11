import { runnerScoringRemoteTrashReserve } from "./access/runner-access-score-prevention";
import { runnerCorpEncounterResponsePaths } from "./run-analysis/runner-corp-encounter-response";
import { runnerArchivesHqInspection } from "./run-analysis/runner-archives-hq-inspection";
import { runnerTagCreditRunPayoff } from "./runtime/runner-tag-credit-run-payoff";
import { projectRunEncounterIce } from "./actions/run-encounter-projection-facts";
import { scoreForPayoff } from "./run-analysis/access-payoff-value";
import { isRemoteServerId } from "@netgrid/shared";
import type { MatchEventId } from "@netgrid/shared";
import { visibleRunnerPathTraceContext } from "./run-analysis/trace-rules-profile-planning";
import {
  hasRiskyUniversalPressure,
  runnerCreditReservePhase,
  runnerRemoteScoreThreat,
} from "./run-analysis/runner-visible-economy-facts";
import { runnerPostRunSelfTagHandSafety } from "./run-analysis/runner-self-tag-safety";
import { projectSuccessfulRunTagTolls } from "./run-analysis/successful-run-tag-toll";
import { currentRunnerPrepaidRunQuote } from "./actions/runner-prepaid-run-facts";
import type { RunnerAccessFacts } from "./access/runner-access-facts";
import {
  planningCardByDefinitionId,
  successfulRunVirusTriggerMatches,
} from "@netgrid/cards/planning";
import { runnerTargetHasTerminalContestThreat } from "./runtime/runner-terminal-contest-threat";
import { archivesIsKnownWithoutAgenda } from "./runtime/visible-server-agenda-facts";
import {
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  type AiDecisionInput,
  type LegalAction,
  type PublicGameEvent,
  type VisibleCard,
} from "@netgrid/shared";
import {
  reconstructBeliefState,
  type BeliefState,
  type RunnerOpponentModel,
} from "./belief-state";
import {
  evaluateKnownCentralAccessPayoff,
  type KnownCentralAccessPayoff,
} from "./known-central-access-payoff";
import {
  evaluateKnownRemoteAccessPayoff,
  type KnownRemoteAccessPayoff,
} from "./known-remote-access-payoff";
import type { ActionSemanticCandidate } from "./action-semantic-candidate";
import {
  deriveObservedRemoteNoProgressAccessMemory,
  type AccessOutcomeMemoryStatus,
} from "./access/access-outcome-memory";
import type { RankedKnownRemoteAccessCandidate } from "./access/access-target-ranking";
import type { DeckCapabilityProfile } from "./deck-capabilities";
import { createAiHintsByCard, type AiCardHint } from "./ai-hints";
import type { RunnerStrategicIntentProfile } from "./runner-strategic-intent";
import { runnerAgendaStealCreditRequirement } from "./run-analysis/runner-agenda-steal-cost";
import {
  assessKnownRezzedIcePath,
  assessEngineCertifiedPostRezIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
  type KnownRezzedIcePathAssessment,
  type VisibleIceRunHazard,
} from "./visible-run-analysis";
import { buildRunnerEconomyPosture } from "./runner-economy-posture";
import {
  assessRandomBreakOrDamageRiskForQuotedRunPath,
  randomBreakOrDamageRiskProfileForDefinitionId,
  randomBreakOrDamageRiskCanCarryRunPath,
  randomBreakOrDamageRiskScorePenalty,
  randomBreakOrDamageRiskShouldAvoidRun,
} from "./actions/risk-action-projection";
import {
  projectInternalRunnerRunActions,
  publicRunActionProjection,
  runnerRunProjectionPreservesNormalAccess,
  runnerHqBasicAccessCoversHand,
  type InternalRunActionProjection,
} from "./actions/run-action-projection";
import {
  RUNNER_CREDIT_BASE_PLAN_SCHEMA_VERSION,
  RUNNER_ECONOMY_POSTURE_SCHEMA_VERSION,
  RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION,
  type RandomBreakOrDamageRiskAssessment,
  type EvaluateRunnerRunTargetsParams,
  type RunActionProjection,
  type RunnerAccessPayoff,
  type RunnerRandomBreakRecoveryAssessment,
  type RunnerCreditBaseHandCandidate,
  type RunnerCreditBasePlan,
  type RunnerCreditBasePlanRecommendation,
  type RunnerCreditReservePhase,
  type RunnerCreditReservePolicy,
  type RunnerEconomyPosture,
  type RunnerEconomyRoute,
  type RunnerEconomyTransitionAssessment,
  type RunnerFortIceTrashObjective,
  type RunnerInstalledRunPayoff,
  type RunnerKnownAccessState,
  type RunnerPathPassability,
  type RunnerPrerunReserveQuote,
  type RunnerRemoteScoreThreat,
  type RunnerRunActionSourceKind,
  type RunnerRunActionStructure,
  type RunnerRunTargetEvaluation,
  type RunnerRunTargetFundingNeed,
  type RunnerRunTargetKind,
  type RunnerRunTargetRecommendation,
} from "./run-analysis/runner-run-target-types";
import {
  quoteRunnerRedirectOutcome,
  worstRunnerRedirectOutcome,
} from "./run-analysis/runner-redirect-outcome";
import {
  visibleClassicDeflectorOptions,
  visibleRunStartRedirects,
} from "@netgrid/engine";
import { boundMakeRunEffect } from "./actions/bound-make-run-effect";
import { quoteRunnerRunRoute } from "./run-analysis/runner-run-route-quote";
import { compareRunnerCentralAccessRoutes } from "./run-analysis/runner-central-access-comparison";
import { quoteRunnerRunRiskReserve } from "./run-analysis/runner-run-risk-reserve";
import { runnerRunResourcePolicy } from "./run-analysis/runner-run-resource-policy";
import { quoteRunnerConsumableRunOpportunity } from "./run-analysis/runner-consumable-run-opportunity";
import {
  knownPathAfterDamageBudget,
  runnerConfirmedDamageRequiredHandFloor,
  runnerCriticalUnknownAccessRequiredHandFloor,
  runnerObservedRemoteAccessNetDamage,
  runnerVisibleLethalIceDamageAssessment,
  projectRunnerVisibleIceDamage,
} from "./runner-damage-threat-assessment";

export * from "./run-analysis/runner-run-target-types";

const INSTALLED_RUN_PAYOFF_SCORE_CAP = 180;
/** Strategic installed-card payoff metadata; never used for run rules. */
const AI_HINTS_BY_CARD = createAiHintsByCard();
export {
  DEFAULT_RANDOM_BREAK_OR_DAMAGE_RISK_PROFILE,
  assessRandomBreakOrDamageRiskForRunAction,
  randomBreakOrDamageRiskScorePenalty,
  randomBreakOrDamageRiskShouldAvoidRun,
  buildRandomBreakOrDamageRiskAssessment,
  randomBreakOrDamageRiskProfileForDefinitionId,
  runnerRandomBreakRecoveryAssessment,
} from "./actions/risk-action-projection";
export type { RandomBreakOrDamageRiskProfile } from "./actions/risk-action-projection";

export { buildRunnerEconomyPosture } from "./runner-economy-posture";

/** A prospective resource quote for one existing run, never a new action or plan. */
export function quoteRunnerRunAfterGuaranteedFunding(params: {
  input: AiDecisionInput;
  deckCapabilities: DeckCapabilityProfile;
  fundingCandidate: ActionSemanticCandidate;
  runActionId: string;
  targetServerId: string;
}): RunnerRunTargetEvaluation | undefined {
  return assessRunnerRunAfterGuaranteedFunding(params)?.target;
}

/** A resource quote for distinct finite bank payouts, retaining this run's risk policy.
 * Current actions certify resources; execution still rematerializes after each payout. */
export function quoteRunnerRunAfterGuaranteedBankCashouts(params: {
  input: AiDecisionInput;
  deckCapabilities: DeckCapabilityProfile;
  fundingCandidates: readonly ActionSemanticCandidate[];
  runActionId: string;
  targetServerId: string;
}): RunnerRunTargetEvaluation | undefined {
  if (params.fundingCandidates.length === 0) return undefined;
  const sources = new Set<string>();
  let input = params.input;
  let target: RunnerRunTargetEvaluation | undefined;
  for (const candidate of params.fundingCandidates) {
    const funding = candidate.economyProjection;
    if (
      !candidate.sourceCardInstanceId ||
      sources.has(candidate.sourceCardInstanceId) ||
      funding?.payoutMode !== "all_available" ||
      funding.sourcePool !== "finite" ||
      funding.cardsConsumed !== 0 ||
      !(funding.storedCreditsTaken! > 0)
    )
      return undefined;
    sources.add(candidate.sourceCardInstanceId);
    const result = assessRunnerRunAfterGuaranteedFunding({
      input,
      deckCapabilities: params.deckCapabilities,
      fundingCandidate: candidate,
      runActionId: params.runActionId,
      targetServerId: params.targetServerId,
    });
    if (!result) return undefined;
    input = result.input;
    target = result.target;
  }
  return target;
}

export function assessRunnerRunAfterGuaranteedFunding(
  params: Parameters<typeof quoteRunnerRunAfterGuaranteedFunding>[0],
): { input: AiDecisionInput; target: RunnerRunTargetEvaluation } | undefined {
  const funding = params.fundingCandidate.economyProjection;
  const fundingAction = params.input.legalActions.find(
    (action) => action.actionId === params.fundingCandidate.actionId,
  );
  if (
    !fundingAction ||
    fundingAction.expiresAtStateVersion !==
      params.input.playerView.stateVersion ||
    funding?.source !== "legal_action_payload" ||
    funding.reliability !== "guaranteed" ||
    funding.confidence !== "high" ||
    funding.creditRestriction !== "general" ||
    funding.timing !== "immediate" ||
    !Number.isFinite(funding.netLiquidCreditGain) ||
    (funding.netLiquidCreditGain ?? 0) <= 0 ||
    funding.cardsDrawn !== 0 ||
    (funding.cardsConsumed !== 0 && funding.cardsConsumed !== 1) ||
    funding.netHandDelta !== -funding.cardsConsumed ||
    params.input.playerView.own.clicks - funding.clickCost < 1
  )
    return undefined;
  if (
    fundingAction.type === "install_card" &&
    params.input.playerView.own.gripOrHq.some(
      (card) => card.instanceId === fundingAction.source,
    ) &&
    funding.cardsConsumed !== 1
  )
    return undefined;
  const consumedCard =
    funding.cardsConsumed === 1
      ? params.input.playerView.own.gripOrHq.find(
          (card) => card.instanceId === fundingAction.source,
        )
      : undefined;
  if (funding.cardsConsumed === 1 && !consumedCard) return undefined;
  const fundedInput: AiDecisionInput = {
    ...params.input,
    playerView: {
      ...params.input.playerView,
      own: {
        ...params.input.playerView.own,
        credits:
          params.input.playerView.own.credits + funding.netLiquidCreditGain!,
        clicks: params.input.playerView.own.clicks - funding.clickCost,
        gripOrHq: params.input.playerView.own.gripOrHq.filter(
          (card) => card.instanceId !== consumedCard?.instanceId,
        ),
      },
    },
  };
  const targetParams = {
    input: fundedInput,
    deckCapabilities: params.deckCapabilities,
  };
  const projection = projectInternalRunnerRunActions(targetParams).find(
    (run) =>
      run.action.actionId === params.runActionId &&
      run.targetServerId === params.targetServerId &&
      run.projectionStatus === "concrete_target",
  );
  if (!projection) return undefined;
  const target = evaluateRunnerRunTarget(
    targetParams,
    projection,
    buildRunnerEconomyPosture(targetParams),
    reconstructBeliefState(fundedInput).runnerOpponentModel
      ?.unrezzedIceRiskModel ?? [],
  );
  return target ? { input: fundedInput, target } : undefined;
}

/** Quote one currently legal run after a currently legal access-preparation spend. */
export function assessRunnerRunAfterAccessPreparation(params: {
  input: AiDecisionInput;
  preparationActionId: string;
  runActionId: string;
  targetServerId: string;
}): { input: AiDecisionInput; target: RunnerRunTargetEvaluation } | undefined {
  const preparation = params.input.legalActions.find(
    (action) => action.actionId === params.preparationActionId,
  );
  const consumedCard = params.input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === preparation?.source,
  );
  if (
    !preparation ||
    (preparation.type !== "play_event" &&
      !(
        preparation.type === "install_card" &&
        consumedCard?.definitionId !== undefined &&
        planningCardByDefinitionId(consumedCard.definitionId)?.engine
          .tagPreventionSources?.length
      )) ||
    !consumedCard ||
    preparation.expiresAtStateVersion !== params.input.playerView.stateVersion
  )
    return undefined;
  const credits = preparation.costs.reduce(
    (sum, cost) => sum + (cost.credits ?? 0),
    0,
  );
  const clicks = preparation.costs.reduce(
    (sum, cost) => sum + (cost.clicks ?? 0),
    0,
  );
  const input: AiDecisionInput = {
    ...params.input,
    playerView: {
      ...params.input.playerView,
      own: {
        ...params.input.playerView.own,
        credits: params.input.playerView.own.credits - credits,
        clicks: params.input.playerView.own.clicks - clicks,
        gripOrHq: params.input.playerView.own.gripOrHq.filter(
          (card) => card.instanceId !== consumedCard.instanceId,
        ),
        ...(preparation.type === "install_card"
          ? { rig: [...(params.input.playerView.own.rig ?? []), consumedCard] }
          : {}),
      },
    },
  };
  const targetParams = { input };
  const projection = projectInternalRunnerRunActions(targetParams).find(
    (run) =>
      run.action.actionId === params.runActionId &&
      run.targetServerId === params.targetServerId &&
      run.projectionStatus === "concrete_target",
  );
  if (!projection) return undefined;
  const target = evaluateRunnerRunTarget(
    targetParams,
    projection,
    buildRunnerEconomyPosture(targetParams),
    reconstructBeliefState(input).runnerOpponentModel?.unrezzedIceRiskModel ??
      [],
  );
  return target ? { input, target } : undefined;
}

function runnerCanFitHandBufferDrawsBeforeRun(
  input: AiDecisionInput,
  run: LegalAction | undefined,
  draws: number,
): boolean {
  const draw = input.legalActions.find((action) => action.type === "draw_card");
  const runClicks = run?.costs.reduce(
    (sum, cost) => sum + (cost.clicks ?? 0),
    0,
  );
  return (
    runClicks !== undefined &&
    runClicks > 0 &&
    Number.isSafeInteger(draws) &&
    draws > 0 &&
    draws + runClicks <= input.playerView.own.clicks &&
    draws <= input.playerView.own.stackOrRdCount &&
    draw !== undefined &&
    draw.expiresAtStateVersion === input.playerView.stateVersion &&
    draw.payload?.projectedNetHandDelta === 1 &&
    draw.payload?.visibleDrawTaxSourceCount === 0 &&
    draw.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) === 1 &&
    draw.costs.every((cost) => (cost.credits ?? 0) === 0)
  );
}

/** A bounded resource quote for repeated current one-card draws, without inventing card identities. */
export function quoteRunnerRunAfterHandBufferDraws(
  input: AiDecisionInput,
  target: RunnerRunTargetEvaluation,
): RunnerRunTargetEvaluation | undefined {
  const gap = target.prerunReserveQuote?.handBufferGap;
  const run = input.legalActions.find(
    (action) => action.actionId === target.actionId,
  );
  if (
    gap === undefined ||
    !runnerCanFitHandBufferDrawsBeforeRun(input, run, gap)
  )
    return undefined;
  const quotedInput: AiDecisionInput = {
    ...input,
    playerView: {
      ...input.playerView,
      own: {
        ...input.playerView.own,
        clicks: input.playerView.own.clicks - gap,
      },
    },
  };
  const params = {
    input: quotedInput,
    quotedRunnerGripCount: input.playerView.own.gripOrHq.length + gap,
  };
  const projection = projectInternalRunnerRunActions(params).find(
    (run) =>
      run.action.actionId === target.actionId &&
      run.targetServerId === target.targetServerId &&
      run.projectionStatus === "concrete_target",
  );
  if (!projection) return undefined;
  return evaluateRunnerRunTarget(
    params,
    projection,
    buildRunnerEconomyPosture(params),
    reconstructBeliefState(quotedInput).runnerOpponentModel
      ?.unrezzedIceRiskModel ?? [],
  );
}

export type BoundRunnerRunQuote = Readonly<{
  target: RunnerRunTargetEvaluation;
  economy: RunnerEconomyPosture;
  fundingTargets: () => readonly RunnerRunTargetEvaluation[];
}>;

/** Quotes the requested current route; alternative routes are evaluated only
 * when the existing funding admission needs their comparison context. */
export function quoteRunnerRunTarget(
  params: EvaluateRunnerRunTargetsParams & {
    runActionId: string;
    targetServerId: string;
    quotedRunnerGripCount?: number;
  },
): BoundRunnerRunQuote | undefined {
  const action = params.input.legalActions.find(
    (entry) =>
      entry.actionId === params.runActionId &&
      entry.side === "runner" &&
      entry.expiresAtStateVersion === params.input.playerView.stateVersion,
  );
  if (!action) return undefined;
  const projections = projectInternalRunnerRunActions(params).filter(
    (projection) =>
      projection.projectionStatus === "concrete_target" &&
      projection.targetServerId !== undefined,
  );
  const exact = projections.filter(
    (projection) =>
      projection.action === action &&
      projection.targetServerId === params.targetServerId,
  );
  if (exact.length !== 1) return undefined;
  const economy = buildRunnerEconomyPosture(params);
  const riskModel =
    (params.beliefState ?? reconstructBeliefState(params.input))
      .runnerOpponentModel?.unrezzedIceRiskModel ?? [];
  const projection = exact[0]!;
  const target = evaluateRunnerRunTarget(
    params,
    projection,
    economy,
    riskModel,
  );
  if (!target) return undefined;
  let fundingTargets: RunnerRunTargetEvaluation[] | undefined;
  return {
    target,
    economy,
    fundingTargets() {
      fundingTargets ??= projections
        .flatMap((alternative) => {
          if (alternative === projection) return [target];
          const evaluated = evaluateRunnerRunTarget(
            params,
            alternative,
            economy,
            riskModel,
          );
          return evaluated ? [evaluated] : [];
        })
        .sort(compareRunnerRunTargets);
      return fundingTargets;
    },
  };
}

export type PreparedRunnerRunTargets = Readonly<{
  projections: readonly InternalRunActionProjection[];
  economy: RunnerEconomyPosture;
}>;

export function evaluateRunnerRunTargets(
  params: EvaluateRunnerRunTargetsParams & { quotedRunnerGripCount?: number },
  prepared?: PreparedRunnerRunTargets,
): RunnerRunTargetEvaluation[] {
  const projections = (
    prepared?.projections ?? projectInternalRunnerRunActions(params)
  ).filter(
    (projection) =>
      projection.projectionStatus === "concrete_target" &&
      projection.targetServerId !== undefined,
  );
  if (projections.length === 0) return [];
  const economyPosture = prepared?.economy ?? buildRunnerEconomyPosture(params);
  const beliefState =
    params.beliefState ?? reconstructBeliefState(params.input);
  const unrezzedIceRiskModel =
    beliefState.runnerOpponentModel?.unrezzedIceRiskModel ?? [];
  const evaluated = projections.flatMap((projection) => {
    const target = evaluateRunnerRunTarget(
      params,
      projection,
      economyPosture,
      unrezzedIceRiskModel,
    );
    return target ? [{ projection, target }] : [];
  });
  const comparisons = compareRunnerCentralAccessRoutes(
    params.input,
    economyPosture,
    evaluated.map(({ target }) => target),
  );
  const boundReserves = new Map(
    comparisons.map(
      ({ preferred, protectedReserve }) =>
        [
          JSON.stringify([preferred.actionId, preferred.targetServerId]),
          protectedReserve,
        ] as const,
    ),
  );
  return evaluated
    .map(({ projection, target }) => {
      const centralPostRunReserve = boundReserves.get(
        JSON.stringify([target.actionId, target.targetServerId]),
      );
      if (
        centralPostRunReserve === undefined ||
        target.recommendation !== "gain_credits_first" ||
        target.fundingNeed.reason !== "post_run_floor_gap"
      ) {
        return target;
      }
      const comparedTarget = evaluateRunnerRunTarget(
        { ...params, centralPostRunReserve },
        projection,
        economyPosture,
        unrezzedIceRiskModel,
      );
      // A reserve comparison cannot enable a different, conditional path.
      return comparedTarget?.routeQuote?.reachability === "guaranteed_access" &&
        comparedTarget.routeQuote.effects.length === 0 &&
        (comparedTarget.routeQuote.conditionalRiskReasons?.length ?? 0) === 0
        ? comparedTarget
        : target;
    })
    .sort(compareRunnerRunTargets);
}

function compareRunnerRunTargets(
  left: RunnerRunTargetEvaluation,
  right: RunnerRunTargetEvaluation,
): number {
  return (
    recommendationRank(right.recommendation) -
      recommendationRank(left.recommendation) ||
    right.score - left.score ||
    left.targetServerId.localeCompare(right.targetServerId) ||
    left.actionId.localeCompare(right.actionId)
  );
}

export { projectRunnerRunActions } from "./actions/run-action-projection";

function evaluateRunnerRunTarget(
  params: Parameters<typeof evaluateRunnerRunPath>[0],
  projection: InternalRunActionProjection,
  economy: RunnerEconomyPosture,
  riskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
): RunnerRunTargetEvaluation | undefined {
  const options = projection.targetServerId
    ? visibleRunStartRedirects(
        params.input.playerView,
        projection.targetServerId,
      )
    : [];
  const direct = evaluateRunnerIceDeflectionPath(
    options.length ? { ...params, quoteRedirectOutcome: true } : params,
    projection,
    economy,
    riskModel,
  );
  if (!direct?.routeQuote || !direct.redirectOutcome || options.length === 0)
    return direct;

  const makeRun = boundMakeRunEffect(
    params.input,
    projection.action,
    projection.sourceCardId,
  );
  const byTargetAndCost = new Map<
    string,
    RunnerRunTargetEvaluation | undefined
  >();
  const branches = options.map((option) => {
    const key = `${option.targetServerId}:${option.costCredits}`;
    if (!byTargetAndCost.has(key)) {
      byTargetAndCost.set(
        key,
        evaluateRunnerIceDeflectionPath(
          withCorpRedirectPayment(params, option.costCredits),
          retargetRunProjection(projection, option.targetServerId, makeRun),
          economy,
          riskModel,
        ),
      );
    }
    const branch = byTargetAndCost.get(key);
    return {
      ...option,
      reachability: branch?.routeQuote?.reachability ?? ("unknown" as const),
      ...(branch?.routeQuote
        ? {
            knownCost: branch.routeQuote.knownCost,
            unknownIceCount: branch.routeQuote.unknownIceCount,
          }
        : {}),
      ...(branch?.redirectOutcome
        ? {
            consequence: branch.redirectOutcome,
            ...(branch.redirectOutcome.openingDamage !== undefined
              ? { openingDamage: branch.redirectOutcome.openingDamage }
              : {}),
            ...(branch.redirectOutcome.openingFlatline !== undefined
              ? { openingFlatline: branch.redirectOutcome.openingFlatline }
              : {}),
          }
        : {}),
    };
  });

  const blockingBranch =
    branches.find((branch) => branch.consequence?.lethal) ??
    branches.find(
      (branch) =>
        branch.reachability === "no_access" &&
        ((branch.openingDamage ?? 0) > 0 ||
          (branch.consequence?.programLossRisk ?? 0) > 0),
    );
  const worst = worstRunnerRedirectOutcome([
    direct.redirectOutcome,
    ...branches.map(
      (branch) =>
        branch.consequence ?? {
          reachability: "unknown" as const,
          value: 0,
          damage: 0,
          coreDamage: 0,
          programLossRisk: 0,
          lethal: false,
        },
    ),
  ])!;
  const score = blockingBranch
    ? Math.min(direct.score, 0)
    : direct.score + Math.min(0, worst.value - direct.redirectOutcome.value);
  const reachability =
    direct.routeQuote.reachability === "guaranteed_access"
      ? ("conditional_access" as const)
      : direct.routeQuote.reachability;
  const evidence = [
    `runner_run_start_redirect_declared:${direct.targetServerId}`,
    `runner_run_start_redirect_value:${direct.redirectOutcome.value}:${worst.value}`,
    ...branches.map(
      (branch) =>
        `runner_run_start_redirect:${branch.targetServerId}:${branch.sourceCardInstanceId}:corp_cost=${branch.costCredits}:access=${branch.reachability}:known_cost=${branch.knownCost ?? "unknown"}:unknown_ice=${branch.unknownIceCount ?? "unknown"}:opening_damage=${branch.openingDamage ?? "unknown"}:opening_flatline=${branch.openingFlatline ?? "unknown"}:value=${branch.consequence?.value ?? "unknown"}:damage=${branch.consequence?.damage ?? "unknown"}:core=${branch.consequence?.coreDamage ?? "unknown"}:program_loss=${branch.consequence?.programLossRisk ?? "unknown"}`,
    ),
    ...(blockingBranch
      ? [
          `runner_run_start_redirect_blocked:${blockingBranch.targetServerId}:${blockingBranch.openingFlatline ? "opening_flatline" : blockingBranch.consequence?.lethal ? "lethal_path" : "damaging_no_access"}`,
        ]
      : []),
  ];
  return {
    ...direct,
    runStartRedirects: branches,
    score,
    ...(direct.consumableRunOpportunityQuote
      ? {
          consumableRunOpportunityQuote: {
            ...direct.consumableRunOpportunityQuote,
            rawRouteScore:
              score + direct.consumableRunOpportunityQuote.opportunityCost,
            effectiveRouteScore: score,
          },
        }
      : {}),
    routeQuote: {
      ...direct.routeQuote,
      reachability,
      conditionalReasons: [
        ...direct.routeQuote.conditionalReasons,
        "corp_run_start_redirect",
      ],
      evidence: [
        ...direct.routeQuote.evidence.filter(
          (entry) => !entry.startsWith("route_reachability:"),
        ),
        `route_reachability:${reachability}`,
        ...evidence,
      ],
    },
    ...(blockingBranch
      ? {
          pathPassability: "blocked_by_run_start_redirect" as const,
          recommendation: "do_not_run_now" as const,
        }
      : {}),
    evidence: [
      ...direct.evidence.filter(
        (entry) =>
          !entry.startsWith("route_reachability:") &&
          (!blockingBranch ||
            !(
              entry.startsWith("path_passability:") ||
              entry.startsWith("recommendation:")
            )),
      ),
      `route_reachability:${reachability}`,
      ...(blockingBranch
        ? [
            "path_passability:blocked_by_run_start_redirect",
            "recommendation:do_not_run_now",
          ]
        : []),
      ...evidence,
    ],
  };
}

function retargetRunProjection(
  projection: InternalRunActionProjection,
  destination: string,
  makeRun: ReturnType<typeof boundMakeRunEffect>,
): InternalRunActionProjection {
  if (destination === projection.targetServerId) return projection;
  const fixedFort =
    makeRun?.target.kind === "central_server" ||
    makeRun?.successfulRunMustMatchChosenTarget === true ||
    (makeRun?.successfulRunAllowedServers !== undefined &&
      !makeRun.successfulRunAllowedServers.some(
        (server) => server === destination,
      ));
  const targetKind = targetKindForServerId(destination);
  if (targetKind === undefined)
    throw new Error(`Invalid Engine run redirect target: ${destination}`);
  const redirectedProjection: InternalRunActionProjection = {
    ...projection,
    targetServerId: destination,
    targetKind,
  };
  if (fixedFort || projection.accessServerId === projection.targetServerId)
    redirectedProjection.accessServerId = destination;
  if (fixedFort) {
    redirectedProjection.accessPayoffSignals = [];
    delete redirectedProjection.accessReplacement;
    delete redirectedProjection.accessReplacementCreditLoss;
    delete redirectedProjection.accessReplacementRequiresCorpCredits;
    delete redirectedProjection.accessReplacementLookCount;
    delete redirectedProjection.conditionalAccessBonus;
    delete redirectedProjection.successfulRunSelfTags;
    delete redirectedProjection.successfulRunRunnerCreditGain;
    delete redirectedProjection.successfulRunRunnerCreditGainRequiresOpponentCredits;
  }
  return redirectedProjection;
}

type RunnerRunPathParams = Parameters<typeof evaluateRunnerRunPath>[0];

function withCorpRedirectPayment(
  params: RunnerRunPathParams,
  costCredits: number,
): RunnerRunPathParams {
  return {
    ...params,
    quoteRedirectOutcome: true,
    input: {
      ...params.input,
      playerView: {
        ...params.input.playerView,
        opponent: {
          ...params.input.playerView.opponent,
          credits: params.input.playerView.opponent.credits - costCredits,
        },
      },
    },
  };
}

function quoteReachableIceDeflection(
  params: RunnerRunPathParams,
  projection: InternalRunActionProjection,
) {
  const view = params.input.playerView;
  const server = view.servers.find(
    ({ id }) => id === projection.targetServerId,
  );
  if (!server || projection.encounterIceStrengthDelta !== undefined)
    return undefined;
  const ice = projection.bypassFirstIce ? server.ice.slice(0, -1) : server.ice;
  for (let index = ice.length - 1; index >= 0; index--) {
    const source = ice[index]!;
    const quote = source.effectiveRunQuote;
    if (
      !source.known ||
      !source.rezzed ||
      !quote ||
      quote.conditionalEncounterEffects?.length
    )
      return undefined;
    const subroutine = quote.subroutines[0];
    if (subroutine?.type === "deflect_run") {
      const options = visibleClassicDeflectorOptions(view, subroutine);
      if (!options) return undefined;
      const outer = ice.slice(index + 1);
      const bypassed = projection.bypassFirstIce && server.ice.length > 0;
      if (!outer.length && !bypassed)
        return { source, subroutine, options, prefixCost: 0 };
      // Only a cash-funded deterministic prefix can be carried into this
      // pre-run destination quote. Restricted pools and changed rig sources
      // need the actual encounter board before they can be used again.
      const cost = projection.action.costs.reduce(
        (sum, entry) => sum + (entry.credits ?? 0),
        0,
      );
      const credits = view.own.credits - cost;
      if (
        credits < 0 ||
        currentRunnerPrepaidRunQuote(params.input, projection.action)
      )
        return undefined;
      const rig = view.own.rig ?? [];
      const prefix = assessKnownRezzedIcePath(
        outer,
        rig,
        credits,
        server.root,
        view.opponent.credits,
        {
          ...visibleRunnerPathTraceContext(params.input),
          targetServerId: server.id,
          additionalPassedIceCount: bypassed ? 1 : 0,
          prohibitNoisyIcebreakers: projection.noNoisyBreakers,
        },
      );
      if (
        !prefix.canReachAccess ||
        prefix.conditionalAccessReasons?.length ||
        prefix.conditionalRiskReasons?.length ||
        prefix.runEndTrashSourceIds?.length ||
        prefix.maintenanceSourceIds?.length ||
        prefix.futureClicksLost ||
        rig.some(
          (card) =>
            (prefix.carriedBreakerStrengthAfterPath?.[card.instanceId] ?? 0) >
            (card.strength ?? 0),
        )
      )
        return undefined;
      return {
        source,
        subroutine,
        options,
        prefixCost: credits - prefix.creditsAfterPath,
      };
    }
    // A plain hard stop is certified by its actual break cost. Other outer
    // subroutines may change the board, Corp liquidity or the run's timing.
    if (
      quote.subroutines.some(
        ({ type, unbrokenRunEffect }) =>
          type !== "end_the_run" || unbrokenRunEffect !== undefined,
      )
    )
      return undefined;
  }
  return undefined;
}

function evaluateRunnerIceDeflectionPath(
  params: RunnerRunPathParams,
  projection: InternalRunActionProjection,
  economy: RunnerEconomyPosture,
  riskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
): RunnerRunTargetEvaluation | undefined {
  const sourceQuote = quoteReachableIceDeflection(params, projection);
  if (!sourceQuote)
    return evaluateRunnerRunPath(params, projection, economy, riskModel);
  const { source, subroutine, options, prefixCost } = sourceQuote;

  const direct = evaluateRunnerRunPath(
    { ...params, quoteRedirectOutcome: true },
    projection,
    economy,
    riskModel,
  );
  if (!direct?.routeQuote || !direct.redirectOutcome) return direct;

  const makeRun = boundMakeRunEffect(
    params.input,
    projection.action,
    projection.sourceCardId,
  );
  const results = options.destinations.map(({ serverId, entryIndex }) => ({
    serverId,
    evaluation: evaluateRunnerRunPath(
      {
        ...withCorpRedirectPayment(params, options.costCredits),
        iceEntryIndex: entryIndex,
        iceDeflectionPrefixCost: prefixCost,
      },
      {
        ...retargetRunProjection(projection, serverId, makeRun),
        bypassFirstIce: false,
      },
      economy,
      riskModel,
    ),
  }));
  const decline =
    options.costCredits > 0
      ? evaluateRunnerRunPath(
          {
            ...params,
            quoteRedirectOutcome: true,
            declinedIceDeflection: {
              iceInstanceId: source.instanceId,
              subroutineId: subroutine.id,
            },
          },
          projection,
          economy,
          riskModel,
        )
      : undefined;
  const destinations = results.flatMap(({ serverId, evaluation }) =>
    evaluation?.redirectOutcome
      ? [{ serverId, consequence: evaluation.redirectOutcome }]
      : [],
  );
  if (
    destinations.length !== options.destinations.length ||
    (options.costCredits > 0 && !decline?.redirectOutcome)
  )
    throw new Error("Missing outcome for a visible ICE deflection branch.");

  const worst = worstRunnerRedirectOutcome([
    ...destinations.map(({ consequence }) => consequence),
    ...(decline?.redirectOutcome ? [decline.redirectOutcome] : []),
  ])!;
  const hasSafeAccess =
    !worst.lethal &&
    worst.reachability !== "no_access" &&
    worst.reachability !== "unknown" &&
    worst.value > 0;
  // A single, forced destination can carry its material payoff forward.
  // Distinct Corp choices and paid decline are still evaluated for the risk
  // comparison, but cannot certify access to one specific alternate root.
  const alternative =
    options.costCredits === 0 && results.length === 1
      ? results[0]!.evaluation
      : undefined;
  const verifiedAlternatePayoff =
    alternative?.knownAccessState === "known_payoff";
  const allow =
    alternative?.pathPassability === "reachable" &&
    alternative.accessPayoffContestable !== false &&
    verifiedAlternatePayoff &&
    hasSafeAccess &&
    (direct.pathPassability !== "reachable" ||
      worst.value > direct.redirectOutcome.value);
  const iceDeflection: NonNullable<RunnerRunTargetEvaluation["iceDeflection"]> =
    {
      sourceIceInstanceId: source.instanceId,
      subroutineId: subroutine.id,
      costCredits: options.costCredits,
      prefer: allow
        ? "allow"
        : direct.pathPassability === "reachable"
          ? "break"
          : "avoid",
      destinations,
      ...(decline?.redirectOutcome
        ? { corpDecline: decline.redirectOutcome }
        : {}),
    };
  const evidence = destinations.map(
    ({ serverId, consequence }) =>
      `runner_ice_deflection:${source.instanceId}:${serverId}:cost=${options.costCredits}:access=${consequence.reachability}:damage=${consequence.damage}:program_loss=${consequence.programLossRisk}:lethal=${consequence.lethal}`,
  );
  if (!allow || !alternative?.routeQuote) {
    return {
      ...direct,
      iceDeflection,
      evidence: [...direct.evidence, ...evidence],
    };
  }
  return {
    ...alternative,
    targetServerId: direct.targetServerId,
    targetKind: direct.targetKind,
    actionId: direct.actionId,
    runActionProjection: direct.runActionProjection,
    scoreThreat: false,
    iceDeflection,
    routeQuote: {
      ...alternative.routeQuote,
      reachability: "conditional_access",
      knownCost: alternative.routeQuote.knownCost + prefixCost,
      guaranteedKnownCost:
        alternative.routeQuote.guaranteedKnownCost + prefixCost,
      availableCredits: alternative.routeQuote.availableCredits + prefixCost,
      conditionalReasons: [
        ...alternative.routeQuote.conditionalReasons,
        "corp_ice_deflection",
      ],
    },
    evidence: [
      ...alternative.evidence,
      ...evidence,
      "runner_ice_deflection_prefer_allow",
    ],
  };
}

function evaluateRunnerRunPath(
  params: EvaluateRunnerRunTargetsParams & {
    quotedRunnerGripCount?: number;
    centralPostRunReserve?: number;
    quoteRedirectOutcome?: true;
    iceEntryIndex?: number;
    iceDeflectionPrefixCost?: number;
    declinedIceDeflection?: { iceInstanceId: string; subroutineId: string };
  },
  projection: InternalRunActionProjection,
  economyPosture: RunnerEconomyPosture,
  unrezzedIceRiskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
  quotedPath?: KnownRezzedIcePathAssessment,
): RunnerRunTargetEvaluation | undefined {
  const targetServerId = projection.targetServerId;
  if (!targetServerId) return undefined;
  const targetKind = targetKindForServerId(targetServerId);
  if (!targetKind) return undefined;
  const accessServerId = projection.accessServerId ?? targetServerId;
  const accessTargetKind = targetKindForServerId(accessServerId);
  if (!accessTargetKind) return undefined;
  const server = params.input.playerView.servers.find(
    (candidate) => candidate.id === targetServerId,
  );
  const accessServer = params.input.playerView.servers.find(
    (candidate) => candidate.id === accessServerId,
  );
  const actionCreditCost = projection.action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost.credits ?? 0),
    0,
  );
  const actionClickCost = projection.action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost.clicks ?? 0),
    0,
  );
  const prepaidRun = currentRunnerPrepaidRunQuote(
    params.input,
    projection.action,
  );
  const prefixCost = params.iceDeflectionPrefixCost ?? 0;
  const creditsAfterAction =
    (prepaidRun?.guaranteedNormalCreditsAfterStart ??
      Math.max(0, params.input.playerView.own.credits - actionCreditCost)) -
    prefixCost;
  const temporaryRunCredits = Math.max(0, projection.temporaryRunCredits ?? 0);
  const badPublicityRunCredits = Math.max(
    0,
    params.input.playerView.own.availableBadPublicityRunCredits ?? 0,
  );
  const runOnlyCredits = temporaryRunCredits + badPublicityRunCredits;
  const creditsAvailableDuringRun = creditsAfterAction + runOnlyCredits;
  const visibleServerIce = server?.ice ?? [];
  const enteredIce =
    params.iceEntryIndex === undefined
      ? visibleServerIce
      : visibleServerIce.slice(0, params.iceEntryIndex + 1);
  const routeIce = projection.bypassFirstIce
    ? enteredIce.slice(0, -1)
    : enteredIce;
  const decline = params.declinedIceDeflection;
  const serverIceForVisibleRezProjection = decline
    ? routeIce.map((ice) => {
        if (ice.instanceId !== decline.iceInstanceId || !ice.effectiveRunQuote)
          return ice;
        return {
          ...ice,
          effectiveRunQuote: {
            ...ice.effectiveRunQuote,
            subroutines: ice.effectiveRunQuote.subroutines.filter(
              ({ id }) => id !== decline.subroutineId,
            ),
          },
        };
      })
    : routeIce;
  const projectedServerIce =
    projection.encounterIceStrengthDelta === undefined
      ? serverIceForVisibleRezProjection
      : serverIceForVisibleRezProjection.map((ice) =>
          projectRunEncounterIce(params.input, projection.action, ice),
        );
  const bypassedFirstIce =
    projection.bypassFirstIce && visibleServerIce.length > 0;
  const stealthCreditsBlocked =
    server?.statuses?.some(
      (status) =>
        status.kind === "run_payment_restriction" &&
        status.restriction === "runner_stealth_bit_payment_sources",
    ) === true;
  const rig = params.input.playerView.own.rig ?? [];
  const breakBudget = (extraFunding = 0) =>
    runnerRunPathCreditBudgetWithVisiblePools(
      creditsAvailableDuringRun + extraFunding,
      rig,
      {
        excludeStealthCredits: stealthCreditsBlocked,
        liquidCredits: creditsAfterAction + extraFunding,
      },
    );
  // Individually financed public rez threats are conditional Engine facts,
  // not fresh unknown information and not a prediction of the Corp's choice.
  const financedKnownIce = projectedServerIce.filter((ice) => {
    const cost = ice.effectiveRezCostQuote;
    return (
      ice.runnerKnownIceRezQuotes === true &&
      ice.known &&
      !ice.rezzed &&
      cost?.complete === true &&
      cost.cardId === ice.instanceId &&
      cost.targetServerId === targetServerId &&
      cost.expiresAtStateVersion === params.input.playerView.stateVersion &&
      cost.costKind === "fixed" &&
      cost.finalCredits <= params.input.playerView.opponent.credits &&
      cost.mandatoryAdditionalCosts.agendaPoints <=
        params.input.playerView.opponent.agendaPoints
    );
  });
  const unquotedKnownRezThreat = projectedServerIce.some(
    (ice) =>
      ice.runnerKnownIceRezQuotes === true &&
      !ice.rezzed &&
      (ice.effectiveRezCostQuote?.complete !== true ||
        ice.effectiveRezCostQuote.costKind !== "fixed" ||
        (financedKnownIce.includes(ice) &&
          ice.effectivePostRezRunQuote?.complete !== true)),
  );
  const quoteKnownPath = (
    allowRandomBreakAttempts = false,
    extraFunding = 0,
  ) => {
    const assess = (financed: ReadonlySet<string>, path = projectedServerIce) =>
      assessEngineCertifiedPostRezIcePath(
        path,
        targetServerId,
        params.input.playerView.stateVersion,
        financed,
        rig,
        breakBudget(extraFunding),
        server?.root ?? [],
        params.input.playerView.opponent.credits,
        {
          ...visibleRunnerPathTraceContext(params.input),
          quoteNextEncounterDamageForHandBudget: true,
          requireCoreDamageProtection:
            targetKind !== "remote" ||
            !runnerTargetHasTerminalContestThreat(params.input, targetServerId),
          visibleRemoteServerCount: params.input.playerView.servers.filter(
            (candidate) => isRemoteServerId(candidate.id),
          ).length,
          additionalPassedIceCount: bypassedFirstIce ? 1 : 0,
          allowRandomBreakAttempts,
          visibleCorpCredits:
            params.input.playerView.opponent.credits -
            (params.input.playerView.opponent.installRezOnlyCredits ?? 0),
          netOrCoreDamagePreventionRemaining: Math.max(
            0,
            params.input.playerView.own
              .freeNetOrCoreDamagePreventionRemaining ?? 0,
          ),
          runDamagePreventionRemaining: Math.max(
            0,
            projection.damagePreventionPool ?? 0,
          ),
          prohibitNoisyIcebreakers: projection.noNoisyBreakers,
          availableRunnerClicks: Math.max(
            0,
            params.input.playerView.own.clicks - actionClickCost,
          ),
          ...(stealthCreditsBlocked
            ? { excludeStealthTraceCredits: true }
            : {}),
          ...(projection.runTraceLinkBonus !== undefined
            ? { runTraceLinkBonus: projection.runTraceLinkBonus }
            : {}),
        },
      );
    // Each branch proves only one current rez response. Never combine several
    // independently affordable quotes into a supposedly financed Corp line.
    const financedBranches = financedKnownIce.length
      ? financedKnownIce.map((ice) => new Set([ice.instanceId]))
      : [new Set<string>()];
    const responsePaths =
      projection.action.runEncounterProjectionQuote === undefined
        ? runnerCorpEncounterResponsePaths(projectedServerIce)
        : [];
    const branches = financedBranches.flatMap((financed) => [
      assess(financed),
      ...responsePaths.map((path) => assess(financed, path)),
    ]);
    const threat = branches.sort(
      (left, right) =>
        Number(left.canReachAccess) - Number(right.canReachAccess) ||
        (right.visibleBreakCost ?? 0) - (left.visibleBreakCost ?? 0),
    )[0]!;
    return financedKnownIce.length && threat.canReachAccess
      ? {
          ...threat,
          conditionalAccessReasons: [
            ...(threat.conditionalAccessReasons ?? []),
            "visible_known_ice_rez_response",
          ],
        }
      : threat;
  };
  const standardPath = quotedPath ?? quoteKnownPath();
  const probabilisticPath =
    !quotedPath &&
    !standardPath.canReachAccess &&
    (params.input.playerView.own.rig ?? []).some(
      (card) =>
        card.known &&
        randomBreakOrDamageRiskProfileForDefinitionId(card.definitionId),
    )
      ? quoteKnownPath(true)
      : undefined;
  const beforeTolls = probabilisticPath?.canReachAccess
    ? probabilisticPath
    : standardPath;
  if (!quotedPath && beforeTolls.damageBudgetAlternatives?.length) {
    const { damageBudgetAlternatives, ...selectedPath } = beforeTolls;
    // Reuse this same route evaluation and ranking for the producer's bounded
    // alternatives. Every candidate sees the actual action's complete damage,
    // hand, access and credit reserves before the existing owner compares it.
    return [selectedPath, ...damageBudgetAlternatives]
      .map((candidate) =>
        evaluateRunnerRunPath(
          params,
          projection,
          economyPosture,
          unrezzedIceRiskModel,
          candidate,
        ),
      )
      .filter(
        (target): target is RunnerRunTargetEvaluation => target !== undefined,
      )
      .sort(compareRunnerRunTargets)[0];
  }
  const tolls = projectSuccessfulRunTagTolls(
    params.input,
    targetServerId,
    beforeTolls,
    Math.max(
      0,
      (params.quotedRunnerGripCount ??
        params.input.playerView.own.gripOrHq.length) -
        runActionGripCardCost(params.input, projection),
    ),
    projection.successfulRunSelfTags ?? 0,
  );
  const pathBeforeDamageBudget = tolls.path;
  const creditsAfterRun = generalCreditsRemainingAfterRun(
    pathBeforeDamageBudget,
    creditsAfterAction,
    runOnlyCredits,
  );
  const replacementPayoff = accessReplacementPayoffForTarget(
    params,
    projection,
    accessServerId,
    accessTargetKind,
    economyPosture,
    creditsAfterRun,
    creditsAfterAction,
  );
  const availableHqInspection =
    targetServerId === "archives" &&
    accessServerId === "archives" &&
    !projection.accessReplacement
      ? runnerArchivesHqInspection(params.input, params.beliefState)
      : undefined;
  const marginalHqRefreshDeferred =
    availableHqInspection?.unknownHqCards === 1 &&
    params.input.playerView.opponent.handCount > 1 &&
    actionClickCost > 0 &&
    (params.input.playerView.own.clicks <= actionClickCost ||
      (creditsAfterRun < economyPosture.desiredCreditReserve &&
        params.input.legalActions.some((a) => a.type === "gain_credit")));
  const hqInspection = marginalHqRefreshDeferred
    ? undefined
    : availableHqInspection;
  const inspectionPayoff: ReturnType<typeof payoffForTarget> | undefined =
    hqInspection && {
      accessPayoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: 60 * Math.min(3, hqInspection.unknownHqCards),
      evidence: ["archives_hq_inspection_new_information"],
    };
  let payoff =
    replacementPayoff ??
    inspectionPayoff ??
    payoffForTarget(params, accessServerId, accessTargetKind, economyPosture, {
      creditsAfterPath: Math.max(0, creditsAfterRun),
      visibleBreakCost: pathBeforeDamageBudget.visibleBreakCost ?? 0,
      economyReserve: economyPosture.desiredCreditReserve,
      minimumCreditFloor: economyPosture.minimumCreditFloor,
      ...(projection.baseAccessDepth !== undefined
        ? { baseAccessDepth: projection.baseAccessDepth }
        : {}),
    });
  if (marginalHqRefreshDeferred) {
    payoff = {
      ...payoff,
      evidence: [
        ...payoff.evidence,
        "archives_hq_inspection_marginal_refresh_deferred",
      ],
    };
  }
  const damageCost =
    projection.action.payload?.unpreventableDamage === true
      ? numberPayloadValue(projection.action, ["damageAmount"])
      : 0;
  if (
    damageCost === undefined ||
    !Number.isSafeInteger(damageCost) ||
    damageCost < 0
  )
    return undefined;
  const runActionGripCost =
    runActionGripCardCost(params.input, projection) + damageCost;
  const projectedGripAfterRunAction = Math.max(
    0,
    (params.quotedRunnerGripCount ??
      params.input.playerView.own.gripOrHq.length) -
      runActionGripCost -
      tolls.damage,
  );
  const damageProjectionForPath = (quotedPath: KnownRezzedIcePathAssessment) =>
    projectRunnerVisibleIceDamage(params.input, projectedServerIce, {
      // The known path has already committed access-preserving breaker and
      // encounter costs.  Optional damage avoidance may only spend what is
      // actually left after those commitments.
      generalCredits: quotedPath.creditsAfterPath,
      deferredNextEncounterDamage: quotedPath.deferredNextEncounterDamage,
      ...(quotedPath.paidSubroutineBreaks
        ? { paidSubroutineBreaks: quotedPath.paidSubroutineBreaks }
        : {}),
      ...(quotedPath.fullyBrokenIceInstanceIds
        ? {
            fullyBrokenIceInstanceIds: quotedPath.fullyBrokenIceInstanceIds,
          }
        : {}),
      runDamagePreventionRemaining: Math.max(
        0,
        projection.damagePreventionPool ?? 0,
      ),
      handCount: projectedGripAfterRunAction,
      requiredHandFloor: runnerConfirmedDamageRequiredHandFloor(
        params.input,
        projectedGripAfterRunAction,
      ),
      ...(payoff.knownAccessDamage
        ? {
            postPathDamage: {
              amount: payoff.knownAccessDamage.amount,
              damageType: payoff.knownAccessDamage.damageType,
              sourceDefinitionId: payoff.knownAccessDamage.sourceDefinitionId,
            },
          }
        : {}),
    });
  const damageForPath = (quotedPath: KnownRezzedIcePathAssessment) =>
    damageProjectionForPath(quotedPath).assessment;
  const visibleDamageProjection = damageProjectionForPath(
    pathBeforeDamageBudget,
  );
  const openingIce = projectedServerIce.at(-1);
  const openingSubroutine = openingIce?.effectiveRunQuote?.subroutines[0];
  // An entry roll resolves before this rezzed encounter can be withdrawn
  // from. Price its first damaging subroutine independently of breaks quoted
  // for a successful roll, even if the Runner could act again after the hit.
  const directRunEntry =
    projection.structure === "direct_start_run" ||
    (projection.action.type === "play_event" &&
      projection.action.payload?.runnerEventRun === true &&
      projection.action.payload.serverId === targetServerId);
  const openingLowRollDamage =
    params.input.playerView.timingPoint === "runner_action.main" &&
    directRunEntry &&
    !bypassedFirstIce &&
    (targetKind === "rd" || targetKind === "hq") &&
    payoff.accessPayoff !== "agenda" &&
    pathBeforeDamageBudget.canReachAccess &&
    pathBeforeDamageBudget.conditionalAccessReasons?.includes(
      "visible_random_breaker_strength",
    ) &&
    openingIce?.rezzed === true &&
    openingSubroutine?.type === "do_damage" &&
    openingSubroutine.damageType === "core"
      ? projectRunnerVisibleIceDamage(params.input, [openingIce], {
          openingSubroutineAtMinimumRoll: { breakBudget: breakBudget() },
          runDamagePreventionRemaining: projection.damagePreventionPool ?? 0,
          handCount: projectedGripAfterRunAction,
        }).assessment
      : undefined;
  const visibleLethalIceDamage =
    visibleDamageProjection.assessment ?? openingLowRollDamage;
  // Classify the prerequisite that can remove this exact damage blocker.
  // This hypothetical quote never authorizes the presently unfunded run.
  const exactFundingGap = Math.max(
    0,
    (pathBeforeDamageBudget.visibleBreakCost ?? 0) - creditsAvailableDuringRun,
  );
  const fundedPath =
    visibleLethalIceDamage &&
    pathBeforeDamageBudget.unpayableReason === "ice_unaffordable" &&
    exactFundingGap > 0
      ? quoteKnownPath(
          Boolean(probabilisticPath?.canReachAccess),
          exactFundingGap,
        )
      : undefined;
  const fundingRemovesDamageBlocker = Boolean(
    fundedPath?.canReachAccess && damageForPath(fundedPath) === undefined,
  );
  const path = knownPathAfterDamageBudget(
    pathBeforeDamageBudget,
    visibleLethalIceDamage === undefined,
  );
  const cumulativeVisibleAndKnownAccessDamageLethal = Boolean(
    payoff.knownAccessDamage &&
    visibleLethalIceDamage?.evidenceCode.startsWith(
      "runner_visible_lethal_ice_damage|",
    ),
  );
  const knownCentralAgenda =
    accessTargetKind !== "remote" &&
    payoff.accessPayoff === "agenda" &&
    payoff.accessFacts.knownTargetDefinitionIds.length > 0;
  const needsAgendaStealBudget =
    !replacementPayoff &&
    (knownCentralAgenda ||
      (accessTargetKind === "remote" &&
        (payoff.accessPayoff === "agenda" ||
          payoff.accessPayoff === "unknown")));
  const agendaStealCreditRequirement = needsAgendaStealBudget
    ? runnerAgendaStealCreditRequirement(
        params.input,
        accessServerId,
        payoff.accessPayoff === "agenda" &&
          payoff.accessFacts.knownTargetDefinitionIds.length > 0
          ? payoff.accessFacts.knownTargetDefinitionIds
          : undefined,
      )
    : undefined;
  const agendaStealBudgetBlocked =
    needsAgendaStealBudget &&
    (agendaStealCreditRequirement === undefined ||
      creditsAfterRun < agendaStealCreditRequirement);
  const effectiveAccessPayoffContestable =
    cumulativeVisibleAndKnownAccessDamageLethal || agendaStealBudgetBlocked
      ? false
      : payoff.accessPayoffContestable;
  const scoringRemoteTrashReserve =
    accessTargetKind === "remote" &&
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    payoff.accessPayoff !== "agenda" &&
    params.input.playerView.opponent.agendaPoints >=
      params.input.playerView.agendaPointsToWin - 2
      ? runnerScoringRemoteTrashReserve(params.input.playerView, accessServerId)
      : undefined;
  const accessPayoffRequiresFunding =
    agendaStealBudgetBlocked &&
    agendaStealCreditRequirement !== undefined &&
    !cumulativeVisibleAndKnownAccessDamageLethal &&
    payoff.accessPayoffContestable !== false;
  const knownAccessDamageSurvivalCapacityAfterAction =
    payoff.knownAccessDamage === undefined
      ? undefined
      : projectedGripAfterRunAction +
        payoff.knownAccessDamage.preventionRemaining +
        (payoff.knownAccessDamage.damageType === "meat"
          ? 0
          : Math.max(0, projection.damagePreventionPool ?? 0));
  const knownAccessDamageSurvivableAfterAction =
    cumulativeVisibleAndKnownAccessDamageLethal
      ? false
      : payoff.knownAccessDamage === undefined ||
          knownAccessDamageSurvivalCapacityAfterAction === undefined
        ? undefined
        : payoff.knownAccessDamage.amount <=
          knownAccessDamageSurvivalCapacityAfterAction;
  const installedRunPayoff = installedRunPayoffForTarget(
    params.input,
    accessTargetKind,
    creditsAfterRun,
    params.input.playerView.run?.hasPassedIce === true ||
      (params.input.playerView.run
        ? params.input.playerView.run.position?.kind === "ice"
        : visibleServerIce.length > 0),
    runnerTagCreditRunPayoff(
      params.input,
      projection.action,
      creditsAfterRun,
      path.canReachAccess &&
        !path.maintenanceSourceIds?.length &&
        !path.runEndTrashSourceIds?.length &&
        !path.visibleIceRunHazards?.length &&
        visibleServerIce.every(
          (c) => c.known && c.rezzed && c.effectiveRunQuote,
        ),
    ),
  );
  const runActionPayoff = runActionPayoffForTarget(
    params.input,
    projection,
    accessTargetKind,
    bypassedFirstIce,
  );
  const combinedRunPayoff = combineRunPayoffs(
    installedRunPayoff,
    runActionPayoff,
    runnerRunProjectionPreservesNormalAccess(params.input, projection),
  );
  if (
    accessTargetKind === "hq" &&
    payoff.knownAccessState === "known_no_current_payoff" &&
    combinedRunPayoff.scoreBonus - combinedRunPayoff.immediateAccessValue > 0
  ) {
    // Successful-run rewards that use neither the identity nor the novelty of
    // an accessed card continue to contribute their own value.
    payoff = {
      ...payoff,
      accessPayoff: "access_bonus",
      knownAccessState: "known_payoff",
      scoreAdjustment: -scoreForPayoff("access_bonus"),
      evidence: [...payoff.evidence, "hq_run_independent_payoff"],
    };
  }
  const scoreThreat =
    projection.accessReplacement !==
      "trash_rezzed_ice_on_fort_and_tag_runner" &&
    accessTargetKind === "remote" &&
    remoteHasScoreThreat(accessServer);
  const accessPayoff = accessPayoffWithInstalledRunPayoff({
    basePayoff: payoff.accessPayoff,
    knownAccessState: payoff.knownAccessState,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    installedRunPayoff: combinedRunPayoff,
    scoreThreat,
  });
  const rankedAccessTarget = rankedAccessTargetForServer(
    params.rankedAccessTargets,
    accessServerId,
  );
  const accessOutcomeMemory =
    params.accessOutcomeMemory ??
    deriveObservedRemoteNoProgressAccessMemory(params.input, accessServerId);
  const selfTagHandSafety = runnerPostRunSelfTagHandSafety({
    input: tolls.consumedSourceIds.length
      ? {
          ...params.input,
          playerView: {
            ...params.input.playerView,
            own: {
              ...params.input.playerView.own,
              rig: (params.input.playerView.own.rig ?? []).filter(
                (c) => !tolls.consumedSourceIds.includes(c.instanceId),
              ),
            },
          },
        }
      : params.input,
    projection: { ...projection, successfulRunSelfTags: tolls.tags },
    preservesAgendaAccess:
      runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
      (accessPayoff === "agenda" ||
        accessPayoff === "score_threat" ||
        scoreThreat ||
        params.input.playerView.own.agendaPoints >=
          params.input.playerView.agendaPointsToWin - 2),
    handAfterAction: projectedGripAfterRunAction,
    clicksAfterRun: Math.max(
      0,
      params.input.playerView.own.clicks - actionClickCost,
    ),
    creditsAfterRun:
      creditsAfterRun +
      ((projection.accessReplacement === "optional_runner_gain_credits" &&
        runnerRunProjectionPreservesNormalAccess(params.input, projection)) ||
      (projection.successfulRunRunnerCreditGainRequiresOpponentCredits &&
        params.input.playerView.opponent.credits <= 0)
        ? 0
        : (projection.successfulRunRunnerCreditGain ?? 0)),
  });
  const randomBreakOrDamageRiskAssessment =
    assessRandomBreakOrDamageRiskForQuotedRunPath(params.input, {
      targetServerId,
      visibleIce: projectedServerIce,
      fullPath: pathBeforeDamageBudget,
      stablePath: quotedPath ? quoteKnownPath() : standardPath,
      handAfterActionCost: projectedGripAfterRunAction,
      accessPayoff,
      scoreThreat,
    });
  const riskyUniversalCoverage =
    hasRiskyUniversalPressure(params) && (server?.ice.length ?? 0) > 0;
  const basePathPassability = pathPassabilityFor(path);
  const spendLimitBlocksPath =
    projection.spendLimit !== undefined &&
    (path.visibleBreakCost ?? 0) > projection.spendLimit;
  const probabilisticUniversalPathReachable = Boolean(
    pathBeforeDamageBudget.canReachAccess &&
    randomBreakOrDamageRiskCanCarryRunPath(randomBreakOrDamageRiskAssessment),
  );
  let pathPassability = randomBreakOrDamageRiskAssessment?.blockedByHandBuffer
    ? "blocked_by_random_break_damage_hand_buffer"
    : probabilisticUniversalPathReachable
      ? "reachable"
      : spendLimitBlocksPath
        ? "blocked_unpayable"
        : basePathPassability;
  if (visibleLethalIceDamage) {
    // Unpaid damage does not erase an exact, structurally supported break
    // quote. Keep its funding blocker so Coverage does not install the same
    // answer again. The damage assessment still forbids starting this run.
    pathPassability = fundingRemovesDamageBlocker
      ? "blocked_unpayable"
      : visibleLethalIceDamage.evidenceCode.startsWith(
            "runner_visible_ice_damage_below_required_hand_floor|",
          )
        ? "blocked_by_visible_damage_hand_buffer"
        : basePathPassability === "blocked_unpayable"
          ? "blocked_unpayable"
          : "blocked_unbreakable";
  }
  if (selfTagHandSafety && pathPassability === "reachable") {
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  }
  if (unquotedKnownRezThreat) pathPassability = "unknown_post_rez";
  if (tolls.fundingGap > 0) pathPassability = "blocked_unpayable";
  if (
    tolls.damage >
    (params.quotedRunnerGripCount ??
      params.input.playerView.own.gripOrHq.length) -
      runActionGripCost
  )
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  if (tolls.unknown) pathPassability = "unknown_tag_receipt";
  const unknownUnrezzedIceCount = projectedServerIce.filter(
    (card) => card.rezzed !== true && card.known === false,
  ).length;
  const unknownUnrezzedIcePositions = projectedServerIce.flatMap(
    (card, index) =>
      card.rezzed !== true && card.known === false ? [index] : [],
  );
  const visibleDuringRunRezSupport =
    server?.statuses?.some(
      (status) => status.kind === "during_run_ice_rez_support",
    ) === true;
  const pathRouteQuote = quoteRunnerRunRoute({
    path,
    availableCredits: creditsAvailableDuringRun,
    unknownIceCount: unknownUnrezzedIceCount,
    runnerGripCount: projectedGripAfterRunAction,
  });
  const accessConversionFundingGap =
    agendaStealCreditRequirement === undefined
      ? undefined
      : Math.max(0, agendaStealCreditRequirement - creditsAfterRun);
  const baseRouteQuote = {
    ...pathRouteQuote,
    fundingGap:
      accessConversionFundingGap === undefined
        ? Math.max(pathRouteQuote.fundingGap, tolls.fundingGap)
        : Math.max(
            pathRouteQuote.fundingGap,
            accessConversionFundingGap,
            tolls.fundingGap,
          ),
    evidence: [
      ...pathRouteQuote.evidence,
      ...tolls.evidence,
      ...(needsAgendaStealBudget
        ? [
            `run_target_agenda_steal_credit_requirement:${agendaStealCreditRequirement ?? "unknown"}`,
            `run_target_agenda_steal_funding_gap:${agendaStealCreditRequirement === undefined ? "unknown" : accessConversionFundingGap}`,
          ]
        : []),
    ],
  };
  const { noAccessReason: _noAccessReason, ...conditionalBaseRouteQuote } =
    baseRouteQuote;
  const routeQuote =
    probabilisticUniversalPathReachable &&
    baseRouteQuote.reachability === "no_access"
      ? {
          ...conditionalBaseRouteQuote,
          reachability: "conditional_access" as const,
          conditionalReasons: ["probabilistic_breaker_route"],
          evidence: [
            ...baseRouteQuote.evidence,
            "route_reachability:conditional_access",
            "route_conditional:probabilistic_breaker_route",
          ],
        }
      : baseRouteQuote;
  if (
    pathPassability === "reachable" &&
    ((routeQuote.reachability === "guaranteed_access" &&
      (routeQuote.fundingGap > 0 || creditsAfterRun < 0)) ||
      routeQuote.noAccessReason ===
        "unaffordable_visible_trace_access_prevention")
  ) {
    pathPassability = "blocked_unpayable";
  }
  const runCommitment =
    unknownUnrezzedIceCount > 0 ? "probe_only" : "full_path";
  const unrezzedIceRisk =
    unrezzedIceRiskModel.find((entry) => entry.serverId === targetServerId)
      ?.risk ?? 0;
  const corpCanRezUnknownIce =
    params.input.playerView.opponent.credits > 0 || visibleDuringRunRezSupport;
  const unrezzedIceRiskCreditBuffer =
    unknownUnrezzedIceCount > 0 && corpCanRezUnknownIce
      ? Math.max(1, Math.ceil(unrezzedIceRisk * 4))
      : 0;
  if (
    pathPassability === "reachable" &&
    unknownUnrezzedIceCount > 0 &&
    visibleDuringRunRezSupport &&
    params.input.playerView.opponent.credits > 0 &&
    creditsAvailableDuringRun <= 0
  ) {
    pathPassability = "blocked_unpayable";
  }
  const multiaccessAvailable = combinedRunPayoff.multiaccessAvailable;
  const stealOrTrashAffordable = stealOrTrashAffordableFor(
    accessPayoff,
    effectiveAccessPayoffContestable,
  );
  const unproductiveVisibleRunPath =
    runnerRunTargetPathIsUnproductive(path) &&
    !probabilisticUniversalPathReachable;
  const visibleTraceEndRunLockUnavoidable =
    path.knownPathBlockedByUnavoidableTraceRunLock === true;
  const visibleIceHazardPenalty = path.visibleIceHazardPenalty ?? 0;
  const visibleIceHazardAvoidanceCost = path.visibleIceHazardAvoidanceCost ?? 0;
  const creditsAfterAvoidingVisibleIceHazards =
    path.creditsAfterAvoidingVisibleIceHazards !== undefined
      ? generalCreditsRemainingAfterRun(
          path,
          creditsAfterAction,
          runOnlyCredits,
        )
      : creditsAfterRun;
  const expectedTagsFromVisibleIce = path.expectedTagsFromVisibleIce ?? 0;
  const unavoidableVisibleIceHazardCount =
    path.unavoidableVisibleIceHazardCount ?? 0;
  const visibleTraceTagHazardUnavoidable =
    path.visibleTraceTagHazardUnavoidable === true;
  const futureClicksLost = path.futureClicksLost ?? 0;
  const runnerMatchpointCentralAccess =
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    (accessTargetKind === "rd" || accessTargetKind === "hq") &&
    payoff.knownAccessState !== "known_no_current_payoff" &&
    params.input.playerView.own.agendaPoints >=
      params.input.playerView.agendaPointsToWin - 2;
  // The reserve uses Grip after damage already accounted for by the path.
  const randomBreakEncounterHandBuffer =
    randomBreakOrDamageRiskAssessment &&
    randomBreakOrDamageRiskAssessment.unbrokenEncounterDamageLikely > 0
      ? Math.max(
          0,
          randomBreakOrDamageRiskAssessment.maxSingleFailureDamage +
            randomBreakOrDamageRiskAssessment.unbrokenEncounterDamageLikely -
            visibleDamageProjection.projectedDamage,
        )
      : 0;
  // Preserve a direct last-click steal chance when there is no funding click.
  const reserveForTrash =
    scoringRemoteTrashReserve !== undefined &&
    (creditsAfterRun >= scoringRemoteTrashReserve ||
      params.input.playerView.own.clicks > actionClickCost ||
      accessServer?.root.every((card) => card.known) === true)
      ? scoringRemoteTrashReserve
      : 0;
  const prerunReserveQuote = quoteRunnerPrerunReserve({
    scoringRemoteTrashCredits: reserveForTrash,
    input: params.input,
    deckCapabilities: params.deckCapabilities,
    projection,
    targetServerId,
    accessPayoff,
    scoreThreat,
    multiaccessAvailable,
    runnerMatchpointCentralAccess,
    knownPathCost: routeQuote.guaranteedKnownCost,
    knownPathHasGuaranteedAccess:
      routeQuote.reachability === "guaranteed_access",
    creditsAfterKnownPath: creditsAfterRun,
    unknownIceCount: unknownUnrezzedIceCount,
    unknownIcePositions: unknownUnrezzedIcePositions,
    unrezzedIceRiskCreditBuffer,
    riskyUniversalCoverage,
    visibleDuringRunRezSupport,
    runnerGripCount: visibleDamageProjection.projectedHandAfterDamage,
    projectedKnownDamage: visibleDamageProjection.projectedDamage,
    requiredEncounterHandBuffer: Math.max(
      randomBreakEncounterHandBuffer,
      path.deferredNextEncounterDamage?.length
        ? (visibleLethalIceDamage?.requiredHandFloor ?? 0)
        : 0,
    ),
  });
  // The unknown remainder requires both liquid credits and a surviving grip.
  // Known damage avoidance may spend only the money outside that same reserve.
  const visibleDamageViolatesPrerunReserve =
    prerunReserveQuote.requiredHandBuffer > 0
      ? runnerVisibleLethalIceDamageAssessment(
          params.input,
          projectedServerIce,
          {
            generalCredits: Math.max(
              0,
              path.creditsAfterPath - prerunReserveQuote.requiredCredits,
            ),
            ...(path.paidSubroutineBreaks
              ? { paidSubroutineBreaks: path.paidSubroutineBreaks }
              : {}),
            ...(path.fullyBrokenIceInstanceIds
              ? { fullyBrokenIceInstanceIds: path.fullyBrokenIceInstanceIds }
              : {}),
            runDamagePreventionRemaining: Math.max(
              0,
              projection.damagePreventionPool ?? 0,
            ),
            handCount: projectedGripAfterRunAction,
            deferredNextEncounterDamage: path.deferredNextEncounterDamage,
            requiredHandFloor: prerunReserveQuote.requiredHandBuffer,
          },
        )
      : undefined;
  if (visibleDamageViolatesPrerunReserve && pathPassability === "reachable") {
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  }
  const unrezzedIceRiskUnderfunded = prerunReserveQuote.creditGap > 0;
  const outerIce = visibleServerIce.at(-1);
  const remoteBypassHasGuaranteedPath =
    accessTargetKind === "remote" &&
    accessPayoff === "unknown" &&
    payoff.knownAccessState === "unknown" &&
    effectiveAccessPayoffContestable === true &&
    bypassedFirstIce &&
    pathPassability === "reachable" &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.effects.length === 0 &&
    prerunReserveQuote.status !== "blocked" &&
    economyPosture.creditReservePolicy.remoteScoreThreat !== "urgent";
  const emergencyReserve = economyPosture.creditReservePolicy.emergencyReserve;
  const fundedRezzedBypass =
    outerIce?.known === true &&
    outerIce.rezzed === true &&
    creditsAfterRun >= emergencyReserve;
  // Funding would use the only click that can take this quoted access.
  const lastClickBypassReserve =
    remoteBypassHasGuaranteedPath &&
    fundedRezzedBypass &&
    actionClickCost > 0 &&
    params.input.playerView.own.clicks === actionClickCost &&
    creditsAfterRun < economyPosture.minimumCreditFloor
      ? emergencyReserve
      : undefined;
  const guaranteedRemoteBypassAccess =
    remoteBypassHasGuaranteedPath &&
    (lastClickBypassReserve !== undefined ||
      (creditsAfterRun >= economyPosture.minimumCreditFloor &&
        (fundedRezzedBypass ||
          (outerIce?.known === false &&
            outerIce.rezzed === false &&
            corpCanRezUnknownIce))));
  const boundPostRunReserve =
    runnerRunResourcePolicy(prerunReserveQuote) === "terminal_contest"
      ? 0
      : (lastClickBypassReserve ?? params.centralPostRunReserve);
  const targetFundingNeed = runnerRunTargetFundingNeed({
    routeQuote,
    prerunReserveQuote,
    creditsAfterRun,
    economyPosture,
    ...(boundPostRunReserve !== undefined ? { boundPostRunReserve } : {}),
    consumeCurrentGoalReserve:
      guaranteedRemoteBypassAccess ||
      (scoreThreat &&
        economyPosture.creditReservePolicy.remoteScoreThreat === "urgent" &&
        creditsAfterRun >= economyPosture.minimumCreditFloor) ||
      // A matchpoint central access spends its run budget. With no current
      // remote threat, the desired refill target is not a post-run liability.
      (runnerMatchpointCentralAccess &&
        economyPosture.creditReservePolicy.remoteScoreThreat === "none"),
  });
  const recommendation = recommendationForRunTarget({
    targetKind: accessTargetKind,
    accessPayoff,
    ...(effectiveAccessPayoffContestable !== undefined
      ? { accessPayoffContestable: effectiveAccessPayoffContestable }
      : {}),
    ...(knownAccessDamageSurvivableAfterAction !== undefined
      ? {
          knownAccessDamageSurvivable: knownAccessDamageSurvivableAfterAction,
        }
      : {}),
    knownAccessState: payoff.knownAccessState,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    pathPassability,
    creditsAfterRun,
    economyPosture,
    installedRunPayoff: combinedRunPayoff,
    scoreThreat,
    unproductiveVisibleRunPath,
    visibleIceHazardPenalty,
    futureClicksLost,
    visibleIceHazardAvoidanceCost,
    creditsAfterAvoidingVisibleIceHazards,
    expectedTagsFromVisibleIce,
    unavoidableVisibleIceHazardCount,
    visibleTraceTagHazardUnavoidable,
    ...(futureClicksLost > 0 ? { futureClicksLost } : {}),
    runnerMatchpointCentralAccess,
    routeQuote,
    targetFundingNeed,
    unrezzedIceRiskUnderfunded,
    prerunReserveQuote,
    ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
    ...(rankedAccessTarget ? { rankedAccessTarget } : {}),
    ...(randomBreakOrDamageRiskAssessment
      ? { randomBreakOrDamageRiskAssessment }
      : {}),
  });
  const rawRouteScore = scoreRunTargetEvaluation({
    targetKind: accessTargetKind,
    accessPayoff,
    guaranteedRemoteBypassAccess,
    knownAccessState: payoff.knownAccessState,
    pathPassability,
    creditsAfterRun,
    economyPosture,
    scoreThreat,
    recommendation,
    multiaccessAvailable,
    installedRunPayoffScore: combinedRunPayoff.scoreBonus,
    installedImmediateAccessValue: combinedRunPayoff.immediateAccessValue,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    accessPayoffScoreAdjustment: payoff.scoreAdjustment,
    creditDenialReplacesAccess: replacesAccessWithCreditDenial(
      params.input,
      projection,
    ),
    visibleIceHazardPenalty,
    futureClicksLost,
    ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
    ...(randomBreakOrDamageRiskAssessment
      ? { randomBreakOrDamageRiskAssessment }
      : {}),
  });
  const consumableRunOpportunityQuote = quoteRunnerConsumableRunOpportunity({
    input: params.input,
    projection,
    bypassedFirstIce,
    accessPayoff,
    scoreThreat,
    multiaccessAvailable,
    runnerMatchpointCentralAccess,
    rawRouteScore,
  });
  const score =
    consumableRunOpportunityQuote?.effectiveRouteScore ?? rawRouteScore;
  const publicProjection = publicRunActionProjection(projection);
  return {
    schemaVersion: RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION,
    targetServerId,
    targetKind,
    accessServerId,
    accessTargetKind,
    actionId: projection.actionId,
    accessPayoff,
    accessFacts: payoff.accessFacts,
    ...(payoff.fortIceTrashObjective
      ? { fortIceTrashObjective: payoff.fortIceTrashObjective }
      : {}),
    ...(accessPayoffRequiresFunding
      ? { accessPayoffRequiresFunding: true as const }
      : {}),
    ...(effectiveAccessPayoffContestable !== undefined
      ? { accessPayoffContestable: effectiveAccessPayoffContestable }
      : {}),
    knownAccessState: payoff.knownAccessState,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    ...(payoff.hqAccess ? { hqAccess: payoff.hqAccess } : {}),
    ...(hqInspection ? { hqInspection } : {}),
    multiaccessAvailable,
    pathPassability,
    ...(path.missingCoverage?.length
      ? { missingCoverage: path.missingCoverage }
      : {}),
    pathCost: routeQuote.guaranteedKnownCost + prefixCost,
    ...(futureClicksLost > 0 ? { futureClicksLost } : {}),
    routeQuote,
    ...(params.quoteRedirectOutcome
      ? {
          redirectOutcome: quoteRunnerRedirectOutcome({
            input: params.input,
            ice: projectedServerIce,
            path,
            route: routeQuote,
            accessValue: Math.max(
              0,
              scoreForPayoff(accessPayoff) +
                payoff.scoreAdjustment +
                combinedRunPayoff.scoreBonus +
                (scoreThreat ? 180 : 0),
            ),
            entryCredits: creditsAvailableDuringRun,
            paymentCost: prefixCost,
            handCount: projectedGripAfterRunAction,
            preventedDamagePool: projection.damagePreventionPool ?? 0,
            ...(payoff.knownAccessDamage
              ? { accessDamage: payoff.knownAccessDamage }
              : {}),
          }),
        }
      : {}),
    creditsAfterRun,
    runCommitment,
    unknownUnrezzedIceCount,
    unrezzedIceRisk,
    unrezzedIceRiskCreditBuffer,
    unrezzedIceRiskUnderfunded,
    visibleDuringRunRezSupport,
    prerunReserveQuote,
    fundingNeed: targetFundingNeed,
    ...(path.visibleIceRunHazards?.length
      ? { visibleIceRunHazards: path.visibleIceRunHazards }
      : {}),
    visibleIceHazardPenalty,
    visibleIceHazardAvoidanceCost,
    creditsAfterAvoidingVisibleIceHazards,
    expectedTagsFromVisibleIce,
    unavoidableVisibleIceHazardCount,
    visibleTraceTagHazardUnavoidable,
    stealOrTrashAffordable,
    installedRunPayoff,
    runActionPayoff,
    runActionProjection: publicProjection,
    ...(consumableRunOpportunityQuote ? { consumableRunOpportunityQuote } : {}),
    bypassedFirstIce,
    riskyUniversalCoverage,
    ...(randomBreakOrDamageRiskAssessment
      ? { randomBreakOrDamageRiskAssessment }
      : {}),
    scoreThreat,
    recommendation,
    score,
    evidence: [
      `target:${targetServerId}`,
      `target_kind:${targetKind}`,
      `access_server:${accessServerId}`,
      `access_target_kind:${accessTargetKind}`,
      `access_payoff:${accessPayoff}`,
      ...(effectiveAccessPayoffContestable !== undefined
        ? [`access_payoff_contestable:${effectiveAccessPayoffContestable}`]
        : []),
      `known_access_state:${payoff.knownAccessState}`,
      `central_access_novelty_ratio:${payoff.accessNoveltyRatio}`,
      `path_passability:${pathPassability}`,
      ...(unquotedKnownRezThreat
        ? ["runner_known_ice_post_rez_quote_unavailable"]
        : []),
      ...(visibleDamageViolatesPrerunReserve
        ? [
            `runner_visible_damage_violates_prerun_reserve:${targetServerId}`,
            visibleDamageViolatesPrerunReserve.evidenceCode,
          ]
        : []),
      ...(openingLowRollDamage
        ? ["runner_minimum_run_start_strength_opening_core_damage"]
        : []),
      ...(visibleLethalIceDamage
        ? [
            `runner_visible_lethal_ice_damage_blocks_run_start:${targetServerId}`,
            ...(cumulativeVisibleAndKnownAccessDamageLethal
              ? [
                  `runner_visible_ice_and_known_access_damage_blocks_run_start:${targetServerId}`,
                ]
              : []),
            visibleLethalIceDamage.evidenceCode,
          ]
        : []),
      ...(path.missingCoverage?.length
        ? [`missing_coverage:${path.missingCoverage.join("|")}`]
        : []),
      `path_cost:${routeQuote.guaranteedKnownCost}`,
      `visible_break_cost:${path.visibleBreakCost ?? 0}`,
      ...routeQuote.evidence,
      ...(params.centralPostRunReserve !== undefined
        ? ["runner_central_same_access_uses_compared_reserve"]
        : []),
      ...(lastClickBypassReserve !== undefined
        ? ["runner_last_click_rezzed_bypass_uses_access_budget"]
        : []),
      `run_action_credit_cost:${actionCreditCost}`,
      `run_action_grip_cost:${runActionGripCost}`,
      `grip_after_run_action:${projectedGripAfterRunAction}`,
      ...(selfTagHandSafety ? [selfTagHandSafety] : []),
      ...tolls.evidence,
      ...(tolls.unknown ? [tolls.unknown] : []),
      ...(knownAccessDamageSurvivalCapacityAfterAction !== undefined
        ? [
            `known_remote_access_damage_survival_capacity_after_action:${knownAccessDamageSurvivalCapacityAfterAction}`,
            `known_remote_access_damage_survivable_after_action:${knownAccessDamageSurvivableAfterAction}`,
          ]
        : []),
      `credits_after_run_action:${creditsAfterAction}`,
      `temporary_run_credits:${temporaryRunCredits}`,
      `bad_publicity_run_credits:${badPublicityRunCredits}`,
      `credits_after_run:${creditsAfterRun}`,
      ...(economyPosture.creditReservePolicy.remotePressureReserveActive ===
      true
        ? [
            `remote_pressure_liquid_credits_after_run:${creditsAfterRun}`,
            `rd_pressure_runway_ready:${
              economyPosture.creditReservePolicy.liquidCredits >=
              (economyPosture.creditReservePolicy.pressureRunwayTarget ?? 0)
            }`,
            `rd_preserves_remote_pressure_reserve:${
              accessTargetKind !== "rd" ||
              (economyPosture.creditReservePolicy.liquidCredits >=
                (economyPosture.creditReservePolicy.pressureRunwayTarget ??
                  0) &&
                creditsAfterRun >=
                  (economyPosture.creditReservePolicy.remotePressureReserve ??
                    0))
            }`,
          ]
        : []),
      `unknown_unrezzed_ice_count:${unknownUnrezzedIceCount}`,
      ...(projection.eventApproachIceExposeBeforeRez
        ? ["run_approach_ice_expose_before_rez:true"]
        : []),
      ...(projection.corpRezCostSurcharge
        ? [`run_corp_rez_surcharge:${projection.corpRezCostSurcharge.kind}`]
        : []),
      ...(projection.runnerCreditGainOnCorpRez !== undefined
        ? [
            `run_runner_credit_gain_on_corp_rez:${projection.runnerCreditGainOnCorpRez}`,
          ]
        : []),
      `run_commitment:${runCommitment}`,
      `unrezzed_ice_risk:${unrezzedIceRisk}`,
      `unrezzed_ice_risk_credit_buffer:${unrezzedIceRiskCreditBuffer}`,
      `unrezzed_ice_risk_underfunded:${unrezzedIceRiskUnderfunded}`,
      ...prerunReserveQuote.evidence,
      `visible_during_run_rez_support:${visibleDuringRunRezSupport}`,
      `visible_ice_hazard_penalty:${visibleIceHazardPenalty}`,
      `visible_ice_hazard_avoidance_cost:${visibleIceHazardAvoidanceCost}`,
      `credits_after_avoiding_visible_ice_hazards:${creditsAfterAvoidingVisibleIceHazards}`,
      `expected_tags_from_visible_ice:${expectedTagsFromVisibleIce}`,
      `unavoidable_visible_ice_hazard_count:${unavoidableVisibleIceHazardCount}`,
      `visible_trace_tag_hazard_unavoidable:${visibleTraceTagHazardUnavoidable}`,
      `runner_matchpoint_central_access:${runnerMatchpointCentralAccess}`,
      `run_target_funding_need:${targetFundingNeed.reason}`,
      `run_target_route_funding_gap:${targetFundingNeed.routeFundingGap}`,
      `run_target_post_run_floor_gap:${targetFundingNeed.postRunFloorGap}`,
      `run_target_protected_liquid_reserve:${targetFundingNeed.protectedLiquidReserve}`,
      `global_economy_funding_need:${economyPosture.fundingNeed}`,
      ...(path.visibleIceRunHazards ?? [])
        .flatMap((hazard) => hazard.evidence)
        .slice(0, 16),
      `multiaccess_available:${multiaccessAvailable}`,
      `installed_run_payoff_score:${installedRunPayoff.scoreBonus}`,
      `run_action_payoff_score:${runActionPayoff.scoreBonus}`,
      `combined_run_payoff_score:${combinedRunPayoff.scoreBonus}`,
      `access_payoff_score_adjustment:${payoff.scoreAdjustment}`,
      `run_action_projection_status:${projection.projectionStatus}`,
      `run_action_projection_source_kind:${projection.sourceKind}`,
      `run_action_projection_structure:${projection.structure}`,
      ...(projection.sourceCardId
        ? [`run_action_projection_source_card:${projection.sourceCardId}`]
        : []),
      ...(projection.spendLimit !== undefined
        ? [`run_action_projection_spend_limit:${projection.spendLimit}`]
        : []),
      `run_action_projection_spend_limit_blocks_path:${spendLimitBlocksPath}`,
      `run_action_projection_no_noisy_breakers:${projection.noNoisyBreakers}`,
      `run_action_projection_bypass_first_ice:${projection.bypassFirstIce}`,
      `run_action_projection_bypassed_first_ice:${bypassedFirstIce}`,
      `server_stealth_credits_blocked:${stealthCreditsBlocked}`,
      `risky_universal_coverage:${riskyUniversalCoverage}`,
      `probabilistic_universal_path_reachable:${probabilisticUniversalPathReachable}`,
      ...(randomBreakOrDamageRiskAssessment?.evidence ?? []),
      `unproductive_visible_run_path:${unproductiveVisibleRunPath}`,
      `future_clicks_lost:${futureClicksLost}`,
      `visible_trace_end_run_lock_unavoidable:${visibleTraceEndRunLockUnavoidable}`,
      ...(path.hardUnbrokenRunEffects?.length
        ? [`hard_unbroken_run_effect:${path.hardUnbrokenRunEffects.join("|")}`]
        : []),
      ...(path.hardUnbrokenEffectIceTitle
        ? [`hard_unbroken_run_effect_ice:${path.hardUnbrokenEffectIceTitle}`]
        : []),
      `score_threat:${scoreThreat}`,
      `recommendation:${recommendation}`,
      ...accessOutcomeMemoryEvaluationEvidence(accessOutcomeMemory),
      ...(accessOutcomeMemorySuppressesCurrentPayoff({
        accessPayoff,
        knownAccessState: payoff.knownAccessState,
        ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
      })
        ? []
        : accessOutcomeMemory?.applies === true &&
            accessOutcomeMemory.suppressesPlanBonus
          ? ["run_target_access_memory_overridden_by_current_payoff:true"]
          : []),
      ...rankedAccessTargetEvaluationEvidence(rankedAccessTarget),
      ...economyPosture.creditReservePolicy.evidence.slice(0, 12),
      ...payoff.evidence.slice(0, 36),
      ...installedRunPayoff.evidence.slice(0, 8),
      ...runActionPayoff.evidence.slice(0, 8),
      ...projection.evidence.slice(0, 12),
      ...(consumableRunOpportunityQuote?.evidence ?? []),
    ],
  };
}

function generalCreditsRemainingAfterRun(
  path: KnownRezzedIcePathAssessment,
  creditsAfterAction: number,
  temporaryRunCredits: number,
): number {
  if (path.creditBudgetAfterPath) {
    const eligible = path.creditBudgetAfterPath.traceEligibleCredits;
    if (eligible === undefined)
      throw new Error(
        "runner_completed_path_missing_trace_eligible_credit_ledger",
      );
    return eligible;
  }
  if (path.canReachAccess)
    throw new Error("runner_completed_path_missing_credit_ledger");
  // A blocked prefix has no completed ledger. Preserve its funding deficit;
  // this value never certifies an affordable completed route.
  const routeCreditsAfter = path.creditsAfterPath;
  const availableDuringRun = creditsAfterAction + temporaryRunCredits;
  const spentDuringRun = Math.max(0, availableDuringRun - routeCreditsAfter);
  const generalCreditsSpent = Math.max(0, spentDuringRun - temporaryRunCredits);
  return creditsAfterAction - generalCreditsSpent;
}

function runActionGripCardCost(
  input: AiDecisionInput,
  projection: InternalRunActionProjection,
): number {
  if (
    projection.action.type !== "play_event" ||
    projection.action.source === "basic_action" ||
    projection.action.source === "game_rule"
  ) {
    return 0;
  }
  return input.playerView.own.gripOrHq.some(
    (card) => card.instanceId === projection.action.source,
  )
    ? 1
    : 0;
}

function runActionPayoffForTarget(
  input: AiDecisionInput,
  projection: RunActionProjection,
  targetKind: RunnerRunTargetKind,
  bypassedFirstIce: boolean,
): RunnerInstalledRunPayoff {
  const values = emptyRunPayoffValues();
  const evidence = new Set<string>();
  if (projection.conditionalAccessBonus)
    evidence.add(
      `run_action_payoff:${targetKind}:conditional_access_bonus_requires_overload_before_success:${projection.conditionalAccessBonus.amount}`,
    );
  const surcharge = projection.corpRezCostSurcharge;
  const taxServer = input.playerView.servers.find(
    (s) => s.id === projection.targetServerId,
  );
  if (
    surcharge &&
    taxServer?.ice.some((ice) => ice.rezzed === false) &&
    (surcharge.kind === "matching_printed_rez_cost" ||
      input.playerView.servers.some(
        (s) =>
          s.id !== taxServer.id && s.ice.some((ice) => ice.rezzed === true),
      ))
  ) {
    // The existing conditional Corp-tax development value expresses a current
    // purpose. No future rez, denied credits or successful access is asserted.
    values.futureSetupValue += conditionalCorpTaxSetupValue(targetKind);
    evidence.add(
      `run_action_payoff:${targetKind}:conditional_current_rez_tax_future_payment_unknown`,
    );
  }
  const expressedMultiaccess = projectionHasAccessSignal(
    projection,
    targetKind,
    "multiaccess",
  );
  const hqAccessCapped =
    targetKind === "hq" && runnerHqBasicAccessCoversHand(input.playerView);
  const multiaccessAvailable = expressedMultiaccess && !hqAccessCapped;
  if (multiaccessAvailable) {
    values.immediateAccessValue += 90;
    evidence.add(`run_action_payoff:${targetKind}:multiaccess`);
  } else if (expressedMultiaccess) {
    evidence.add("run_action_payoff:hq:additional_access_capped_by_hand_count");
  }
  if (projectionHasAccessSignal(projection, targetKind, "hq_info")) {
    values.immediateAccessValue += 60;
    evidence.add("run_action_payoff:hq:hq_info");
  }
  if (projectionHasAccessSignal(projection, targetKind, "topdeck_info")) {
    values.immediateAccessValue += 60;
    evidence.add("run_action_payoff:rd:topdeck_info");
  }
  if (projectionHasAccessSignal(projection, targetKind, "free_trash")) {
    values.immediateAccessValue += 70;
    evidence.add(`run_action_payoff:${targetKind}:access_trash`);
  }
  if (projection.structure === "multi_run_sequence") {
    values.futureSetupValue += 35;
    evidence.add(`run_action_payoff:${targetKind}:multi_run_sequence`);
  }
  if (
    (projection.successfulRunRunnerCreditGain ?? 0) > 0 &&
    (projection.accessReplacement !== "optional_runner_gain_credits" ||
      !runnerRunProjectionPreservesNormalAccess(input, projection))
  ) {
    const currentEligibility =
      projection.successfulRunRunnerCreditGainRequiresOpponentCredits !==
        true || input.playerView.opponent.credits > 0;
    if (currentEligibility) {
      values.economyValue +=
        8 * Math.max(0, projection.successfulRunRunnerCreditGain ?? 0);
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain:${projection.successfulRunRunnerCreditGain}`,
      );
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain_currently_eligible:true`,
      );
    } else {
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain_currently_eligible:false`,
      );
    }
  }
  if ((projection.postRunSelfDamage ?? 0) > 0) {
    values.riskPenalty += 120 * projection.postRunSelfDamage!;
    evidence.add(
      `run_action_payoff:${targetKind}:post_run_self_damage:${projection.postRunSelfDamage}`,
    );
  } else if (
    projection.riskSignals.some(
      (signal) =>
        projectionSignalHasToken(signal, "tag") ||
        projectionSignalHasToken(signal, "damage"),
    )
  ) {
    values.riskPenalty += 25;
    evidence.add(`run_action_payoff:${targetKind}:risk_penalty`);
  }
  return finalizeRunPayoff(values, multiaccessAvailable, [...evidence].sort());
}

function projectionHasAccessSignal(
  projection: RunActionProjection,
  targetKind: RunnerRunTargetKind,
  kind: "multiaccess" | "hq_info" | "topdeck_info" | "free_trash",
): boolean {
  const signals = projection.accessPayoffSignals.map((signal) =>
    signal.toLowerCase(),
  );
  if (kind === "multiaccess") {
    return signals.some((signal) => {
      if (!projectionSignalHasToken(signal, "multiaccess")) return false;
      if (
        projectionSignalHasToken(signal, "hq") ||
        projectionSignalHasToken(signal, "hand")
      ) {
        return targetKind === "hq";
      }
      if (
        projectionSignalHasToken(signal, "rnd") ||
        projectionSignalHasToken(signal, "rd") ||
        projectionSignalHasToken(signal, "topdeck")
      ) {
        return targetKind === "rd";
      }
      if (projectionSignalHasToken(signal, "archives"))
        return targetKind === "archives";
      if (projectionSignalHasToken(signal, "remote"))
        return targetKind === "remote";
      return true;
    });
  }
  if (kind === "hq_info") {
    return (
      targetKind === "hq" &&
      signals.some((signal) =>
        projectionSignalHasPhrase(signal, ["hq", "info"]),
      )
    );
  }
  if (kind === "topdeck_info") {
    return (
      targetKind === "rd" &&
      signals.some(
        (signal) =>
          projectionSignalHasToken(signal, "topdeck") ||
          projectionSignalHasPhrase(signal, ["rnd", "topdeck"]),
      )
    );
  }
  return signals.some(
    (signal) =>
      projectionSignalHasPhrase(signal, ["free", "trash"]) ||
      projectionSignalHasPhrase(signal, ["access", "trash"]),
  );
}

function projectionSignalHasToken(signal: string, token: string): boolean {
  const signalTokenSet = new Set(projectionSignalTokens(signal));
  return signalTokenSet.has(token);
}

function projectionSignalHasPhrase(
  signal: string,
  phrase: readonly string[],
): boolean {
  const tokens = projectionSignalTokens(signal);
  return tokens.some(
    (entry, index) =>
      entry === phrase[0] &&
      phrase.every(
        (phraseToken, offset) => tokens[index + offset] === phraseToken,
      ),
  );
}

function projectionSignalTokens(signal: string): string[] {
  return signal
    .toLocaleLowerCase("en-US")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function combineRunPayoffs(
  installedRunPayoff: RunnerInstalledRunPayoff,
  runActionPayoff: RunnerInstalledRunPayoff,
  normalAccessAvailable: boolean,
): RunnerInstalledRunPayoff {
  return finalizeRunPayoff(
    {
      immediateAccessValue: normalAccessAvailable
        ? installedRunPayoff.immediateAccessValue +
          runActionPayoff.immediateAccessValue
        : 0,
      futureSetupValue:
        installedRunPayoff.futureSetupValue + runActionPayoff.futureSetupValue,
      purgeTaxValue:
        installedRunPayoff.purgeTaxValue + runActionPayoff.purgeTaxValue,
      economyValue:
        installedRunPayoff.economyValue + runActionPayoff.economyValue,
      riskPenalty: installedRunPayoff.riskPenalty + runActionPayoff.riskPenalty,
    },
    normalAccessAvailable &&
      (installedRunPayoff.multiaccessAvailable ||
        runActionPayoff.multiaccessAvailable),
    uniqueStrings([
      ...installedRunPayoff.evidence,
      ...runActionPayoff.evidence,
    ]),
  );
}

function emptyRunPayoffValues(): Omit<
  RunnerInstalledRunPayoff,
  "scoreBonus" | "multiaccessAvailable" | "evidence"
> {
  return {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: 0,
    riskPenalty: 0,
  };
}

function finalizeRunPayoff(
  values: Omit<
    RunnerInstalledRunPayoff,
    "scoreBonus" | "multiaccessAvailable" | "evidence"
  >,
  multiaccessAvailable: boolean,
  evidence: string[],
): RunnerInstalledRunPayoff {
  const rawScore =
    values.immediateAccessValue +
    values.futureSetupValue +
    values.purgeTaxValue +
    values.economyValue -
    values.riskPenalty;
  return {
    ...values,
    scoreBonus: Math.max(0, Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore)),
    multiaccessAvailable,
    evidence: uniqueStrings(evidence).sort(),
  };
}

function payloadRecord(action: LegalAction): Record<string, unknown> {
  return (action.payload ?? {}) as Record<string, unknown>;
}

function payloadStringValues(
  action: LegalAction,
  keys: readonly string[],
): string[] {
  const payload = payloadRecord(action);
  return keys.flatMap((key) => {
    const value = payload[key];
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) {
      return value.filter(
        (entry): entry is string => typeof entry === "string",
      );
    }
    if (
      value &&
      typeof value === "object" &&
      typeof (value as { serverId?: unknown }).serverId === "string"
    ) {
      return [(value as { serverId: string }).serverId];
    }
    return [];
  });
}

function payloadStringArray(
  action: LegalAction,
  keys: readonly string[],
): string[] {
  return payloadStringValues(action, keys).map((value) =>
    value.trim().toLowerCase(),
  );
}

function payloadSearchText(action: LegalAction): string {
  const payload = payloadRecord(action);
  return Object.entries(payload)
    .flatMap(([key, value]) => {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        return [`${key}:${value}`];
      }
      if (Array.isArray(value)) {
        return value
          .filter(
            (entry): entry is string | number | boolean =>
              typeof entry === "string" ||
              typeof entry === "number" ||
              typeof entry === "boolean",
          )
          .map((entry) => `${key}:${entry}`);
      }
      return [key];
    })
    .join(" ");
}

function booleanPayloadValue(action: LegalAction, key: string): boolean {
  return payloadRecord(action)[key] === true;
}

function numberPayloadValue(
  action: LegalAction,
  keys: readonly string[],
): number | undefined {
  for (const key of keys) {
    const value = payloadRecord(action)[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) return numeric;
    }
  }
  return undefined;
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => value.length > 0))];
}

function accessPayoffWithInstalledRunPayoff(params: {
  basePayoff: RunnerAccessPayoff;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  installedRunPayoff: RunnerInstalledRunPayoff;
  scoreThreat: boolean;
}): RunnerAccessPayoff {
  if (params.knownAccessState === "known_no_current_payoff") {
    return params.basePayoff;
  }
  if (params.scoreThreat && params.basePayoff === "unknown") {
    return "score_threat";
  }
  if (
    params.basePayoff === "unknown" &&
    params.installedRunPayoff.immediateAccessValue *
      params.accessNoveltyRatio >=
      50
  ) {
    return "access_bonus";
  }
  return params.basePayoff;
}

function payoffForTarget(
  params: EvaluateRunnerRunTargetsParams,
  targetServerId: string,
  targetKind: RunnerRunTargetKind,
  economyPosture: RunnerEconomyPosture,
  hqBudget?: import("./known-central-access-payoff").HqAccessBudget,
): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  fortIceTrashObjective?: RunnerFortIceTrashObjective;
  accessPayoffContestable?: boolean;
  knownAccessDamage?: KnownRemoteAccessPayoff["observedAccessDamage"];
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  hqAccess?: RunnerRunTargetEvaluation["hqAccess"];
  scoreAdjustment: number;
  evidence: string[];
} {
  if (targetKind === "remote") {
    return remotePayoffToRunTarget(
      evaluateKnownRemoteAccessPayoff(
        params.input,
        targetServerId,
        params.beliefState,
        economyPosture,
      ),
    );
  }
  if (
    targetServerId === "hq" ||
    targetServerId === "rd" ||
    targetServerId === "archives"
  ) {
    return centralPayoffToRunTarget(
      evaluateKnownCentralAccessPayoff(
        params.input,
        targetServerId,
        params.beliefState,
        hqBudget,
      ),
    );
  }
  return {
    accessPayoff: "unknown",
    accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
    knownAccessState: "unknown",
    accessNoveltyRatio: 1,
    scoreAdjustment: 0,
    evidence: [`${targetKind}_payoff:unknown`],
  };
}

function replacesAccessWithCreditDenial(
  input: AiDecisionInput,
  projection: RunActionProjection,
): boolean {
  return (
    projection.accessReplacement === "runner_spend_corp_lose_credits" ||
    (projection.accessReplacement === "corp_lose_credits" &&
      (!projection.accessReplacementRequiresCorpCredits ||
        input.playerView.opponent.credits > 0))
  );
}

function accessReplacementPayoffForTarget(
  params: EvaluateRunnerRunTargetsParams,
  projection: InternalRunActionProjection,
  targetServerId: string,
  targetKind: RunnerRunTargetKind,
  economyPosture: RunnerEconomyPosture,
  creditsAfterRun: number,
  creditsAfterAction: number,
): ReturnType<typeof payoffForTarget> | undefined {
  if (
    projection.accessReplacement === "optional_runner_gain_credits" &&
    !runnerRunProjectionPreservesNormalAccess(params.input, projection)
  ) {
    return {
      accessPayoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_payoff",
      accessNoveltyRatio: 0,
      // The exact successful-run income is valued once by runActionPayoff.
      scoreAdjustment: -scoreForPayoff("access_bonus"),
      evidence: [
        "run_access_replacement:optional_runner_gain_credits",
        "run_access_replacement_normal_access:false",
      ],
    };
  }
  if (
    projection.accessReplacement === "trash_rezzed_ice_on_fort_and_tag_runner"
  ) {
    const payload = projection.action.payload;
    const input = params.input;
    const fort = input.playerView.servers.find(
      (server) => server.id === projection.targetServerId,
    );
    const sourceCard = input.playerView.own.gripOrHq.find(
      (card) =>
        card.instanceId === projection.action.source &&
        card.definitionId === projection.sourceCardId,
    );
    const rezzedIceCount = payload?.runnerFortIceTrashRezzedIceCount;
    const tags = payload?.runnerFortIceTrashTagsAdded;
    if (
      !fort ||
      fort.id !== targetServerId ||
      !sourceCard?.definitionId ||
      projection.action.expiresAtStateVersion !==
        input.playerView.stateVersion ||
      payload?.runnerFortIceTrashQuoteSchemaVersion !==
        RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION ||
      payload.runnerFortIceTrashQuoteStateVersion !==
        input.playerView.stateVersion ||
      payload.runnerFortIceTrashServerId !== fort.id ||
      typeof rezzedIceCount !== "number" ||
      rezzedIceCount !== fort.ice.filter((ice) => ice.rezzed === true).length ||
      typeof tags !== "number" ||
      tags !== projection.successfulRunSelfTags
    )
      throw new Error("runner_fort_ice_trash_replacement_quote_invalid");
    // On the known path, compare one future traversal with the extra event
    // spend and the standard cost of clearing the new tags (2 credits and
    // one income click each). Unknown future rezzes give no current credit.
    const oneRunSavings =
      rezzedIceCount > 0
        ? Math.max(0, creditsAfterAction - creditsAfterRun)
        : 0;
    const eventSpend = Math.max(
      0,
      input.playerView.own.credits - creditsAfterAction,
    );
    const cleanupCredits = tags * 2;
    const creditsAfterCleanup = creditsAfterRun - cleanupCredits;
    const netSavings = oneRunSavings - eventSpend - cleanupCredits - tags;
    // The ordinary payoff owner assesses only a follow-up on this same
    // fort. Unseen ICE and root contents stay unresolved; this is not
    // a guarantee of the follow-up access or any Agenda points.
    const hasFollowupAccess =
      targetKind === "archives"
        ? !archivesIsKnownWithoutAgenda(input)
        : fort.root.length > 0 ||
          (targetKind === "rd" && input.playerView.opponent.deckCount > 0) ||
          (targetKind === "hq" && input.playerView.opponent.handCount > 0);
    const followupPayoff =
      hasFollowupAccess &&
      netSavings > 0 &&
      creditsAfterCleanup >= economyPosture.minimumCreditFloor
        ? payoffForTarget(
            {
              ...params,
              input: {
                ...input,
                playerView: {
                  ...input.playerView,
                  own: {
                    ...input.playerView.own,
                    credits: creditsAfterCleanup,
                  },
                  servers: input.playerView.servers.map((server) =>
                    server.id === fort.id
                      ? {
                          ...server,
                          ice: server.ice.filter((ice) => ice.rezzed !== true),
                        }
                      : server,
                  ),
                },
              },
            },
            targetServerId,
            targetKind,
            economyPosture,
          )
        : undefined;
    const usefulFollowup =
      followupPayoff !== undefined &&
      followupPayoff.knownAccessState !== "known_no_current_payoff" &&
      followupPayoff.accessPayoffContestable !== false &&
      followupPayoff.accessPayoff !== "trash_unaffordable";
    return {
      accessPayoff: usefulFollowup ? "access_bonus" : "known_low_value",
      ...(usefulFollowup
        ? {
            fortIceTrashObjective: {
              kind: projection.accessReplacement,
              actionId: projection.actionId,
              sourceCardInstanceId: sourceCard.instanceId,
              serverId: fort.id,
              observedAtStateVersion: input.playerView.stateVersion,
              tagsAdded: tags,
              followupPayoff: followupPayoff.accessPayoff,
            },
          }
        : {}),
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: usefulFollowup
        ? "known_payoff"
        : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: usefulFollowup
        ? Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, netSavings * 8) -
          scoreForPayoff("access_bonus")
        : 0,
      evidence: [
        "run_access_replacement:trash_rezzed_ice_on_fort_and_tag_runner",
        "run_access_replacement_normal_access:false",
        `fort_ice_trash_rezzed_targets:${rezzedIceCount}`,
        `fort_ice_trash_one_run_liquid_savings:${oneRunSavings}`,
        `fort_ice_trash_event_spend:${eventSpend}`,
        `fort_ice_trash_tags:${tags}`,
        `fort_ice_trash_basic_cleanup_credits:${cleanupCredits}`,
        `fort_ice_trash_basic_cleanup_clicks:${tags}`,
        `fort_ice_trash_credits_after_cleanup:${creditsAfterCleanup}`,
        `fort_ice_trash_useful_followup:${usefulFollowup}`,
        ...(followupPayoff
          ? [`fort_ice_trash_followup_payoff:${followupPayoff.accessPayoff}`]
          : []),
      ],
    };
  }
  if (replacesAccessWithCreditDenial(params.input, projection)) {
    // This run never accesses HQ. Its visible upper-bound payload must fit
    // both pools after known path costs; future Corp rez can only reduce it.
    const ownSpend =
      projection.accessReplacement === "runner_spend_corp_lose_credits";
    if (!ownSpend && projection.accessReplacementCreditLoss === undefined) {
      throw new Error("run_access_replacement_credit_loss_missing");
    }
    const denial = Math.max(
      0,
      Math.min(
        params.input.playerView.opponent.credits,
        ownSpend ? creditsAfterRun : projection.accessReplacementCreditLoss!,
      ),
    );
    return {
      accessPayoff: denial > 0 ? "access_bonus" : "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: denial > 0 ? "known_payoff" : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      // Use the same bounded per-credit scale as successful-run economy,
      // rather than assigning every positive payload a full access bonus.
      scoreAdjustment:
        denial > 0
          ? Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, denial * 8) -
            scoreForPayoff("access_bonus") -
            8 *
              Math.max(0, params.input.playerView.own.credits - creditsAfterRun)
          : -640,
      evidence: [
        `central_access_replacement:${projection.accessReplacement}`,
        `central_access_replacement_visible_denial_upper_bound:${denial}`,
        `central_access_replacement_known_general_credit_cost:${Math.max(0, params.input.playerView.own.credits - creditsAfterRun)}`,
        "central_access_replacement_normal_access:false",
      ],
    };
  }
  if (
    projection.accessReplacement !== "private_look_top_rd" ||
    targetServerId !== "rd" ||
    targetKind !== "rd"
  ) {
    return undefined;
  }
  const beliefState =
    params.beliefState ?? reconstructBeliefState(params.input);
  const knownSequence =
    beliefState.runnerOpponentModel?.rndTopFreshness
      ?.knownSequenceDefinitionIds ?? [];
  const requestedLookCount = Math.max(
    1,
    Math.floor(projection.accessReplacementLookCount ?? 1),
  );
  const visibleRdCount = Math.max(
    0,
    Math.floor(params.input.playerView.opponent.deckCount),
  );
  const effectiveLookCount = Math.min(requestedLookCount, visibleRdCount);
  const priorPrivateLookStillCurrent =
    rdPrivateLookHasNoProvenStateInvalidation(params.input);
  const addsNewInformation =
    !priorPrivateLookStillCurrent && knownSequence.length < effectiveLookCount;
  const evidence = [
    "central_target:rd",
    "central_access_replacement:private_look_top_rd",
    `central_access_replacement_look_count:${requestedLookCount}`,
    `central_access_replacement_effective_count:${effectiveLookCount}`,
    `central_access_replacement_known_sequence_count:${knownSequence.length}`,
    `central_access_replacement_prior_private_look_still_current:${priorPrivateLookStillCurrent}`,
    `central_access_replacement_adds_information:${addsNewInformation}`,
  ];
  if (!addsNewInformation) {
    return {
      accessPayoff: "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: -640,
      evidence: [...evidence, "central_access_replacement_redundant:true"],
    };
  }
  return {
    accessPayoff: "access_bonus",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    knownAccessState: "known_payoff",
    accessNoveltyRatio: 1,
    scoreAdjustment: 0,
    evidence: [
      ...evidence,
      "central_access_replacement_information_payoff:true",
    ],
  };
}

function rdPrivateLookHasNoProvenStateInvalidation(
  input: AiDecisionInput,
): boolean {
  const events = aiVisibleEvents(input);
  let latestPrivateLookIndex = -1;
  for (let index = 0; index < events.length; index += 1) {
    if (isRunnerRdPrivateLook(events[index]!)) latestPrivateLookIndex = index;
  }
  if (latestPrivateLookIndex < 0) return false;
  return !events.slice(latestPrivateLookIndex + 1).some(rdTopMayHaveChanged);
}

function aiVisibleEvents(input: AiDecisionInput): PublicGameEvent[] {
  const byId = new Map<MatchEventId, PublicGameEvent>();
  for (const event of [...input.playerView.publicEvents, ...input.eventTail]) {
    const previous = byId.get(event.eventId);
    if (!previous || previous.stateVersionAfter <= event.stateVersionAfter) {
      byId.set(event.eventId, event);
    }
  }
  return [...byId.values()].sort(
    (left, right) =>
      left.stateVersionBefore - right.stateVersionBefore ||
      left.eventId - right.eventId,
  );
}

function isRunnerRdPrivateLook(event: PublicGameEvent): boolean {
  return (
    event.publicPayload.actor === "runner" &&
    event.publicPayload.hiddenZoneAction === "p3_33_private_look" &&
    event.publicPayload.privateLookZone === "rd" &&
    (Array.isArray(event.publicPayload.knownRndDefinitionIds) ||
      typeof event.publicPayload.knownRndTopDefinitionId === "number")
  );
}

function rdTopMayHaveChanged(event: PublicGameEvent): boolean {
  const actionType = String(event.publicPayload.actionType ?? event.type);
  const actor = event.publicPayload.actor;
  if (
    actor === "corp" &&
    (actionType === "draw_card" || actionType === "mandatory_draw")
  ) {
    return true;
  }
  if (
    actionType === "steal_agenda" ||
    actionType === "trash_accessed_card" ||
    actionType === "move_to_removed_from_game" ||
    actionType === "move_to_set_aside" ||
    actionType === "return_from_set_aside"
  ) {
    return event.publicPayload.serverId === "rd";
  }
  return (
    event.publicPayload.hiddenZoneChangesRd === true &&
    typeof event.publicPayload.hiddenZoneAffectedCardCount === "number" &&
    event.publicPayload.hiddenZoneAffectedCardCount > 0 &&
    (event.publicPayload.hiddenZoneContentsChanged === true ||
      event.publicPayload.hiddenZoneOrderChanged === true)
  );
}

function rankedAccessTargetForServer(
  rankedAccessTargets: readonly RankedKnownRemoteAccessCandidate[] | undefined,
  serverId: string,
): RankedKnownRemoteAccessCandidate | undefined {
  return rankedAccessTargets?.find(
    (candidate) => candidate.commitment.serverId === serverId,
  );
}

function accessOutcomeMemoryEvaluationEvidence(
  status: AccessOutcomeMemoryStatus | undefined,
): string[] {
  if (!status) return [];
  return [
    `run_target_access_memory_applies:${status.applies}`,
    `run_target_access_memory_suppresses_plan_bonus:${status.suppressesPlanBonus}`,
    ...(status.invalidationReason
      ? [`run_target_access_memory_invalidation:${status.invalidationReason}`]
      : []),
    ...status.evidence.slice(0, 20),
  ];
}

function rankedAccessTargetEvaluationEvidence(
  candidate: RankedKnownRemoteAccessCandidate | undefined,
): string[] {
  if (!candidate) return [];
  return [
    `run_target_ranked_access_position:${candidate.positionKey}`,
    `run_target_ranked_access_kind:${candidate.targetKind}`,
    `run_target_ranked_access_intent:${candidate.commitment.intendedAccessAction}`,
    `run_target_ranked_access_reason:${candidate.commitment.reason}`,
    `run_target_ranked_access_score:${candidate.rankScore}`,
    ...candidate.rankEvidence.slice(0, 6),
  ];
}

function remotePayoffToRunTarget(payoff: KnownRemoteAccessPayoff): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  accessPayoffContestable: boolean;
  knownAccessDamage?: KnownRemoteAccessPayoff["observedAccessDamage"];
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  scoreAdjustment: number;
  evidence: string[];
} {
  return {
    accessPayoff: payoff.payoff === "changed" ? "unknown" : payoff.payoff,
    accessPayoffContestable: payoff.contestable,
    ...(payoff.observedAccessDamage
      ? { knownAccessDamage: payoff.observedAccessDamage }
      : {}),
    knownAccessState: payoff.knownNoCurrentPayoff
      ? "known_no_current_payoff"
      : payoff.payoff === "changed"
        ? "changed"
        : payoff.payoff === "unknown"
          ? "unknown"
          : "known_payoff",
    accessNoveltyRatio: 1,
    scoreAdjustment: -payoff.penalty,
    evidence: payoff.evidence,
    accessFacts: payoff.accessFacts,
  };
}

function centralPayoffToRunTarget(payoff: KnownCentralAccessPayoff): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  hqAccess?: RunnerRunTargetEvaluation["hqAccess"];
  scoreAdjustment: number;
  evidence: string[];
} {
  return {
    accessPayoff: payoff.payoff,
    knownAccessState: payoff.knownNoCurrentPayoff
      ? "known_no_current_payoff"
      : payoff.payoff === "fresh"
        ? "fresh"
        : payoff.payoff === "unknown"
          ? "unknown"
          : "known_payoff",
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    ...(payoff.hqAccess ? { hqAccess: payoff.hqAccess } : {}),
    scoreAdjustment: (payoff.bonus ?? 0) - payoff.penalty,
    evidence: payoff.evidence,
    accessFacts: payoff.accessFacts,
  };
}

function quoteRunnerPrerunReserve(params: {
  input: AiDecisionInput;
  deckCapabilities: DeckCapabilityProfile | undefined;
  projection: InternalRunActionProjection;
  targetServerId: string;
  accessPayoff: RunnerAccessPayoff;
  scoreThreat: boolean;
  multiaccessAvailable: boolean;
  runnerMatchpointCentralAccess: boolean;
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  unrezzedIceRiskCreditBuffer: number;
  riskyUniversalCoverage: boolean;
  visibleDuringRunRezSupport: boolean;
  runnerGripCount: number;
  projectedKnownDamage: number;
  requiredEncounterHandBuffer: number;
  knownPathHasGuaranteedAccess: boolean;
  scoringRemoteTrashCredits: number;
}): RunnerPrerunReserveQuote {
  const installedBreakers =
    params.deckCapabilities?.runner?.breakerInventory.filter((breaker) =>
      breaker.locations.includes("installed"),
    ) ?? [];
  const stableUniversal = installedBreakers.some(
    (breaker) =>
      breaker.coverage.includes("universal") &&
      breaker.confidence === "high" &&
      breaker.risks.length === 0,
  );
  const riskyUniversal =
    !stableUniversal &&
    (params.riskyUniversalCoverage ||
      installedBreakers.some((breaker) =>
        breaker.coverage.includes("universal"),
      ));
  const typedCoverage =
    installedBreakers.some((breaker) => breaker.coverage.length > 0) ||
    (params.input.playerView.own.rig ?? []).some((card) =>
      (card.subtypes ?? []).some((subtype) =>
        subtype.toLowerCase().includes("icebreaker"),
      ),
    );
  const visibleCoverage = stableUniversal
    ? ("stable_universal" as const)
    : riskyUniversal
      ? ("risky_universal" as const)
      : typedCoverage
        ? ("typed_only" as const)
        : ("none" as const);
  const terminalRemoteContest =
    runnerRunProjectionPreservesNormalAccess(params.input, params.projection) &&
    runnerTargetHasTerminalContestThreat(params.input, params.targetServerId);
  const purpose =
    terminalRemoteContest ||
    params.scoreThreat ||
    params.accessPayoff === "agenda" ||
    params.accessPayoff === "score_threat"
      ? ("contest" as const)
      : params.multiaccessAvailable
        ? ("multiaccess" as const)
        : params.projection.accessReplacement === "private_look_top_rd" ||
            params.accessPayoff === "unknown" ||
            params.accessPayoff === "fresh"
          ? ("information" as const)
          : ("access" as const);
  const corpRezCredits = Math.max(0, params.input.playerView.opponent.credits);
  const riskTolerance =
    purpose === "contest" && terminalRemoteContest
      ? ("terminal_remote_last_chance" as const)
      : params.runnerMatchpointCentralAccess && stableUniversal
        ? ("matchpoint_with_stable_universal_coverage" as const)
        : ("standard" as const);
  const corpRezExposureActive =
    corpRezCredits > 0 || params.visibleDuringRunRezSupport;
  // Cash outside this action's run limit is still owned after the run, but
  // cannot fund the unknown part of this route. Never certify that reserve
  // from the ordinary wallet merely because the known path fits the cap.
  const creditsAvailableAfterKnownPath =
    params.projection.spendLimit === undefined
      ? params.creditsAfterKnownPath
      : Math.min(
          params.creditsAfterKnownPath,
          Math.max(0, params.projection.spendLimit - params.knownPathCost),
        );
  const informationProbeAllowed =
    purpose === "information" &&
    !params.runnerMatchpointCentralAccess &&
    params.knownPathCost <= 1 &&
    creditsAvailableAfterKnownPath >=
      Math.min(1, params.unrezzedIceRiskCreditBuffer);
  // The score threat leaves the card unknown. An open contest can use
  // the ordinary access buffer when a legal draw fits before the same run.
  const scoreThreat = params.accessPayoff === "score_threat";
  const isBasicRun =
    params.projection.action.type === "start_run" &&
    params.projection.action.source === "basic_action";
  const openBasicContestServer =
    scoreThreat && isBasicRun && params.knownPathCost === 0
      ? params.input.playerView.servers.find(
          ({ id, ice }) => id === params.targetServerId && ice.length === 0,
        )
      : undefined;
  const openBasicTerminalContest =
    riskTolerance === "terminal_remote_last_chance" &&
    openBasicContestServer !== undefined;
  const unknownAccessFloor = runnerCriticalUnknownAccessRequiredHandFloor(
    params.input,
    params.targetServerId,
    params.accessPayoff === "agenda" ||
      (scoreThreat && !openBasicTerminalContest),
    params.runnerGripCount,
    params.projectedKnownDamage,
  );
  const requiredUnknownAccessBuffer =
    (!terminalRemoteContest ||
      runnerCanFitHandBufferDrawsBeforeRun(
        params.input,
        params.projection.action,
        unknownAccessFloor - params.runnerGripCount,
      )) &&
    (!scoreThreat ||
      (openBasicTerminalContest &&
        runnerCanFitHandBufferDrawsBeforeRun(
          params.input,
          params.projection.action,
          unknownAccessFloor - params.runnerGripCount,
        )))
      ? unknownAccessFloor
      : 0;
  const observedAccessDamage =
    scoreThreat &&
    riskTolerance === "terminal_remote_last_chance" &&
    isBasicRun &&
    params.knownPathHasGuaranteedAccess &&
    params.projectedKnownDamage === 0
      ? runnerObservedRemoteAccessNetDamage(params.input, params.targetServerId)
      : 0;
  const requiredObservedAccessBuffer =
    observedAccessDamage === params.runnerGripCount + 1 &&
    runnerCanFitHandBufferDrawsBeforeRun(
      params.input,
      params.projection.action,
      1,
    )
      ? observedAccessDamage
      : 0;
  const requiredAdvancedRemoteAccessBuffer =
    riskTolerance === "standard" &&
    params.runnerGripCount === 1 &&
    params.knownPathHasGuaranteedAccess &&
    params.projectedKnownDamage === 0 &&
    openBasicContestServer?.root.length === 1 &&
    openBasicContestServer.root[0]?.known === false &&
    remoteHasScoreThreat(openBasicContestServer) &&
    runnerCanFitHandBufferDrawsBeforeRun(
      params.input,
      params.projection.action,
      1,
    )
      ? 2
      : 0;
  return quoteRunnerRunRiskReserve({
    purpose,
    riskTolerance,
    visibleCoverage,
    knownPathCost: params.knownPathCost,
    creditsAfterKnownPath: creditsAvailableAfterKnownPath,
    unknownIceCount: params.unknownIceCount,
    unknownIcePositions: params.unknownIcePositions,
    corpRezCredits,
    corpRezExposureActive,
    riskCreditBuffer: params.unrezzedIceRiskCreditBuffer,
    scoringRemoteTrashCredits: params.scoringRemoteTrashCredits,
    runnerGripCount: params.runnerGripCount,
    requiredAccessHandBuffer: Math.max(
      params.requiredEncounterHandBuffer,
      requiredUnknownAccessBuffer,
      requiredObservedAccessBuffer,
      requiredAdvancedRemoteAccessBuffer,
    ),
    informationProbeAllowed,
    runnerRig: params.input.playerView.own.rig,
  });
}

function recommendationForRunTarget(params: {
  targetKind: RunnerRunTargetKind;
  accessPayoff: RunnerAccessPayoff;
  accessPayoffContestable?: boolean;
  knownAccessDamageSurvivable?: boolean;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  installedRunPayoff: RunnerInstalledRunPayoff;
  scoreThreat: boolean;
  unproductiveVisibleRunPath: boolean;
  visibleIceHazardPenalty: number;
  futureClicksLost: number;
  visibleIceHazardAvoidanceCost: number;
  creditsAfterAvoidingVisibleIceHazards: number;
  expectedTagsFromVisibleIce: number;
  unavoidableVisibleIceHazardCount: number;
  visibleTraceTagHazardUnavoidable: boolean;
  runnerMatchpointCentralAccess: boolean;
  routeQuote: NonNullable<RunnerRunTargetEvaluation["routeQuote"]>;
  targetFundingNeed: RunnerRunTargetFundingNeed;
  unrezzedIceRiskUnderfunded: boolean;
  prerunReserveQuote: RunnerPrerunReserveQuote;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
  rankedAccessTarget?: RankedKnownRemoteAccessCandidate;
  randomBreakOrDamageRiskAssessment?: RandomBreakOrDamageRiskAssessment;
}): RunnerRunTargetRecommendation {
  if (
    ["unknown_post_rez", "unknown_tag_receipt"].includes(params.pathPassability)
  )
    return "do_not_run_now";
  if (params.knownAccessDamageSurvivable === false) {
    return "draw_for_damage_buffer";
  }
  if (params.pathPassability === "blocked_by_random_break_damage_hand_buffer") {
    return "draw_for_damage_buffer";
  }
  if (params.pathPassability === "blocked_by_visible_damage_hand_buffer") {
    return "draw_for_damage_buffer";
  }
  if (
    randomBreakOrDamageRiskShouldAvoidRun(
      params.randomBreakOrDamageRiskAssessment,
    )
  ) {
    return "do_not_run_now";
  }
  if (
    params.randomBreakOrDamageRiskAssessment &&
    params.randomBreakOrDamageRiskAssessment.payoffOverride === "none" &&
    params.randomBreakOrDamageRiskAssessment.riskSeverity === "medium" &&
    params.knownAccessState === "known_no_current_payoff"
  ) {
    return "do_not_run_now";
  }
  if (
    params.randomBreakOrDamageRiskAssessment &&
    params.randomBreakOrDamageRiskAssessment.payoffOverride === "none" &&
    params.randomBreakOrDamageRiskAssessment.riskSeverity === "medium"
  ) {
    return "setup_first";
  }
  if (params.unproductiveVisibleRunPath) {
    const explicitConditionalAgendaRisk =
      params.routeQuote.reachability === "conditional_access" &&
      (params.accessPayoff === "agenda" ||
        params.accessPayoff === "score_threat" ||
        params.scoreThreat) &&
      !params.routeQuote.effects.some(
        (effect) => effect.canEndGameBeforeAccess,
      );
    if (!explicitConditionalAgendaRisk) return "do_not_run_now";
    return "run_now";
  }
  if (
    params.visibleTraceTagHazardUnavoidable &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat &&
    !params.runnerMatchpointCentralAccess
  ) {
    return "gain_credits_first";
  }
  if (
    params.unavoidableVisibleIceHazardCount > 0 &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat &&
    !params.runnerMatchpointCentralAccess
  ) {
    return params.expectedTagsFromVisibleIce > 0
      ? "gain_credits_first"
      : "setup_first";
  }
  if (params.pathPassability === "blocked_missing_coverage") {
    return "find_breaker_first";
  }
  if (
    params.pathPassability === "blocked_unpayable" ||
    params.pathPassability === "blocked_unbreakable"
  ) {
    return params.pathPassability === "blocked_unbreakable"
      ? "find_breaker_first"
      : "gain_credits_first";
  }
  if (params.prerunReserveQuote.status === "blocked") {
    if (
      params.prerunReserveQuote.handBufferGap > 0 &&
      params.prerunReserveQuote.creditGap === 0
    ) {
      return "draw_for_damage_buffer";
    }
    return "gain_credits_first";
  }
  if (
    params.accessPayoff === "agenda" &&
    params.accessPayoffContestable === false
  ) {
    return "gain_credits_first";
  }
  if (
    params.targetKind === "remote" &&
    params.accessOutcomeMemory?.invalidationReason ===
      "remote_fingerprint_changed"
  ) {
    return "remote_changed_reassess";
  }
  if (
    params.targetKind === "remote" &&
    accessOutcomeMemorySuppressesCurrentPayoff(params)
  ) {
    return "declined_trash_memory_active";
  }
  if (params.knownAccessState === "known_no_current_payoff") {
    if (params.targetKind === "remote") {
      if (
        params.rankedAccessTarget?.commitment.reason ===
          "insufficient_credits" ||
        params.rankedAccessTarget?.commitment.reason === "reserve_would_break"
      ) {
        return "gain_credits_first";
      }
      return params.accessPayoff === "trash_unaffordable"
        ? "gain_credits_first"
        : "known_no_current_payoff";
    }
    return params.accessPayoff === "trash_unaffordable"
      ? "gain_credits_first"
      : "do_not_run_now";
  }
  if (
    params.runnerMatchpointCentralAccess &&
    params.pathPassability === "reachable" &&
    params.routeQuote.fundingGap === 0 &&
    (params.targetFundingNeed.reason === "none" ||
      highValuePayoff(params.accessPayoff) ||
      params.scoreThreat)
  ) {
    return "run_now";
  }
  if (
    params.accessPayoff !== "agenda" &&
    runnerRdRunBurnsRemotePressureReserve(params)
  ) {
    return "gain_credits_first";
  }
  if (
    params.accessPayoff === "score_threat" &&
    params.creditsAfterRun <
      params.economyPosture.creditReservePolicy.contestReserve &&
    !(
      params.economyPosture.creditReservePolicy.remoteScoreThreat ===
        "urgent" &&
      params.creditsAfterRun >= params.economyPosture.minimumCreditFloor
    )
  ) {
    return "gain_credits_first";
  }
  if (
    params.unrezzedIceRiskUnderfunded &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat
  ) {
    return "gain_credits_first";
  }
  if (
    (params.targetFundingNeed.reason === "route_funding_gap" ||
      (params.targetFundingNeed.reason === "post_run_floor_gap" &&
        params.targetFundingNeed.protectedLiquidReserve >
          params.economyPosture.minimumCreditFloor)) &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat
  ) {
    return "gain_credits_first";
  }
  if (
    (params.targetKind === "rd" ||
      (params.targetKind === "hq" &&
        params.targetFundingNeed.reason === "none" &&
        params.creditsAfterRun <
          params.economyPosture.creditReservePolicy.currentCredits)) &&
    params.knownAccessState === "unknown" &&
    params.pathPassability === "reachable" &&
    params.creditsAfterRun >= 0
  ) {
    return "run_now";
  }
  if (highValuePayoff(params.accessPayoff)) return "run_now";
  if (params.targetFundingNeed.reason !== "none") {
    return "gain_credits_first";
  }
  if (
    params.installedRunPayoff.immediateAccessValue *
      params.accessNoveltyRatio >=
      50 &&
    params.pathPassability === "reachable"
  ) {
    return "run_now";
  }
  if (params.scoreThreat) return "run_now";
  if (params.accessPayoff === "unknown") return "run_if_free";
  return "setup_first";
}

function runnerRunTargetFundingNeed(params: {
  routeQuote: NonNullable<RunnerRunTargetEvaluation["routeQuote"]>;
  prerunReserveQuote: NonNullable<
    RunnerRunTargetEvaluation["prerunReserveQuote"]
  >;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  consumeCurrentGoalReserve: boolean;
  boundPostRunReserve?: number;
}): RunnerRunTargetFundingNeed {
  const routeFundingGap = Math.max(0, params.routeQuote.fundingGap ?? 0);
  const liquidCreditsSpent =
    params.creditsAfterRun <
    params.economyPosture.creditReservePolicy.currentCredits;
  const knownPaidPath =
    params.routeQuote.reachability === "guaranteed_access" &&
    params.routeQuote.fundingGap === 0 &&
    params.routeQuote.unknownIceCount === 0 &&
    params.routeQuote.effects.length === 0 &&
    (params.routeQuote.conditionalRiskReasons?.length ?? 0) === 0;
  const baseProtectedLiquidReserve =
    params.boundPostRunReserve ??
    (params.consumeCurrentGoalReserve ||
    !liquidCreditsSpent ||
    params.economyPosture.creditReservePolicy.phase === "opening"
      ? params.economyPosture.minimumCreditFloor
      : knownPaidPath
        ? Math.max(
            params.economyPosture.minimumCreditFloor,
            params.economyPosture.creditReservePolicy.emergencyReserve,
          )
        : params.economyPosture.desiredCreditReserve);
  const protectedLiquidReserve = Math.max(
    baseProtectedLiquidReserve,
    params.prerunReserveQuote.requiredCredits,
  );
  const postRunFloorGap = Math.max(
    0,
    protectedLiquidReserve - params.creditsAfterRun,
  );
  return {
    reason:
      routeFundingGap > 0
        ? "route_funding_gap"
        : postRunFloorGap > 0
          ? "post_run_floor_gap"
          : "none",
    routeFundingGap,
    postRunFloorGap,
    protectedLiquidReserve,
  };
}

function scoreRunTargetEvaluation(params: {
  targetKind: RunnerRunTargetKind;
  accessPayoff: RunnerAccessPayoff;
  guaranteedRemoteBypassAccess: boolean;
  knownAccessState: RunnerKnownAccessState;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  scoreThreat: boolean;
  recommendation: RunnerRunTargetRecommendation;
  multiaccessAvailable: boolean;
  installedRunPayoffScore: number;
  installedImmediateAccessValue: number;
  accessNoveltyRatio: number;
  accessPayoffScoreAdjustment: number;
  creditDenialReplacesAccess: boolean;
  visibleIceHazardPenalty: number;
  futureClicksLost: number;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
  randomBreakOrDamageRiskAssessment?: RandomBreakOrDamageRiskAssessment;
}): number {
  // Use the fresh-access value for a certified first look at the Remote.
  // The root contents and the card's opportunity cost are evaluated separately.
  const payoffScore = scoreForPayoff(
    params.guaranteedRemoteBypassAccess ? "fresh" : params.accessPayoff,
  );
  const pathPenalty =
    params.pathPassability === "reachable"
      ? 0
      : params.pathPassability === "blocked_by_random_break_damage_hand_buffer"
        ? -1200
        : params.pathPassability === "blocked_by_visible_damage_hand_buffer"
          ? -1200
          : -420;
  const reservePenalty =
    params.creditsAfterRun < params.economyPosture.minimumCreditFloor
      ? -160
      : runnerRdRunBurnsRemotePressureReserve(params) &&
          params.accessPayoff !== "agenda"
        ? -480
        : 0;
  const accessNoveltyRatio = Math.max(
    0,
    Math.min(1, params.accessNoveltyRatio),
  );
  const multiaccessBonus = params.multiaccessAvailable
    ? 80 * accessNoveltyRatio
    : 0;
  const redundantInstalledAccessValue =
    params.installedImmediateAccessValue * (1 - accessNoveltyRatio);
  const installedRunPayoffBonus = Math.max(
    0,
    params.installedRunPayoffScore - redundantInstalledAccessValue,
  );
  const scoreThreatBonus = params.scoreThreat ? 180 : 0;
  const visibleIceHazardPenalty = -Math.max(0, params.visibleIceHazardPenalty);
  const futureClickPenalty = -Math.max(0, params.futureClicksLost) * 80;
  const randomBreakOrDamageRiskPenalty = randomBreakOrDamageRiskScorePenalty(
    params.randomBreakOrDamageRiskAssessment,
  );
  const accessOutcomeMemoryPenalty =
    params.targetKind === "remote" &&
    accessOutcomeMemorySuppressesCurrentPayoff(params)
      ? -360
      : 0;
  const payoffValue =
    payoffScore +
    pathPenalty +
    reservePenalty +
    multiaccessBonus +
    installedRunPayoffBonus +
    scoreThreatBonus +
    params.accessPayoffScoreAdjustment +
    visibleIceHazardPenalty +
    futureClickPenalty +
    randomBreakOrDamageRiskPenalty +
    accessOutcomeMemoryPenalty;
  // Readiness cannot turn a losing credit exchange into a profitable access.
  // Preserve the existing readiness preference once the replacement's actual
  // payoff covers its known general-credit expenditure on the same scale.
  const recommendationScore =
    params.creditDenialReplacesAccess && payoffValue <= 0
      ? 0
      : recommendationRank(params.recommendation) * 20;
  return payoffValue + recommendationScore;
}

function accessOutcomeMemorySuppressesCurrentPayoff(params: {
  accessPayoff: RunnerAccessPayoff;
  knownAccessState: RunnerKnownAccessState;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
}): boolean {
  return (
    params.accessOutcomeMemory?.applies === true &&
    params.accessOutcomeMemory.suppressesPlanBonus &&
    (params.accessOutcomeMemory.suppressUntilInvalidated === true ||
      !(
        params.knownAccessState === "known_payoff" &&
        highValuePayoff(params.accessPayoff)
      ))
  );
}

function runnerRdRunBurnsRemotePressureReserve(params: {
  targetKind: RunnerRunTargetKind;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
}): boolean {
  const policy = params.economyPosture.creditReservePolicy;
  if (
    params.targetKind !== "rd" ||
    params.pathPassability !== "reachable" ||
    params.creditsAfterRun >= policy.currentCredits ||
    policy.remotePressureReserveActive !== true ||
    policy.remoteScoreThreat === "none" ||
    policy.remoteScoreThreat === "possible" ||
    policy.reserveOverrides.includes("terminal_central_pressure")
  ) {
    return false;
  }
  return (
    policy.liquidCredits < (policy.pressureRunwayTarget ?? 0) ||
    params.creditsAfterRun < (policy.remotePressureReserve ?? 0)
  );
}

function recommendationRank(
  recommendation: RunnerRunTargetRecommendation,
): number {
  switch (recommendation) {
    case "run_now":
      return 6;
    case "run_if_free":
      return 5;
    case "setup_first":
      return 4;
    case "draw_for_damage_buffer":
      return 3;
    case "gain_credits_first":
      return 3;
    case "find_breaker_first":
      return 2;
    case "remote_changed_reassess":
      return 2;
    case "declined_trash_memory_active":
      return 1;
    case "known_no_current_payoff":
      return 1;
    case "do_not_run_now":
      return 1;
  }
}

function pathPassabilityFor(
  path: ReturnType<typeof assessKnownRezzedIcePath>,
): RunnerPathPassability {
  if (!path.blocked) return "reachable";
  if (path.knownPathBlockedByHardUnbrokenEffect) {
    return path.unpayableReason === "ice_unbreakable"
      ? "blocked_unbreakable"
      : "blocked_unpayable";
  }
  if (path.knownPathBlockedByMissingCoverage) return "blocked_missing_coverage";
  if (path.unpayableReason === "ice_unbreakable") return "blocked_unbreakable";
  return "blocked_unpayable";
}

function runnerRunTargetPathIsUnproductive(
  path: ReturnType<typeof assessKnownRezzedIcePath>,
): boolean {
  return (
    path.blocked &&
    path.canReachAccess === false &&
    path.knownPathBlockedByHardUnbrokenEffect === true
  );
}

function stealOrTrashAffordableFor(
  payoff: RunnerAccessPayoff,
  contestable?: boolean,
): boolean | "unknown" {
  if (payoff === "agenda") return contestable ?? true;
  if (payoff === "trash_affordable") return true;
  if (payoff === "trash_unaffordable") return false;
  return "unknown";
}

function highValuePayoff(payoff: RunnerAccessPayoff): boolean {
  return (
    payoff === "agenda" ||
    payoff === "trash_affordable" ||
    payoff === "fresh" ||
    payoff === "access_bonus" ||
    payoff === "score_threat"
  );
}

function installedRunPayoffForTarget(
  input: AiDecisionInput,
  targetKind: RunnerRunTargetKind,
  creditsAfterKnownPath: number,
  hasPassedIceOnSuccess: boolean,
  receiptCreditPayoff = 0,
): RunnerInstalledRunPayoff {
  const values = {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: receiptCreditPayoff * 8,
    riskPenalty: 0,
  };
  let multiaccessAvailable = false;
  const evidence = new Set<string>(
    receiptCreditPayoff > 0
      ? [`run_tag_credit_receipt_net:${receiptCreditPayoff}`]
      : [],
  );
  for (const card of input.playerView.own.rig ?? []) {
    if (card.known === false) continue;
    if (!card.definitionId) continue;
    const abilities = planningCardByDefinitionId(card.definitionId)?.engine
      .abilities;
    // A card whose only mechanics start their own activated runs grants no
    // passive payoff to this different route. Its own effect is evaluated
    // through that exact LegalAction's run projection instead.
    if (
      abilities &&
      abilities.length > 0 &&
      abilities.every(
        (ability) =>
          ability.kind === "activated" &&
          ability.effects.length > 0 &&
          ability.effects.every((effect) => effect.kind === "make_run"),
      )
    ) {
      continue;
    }
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    const virusTrigger = planningCardByDefinitionId(card.definitionId)?.engine
      .virusCounter?.addOnSuccessfulRun;
    const contribution = hint
      ? installedRunPayoffContributionForHint(
          hint,
          targetKind,
          creditsAfterKnownPath,
          virusTrigger === undefined ||
            successfulRunVirusTriggerMatches(virusTrigger, {
              targetKind,
              hasPassedIce: hasPassedIceOnSuccess,
            }),
        )
      : undefined;
    if (!contribution) continue;
    values.immediateAccessValue += contribution.immediateAccessValue;
    values.futureSetupValue += contribution.futureSetupValue;
    values.purgeTaxValue += contribution.purgeTaxValue;
    values.economyValue += contribution.economyValue;
    values.riskPenalty += contribution.riskPenalty;
    multiaccessAvailable ||= contribution.multiaccessAvailable;
    for (const fact of contribution.evidence) evidence.add(fact);
  }
  const rawScore =
    values.immediateAccessValue +
    values.futureSetupValue +
    values.purgeTaxValue +
    values.economyValue -
    values.riskPenalty;
  const scoreBonus = Math.max(
    0,
    Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore),
  );
  return {
    ...values,
    scoreBonus,
    multiaccessAvailable,
    evidence: [...evidence].sort(),
  };
}

function installedRunPayoffContributionForHint(
  hint: AiCardHint,
  targetKind: RunnerRunTargetKind,
  creditsAfterKnownPath: number,
  canonicalCounterTriggerMatches: boolean,
): RunnerInstalledRunPayoff {
  const effects = hint.effects ?? [];
  const contribution: RunnerInstalledRunPayoff = {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: 0,
    riskPenalty: 0,
    scoreBonus: 0,
    multiaccessAvailable: false,
    evidence: [],
  };
  const successfulRunTriggerMatches = effects.some(
    (effect) =>
      canonicalCounterTriggerMatches &&
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "successful_run" &&
      effectScopeMatchesTarget(effect.scope, targetKind),
  );
  for (const effect of effects) {
    const target = effectTarget(effect);
    if (
      effect.kind === "multiaccess" &&
      effectScopeMatchesTarget(effect.scope, targetKind)
    ) {
      const activationCreditCost = minimumMultiaccessActivationCreditCost(
        hint,
        targetKind,
      );
      if (activationCreditCost <= creditsAfterKnownPath) {
        contribution.multiaccessAvailable = true;
        contribution.immediateAccessValue += 90;
        contribution.evidence.push(
          `installed_run_payoff:${targetKind}:multiaccess`,
          `installed_run_payoff:${targetKind}:multiaccess_activation_credit_cost:${activationCreditCost}`,
        );
      } else {
        contribution.futureSetupValue += 25;
        contribution.evidence.push(
          `installed_run_payoff:${targetKind}:multiaccess_unfunded`,
          `installed_run_payoff:${targetKind}:multiaccess_activation_credit_cost:${activationCreditCost}`,
        );
      }
      continue;
    }
    if (
      effect.kind === "hq_info" &&
      targetKind === "hq" &&
      effect.timing === "on_access"
    ) {
      contribution.immediateAccessValue += 60;
      contribution.evidence.push("installed_run_payoff:hq:hq_info");
      continue;
    }
    if (
      effect.kind === "topdeck_info" &&
      targetKind === "rd" &&
      (effect.timing === "on_access" || effect.timing === "successful_run")
    ) {
      contribution.immediateAccessValue += 60;
      contribution.evidence.push("installed_run_payoff:rd:topdeck_info");
      continue;
    }
    if (
      effect.kind === "access_replacement" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      (effect.timing === "on_access" || effect.timing === "successful_run")
    ) {
      contribution.immediateAccessValue += 45;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:access_replacement`,
      );
      continue;
    }
    if (
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "on_access" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      (target === "free_trash" ||
        target === "trash_untrashable" ||
        target === "access_trash_pressure")
    ) {
      contribution.immediateAccessValue += 70;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:access_trash`,
      );
      continue;
    }
    if (
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "successful_run" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      canonicalCounterTriggerMatches
    ) {
      contribution.futureSetupValue += 24;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:successful_run_counter`,
      );
      continue;
    }
    if (
      effect.kind === "topdeck_info" &&
      targetKind === "rd" &&
      effect.timing === "start_of_turn"
    ) {
      contribution.futureSetupValue += 35;
      contribution.evidence.push("installed_run_payoff:rd:future_topdeck_info");
      continue;
    }
    if (
      effect.kind === "hq_info" &&
      targetKind === "hq" &&
      effect.timing === "start_of_turn"
    ) {
      contribution.futureSetupValue += 35;
      contribution.evidence.push("installed_run_payoff:hq:future_hq_info");
      continue;
    }
    if (
      effect.kind === "remote_tax" &&
      effectScopeMatchesTarget(effect.scope, targetKind)
    ) {
      contribution.futureSetupValue += conditionalCorpTaxSetupValue(targetKind);
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:remote_tax`,
      );
      continue;
    }
    if (
      effect.kind === "global_modifier" &&
      effect.timing === "successful_run" &&
      effect.scope === "ice"
    ) {
      contribution.futureSetupValue += 24;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:break_cost_support`,
      );
      continue;
    }
    if (
      effect.kind === "recurring_economy" &&
      (effectScopeMatchesTarget(effect.scope, targetKind) ||
        successfulRunTriggerMatches)
    ) {
      contribution.economyValue += 28;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:economy_value`,
      );
      continue;
    }
    if (
      effect.kind === "delayed_penalty" &&
      target === "virus_purge" &&
      successfulRunTriggerMatches
    ) {
      contribution.purgeTaxValue += 10;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:purge_tax`,
      );
      continue;
    }
    if (
      effect.kind === "run_tax" &&
      effect.scope === "runner" &&
      (effect.timing === "action" || effect.timing === "successful_run")
    ) {
      contribution.riskPenalty += 25;
      contribution.evidence.push(`installed_run_payoff:${targetKind}:risk_tax`);
    }
  }
  const rawScore =
    contribution.immediateAccessValue +
    contribution.futureSetupValue +
    contribution.purgeTaxValue +
    contribution.economyValue -
    contribution.riskPenalty;
  return {
    ...contribution,
    scoreBonus: Math.max(0, Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore)),
  };
}

function minimumMultiaccessActivationCreditCost(
  hint: AiCardHint,
  targetKind: RunnerRunTargetKind,
): number {
  const matchingCosts = (hint.actionCapabilitySemantics ?? []).flatMap(
    (capability) =>
      capability.effects?.some(
        (effect) =>
          effect.kind === "multiaccess" &&
          effectScopeMatchesTarget(effect.scope, targetKind),
      )
        ? [Math.max(0, capability.costProfile?.credits ?? 0)]
        : [],
  );
  return matchingCosts.length === 0 ? 0 : Math.min(...matchingCosts);
}

function effectScopeMatchesTarget(
  scope: string | undefined,
  targetKind: RunnerRunTargetKind,
): boolean {
  if (!scope) return false;
  if (targetKind === "rd" && scope === "rnd") return true;
  if (
    scope === "central" &&
    (targetKind === "hq" || targetKind === "rd" || targetKind === "archives")
  )
    return true;
  if (scope === targetKind) return true;
  if (scope === "server") return true;
  if (targetKind === "remote" && scope === "remote") return true;
  return false;
}

function effectTarget(
  effect: NonNullable<AiCardHint["effects"]>[number],
): string | undefined {
  const target = (effect as Record<string, unknown>).target;
  return typeof target === "string" ? target : undefined;
}

function runnerContestReserve(params: {
  phase: RunnerCreditReservePhase;
  remoteScoreThreat: RunnerRemoteScoreThreat;
  canContestIfFunded: boolean;
}): number {
  if (params.remoteScoreThreat === "none") return 0;
  if (!params.canContestIfFunded) return 0;
  if (params.remoteScoreThreat === "urgent") return 8;
  if (params.remoteScoreThreat === "visible") return 6;
  if (params.phase === "late_contest") return 6;
  return params.canContestIfFunded ? 5 : 4;
}

function runnerEmergencyReserve(input: AiDecisionInput): number {
  return input.playerView.own.tags > 0 ? 3 : 0;
}

function remoteHasScoreThreat(
  server: AiDecisionInput["playerView"]["servers"][number] | undefined,
): boolean {
  if (!isRemoteServerId(server?.id)) return false;
  return server.root.some(
    (card) =>
      card.type === "agenda" ||
      (card.known === false && (card.advancementCounters ?? 0) > 0),
  );
}

function targetKindForServerId(
  serverId: string,
): RunnerRunTargetKind | undefined {
  if (serverId === "hq") return "hq";
  if (serverId === "rd") return "rd";
  if (serverId === "archives") return "archives";
  if (isRemoteServerId(serverId)) return "remote";
  return undefined;
}

function actionServerId(action: LegalAction): string | undefined {
  const value = action.payload?.serverId;
  return typeof value === "string" ? value : undefined;
}

function isBankPayoutAction(action: LegalAction): boolean {
  return (
    (action.type === "trigger_ability" ||
      action.type === "activated_card_ability") &&
    action.payload?.cardImplementationTakesHostedCredits === true
  );
}

function conditionalCorpTaxSetupValue(targetKind: RunnerRunTargetKind) {
  return targetKind === "remote" ? 45 : 24;
}
