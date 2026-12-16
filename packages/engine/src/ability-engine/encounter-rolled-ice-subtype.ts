import type { CardDefinition, CardInstance } from "@netgrid/shared";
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
