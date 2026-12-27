import type {
  AccessRigTrashOrigin, CardInstanceId, GameState, PublicEventPayload,
} from "@netgrid/shared";

import { departedDeckHost } from "../../mechanics/runner-deck-host-state";
import { isPublicTrashTarget, programsOnTargets } from "../state/hosted-programs";

type Receipt = NonNullable<PublicEventPayload["accessRigTrash"]>;
type Result = Extract<Receipt, { step: "resolved" }>;
const receipts = new WeakMap<GameState, Receipt>();

export function accessRigOrigin(state: GameState, source: CardInstanceId): AccessRigTrashOrigin {
  const { zone, definitionId } = state.cardInstances[source]!;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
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

// Snapshot public identities before the moves. A targeted Deck can leave
// with its host. Return and prevention are not losses, even if selected.
export function captureRigTrash(
  state: GameState, origin: AccessRigTrashOrigin, ids: readonly CardInstanceId[],
  concealed?: readonly CardInstanceId[],
) {
  // A prevention window can include hosted programs as separate targets.
  // Capture the same physical set without a window and after a replacement
  // has moved a program onto a drive that is itself about to leave.
  const programs = programsOnTargets(state, new Set(ids), concealed);
  const hosted = new Set(programs.map(program => program.id));
  const targets = [
    ...ids.filter(id => !hosted.has(id)).map(id => {
      const card = state.cardInstances[id]!;
      return {
        id,
        type: state.runner.rig.hardware.includes(id) ? "hardware" as const : "program" as const,
        cardDefinitionId: isPublicTrashTarget(state, id, concealed) ? card.definitionId : null,
      };
    }),
    ...programs.map(program => ({ ...program, type: "program" as const })),
  ];
  return () => {
    const lost: Result["lost"] = [];
    for (const { id, ...target } of targets) {
      const zone = state.cardInstances[id]!.zone;
      if (zone.zone === "heap" || (zone.zone === "removed_from_game" && zone.visibility === "public")) {
        const host = target.type === "hardware" ? departedDeckHost(state, id) : undefined;
        lost.push({ ...target, ...(host === undefined ? {} : { hostDefinitionId: host }), destination: zone.zone });
      }
    }
    // Never publish the physical ordering of targets in a rig.
    lost.sort((a, b) => Number(a.type === "program") - Number(b.type === "program") ||
      (a.cardDefinitionId ?? 0) - (b.cardDefinitionId ?? 0) ||
      Number(a.destination === "heap") - Number(b.destination === "heap") ||
      (a.hostDefinitionId ?? 0) - (b.hostDefinitionId ?? 0) ||
      Number(a.hostDefinitionId === null) - Number(b.hostDefinitionId === null));
    recordAccessRigTrash(state, { ...origin, step: "resolved", lost });
  };
}

export function publicAccessRigTrash(state: GameState) {
  const accessRigTrash = receipts.get(state);
  if (accessRigTrash) return { accessRigTrash };
}
