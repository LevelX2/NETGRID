import type { LegalAction, PublicEventPayload } from "@netgrid/shared";
import { recordRunEndOutcome } from "./run-end-damage";
import { loseRunnerCredits } from "../state/economy-mutation";
import type { ActiveRun, RunEndCleanupHost } from "./run-end-cleanup-contracts";

type Receipt = NonNullable<PublicEventPayload["runCreditRepayment"]>;

/** Repay the printed debt out of liquid credits after the run, never from a run-restricted pool. */
export function settleRunnerRunCreditRepayments(
  host: RunEndCleanupHost,
  run: ActiveRun,
  action?: LegalAction,
): void {
  const obligations = run.runnerCreditRepaymentsAtRunEnd;
  if (!obligations?.length) return;
  delete run.runnerCreditRepaymentsAtRunEnd;
  if (host.state.winner) return;
  const entries: Receipt["entries"] = [];
  for (const [incident, entry] of obligations.entries()) {
    const source = host.state.cardInstances[entry.sourceCardInstanceId];
    if (
      source?.definitionId !== entry.sourceDefinitionId ||
      source.owner !== "runner" ||
      !Number.isSafeInteger(entry.credits) ||
      entry.credits <= 0 ||
      !Number.isSafeInteger(entry.unpreventableMeatDamage) ||
      entry.unpreventableMeatDamage < 0
    )
      throw Error("run_end_repayment_source_binding_invalid");

    const available = host.state.runner.credits;
    loseRunnerCredits(host.state, entry.credits);
    const paid = available - host.state.runner.credits;
    let meatDamage: Receipt["entries"][number]["meatDamage"] = null;
    if (entry.unpreventableMeatDamage) {
      if (!host.damage.dealUnpreventableRunRepaymentMeatDamage)
        throw Error("run_end_repayment_damage_owner_missing");
      const summary = host.damage.dealUnpreventableRunRepaymentMeatDamage(
        run,
        entry.sourceDefinitionId,
        incident,
        entry.unpreventableMeatDamage,
      );
      const { amount, cardsTrashed, flatline } = summary;
      if (amount > 0) {
        meatDamage = {
          amount, cardsTrashed, flatline,
          ...(summary.runnerGripBefore !== undefined ? { runnerGripBefore: summary.runnerGripBefore } : {}),
          ...(summary.runnerGripAfter !== undefined ? { runnerGripAfter: summary.runnerGripAfter } : {}),
        };
      }
    }
    entries.push({ incident, sourceDefinitionId: entry.sourceDefinitionId, due: entry.credits, paid, meatDamage });
    if (host.state.winner) break;
  }
  recordRunEndOutcome(host.state, action, {
    runCreditRepayment: { runId: run.runId, serverId: run.attackedServerId, entries },
  });
  if (action) action.payload = { ...action.payload, runnerCreditsAfter: host.state.runner.credits };
}
