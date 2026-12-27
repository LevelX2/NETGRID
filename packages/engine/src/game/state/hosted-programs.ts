import type { CardDefinitionId, CardInstanceId, GameState } from "@netgrid/shared";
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
