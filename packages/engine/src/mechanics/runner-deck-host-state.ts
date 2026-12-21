import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import type { CardInstanceId, GameState } from "@netgrid/shared";

export function isDeckDefinitionId(id: number) {
  const definition = CARD_DEFINITIONS_BY_ID[id];
  return (
    definition?.type === "hardware" &&
    (definition.subtypes.includes("deck") ||
      cardImplementationForDefinitionId(id)?.hardwareDeck === true)
  );
}

export function runnerDeckHostRule(state: GameState, id: CardInstanceId) {
  const source = state.cardInstances[id];
  if (
    !source ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !source.faceup ||
    source.maintenance ||
    source.zone.side !== "runner" ||
    source.zone.zone !== "rig" ||
    !state.runner.rig.hardware.includes(id)
  )
    return;
  return cardImplementationForDefinitionId(source.definitionId)?.runnerDeckHost;
}

export function runnerDeckHostIds(state: GameState) {
  return state.runner.rig.hardware
    .filter((id) => runnerDeckHostRule(state, id))
    .sort();
}

export function isDeckParkedInHost(
  state: GameState,
  id: CardInstanceId,
  hostId: CardInstanceId,
) {
  const deck = state.cardInstances[id];
  return (
    deck?.hostedOn === hostId &&
    deck.owner === "runner" &&
    deck.controller === "runner" &&
    isDeckDefinitionId(deck.definitionId) &&
    deck.zone.side === "special" &&
    deck.zone.zone === "set_aside" &&
    deck.zone.visibility === "side_private" &&
    deck.zone.visibilitySide === "runner" &&
    deck.faceup === false &&
    deck.rezzed === false &&
    state.specialZones?.setAside.includes(id) === true
  );
}

export function decksInHost(state: GameState, hostId: CardInstanceId) {
  return {
    active: state.runner.rig.hardware
      .filter((id) => {
        const deck = state.cardInstances[id];
        return (
          deck?.hostedOn === hostId &&
          deck.owner === "runner" &&
          deck.controller === "runner" &&
          deck.faceup &&
          isDeckDefinitionId(deck.definitionId)
        );
      })
      .sort(),
    parked: (state.specialZones?.setAside ?? [])
      .filter((id) => isDeckParkedInHost(state, id, hostId))
      .sort(),
  };
}

export function deckHostHasRoom(state: GameState, hostId: CardInstanceId) {
  const rule = runnerDeckHostRule(state, hostId);
  if (!rule) return false;
  const { active, parked } = decksInHost(state, hostId);
  return active.length + parked.length < rule.capacity;
}

export function legacyRunnerDeckMemoryBonus(definitionId: number) {
  return cardImplementationForDefinitionId(definitionId)?.modifiers?.some(
    ({ kind }) => kind === "memory_units",
  )
    ? 0
    : (CARD_DEFINITIONS_BY_ID[definitionId]?.memoryLimitBonus ?? 0);
}

/** The already paid mandatory switch may briefly reduce MU before its new Deck is revealed. */
export function runnerMemoryDeferredByDeckHostSwitch(state: GameState) {
  const switchState = state.pendingRunnerDeckHostSwitch;
  return (
    !!switchState &&
    !!state.pendingChoice &&
    !!runnerDeckHostRule(state, switchState.hostId) &&
    isDeckParkedInHost(state, switchState.parkedId, switchState.hostId) &&
    Number.isSafeInteger(switchState.memoryLimitBefore) &&
    state.runner.memoryUsed <= switchState.memoryLimitBefore
  );
}
