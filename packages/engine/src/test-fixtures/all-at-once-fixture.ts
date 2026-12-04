import type { GameState } from "@netgrid/shared";
import { getLegalActions } from "../index";
import { apply, onrV1Game, toRunnerTurn } from "./mechanic-smoke-fixtures";

export function addAllAtOnceGripCard(
  state: GameState,
  definitionId: number,
  id: string,
) {
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return id;
}

export function allAtOnceFixture() {
  let state = toRunnerTurn(onrV1Game("all-at-once"));
  state.runner.credits = 20;
  state.corp.credits = 0;
  const source = addAllAtOnceGripCard(state, 701, "all_at_once");
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { state, source };
}

export function activateAllAtOnce(
  state: GameState,
  server = "hq",
  source = "all_at_once",
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.serverId === server,
  );
}

export function advanceAllAtOnceRun(state: GameState) {
  for (let n = 0; n < 30; n++) {
    if (!state.run || state.pendingChoice || state.run.breach) return state;
    const type = state.activeSide === "corp" ? "decline_rez" : "continue_run";
    const action = getLegalActions(state, state.activeSide).find(
      (a) => a.type === type,
    );
    if (!action)
      throw Error(`Missing native run continuation at ${state.timingPoint}`);
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === action.actionId,
    );
  }
  throw Error("Run did not reach its next decision boundary");
}

export function jackOutAllAtOnceRun(state: GameState) {
  for (let n = 0; n < 30; n++) {
    if (!state.run) return state;
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "jack_out") ??
      actions.find(
        (a) =>
          a.type ===
          (state.activeSide === "corp" ? "decline_rez" : "continue_run"),
      );
    if (!action) throw Error(`Missing native run exit at ${state.timingPoint}`);
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === action.actionId,
    );
  }
  throw Error("Run did not end");
}
