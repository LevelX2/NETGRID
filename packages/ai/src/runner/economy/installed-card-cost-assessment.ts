import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentRunnerInstalledCardCostQuote } from "../../actions/runner-installed-card-cost-quote";
import { currentRunnerDrawTaxQuote } from "../../actions/runner-draw-tax-quote";
import { installedMemorySurplusQuote } from "./installed-memory-surplus";

/** Economy owns the exchange. No new chooser: each candidate already binds
 * one legal target. Accept only proven spare capacity or exhausted finite stock. */
export function runnerInstalledCardCostExclusion(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): string | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action) return undefined;
  const quote = currentRunnerInstalledCardCostQuote(input, action);
  if (!quote) return undefined;
  if (!quote.complete) return "runner_liquidation_cost_unresolved";
  const card = input.playerView.own.rig?.find(
    (c) => c.instanceId === quote.targetCardInstanceId,
  );
  if (!card || !installedMemorySurplusQuote(input, card, quote.after))
    return "runner_liquidation_retains_useful_hardware";
  const survivors = quote.before.own.rig?.filter(
    (c) => c.instanceId !== card.instanceId,
  );
  // Only the quoted payment, selected hardware and certified spare MU may
  // change. Preserve every other derived receiver, including prevention/link.
  const expectedOwn = {
    ...quote.before.own,
    rig: survivors,
    credits: quote.after.own.credits,
    memoryLimit: quote.after.own.memoryLimit,
  };
  if (
    JSON.stringify(expectedOwn) !== JSON.stringify(quote.after.own) ||
    JSON.stringify(quote.before.servers) !==
      JSON.stringify(quote.after.servers) ||
    quote.before.corpCredits !== quote.after.corpCredits ||
    quote.after.own.memoryUsed! > quote.after.own.memoryLimit!
  )
    return "runner_liquidation_changes_dependent_board";
  const draw = currentRunnerDrawTaxQuote(input, action);
  if (!draw?.complete || draw.projectedTagsAdded > 0)
    return "runner_liquidation_resource_outcome_unresolved";
  return undefined;
}

export function runnerInstalledCardLiquidationCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  return Boolean(
    action?.runnerInstalledCardCostQuote?.complete &&
    !runnerInstalledCardCostExclusion(input, candidate) &&
    candidate.economyProjection?.reliability === "guaranteed" &&
    candidate.economyProjection.kind === "immediate_liquid" &&
    candidate.economyProjection.creditRestriction === "general" &&
    (candidate.economyProjection.netLiquidCreditGain ?? 0) > 0,
  );
}
