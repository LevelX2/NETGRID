import { afterEach, describe, expect, it, vi } from "vitest";
import * as registry from "../../card-implementations/registry";
import { visibleRunnerRunContinuationBoard } from "../../game/view/runner-run-continuation-board";
afterEach(() => vi.restoreAllMocks());
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  trioFixture,
  useTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";

describe("Dummy Plug's prepaid source consumption", () => {
  it.each(
    [0, 3].flatMap((price) =>
      [1, 2].flatMap((count) =>
        (["ignore", "equal"] as const).map((strengthRequirement) => ({
          price,
          count,
          strengthRequirement,
        })),
      ),
    ),
  )(
    "preserves independent price $price, count $count and strength $strengthRequirement through native offers and payment",
    ({ price, count, strengthRequirement }) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id !== 1220 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
                a.kind === "break_subroutine"
                  ? {
                      ...a,
                      count,
                      strengthRequirement,
                      cost: { kind: "credit" as const, amount: price },
                    }
                  : a,
              ),
            };
      });
      const f = trioFixture([1220], "Cortical Scanner");
      if (strengthRequirement === "equal") {
        expect(
          getLegalActions(f.state, "runner").some(
            (a) => a.type === "break_subroutine",
          ),
        ).toBe(false);
        f.state.cardInstances[f.ids[0]!]!.strengthModifier = f.iceDef.strength!;
      }
      const before = structuredClone(f.state);
      const action = getLegalActions(before, "runner").find(
        (a) =>
          a.type === "break_subroutine" &&
          (a.subroutineIndexes?.length ?? 1) === count,
      )!;
      expect(action).toBeDefined();
      expect(action.source).toBe(f.ids[0]);
      const requestedIndexes = action.subroutineIndexes ?? [Number(action.payload?.subroutineIndex)];
      expect(requestedIndexes).toHaveLength(count);
      expect(action.costs).toEqual([
        { credits: price },
        { trashInstalledCardId: f.ids[0] },
      ]);
      const q = action.runnerRunActionQuote!;
      expect(q.complete).toBe(true);
      const after = useTrioAction(
        before,
        (a) => a.actionId === action.actionId,
      );
      expect(after.runner.credits).toBe(before.runner.credits - price);
      expect(after.runner.heap).toContain(f.ids[0]);
      expect(after.run!.brokenSubroutineIndexes).toEqual([...requestedIndexes].sort((a, b) => a - b));
      expect(after.runner.rig.programs).toEqual(before.runner.rig.programs.filter((id) => id !== f.ids[0]));
      expect(after.cardInstances[f.ids[0]!]?.zone).toEqual({ side: "runner", zone: "heap" });
      if (!q.complete) throw Error(q.reason);
      expect(q.payment.normalCreditsSpent).toBe(price);
      expect(q.after).toEqual(
        visibleRunnerRunContinuationBoard({
          ...after,
          stateVersion: before.stateVersion,
        }),
      );
      expect(q.encounterAfter!.remainingSubroutineIds).toHaveLength(3 - count);
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
    },
  );

  it.each(["Wall of Static", "Cortical Scanner", "Data Raven"])(
    "breaks exactly one %s subroutine regardless of strength, paying both costs",
    (ice) => {
      const f = trioFixture([1220], ice);
      expect(f.installedState.runner.credits).toBe(30);
      expect(f.installedState.runner.memoryUsed).toBe(1);
      expect(
        getPlayerView(f.state, "runner").own.rig!.find(
          (c) => c.instanceId === f.ids[0],
        )?.strength,
      ).toBe(0);
      const before = f.state.runner.credits;
      const action = getLegalActions(f.state, "runner").find(
        (a) => a.type === "break_subroutine",
      )!;
      expect(action.costs).toEqual([
        { credits: 2 },
        { trashInstalledCardId: f.ids[0] },
      ]);
      const after = useTrioAction(
        f.state,
        (a) => a.actionId === action.actionId,
      );
      expect(after.runner.credits).toBe(before - 2);
      expect(after.runner.heap).toContain(f.ids[0]);
      expect(after.runner.memoryUsed).toBe(0);
      expect(after.run!.brokenSubroutineIndexes).toEqual([
        action.payload!.subroutineIndex,
      ]);
      expect(
        getLegalActions(after, "runner").some((a) => a.source === f.ids[0]),
      ).toBe(false);
      expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        f.initial,
        after.eventLog.slice(f.initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
    },
  );
  it.each(["poor", "inactive", "prohibited", "already_broken", "wrong_window"])(
    "offers no unpaid or illegal break: %s",
    (kind) => {
      const f = trioFixture([1220], "Wall of Static");
      const action = getLegalActions(f.state, "runner").find(
        (a) => a.type === "break_subroutine",
      )!;
      if (kind === "poor") f.state.runner.credits = 1;
      if (kind === "inactive")
        f.state.cardInstances[f.ids[0]!]!.maintenance = true;
      if (kind === "prohibited") f.state.run!.noBreakSubroutinesActive = true;
      if (kind === "already_broken") f.state.run!.brokenSubroutineIndexes = [0];
      if (kind === "wrong_window") f.state = structuredClone(f.installedState);
      const before = hashState(f.state);
      expect(
        getLegalActions(f.state, "runner").some(
          (a) => a.type === "break_subroutine",
        ),
      ).toBe(false);
      const result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      });
      expect(result.ok).toBe(false);
      expect(hashState(f.state)).toBe(before);
    },
  );
  it("quotes the normal host removal cascade and all remaining board receivers", () => {
    const f = trioFixture([1220, 141]);
    // Controlled hosting dependency exercises the generic cost owner.
    f.state.cardInstances[f.ids[1]!]!.hostedOn = f.ids[0]!;
    const before = structuredClone(f.state);
    const action = getLegalActions(before, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.ids[0],
    )!;
    const q = action.runnerRunActionQuote!;
    if (!q.complete) throw Error(q.reason);
    expect(q.after.own.rig).toHaveLength(0);
    expect(q.after.own.memoryUsed).toBe(0);
    const after = useTrioAction(before, (a) => a.actionId === action.actionId);
    expect(after.runner.heap).toEqual(expect.arrayContaining(f.ids));
    expect(after.cardInstances[f.ids[1]!]!.hostedOn).toBeUndefined();
    expect(q.after).toEqual(
      visibleRunnerRunContinuationBoard({
        ...after,
        stateVersion: before.stateVersion,
      }),
    );
    expect(validateGameState(after).ok).toBe(true);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  });
  it("uses each physical copy once and leaves the other subroutines intact", () => {
    const f = trioFixture([1220, 1220], "Cortical Scanner");
    const first = useTrioAction(
      f.state,
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.ids[0] &&
        a.payload?.subroutineIndex === 1,
    );
    const second = useTrioAction(
      first,
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.ids[1] &&
        a.payload?.subroutineIndex === 0,
    );
    expect(second.run!.brokenSubroutineIndexes.slice().sort()).toEqual([0, 1]);
    expect(second.runner.heap).toEqual(expect.arrayContaining(f.ids));
    expect(second.runner.memoryUsed).toBe(0);
    expect(second.runner.credits).toBe(f.state.runner.credits - 4);
  });
});
