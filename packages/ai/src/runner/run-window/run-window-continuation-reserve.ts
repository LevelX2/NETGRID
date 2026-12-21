import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput } from "@netgrid/shared";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type { RunnerRunRiskReassessmentSignal } from "../../plans/runner-tactical-plan-contracts";
import { reservedAccessTrashCredits } from "./run-window-access";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";

/** Run-owner admission after a quoted transition, including remaining restricted pools. */
export function fundedRunContinuation(
  before: AiDecisionInput,
  after: AiDecisionInput,
  origin: RunnerRunOrigin | undefined,
  risk: RunnerRunRiskReassessmentSignal | undefined,
  reassess: (
    input: AiDecisionInput,
  ) => RunnerRunRiskReassessmentSignal | undefined,
) {
  const run = before.playerView.run;
  if (
    !run ||
    !risk ||
    risk.serverId !== run.attackedServerId ||
    risk.observedAtStateVersion !== before.playerView.stateVersion ||
    after.playerView.run?.runId !== run.runId
  )
    return {
      status: "blocked" as const,
      reason: "no_current_bound_continuation",
    };
  const afterRisk = reassess(after),
    reserveQuote = afterRisk?.currentReserveQuote;
  if (
    !reserveQuote ||
    afterRisk?.decision !== "preserve_continuation" ||
    !["satisfied", "not_required"].includes(reserveQuote.status)
  )
    return {
      status: "blocked" as const,
      reason: "preserve_access_and_run_reserve",
    };
  const server = after.playerView.servers.find(
    (s) => s.id === run.attackedServerId,
  );
  if (!server) throw new Error("runner_run_continuation_server_missing");
  const path = assessKnownRezzedIcePath(
    currentRunRemainingIce(after),
    after.playerView.own.rig!,
    runnerRunWindowCreditBudget(after),
    visibleInstalledRoot(server),
    after.playerView.opponent.credits,
    currentRunPathContext(after),
  );
  const requiredCredits = Math.max(
    reserveQuote.requiredCredits,
    reservedAccessTrashCredits(after, origin?.accessCommitment),
  );
  if (
    !path.canReachAccess ||
    path.conditionalRiskReasons?.length ||
    path.conditionalAccessReasons?.length ||
    path.creditsAfterPath < requiredCredits
  )
    return {
      status: "blocked" as const,
      reason: "preserve_access_and_run_reserve",
    };
  return { status: "funded" as const, path, reserveQuote, requiredCredits };
}
