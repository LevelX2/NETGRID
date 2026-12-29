import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  amount,
  apply,
  beginTrace,
  endTurn,
  fixture,
  offer,
  replay,
  runnerBid,
  select,
} from "./fixture";

it("keeps three separate pools through Run end and Corp turn, then refills only missing credits", () => {
  const f = fixture(3);
  let state = runnerBid(beginTrace(f.state), 3);
  const ids = state.trace!.runnerBidPaymentSelection!.sourceCardInstanceIds;
  for (const contribution of [2, 1, 0]) state = amount(state, contribution);
  expect(ids.map((id) => state.cardInstances[id]!.counters?.bit ?? 0)).toEqual([
    0, 1, 2,
  ]);
  for (let i = 0; state.run && i < 10; i++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    const actions = getLegalActions(state, side);
    const action =
      actions.find((a) => a.type === "jack_out") ??
      actions.find((a) => a.type === "continue_run");
    if (!action) throw Error("Run completion action missing");
    state = apply(state, action);
  }
  expect(state.run).toBeUndefined();
  expect(ids.map((id) => state.cardInstances[id]!.counters?.bit ?? 0)).toEqual([
    0, 1, 2,
  ]);
  state = endTurn(state);
  expect(state.activeSide).toBe("corp");
  expect(ids.map((id) => state.cardInstances[id]!.counters?.bit ?? 0)).toEqual([
    0, 1, 2,
  ]);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = endTurn(state);
  expect(ids.map((id) => state.cardInstances[id]!.counters?.bit)).toEqual([
    2, 2, 2,
  ]);
  expect(getPlayerView(state, "runner").own.memoryLimit).toBe(
    f.state.runner.memoryLimit + 3,
  );
  replay(f.initial, state);
});

it("pays an Operation trace outside a run in the Corp turn and preserves automatic success", () => {
  const f = fixture(1, "modern_open", true);
  let state = endTurn(f.state);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.operation,
    ),
  );
  expect(state.run).toBeUndefined();
  state = runnerBid(state, 2);
  state = amount(state, 1);
  expect(state.cardInstances[f.sources[0]!]!.counters?.bit).toBe(1);
  expect(state.runner.tags).toBeGreaterThan(0);
  expect(state.eventLog.at(-1)!.publicPayload.traceSuccessful).toBe(true);
  replay(f.initial, state);
});

it("provides no Base Link or generic bid under Classic and keeps Blind allocations private until reveal", () => {
  const noLink = fixture(1, "classic_blind");
  let state = amount(beginTrace(noLink.state), 0);
  if (state.trace?.status === "base_link") state = select(state, "pass");
  expect(state.pendingChoice!.options.map((o) => o.value)).toEqual([0]);
  state = amount(state, 0);
  expect(state.cardInstances[noLink.sources[0]!]!.counters?.bit).toBe(2);

  const f = fixture(2, "classic_blind", false, true);
  state = amount(beginTrace(f.state), 1);
  state = select(
    state,
    state.pendingChoice!.options.find((o) => o.value === f.link)!.id,
  );
  state = amount(state, 2);
  const opened = state;
  state = amount(state, 1);
  for (const s of [opened, state]) {
    const event = getPlayerView(s, "corp").publicEvents.at(-1)!;
    for (const key of [
      "runnerBid",
      "traceLinkPaymentAmount",
      "traceLinkPaymentSourceDefinitionId",
      "traceLinkCreditPayments",
      "traceLinkPaymentChoiceOpened",
    ]) {
      expect(event.publicPayload[key]).toBeUndefined();
    }
    expect(f.sources.map((id) => s.cardInstances[id]!.counters?.bit)).toEqual([
      2, 2,
    ]);
  }
  state = amount(state, 1);
  expect(f.sources.map((id) => state.cardInstances[id]!.counters?.bit)).toEqual(
    [1, 1],
  );
  expect(
    state.eventLog.at(-1)!.publicPayload.traceLinkCreditPayments,
  ).toBeDefined();
  replay(f.initial, state);
});

it.each([0, 1])(
  "offers voluntary credits for a printed post-bid Link ability (%s hosted)",
  (contribution) => {
    const f = fixture(1, "modern_open", false, true);
    let state = amount(beginTrace(f.state), 0);
    state = select(state, "pass");
    state = amount(state, 0);
    expect(state.trace?.status).toBe("post_bid_link");
    state = select(
      state,
      state.pendingChoice!.options.find((o) => o.value === f.link)!.id,
    );
    expect(state.pendingChoice?.presentationKey).toBe("trace_link_payment");
    const pool = state.runner.credits;
    state = amount(state, contribution);
    expect(state.trace?.postBidLinkBonus).toBe(1);
    expect(state.eventLog.at(-1)!.publicPayload.runnerBid).not.toBe(1);
    expect(state.runner.credits).toBe(pool - (1 - contribution));
    expect(state.cardInstances[f.sources[0]!]!.counters?.bit ?? 0).toBe(
      2 - contribution,
    );
    state = select(state, "pass");
    replay(f.initial, state);
  },
);

it("cannot fund installs or breaks and rejects stale, overdrawn or removed sources atomically", () => {
  const f = fixture();
  f.state.runner.credits = 0;
  const program = moveRunnerCardToGrip(f.state, 631);
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "install_card" && a.source === program,
    ),
  ).toBe(false);
  f.state.runner.credits = 3;
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === program,
    ),
  );
  expect(state.runner.credits).toBe(0);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_ice" && a.source === f.ice),
  );
  expect(state.run?.phase).toBe("encounter_ice");
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "pump_breaker" || a.type === "break_subroutine",
    ),
  ).toBe(false);
  const withOrdinaryCredits = structuredClone(state);
  withOrdinaryCredits.runner.credits = 2;
  expect(
    getLegalActions(withOrdinaryCredits, "runner").some(
      (a) => a.type === "pump_breaker",
    ),
  ).toBe(true);
  for (let i = 0; !state.trace && i < 10; i++)
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "continue_run"),
    );
  expect(state.trace?.status).toBe("corp_bid");
  const opened = runnerBid(state, 2);
  for (const invalid of ["stale", "overdraw", "removed", "excess"] as const) {
    const current = structuredClone(opened);
    const id = f.sources[0]!;
    if (invalid === "overdraw") current.cardInstances[id]!.counters!.bit = 0;
    if (invalid === "removed") {
      current.runner.rig.hardware = current.runner.rig.hardware.filter(
        (x) => x !== id,
      );
      current.runner.heap.push(id);
      current.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      expect(getPlayerView(current, "runner").own.memoryLimit).toBe(4);
    }
    const before = hashState(current);
    const a = offer(current, "runner", (a) => a.type === "resolve_choice");
    const result = applyAction(current, {
      matchId: current.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion:
        current.stateVersion - (invalid === "stale" ? 1 : 0),
      selectedChoices: {
        choiceId: current.pendingChoice!.choiceId,
        selectedOptionIds: [invalid === "excess" ? "bid_3" : "bid_2"],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(current)).toBe(before);
  }
});
