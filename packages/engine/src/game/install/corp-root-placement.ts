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
  delete instance.maintenance;
  server.root.push(cardId);
  payInstallTimeRez?.();
  state.cardInstances[cardId] = {
    ...instance,
    faceup: rezzed,
    rezzed,
    zone: { side: "corp", zone: "serverRoot", serverId: server.id },
  };
}

export function canInstallCorpRootCardInServer(
  state: GameState,
  definition: CardDefinition,
  server: CorpServer,
  nodeToReplace?: CardInstanceId,
): boolean {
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
  const capacity = corpRootAgendaOrNodeCapacityInServer(state, server);
  const mainIds = corpRootMainCardIdsInServer(state, server);
  if (mainIds.length < capacity) return nodeToReplace === undefined;
  if (nodeToReplace !== undefined)
    return (
      definition.type === "asset" &&
      corpRootAssetIdsInServer(state, server).includes(nodeToReplace)
    );
  if (definition.type === "agenda") {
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
          cardImplementationForDefinitionId(instance.definitionId)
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

export function corpRemoteCanReceiveAgenda(
  state: GameState,
  server: CorpServer,
  hqAgendas: readonly CardDefinition[],
): boolean {
  if (hqAgendas.length > 0) {
    return hqAgendas.some((agenda) =>
      canInstallCorpRootCardInServer(state, agenda, server),
    );
  }
  return (
    server.kind === "remote" &&
    corpRootMainCardIdsInServer(state, server).length <
      corpRootAgendaOrNodeCapacityInServer(state, server)
  );
}
