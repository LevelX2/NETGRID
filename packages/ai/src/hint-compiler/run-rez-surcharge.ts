import { isCorpRunRezSurchargeDefinition } from "@netgrid/cards/planning";
import type { CorpRunRezSurchargeDefinition } from "@netgrid/shared";
import type { AiCardHint } from "../ai-hint-contracts";

export function runRezSurchargeHint(
  surcharge: CorpRunRezSurchargeDefinition,
): NonNullable<AiCardHint["effects"]>[number] {
  if (!isCorpRunRezSurchargeDefinition(surcharge))
    throw Error("card_spec_invalid_run_rez_surcharge");
  return {
    kind: "run_tax",
    scope: "corp",
    timing: "during_run",
    resource: "credits",
    target:
      surcharge.kind === "fixed"
        ? "fixed_rez_cost_surcharge"
        : surcharge.kind === "per_other_fort_with_rezzed_ice"
          ? "other_fort_rezzed_ice_surcharge"
          : "matching_printed_rez_cost_surcharge",
    ...(surcharge.kind === "fixed" ? { amount: surcharge.amount } : {}),
    finite: true,
  };
}
