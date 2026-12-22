import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { apply, applyChoice, encounterIce } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { MOBIUS, mobiusFixture } from "../../../../engine/src/test-fixtures/mw-mobius-fixture";
import { runnerOutermostRewindSelection } from "./run-window-outermost-rewind";

it.each([
  [true, "restart_outermost"],
  [false, "jack_out"],
] as const)("selects the exact visible Möbius continuation (breakable=%s)", (withBreaker, expected) => {
  const f = mobiusFixture(1, withBreaker);
  let state = encounterIce(f.state, "rd", MOBIUS);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  const playerView = getPlayerView(state, "runner");
  const legalActions = getLegalActions(state, "runner");
  const selected = runnerOutermostRewindSelection({
    matchId: state.matchId,
    eventTail: [], difficulty: "hard", variationKey: state.seed,
    actionNumber: state.stateVersion, profileId: "maintenance-window-native",
    decisionId: `mobius:${state.stateVersion}`,
    side: "runner",
    playerView,
    legalActions,
  }, legalActions.find((a) => a.type === "resolve_choice")!);
  expect(selected).toEqual([expected]);
  state = applyChoice(state, "runner", expected);
  expect(state.run?.phase).toBe(withBreaker ? "movement" : undefined);
});
