import type {
  LegalAction,
  RunState,
  PublicEventPayload,
  PublicRunCreditPayment,
} from "@netgrid/shared";

// Only an execution result. It cannot change an offer, a payment option or
// the scalar parameters that identify a legal action.
export type RunPaymentAction = LegalAction &
  Pick<PublicEventPayload, "runCreditPayments" | "fortSequenceStart"> & {
    resumedResourceRun?: Pick<
      NonNullable<PublicEventPayload["resourceSacrificeRemoteRun"]>,
      "sourceDefinitionId" | "paidResourceDefinitionId"
    >;
    /** Created before any encounter, access or immediate run cleanup. */
    cardRunStart?: Pick<
      RunState,
      "runId" | "attackedServerId" | "accessServerOverride"
    > & { declaredServerId: RunState["attackedServerId"] };
  };

export function recordRunCreditPayment(
  action: RunPaymentAction,
  payment: PublicRunCreditPayment,
): void {
  // The spending order can depend on physical card IDs. Preserve multiplicity
  // but sort independent contributors exclusively by their visible data.
  payment.reserves.sort(
    (a, b) =>
      a.sourceDefinitionId - b.sourceDefinitionId ||
      a.amount - b.amount ||
      a.remaining - b.remaining ||
      Number(a.counterType === "bit") - Number(b.counterType === "bit"),
  );
  (action.runCreditPayments ??= []).push(payment);
}
