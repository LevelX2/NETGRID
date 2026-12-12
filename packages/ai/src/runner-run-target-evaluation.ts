import type { AiDecisionInput } from "@netgrid/shared";
import type { DeckCapabilityProfile } from "./deck-capabilities";
import type { ActionSemanticCandidate } from "./action-semantic-candidate";
import type {
  RunnerRunTargetEvaluation,
  RunnerEconomyPosture,
  EvaluateRunnerRunTargetsParams,
} from "./run-analysis/runner-run-target-types";
import {
  projectInternalRunnerRunActions,
  type InternalRunActionProjection,
} from "./actions/run-action-projection";
import { evaluateRunnerRunTarget } from "./run-target/path";
import { buildRunnerEconomyPosture } from "./runner-economy-posture";
import { reconstructBeliefState } from "./belief-state";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  runnerCanFitHandBufferDrawsBeforeRun,
  compareRunnerRunTargets,
} from "./run-target/assessment";
import { compareRunnerCentralAccessRoutes } from "./run-analysis/runner-central-access-comparison";

export * from "./run-analysis/runner-run-target-types";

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

export { projectRunnerRunActions } from "./actions/run-action-projection";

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
