import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Removing this public ICE cannot remove a modifier of the remaining path.
 * Additional mechanics need their own transition quote before early derez.
 */
export function postPassDerezLeavesRemainingIceUnchanged(
  definitionId: number | undefined,
) {
  const engine =
    definitionId && planningCardByDefinitionId(definitionId)?.engine;
  return (
    !!engine &&
    Object.keys(engine).every((key) =>
      [
        "schemaVersion",
        "characteristics",
        "printedSubroutines",
        "modifiers",
      ].includes(key),
    ) &&
    (engine.modifiers ?? []).every(
      (m) =>
        m.kind === "ice_strength" &&
        m.activeWhile === "rezzed" &&
        m.appliesTo?.sourceCardOnly === true,
    )
  );
}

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

/** Ordinary repair restores only this closed continuing-derez function. */
export function continuingPostBreakDerezRepairProfile(
  definitionId: number | undefined,
) {
  if (!definitionId) return undefined;
  const card = planningCardByDefinitionId(definitionId),
    engine = card?.engine,
    mechanic = continuingPostBreakDerezProfile(definitionId),
    repair = engine?.maintenance?.repair;
  return card?.side === "runner" &&
    mechanic &&
    repair &&
    engine &&
    Object.keys(engine).every((key) =>
      [
        "schemaVersion",
        "characteristics",
        "maintenance",
        "runnerUtilityLongtail",
      ].includes(key),
    ) &&
    Object.keys(engine.maintenance!).every((key) => key === "repair") &&
    repair.timing === "owner_main_outside_run"
    ? { mechanic, repair }
    : undefined;
}
