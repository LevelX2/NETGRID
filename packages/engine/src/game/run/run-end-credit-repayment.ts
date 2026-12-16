import type { LegalAction } from "@netgrid/shared";
import { loseRunnerCredits } from "../state/economy-mutation";
import type { ActiveRun, RunEndCleanupHost } from "./run-end-cleanup-contracts";

/** Repay the printed debt out of liquid credits after the run, never from a run-restricted pool. */
export function settleRunnerRunCreditRepayments(
  host: RunEndCleanupHost,
  run: ActiveRun,
  action?: LegalAction,
): void {
  const obligations = run.runnerCreditRepaymentsAtRunEnd;
  if (!obligations?.length) return;
  delete run.runnerCreditRepaymentsAtRunEnd;
  let due = 0;
  let repaid = 0;
  let damage = 0;
  let discarded = 0;
  let flatline = false;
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
    due += entry.credits;
    repaid += available - host.state.runner.credits;
    if (entry.unpreventableMeatDamage && !host.state.winner) {
      if (!host.damage.dealUnpreventableRunRepaymentMeatDamage)
        throw Error("run_end_repayment_damage_owner_missing");
      const summary = host.damage.dealUnpreventableRunRepaymentMeatDamage(
        run,
        entry.sourceDefinitionId,
        incident,
        entry.unpreventableMeatDamage,
      );
      damage += summary.amount;
      discarded += summary.cardsTrashed;
      flatline ||= summary.flatline;
    }
  }
  if (action) {
    action.payload = {
      ...action.payload,
      runRepaymentSourceDefinitionIds: obligations
        .map((entry) => entry.sourceDefinitionId)
        .join(","),
      runRepaymentCreditsDue: due,
      runRepaymentCreditsPaid: repaid,
      runRepaymentCreditsShortfall: due - repaid,
      runRepaymentMeatDamage: damage,
      runnerCreditsAfter: host.state.runner.credits,
      ...(damage > 0
        ? {
            damageCannotBePrevented: true,
            damageResolved: true,
            damageType: "meat",
            damageAmount: damage,
            cardsTrashed: discarded,
            flatline,
          }
        : {}),
    };
  }
}
