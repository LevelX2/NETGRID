import type {
  CardInstanceId,
  GameState,
  ResolvedCardDefinition,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { mustInstanceFromRecord } from "./card-instance-reader";

/** Printed catalogue definition, without format-specific or current-state modifiers. */
export function printedDefinitionFor(
  state: Pick<GameState, "cardInstances">,
  id: CardInstanceId,
): ResolvedCardDefinition {
  const instance = mustInstanceFromRecord(state.cardInstances, id);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}
