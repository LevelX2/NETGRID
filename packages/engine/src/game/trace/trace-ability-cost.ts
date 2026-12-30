import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";

/** Shared arithmetic for a declared trace-window ability; callers own eligibility and payment. */
export function costForTraceAbility(
  ability: Pick<ActivatedCardAbilityImplementation, "costs">,
): {
  creditCost: number;
  tapSource: boolean;
  trashSource: boolean;
} {
  const invalidCost =
    "Trace CardImplementation ability supports nonnegative credit and optional source costs.";
  if (ability.costs.length === 0) throw new Error(invalidCost);

  let credits: number | undefined;
  let source: "tap_source" | "trash_source" | undefined;
  for (const cost of ability.costs) {
    if (cost.kind === "credit") {
      if (credits !== undefined || !Number.isInteger(cost.amount) || cost.amount < 0)
        throw new Error(invalidCost);
      credits = cost.amount;
    } else if (cost.kind === "tap_source" || cost.kind === "trash_source") {
      if (source !== undefined || cost.amount !== 1) throw new Error(invalidCost);
      source = cost.kind;
    } else {
      throw new Error(invalidCost);
    }
  }
  return {
    creditCost: credits ?? 0,
    tapSource: source === "tap_source",
    trashSource: source === "trash_source",
  };
}
