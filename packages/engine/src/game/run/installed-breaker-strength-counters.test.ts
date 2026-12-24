import { expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  fixture,
  temporaryFixture,
  offer,
  apply,
  choose,
  assertReplay,
} from "../../../../../tests/chrysalid-matrix/little-blinking-light/fixture";
import { addInstalledBreakerStrengthCounters } from "./installed-breaker-strength-counters";
import { projectPrintedSubroutines } from "../../../../cards/src/engine/card-spec-engine-projections";
import * as printed from "../../ability-engine/printed-subroutine-implementations";
import { cardSpec } from "../../../../cards/src/specs/chrysalid-matrix/cm_c027_little-blinking-light.card-spec";
import { removeFromAllZones } from "../state/zone-mutation";

it("offers every installed breaker, including one not used against this sentry, and persists the marker after run end", () => {
  const f = fixture([266, 226, 224]);
  const codecracker = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 226,
  )!;
  const otherBreaker = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 266,
  )!;
  const nonBreaker = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 224,
  )!;
  let s = apply(f.state, offer(f.state, "runner", "continue_run"));
  expect(s.pendingChoice?.side).toBe("corp");
  expect(s.pendingChoice!.options.map((o) => String(o.value)).sort()).toEqual(
    [codecracker, otherBreaker].sort(),
  );
  expect(s.run!.encounteredIceId).toBe(f.ice);
  expect(s.run!.resolvedSubroutineIndexes).toContain(0);
  s = choose(s, codecracker);
  expect(s.cardInstances[otherBreaker]!.counters?.breaker_strength_penalty ?? 0).toBe(0);
  expect(s.cardInstances[nonBreaker]!.counters?.breaker_strength_penalty ?? 0).toBe(0);
  expect(s.cardInstances[codecracker]!.counters).toEqual({
    breaker_strength_penalty: 1,
  });
  expect(
    getPlayerView(s, "runner").own.rig!.find(
      (c) => c.instanceId === codecracker,
    )?.strength,
  ).toBe(-1);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[codecracker]!.counters?.breaker_strength_penalty).toBe(
    1,
  );
  assertReplay(f.before, s);
});

it.each([0, 1])("keeps subroutine %i independently breakable", (broken) => {
  const f = fixture([266]);
  const target = f.state.runner.rig.programs[0]!;
  let s = apply(
    f.state,
    offer(
      f.state,
      "runner",
      "break_subroutine",
      (a) => a.payload?.subroutineIndex === broken,
    ),
  );
  s = apply(s, offer(s, "runner", "continue_run"));
  if (broken === 0) {
    expect(s.pendingChoice).toBeUndefined();
    expect(s.run).toBeUndefined();
    expect(
      s.cardInstances[target]!.counters?.breaker_strength_penalty ?? 0,
    ).toBe(0);
  } else {
    expect(s.pendingChoice).toBeDefined();
    s = choose(s, target);
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.run?.phase).toBe("movement");
    expect(s.cardInstances[target]!.counters?.breaker_strength_penalty).toBe(1);
  }
  assertReplay(f.before, s);
});

it("resolves an empty target set without suppressing the next run-ending subroutine", () => {
  const f = fixture([]);
  const s = apply(f.state, offer(f.state, "runner", "continue_run"));
  expect(s.pendingChoice).toBeUndefined();
  expect(s.run).toBeUndefined();
  expect(s.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        subroutineType: "add_icebreaker_strength_penalty",
        amount: 0,
      }),
      expect.objectContaining({
        subroutineType: "end_the_run",
        endedRun: true,
      }),
    ]),
  );
  assertReplay(f.before, s);
});

