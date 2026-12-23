import {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  type GameState,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  applyChoices,
  onrV1Game,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "./index-test-helpers";

export function untilItSmokesFixture(
  server: "hq" | "rd" = "hq",
  lampCount = 1,
) {
  const state = toRunnerTurn(onrV1Game(`until-it-smokes-${server}`));
  const eventId = "until_it_smokes";
  state.runner.grip.push(eventId);
  state.cardInstances[eventId] = {
    instanceId: eventId,
    definitionId: 692,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = 20;
  state.corp.credits = 0;
  const lamps = Array.from({ length: lampCount }, (_, index) =>
    addInstalledRunnerProgramForTest(state, 679, `smoke_lamp_${index}`),
  );
  state.runner.memoryUsed = lampCount;
  const ice = addRezzedCorpIceForTest(state, 465, server, "smoke_ice");
  state.cardInstances[ice]!.rezzed = false;
  state.cardInstances[ice]!.faceup = false;
  return { state, eventId, lamps, ice, server };
}

export function playUntilItSmokes(
  state: GameState,
  server: "hq" | "rd" = "hq",
) {
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "play_event" &&
      action.source === "until_it_smokes" &&
      action.payload?.serverId === server,
  );
}

export function resolveSmokeExposure(state: GameState, use = true) {
  for (let count = 0; count < 12; count++) {
    const choice = state.pendingChoice;
    if (choice?.source === RUNNER_RUN_START_EXPOSURE_SOURCE) {
      state = applyChoices(state, "runner", use ? [choice.options[0]!.id] : []);
    } else if (
      isChoiceSourceOf(choice?.source, "p3_36.expose_installed_card_review")
    ) {
      state = applyChoices(state, "runner", ["done"]);
    } else {
      return state;
    }
  }
  throw new Error("Unfinished native run-start exposure");
}

export function advanceSmokeRunToAccess(state: GameState) {
  for (let count = 0; count < 30; count++) {
    if (!state.run || state.pendingChoice || state.run.breach) return state;
    const actions = getLegalActions(state, state.activeSide);
    const action = actions.find(
      (a) =>
        a.type ===
        (state.activeSide === "corp" ? "decline_rez" : "continue_run"),
    );
    if (!action)
      throw new Error(`Missing native run continuation: ${state.timingPoint}`);
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === action.actionId,
    );
  }
  throw new Error("Native run did not reach access");
}
