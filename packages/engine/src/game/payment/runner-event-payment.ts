import type { GameState, LegalAction } from "@netgrid/shared";
import { spendRestrictedHostedCredits } from "../run/run-duration-payment";
import { spendCredits } from "../state/economy-mutation";

/** Ordinary event payment, shared by live execution and ordered resource quotes. */
export function payRunnerEventCredits(
  state: GameState,
  amount: number,
  action?: LegalAction,
): void {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("runner_event_payment_amount_invalid");
  const restricted = spendRestrictedHostedCredits(state, "play_events", amount);
  const normalCreditsSpent = amount - restricted.spent;
  spendCredits(state, "runner", normalCreditsSpent);
  if (action)
    action.payload = {
      ...action.payload,
      ...(restricted.spent > 0
        ? {
            hostedCreditsSpent: restricted.spent,
            hostedCreditSourceDefinitionIds:
              restricted.sourceDefinitionIds.join(","),
          }
        : {}),
      normalCreditsSpent,
      runnerCreditsAfter: state.runner.credits,
    };
}
