import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  copiedEncounterIceSubtypes,
  normalizeSubtypeLabel,
} from "../../ability-engine/card-implementation-modifiers";
import { projectedIceSubtypeSet } from "../../ability-engine/encounter-rolled-ice-subtype";

export function stableSubtypeList(subtypes: readonly string[]): string[] {
  return [
    ...new Set(subtypes.map((subtype) => normalizeSubtypeLabel(subtype))),
  ].sort();
}

/** The caller owns the resolved definition and visibility; missing instances
 * with an explicit definition retain the existing local projection contract. */
export function projectEffectiveCardSubtypes(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): string[] {
  const copied = copiedEncounterIceSubtypes(state, cardId);
  if (copied) return copied;
  return stableSubtypeList(
    projectedIceSubtypeSet(definition, state.cardInstances[cardId]),
  );
}
