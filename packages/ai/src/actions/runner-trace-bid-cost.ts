import type { AiDecisionInput } from "@netgrid/shared";
import { sanitizeRunnerTraceSupportQuote } from "./runner-trace-support-quote";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

/** Ordinary-credit demand after the Engine's current restricted Link pool.
 * Offered bid ceilings may include a spending cap or optional bank support;
 * neither is a measurement of that pool. Source allocation remains Engine-owned. */
export function runnerTraceBidOrdinaryCreditDemand(
  input: AiDecisionInput,
  amount: number,
): number {
  const quote = input.playerView.own.runnerTraceSupportQuote;
  if (
    input.side !== "runner" ||
    !input.playerView.trace ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    !quote
  )
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition:
        "A Runner Trace bid requires its current Engine-quoted restricted Link pool; a bid ceiling is not a payment-source quote.",
    });
  const current = sanitizeRunnerTraceSupportQuote(quote);
  return Math.max(0, amount - current.traceCreditPool);
}
