import { it, expect } from "vitest";
import {
  getLegalActions,
  applyAction,
  validateGameState,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import type { GameState } from "../../packages/shared/src/index";
import { apply } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  answer,
  markerFixture,
  offers,
  start,
  steps,
  packets,
} from "./marker-fixture";

const last = (s: GameState) => s.eventLog.at(-1)!.publicPayload;
function validate(s: GameState) {
  expect(validateGameState(s).errors).toEqual([]);
}
const nested = (
  id: number,
  copies = 2,
  ice = true,
  hand = id === 724 ? 4 : 2,
) =>
  markerFixture({
    copies,
    ice,
    tax: true,
    hand,
    hardware: 340,
    install: id === 724 ? [] : [id],
    agendas: id === 724 ? [724] : [],
  });
it.each([373, 724])(
  "finishes the tag branch %i and both draws before the next packet",
  (id) => {
    const initial = nested(id);
    const tax = steps(start(initial), "pass", "draw");
    const tag = answer(tax, "take_tag");
    const second = answer(tag, id === 373 ? "use" : "pass");
    for (const s of [tax, tag, second]) validate(s);
    expect(second.runner.tags).toBe(id === 724 ? 1 : 0);
    expect(second.runner.grip).toHaveLength(1);
    expect(second.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(packets(second)).toEqual([]);
    if (id === 724)
      expect(
        last(second).resolvedEffects?.filter((e) => e.kind === "damage"),
      ).toMatchObject([
        { sourceDefinitionId: 724, amount: 2, cardsTrashed: 2 },
      ]);
    expect(steps(second, "decline", "pass").winner).toBe("corp");
    const paid = steps(second, "draw", "pay_credit");
    expect(paid.runner.grip).toHaveLength(2);
    expect(paid.runner.credits).toBe(initial.runner.credits - 1);
    const end = answer(paid, "pass");
    expect(end.runner.grip).toHaveLength(0);
    expect(end.winner).toBeNull();
    expect(end.executionStack).toBeUndefined();
    expect(
      replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
    const both = steps(tax, "pay_credit", "draw", "pay_credit", "pass");
    expect(both.runner.tags).toBe(0);
    expect(both.runner.credits).toBe(initial.runner.credits - 2);
    expect(both.winner).toBeNull();
  },
);
it("terminal 724 cancels all remaining draws and markers", () => {
  const end = steps(
    start(nested(724, 2, true, 2)),
    "pass",
    "draw",
    "take_tag",
    "pass",
  );
  expect(end.winner).toBe("corp");
  expect(packets(end)).toEqual([]);
  expect(
    last(end).resolvedEffects?.filter((e) => e.kind === "damage"),
  ).toMatchObject([{ sourceDefinitionId: 724, amount: 2, cardsTrashed: 1 }]);
  for (const key of [
    "run",
    "pendingFirstDamageRewards",
    "executionStack",
    "runnerDrawSequence",
    "pendingChoice",
    "pendingAddTagContinuation",
    "pendingTagDamageReactions",
  ])
    expect(end).not.toHaveProperty(key);
  validate(end);
});
for (const ice of [true, false])
  for (const copies of [1, 2]) {
    it(`1226 waits for earned draws only (ice=${ice},copies=${copies})`, () => {
      const initial = nested(1226, copies, ice);
      const tag = steps(start(initial), "pass", "draw", "take_tag");
      const pass = answer(tag, "pass");
      expect(pass.runner.tags).toBe(1);
      expect(
        steps(pass, ...(copies === 2 ? ["decline"] : []), "pass").winner,
      ).toBe("corp");
      const stopped = answer(tag, "use");
      expect(stopped.runner.tags).toBe(0);
      expect(stopped.runner.grip).toHaveLength(1);
      expect(
        stopped.runner.heap.filter(
          (id) => stopped.cardInstances[id]!.definitionId === 1226,
        ),
      ).toHaveLength(1);
      if (copies === 2) {
        expect(stopped.run?.endAfterPrevention?.runId).toBe(tag.run!.runId);
        expect(stopped.pendingChoice?.source).toBe(
          "damage.first_suffered_draw",
        );
        validate(stopped);
        rejectMutation(
          stopped,
          (s) => s.run!.endAfterPrevention!.runId++,
          "decline",
        );
      }
      for (const end of copies === 2
        ? [answer(stopped, "decline"), steps(stopped, "draw", "pay_credit")]
        : [stopped]) {
        expect(end.run).toBeUndefined();
        expect(end.winner).toBeNull();
        expect(end.executionStack).toBeUndefined();
        expect(end.runner.grip).toHaveLength(
          end.runner.credits === initial.runner.credits ? 1 : 2,
        );
        expect(
          end.eventLog.filter(
            (e) => e.publicPayload.preventionRunEndSourceDefinitionId === 1226,
          ),
        ).toHaveLength(1);
        expect(
          end.eventLog
            .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
            .filter((e) => e.reason === "runner_counter_run_start_damage"),
        ).toHaveLength(1);
        if (copies === 1) expect(offers(end)).toContain("start_run");
        validate(end);
        expect(
          replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
            .actualFinalStateHash,
        ).toBe(hashState(end));
      }
    });
  }
it.each(["mastiff", "cerberus"] as const)(
  "an empty stack draws zero for %s",
  (kind) => {
    const s = markerFixture({ kind });
    for (const id of s.runner.stack) {
      s.runner.heap.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "runner", zone: "heap" },
        faceup: true,
        rezzed: true,
      });
    }
    s.runner.stack = [];
    const end = answer(start(s), "draw");
    expect(end.winner).toBe("corp");
    expect(last(end).firstDamageDrawnCount).toBe(0);
  },
);
it("Crash resolves a private discard before the second copy", () => {
  const i = markerFixture({ copies: 2, install: [369] });
  const discard = answer(start(i), "draw");
  expect(discard.runner.grip).toHaveLength(3);
  expect(
    discard.pendingChoice?.options.filter((o) => o.id.startsWith("trash_")),
  ).toHaveLength(2);
  validate(discard);
  const next = answer(discard, "use");
  expect(next.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(next.runner.grip).toHaveLength(2);
  const end = answer(next, "decline");
  expect(end.runner.grip).toHaveLength(0);
  expect(end.runner.heap.length - i.runner.heap.length).toBe(5);
  expect(end.randomCounter - i.randomCounter).toBe(4);
});
it("234 replaces only its packet and keeps the first opportunity", () => {
  const initial = markerFixture({
    install: [234],
    count: 1,
    hand: 1,
    hardware: 340,
  });
  const window = start(initial);
  const replaced = answer(window, "use");
  expect(last(replaced)).toMatchObject({
    replacementOutcome: "replaced",
    gripCardsLost: 1,
    markerSourceDefinitionId: 439,
    markerOutcome: "replaced",
  });
  expect(packets(replaced)).toEqual([]);
  expect(replaced.randomCounter).toBe(initial.randomCounter);
  expect(replaced.firstRunnerDamageThisTurn).toBeUndefined();
  expect(replaced.pendingChoice).toBeUndefined();
  const survived = steps(window, "pass", "use", "draw");
  expect(survived.runner.grip).toHaveLength(1);
  const two = answer(
    start(markerFixture({ install: [234], count: 2, hand: 1 })),
    "use",
  );
  expect(packets(two)).toMatchObject([
    { sourceDefinitionId: 439, amount: 2, cardsTrashed: 0 },
  ]);
  expect(last(two)).toMatchObject({
    replacedMarkerDefinitionId: 439,
    replacedMarkerOrdinal: 1,
  });
  expect(two.winner).toBe("corp");
});

function rejectMutation(
  original: GameState,
  mutate: (s: GameState) => void,
  option = "pass",
) {
  validate(original);
  const side = original.pendingChoice!.side;
  const actionId = getLegalActions(original, side).find(
    (a) => a.type === "resolve_choice",
  )!.actionId;
  const state = structuredClone(original);
  mutate(state);
  const before = structuredClone(state);
  expect(validateGameState(state).ok).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [option],
    },
  });
  expect(result.ok).toBe(false);
  expect(state).toEqual(before);
}
it("rejects a damaged first window at import and on its first answer", () => {
  const first = start(markerFixture({ hardware: 340 }));
  for (const change of [
    { ordinal: 0 },
    { ordinal: 2 },
    { sourceDefinitionId: 467 },
    { counterType: "mastiff" },
    { damageId: "other" },
    { turnSerial: 99 },
    { step: "continue_effects" },
    { runId: 99 },
  ]) {
    rejectMutation(first, (s) => Object.assign(s.executionStack![0]!, change));
  }
  rejectMutation(first, (s) => s.run!.startDamage!.order[0]!.count++);
  rejectMutation(first, (s) => (s.run!.phase = "access"));
  rejectMutation(
    first,
    (s) => (s.imminentEvent!.payload.randomSource = ["c", 467]),
  );
  rejectMutation(first, (s) => delete s.run);
  rejectMutation(first, (s) => delete s.run!.startDamage);
  rejectMutation(first, (s) => delete s.executionStack);
  rejectMutation(first, (s) => s.executionStack!.push(s.executionStack![0]!));
  rejectMutation(
    first,
    (s) => (s.imminentEvent!.payload.source = "counter:467"),
  );
  rejectMutation(first, (s) => (s.imminentEvent!.source.kind = "card"));
  const obsolete = structuredClone(first);
  Object.assign(obsolete.executionStack![0]!, { totalDamageAmount: 90 });
  expect(last(answer(obsolete, "pass")).damageAmount).toBe(2);
});
it("detects missing draw, missing parent, reversed or duplicate frames at both bindings", () => {
  const tax = steps(start(nested(373)), "pass", "draw");
  const { initial, event } = paidStressTestFixture(1, true);
  const redirect = answer(
    apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    ),
    "draw",
  );
  for (const [s, option] of [
    [tax, "pay_credit"],
    [redirect, "redirect_0"],
  ] as const) {
    rejectMutation(s, (x) => x.executionStack!.pop(), option);
    rejectMutation(s, (x) => x.executionStack!.shift(), option);
    rejectMutation(s, (x) => delete x.executionStack, option);
    rejectMutation(s, (x) => x.executionStack!.reverse(), option);
    rejectMutation(
      s,
      (x) => x.executionStack!.push(x.executionStack![1]!),
      option,
    );
    rejectMutation(
      s,
      (x) => delete x.pendingFirstDamageRewards!.drawing,
      option,
    );
    rejectMutation(
      s,
      (x) => Object.assign(x.executionStack![1]!, { drawSequenceId: 99 }),
      option,
    );
  }
});

