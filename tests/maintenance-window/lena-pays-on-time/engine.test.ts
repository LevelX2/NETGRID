import { expect, it } from "vitest";
import { applyPublicChoiceContext } from "../../../packages/engine/src/game/events/public-choice-context";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  CARD,
  PAWNSHOP,
  CLIENTS,
  fixture,
  endTurn,
  install,
  run,
  paidTurn,
  apply,
  offer,
  choose,
  assertReplay,
  resolveIncomeOrder,
} from "./fixture";

it.each(["success", "ended", "aborted"] as const)(
  "pays after an actual %s run, survives the Corp turn and replaces old history after a no-run turn",
  (outcome) => {
    const f = fixture();
    const initial = structuredClone(f.state);
    let state = endTurn(f.state, "corp");
    const installCredits = state.runner.credits;
    const installClicks = state.runner.clicks;
    state = install(state, f.sources[0]!);
    expect(state.runner.credits).toBe(installCredits - 1);
    expect(state.runner.clicks).toBe(installClicks - 1);
    state = run(state, outcome);
    expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
    expect(state.runnerTurnFlags?.successfulRunThisTurn).toBe(
      outcome === "success",
    );
    if (outcome === "aborted")
      expect(state.eventLog.at(-1)?.type).toBe("jack_out");
    if (outcome === "ended")
      expect(state.eventLog.at(-1)?.publicPayload.result).toBe("ended");
    const credits = state.runner.credits;
    state = endTurn(state, "runner");
    expect(state.runner.credits).toBe(credits);
    expect(state.runnerTurnFlags?.runAttemptsLastTurn).toBe(1);
    // Persisted history and the regular snapshot contain the same deterministic state.
    state = JSON.parse(JSON.stringify(state)) as typeof state;
    state = endTurn(state, "corp");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.credits).toBe(credits + 1);
    expect(state.runnerTurnFlags?.runAttemptsLastTurn).toBe(1);
    expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(0);
    expect(state.runner.clicks).toBe(4);
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(state, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "take_hosted_credits",
            side: "runner",
            amount: 1,
            sourceDefinitionId: CARD,
            counterType: "bit",
            removedCounterAmount: 1,
            remainingCounters: 0,
            reason: "start_of_turn",
          }),
        ]),
      );
    }
    state = endTurn(endTurn(state, "runner"), "corp");
    expect(state.runner.credits).toBe(credits + 1);
    expect(state.runnerTurnFlags?.runAttemptsLastTurn).toBe(0);
    state = run(state, "aborted");
    state = endTurn(endTurn(state, "runner"), "corp");
    expect(state.runner.credits).toBe(credits + 2);
    assertReplay(initial, state);
  },
);

it("does not pay without a previous turn or for offered/rejected runs", () => {
  const f = fixture();
  const id = f.sources[0]!;
  // Isolate the first-turn boundary with an already installed source.
  f.state.runner.grip = f.state.runner.grip.filter((ref) => ref !== id);
  f.state.runner.rig.resources.push(id);
  f.state.cardInstances[id]!.zone = {
    side: "runner",
    zone: "rig",
  };
  const initial = structuredClone(f.state);
  let state = endTurn(f.state, "corp");
  const credits = state.runner.credits;
  expect(credits).toBe(initial.runner.credits);
  const offered = offer(state, "runner", (a) => a.type === "start_run");
  const rejected = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offered.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(0);
  state = endTurn(endTurn(state, "runner"), "corp");
  expect(state.runner.credits).toBe(credits);
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(initial, state);
});

it("pays each funded copy once and never retroactively funds late installations", () => {
  const f = fixture();
  const initial = structuredClone(f.state);
  let state = endTurn(f.state, "corp");
  state = run(run(state, "aborted"), "success");
  expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(2);
  const credits = state.runner.credits;
  state = install(install(state, f.sources[0]!), f.sources[1]!);
  expect(state.runner.credits).toBe(credits - 2);
  state = endTurn(endTurn(state, "runner"), "corp");
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.credits).toBe(credits - 2);
  state = run(run(state, "aborted"), "success");
  for (const id of f.sources.slice(0, 2)) {
    expect(state.cardInstances[id]!.counters?.bit).toBe(1);
  }
  expect(state.runner.credits).toBe(credits - 2);
  state = endTurn(endTurn(state, "runner"), "corp");
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.credits).toBe(credits);
  expect(state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds).toEqual(
    expect.arrayContaining(f.sources.slice(0, 2)),
  );
  const payouts = state.eventLog.at(-1)?.publicPayload.resolvedEffects;
  expect(payouts).toEqual(
    [0, 1].map((effectId) =>
      expect.objectContaining({
        effectId,
        kind: "take_hosted_credits",
        amount: 1,
        sourceDefinitionId: CARD,
        remainingCounters: 0,
      }),
    ),
  );
  state = JSON.parse(JSON.stringify(state)) as typeof state;
  state = install(state, f.sources[2]!);
  expect(state.runner.credits).toBe(credits - 1);
  state = endTurn(endTurn(state, "runner"), "corp");
  expect(state.runner.credits).toBe(credits - 1);
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(initial, state);
});

