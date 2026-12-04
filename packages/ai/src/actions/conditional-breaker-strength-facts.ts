import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export function conditionalBreakerStrengthModifier(definitionId: number | undefined) {
  if (definitionId === undefined) return;
  return planningCardByDefinitionId(definitionId)?.engine.modifiers?.find(
    (m) => m.kind === "icebreaker_strength" && m.operation === "increase" &&
      m.activeWhile === "installed" && m.sourceZone === "runner_installed" &&
      m.target === "own_active_installed_icebreakers" && m.visibility === "public" &&
      m.amount > 0 && m.condition?.kind === "encountered_ice_counter_at_least",
  );
}
