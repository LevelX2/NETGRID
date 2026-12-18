import type { CardInstanceId, GameState } from "@netgrid/shared";
import { programReserveBinding } from "./program-reserve-state";

export type RunnerInstallationOrigin = {
  cardId: CardInstanceId;
  definitionId: number;
  turnSerial: number;
  stateVersion: number;
  origin: "heap" | "spare_parts" | "grip" | "other";
};

/** Capture immediately before removal, after any payment/MU continuation.
 * The target remains in its real source zone until that point. */
export function captureRunnerInstallationOrigin(
  state: GameState,
  cardId: CardInstanceId,
): RunnerInstallationOrigin {
  const card = state.cardInstances[cardId];
  if (!card || !Number.isSafeInteger(state.turnSerial) || state.turnSerial! < 0)
    throw Error("runner_installation_origin_unbound");
  const reserve = programReserveBinding(state, cardId);
  const heap = card.zone.side === "runner" && card.zone.zone === "heap";
  const grip = card.zone.side === "runner" && card.zone.zone === "grip";
  if (grip && !state.runner.grip.includes(cardId))
    throw Error("runner_installation_origin_grip_mismatch");
  if (heap && !state.runner.heap.includes(cardId))
    throw Error("runner_installation_origin_heap_mismatch");
  return {
    cardId,
    definitionId: card.definitionId,
    turnSerial: state.turnSerial!,
    stateVersion: state.stateVersion,
    origin:
      card.controller !== "runner"
        ? "other"
        : reserve
          ? "spare_parts"
          : heap
            ? "heap"
            : grip
              ? "grip"
              : "other",
  };
}
