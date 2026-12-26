import { it, expect } from "vitest";
import {
  getLegalActions,
  applyAction,
  validateGameState,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import type { GameState } from "../../packages/shared/src/index";
import {
  apply,
  setCardCounterForTest,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { finishRun } from "../chrysalid-matrix/lobe-yank/fixture";
import {
  answer,
  kinds,
  markerFixture,
  markers,
  offers,
  start,
  steps,
  packets,
} from "./marker-fixture";

function passPacket(state: GameState) {
  let s = state;
  for (
    let i = 0;
    i < 6 &&
    s.pendingChoice &&
    s.pendingChoice.source !== "damage.first_suffered_draw";
    i++
  ) {
    s = answer(s, "pass");
    if (packets(s).length) return s;
  }
  throw Error("missing completed packet");
}
const last = (s: GameState) => s.eventLog.at(-1)!.publicPayload;
function checked(s: GameState) {
  expect(validateGameState(s).errors).toEqual([]);
  return s;
}
function replay(initial: GameState, end: GameState) {
  const events = end.eventLog.slice(initial.eventLog.length);
  expect(events).toHaveLength(end.stateVersion - initial.stateVersion);
  expect(replayEvents(initial, events)).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(end),
  });
}
function done(s: GameState) {
  checked(s);
  expect(s.executionStack).toBeUndefined();
  expect(s.pendingFirstDamageRewards).toBeUndefined();
  expect(s.run?.startDamage).toBeUndefined();
  if (s.winner) {
    expect(s.winner).toBe("corp");
    expect(s.gameEndReason).toBe("flatline");
    expect(s.run).toBeUndefined();
    expect(s.pendingChoice).toBeUndefined();
    for (const side of ["runner", "corp"] as const)
      expect(getLegalActions(s, side)).toEqual([]);
  }
}
for (const kind of kinds)
  for (const hold of [true, false])
    for (const option of ["draw", "decline"]) {
      it(`${kind} hold=${hold} ${option}: first reaction before second packet`, () => {
        const initial = markerFixture({ kind, hold });
        const [sourceDefinitionId, d, damageType] = markers[kind];
        const opened = start(initial);
        const first = checked(hold ? answer(opened, "pass") : opened);
        expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
        expect(first.runner.grip).toHaveLength(d - 1);
        expect(first.runner).toMatchObject({ credits: 37, clicks: 2 });
        expect(first.randomCounter - initial.randomCounter).toBe(d);
        expect(first.run?.approachedIceId).toBeUndefined();
        expect(offers(first)).toEqual(["resolve_choice"]);
        expect(getLegalActions(first, "corp")).toEqual([]);
        expect(packets(first)).toMatchObject([
          { sourceDefinitionId, damageType, amount: d, cardsTrashed: d },
        ]);
        expect(last(first)).toMatchObject({ damageAmount: d, cardsTrashed: d });
        const decision = answer(first, option);
        if (hold) {
          expect(decision.runner.grip).toHaveLength(
            option === "draw" ? d : d - 1,
          );
          expect(packets(decision)).toEqual([]);
          expect(last(decision).damageAmount).toBeUndefined();
        }
        const end = hold ? passPacket(decision) : decision;
        const survived = option === "draw";
        expect(packets(end)).toMatchObject([
          {
            sourceDefinitionId,
            damageType,
            amount: d,
            cardsTrashed: survived ? d : d - 1,
          },
        ]);
        expect(last(end)).toMatchObject({
          damageAmount: d,
          cardsTrashed: survived ? d : d - 1,
        });
        expect(end.winner).toBe(survived ? null : "corp");
        expect(end.runner.grip).toHaveLength(0);
        expect(end.runner.credits).toBe(37);
        expect(end.randomCounter - initial.randomCounter).toBe(
          2 * d - (survived ? 0 : 1),
        );
        if (damageType === "core") {
          expect(end.runner.coreDamage).toBe(survived ? 2 : 1);
          if (survived) expect(last(end).runnerMaxHandSizeAfter).toBe(3);
        }
        if (survived) {
          expect(end.run?.runId).toBe(first.run?.runId);
          expect(end.run?.approachedIceId).toBeTruthy();
          expect(end.activeSide).toBe("corp");
          expect(offers(end)).toEqual(["decline_rez"]);
        }
        done(end);
        replay(initial, end);
      });
    }
