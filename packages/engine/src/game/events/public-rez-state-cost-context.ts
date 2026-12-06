import { isCardDefinitionId, type LegalAction } from "@netgrid/shared";

export function applyPublicRezStateCostContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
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
