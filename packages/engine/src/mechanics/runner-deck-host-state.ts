import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import type { CardDefinitionId, CardInstanceId, GameState, PublicEventPayload } from "@netgrid/shared";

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

type Departures = NonNullable<PublicEventPayload["deckHostDepartures"]>;
const departures = new WeakMap<GameState, {
  rows: Departures;
  hosts: Map<CardInstanceId, CardDefinitionId>;
}>();
const returns = new WeakMap<GameState, Map<CardInstanceId, CardDefinitionId>>();

// An active Deck is removed through the installed-card lifecycle without its
// own action. Retain the actual replacement source for that physical Deck.
export function noteHardwareReturn(
  state: GameState, id: CardInstanceId, source: CardDefinitionId,
) {
  let sources = returns.get(state);
  if (!sources) {
    sources = new Map();
    returns.set(state, sources);
  }
  sources.set(id, source);
}

// The parked Decks become public only once moved to the heap. Bind these
// results here, before damage can also send returned cards to the heap.
export function noteDeckHostDeparture(
  state: GameState, hostId: CardInstanceId, members: CardInstanceId[],
) {
  if (!members.length || !runnerDeckHostRule(state, hostId)) return;
  const decks: Departures[number]["decks"] = members.map(id => {
    const { definitionId: cardDefinitionId, zone } = state.cardInstances[id]!;
    if (zone.zone === "heap") return { cardDefinitionId, destination: "heap" };
    const source = returns.get(state)?.get(id);
    if (zone.zone === "grip" && source !== undefined)
      return { cardDefinitionId, destination: "grip", replacementSourceDefinitionId: source };
    throw Error("deck_host_departure_destination_unbound");
  });
  const sourceDefinitionId = state.cardInstances[hostId]!.definitionId;
  const entry = departures.get(state) ?? { rows: [] as Departures, hosts: new Map() };
  entry.rows.push({ sourceDefinitionId, decks });
  for (const id of members) entry.hosts.set(id, sourceDefinitionId);
  departures.set(state, entry);
}

export function deckHostDepartures(state: GameState) {
  return departures.get(state)?.rows;
}

// Only the actual members of a departure share its public result. A Deck
// removed independently may have the same definition as a parked copy.
export function departedDeckHost(state: GameState, id: CardInstanceId) {
  return departures.get(state)?.hosts.get(id);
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
