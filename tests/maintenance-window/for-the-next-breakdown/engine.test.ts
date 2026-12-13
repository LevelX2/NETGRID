import { expect, it } from "vitest";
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

it("installs for one credit, loads three bank credits atomically, and never refills", () => {
  const before = start();
  const installed = install(before, RESERVE);
  expect(installed.state.runner.credits).toBe(29);
  expect(installed.state.runner.clicks).toBe(11);
  expect(installed.state.cardInstances[installed.id]!.counters?.bit).toBe(3);
  expect(installed.state.runner.rig.hardware).toContain(installed.id);
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(installed.state, side);
    const event = view.publicEvents.at(-1)!;
    expect(event.publicPayload.counterMutations).toEqual(
      expect.arrayContaining([expect.objectContaining({ after: 3 })]),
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

it("pays two, then combines the last credit with cash, trashes the empty source and completes maintenance", () => {
  const f = fixture();
  f.state.runner.credits = 1;
  const before = structuredClone(f.state);
  const first = apply(f.state, repair(f.state, f.target, [2]));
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
    expect(unused.cardInstances[id]!.counters?.bit).toBe(3);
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
  let next = after;
  const used = new Set();
  for (const id of ["decline", "draw"]) {
    const choice = next.pendingChoice!;
    expect(choice.source).toBe("maintenance.normal_completion_draw");
    used.add(choice.sourceCardInstanceId);
    next = apply(
      next,
      offer(next, (a) => a.type === "resolve_choice"),
      { choiceId: choice.choiceId, selectedOptionIds: [id] },
    );
  }
  expect(used).toEqual(new Set(f.sources));
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runner.grip).toHaveLength(before.runner.grip.length + 1);
  replay(before, next);
});

it("applies Pit Crew's normal discount, allows its own maintenance and excludes all other payments", () => {
  const f = fixture(1, true);
  f.state.runner.credits = 0;
  const discounted = repair(f.state, f.target, [1]);
  expect(discounted.costs[0]!.credits).toBe(1);
  const after = apply(f.state, discounted);
  expect(after.cardInstances[f.sources[0]!]!.counters?.bit).toBe(2);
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
  const restored = apply(after, repair(after, f.pit!, [2]));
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

it("preserves the paid completion and reward choice through a snapshot and deterministic replay", () => {
  const f = fixture(1, false, true);
  f.state.cardInstances[f.sources[0]!]!.counters = { bit: 2 };
  f.state.runner.credits = 0;
  const before = structuredClone(f.state);
  const maintained = apply(f.state, repair(f.state, f.target, [2]));
  expect(maintained.runner.heap).toContain(f.sources[0]);
  expect(maintained.pendingChoice?.source).toBe(
    "maintenance.normal_completion_draw",
  );
  const restored = JSON.parse(JSON.stringify(maintained));
  const choice = restored.pendingChoice!;
  const after = apply(
    restored,
    offer(restored, (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: ["draw"] },
  );
  expect(after.runner.grip).toHaveLength(before.runner.grip.length + 2);
  for (const side of ["runner", "corp"] as const) {
    const events = JSON.stringify(getPlayerView(after, side).publicEvents);
    for (const id of after.runner.grip.filter(
      (id) => !before.runner.grip.includes(id),
    ))
      expect(events).not.toContain('"' + id + '"');
  }
  replay(before, after);
});
