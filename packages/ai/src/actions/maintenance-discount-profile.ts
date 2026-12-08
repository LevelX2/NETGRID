import { planningCardByDefinitionId } from "@netgrid/cards/planning";
export function hasNormalMaintenanceDiscount(definitionId: number | undefined) {
  return (
    definitionId !== undefined &&
    planningCardByDefinitionId(definitionId)?.engine.modifiers?.some(
      (m) => m.kind === "maintenance_repair_cost",
    ) === true
  );
}
export function isPureMaintenanceSupport(definitionId: number | undefined) {
  if (!hasNormalMaintenanceDiscount(definitionId)) return false;
  const engine = planningCardByDefinitionId(definitionId!)!.engine;
  return (
    engine.modifiers?.every((m) => m.kind === "maintenance_repair_cost") ===
      true &&
    !engine.icebreakerAbilities?.length &&
    !engine.lifecycle &&
    !engine.normalMaintenanceReward &&
    !engine.restrictedHostedCreditSource &&
    engine.abilities?.every(
      (a) =>
        a.kind === "activated" &&
        a.effects.every((e) => e.kind === "repair_maintained_cards"),
    ) === true
  );
}
