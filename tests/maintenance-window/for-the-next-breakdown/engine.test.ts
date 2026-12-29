import { expect, it } from "vitest";
import { cardSpec as pitCrew } from "../../../packages/cards/src/specs/maintenance-window/mw_r20_pit-crew.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { restrictedHostedCredits } from "../../../packages/engine/src/game/run/run-duration-payment";
import { runnerMaintenancePayment } from "../../../packages/shared/src/index";
import {
  apply,
  fixture,
  install,
  offer,
  repair,
  replay,
  start,
  RESERVE,
} from "./fixture";

it("installs for zero credits, loads two bank credits atomically, and never refills", () => {
  const before = start();
  const installed = install(before, RESERVE);
  expect(installed.state.runner.credits).toBe(before.runner.credits);
  expect(installed.state.runner.clicks).toBe(before.runner.clicks - 1);
  expect(installed.state.cardInstances[installed.id]!.counters?.bit).toBe(2);
  expect(installed.state.runner.rig.hardware).toContain(installed.id);
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(installed.state, side);
    const event = view.publicEvents.at(-1)!;
    expect(event.publicPayload.counterMutations).toEqual(
      expect.arrayContaining([expect.objectContaining({ after: 2 })]),
    );
  }
  replay(before, installed.state);
  const f = fixture();
  f.state.cardInstances[f.sources[0]!]!.counters = { bit: 1 };
  f.state.runner.clicks = 0;
  let state = apply(
    f.state,
    offer(f.state, (a) => a.type === "end_turn"),
  );
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = apply(
      state,
      offer(state, (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options
          .slice(0, choice.minSelections)
          .map((o) => o.id),
      },
    );
  }
  state = apply(
    state,
    offer(state, (a) => a.type === "mandatory_draw", "corp"),
  );
  state.corp.clicks = 0;
  state = apply(
    state,
    offer(state, (a) => a.type === "end_turn", "corp"),
  );
  expect(state.cardInstances[f.sources[0]!]!.counters?.bit).toBe(1);
});

it("pays one with cash, then combines the last credit with cash, trashes the empty source and completes maintenance", () => {
  const f = fixture();
  f.state.runner.credits = 2;
  const before = structuredClone(f.state);
  const first = apply(f.state, repair(f.state, f.target, [1]));
  expect(first.runner.credits).toBe(1);
  expect(first.cardInstances[f.sources[0]!]!.counters?.bit).toBe(1);
  const last = apply(first, repair(first, f.second, [1]));
  expect(last.runner.credits).toBe(0);
  expect(last.runner.clicks).toBe(2);
  expect(last.runner.heap).toContain(f.sources[0]);
  expect(last.cardInstances[f.second]!.maintenance).toBeUndefined();
  expect(last.cardInstances[f.target]!.maintenance).toBeUndefined();
  expect(last.normalMaintenanceThisTurn?.controllers).toContain("runner");
  expect(
    last.eventLog.at(-1)!.publicPayload.normalMaintenancePayment,
  ).toMatchObject({
    poolCredits: 1,
    sources: [{ amount: 1, remaining: 0, trashed: true }],
  });
  replay(before, last);
});

it("offers voluntary non-use and multiple separate sources, with zero free credits", () => {
  const f = fixture(2);
  const unused = apply(f.state, repair(f.state, f.target, [0, 0]));
  for (const id of f.sources)
    expect(unused.cardInstances[id]!.counters?.bit).toBe(2);
  expect(unused.runner.credits).toBe(f.state.runner.credits - 2);
  f.state.runner.credits = 0;
  for (const id of f.sources) f.state.cardInstances[id]!.counters = { bit: 1 };
  const before = structuredClone(f.state);
  const actions = getLegalActions(f.state, "runner").filter(
    (a) => a.type === "repair_card" && a.source === f.target,
  );
  expect(actions).toHaveLength(1);
  expect(runnerMaintenancePayment(actions[0]!)?.hostedCredits).toBe(2);
  const after = apply(f.state, actions[0]!);
  for (const id of f.sources) expect(after.runner.heap).toContain(id);
  expect(after.cardInstances[f.target]!.maintenance).toBeUndefined();
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.grip).toEqual(before.runner.grip);
  replay(before, after);
});

