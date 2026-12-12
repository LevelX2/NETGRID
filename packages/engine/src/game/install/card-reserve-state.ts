import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardReserveTargets } from "../../ability-engine/card-reserve-facts";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";

/** Both successful-run and activated callers use this mutation, also in quotes. */
export function placeCardInReserve(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
): void {
  if (
    !cardReserveTargets(state, sourceId).includes(targetId) ||
    !Number.isSafeInteger(state.turnSerial)
  )
    throw Error("card_reserve_placement_invalid");
  removeFromAllZones(state, targetId);
  ensureSpecialZones(state).setAside.push(targetId);
  const card = state.cardInstances[targetId]!;
  delete card.hostedOn;
  delete card.counters;
  delete card.maintenance;
  delete card.tapped;
  state.cardInstances[targetId] = {
    ...card,
    faceup: true,
    rezzed: false,
    zone: { side: "special", zone: "set_aside", visibility: "public" },
    programReserve: {
      sourceCardId: sourceId,
      preparedTurnSerial: state.turnSerial!,
    },
  };
}
