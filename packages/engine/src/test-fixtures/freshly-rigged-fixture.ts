import type { GameState } from "@netgrid/shared";
import { getLegalActions } from "../index";
import { PROGRAM_RESERVE_CHOICE } from "../game/run/open-program-reserve";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
} from "./mechanic-smoke-fixtures";
import { runnerInstallationRewardFixture } from "./runner-installation-reward-fixture";
import { passRootRezWindowBeforeAccessIfOpen } from "./index-test-helpers";

export function freshlyRiggedFixture(installed = true) {
  const f = runnerInstallationRewardFixture(0, false, 220, [
    { id: 1240, quantity: 3 },
    { id: 322, quantity: 1 },
    { id: 351, quantity: 1 },
  ]);
  const id = moveRunnerCardCopyToGrip(f.state, 1240);
  f.state.corp.credits = 0;
  if (installed)
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
  return { ...f, id };
}

export function freshlyRiggedFromHand() {
  const f = freshlyRiggedFixture(false);
  const hardware = moveRunnerCardCopyToGrip(f.state, 351);
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === hardware,
  );
  return f;
}

export function playFreshlyRigged(state: GameState, id: string, server = "hq") {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === id &&
      a.payload?.serverId === server,
  );
}

export function freshlyRiggedAccess(state: GameState) {
  for (let n = 0; n < 20; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    if (!state.run || state.run.phase === "access") return state;
    if (state.pendingChoice?.source === PROGRAM_RESERVE_CHOICE) {
      state = applyChoice(state, "runner", "decline");
    } else {
      state = apply(state, state.activeSide, (a) => a.type === "continue_run");
    }
  }
  throw Error("freshly_rigged_access_boundary_missing");
}

export function finishFreshlyRiggedRun(state: GameState) {
  for (let n = 0; n < 40 && state.run; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    const actions = getLegalActions(state, state.activeSide);
    const action = [
      "steal_agenda",
      "decline_trash",
      "no_action",
      "access_card",
      "continue_run",
      "decline_rez",
    ]
      .map((type) => actions.find((a) => a.type === type))
      .find(Boolean);
    if (!action)
      throw Error(
        "freshly_rigged_run_continuation_missing:" +
          actions.map((a) => a.type).join(","),
      );
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === action.actionId,
    );
  }
  if (state.run) throw Error("freshly_rigged_run_not_finished");
  return state;
}