it("applies Pit Crew's normal discount, allows its own maintenance and excludes all other payments", () => {
  const f = fixture(1, true);
  f.state.runner.credits = 0;
  const discounted = repair(f.state, f.target, [1]);
  expect(discounted.costs[0]!.credits).toBe(1);
  const after = apply(f.state, discounted);
  expect(after.cardInstances[f.sources[0]!]!.counters?.bit).toBe(1);
  expect(
    getLegalActions(after, "runner").some(
      (a) => a.source === f.pit && a.type === "activated_card_ability",
    ),
  ).toBe(false);
  for (const use of [
    "install_programs",
    "play_events",
    "remove_tags",
    "increase_link",
    "using_icebreaker_during_run",
    "rez_ice",
  ] as const)
    expect(restrictedHostedCredits(after, use)).toBe(0);
  after.cardInstances[f.pit!]!.maintenance = true;
  const price = pitCrew.engine.maintenance.repair.credits;
  const balance = after.cardInstances[f.sources[0]!]!.counters!.bit!;
  const pitActions = () =>
    getLegalActions(after, "runner").filter(
      (a) => a.type === "repair_card" && a.source === f.pit,
    );
  expect(pitActions()).toEqual([]);
  // The discount applies only to other targets. Combine the remaining
  // reserved credit with exactly the missing cash for Pit Crew itself.
  after.runner.credits = price - balance;
  const before = structuredClone(after);
  const ownRepair = repair(after, f.pit!, [balance]);
  expect(ownRepair.costs[0]!.credits).toBe(price);
  const restored = apply(after, ownRepair);
  expect(restored.runner.credits).toBe(0);
  replay(before, restored);
  expect(restored.runner.heap).toContain(f.sources[0]);
  expect(restored.cardInstances[f.pit!]!.maintenance).toBeUndefined();
});

it("rejects stale, underfunded, wrong-side, inactive-source and wrong-timing offers atomically", () => {
  const f = fixture();
  f.state.runner.credits = 0;
  const action = repair(f.state, f.target, [2]);
  for (const mode of [
    "stale",
    "empty",
    "no_clicks",
    "inactive",
    "timing",
    "target",
    "side",
  ] as const) {
    const state = structuredClone(f.state);
    if (mode === "empty")
      state.cardInstances[f.sources[0]!]!.counters = { bit: 1 };
    if (mode === "no_clicks") state.runner.clicks = 0;
    if (mode === "inactive") state.cardInstances[f.sources[0]!]!.faceup = false;
    if (mode === "timing") {
      state.activeSide = "corp";
      state.timingPoint = "corp_action.main";
    }
    if (mode === "target") delete state.cardInstances[f.target]!.maintenance;
    const hash = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: mode === "side" ? "corp" : "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion - (mode === "stale" ? 1 : 0),
    });
    expect(result.ok, mode).toBe(false);
    expect(hashState(state), mode).toBe(hash);
    expect(hashState(result.state), mode).toBe(hash);
  }
});

it("preserves the paid completion without a draw or reward choice through a snapshot and deterministic replay", () => {
  const f = fixture(1, false, true);
  f.state.cardInstances[f.sources[0]!]!.counters = { bit: 2 };
  f.state.runner.credits = 0;
  const before = structuredClone(f.state);
  const maintained = apply(f.state, repair(f.state, f.target, [2]));
  expect(maintained.runner.heap).toContain(f.sources[0]);
  expect(maintained.pendingChoice).toBeUndefined();
  const after = JSON.parse(JSON.stringify(maintained));
  expect(hashState(after)).toBe(hashState(maintained));
  expect(after.runner.grip).toEqual(before.runner.grip);
  replay(before, after);
});