it("resolves copied subroutines in order with separate targets and cumulative permanent counters", () => {
  const f = fixture([266, 226]);
  f.state.cardInstances[f.ice]!.counters = { mark: 2 };
  const before = structuredClone(f.state);
  let s = f.state;
  const [first, second] = s.runner.rig.programs;
  for (const target of [first!, second!, first!]) {
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.pendingChoice).toBeDefined();
    s = choose(s, target);
  }
  expect(s.cardInstances[first!]!.counters?.breaker_strength_penalty).toBe(2);
  expect(s.cardInstances[second!]!.counters?.breaker_strength_penalty).toBe(1);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[first!]!.counters?.breaker_strength_penalty).toBe(2);
  assertReplay(before, s);
});

it("rejects stale, wrong-side and forged selections atomically", () => {
  const f = fixture([266, 224]);
  const s = apply(f.state, offer(f.state, "runner", "continue_run"));
  const a = offer(s, "corp", "resolve_choice");
  const valid = {
    matchId: s.matchId,
    side: "corp" as const,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    selectedChoices: {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [s.pendingChoice!.options[0]!.id],
    },
  };
  const before = hashState(s);
  for (const invalid of [
    { ...valid, side: "runner" as const },
    { ...valid, clientKnownStateVersion: s.stateVersion - 1 },
    {
      ...valid,
      selectedChoices: {
        ...valid.selectedChoices,
        selectedOptionIds: ["card_not_installed"],
      },
    },
  ]) {
    expect(applyAction(s, invalid).ok).toBe(false);
    expect(hashState(s)).toBe(before);
  }
  expect(getLegalActions(s, "runner")).toEqual([]);
});

it("uses the same parameterized counter owner for accumulation, signed strength, pumping and zone cleanup", () => {
  const f = fixture([266]);
  const target = f.state.runner.rig.programs[0]!;
  f.state.cardInstances[target]!.counters = { virus: 2 };
  addInstalledBreakerStrengthCounters(f.state, target, 2);
  addInstalledBreakerStrengthCounters(f.state, target, 1);
  expect(f.state.cardInstances[target]!.counters).toEqual({
    virus: 2,
    breaker_strength_penalty: 3,
  });
  expect(
    getPlayerView(f.state, "runner").own.rig!.find(
      (c) => c.instanceId === target,
    )?.strength,
  ).toBe(-2);
  let s = apply(f.state, offer(f.state, "runner", "pump_breaker"));
  expect(
    getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === target)
      ?.strength,
  ).toBe(-1);
  expect(() => addInstalledBreakerStrengthCounters(s, target, 0)).toThrow();
  expect(() => addInstalledBreakerStrengthCounters(s, f.ice, 1)).toThrow();
  removeFromAllZones(s, target);
  expect(s.cardInstances[target]!.counters).toBeUndefined();
});

it.each([false, true])(
  "carries a second amount through projection, native choice and replay (temporary encounter = %s)",
  (temporary) => {
    const spec = structuredClone(cardSpec.engine);
    spec.printedSubroutines[0]!.amount = 2;
    const subroutines = projectPrintedSubroutines(spec);
    expect(subroutines[0]).toMatchObject({
      type: "add_icebreaker_strength_penalty",
      amount: 2,
    });
    const original = printed.printedSubroutinesForCardImplementation;
    const spy = vi
      .spyOn(printed, "printedSubroutinesForCardImplementation")
      .mockImplementation((definition) =>
        definition.id === 1027 ? subroutines : original(definition),
      );
    try {
      const f = temporary ? temporaryFixture() : fixture([266]);
      const target = f.state.runner.rig.programs[0]!;
      let s = apply(f.state, offer(f.state, "runner", "continue_run"));
      expect(s.pendingChoice!.source).toMatch(/:2$/);
      s = choose(s, target);
      expect(s.cardInstances[target]!.counters?.breaker_strength_penalty).toBe(
        2,
      );
      expect(s.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            addedCounterAmount: 2,
            remainingCounters: 2,
          }),
        ]),
      );
      s = apply(s, offer(s, "runner", "continue_run"));
      assertReplay(f.before, s);
    } finally {
      spy.mockRestore();
    }
  },
);
