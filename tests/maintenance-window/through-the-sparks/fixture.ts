import type { GameState } from "../../../packages/shared/src/index";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerCard, definitionId } from "../index-tampering/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";
export { apply, offer, assertReplay } from "../repair-reactive-group/fixture";
export {
  toAccess,
  finish,
  definitionId,
  addRunnerCard,
} from "../index-tampering/fixture";

export const eventId = "through_the_sparks";

export function fixture(hand = 4) {
  const state = toRunnerTurn(onrV1Game("through-the-sparks-native"));
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  addRunnerCard(state, 731, eventId);
  for (let i = 0; i < hand; i++)
    addRunnerCard(state, definitionId("R&D Interface"), "spark_hand_" + i);
  state.runner.credits = 0;
  state.corp.credits = 0;
  return state;
}
export function play(state: GameState, server = "hq") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === eventId &&
        a.payload?.serverId === server,
    ),
  );
}