it("retains a regular non-marker draw through tag avoidance", () => {
  const initial = markerFixture({
    tax: true,
    count: 0,
    install: [373],
    hand: 2,
  });
  const draw = apply(initial, "runner", (a) => a.type === "draw_card");
  const end = steps(draw, "take_tag", "use");
  expect(end.runner.grip).toHaveLength(3);
  expect(end.runner.tags).toBe(0);
  expect(end.executionStack).toBeUndefined();
  expect(end.runnerDrawSequence).toBeUndefined();
  expect(packets(end)).toEqual([]);
  validate(end);
});

it("rejects lost choices before unrelated actions can resume a marker", () => {
  for (const s of [
    start(markerFixture({ hardware: 340 })),
    answer(start(markerFixture({ copies: 2, install: [369] })), "draw"),
  ]) {
    delete s.pendingChoice;
    const before = structuredClone(s);
    expect(validateGameState(s).ok).toBe(false);
    const a = getLegalActions(s, "runner").find(
      (a) => a.type === "gain_credit" || a.type === "end_turn",
    );
    if (a)
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "runner",
          clientKnownStateVersion: s.stateVersion,
          actionId: a.actionId,
        }).ok,
      ).toBe(false);
    expect(s).toEqual(before);
  }
});
it("binds the actual residual, end request, remaining sources and draw count", () => {
  const window = start(markerFixture({ hardware: 340 }));
  rejectMutation(window, (s) => (s.imminentEvent!.payload.amount = 90));
  rejectMutation(window, (s) => (s.run!.successful = true));
  rejectMutation(window, (s) =>
    Object.assign(s.run!, { endAfterPrevention: { runId: s.run!.runId } }),
  );
  rejectMutation(
    window,
    (s) =>
      (s.run!.endAfterPrevention = {
        runId: s.run!.runId,
        sourceDefinitionId: 467,
      }),
  );
  const crash = answer(
    start(markerFixture({ copies: 2, install: [369] })),
    "draw",
  );
  rejectMutation(
    crash,
    (s) => Object.assign(s.executionStack![1]!, { drawnCount: 90 }),
    crash.pendingChoice!.options[0]!.id,
  );
  const tax = steps(start(nested(373)), "pass", "draw");
  rejectMutation(
    tax,
    (s) => (s.pendingFirstDamageRewards!.remaining = []),
    "pay_credit",
  );
});

