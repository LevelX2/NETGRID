import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  fixture,
  use,
  boostActions,
  strength,
  enterEncounter,
} from "../../../../../tests/maintenance-window/uncalibrated-test-adapter/fixture";
import { visibleRunnerRunContinuationBoard } from "../../game/view/runner-run-continuation-board";
import * as registry from "../../card-implementations/registry";
import {
  applyChoice,
  installRunnerProgramForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { preventBoxTrash } from "../../test-fixtures/mystery-box";
afterEach(() => vi.restoreAllMocks());

it.each(
  (["current_run", "current_encounter"] as const).flatMap((duration) =>
    (["direct", "paid_continuation", "prevented"] as const).flatMap((path) =>
      (["safe", "die"] as const).map((mode) => ({ duration, path, mode })),
    ),
  ),
)(
  "keeps $mode parameters with tap and trash through $path, $duration",
  ({ duration, path, mode }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 149 || !impl
          ? impl
          : {
              ...impl,
              runnerRunStrengthBoost: {
                ...impl.runnerRunStrengthBoost!,
                cost: { tap: true, trashSelf: true },
                amount: 4,
                duration,
                dieAlternative: { sides: 6, successAtLeast: 1, amount: 6 },
              },
            };
      },
    );
    const f = fixture({ support: 149, protection: path !== "direct" });
    const guard =
      path !== "direct" ? installRunnerProgramForTest(f.state, 250) : undefined;
    const before = structuredClone(f.state);
    const a = boostActions(before).find(
      (a) => a.payload?.strengthBoostMode === mode,
    )!;
    expect(a.costs).toEqual([{ trashInstalledCardId: f.ids[0] }]);
    expect(a.payload?.cardImplementationTapSourceCost).toBe(true);
    expect(a.runnerStrengthBoostQuote).toMatchObject({
      complete: false,
      reason: "source_cost_response_projection_required",
    });
    expect(a.runnerStrengthBoostQuote).not.toHaveProperty("outcomes");
    let after = use(before, (a) => a.payload?.strengthBoostMode === mode);
    if (path !== "direct") {
      expect(after.pendingPreventableTrashCostContinuation).toMatchObject({
        amount: 4,
        duration,
        mode,
        dieAlternative: { sides: 6, successAtLeast: 1, amount: 6 },
      });
      expect(after.randomCounter).toBe(before.randomCounter);
      if (path === "prevented")
        after = preventBoxTrash(after, guard!, f.ids[0]!);
      else
        for (let n = 0; n < 6 && after.pendingChoice; n++) {
          const pass = after.pendingChoice.options.find(
            (o) => o.metadata?.optionKind === "allow_trash",
          );
          expect(pass).toBeDefined();
          after = applyChoice(after, "runner", pass!.id);
        }
    }
    expect(after.pendingPreventableTrashCostContinuation).toBeUndefined();
    if (path === "prevented") {
      expect(strength(after, f.target)).toBe(strength(before, f.target));
      expect(after.run!.runStrengthBoostUsedSourceIds).toBeUndefined();
      expect(after.randomCounter).toBe(before.randomCounter);
      expect(after.runner.rig.programs).toContain(f.ids[0]);
      expect(after.runner.heap).not.toContain(f.ids[0]);
    } else {
      expect(after.runner.heap).toContain(f.ids[0]);
      expect(after.runner.rig.programs).not.toContain(f.ids[0]);
      expect(strength(after, f.target)).toBe(
        strength(before, f.target) + (mode === "safe" ? 4 : 6),
      );
      expect(after.run!.runStrengthBoostUsedSourceIds).toEqual(f.ids);
      expect(after.randomCounter - before.randomCounter).toBe(
        mode === "safe" ? 0 : 1,
      );
      expect(after.eventLog.at(-1)!.publicPayload).toMatchObject({
        strengthBoostMode: mode,
        strengthBoostDuration: duration,
        strengthBonusApplied: mode === "safe" ? 4 : 6,
      });
    }
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);

