import {
  publicInstallationRef,
  type CardInstanceId,
  type GameState,
  type PublicInstallationRef,
} from "@netgrid/shared";
import { mustInstance, runnerInstalledCardIds } from "./card-server-lookup";

/**
 * Owner of the public names of installations on both sides.
 *
 * - A reference is issued once a transition ends with a new installed card.
 *   Issue order follows the public board order, so it says nothing about the
 *   card, its definition or its former place in a hidden zone.
 * - It stays with the card while both players can follow it: rez, derez,
 *   counters, access and openly performed moves.
 * - It ends when the card leaves its installation (`removeFromAllZones`) or
 *   when cards are rearranged in secret (`concealInstallationOrder`). A later
 *   installation of the same card receives a new reference.
 */
export function settlePublicInstallations(state: GameState): void {
  const installed = new Set(boardCardIds(state));
  for (const id of installed) {
    const card = mustInstance(state.cardInstances, id);
    card.publicInstallation ??= issue(state);
  }
  for (const card of Object.values(state.cardInstances))
    if (card.publicInstallation && !installed.has(card.instanceId))
      delete card.publicInstallation;
}

/**
 * Names installations that predate the current transition, such as a prepared
 * position. States produced by the Engine are complete and returned as is.
 */
export function withPublicInstallations(state: GameState): GameState {
  const unnamed = boardCardIds(state).filter(
    (id) => !mustInstance(state.cardInstances, id).publicInstallation,
  );
  if (unnamed.length === 0) return state;
  const named = { ...state, cardInstances: { ...state.cardInstances } };
  for (const id of unnamed)
    named.cardInstances[id] = {
      ...mustInstance(state.cardInstances, id),
      publicInstallation: issue(named),
    };
  return named;
}

/**
 * Ends the references of face-down cards whose order changed out of the
 * opponent's sight. A single face-down card stays traceable by exclusion.
 */
export function concealInstallationOrder(
  state: Pick<GameState, "cardInstances">,
  rearrangedIds: readonly CardInstanceId[],
): void {
  const concealed = rearrangedIds
    .map((id) => mustInstance(state.cardInstances, id))
    .filter((card) => !card.faceup && !card.rezzed);
  if (concealed.length < 2) return;
  for (const card of concealed) delete card.publicInstallation;
}

/** Reads the name that the next transition also uses, prepared positions
 * included. */
export function publicInstallationOf(
  state: GameState,
  id: CardInstanceId,
): PublicInstallationRef {
  const reference =
    mustInstance(state.cardInstances, id).publicInstallation ??
    withPublicInstallations(state).cardInstances[id]?.publicInstallation;
  if (!reference) throw new Error("public_installation_reference_missing");
  return reference;
}

function issue(state: GameState): PublicInstallationRef {
  state.publicInstallationCount = (state.publicInstallationCount ?? 0) + 1;
  return publicInstallationRef(state.publicInstallationCount);
}

function boardCardIds(state: GameState): CardInstanceId[] {
  return [
    ...state.corp.servers.flatMap(server => [...server.ice, ...server.root]),
    ...runnerInstalledCardIds(state),
  ];
}
