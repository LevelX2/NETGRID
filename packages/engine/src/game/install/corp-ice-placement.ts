import type {
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { removeFromAllZones } from "../state/zone-mutation";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

/** Only the ordinary own-HQ caller grants this permission; effects own their placement. */
export function normalHqIceInstallIndexes(
  state: GameState,
  cardId: CardInstanceId,
  count: number,
): number[] {
  const source = state.cardInstances[cardId];
  const anyPosition =
    source &&
    state.corp.hq.includes(cardId) &&
    cardImplementationForDefinitionId(
      source.definitionId,
    )?.installCapabilities?.some(
      (capability) =>
        capability.kind === "choose_position_on_normal_hq_install",
    );
  return anyPosition
    ? Array.from({ length: count + 1 }, (_, index) => index)
    : [count];
}

export function normalHqIceInstallIndex(
  state: GameState,
  action: LegalAction,
  count: number,
): number {
  const cardId = action.payload?.cardId;
  if (typeof cardId !== "string" || !state.corp.hq.includes(cardId))
    throw Error("normal_hq_ice_install_source_invalid");
  const indexes = normalHqIceInstallIndexes(state, cardId, count);
  const position = action.payload?.iceInstallIndex;
  // Existing ordinary ICE have a single implicit outer position.
  if (position === undefined && indexes.length === 1) return count;
  if (typeof position !== "number" || !indexes.includes(position))
    throw Error("normal_hq_ice_install_position_invalid");
  return position;
}

/** Shared physical placement, including the reserve binding and known identity. */
export function placeCorpIce(
  state: GameState,
  server: CorpServer,
  cardId: CardInstanceId,
  index: number,
): void {
  const known = state.cardInstances[cardId]?.iceReserve !== undefined;
  removeFromAllZones(state, cardId);
  insertCorpIceAtPosition(server, cardId, index);
  const card = state.cardInstances[cardId]!;
  card.faceup = false;
  card.rezzed = false;
  card.zone = { side: "corp", zone: "serverIce", serverId: server.id };
  if (known) card.publiclyKnownInstallation = true;
}

/** One topology mutation for execution and all conditional placement projections. */
export function insertCorpIceAtPosition(
  server: Pick<CorpServer, "ice">,
  cardId: CardInstanceId,
  index: number,
): void {
  if (
    !Number.isSafeInteger(index) ||
    index < 0 ||
    index > server.ice.length ||
    server.ice.includes(cardId)
  )
    throw Error("corp_ice_install_position_invalid");
  server.ice.splice(index, 0, cardId);
}