for (const ordered of [true, false])
  for (const count of [1, 2])
    for (const ice of [true, false]) {
      it(`start order=${ordered}, ${count} counters, ice=${ice}`, () => {
        const initial = markerFixture({
          count,
          install: ordered ? [214, 396] : [],
          ice,
          hand: 5,
        });
        const opened = start(initial);
        const first = ordered ? answer(opened, "order") : opened;
        expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
        expect(first.run?.approachedIceId).toBeUndefined();
        expect(first.run?.accessedCardId).toBeUndefined();
        expect(first.runner.grip).toHaveLength(3);
        expect(offers(first)).toEqual(["resolve_choice"]);
        const end = answer(first, "draw");
        expect(end.run?.runId).toBe(opened.run?.runId);
        expect(end.runner.clicks).toBe(initial.runner.clicks - 1);
        expect(end.runner.credits).toBe(first.runner.credits);
        expect(end.runner.grip).toHaveLength(count === 1 ? 4 : 2);
        expect(end.run?.phase).toBe(ice ? "approach_ice" : "access");
        expect(offers(end)).toContain(ice ? "decline_rez" : "access_card");
        done(end);
        replay(initial, end);
      });
    }
it.each([true, false])(
  "returns to the original exposure exactly once (hardware %s)",
  (hardware) => {
    const initial = markerFixture({
      install: [679],
      hand: 5,
      count: 1,
      ...(hardware ? { hardware: 340 } : {}),
    });
    const run = getLegalActions(initial, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const first = start(initial);
    const exposed = steps(first, ...(hardware ? ["pass"] : []), "draw");
    expect(exposed.pendingChoice?.source).toBe("runner_run_start.expose_ice");
    expect(offers(exposed)).toEqual(["resolve_choice"]);
    const before = structuredClone(exposed);
    expect(
      applyAction(exposed, {
        side: "runner",
        matchId: exposed.matchId,
        actionId: run.actionId,
        clientKnownStateVersion: exposed.stateVersion,
      }),
    ).toMatchObject({ ok: false });
    expect(exposed).toEqual(before);
    const end = steps(exposed, "use", "done");
    expect(end.run?.runId).toBe(first.run?.runId);
    expect(end.run?.approachedIceId).toBeTruthy();
    expect(end.runner.credits).toBe(exposed.runner.credits - 1);
    replay(initial, end);
  },
);
for (const hold of [false, true])
  for (const [count, terminal] of [
    [2, 1],
    [3, 2],
    [3, 3],
  ] as const) {
    it(`terminal marker ${terminal}/${count}, hold ${hold}`, () => {
      const initial = markerFixture({
        hand: terminal * 2 - 1,
        count,
        copies: 0,
        hold,
      });
      let end = start(initial);
      if (hold) for (let i = 1; i <= terminal; i++) end = passPacket(end);
      expect(end.winner).toBe("corp");
      expect(
        end.eventLog
          .slice(initial.eventLog.length)
          .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
          .filter((e) => e.reason === "runner_counter_run_start_damage")
          .map((e) => [e.sourceDefinitionId, e.amount, e.cardsTrashed]),
      ).toEqual(
        Array.from({ length: terminal }, (_, i) => [
          439,
          2,
          i === terminal - 1 ? 1 : 2,
        ]),
      );
      expect(last(end)).toMatchObject({
        damageAmount: hold ? 2 : terminal * 2,
        cardsTrashed: hold ? 1 : terminal * 2 - 1,
      });
      expect(end.randomCounter - initial.randomCounter).toBe(terminal * 2 - 1);
      done(end);
      replay(initial, end);
    });
  }
it("sums only this action and separates different types", () => {
  const i = markerFixture({ copies: 0, hand: 5, hardware: 340 });
  const first = answer(start(i), "pass");
  const second = answer(first, "pass");
  for (const hit of [first, second])
    expect(last(hit)).toMatchObject({ damageAmount: 2, cardsTrashed: 2 });
  for (const count of [1, 2]) {
    const mixed = markerFixture({ copies: 0, hand: 5, count });
    const direct = start(mixed);
    expect(last(direct)).toMatchObject({
      damageAmount: 2 * count,
      cardsTrashed: 2 * count,
    });
    setCardCounterForTest(mixed, mixed.runner.identity, "mastiff", 1);
    const choice = checked(start(mixed));
    expect(choice.pendingChoice?.side).toBe("corp");
    let end = answer(choice, "marker_cerberus");
    if (count === 2) {
      expect(packets(end)).toMatchObject([
        { sourceDefinitionId: 439, amount: 2 },
      ]);
      end = answer(checked(end), "marker_cerberus");
    }
    expect(end.runner.grip).toHaveLength(5 - count * 2 - 1);
    replay(mixed, end);
    expect(
      packets(end).map((e) => [e.sourceDefinitionId, e.damageType, e.amount]),
    ).toEqual([
      [439, "net", 2],
      [467, "core", 1],
    ]);
    expect(last(end)).toMatchObject({
      damageAmount: 3,
      cardsTrashed: 3,
    });
    for (const key of [
      "damageType",
      "markerSourceDefinitionId",
      "counterType",
      "runnerGripBefore",
      "runnerGripAfter",
    ])
      expect(last(end)[key]).toBeUndefined();
  }
});
it("partial protection consumes 340 once, separates lost cards and later damage", () => {
  const first = answer(start(markerFixture({ hardware: 340, hand: 5 })), "use");
  expect(first.runner.grip).toHaveLength(4);
  expect(last(first)).toMatchObject({
    damageAmount: 1,
    cardsTrashed: 1,
    damageProtectionDefinitionId: 340,
  });
  const second = answer(first, "draw");
  expect(second.runner.grip).toHaveLength(3);
  expect(last(second)).toMatchObject({
    damageAmount: 2,
    cardsTrashed: 2,
    runnerGripBefore: 5,
    runnerGripAfter: 3,
  });
});
it("342 pays for a real zero and keeps the first trigger for the next hit", () => {
  const i = markerFixture({ kind: "mastiff", hardware: 342 });
  const first = answer(start(i), "use");
  expect(
    first.runner.heap.filter(
      (id) => first.cardInstances[id]!.definitionId === 342,
    ),
  ).toHaveLength(1);
  expect(first.randomCounter - i.randomCounter).toBe(1);
  expect(packets(first)).toMatchObject([
    { amount: 0, cardsTrashed: 0 },
    { amount: 1, cardsTrashed: 1 },
  ]);
  expect(last(first)).toMatchObject({
    damageProtectionDefinitionId: 342,
    finalAmount: 0,
    damageAmount: 1,
    runnerMaxHandSizeAfter: 4,
  });
  expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(answer(first, "draw").runner.grip).toHaveLength(1);
  expect(answer(first, "decline").runner.grip).toHaveLength(0);
});
it.each(["mastiff", "cerberus"] as const)(
  "saves protection for the lethal %s packet",
  (kind) => {
    const end = steps(
      start(markerFixture({ kind, hardware: kind === "mastiff" ? 342 : 340 })),
      "pass",
      "decline",
      "use",
    );
    expect(end.winner).toBeNull();
    expect(end.runner.grip).toHaveLength(0);
    done(end);
  },
);
it("does not offer the second type until the pharmacy returns", () => {
  const i = markerFixture({ count: 1, hardware: 342, hand: 2 });
  setCardCounterForTest(i, i.runner.identity, "mastiff", 1);
  const first = answer(start(i), "marker_cerberus");
  expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
  const next = answer(first, "draw");
  expect(next.imminentEvent?.payload.source).toBe("counter:467");
  expect(packets(answer(next, "use"))).toMatchObject([
    { amount: 0, sourceDefinitionId: 467 },
  ]);
});
it("defers 1049 until repayment at end of turn", () => {
  const initial = markerFixture({
    count: 1,
    hand: 3,
    install: [1049],
    ice: false,
  });
  const run = start(initial);
  expect(run.firstRunnerDamageThisTurn).toBeUndefined();
  expect(run.deferredRunnerDamage?.debts).toMatchObject([{ amount: 2 }]);
  expect(run.randomCounter).toBe(initial.randomCounter);
  expect(last(run).markerOutcome).toBe("deferred");
  const due = apply(finishRun(run), "runner", (a) => a.type === "end_turn");
  expect(due.runner.grip).toHaveLength(1);
  expect(due.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(answer(due, "decline").turnSerial).toBe(initial.turnSerial! + 1);
});

it("ignores protected run damage from 1279 without consuming the trigger", () => {
  const initial = markerFixture({ install: [1279], count: 1 });
  const end = apply(
    initial,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      initial.cardInstances[a.source!]?.definitionId === 1279 &&
      a.payload?.serverId === "rd",
  );
  expect(last(end)).toMatchObject({
    markerOutcome: "ignored",
    ignoredRunDamage: 2,
    damageAmount: 0,
  });
  expect(end.firstRunnerDamageThisTurn).toBeUndefined();
  expect(end.randomCounter).toBe(initial.randomCounter);
  expect(end.runner.grip).toEqual(initial.runner.grip);
  done(end);
});

it("Corp chooses Mastiff first: preventing Mastiff leaves the reaction for Cerberus", () => {
  const i = markerFixture({ count: 1, hardware: 342, hand: 2 });
  setCardCounterForTest(i, i.runner.identity, "mastiff", 1);
  const first = answer(start(i), "marker_mastiff");
  expect(first.imminentEvent?.payload.source).toBe("counter:467");
  const after = answer(first, "use");
  expect(packets(after)).toMatchObject([
    { sourceDefinitionId: 467, amount: 0 },
    { sourceDefinitionId: 439, amount: 2 },
  ]);
  expect(after.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(answer(after, "draw").runner.grip).toHaveLength(1);
  replay(i, after);
});

it("ties each deferral to its own counter, even in a mixed action", () => {
  const initial = markerFixture({ copies: 0, install: [1049], hand: 3 });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const first = answer(start(initial), "marker_cerberus");
  const end = answer(first, "marker_cerberus");
  replay(initial, end);
  expect(
    [first, end]
      .flatMap((s) => last(s).resolvedEffects ?? [])
      .filter((e) => e.reason === "damage_deferred_until_turn_end"),
  ).toMatchObject([
    {
      sourceDefinitionId: 1049,
      markerSourceDefinitionId: 439,
      markerOrdinal: 1,
      amount: 2,
    },
    {
      sourceDefinitionId: 1049,
      markerSourceDefinitionId: 439,
      markerOrdinal: 2,
      amount: 2,
    },
  ]);
  expect(packets(end)).toMatchObject([
    { sourceDefinitionId: 467, amount: 1, markerOrdinal: 1 },
  ]);
  expect(last(end)).toMatchObject({
    damageAmount: 1,
    cardsTrashed: 1,
    damageType: "core",
  });
  expect(end.randomCounter - initial.randomCounter).toBe(1);
});

it("publishes deferred and immediate damage in the order played", () => {
  const initial = markerFixture({ copies: 0, count: 1, install: [1049] });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  expect(
    last(answer(start(initial), "marker_cerberus")).resolvedEffects?.map(
      (e) => e.reason,
    ),
  ).toEqual([
    "damage_deferred_until_turn_end",
    "runner_counter_run_start_damage",
  ]);
});

it("keeps a later deferral separate from the actual core hit", () => {
  const initial = markerFixture({
    kind: "mastiff",
    hand: 4,
    install: [1049],
    count: 1,
    copies: 0,
  });
  setCardCounterForTest(initial, initial.runner.identity, "tangle", 1);
  const end = answer(start(initial), "marker_mastiff");
  expect(last(end)).toMatchObject({
    damageAmount: 1,
    cardsTrashed: 1,
    damageType: "core",
    counterType: "mastiff",
    markerSourceDefinitionId: 467,
    markerOutcome: "suffered",
    damageSourceOrdinal: 1,
    resolvedEffects: [
      {
        reason: "runner_counter_run_start_damage",
        sourceDefinitionId: 467,
        amount: 1,
      },
      {
        reason: "damage_deferred_until_turn_end",
        markerSourceDefinitionId: 1005,
        amount: 3,
      },
    ],
  });
  expect(end.runner.grip).toHaveLength(3);
  replay(initial, end);
});

it("rejects foreign, repeated and damaged marker orders before payment or damage", () => {
  const initial = markerFixture({ hand: 5, copies: 0 });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const state = start(initial);
  const original = hashState(state);
  const action = getLegalActions(state, "corp")[0]!;
  const reply = {
    side: "corp" as const,
    matchId: state.matchId,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["marker_cerberus"],
    },
  };
  expect(applyAction(state, { ...reply, side: "runner" }).ok).toBe(false);
  const next = answer(state, "marker_cerberus");
  expect(applyAction(next, reply).ok).toBe(false);
  expect(hashState(state)).toBe(original);
  for (const mutate of [
    (s: GameState) => s.run!.startDamage!.order[0]!.count++,
    (s: GameState) => s.pendingChoice!.options.pop(),
    (s: GameState) => {
      s.activeSide = "runner";
    },
    (s: GameState) => {
      s.pendingChoice!.options[0]!.metadata!.amount = 7;
    },
    (s: GameState) => {
      s.run!.startDamage!.order[0]!.completed = 1;
    },
  ]) {
    const invalid = structuredClone(state);
    mutate(invalid);
    const before = hashState(invalid);
    expect(validateGameState(invalid).ok).toBe(false);
    expect(applyAction(invalid, reply).ok).toBe(false);
    expect(hashState(invalid)).toBe(before);
  }
  const end = answer(next, "marker_mastiff");
  expect(
    packets(end).map((e) => [e.sourceDefinitionId, e.markerOrdinal]),
  ).toEqual([
    [467, 1],
    [439, 2],
  ]);
  replay(initial, end);
});

it("resumes exposure after mixed markers, including an intervening draw", () => {
  const initial = markerFixture({ install: [679], count: 1, hand: 4 });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const expose = steps(start(initial), "marker_mastiff", "draw");
  expect(expose.pendingChoice?.source).toBe("runner_run_start.expose_ice");
  const end = steps(expose, "use", "done");
  expect(end.runner.clicks).toBe(initial.runner.clicks - 1);
  expect(end.runner.credits).toBe(initial.runner.credits - 1);
  expect(end.run?.approachedIceId).toBeTruthy();
  replay(initial, end);
});
