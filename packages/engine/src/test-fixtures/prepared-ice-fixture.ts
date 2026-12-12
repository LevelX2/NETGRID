import type { GameState } from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  applyChoices,
  onrV1Game,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "./index-test-helpers";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function preparedIceFixture(installed = true, copies = 1) {
  const state = toRunnerTurn(onrV1Game("prepared-ice"));
  for (const id of [...state.runner.grip]) {
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.credits = 12;
  state.corp.credits = 12;
  const sources = Array.from({ length: copies }, (_, i) => {
    const id = "measurement_source_" + i;
    state.cardInstances[id] = {
      instanceId: id,
      definitionId: 1232,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: installed ? "rig" : "grip" },
      faceup: installed,
      rezzed: installed,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    (installed ? state.runner.rig.hardware : state.runner.grip).push(id);
    return id;
  });
  const ice = addRezzedCorpIceForTest(state, 465, "hq", "measurement_target");
  return { state, source: sources[0]!, sources, ice };
}
export function measureIce(
  state: GameState,
  source = "measurement_source_0",
  server = "hq",
  index = 0,
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.targetServerId === server &&
      a.payload.targetIceIndex === index,
  );
}
export function finishMeasurementReview(state: GameState) {
  return applyChoices(state, "runner", ["done"]);
}
export function encounterMeasuredIce(state: GameState, server = "hq") {
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (let n = 0; n < 15; n++) {
    if (state.run?.phase === "encounter_ice") return state;
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "rez_ice") ??
      actions.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!action)
      throw Error(
        "measurement_encounter_continuation_missing:" + state.timingPoint,
      );
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === action.actionId,
    );
  }
  throw Error("measurement_encounter_not_reached");
}
