import { isCardDefinitionId, type LegalAction } from "@netgrid/shared";

export function applyPublicRezStateCostContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
  const surcharge = legalAction.payload;
  if (surcharge?.corpIceRezContributionsJson !== undefined) {
    context.corpIceRezContributionsJson = surcharge.corpIceRezContributionsJson;
    context.corpIceRezHostedCreditsPaid = surcharge.corpIceRezHostedCreditsPaid;
    context.corpIceRezRegularCreditsPaid = surcharge.corpIceRezRegularCreditsPaid;
    context.rezCostPaid = surcharge.rezCostPaid;
  }
  if (
    surcharge?.corpRezCostSurchargeKind === undefined &&
    surcharge?.corpRezCostSurchargeAmount !== undefined
  ) {
    if (
      !isCardDefinitionId(surcharge.corpRezCostSurchargeSourceDefinitionId) ||
      ![surcharge.corpRezCostSurchargeAmount, surcharge.rezCostPaid].every(
        (value) => Number.isSafeInteger(value) && Number(value) >= 0,
      )
    )
      throw Error("public_rez_surcharge_binding_missing");
    context.corpRezCostSurchargeAmount = surcharge.corpRezCostSurchargeAmount;
    context.corpRezCostSurchargeSourceDefinitionId =
      surcharge.corpRezCostSurchargeSourceDefinitionId;
    context.rezCostPaid = surcharge.rezCostPaid;
  }
  if (legalAction.payload?.iceRezDerezCostPaid === true) {
    const p = legalAction.payload;
    const fields = [
      "iceRezDerezCostPaid",
      "iceRezDerezSourceDefinitionId",
      "iceRezDerezDonorDefinitionId",
      "iceRezDerezDonorServerId",
      "iceRezDerezDonorPosition",
      "iceRezDerezTargetDefinitionId",
      "iceRezDerezDiscountApplied",
      "rezCostPaid",
    ] as const;
    if (
      ![
        p.iceRezDerezSourceDefinitionId,
        p.iceRezDerezDonorDefinitionId,
        p.iceRezDerezTargetDefinitionId,
      ].every(isCardDefinitionId) ||
      typeof p.iceRezDerezDonorServerId !== "string" ||
      !p.iceRezDerezDonorServerId ||
      ![
        p.iceRezDerezDonorPosition,
        p.iceRezDerezDiscountApplied,
        p.rezCostPaid,
      ].every((v) => Number.isSafeInteger(v) && Number(v) >= 0) ||
      Number(p.iceRezDerezDonorPosition) < 1
    )
      throw Error("public_rez_state_cost_binding_missing");
    for (const key of fields) context[key] = p[key];
  }
}
