import type { CardInstance, CardInstanceId, GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";

export function withoutVariableIceState(instance: CardInstance): CardInstance {
  const { variableIceState: _variableIceState, ...rest } = instance;
  void _variableIceState;
  return rest;
}

/** Current rule eligibility, separate from any printed donor restrictions. */
export function canDerezInstalledCorpIce(state: GameState, id: CardInstanceId) {
  const c = state.cardInstances[id];
  return (
    c?.rezzed === true &&
    c.controller === "corp" &&
    CARD_DEFINITIONS_BY_ID[c.definitionId]?.type === "ice" &&
    c.zone.side === "corp" &&
    c.zone.zone === "serverIce" &&
    state.corp.servers.some(
      (s) =>
        c.zone.zone === "serverIce" &&
        s.id === c.zone.serverId &&
        s.ice.includes(id),
    )
  );
}

export function derezInstalledCorpIce(state: GameState, id: CardInstanceId) {
  if (!canDerezInstalledCorpIce(state, id))
    throw Error("corp_ice_derez_cost_not_legal");
  state.cardInstances[id] = {
    ...withoutVariableIceState(state.cardInstances[id]!),
    rezzed: false,
    faceup: false,
  };
}
