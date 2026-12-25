import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { withPublicInstallations } from "../state/public-installation";
import {
  hiddenRunnerResourceSlotId,
  hiddenVisibleCardId,
} from "./hidden-card-slot";

/** Positions count visible cards only. A face-down Archives card cannot
 * change the name of a face-up neighbour. Never infer ownership from a zone:
 * stolen agendas are Corp cards in the Runner's score area. */
export function publicCardReferences(state: GameState, viewer?: Side) {
  const slots = new Map<CardInstanceId, string>();
  const named = withPublicInstallations(state);
  function put(id: string, value: string) {
    if (viewer === undefined || state.cardInstances[id]?.owner !== viewer)
      slots.set(id, value);
  }
  for (const side of ["corp", "runner"] as const) {
    put(state[side].identity, side + "-identity");
    state[side].scoreArea.forEach((id, i) =>
      put(id, side + "-score-" + (i + 1)),
    );
  }
  state.runner.heap.forEach((id, i) => put(id, "heap-" + (i + 1)));
  let open = 0;
  for (const id of state.corp.archives)
    if (state.cardInstances[id]?.faceup) put(id, "archives-" + ++open);
  for (const fort of state.corp.servers)
    for (const id of [...fort.ice, ...fort.root])
      put(id, named.cardInstances[id]!.publicInstallation!);
  for (const id of runnerInstalledCardIds(state)) {
    if (state.cardInstances[id]!.owner === viewer) continue;
    put(
      id,
      isConcealedRunnerResource(state, id)
        ? hiddenRunnerResourceSlotId(state, id)
        : named.cardInstances[id]!.publicInstallation!,
    );
  }
  if (state.specialZones)
    for (const ids of [
      state.specialZones.setAside,
      state.specialZones.removedFromGame,
    ])
      for (const id of ids) put(id, hiddenVisibleCardId(state, id));
  return slots;
}
