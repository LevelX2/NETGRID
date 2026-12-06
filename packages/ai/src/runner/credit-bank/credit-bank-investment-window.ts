import type { RunnerCreditBankProspectivePlan } from "./credit-bank-prospective-planning";

/** A possible present-turn payout window, not a future LegalAction or a
 * guaranteed conversion. Every subsequent action still needs a fresh Engine
 * offer. Ordinary investment economics remain with the bank owner. */
export function creditBankInstallHasSameTurnWindow(
  plan: RunnerCreditBankProspectivePlan,
): boolean {
  if (
    plan.install.projection !== "feasible_in_projection" ||
    plan.cashOut.kind !== "activated" ||
    plan.cashOut.actionCost === undefined
  )
    return false;
  const cashOutActions = plan.cashOut.actionCost;
  if (plan.build.kind === "install_lifecycle") {
    return (
      plan.build.hostedCreditsAdded > 0 &&
      plan.install.remainingActions >= cashOutActions
    );
  }
  if (
    plan.build.sharedLimit ||
    plan.build.projection !== "feasible_in_projection"
  )
    return false;
  return (
    plan.build.hostedCreditsAdded > 0 &&
    plan.install.remainingActions >= plan.build.actionCost + cashOutActions
  );
}
