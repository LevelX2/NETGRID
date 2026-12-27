import type { GameState, LegalAction, PublicEventPayload } from "@netgrid/shared";
import { loseRunnerCredits } from "../state/economy-mutation";
import type { ActiveRun, RunEndCleanupHost } from "./run-end-cleanup-contracts";

type Receipt = NonNullable<PublicEventPayload["runCreditRepayment"]>;

// Some run endings resume on a different action. Bind the receipt to
// the same transition state that buildEvent projects, including those exits.
const repayments = new WeakMap<GameState, Receipt>();
export function publicRunCreditRepayment(state: GameState) {
  const receipt = repayments.get(state);
  return receipt && { runCreditRepayment: receipt };
}

/** Repay the printed debt out of liquid credits after the run, never from a run-restricted pool. */
export function settleRunnerRunCreditRepayments(
  host: RunEndCleanupHost,
  run: ActiveRun,
  action?: LegalAction,
): void {
  const obligations = run.runnerCreditRepaymentsAtRunEnd;
  if (!obligations?.length) return;
  delete run.runnerCreditRepaymentsAtRunEnd;
  const entries: Receipt["entries"] = [];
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
    const paid = available - host.state.runner.credits;
    let meatDamage = 0;
    if (entry.unpreventableMeatDamage && !host.state.winner) {
      if (!host.damage.dealUnpreventableRunRepaymentMeatDamage)
        throw Error("run_end_repayment_damage_owner_missing");
      const summary = host.damage.dealUnpreventableRunRepaymentMeatDamage(
        run,
        entry.sourceDefinitionId,
        incident,
        entry.unpreventableMeatDamage,
      );
      meatDamage = summary.amount;
      damage += meatDamage;
      discarded += summary.cardsTrashed;
      flatline ||= summary.flatline;
    }
    entries.push({ incident, sourceDefinitionId: entry.sourceDefinitionId, due: entry.credits, paid, meatDamage });
  }
  repayments.set(host.state, { runId: run.runId, serverId: run.attackedServerId, entries });
  if (action) {
    action.payload = {
      ...action.payload,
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
