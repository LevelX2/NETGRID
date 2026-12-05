import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type {
  RunnerRunRiskReassessmentSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import { currentContinuingPostPassDerezFacts } from "../../actions/post-pass-derez-facts";
import { inputWithPostPassDerezBoard } from "../../actions/post-pass-derez-quote";
import { reservedAccessTrashCredits } from "./run-window-access";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";

export function continuingPostPassDerezAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
  risk: RunnerRunRiskReassessmentSignal | undefined,
  reassess: (
    input: AiDecisionInput,
  ) => RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  const run = input.playerView.run;
  const facts = currentContinuingPostPassDerezFacts(input, action);
  const defer = (reason: string) => ({
    admissible: false,
    evidenceCodes: [`runner_continuing_post_pass_derez_deferred:${reason}`],
  });
  if (!facts || !run || !facts.quote.complete)
    return defer("no_exact_completed_path");
  const outcome = facts.quote.outcomes[0];
  if (!outcome?.complete) return defer("unproven_source_cost_transition");
  if (
    !risk ||
    risk.serverId !== run.attackedServerId ||
    risk.observedAtStateVersion !== input.playerView.stateVersion
  )
    return defer("no_current_bound_continuation");
  const after = inputWithPostPassDerezBoard(input, outcome.after);
  const afterRisk = reassess(after),
    reserveQuote = afterRisk?.currentReserveQuote;
  if (
    !reserveQuote ||
    afterRisk?.decision !== "preserve_continuation" ||
    !["satisfied", "not_required"].includes(reserveQuote.status)
  )
    return defer("preserve_access_and_run_reserve");
  const server = after.playerView.servers.find(
    (s) => s.id === run.attackedServerId,
  )!;
  const path = assessKnownRezzedIcePath(
    currentRunRemainingIce(after),
    outcome.after.own.rig!,
    runnerRunWindowCreditBudget(after),
    server.root,
    after.playerView.opponent.credits,
    currentRunPathContext(after),
  );
  if (
    !path.canReachAccess ||
    path.conditionalRiskReasons?.length ||
    path.conditionalAccessReasons?.length ||
    path.creditsAfterPath <
      Math.max(
        reserveQuote.requiredCredits,
        reservedAccessTrashCredits(after, origin?.accessCommitment),
      )
  )
    return defer("preserve_access_and_run_reserve");
  const paid = facts.creditCost;
  // Sacrificing an installed source spends a finite investment. Zero cash does
  // not mean a free action; future Corp payment remains conditional pressure.
  const sourceInvestment = facts.sourceTrashed ? facts.source.installCost : 0;
  if (!Number.isSafeInteger(sourceInvestment) || sourceInvestment! < 0)
    return defer("unpriced_finite_source");
  const opportunityCost = paid + sourceInvestment!;
  if (
    !Number.isSafeInteger(facts.target.rezCost) ||
    facts.target.rezCost! <= opportunityCost
  )
    return defer("insufficient_conditional_rez_pressure");
  return {
    admissible: true,
    value: 140 + Math.min(8, facts.target.rezCost!) * 40 - opportunityCost * 60,
    binding: "current_window",
    evidenceCodes: [
      "runner_continuing_post_pass_derez_current_funded_option",
      `runner_post_pass_target:${facts.target.instanceId}`,
      `runner_post_pass_paid_credits:${paid}`,
      `runner_post_pass_source_investment:${sourceInvestment}`,
      `runner_post_pass_after_path_credits:${path.creditsAfterPath}`,
      `runner_post_pass_after_path_cost:${reserveQuote.knownPathCost}`,
      `runner_post_pass_source_cost:${facts.quote.cost.kind}`,
      "runner_post_pass_fresh_engine_board_after_full_source_cost",
      "runner_post_pass_run_continues",
      "runner_post_pass_future_rez_payment_not_guaranteed",
    ],
  };
}
