import type {
  CardDefinition,
  CardInstanceId,
  CorpServer,
  GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  corpRootAssetIdsInServer,
  corpRootMainCardIdsInServer,
  definitionFor,
} from "../state/card-server-lookup";

/** Canonical root placement; an install-time rez is paid after attachment, before activation. */
export function placeCorpRoot(
  state: GameState,
  cardId: CardInstanceId,
  server: CorpServer,
  rezzed: boolean,
  payInstallTimeRez?: () => void,
): void {
  const instance = state.cardInstances[cardId];
  if (!instance || server.root.includes(cardId))
    throw Error("corp_root_placement_invalid");
  if (violatesFortLimit(state, server, instance.definitionId))
    throw Error("corp_root_one_per_fort_violation");
  const implementation = cardImplementationForDefinitionId(
    instance.definitionId,
  );
  if (implementation?.scoreRestriction) {
    if (!Number.isSafeInteger(state.turnSerial) || state.turnSerial! < 0)
      throw Error("agenda_installation_turn_receipt_invalid");
    instance.installedAtTurnSerial = state.turnSerial!;
  }
  delete instance.maintenance;
  server.root.push(cardId);
  payInstallTimeRez?.();
  state.cardInstances[cardId] = {
    ...instance,
    faceup:
      rezzed ||
      implementation?.installCapabilities?.some(
        (capability) => capability.kind === "expose_corp_root_on_install",
      ) === true,
    rezzed,
    zone: { side: "corp", zone: "serverRoot", serverId: server.id },
  };
}

function violatesFortLimit(state: GameState, server: CorpServer, id: number) {
  return (
    cardImplementationForDefinitionId(id)?.installCapabilities?.some(
      (c) => c.kind === "one_per_fort",
    ) && server.root.some((other) => definitionFor(state, other).id === id)
  );
}

export function canInstallCorpRootCardInServer(
  state: GameState,
  definition: CardDefinition,
  server: CorpServer,
  nodeToReplace?: CardInstanceId,
): boolean {
  if (violatesFortLimit(state, server, definition.id)) return false;
  const installCapabilities =
    cardImplementationForDefinitionId(definition.id)?.installCapabilities ?? [];
  if (
    installCapabilities.some(
      (capability) => capability.kind === "install_only_in_hq",
    ) &&
    server.id !== "hq"
  )
    return false;
  if (
    installCapabilities.some(
      (capability) => capability.kind === "install_only_in_hq_or_rd",
    ) &&
    server.id !== "hq" &&
    server.id !== "rd"
  )
    return false;
  if (
    installCapabilities.some(
      (capability) =>
        capability.kind === "install_only_inside_subsidiary_data_fort",
    ) &&
    server.kind !== "remote"
  )
    return false;
  if (definition.type === "upgrade")
    return nodeToReplace === undefined && server.kind !== "archives";
  if (server.kind !== "remote") return false;
  if (definition.type !== "agenda" && definition.type !== "asset") return false;
  return canPlaceAgendaOrAsset(state, server, definition.type, nodeToReplace);
}

function canPlaceAgendaOrAsset(
  state: GameState,
  server: CorpServer,
  type: "agenda" | "asset",
  nodeToReplace?: CardInstanceId,
): boolean {
  const capacity = corpRootAgendaOrNodeCapacityInServer(state, server);
  const mainIds = corpRootMainCardIdsInServer(state, server);
  if (mainIds.length < capacity) return nodeToReplace === undefined;
  if (nodeToReplace !== undefined)
    return (
      type === "asset" &&
      corpRootAssetIdsInServer(state, server).includes(nodeToReplace)
    );
  if (type === "agenda") {
    const hasAgenda = server.root.some(
      (id) => definitionFor(state, id).type === "agenda",
    );
    return !hasAgenda && corpRootAssetIdsInServer(state, server).length > 0;
  }
  return false;
}

export function corpRootAgendaOrNodeCapacityInServer(
  state: GameState,
  server: CorpServer,
): number {
  return (
    1 +
    server.root.reduce((sum, cardId) => {
      const instance = state.cardInstances[cardId];
      if (
        instance?.zone.side !== "corp" ||
        instance.zone.zone !== "serverRoot" ||
        instance.zone.serverId !== server.id
      )
        return sum;
      return (
        sum +
        (
          cardImplementationForDefinitionId(definitionFor(state, cardId).id)
            ?.fortCapacityModifiers ?? []
        )
          .filter(
            (modifier) =>
              modifier.kind === "additional_agenda_or_node_slot_inside_fort" &&
              modifier.activeWhile === "installed",
          )
          .reduce((innerSum, modifier) => innerSum + modifier.amount, 0)
      );
    }, 0)
  );
}

export function corpRemoteAgendaPlacement(
  state: GameState,
  server: CorpServer,
  hqAgendas: readonly CardDefinition[],
) {
  // A prepared fort may wait for a future agenda. A legal overwrite is
  // not a spare slot: it removes the assets before their effects can help.
  const canReceiveAgenda =
    server.kind === "remote" &&
    (hqAgendas.length === 0
      ? canPlaceAgendaOrAsset(state, server, "agenda")
      : hqAgendas.some((agenda) =>
          canInstallCorpRootCardInServer(state, agenda, server),
        ));
  const replacesAssets =
    canReceiveAgenda &&
    corpRootMainCardIdsInServer(state, server).length >=
      corpRootAgendaOrNodeCapacityInServer(state, server);
  return { canReceiveAgenda, replacesAssets };
}