it("rejects incomplete marker events and misbound public reward decisions", () => {
  const window = start(markerFixture({ hardware: 340 }));
  for (const key of ["source", "payload"])
    rejectMutation(window, (s) =>
      Reflect.deleteProperty(s.imminentEvent!, key),
    );
  const reward = start(markerFixture({ copies: 2 }));
  rejectMutation(
    reward,
    (s) => {
      s.pendingFirstDamageRewards!.resumeTurn = "runner_end";
    },
    "draw",
  );
  rejectMutation(
    reward,
    (s) => {
      s.pendingChoice!.choiceId = `first_damage_draw_1_${s.pendingChoice!.sourceCardInstanceId}_${s.stateVersion}`;
    },
    "draw",
  );
  rejectMutation(
    reward,
    (s) => {
      s.pendingChoice!.source = "v120.event_modification.prevent";
    },
    "draw",
  );
  rejectMutation(
    reward,
    (s) => {
      s.run!.startDamage!.windowAmount = 90;
    },
    "draw",
  );
});

it.each([2, 4])(
  "reports the direct 724 reaction on its own action with %i starting cards",
  (hand) => {
    const initial = markerFixture({
      hand,
      tax: true,
      agendas: [724],
      copies: 2,
    });
    const after = steps(start(initial), "draw", "take_tag");
    const flatline = hand === 2;
    expect(last(after)).toMatchObject({
      damageResolved: true,
      damageAmount: 2,
      damageType: "net",
      cardsTrashed: flatline ? 1 : 2,
      flatline,
    });
    expect(
      last(after).resolvedEffects?.filter((e) => e.kind === "damage"),
    ).toMatchObject([
      { sourceDefinitionId: 724, reason: "first_runner_tag_damage", flatline },
    ]);
    expect(packets(after)).toEqual([]);
    expect(after.winner).toBe(flatline ? "corp" : null);
    expect(after.pendingChoice?.source).toBe(
      flatline ? undefined : "damage.first_suffered_draw",
    );
    expect(after.executionStack?.length).toBe(flatline ? undefined : 1);
    expect(
      replayEvents(initial, after.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
    validate(after);
  },
);

it("rejects foreign window owners, versions and choice references even when offered", () => {
  for (const window of [
    start(markerFixture({ hardware: 340 })),
    start(markerFixture({ install: [234], count: 1, hand: 1 })),
  ]) {
    const forged = structuredClone(window);
    forged.pendingChoice!.side = "corp";
    expect(validateGameState(forged).ok).toBe(false);
    const offer = getLegalActions(forged, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const before = structuredClone(forged);
    expect(
      applyAction(forged, {
        side: "corp",
        matchId: forged.matchId,
        actionId: offer.actionId,
        clientKnownStateVersion: forged.stateVersion,
        selectedChoices: {
          choiceId: forged.pendingChoice!.choiceId,
          selectedOptionIds: ["pass"],
        },
      }).ok,
    ).toBe(false);
    expect(forged).toEqual(before);
    rejectMutation(window, (s) => {
      s.pendingChoice!.choiceId = "arbitrary";
    });
    rejectMutation(window, (s) => {
      s.pendingChoice!.stateVersion++;
    });
    rejectMutation(window, (s) => {
      s.imminentEvent!.modificationWindowId = 90;
    });
    rejectMutation(window, (s) => {
      (s.eventModificationWindow ?? s.replacementWindow)!.windowId = 90;
    });
    rejectMutation(window, (s) => {
      (s.eventModificationWindow ?? s.replacementWindow)!
        .createdAtStateVersion++;
    });
    if (window.eventModificationWindow)
      rejectMutation(window, (s) => {
        s.eventModificationWindow!.side = "corp";
      });
  }
});

it("keeps a single tax reaction without a marker on its existing draw path", () => {
  const initial = markerFixture({
    copies: 0,
    count: 0,
    hand: 4,
    tax: true,
    agendas: [724],
  });
  const tax = apply(initial, "runner", (a) => a.type === "draw_card");
  expect(tax.runner.grip).toHaveLength(5);
  const end = answer(tax, "take_tag");
  expect(end.runner.grip).toHaveLength(3);
  expect(end.runner.tags).toBe(1);
  expect(end.pendingChoice).toBeUndefined();
  expect(end.executionStack).toBeUndefined();
  expect(packets(end)).toEqual([]);
  expect(last(end)).toMatchObject({
    damageResolved: true,
    damageAmount: 2,
    cardsTrashed: 2,
    flatline: false,
  });
  expect(
    replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
});
