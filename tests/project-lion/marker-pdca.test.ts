import { expect, it } from "vitest";
import { hashState, replayEvents, validateGameState } from "../../packages/engine/src/index";
import {
  apply,
  setCardCounterForTest,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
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
    const choices = state.pendingChoice!.options;
    expect(choices.map(o => o.metadata?.amount).sort()).toEqual([0, 1]);
    expect(validateGameState(state).errors).toEqual([]);
    const stale = structuredClone(state);
    stale.imminentEvent!.eventId += "_other";
    expect(validateGameState(stale).ok).toBe(false);
    expect(() => answer(stale, "use")).toThrow();
    const saved = answer(state, choices.find(o => o.metadata?.amount === 1)!.id);
    expect(saved.randomCounter).toBe(initial.randomCounter);
    expect(saved.runner.grip).toEqual(initial.runner.grip);
    expect(saved.pendingChoice).toBeUndefined();
  },
);

function resume(state: ReturnType<typeof markerFixture>, ...choices: string[]) {
  for (const id of choices) {
    const restored = JSON.parse(JSON.stringify(state));
    expect(validateGameState(restored).errors).toEqual([]);
    state = answer(restored, id);
  }
  return state;
}

function checkReturn(initial: ReturnType<typeof markerFixture>, end: typeof initial) {
  expect(validateGameState(end).errors).toEqual([]);
  expect(end.runner.grip).toHaveLength(1);
  expect(end.runner.tags).toBe(1);
  expect(end.winner).toBeNull();
  expect(end.pendingChoice).toBeUndefined();
  expect(end.pendingFirstDamageRewards).toBeUndefined();
  expect(end.pendingAddTagContinuation).toBeUndefined();
  expect(end.pendingTagDamageReactions).toBeUndefined();
  expect(end.runnerDrawSequence).toBeUndefined();
  expect(end.executionStack).toBeUndefined();
  const replay = replayEvents(initial, end.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(end));
}

it("returns to the Corp marker order only after both PDCA choices on taxed pharmacy damage", () => {
  const initial = markerFixture({ hand: 5, agendas: [64, 724, 724], tax: true });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const id = initial.corp.scoreArea[0]!;
  const again = resume(
    start(initial), "marker_cerberus", `replace_${id}_0`, "draw", "take_tag",
    `replace_${id}_1`, `replace_${id}_2`,
  );
  expect(again.runner.grip).toHaveLength(3);
  expect(again.pendingChoice?.presentationKey).toBe("corp_run_start_marker_order");
  expect(again.run?.approachedIceId).toBeUndefined();
  const end = resume(again, "marker_mastiff", `replace_${id}_1`, `replace_${id}_0`);
  expect(end.run?.approachedIceId).toBeTruthy();
  expect(end.cardInstances[id]!.counters?.pdca).toBe(4);
  checkReturn(initial, end);
});

it("B-08 pays for the pharmacy before PDCA replaces part of the second agenda hit", () => {
  const initial = markerFixture({ hand: 2, count: 0, agendas: [64, 724, 724], tax: true });
  const id = initial.corp.scoreArea[0]!;
  const tax = apply(initial, "runner", a => a.type === "draw_card");
  const end = resume(tax, "take_tag", `replace_${id}_0`, "draw", "pay_credit", `replace_${id}_1`);
  expect(end.runner.credits).toBe(initial.runner.credits - 1);
  expect(end.cardInstances[id]!.counters?.pdca).toBe(1);
  checkReturn(initial, end);
});

it("LION-26 keeps the run phase through the tag PDCA nested in a marker", () => {
  const initial = markerFixture({ hand: 5, agendas: [64, 724], tax: true });
  initial.agendaPointsToWin = 7;
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const id = initial.corp.scoreArea[0]!;
  const marker = resume(start(initial), "marker_cerberus");
  expect(marker.imminentEvent?.payload.pdcaReturnPhase).toBe("run");
  const held = resume(marker, `replace_${id}_0`, "draw", "take_tag");
  expect(held.imminentEvent?.payload.pdcaReturnPhase).toBe("run");
  for (const state of [marker, held]) {
    const bad = structuredClone(state);
    bad.imminentEvent!.payload.pdcaReturnPhase = "runner_action_phase";
    const before = structuredClone(bad);
    const reason =
      state === marker
        ? "run_start_damage_event_invalid"
        : "tag_damage_pdca_return_invalid";
    expect(validateGameState(bad).errors).toContain(reason);
    expect(() => answer(bad, `replace_${id}_1`)).toThrow(reason);
    expect(bad).toEqual(before);
  }
  for (const amount of [1, 2]) {
    const again = resume(held, `replace_${id}_${amount}`);
    expect(again.phase).toBe("run");
    expect(again.pendingChoice?.presentationKey).toBe(
      "corp_run_start_marker_order",
    );
    expect(again.randomCounter - held.randomCounter).toBe(2 - amount);
    const end = resume(
      again,
      "marker_mastiff",
      `replace_${id}_1`,
      `replace_${id}_0`,
    );
    expect(end.run?.approachedIceId).toBeTruthy();
    expect(
      replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  }
});

it.each([false, true])(
  "LION-26 resolves the lethal Agenda PDCA with Ripcord pass %s",
  (ripcord) => {
    const initial = markerFixture({
      hand: 2,
      agendas: [64, 724],
      tax: true,
      ...(ripcord ? { install: [1226] } : {}),
    });
    initial.agendaPointsToWin = 7;
    setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
    const id = initial.corp.scoreArea[0]!;
    const tagged = resume(
      start(initial),
      "marker_cerberus",
      `replace_${id}_0`,
      "draw",
      "take_tag",
    );
    const held = ripcord ? resume(tagged, "pass") : tagged;
    expect(held.pendingChoice?.presentationKey).toBe("pdca_damage_replacement");
    expect(held.runner.grip).toHaveLength(1);
    const end = resume(held, `replace_${id}_0`);
    expect(end.winner).toBe("corp");
    expect(end.pendingChoice).toBeUndefined();
    expect(end.executionStack).toBeUndefined();
    expect(end.pendingTagDamageReactions).toBeUndefined();
    expect(validateGameState(end).errors).toEqual([]);
    expect(
      replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  },
);
