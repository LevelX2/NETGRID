import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { printedCostOnPlayImplementation } from "../ability-engine/card-implementation-runtime-shared";
import { runnerHardwareTrashReplacement } from "../game/install/runner-hardware-trash-replacement";

export function onPlayInstalledCardCost(state: GameState, sourceId: string) {
  const instance = state.cardInstances[sourceId];
  const definition = instance && CARD_DEFINITIONS_BY_ID[instance.definitionId];
  const ability = definition && printedCostOnPlayImplementation(definition);
  const cost =
    ability?.costs !== "printed" && ability?.costs.additionalInstalledCardTrash;
  if (!cost) return undefined;
  if (
    definition?.side !== "runner" ||
    definition.type !== "event" ||
    cost.cardType !== "hardware" ||
    cost.amount !== 1
  )
    throw Error("on_play_installed_card_cost_contract_invalid");
  return cost;
}

export function onPlayInstalledCardCostTargets(
  state: GameState,
  sourceId: string,
): CardInstanceId[] {
  if (!onPlayInstalledCardCost(state, sourceId)) return [];
  return state.runner.rig.hardware
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.owner === "runner" &&
        card.controller === "runner" &&
        card.zone.side === "runner" &&
        card.zone.zone === "rig" &&
        CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "hardware" &&
        !runnerHardwareTrashReplacement(state, id)
      );
    })
    .sort();
}

export function boundOnPlayInstalledCardCost(
  state: GameState,
  action: LegalAction,
): CardInstanceId | undefined {
  const targets = action.costs.flatMap((c) =>
    c.trashInstalledCardId ? [c.trashInstalledCardId] : [],
  );
  if (!onPlayInstalledCardCost(state, action.source)) {
    if (targets.length || action.payload?.onPlayTrashCardId !== undefined)
      throw Error("on_play_installed_card_cost_unexpected");
    return;
  }
  const id = targets[0];
  if (
    action.type !== "play_event" ||
    action.side !== "runner" ||
    targets.length !== 1 ||
    !id ||
    action.payload?.onPlayTrashCardId !== id ||
    !onPlayInstalledCardCostTargets(state, action.source).includes(id)
  )
    throw Error("on_play_installed_card_cost_target_invalid");
  return id;
}
