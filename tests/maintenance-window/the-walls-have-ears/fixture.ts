import { getLegalActions } from "../../../packages/engine/src/index";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState, ServerId } from "../../../packages/shared/src/index";
import { addRunnerCard, definitionId } from "../index-tampering/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { addRunnerCard, definitionId };

export function fixture(copies = 1) {
  let state = toRunnerTurn(onrV1Game("walls-have-ears"));
  for (const id of state.corp.archives) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.cardInstances[id]!.faceup = false;
  }
  state.corp.archives = [];
  state.runner.credits = 20;
  state.runner.clicks = 8;
  for (let n = 0; n < copies; n++) {
    const id = "walls_" + n;
    addRunnerCard(state, 698, id);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  return state;
}

export function start(state: GameState, serverId: ServerId = "archives") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
}

export function reachWindow(state: GameState) {
  for (let n = 0; n < 20; n++) {
    if (
      !state.run ||
      state.pendingChoice ||
      state.run.hiddenRunnerResourceAccessStartServerId ||
      state.run.breach
    )
      return state;
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run");
    if (!action)
      throw Error("No native run continuation: " + JSON.stringify(actions));
    state = apply(state, action);
  }
  throw Error("Access-start window not reached");
}

export function look(state: GameState, source = "walls_0") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
}
