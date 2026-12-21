import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { strengthCounterTransferFacts } from "../../actions/strength-counter-transfer-facts";
import { inputAfterRunnerRunAction } from "../../actions/runner-run-action-quote";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
/** Mandatory reaction: compare actual complete after-states, credit liquidity and future action debt. */
export function strengthCounterTransferAssessment(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment {
  const f = strengthCounterTransferFacts(input, action)!;
  const transition = inputAfterRunnerRunAction(input, action);
  if (!transition || !transition.quote.complete || !transition.after)
    return {
      admissible: false,
      evidenceCodes: ["runner_strength_counter_transfer_outcome_unknown"],
    };
  const after = transition.after,
    run = after.playerView.run!;
  const server = after.playerView.servers.find(
    (s) => s.id === run.attackedServerId,
  );
  if (!server) throw Error("strength_counter_transfer_server_missing");
  const path = assessKnownRezzedIcePath(
    currentRunRemainingIce(after),
    after.playerView.own.rig!,
    runnerRunWindowCreditBudget(after),
    visibleInstalledRoot(server),
    after.playerView.opponent.credits,
    currentRunPathContext(after),
  );
  const targetAfter = after.playerView.own.rig?.find(
    (c) => c.instanceId === f.target.instanceId,
  );
  if (f.target.strength === undefined || targetAfter?.strength === undefined)
    throw Error("strength_counter_transfer_strength_unknown");
  const permanentBurden = Math.max(0, f.target.strength - targetAfter.strength);
  // All payment sources already passed through the Engine transition. Expiring funds are cheaper than bank liquidity.
  const paid = transition.quote.payment;
  const debt = f.decision === "forgo" ? 1 : 0;
  const knownPath =
    transition.quote.continuation === "movement" &&
    !path.conditionalRiskReasons?.length &&
    !path.conditionalAccessReasons?.length;
  return {
    admissible: true,
    binding: "current_window",
    value:
      1000 +
      (knownPath && path.canReachAccess ? 1000 : 0) -
      paid.normalCreditsSpent * 50 -
      paid.hostedCreditsSpent * 35 -
      permanentBurden * 80 -
      debt * 125 -
      (knownPath && path.canReachAccess
        ? Math.max(
            0,
            runnerRunWindowCreditBudget(after).credits - path.creditsAfterPath,
          ) * 50
        : 0),
    evidenceCodes: [
      "runner_strength_counter_transfer_resource_tradeoff",
      `runner_strength_counter_transfer_decision:${String(f.decision)}`,
      `runner_strength_counter_transfer_bank_spend:${paid.normalCreditsSpent}`,
      `runner_strength_counter_transfer_next_action_debt:${debt}`,
      knownPath
        ? "runner_strength_counter_transfer_complete_remaining_path"
        : "runner_strength_counter_transfer_remaining_path_unknown",
      "runner_strength_counter_transfer_future_savings_not_guaranteed",
    ],
  };
}
