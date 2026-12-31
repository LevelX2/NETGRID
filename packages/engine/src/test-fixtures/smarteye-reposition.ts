import { getLegalActions } from "../index";
import type { LegalAction } from "@netgrid/shared";
import { apply, onrV1Game, toRunnerTurn } from "./mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "./index-test-helpers";

export function walkingWallSmarteyeFixture(
  options: {
    outerRezzed?: boolean;
    innerRezzed?: boolean;
    smarteye?: boolean;
    oldDecision?: "decline" | "expose";
    unchangedTarget?: boolean;
  } = {},
) {
  const {
    outerRezzed = true,
    innerRezzed = false,
    smarteye = true,
    oldDecision = "decline",
    unchangedTarget = false,
  } = options;
  let state = toRunnerTurn(
    onrV1Game("smarteye-reposition-" + JSON.stringify(options)),
  );
  state.corp.credits = 20;
  state.runner.credits = 20;
  const smart = smarteye
    ? addInstalledRunnerProgramForTest(state, 277, "smarteye")
    : undefined;
  if (smart) state.runner.memoryUsed += 1;
  const inner = addRezzedCorpIceForTest(state, 439, "hq", "new-approach");
  Object.assign(state.cardInstances[inner]!, {
    faceup: innerRezzed,
    rezzed: innerRezzed,
  });
  const wall = addRezzedCorpIceForTest(state, 102, "hq", "walking-wall");
  Object.assign(state.cardInstances[wall]!, {
    faceup: outerRezzed,
    rezzed: outerRezzed,
  });
  const fixedOuter = unchangedTarget
    ? addRezzedCorpIceForTest(state, 467, "hq", "fixed-outer")
    : undefined;
  if (fixedOuter)
    Object.assign(state.cardInstances[fixedOuter]!, {
      faceup: false,
      rezzed: false,
    });
  const target = fixedOuter ?? inner;
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  let oldAction: LegalAction | undefined;
  if (state.activeSide === "runner") {
    oldAction = getLegalActions(state, "runner").find(
      (a) => a.payload?.approachIceExposeDecision === oldDecision,
    )!;
    state = apply(state, "runner", (a) => a.actionId === oldAction!.actionId);
    if (oldDecision === "expose")
      state = apply(
        state,
        "runner",
        (a) => a.payload?.approachIceExposeViewDecision === "finish",
      );
  }
  return { initial, state, oldAction, smart, wall, inner, target };
}

export function glacierSmarteyeFixture(
  mode: "leaves-hq" | "enters-hq" | "unrelated",
) {
  let state = toRunnerTurn(onrV1Game("glacier-smarteye-" + mode));
  state.corp.credits = 20;
  state.runner.credits = 20;
  const smart = addInstalledRunnerProgramForTest(state, 277, "glacier-smart");
  state.runner.memoryUsed += 1;
  const inner = addRezzedCorpIceForTest(state, 439, "hq", "glacier-current");
  Object.assign(state.cardInstances[inner]!, { faceup: false, rezzed: false });
  const glacier = addRezzedCorpIceForTest(
    state,
    15,
    mode === "leaves-hq" ? "hq" : "r1",
    "mobile-glacier",
  );
  const alternate = addRezzedCorpIceForTest(state, 440, "r2", "glacier-target");
  if (mode === "enters-hq") {
    // The target fort's current ICE is already rezzed, so Corp has the
    // regular start movement priority before this unactivated mobile source.
    Object.assign(state.cardInstances[inner]!, { faceup: true, rezzed: true });
    Object.assign(state.cardInstances[glacier]!, {
      faceup: false,
      rezzed: false,
    });
  }
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  if (state.activeSide === "runner")
    state = apply(
      state,
      "runner",
      (a) => a.payload?.approachIceExposeDecision === "decline",
    );
  const targetServer = mode === "enters-hq" ? "hq" : "r2";
  const move = getLegalActions(state, "corp").find(
    (a) =>
      a.source === glacier &&
      a.payload?.fortRunWindowAbility ===
        "move_self_to_outermost_position_on_other_fort" &&
      a.payload?.targetServerId === targetServer,
  )!;
  return {
    initial,
    state,
    smart,
    inner,
    glacier,
    alternate,
    targetServer,
    move,
  };
}
