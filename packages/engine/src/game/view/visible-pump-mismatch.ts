import type {
  CardInstanceId,
  GameState,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import {
  breakAbilityMatchesIce,
  icebreakerAbilitiesForDefinition,
} from "../../ability-engine/icebreaker-abilities";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";

/** A negative type match is independent of strength, payment and available
 * subroutines. This read-only hint does not qualify or filter legal actions. */
export function visibleMismatchedPumpBreakerIds(
  state: GameState,
  ice: VisibleCard | undefined,
  runnerRig: VisibleCard[],
  legalActions: LegalAction[],
): CardInstanceId[] {
  if (
    !ice?.known ||
    ice.type !== "ice" ||
    !ice.definitionId ||
    !ice.subtypes?.length
  )
    return [];
  const visibleIceTypes = ice.subtypes;
  const pumps = new Set<CardInstanceId>();
  const offeredBreakers = new Set<CardInstanceId>();
  for (const action of legalActions) {
    if (action.side !== "runner" || action.payload?.iceId !== ice.instanceId)
      continue;
    if (action.type === "pump_breaker") pumps.add(action.source);
    if (action.type === "break_subroutine") offeredBreakers.add(action.source);
  }
  return runnerRig.flatMap((card) => {
    if (
      !card.known ||
      !card.definitionId ||
      !pumps.has(card.instanceId) ||
      offeredBreakers.has(card.instanceId)
    )
      return [];
    const definition = definitionFor(state, card.instanceId);
    if (definition.id !== card.definitionId) return [];
    const implementation = cardImplementationForDefinitionId(definition.id);
    // Other run abilities and mutable classifications are not established
    // incompatible just because none of their current actions is offered.
    if (
      !implementation ||
      implementation.runnerUtilityLongtail ||
      implementation.icebreakerSubtypeChange
    )
      return [];
    const abilities = icebreakerAbilitiesForDefinition(definition);
    if (
      abilities.some(
        (ability) =>
          ability.special ||
          ability.specialEffects?.length ||
          ability.selectedIceSubtypeFromBreaker,
      )
    )
      return [];
    const breaks = abilities.filter(
      (ability) => ability.type === "break_subroutine",
    );
    return breaks.length &&
      breaks.every(
        (ability) =>
          !breakAbilityMatchesIce(ability, visibleIceTypes, ice.definitionId),
      )
      ? [card.instanceId]
      : [];
  });
}
