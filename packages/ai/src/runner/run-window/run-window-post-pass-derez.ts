import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type {
  RunnerRunRiskReassessmentSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import { currentContinuingPostPassDerezFacts } from "../../actions/post-pass-derez-facts";
import { reservedAccessTrashCredits } from "./run-window-access";
import { postPassDerezLeavesRemainingIceUnchanged } from "../../run-analysis/post-break-derez-profile";

export function continuingPostPassDerezAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
  risk: RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  const run = input.playerView.run;
  const facts = currentContinuingPostPassDerezFacts(input, action);
  const defer = (reason: string) => ({
    admissible: false,
    evidenceCodes: [`runner_continuing_post_pass_derez_deferred:${reason}`],
  });
  if (!facts || !run || input.playerView.timingPoint !== "run.jack_out_window")
    return defer("no_exact_completed_path");
  const { target } = facts;
  if (
    run.position?.kind !== "server" &&
    !postPassDerezLeavesRemainingIceUnchanged(target.definitionId)
  )
    return defer("remaining_path_transition_unproven");
  const paid = facts.creditCost,
    quote = risk?.currentReserveQuote;
  if (
    !quote ||
    risk?.serverId !== run.attackedServerId ||
    risk.observedAtStateVersion !== input.playerView.stateVersion ||
    risk.decision !== "preserve_continuation" ||
    !["satisfied", "not_required"].includes(quote.status)
  )
    return defer("no_current_funded_continuation");
  const reserve = Math.max(
    quote.requiredCredits + quote.knownPathCost,
    reservedAccessTrashCredits(input, origin?.accessCommitment),
  );
  if (input.playerView.own.credits - paid < reserve)
    return defer("preserve_access_and_run_reserve");
  if (!Number.isSafeInteger(target.rezCost) || target.rezCost! <= paid)
    return defer("insufficient_conditional_rez_pressure");
  return {
    admissible: true,
    value: 140 + Math.min(8, target.rezCost!) * 40 - paid * 60,
    binding: "current_window",
    evidenceCodes: [
      "runner_continuing_post_pass_derez_current_funded_option",
      `runner_post_pass_target:${target.instanceId}`,
      `runner_post_pass_paid_credits:${paid}`,
      `runner_post_pass_preserved_reserve:${reserve}`,
      "runner_post_pass_run_continues",
      "runner_post_pass_future_rez_payment_not_guaranteed",
    ],
  };
}
