import type { CardDefinition, CardInstance, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Replaces only the printed variable keyword and leaves other keywords alone. */
export function encounterRolledIceSubtypes(
  definition: CardDefinition,
  instance: CardInstance | undefined,
): string[] | undefined {
  if (definition.type !== "ice") return undefined;
  const rule = cardImplementationForDefinitionId(definition.id)?.iceEncounter;
  if (rule?.kind !== "roll_die_set_ice_subtype") return undefined;
  const selected = instance?.encounterRolledIceSubtype ?? rule.defaultSubtype;
  return definition.subtypes.map((subtype) =>
    subtype.toLowerCase() === "x" ? selected : subtype,
  );
}

export function extraNonStrengthIceSubtypes(
  definition: CardDefinition,
): readonly string[] {
  return (
    cardImplementationForDefinitionId(definition.id)?.multiSubtypeIcePass
      ?.extraNonStrengthSubtypes ?? []
  );
}

/** Apply per contribution, not to the total; a mixed buff/debuff isn't a net buff. */
export function filterIceStrengthIncrease(
  state: GameState,
  iceId: string,
  delta: number,
): number {
  const definitionId = state.cardInstances[iceId]?.definitionId;
  return delta > 0 &&
    definitionId !== undefined &&
    cardImplementationForDefinitionId(definitionId)?.multiSubtypeIcePass
      ?.ignoreStrengthIncreases
    ? 0
    : delta;
}
