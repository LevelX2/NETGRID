import type { CorpRunStartIceMoveTarget, GameState } from "@netgrid/shared";
import { mustServer } from "../state/card-server-lookup";

/** Shared physical transition. Callers own timing, capability and paid costs. */
export function relocateRezzedCorpIce(
  state: GameState,
  target: CorpRunStartIceMoveTarget,
): void {
  const origin = mustServer(state, target.sourceServerId),
    destination = mustServer(state, target.targetServerId);
  const ice = state.cardInstances[target.iceInstanceId];
  const exchanged = target.exchangedIceInstanceId
    ? state.cardInstances[target.exchangedIceInstanceId]
    : undefined;
  if (
    origin.id === destination.id ||
    origin.ice[target.sourceIcePosition] !== target.iceInstanceId ||
    ice?.definitionId !== target.iceDefinitionId ||
    !ice.rezzed ||
    ice.controller !== "corp" ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce" ||
    ice.zone.serverId !== origin.id ||
    (target.exchangedIceInstanceId
      ? !exchanged ||
        destination.ice[target.targetIcePosition] !== exchanged.instanceId ||
        exchanged.definitionId !== target.exchangedIceDefinitionId ||
        !exchanged.rezzed ||
        exchanged.controller !== "corp" ||
        exchanged.zone.side !== "corp" ||
        exchanged.zone.zone !== "serverIce" ||
        exchanged.zone.serverId !== destination.id
      : target.targetIcePosition !== destination.ice.length)
  )
    throw Error("rezzed_ice_relocation_binding_invalid");
  if (exchanged) {
    origin.ice[target.sourceIcePosition] = exchanged.instanceId;
    destination.ice[target.targetIcePosition] = ice.instanceId;
    exchanged.zone = { side: "corp", zone: "serverIce", serverId: origin.id };
  } else {
    origin.ice.splice(target.sourceIcePosition, 1);
    destination.ice.push(ice.instanceId);
  }
  ice.zone = { side: "corp", zone: "serverIce", serverId: destination.id };
}
