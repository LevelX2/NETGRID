import { expect, it } from "vitest";
import { MOBIUS, mobiusFixture } from "../../test-fixtures/mw-mobius-fixture";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply, applyChoice, breakCurrentSubroutine, encounterIce,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const cont = (state: ReturnType<typeof mobiusFixture>["state"]) =>
  apply(state, "runner", (a) => a.type === "continue_run");

it("restarts the same run before sole Möbius, drops the pending ETR, and repeats neither offer nor new run", () => {
  const f = mobiusFixture(1);
  let state = encounterIce(f.state, "rd", MOBIUS);
  const runId = state.run?.runId,
    credits = state.runner.credits;
  state = cont(state);
  expect(state.pendingChoice?.source).toBe("subroutine.first_outermost_rewind");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.iceIds[0]);
  expect(state.run?.attackedServerId).toBe("rd");
  expect(state.run?.firstOutermostRewindEncounteredIds).toEqual([f.iceIds[0]]);
  expect(state.runner.credits).toBe(credits - 2);
  state = applyChoice(state, "runner", "restart_outermost");
  expect(state.run?.runId).toBe(runId);
  expect(state.run?.phase).toBe("movement");
  expect(state.run?.approachedIceId).toBe(f.iceIds[0]);
  expect(state.run?.encounteredIceId).toBeUndefined();
  state = cont(state);
  expect(state.run?.encounteredIceId).toBe(f.iceIds[0]);
  state = cont(state);
  expect(state.runner.credits).toBe(credits - 4);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run).toBeUndefined();
  assertCorpDiscardReplay(f.state, state);
});

it("retains the first-encounter option separately per installed copy and honours jack-out", () => {
  const f = mobiusFixture(2);
  let state = encounterIce(f.state, "rd", MOBIUS);
  const outer = f.iceIds[1],
    inner = f.iceIds[0];
  expect(state.run?.encounteredIceId).toBe(outer);
  state = breakCurrentSubroutine(state, 226, 1);
  state = breakCurrentSubroutine(state, 226, 2);
  state = cont(state);
  if (state.run?.phase === "movement") state = cont(state);
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === inner,
  );
  if (state.run?.phase === "movement") state = cont(state);
  expect(state.run?.encounteredIceId).toBe(inner);
  state = cont(state);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(inner);
  expect(state.run?.firstOutermostRewindEncounteredIds).toEqual([outer, inner]);
  state = applyChoice(state, "runner", "jack_out");
  expect(state.run).toBeUndefined();
  assertCorpDiscardReplay(f.state, state);
});
