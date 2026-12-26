import { expect, it } from "vitest";
import { hashState, replayEvents, validateGameState } from "../../packages/engine/src/index";
import { answer, kinds, markerFixture, markers, packets, start } from "./marker-fixture";

it.each(kinds)("binds the Corp's scored agenda to the actual %s counter", kind => {
  const initial = markerFixture({ kind, agendas: [64], count: 1, hand: 4 });
  const state = start(initial);
  const agenda = initial.corp.scoreArea[0]!;
  const amount = markers[kind][1];
  expect(state.pendingChoice?.presentationKey).toBe("pdca_damage_replacement");
  expect(state.pendingChoice?.side).toBe("corp");
  expect(state.pendingChoice?.options).toHaveLength(amount + 1);
  expect(validateGameState(state).errors).toEqual([]);
  for (let n = 0; n <= amount; n++) {
    const next = answer(JSON.parse(JSON.stringify(state)), `replace_${agenda}_${n}`);
    expect(next.cardInstances[agenda]!.counters?.pdca ?? 0).toBe(n);
    expect(next.eventLog.at(-1)!.publicPayload.counterMutations ?? []).toEqual(
      n ? [expect.objectContaining({ counterType: "pdca", before: 0, after: n, amount: n })] : [],
    );
    expect(next.runner.grip).toHaveLength(4 - amount + n);
    expect(next.randomCounter - initial.randomCounter).toBe(amount - n);
    expect(next.runner.coreDamage).toBe(markers[kind][2] === "core" ? amount - n : 0);
    expect(packets(next)).toMatchObject([{
      amount: amount - n, cardsTrashed: amount - n, sourceDefinitionId: markers[kind][0],
    }]);
    if (n === amount) {
      expect(next.pendingChoice).toBeUndefined();
      expect(next.pendingFirstDamageRewards).toBeUndefined();
      expect(next.run?.approachedIceId).toBeTruthy();
    } else {
      expect(next.pendingChoice?.source).toBe("damage.first_suffered_draw");
      expect(next.activeSide).toBe("runner");
    }
    expect(validateGameState(next).errors).toEqual([]);
    const replay = replayEvents(initial, next.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  }
});

it.each([[342, "mastiff"], [340, "cerberus"]] as const)(
  "offers only the remainder after %i and binds the choice to the event",
  (hardware, kind) => {
    const initial = markerFixture({ kind, agendas: [64], hardware, count: 1 });
    const window = start(initial);
    const pass = answer(window, "pass");
    expect(pass.pendingChoice?.options).toHaveLength(markers[kind][1] + 1);
    expect(pass.pendingChoice?.side).toBe("corp");
    expect(validateGameState(pass).errors).toEqual([]);
    const state = answer(window, "use");
    if (hardware === 342) {
      expect(state.pendingChoice).toBeUndefined();
      expect(state.run?.approachedIceId).toBeTruthy();
      expect(state.randomCounter).toBe(initial.randomCounter);
      return;
    }
    expect(state.pendingChoice?.options.map(o => o.metadata?.amount)).toEqual([0, 1]);
    expect(validateGameState(state).errors).toEqual([]);
    const stale = structuredClone(state);
    stale.imminentEvent!.eventId += "_other";
    expect(validateGameState(stale).ok).toBe(false);
    expect(() => answer(stale, "use")).toThrow();
    const saved = answer(state, state.pendingChoice!.options[1]!.id);
    expect(saved.randomCounter).toBe(initial.randomCounter);
    expect(saved.runner.grip).toEqual(initial.runner.grip);
    expect(saved.pendingChoice).toBeUndefined();
  },
);
