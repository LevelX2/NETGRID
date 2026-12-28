import { currentRunnerHeapPlaySource } from "../../actions/runner-heap-play-source";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import {
  validRunnerFundingNeedContract,
  type RunnerFundingNeedSignal,
} from "../../plans/runner-funding-contracts";
import { runnerStrategicExchangeRequiresBoundParent } from "../../runtime/runner-strategic-exchange";

/** A finite reserve has already assessed its exact income head. Equal or lower
 * income at the same costs cannot reopen that comparison as acute development. */
export function runnerReserveIncomeAlternativeDispositions({
  input,
  candidates,
  fundingNeeds,
  independentlyOwnedActionIds,
}: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  fundingNeeds: readonly RunnerFundingNeedSignal[];
  independentlyOwnedActionIds: ReadonlySet<string>;
}): PlanActionDisposition[] {
  const reserveHeads = new Set(
    fundingNeeds.flatMap((need) =>
      need.kind === "portfolio_reserve" &&
      need.currentCreditsAtRevalidation === input.playerView.own.credits &&
      validRunnerFundingNeedContract(need, input.playerView.stateVersion)
        ? need.routeActionIds
        : [],
    ),
  );
  if (reserveHeads.size === 0) return [];
  const incomes = currentIncomeOptions(input, candidates);
  const bound = incomes.filter(({ candidate }) =>
    reserveHeads.has(candidate.actionId),
  );
  return incomes.flatMap(({ candidate, outcome }) => {
    if (
      reserveHeads.has(candidate.actionId) ||
      independentlyOwnedActionIds.has(candidate.actionId)
    )
      return [];
    const selected = bound.find(
      ({ outcome: selectedOutcome }) =>
        selectedOutcome.fromHeap === outcome.fromHeap &&
        selectedOutcome.clickCost === outcome.clickCost &&
        selectedOutcome.creditCost === outcome.creditCost &&
        selectedOutcome.netLiquidCreditGain >= outcome.netLiquidCreditGain,
    );
    return selected
      ? [
          {
            actionId: candidate.actionId,
            ownerModuleId: "runner.economy" as const,
            disposition: "explicitly_nonproductive" as const,
            evidenceCode: `runner_income_alternative_covered_by_reserve_head:${selected.candidate.actionId}`,
          },
        ]
      : [];
  });
}

const incomeOptions = Symbol("current pure income");

function currentIncomeOptions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  const index = decisionDerivedValue(
    input,
    incomeOptions,
    () =>
      new WeakMap<typeof candidates, ReturnType<typeof collectPureIncome>>(),
  );
  let options = index.get(candidates);
  if (!options) {
    options = collectPureIncome(input, candidates);
    index.set(candidates, options);
  }
  return options;
}

function collectPureIncome(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  return candidates.flatMap((candidate) => {
    if (candidate.actionType !== "play_event") return [];
    const outcome = currentPureIncome(input, candidate);
    return outcome ? [{ candidate, outcome }] : [];
  });
}

function currentPureIncome(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
):
  | {
      fromHeap: boolean;
      clickCost: number;
      creditCost: number;
      netLiquidCreditGain: number;
    }
  | undefined {
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (
    action?.type !== "play_event" ||
    action.source !== candidate.sourceCardInstanceId
  )
    return;
  const top = currentRunnerHeapPlaySource(input, action);
  const fromHeap =
    top !== undefined && top.definitionId === candidate.sourceDefinitionId;
  const projection = candidate.economyProjection;
  if (
    candidate.actorSide !== "runner" ||
    candidate.stateVersion !== input.playerView.stateVersion ||
    candidate.sourceDefinitionId === undefined ||
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length !== 0 ||
    runnerStrategicExchangeRequiresBoundParent(candidate) ||
    !runnerFundingRouteCandidateIsMaterializable(candidate) ||
    !projection ||
    projection.source !== "legal_action_payload" ||
    projection.confidence !== "high" ||
    projection.cardsDrawn !== 0 ||
    projection.cardsConsumed !== (fromHeap ? 0 : 1) ||
    projection.netHandDelta !== (fromHeap ? 0 : -1) ||
    projection.clickCost !== candidate.costProfile.clickCost ||
    projection.creditCost !== (candidate.costProfile.creditCost ?? 0)
  )
    return;
  if (
    !fromHeap &&
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.instanceId === action.source &&
        card.definitionId === candidate.sourceDefinitionId &&
        card.controller === "runner",
    )
  )
    return;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId);
  const abilities = card?.engine.abilities;
  if (
    card?.cardType !== "event" ||
    abilities?.length !== 1 ||
    abilities[0]?.kind !== "on_play" ||
    abilities[0].effects.length === 0 ||
    !abilities[0].effects.every(
      (effect) =>
        (effect.kind === "gain_credits" && effect.recipient === "controller") ||
        (effect.kind === "gain_runner_credits_per_last_corp_score" &&
          effect.visibility === "public"),
    )
  )
    return;
  return {
    fromHeap,
    clickCost: projection.clickCost,
    creditCost: projection.creditCost,
    netLiquidCreditGain: projection.netLiquidCreditGain!,
  };
}
