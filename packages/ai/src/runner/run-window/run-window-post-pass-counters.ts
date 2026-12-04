import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type {
  RunnerRunRiskReassessmentSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import { currentPostPassCounterFacts } from "../../actions/post-pass-counter-facts";
import { reservedAccessTrashCredits } from "./run-window-access";

export function postPassCounterAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
  risk: RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  const facts = currentPostPassCounterFacts(input, action),
    run = input.playerView.run;
  const defer = (reason: string) => ({
    admissible: false,
    evidenceCodes: [`runner_post_pass_counters_deferred:${reason}`],
  });
  if (!facts || !run) return defer("current_binding_missing");
  const quote = risk?.currentReserveQuote;
  if (
    !quote ||
    risk.serverId !== run.attackedServerId ||
    risk.observedAtStateVersion !== input.playerView.stateVersion ||
    risk.decision !== "preserve_continuation" ||
    !["satisfied", "not_required"].includes(quote.status)
  )
    return defer("no_funded_continuation");
  const reserve = Math.max(
    quote.requiredCredits + quote.knownPathCost,
    reservedAccessTrashCredits(input, origin?.accessCommitment),
  );
  if (input.playerView.own.credits - facts.creditCost < reserve)
    return defer("preserve_run_and_access_reserve");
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
      "runner_post_pass_future_savings_not_guaranteed",
    ],
  };
}