it("keeps once-per-run use after leaving and returning to the same ICE and refreshes on a new run", () => {
  const f = fixture({ iceCount: 2 });
  let state = use(f.state, (a) => a.payload?.strengthBoostMode === "safe");
  state = use(state, (a) => a.type === "pump_breaker");
  state = use(state, (a) => a.type === "break_subroutine");
  state = use(state, (a) => a.type === "continue_run");
  expect(strength(state, f.target)).toBe(0);
  // Return to the already passed outer ICE using the Engine encounter transition.
  state.run!.position = { kind: "ice", serverId: "hq", iceIndex: 1 };
  state.run!.approachedIceId = f.state.run!.encounteredIceId!;
  state = enterEncounter(state);
  expect(state.run!.encounteredIceId).toBe(f.state.run!.encounteredIceId);
  expect(strength(state, f.target)).toBe(0);
  expect(boostActions(state)).toEqual([]);
  state = use(state, (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  state = use(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = enterEncounter(state);
  expect(boostActions(state)).toHaveLength(2);
  state = use(state, (a) => a.payload?.strengthBoostMode === "safe");
  expect(strength(state, f.target)).toBe(1);
});

it("offers both bound modes for zero credits, preserves RNG and applies the safe Engine outcome", () => {
  const f = fixture();
  f.state.runner.credits = 0;
  const before = structuredClone(f.state);
  const actions = boostActions(before);
  expect(actions).toHaveLength(2);
  expect(new Set(actions.map((a) => a.actionId)).size).toBe(2);
  expect(actions.every((a) => a.costs.length === 0)).toBe(true);
  expect(hashState(before)).toBe(hashState(f.state));
  const safe = actions.find((a) => a.payload!.strengthBoostMode === "safe")!;
  const after = use(before, (a) => a.actionId === safe.actionId);
  expect(strength(after, f.target)).toBe(strength(before, f.target) + 1);
  expect(after.randomCounter).toBe(before.randomCounter);
  expect(after.randomDrawRecords).toEqual(before.randomDrawRecords);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.clicks).toBe(before.runner.clicks);
  expect(after.run!.brokenSubroutineIndexes).toEqual([]);
  expect(boostActions(after)).toEqual([]);
  const q = safe.runnerStrengthBoostQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  expect(q.outcomes[0]!.after).toEqual(
    visibleRunnerRunContinuationBoard({
      ...after,
      stateVersion: before.stateVersion,
    }),
  );
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});

it("resolves all six native die results once, including failed usage and deterministic replay", () => {
  const seen = new Set<number>();
  for (let n = 0; n < 80 && seen.size < 6; n++) {
    const f = fixture({ seed: `adapter-roll-${n}` });
    const before = structuredClone(f.state);
    const action = boostActions(before).find(
      (a) => a.payload!.strengthBoostMode === "die",
    )!;
    const after = use(before, (a) => a.actionId === action.actionId);
    const roll = after.eventLog.at(-1)!.publicPayload
      .strengthBoostDieRoll as number;
    expect(roll).toBeGreaterThanOrEqual(1);
    expect(roll).toBeLessThanOrEqual(6);
    seen.add(roll);
    const amount = roll >= 4 ? 3 : 0;
    expect(strength(after, f.target) - strength(before, f.target)).toBe(amount);
    expect(after.randomCounter).toBe(before.randomCounter + 1);
    expect(after.randomDrawRecords.at(-1)!.purpose).toEqual([
      65,
      before.run!.runId,
      f.ids[0],
      f.target,
    ]);
    expect(after.runner.grip).toEqual(before.runner.grip);
    expect(after.run!.brokenSubroutineIndexes).toEqual([]);
    expect(boostActions(after)).toEqual([]);
    for (const side of ["runner", "corp"] as const) {
      expect(
        getPlayerView(after, side).publicEvents.at(-1)!.publicPayload,
      ).toMatchObject({
        sourceCardDefinitionId: 1237,
        targetCardDefinitionId: 251,
        strengthBoostMode: "die",
        strengthBoostDieRoll: roll,
        strengthBonusApplied: amount,
        strengthBoostDuration: "current_encounter",
      });
    }
    const q = action.runnerStrengthBoostQuote!;
    if (!q.complete) throw Error(q.reason);
    expect(q.outcomes.find((o) => o.dieResults.includes(roll))!.after).toEqual(
      visibleRunnerRunContinuationBoard({
        ...after,
        stateVersion: before.stateVersion,
      }),
    );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  }
  expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
});

it("stacks copies, removes encounter strength before the next ICE, and keeps the per-run limit", () => {
  const f = fixture({ copies: 2, iceCount: 2 });
  let state = f.state;
  for (const source of f.ids)
    state = use(
      state,
      (a) => a.source === source && a.payload?.strengthBoostMode === "safe",
    );
  expect(strength(state, f.target)).toBe(2);
  expect(boostActions(state)).toEqual([]);
  state = use(state, (a) => a.type === "pump_breaker");
  state = use(state, (a) => a.type === "break_subroutine");
  state = use(state, (a) => a.type === "continue_run");
  expect(strength(state, f.target)).toBe(0);
  state = enterEncounter(state);
  expect(strength(state, f.target)).toBe(0);
  expect(boostActions(state)).toEqual([]);
  state = use(state, (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  expect(strength(state, f.target)).toBe(0);
});

it.each([
  "target_inactive",
  "source_inactive",
  "foreign",
  "uninstalled",
  "wrong_window",
  "stale",
])("rejects %s without consuming a use or random draw", (kind) => {
  const f = fixture();
  const action = boostActions(f.state)[1]!;
  if (kind === "target_inactive")
    f.state.cardInstances[f.target]!.maintenance = true;
  if (kind === "source_inactive")
    f.state.cardInstances[f.ids[0]!]!.maintenance = true;
  if (kind === "foreign") f.state.cardInstances[f.target]!.controller = "corp";
  if (kind === "uninstalled")
    f.state.cardInstances[f.target]!.zone = { side: "runner", zone: "grip" };
  if (kind === "wrong_window") f.state = structuredClone(f.installed);
  const hash = hashState(f.state);
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion - (kind === "stale" ? 1 : 0),
  });
  expect(result.ok).toBe(false);
  expect(hashState(f.state)).toBe(hash);
});

it("boosts a nonmatching Tuning Fork without granting wall coverage", () => {
  const f = fixture({ breaker: 711 });
  expect(strength(f.state, f.target)).toBe(2);
  const state = use(f.state, (a) => a.payload?.strengthBoostMode === "safe");
  expect(strength(state, f.target)).toBe(3);
  expect(
    getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine",
    ),
  ).toEqual([]);
});

it("accepts hosted active breakers and leaves a strength-independent break unchanged", () => {
  const f = fixture({ breaker: 1220 });
  f.state.cardInstances[f.target]!.hostedOn = f.ids[0]!;
  const beforeBreak = getLegalActions(f.state, "runner").filter(
    (a) => a.type === "break_subroutine",
  );
  const after = use(f.state, (a) => a.payload?.strengthBoostMode === "safe");
  expect(strength(after, f.target)).toBe(1);
  expect(
    getLegalActions(after, "runner")
      .filter((a) => a.type === "break_subroutine")
      .map((a) => a.costs),
  ).toEqual(beforeBreak.map((a) => a.costs));
});

it.each(["current_run", "current_encounter"] as const)(
  "preserves independent amount, die threshold and %s duration",
  (duration) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1237 || !impl
          ? impl
          : {
              ...impl,
              runnerRunStrengthBoost: {
                ...impl.runnerRunStrengthBoost!,
                amount: 2,
                duration,
                dieAlternative: { sides: 6, successAtLeast: 1, amount: 5 },
              },
            };
      },
    );
    const f = fixture();
    const after = use(f.state, (a) => a.payload?.strengthBoostMode === "die");
    expect(strength(after, f.target)).toBe(5);
    expect(after.eventLog.at(-1)!.publicPayload.strengthBoostDuration).toBe(
      duration,
    );
    let passed = use(after, (a) => a.type === "break_subroutine");
    passed = use(passed, (a) => a.type === "continue_run");
    expect(strength(passed, f.target)).toBe(duration === "current_run" ? 5 : 0);
  },
);
