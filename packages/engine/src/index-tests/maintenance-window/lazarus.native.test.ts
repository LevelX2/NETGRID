import { enterEncounterFromMovementWindow } from "../../test-fixtures/index-test-helpers";
import { expect, it } from "vitest";
import { getPlayerView, validateGameState } from "../../index";
import {
  apply,
  assertReplay,
  choose,
  encounter,
  fixture,
  offer,
  protect,
  threaten,
} from "../../../../../tests/maintenance-window/bodyguard/fixture";

const LAZARUS = 1325;
const PROGRAM = 224;
const amount = (state: ReturnType<typeof fixture>["state"], id: string) =>
  state.cardInstances[id]!.counters?.emergency_power ?? 0;

function repeatedEncounter(
  f: ReturnType<typeof fixture>,
  state: typeof f.state,
) {
  if (!state.cardInstances[f.ice]?.rezzed) return encounter({ ...f, state });
  const started = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  let entered = enterEncounterFromMovementWindow(started);
  if (
    entered.pendingChoice?.source ===
    "ice_encounter.optional_counter_subroutine"
  )
    entered = choose(entered, "use");
  return entered;
}

it("pays one marker per prevented program trash, ends the run only after the actual prevention, and retains MU", () => {
  const f = fixture([LAZARUS, PROGRAM]);
  const source = f.installed[LAZARUS]![0]!;
  const target = f.installed[PROGRAM]![0]!;
  const before = structuredClone(f.state);
  let state = f.state;
  const memory = getPlayerView(state, "runner").own.memoryLimit;
  expect(memory).toBe(8);
  expect(amount(state, source)).toBe(3);
  for (const remaining of [2, 1, 0]) {
    const threatened = threaten(repeatedEncounter(f, state), target);
    expect(amount(threatened, source)).toBe(remaining + 1);
    expect(threatened.run?.encounteredIceId).toBe(f.ice);
    expect(threatened.runner.rig.programs).toContain(target);
    expect(threatened.runner.heap).not.toContain(target);
    state = protect(threatened, source, target);
    expect(amount(state, source)).toBe(remaining);
    expect(state.runner.rig.programs).toContain(target);
    expect(state.runner.heap).not.toContain(target);
    expect(state.cardInstances[target]?.zone).toEqual(threatened.cardInstances[target]?.zone);
    expect(state.runner.rig.hardware).toContain(source);
    expect(state.run).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(memory);
  }
  state = threaten(repeatedEncounter(f, state), target);
  expect(state.runner.heap).toContain(target);
  expect(state.runner.rig.programs).not.toContain(target);
  expect(state.cardInstances[target]?.zone).toEqual({ side: "runner", zone: "heap" });
  expect(state.pendingChoice).toBeUndefined();
  expect(validateGameState(state).ok).toBe(true);
  assertReplay(before, state);
});

it("declining keeps all counters and lets the chosen program be trashed", () => {
  const f = fixture([LAZARUS, PROGRAM]);
  const source = f.installed[LAZARUS]![0]!;
  const target = f.installed[PROGRAM]![0]!;
  const before = structuredClone(f.state);
  const state = choose(threaten(encounter(f), target), "pass");
  expect(amount(state, source)).toBe(3);
  expect(state.runner.heap).toContain(target);
  expect(state.run).toBeDefined();
  assertReplay(before, state);
});
