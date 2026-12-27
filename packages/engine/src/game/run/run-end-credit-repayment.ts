import { isPublicDamagePacket, type GameState, type LegalAction, type PublicEventPayload } from "@netgrid/shared";
import { loseRunnerCredits } from "../state/economy-mutation";
import type { ActiveRun, RunEndCleanupHost } from "./run-end-cleanup-contracts";

type Receipt = NonNullable<PublicEventPayload["runCreditRepayment"]>;

// Some run endings resume on a different action. Bind the receipt to
// the same transition state that buildEvent projects, including those exits.
const repayments = new WeakMap<GameState, {
  receipt: Receipt;
  priorDamage: boolean;
}>();

export function publicRunCreditRepayment(state: GameState, actionContext: Record<string, unknown>) {
  const settlement = repayments.get(state);
  if (!settlement) return;
  const { receipt, priorDamage } = settlement;
  const impacts = receipt.entries.flatMap(entry => entry.meatDamage ?? []);
  if (!impacts.length) return receipt;
  // A trace can close the run before it deals its own damage. Never put
  // repayment damage on the executing action or overwrite its actual hit.
  // A fatal repayment ends the public sequence, even if an enclosing
  // trace callback continued after finishRun returned a terminal state.
  const terminal = impacts.some(hit => hit.flatline);
  if (actionContext.damageResolved === true && (priorDamage || !terminal)) {
    return {
      ...receipt,
      damagePosition: priorDamage ? "afterActionDamage" : "beforeActionDamage",
    } satisfies Receipt;
  }
  actionContext.damageResolved = true;
  actionContext.damageCannotBePrevented = true;
  actionContext.damageType = "meat";
  actionContext.damageAmount = impacts.reduce((n, hit) => n + hit.amount, 0);
  actionContext.cardsTrashed = impacts.reduce((n, hit) => n + hit.cardsTrashed, 0);
  actionContext.flatline = terminal;
  const before = impacts[0]!.runnerGripBefore;
  const after = impacts.at(-1)!.runnerGripAfter;
  if (before !== undefined) actionContext.runnerGripBefore = before;
  if (after !== undefined) actionContext.runnerGripAfter = after;
  return { ...receipt, damagePosition: "only" } satisfies Receipt;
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
  const priorDamage = action?.payload?.damageResolved === true ||
    action?.resolvedEffects?.some(isPublicDamagePacket) === true;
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
    if (entry.unpreventableMeatDamage && !host.state.winner) {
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
  }
  repayments.set(host.state, {
    receipt: { runId: run.runId, serverId: run.attackedServerId, entries },
    priorDamage,
  });
  if (action) action.payload = { ...action.payload, runnerCreditsAfter: host.state.runner.credits };
}
