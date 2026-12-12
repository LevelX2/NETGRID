import type { GameState, ServerId } from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  applyChoice,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";
import { iceReserveFixture, prepareIceReserve } from "./ice-reserve-fixture";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function sparePartReturnFixture(
  serverId: Exclude<ServerId, "new_remote"> = "hq",
  ready = true,
) {
  const f = iceReserveFixture();
  let state = ready
    ? prepareIceReserve(f.state, f.source, f.target, "hq")
    : f.state;
  if (ready && serverId !== "hq") {
    // Controlled starting board; the native run itself is not bypassed.
    state.corp.servers.find((s) => s.id === "hq")!.root = state.corp.servers
      .find((s) => s.id === "hq")!
      .root.filter((id) => id !== f.source);
    state.corp.servers.find((s) => s.id === serverId)!.root.push(f.source);
    state.cardInstances[f.source]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId,
    };
  }
  state = toRunnerTurnFromCorpMain(state);
  return { ...f, ...addSparePartRunEvent(state), serverId };
}
export function addSparePartRunEvent(state: GameState) {
  const event = "shipment_event";
  state.runner.grip.push(event);
  state.cardInstances[event] = {
    instanceId: event,
    definitionId: 1248,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = 10;
  return { state, event };
}
export function playSparePartRun(
  state: GameState,
  event: string,
  serverId = "hq",
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === event &&
      a.payload?.serverId === serverId,
  );
}
export function reachSparePartReturn(state: GameState): GameState {
  for (let n = 0; n < 60; n++) {
    if (!state.run) return state;
    if (
      state.pendingChoice?.source === "successful_run.return_spare_part" ||
      (state.run?.phase === "access" && !state.pendingChoice)
    )
      return state;
    if (state.pendingChoice) {
      if (!state.pendingChoice.options.some((o) => o.id === "decline"))
        throw Error(
          "unexpected_spare_part_fixture_choice:" + state.pendingChoice.source,
        );
      state = applyChoice(state, state.activeSide, "decline");
    } else {
      const action = getLegalActions(state, state.activeSide).find((a) =>
        ["continue_run", "decline_rez"].includes(a.type),
      );
      if (!action)
        throw Error("spare_part_fixture_progress_missing:" + state.timingPoint);
      state = apply(
        state,
        state.activeSide,
        (a) => a.actionId === action.actionId,
      );
    }
  }
  throw Error("spare_part_fixture_progress_bound");
}
export function removeSparePartForTest(state: GameState, target: string) {
  removeFromAllZones(state, target);
  state.corp.archives.push(target);
  Object.assign(state.cardInstances[target]!, {
    faceup: true,
    zone: { side: "corp", zone: "archives" },
  });
}
