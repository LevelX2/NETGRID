import { expect, it } from "vitest";
import type { GameState, Side } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { paidStressTestFixture } from "../../test-fixtures/paid-stress-test";
import {
  firstDamageRewardFixture,
  startDamageEncounter,
  sufferEncounterDamage,
} from "../../test-fixtures/first-damage-reward-fixture";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function waiting(state: GameState, side: Side, options: string[]) {
  const other = side === "runner" ? "corp" : "runner";
  expect(validateGameState(state)).toMatchObject({ ok: true });
  expect(state.runner.credits).toBe(0);
  expect(state.pendingChoice?.side).toBe(side);
  expect(state.pendingChoice?.options.map((o) => o.id)).toEqual(options);
  expect(getPlayerView(state, other).pendingChoice).toBeUndefined();
  expect(getLegalActions(state, other)).toEqual([]);
  const actions = getLegalActions(state, side);
  expect(actions.map((a) => [a.type, a.costs])).toEqual([
    ["resolve_choice", []],
  ]);
  const before = hashState(state);
  const rejected = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: actions[0]!.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["not_offered"],
    },
  });
  expect(rejected).toMatchObject({
    ok: false,
    error: { code: "ERR_INVALID_CHOICE" },
  });
  expect(hashState(state)).toBe(before);
  const loaded: GameState = JSON.parse(JSON.stringify(state));
  expect(hashState(loaded)).toBe(before);
  for (const viewer of [side, other] as const) {
    const view = getPlayerView(state, viewer);
    expect(getPlayerView(loaded, viewer)).toEqual(view);
    expect(JSON.stringify(view)).not.toMatch(
      /executionStack|on_play_damage|"kind":"first_damage_draw"|continue_effects/,
    );
  }
  return loaded;
}

function replay(initial: GameState, end: GameState) {
  const events = end.eventLog.slice(initial.eventLog.length);
  expect(events).toHaveLength(end.stateVersion - initial.stateVersion);
  const result = replayEvents(initial, events);
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(end));
  expect(result.state?.randomDrawRecords).toEqual(end.randomDrawRecords);
}

it.each([
  [1, "redirect_0"],
  [1, "redirect_1"],
  [1, null],
  [2, "redirect_0"],
  [2, "redirect_1"],
] as const)(
  "returns to the paid event once after %i pharmacies and %s",
  (count, option) => {
    const { initial, event, firm } = paidStressTestFixture(
      count,
      option !== null,
    );
    const damaged = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const first = waiting(damaged, "runner", ["draw", "decline"]);
    expect(first.runner.grip).toHaveLength(initial.runner.grip.length - 3);
    expect(first.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(first.randomCounter - initial.randomCounter).toBe(2);
    expect(first.eventLog.at(-1)!.publicPayload).toMatchObject({
      damageType: "net",
      damageAmount: 2,
      damageResolved: true,
      firstDamageDrawOfferedAmount: 1,
    });
    expect(first.executionStack?.map((f) => f.kind)).toEqual([
      "on_play_damage",
    ]);
    const snapshots = [initial, first];
    let state = applyChoice(first, "runner", "draw");
    expect(state.runner.grip).toHaveLength(first.runner.grip.length + 1);
    expect(state.randomCounter - initial.randomCounter).toBe(3);
    expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
      firstDamageDrawnCount: 1,
      firstDamageDrawStatus: option ? "pending" : "completed",
    });
    const hosted = option === "redirect_1";
    if (option) {
      const window = waiting(state, "corp", ["redirect_0", "redirect_1"]);
      expect(window.corp.credits).toBe(initial.corp.credits);
      expect(window.executionStack?.map((f) => f.kind)).toEqual([
        "on_play_damage",
        "first_damage_draw",
      ]);
      snapshots.push(window);
      state = applyChoice(window, "corp", option);
      expect(state.randomDrawRecords).toEqual(window.randomDrawRecords);
      expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
        firstDamageDrawStatus: "completed",
        firstDamageDrawnCount: 1,
        creditGainReplacement: {
          resolved: {
            poolCredits: hosted ? 0 : 1,
            redirectedCredits: hosted ? 1 : 0,
            hostedCredits: hosted ? 2 : 0,
          },
        },
      });
    }
    expect(state.corp.credits - initial.corp.credits).toBe(hosted ? 0 : 1);
    expect(state.cardInstances[firm]!.counters?.recurring_credit ?? 0).toBe(
      hosted ? 2 : 0,
    );
    if (count === 2) {
      const second = waiting(state, "runner", ["draw", "decline"]);
      expect(second.pendingChoice!.sourceCardInstanceId).not.toBe(
        first.pendingChoice!.sourceCardInstanceId,
      );
      snapshots.push(second);
      state = applyChoice(second, "runner", "decline");
      expect(state.eventLog.at(-1)!.publicPayload.firstDamageDrawStatus).toBe(
        "declined",
      );
    }
    expect(state.runner.credits).toBe(5);
    expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 2);
    expect(state.randomCounter - initial.randomCounter).toBe(3);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runnerDrawSequence).toBeUndefined();
    expect(state.pendingFirstDamageRewards).toBeUndefined();
    expect(state.pendingCorpCreditGainReplacement).toBeUndefined();
    expect(state.executionStack).toBeUndefined();
    expect(validateGameState(state)).toMatchObject({ ok: true });
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "gain_credit"),
    ).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      const history = getPlayerView(state, side).publicEvents.slice(
        initial.eventLog.length,
      );
      const effects = history.flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      );
      expect(
        effects
          .filter((e) => e.sourceDefinitionId === 730)
          .map((e) => [e.kind, e.amount]),
      ).toEqual([
        ["damage", 2],
        ["gain_credits", 5],
      ]);
      expect(
        effects
          .filter((e) => e.sourceDefinitionId === 1304)
          .map((e) => e.dieRoll),
      ).toEqual([1]);
      expect(effects.map((e) => e.sourceDefinitionId)).toEqual([
        730, 1304, 730,
      ]);
      expect(history.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "gain_credits",
          sourceDefinitionId: 730,
          side: "runner",
          amount: 5,
        }),
      );
    }
    for (const snapshot of snapshots) replay(snapshot, state);
  },
);

