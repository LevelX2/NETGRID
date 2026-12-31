import type { CardDefinitionId } from "@netgrid/shared";
import type { CardRunEncounterInterventionImplementation } from "../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Read only the intervention kind for a resolved definition. Eligibility stays with its window. */
export function hasRunEncounterInterventionKind(
  definitionId: CardDefinitionId,
  kind: CardRunEncounterInterventionImplementation["kind"],
): boolean {
  return (
    cardImplementationForDefinitionId(definitionId)?.runEncounterInterventions ?? []
  ).some((intervention) => intervention.kind === kind);
}