it("keeps mixed sources selectable and rejects invalid and stale choices", () => {
  const f = paidTurn([CARD, CLIENTS]);
  let state = f.state;
  const credits = state.runner.credits;
  const window = JSON.parse(JSON.stringify(state)) as typeof state;
  const action = offer(window, "runner", (a) => a.type === "resolve_choice");
  const invalid = applyAction(window, {
    matchId: window.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: window.stateVersion,
    selectedChoices: {
      choiceId: window.pendingChoice!.choiceId,
      selectedOptionIds: ["source_" + f.sources[2]],
    },
  });
  expect(invalid.ok).toBe(false);
  expect(hashState(window)).toBe(hashState(state));
  state = choose(window, "source_" + f.sources[0]);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.credits).toBe(credits + 2);
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: window.stateVersion,
    selectedChoices: {
      choiceId: window.pendingChoice!.choiceId,
      selectedOptionIds: ["source_" + f.sources[0]],
    },
  });
  expect(stale.ok).toBe(false);
  assertReplay(f.before, state);
});

it("automatically resolves three copies without removing mixed-source ordering", () => {
  const f = paidTurn([CARD, CARD, CARD]);
  expect(f.state.pendingChoice).toBeUndefined();
  expect(
    f.state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds,
  ).toHaveLength(3);
  assertReplay(f.before, f.state);
  const mixed = paidTurn([CARD, CARD, CLIENTS]);
  expect(mixed.state.pendingChoice?.options).toHaveLength(3);
});

it("publishes only faceup start sources and rejects a stale ordering projection", () => {
  const f = paidTurn([CARD, CLIENTS]);
  const hidden = f.state.runner.rig.resources.find(
    (id) => f.state.cardInstances[id]!.definitionId === CLIENTS,
  )!;
  f.state.cardInstances[hidden]!.faceup = false;
  const action = offer(f.state, "runner", (a) => a.type === "resolve_choice");
  const context: Record<string, unknown> = {};
  applyPublicChoiceContext(f.state, action, context);
  expect(context).toMatchObject({
    runnerStartOrderOpened: true,
    runnerStartOrderSourceDefinitionIds: String(CARD),
    runnerStartOrderHiddenSourceCount: 1,
  });
  expect(JSON.stringify(context)).not.toContain("A Few Good Clients");
  expect(JSON.stringify(context)).not.toContain(String(CLIENTS));
  f.state.pendingChoice!.stateVersion--;
  expect(() => applyPublicChoiceContext(f.state, action, {})).toThrow(
    "public_runner_start_order_binding_invalid",
  );
});

it("stops income after native resource removal and does not pay copies left in hand", () => {
  const f = fixture();
  f.state.runner.tags = 1;
  const initial = structuredClone(f.state);
  let state = install(endTurn(f.state, "corp"), f.sources[0]!);
  state = run(state, "aborted");
  const credits = state.runner.credits;
  state = endTurn(state, "runner");
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.sources[0],
    ),
  );
  state = endTurn(state, "corp");
  expect(state.runner.heap).toContain(f.sources[0]);
  expect(state.runner.credits).toBe(credits);
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(initial, state);
});

it.each(["keep", "trash"] as const)(
  "resumes the normal start sequence after an intervening Pawnshop choice: %s",
  (mode) => {
    const f = paidTurn([CARD, PAWNSHOP]);
    const pawnshop = f.state.runner.rig.resources.find(
      (id) => f.state.cardInstances[id]!.definitionId === PAWNSHOP,
    )!;
    const credits = f.state.runner.credits;
    let state = choose(f.state, "source_" + pawnshop);
    expect(state.pendingChoice).toBeDefined();
    const target = state.pendingChoice!.options.find((o) =>
      mode === "trash" ? o.value === f.sources[0] : o.id === "pass",
    );
    if (!target) throw Error(JSON.stringify(state.pendingChoice));
    state = choose(state, target.id);
    state = resolveIncomeOrder(state);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.credits).toBe(credits + (mode === "keep" ? 1 : 2));
    expect(state.runner.heap.includes(f.sources[0]!)).toBe(mode === "trash");
    assertReplay(f.before, state);
  },
);
