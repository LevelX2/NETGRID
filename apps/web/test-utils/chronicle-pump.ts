/** Controlled receipt for synthetic presentation events with no non-pool spend. */
export function poolPump(amount: number, before?: number) {
  return {
    ...(before === undefined
      ? {}
      : {
          creditChanges: [
            { side: "runner" as const, before, after: before - amount },
          ],
        }),
    pumpBreakerCreditCost: amount,
    breakerCreditsPaid: amount,
    breakerPoolCreditsPaid: amount,
    breakerTemporaryCreditsPaid: 0,
    breakerBadPublicityCreditsPaid: 0,
    breakerHiddenHostedCreditsPaid: 0,
    breakerCreditSourceDefinitionIds: "",
    breakerCreditSourceAmounts: "",
  };
}
