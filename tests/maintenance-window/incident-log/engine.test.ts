import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  ready,
  play,
  operation,
  apply,
  offer,
  choose,
  assertReplay,
  endTurn,
  run,
  finishTrace,
} from "./fixture";
import { installRunnerResourceForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it("gains two without cash and never opens a trace merely because of a recent run", () => {
  for (const initial of [
    fixture().state,
    ready("none", "modern_open", false).state,
    ready("aborted", "modern_open", false).state,
  ]) {
    initial.corp.credits = 0;
    expect(operation(initial)).toBeDefined();
    const before = hashState(initial);
    const legal = operation(initial)!;
    expect(
      applyAction(initial, {
        matchId: initial.matchId,
        side: "corp",
        actionId: legal.actionId,
        clientKnownStateVersion: initial.stateVersion - 1,
      }).ok,
    ).toBe(false);
    expect(hashState(initial)).toBe(before);
    const state = play(initial);
    expect(state.corp.credits).toBe(2);
    expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(0);
    assertReplay(initial, state);
  }
});

it.each(["success", "ended", "aborted", "none"] as const)(
  "offers exactly one optional trace with strained ICE and %s run history; decline keeps income",
  (outcome) => {
    const initial = ready(outcome).state;
    const opened = play(initial);
    expect(opened.corp.credits).toBe(initial.corp.credits + 2);
    expect(opened.trace).toBeUndefined();
    expect(opened.pendingChoice).toMatchObject({
      side: "corp",
      source: "card_effect.optional_trace",
    });
    expect(
      opened.pendingChoice!.options.map((option) => option.id).sort(),
    ).toEqual(["decline", "trace"]);
    const state = choose(opened, "decline");
    expect(state.corp.credits).toBe(initial.corp.credits + 2);
    expect(state.runner.tags).toBe(0);
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      optionalTraceDecision: "decline",
    });
    assertReplay(initial, state);
  },
);

it("uses the credited money for the normal trace, preserves zero bids, and allows another copy", () => {
  const initial = ready().state;
  let state = choose(play(initial), "trace");
  expect(state.trace).toMatchObject({
    traceLimit: 3,
    corpBidMax: 3,
    status: "corp_bid",
  });
  state = finishTrace(state, 3);
  expect(state.corp.credits).toBe(0);
  expect(state.runner.tags).toBe(1);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "gain_credit"),
  );
  state = finishTrace(choose(play(state), "trace"));
  expect(state.corp.credits).toBe(3);
  expect(state.runner.tags).toBe(2);
  assertReplay(initial, state);
});

it.each([
  ["modern_open", 3, 0],
  ["classic_blind", 0, 0],
  ["classic_blind_corp_ties", 0, 1],
] as const)(
  "retains %s equality rules and private bid commitments",
  (profile, runnerBid, tags) => {
    const initial = ready("aborted", profile).state;
    initial.runner.credits = runnerBid;
    const opened = choose(play(initial), "trace");
    const committed = choose(opened, "bid_0");
    if (profile !== "modern_open") {
      const opponent = getPlayerView(committed, "runner");
      expect(opponent.trace?.corpBid).toBeUndefined();
      expect(
        opponent.publicEvents.at(-1)?.publicPayload.corpBid,
      ).toBeUndefined();
    }
    const state = finishTrace(committed, 0, runnerBid);
    expect(state.runner.tags).toBe(tags);
    expect(state.corp.credits).toBe(initial.corp.credits + 2);
    assertReplay(initial, state);
  },
);

it("several runs still offer only one trace and ordinary tag avoidance prevents its single tag", () => {
  const f = fixture("modern_open", true);
  const protection = installRunnerResourceForTest(f.state, 373);
  let state = endTurn(f.state, "corp");
  state = run(run(state, "aborted"), "aborted");
  const initial = endTurn(state, "runner");
  initial.cardInstances[f.ice]!.counters = { strain: 2 };
  state = choose(choose(choose(play(initial), "trace"), "bid_0"), "bid_0");
  expect(state.pendingChoice?.source).toContain("event_modification");
  const prevent = state.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "prevent_tag",
  );
  expect(prevent).toBeDefined();
  state = choose(state, prevent!.id);
  expect(state.runner.tags).toBe(0);
  expect(state.runner.heap).toContain(protection);
  expect(state.trace).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(initial.corp.credits + 2);
  assertReplay(initial, state);
});

it("revalidates choices atomically and resumes the offered choice from a serialized snapshot", () => {
  const initial = ready().state;
  const opened = play(initial),
    choice = opened.pendingChoice!;
  const action = offer(opened, "corp", (a) => a.type === "resolve_choice");
  const before = hashState(opened);
  for (const delta of [
    { side: "runner" as const },
    { clientKnownStateVersion: opened.stateVersion - 1 },
    {
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["foreign"],
      },
    },
    {
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["trace", "decline"],
      },
    },
  ]) {
    expect(
      applyAction(opened, {
        matchId: opened.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: opened.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: ["trace"],
        },
        ...delta,
      }).ok,
    ).toBe(false);
    expect(hashState(opened)).toBe(before);
  }
  const state = finishTrace(
    choose(JSON.parse(JSON.stringify(opened)), "trace"),
  );
  expect(state.corp.credits).toBe(initial.corp.credits + 2);
  expect(state.runner.tags).toBe(1);
  assertReplay(initial, state);
});
