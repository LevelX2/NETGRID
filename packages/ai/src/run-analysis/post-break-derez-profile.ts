import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Mechanical facts only. Investment and current use have separate owners. */
export function continuingPostBreakDerezProfile(
  definitionId: number | undefined,
) {
  if (!definitionId) return undefined;
  const mechanic =
    planningCardByDefinitionId(definitionId)?.engine.runnerUtilityLongtail;
  if (
    mechanic?.kind !== "derez_fully_broken_passed_ice" ||
    mechanic.timing !== "after_passing_fully_broken_ice" ||
    mechanic.target !== "that_ice" ||
    mechanic.visibility !== "public"
  )
    return;
  const cost = mechanic.cost;
  if (cost.kind === "trash_source" && Object.keys(cost).length === 1)
    return {
      capabilityKey: mechanic.capabilityKey,
      cost: { kind: "trash_source" as const },
    };
  if (
    cost.kind === "credit" &&
    cost.enterMaintenance === true &&
    Object.keys(cost).every((k) =>
      ["kind", "amount", "enterMaintenance"].includes(k),
    ) &&
    Number.isSafeInteger(cost.amount) &&
    cost.amount >= 0
  )
    return {
      capabilityKey: mechanic.capabilityKey,
      cost: {
        kind: "credit" as const,
        amount: cost.amount,
        enterMaintenance: true as const,
      },
    };
  return undefined;
}

/** Reusability is a preparation fact, independent of current family recognition. */
export function continuingPostBreakDerezRepairProfile(
  definitionId: number | undefined,
) {
  if (!definitionId) return undefined;
  const card = planningCardByDefinitionId(definitionId),
    engine = card?.engine,
    mechanic = continuingPostBreakDerezProfile(definitionId),
    repair = engine?.maintenance?.repair;
  return card?.side === "runner" &&
    mechanic?.cost.kind === "credit" &&
    repair &&
    repair.timing === "owner_main_outside_run"
    ? { mechanic, repair }
    : undefined;
}
