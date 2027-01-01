import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import type {
  AccessRigTrashOrigin, CardInstanceId, GameState, PublicEventPayload,
} from "@netgrid/shared";

import { captureRigLosses } from "../state/hosted-programs";

type Receipt = NonNullable<PublicEventPayload["accessRigTrash"]>;
const receipts = new WeakMap<GameState, Receipt>();

export function accessRigOrigin(state: GameState, source: CardInstanceId): AccessRigTrashOrigin {
  const { zone, definitionId } = state.cardInstances[source]!;
  if (!isCorpRootZone(zone))
    throw Error("access_rig_trash_source_not_installed");
  return { sourceDefinitionId: definitionId, serverId: zone.serverId };
}

export function recordAccessRigTrash(state: GameState, receipt: Receipt) {
  receipts.set(state, receipt);
}

// Only the matching imminent event carries the public access into later
// decisions. Do not treat a numeric cause from an unrelated effect as public.
export function accessRigProtection(state: GameState, source: number): AccessRigTrashOrigin | undefined {
  const receipt = receipts.get(state);
  if (receipt?.step === "protection" && receipt.sourceDefinitionId === source)
    return { sourceDefinitionId: source, serverId: receipt.serverId };
}

export function captureRigTrash(
  state: GameState, origin: AccessRigTrashOrigin, ids: readonly CardInstanceId[],
  concealed?: readonly CardInstanceId[],
) {
  const losses = captureRigLosses(state, ids, concealed);
  return () => recordAccessRigTrash(state, { ...origin, step: "resolved", lost: losses() });
}

export function publicAccessRigTrash(state: GameState) {
  const accessRigTrash = receipts.get(state);
  if (accessRigTrash) return { accessRigTrash };
}
