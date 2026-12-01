import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Mechanical facts only. Investment and current use have separate owners. */
export function continuingPostBreakDerezProfile(
  definitionId: number | undefined,
) {
  if (!definitionId) return undefined;
  const mechanic =
    planningCardByDefinitionId(definitionId)?.engine.runnerUtilityLongtail;
  return mechanic?.kind === "derez_fully_broken_passed_ice" &&
    mechanic.timing === "after_passing_fully_broken_ice" &&
    mechanic.target === "that_ice" &&
    mechanic.visibility === "public" &&
    mechanic.cost.kind === "credit" &&
    mechanic.cost.enterMaintenance === true &&
    Object.keys(mechanic.cost).every((k) =>
      ["kind", "amount", "enterMaintenance"].includes(k),
    ) &&
    Number.isSafeInteger(mechanic.cost.amount) &&
    mechanic.cost.amount >= 0
    ? {
        capabilityKey: mechanic.capabilityKey,
        cost: {
          kind: "credit" as const,
          amount: mechanic.cost.amount,
          enterMaintenance: true as const,
        },
      }
    : undefined;
}
