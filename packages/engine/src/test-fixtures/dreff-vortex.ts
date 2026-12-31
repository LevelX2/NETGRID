import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "./index-test-helpers";

/** Prepared cards, then only native decisions. The first Vortex is actually
 * passed before Dreff creates the temporary encounter. */
export function dreffVortexFixture(destination: "r1" | "r3") {
  let state = toRunnerTurn(onrV1Game("dreff-vortex-" + destination));
  state.corp.credits = 30;
  state.runner.credits = 30;
  const inner = addRezzedCorpIceForTest(state, 19, "r1", "inner-vortex");
  const outer = addRezzedCorpIceForTest(state, 439, "r1", "outer-unrezzed");
  Object.assign(state.cardInstances[outer]!, { faceup: false, rezzed: false });
  const dreff = addRezzedCorpRootForTest(state, 570, "r1", "dreff");
  const temporary = addCorpCardToHqForTest(state, 19, "temporary-vortex");
  const secret = addCorpCardToHqForTest(state, 435, "unrelated-secret");
  const intermediate = addRezzedCorpIceForTest(
    state,
    19,
    "r2",
    "redirect-vortex",
  );
  const twin = addRezzedCorpIceForTest(state, 19, "r3", "same-name-other");
  const otherRoot = addRezzedCorpRootForTest(state, 30, "r3", "other-target");
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  for (let i = 0; i < 4 && state.run?.encounteredIceId !== inner; i++)
    state = progressDreffVortex(state);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = applyChoice(state, "corp", "decline");
  for (let i = 0; i < 4 && state.run?.lastIcePassage?.iceId !== inner; i++)
    state = progressDreffVortex(state);
  const passage = structuredClone(state.run!.lastIcePassage!);
  for (let i = 0; i < 4 && !state.pendingChoice; i++)
    state = progressDreffVortex(state);
  const chosen = state.pendingChoice!.options.find(
    (o) => o.value === temporary,
  )!;
  const encounter = applyChoice(state, "corp", chosen.id);
  const opened = apply(encounter, "runner", (a) => a.type === "continue_run");
  return {
    initial,
    encounter,
    opened,
    passage,
    inner,
    temporary,
    intermediate,
    twin,
    secret,
    targetIce: destination === "r1" ? inner : twin,
    targetRoot: destination === "r1" ? dreff : otherRoot,
  };
}

export function progressDreffVortex(state: GameState) {
  return apply(
    state,
    state.activeSide,
    (a) => a.type === "continue_run" || a.type === "decline_rez",
  );
}
