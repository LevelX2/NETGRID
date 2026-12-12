import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentRunnerStrengthBoostOutcomes } from "../../actions/runner-strength-boost-quote";
import {
  completeEncounterPaymentForBreaker,
  completeCurrentEncounterEconomics,
  type CompleteEncounterPayment,
} from "./run-window-encounter-payment";

/** Run-window domain assessment. Facts/DTO helpers never choose a target or mode.
 * Every outcome must preserve the same financed parent. A roll ends this plan
 * segment; the observed result is assessed afresh through native offers. */
export function assessRunnerStrengthAlternatives(
  input: AiDecisionInput,
  action: LegalAction,
  preserves: (
    after: AiDecisionInput,
    payment: CompleteEncounterPayment,
  ) => boolean,
) {
  if (!action.runnerStrengthBoostQuote?.complete) return;
  const facts = currentRunnerStrengthBoostOutcomes(input, action);
  const decline = (reason: string) => ({
    admissible: false,
    evidenceCodes: [`runner_strength_support_declined:${reason}`],
  });
  if (!facts) return decline("binding");
  const cheapest = (frame: AiDecisionInput) =>
    (frame.playerView.own.rig ?? [])
      .flatMap((breaker) => {
        const payment = completeEncounterPaymentForBreaker(frame, breaker);
        return payment && preserves(frame, payment) ? [payment] : [];
      })
      .sort((a, b) => a.cashCost - b.cashCost || a.cost - b.cost)[0];
  const before = cheapest(input);
  if (!before && facts.outcomes.some((outcome) => outcome.amount === 0))
    return decline("no_funded_failure_reserve");
  let savings = 0,
    expectedValue = 0;
  for (const outcome of facts.outcomes) {
    const after = cheapest(outcome.input);
    if (!after) return decline("outcome_loses_funded_continuation");
    const economics = completeCurrentEncounterEconomics(outcome.input, after);
    if (!economics) return decline("whole_path_economics_required");
    expectedValue += outcome.probability * economics.value;
    // All receivers and the entire remaining path come from the outcome board.
    if (before) savings += outcome.probability * (before.cost - after.cost);
  }
  if (before && savings <= 0) return decline("no_current_saving");
  return {
    admissible: true,
    binding: "current_window" as const,
    value: expectedValue,
    evidenceCodes: [
      "runner_strength_support_engine_outcomes",
      `runner_strength_support_mode:${facts.quote.mode}`,
      before
        ? `runner_strength_support_expected_saving:${savings}`
        : "runner_strength_support_funds_safe_continuation",
      "runner_strength_support_all_outcomes_preserve_parent",
    ],
  };
}
