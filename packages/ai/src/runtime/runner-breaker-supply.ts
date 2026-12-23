import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  breakerAcceptsCreditSource,
  breakerCreditUsesAllow,
  eligibleStealthPaymentSources,
  runnerBreakerRequiresStealthCredits,
} from "../run-analysis/stealth-credit-payment";
import { visibleRunnerRunPathCreditBudgetForRig } from "../run-analysis/visible-run-credit-budget";
import type { RunnerRunTargetEvaluation } from "../run-analysis/runner-run-target-types";
import { runnerRestrictedRunCreditProfile } from "./runner-canonical-card-facts";

/** A proposed external source must be reusable and transferable. Self and
 * host bindings of live pools are resolved by the run budget below. */
export function runnerSourceSupportsBreaker(
  sourceId: number | undefined,
  breaker: Pick<VisibleCard, "definitionId" | "subtypes" | "maintenance">,
): boolean {
  const supply = runnerRestrictedRunCreditProfile(sourceId);
  return (
    !breaker.maintenance &&
    supply !== undefined &&
    breakerAcceptsCreditSource(sourceId, breaker.definitionId) &&
    breakerCreditUsesAllow(supply.uses, breaker.subtypes ?? [])
  );
}

function minimumStealthPayment(card: VisibleCard): number | undefined {
  if (
    !card.known ||
    card.maintenance ||
    !card.definitionId ||
    !runnerBreakerRequiresStealthCredits(card.definitionId)
  )
    return undefined;
  const engine = planningCardByDefinitionId(card.definitionId)!.engine;
  const utility = engine.runnerUtilityLongtail;
  if (utility?.kind === "strength_bound_stealth_bypass")
    return utility.passCost;
  // A pump alone does not make the card's main ability credit-dependent.
  const costs = (engine.icebreakerAbilities ?? []).flatMap((a) =>
    a.kind === "break_subroutine" && a.cost.kind === "credit"
      ? [a.cost.amount]
      : [],
  );
  return costs.length ? Math.min(...costs) : undefined;
}

/** Missing the minimum payment, even before pumping. Never treats credits
 * as a promise to get through any particular ICE. */
export function runnerUnfundedStealthConsumers(
  input: AiDecisionInput,
  includeGrip = false,
): VisibleCard[] {
  const own = input.playerView.own;
  const rig = (own.rig ?? []).filter((c) => c.known && !c.maintenance);
  const candidates = includeGrip ? [...rig, ...own.gripOrHq] : rig;
  const consumers = candidates.flatMap((card) => {
    const minimum = minimumStealthPayment(card);
    if (!minimum || minimum <= 0) return [];
    if (
      !rig.includes(card) &&
      card.definitionId &&
      planningCardByDefinitionId(card.definitionId)?.engine
        .restrictedHostedCreditSource?.requireSelfBreakerForIcebreakerUse
    )
      return [];
    return [{ card, minimum }];
  });
  if (!consumers.length) return [];
  const budget = visibleRunnerRunPathCreditBudgetForRig(rig, {
    creditPoolHorizon: "next_runner_turn",
  });
  return consumers.flatMap(({ card, minimum }) => {
    const eligible = eligibleStealthPaymentSources(
      budget,
      card.instanceId,
      card.subtypes ?? [],
    );
    const amount = eligible.reduce(
      (sum, id) => sum + budget.stealthCreditsBySourceId[id]!,
      0,
    );
    return amount < minimum ? [card] : [];
  });
}

/** A missing payment is worth a setup action only where some defended
 * route still lacks a reachable, funded alternative. */
export function runnerHasUnresolvedIceRoute(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
): boolean {
  return input.playerView.servers.some(
    (server) =>
      server.ice.length > 0 &&
      !targets.some(
        (t) =>
          t.targetServerId === server.id &&
          t.pathPassability === "reachable" &&
          t.creditsAfterRun >= 0,
      ),
  );
}

export function runnerConsumersMissingHandSupply(
  input: AiDecisionInput,
  includeGrip: boolean,
) {
  return runnerUnfundedStealthConsumers(input, includeGrip).filter(
    (consumer) =>
      !input.playerView.own.gripOrHq.some(
        (card) =>
          card.known &&
          runnerSourceSupportsBreaker(card.definitionId, consumer),
      ),
  );
}

export function runnerLastSupplyForUnfundedConsumer(
  input: AiDecisionInput,
  source: VisibleCard,
): boolean {
  if (!runnerRestrictedRunCreditProfile(source.definitionId)) return false;
  return runnerUnfundedStealthConsumers(input, true).some(
    (consumer) =>
      runnerSourceSupportsBreaker(source.definitionId, consumer) &&
      !input.playerView.own.gripOrHq.some(
        (other) =>
          other.known &&
          other.instanceId !== source.instanceId &&
          runnerSourceSupportsBreaker(other.definitionId, consumer),
      ),
  );
}
