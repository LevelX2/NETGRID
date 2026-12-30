import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";

/** Shared arithmetic for a declared trace-window ability; callers own eligibility and payment. */
export function costForTraceAbility(
  ability: Pick<ActivatedCardAbilityImplementation, "costs">,
): {
  creditCost: number;
  tapSource: boolean;
  trashSource: boolean;
} {
  const creditCosts = ability.costs.filter((cost) => cost.kind === "credit");
  const tapCosts = ability.costs.filter((cost) => cost.kind === "tap_source");
  const trashCosts = ability.costs.filter(
    (cost) => cost.kind === "trash_source",
  );
  if (
    ability.costs.length !==
      creditCosts.length + tapCosts.length + trashCosts.length ||
    creditCosts.length > 1 ||
    tapCosts.length + trashCosts.length > 1 ||
    (creditCosts.length === 0 &&
      tapCosts.length === 0 &&
      trashCosts.length === 0) ||
    !Number.isInteger(creditCosts[0]?.amount ?? 0) ||
    (creditCosts[0]?.amount ?? 0) < 0 ||
    (tapCosts[0] && tapCosts[0].amount !== 1) ||
    (trashCosts[0] && trashCosts[0].amount !== 1)
  ) {
    throw new Error(
      "Trace CardImplementation ability supports nonnegative credit and optional source costs.",
    );
  }
  return {
    creditCost: creditCosts[0]?.amount ?? 0,
    tapSource: tapCosts.length === 1,
    trashSource: trashCosts.length === 1,
  };
}
