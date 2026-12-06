import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type {
  RunnerRunRiskReassessmentSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import { currentPostPassCounterFacts } from "../../actions/post-pass-counter-facts";
import { fundedRunContinuation } from "./run-window-continuation-reserve";

export function postPassCounterAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
  risk: RunnerRunRiskReassessmentSignal | undefined,
  reassess: (
    input: AiDecisionInput,
  ) => RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  const facts = currentPostPassCounterFacts(input, action),
    run = input.playerView.run;
  const defer = (reason: string) => ({
    admissible: false,
    evidenceCodes: [`runner_post_pass_counters_deferred:${reason}`],
  });
  if (!facts || !run) return defer("current_binding_missing");
  if (!facts.quote.complete)
    return defer(`run_projection_incomplete:${facts.quote.reason}`);
  if (!facts.afterInput || facts.strengthReduction === undefined)
    return defer("payment_support_requires_new_engine_facts");
  const continuation = fundedRunContinuation(
    input,
    facts.afterInput,
    origin,
    risk,
    reassess,
  );
  if (continuation.status !== "funded") return defer(continuation.reason);
  const reserve = continuation.requiredCredits;
  if (facts.strengthReduction <= 0)
    return defer("no_current_strength_reduction");
  return {
    admissible: true,
    value: 200 + facts.strengthReduction * 200 - facts.creditCost * 50,
    binding: "current_window",
    evidenceCodes: [
      "runner_post_pass_counters_funded_strength_pressure",
      `runner_post_pass_target:${facts.target.instanceId}`,
      `runner_post_pass_paid_credits:${facts.creditCost}`,
      `runner_post_pass_preserved_reserve:${reserve}`,
      `runner_post_pass_normal_credits_spent:${facts.quote.payment.normalCreditsSpent}`,
      "runner_post_pass_future_savings_not_guaranteed",
    ],
  };
}
