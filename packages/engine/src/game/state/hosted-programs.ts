import type { CardDefinitionId, CardInstanceId, GameState, PublicRigLoss } from "@netgrid/shared";
import { departedDeckHost } from "../../mechanics/runner-deck-host-state";
import { definitionFor } from "./card-server-lookup";

export type HostedProgram = {
  id: CardInstanceId;
  cardDefinitionId: CardDefinitionId | null;
  hostDefinitionId: CardDefinitionId | null;
};

// A replacement can turn a hidden program face up before the loss.
// Apply the same visibility rule to the program and its immediate host.
export function isPublicTrashTarget(
  state: GameState, id: CardInstanceId, concealed?: readonly CardInstanceId[],
) {
  return state.cardInstances[id]?.faceup === true && !concealed?.includes(id);
}

// Snapshot membership, not a prediction of which cards will leave. Keep the
// physical identity private until each caller has checked the actual zone.
export function programsOnTargets(
  state: GameState, targets: ReadonlySet<CardInstanceId>, concealed?: readonly CardInstanceId[],
) {
  const programs: HostedProgram[] = [];
  for (const card of Object.values(state.cardInstances)) {
    if (!card.hostedOn) continue;
    const zone = card.zone;
    if (zone.zone !== "rig" && !(zone.zone === "set_aside" && zone.visibility === "public")) continue;
    let host: CardInstanceId | undefined = card.hostedOn;
    while (host && !targets.has(host)) host = state.cardInstances[host]!.hostedOn;
    if (!host) continue;
    if (!card.installedAsRunnerProgram && definitionFor(state, card.instanceId).type !== "program") continue;
    const parent = state.cardInstances[card.hostedOn]!;
    programs.push({
      id: card.instanceId,
      cardDefinitionId: isPublicTrashTarget(state, card.instanceId, concealed) ? card.definitionId : null,
      hostDefinitionId: isPublicTrashTarget(state, card.hostedOn, concealed) ? parent.definitionId : null,
    });
  }
  return programs;
}

// Snapshot public identities before the moves. A targeted Deck can leave
// with its host. Return and prevention are not losses, even if selected.
export function captureRigLosses(
  state: GameState, ids: readonly CardInstanceId[], concealed?: readonly CardInstanceId[],
) {
  // A prevention window can include hosted programs as separate targets.
  // Capture the same physical set without a window and after a replacement
  // has moved a program onto a drive that is itself about to leave.
  const programs = programsOnTargets(state, new Set(ids), concealed);
  const hosted = new Set(programs.map(program => program.id));
  const targets = [
    ...ids.filter(id => !hosted.has(id)).map(id => {
      const card = state.cardInstances[id]!;
      const hardware = state.runner.rig.hardware.includes(id);
      const host = !hardware && card.hostedOn;
      return {
        id,
        type: hardware ? "hardware" as const : "program" as const,
        cardDefinitionId: isPublicTrashTarget(state, id, concealed) ? card.definitionId : null,
        ...(host && { hostDefinitionId: isPublicTrashTarget(state, host, concealed)
          ? state.cardInstances[host]!.definitionId : null }),
      };
    }),
    ...programs.map(program => ({ ...program, type: "program" as const })),
  ];
  return () => {
    const lost: PublicRigLoss[] = [];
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
    return lost;
  };
}