it.each([
  "draw",
  "count",
  "missing",
  "damage",
  "effect",
  "lost caller",
] as const)(
  "rejects an altered %s binding without consuming the Corp answer",
  (part) => {
    const { initial, event } = paidStressTestFixture(1, true);
    const damaged = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const state: GameState = JSON.parse(
      JSON.stringify(applyChoice(damaged, "runner", "draw")),
    );
    const [parent, child] = state.executionStack!;
    if (
      parent?.kind !== "on_play_damage" ||
      child?.kind !== "first_damage_draw"
    )
      throw Error("missing_damage_return");
    if (part === "draw") child.drawSequenceId = child.drawSequenceId! + 1;
    else if (part === "count") child.drawnCount = 99;
    else if (part === "missing") delete child.drawSequenceId;
    else if (part === "damage") parent.damageId += ".wrong";
    else if (part === "lost caller") state.executionStack = [child];
    else parent.nextEffectIndex += 1;
    expect(validateGameState(state).ok).toBe(false);
    const before = structuredClone(state);
    const choice = getLegalActions(state, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ["redirect_1"],
      },
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_TARGET" },
    });
    expect(state).toEqual(before);
  },
);

it("restores a standalone pharmacy draw after ICE damage with no paid caller", () => {
  const { state } = firstDamageRewardFixture(1);
  addRezzedCorpRootForTest(state, 1304, "r1", "control");
  addRezzedCorpRootForTest(state, 541, "r2", "firm");
  const initial = startDamageEncounter(state, 469);
  const damaged = sufferEncounterDamage(initial);
  expect(damaged.executionStack).toBeUndefined();
  const after = applyChoice(damaged, "runner", "draw");
  const restored: GameState = JSON.parse(JSON.stringify(after));
  expect(restored.executionStack).toMatchObject([
    { kind: "first_damage_draw" },
  ]);
  expect(restored.pendingFirstDamageRewards?.returnTo).toBe("standalone");
  expect(validateGameState(restored).errors).toEqual([]);
  const end = applyChoice(restored, "corp", "redirect_1");
  expect(end.runner.credits).toBe(damaged.runner.credits);
  expect(end.randomDrawRecords).toEqual(after.randomDrawRecords);
  expect(end.executionStack).toBeUndefined();
  expect(end.pendingFirstDamageRewards).toBeUndefined();
  expect(validateGameState(end).errors).toEqual([]);
  replay(initial, end);
  replay(restored, end);
});

it("rejects a missing caller even before draw and a completely lost stack after draw", () => {
  const { initial, event } = paidStressTestFixture(1, true);
  const offered = apply(
    initial,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  const interrupted = applyChoice(offered, "runner", "draw");
  for (const original of [offered, interrupted]) {
    const broken: GameState = JSON.parse(JSON.stringify(original));
    delete broken.executionStack;
    expect(validateGameState(broken).ok).toBe(false);
    const side = broken.pendingChoice!.side;
    const action = getLegalActions(broken, side).find(
      (a) => a.type === "resolve_choice",
    )!;
    const before = structuredClone(broken);
    expect(
      applyAction(broken, {
        matchId: broken.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: broken.stateVersion,
        selectedChoices: {
          choiceId: broken.pendingChoice!.choiceId,
          selectedOptionIds: [side === "runner" ? "draw" : "redirect_1"],
        },
      }).ok,
    ).toBe(false);
    expect(broken).toEqual(before);
  }
});

it("refuses duplicate parents, reversed returns and unbound imported frames", () => {
  const { initial, event } = paidStressTestFixture(1, true);
  const damaged = apply(
    initial,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  const caller = damaged.executionStack![0]!;
  const draw = applyChoice(damaged, "runner", "draw").executionStack![1]!;
  for (const stack of [
    [],
    [caller, caller],
    [draw, caller],
    [{ kind: "unknown" }],
    [null],
  ]) {
    const imported: GameState = JSON.parse(
      JSON.stringify({ ...damaged, executionStack: stack }),
    );
    expect(validateGameState(imported).errors).toContain(
      "execution_return_order_invalid",
    );
    const before = structuredClone(imported);
    const action = getLegalActions(imported, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(
      applyAction(imported, {
        matchId: imported.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: imported.stateVersion,
        selectedChoices: {
          choiceId: imported.pendingChoice!.choiceId,
          selectedOptionIds: ["decline"],
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_INVALID_TARGET" } });
    expect(imported).toEqual(before);
  }
});
