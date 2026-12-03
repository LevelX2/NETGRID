import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type { LegalAction } from "@netgrid/shared";
import type { RunnerCreditBankSignal } from "./credit-bank-types";

/** Preserve explicit player payment instructions; autonomous routes use the
 * remaining Engine-projected budget rather than silently releasing a bank. */
export function runnerHostedCreditReservationDispositions(
  actions: readonly LegalAction[],
): PlanActionDisposition[] {
  return actions.flatMap((action) =>
    action.type === "set_hosted_credit_reservation"
      ? [
          {
            actionId: action.actionId,
            disposition: "explicitly_nonproductive" as const,
            ownerModuleId: "runner.credit_bank" as const,
            evidenceCode:
              "runner_credit_bank_preserve_player_payment_instruction",
          },
        ]
      : [],
  );
}

export function runnerCreditBankActionDispositions(
  signals: readonly RunnerCreditBankSignal[],
  otherEconomyActionIds: readonly string[],
): PlanActionDisposition[] {
  const admittedActionIds = new Set([
    ...otherEconomyActionIds,
    ...signals.flatMap((signal) => signal.actionIds),
  ]);
  const dispositions: PlanActionDisposition[] = [];
  for (const signal of signals) {
    for (const actionId of signal.rejectedActionIds ?? []) {
      if (admittedActionIds.has(actionId)) continue;
      admittedActionIds.add(actionId);
      dispositions.push({
        actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.credit_bank",
        evidenceCode:
          signal.evidenceCodes[0] ??
          `runner_credit_bank_${signal.phase}_alternative_deferred`,
      });
    }
  }
  return dispositions;
}
