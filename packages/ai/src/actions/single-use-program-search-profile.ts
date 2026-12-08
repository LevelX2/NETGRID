import { planningCardByDefinitionId } from "@netgrid/cards/planning";
/** A consumable tutor is an acquisition step, never a repeatable draw engine. */
export function isSingleUseProgramSearchSource(
  definitionId: number | undefined,
) {
  const engine =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId)?.engine;
  if (
    !engine ||
    engine.modifiers?.length ||
    engine.icebreakerAbilities?.length ||
    engine.lifecycle ||
    engine.normalMaintenanceReward ||
    engine.restrictedHostedCreditSource
  )
    return false;
  const abilities = engine.abilities;
  return (
    abilities?.length === 1 &&
    abilities[0]!.kind === "activated" &&
    abilities[0]!.costs.some((c) => c.kind === "trash_source") &&
    abilities[0]!.effects.length === 1 &&
    abilities[0]!.effects[0]!.kind === "search_stack_to_grip" &&
    ["program", "non_icebreaker_program"].includes(
      abilities[0]!.effects[0]!.filter,
    )
  );
}
