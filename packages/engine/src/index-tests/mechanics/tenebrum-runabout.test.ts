import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  encounterIce,
  finishRun,
  moveRunnerCardToGrip,
  nextTurn,
  tenebrumSetup,
} from "../../test-fixtures/tenebrum-fixture";
import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { restrictedHostedCredits } from "../../game/run/run-duration-payment";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";
import { nextEncounter } from "../../test-fixtures/snowball-beta-fixture";
import { maintenanceEntryFacts } from "../../game/view/maintenance-entry-facts";

const bits = (s: GameState, id: string) =>
  s.cardInstances[id]?.counters?.bit ?? 0;
const replay = (before: GameState, after: GameState) => {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
};
afterEach(() => vi.restoreAllMocks());

describe("TENEBRUM Runabout", () => {
  it.each([1, 3])(
    "loads %s only at each run start, returns unused credits after success and jack out",
    (capacity) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id !== 1053 || !impl
          ? impl
          : ({
              ...impl,
              restrictedHostedCreditSource: {
                ...impl.restrictedHostedCreditSource!,
                capacity,
              },
            } as NonNullable<ReturnType<typeof original>>);
      });
      const f = tenebrumSetup();
      expect(f.before.runner.credits - f.state.runner.credits).toBe(6);
      expect(bits(f.state, f.runabout)).toBe(0);
      expect(
        getPlayerView(f.state, "runner").own.rig!.find(
          (c) => c.instanceId === f.runabout,
        )?.memoryLimitBonus,
      ).toBe(1);
      let s = nextTurn(f.state);
      expect(bits(s, f.runabout)).toBe(0);
      const before = structuredClone(s);
      s = apply(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      );
      expect(bits(s, f.runabout)).toBe(capacity);
      s = finishRun(s);
      expect(bits(s, f.runabout)).toBe(0);
      s = apply(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      expect(bits(s, f.runabout)).toBe(capacity);
      s = apply(s, "corp", (a) => a.type === "decline_rez");
      s = apply(s, "runner", (a) => a.type === "jack_out");
      expect(bits(s, f.runabout)).toBe(0);
      expect(
        s.eventLog
          .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
          .filter(
            (e) => e.sourceDefinitionId === 1053 && e.reason === "run_end",
          )
          .map((e) => e.removedCounterAmount),
      ).toEqual([capacity, capacity]);
      replay(before, s);
    },
  );

  it("uses the same loader for a card-started run and clears on a forced run end", () => {
    const f = tenebrumSetup();
    const event = moveRunnerCardToGrip(f.state, 600);
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === event &&
        a.payload?.serverId === "hq",
    );
    expect(bits(s, f.runabout)).toBe(1);
    s = apply(s, "corp", (a) => a.type === "rez_ice");
    if (s.timingPoint === "run.jack_out_window")
      s = apply(s, "runner", (a) => a.type === "continue_run");
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    expect(bits(s, f.runabout)).toBe(0);
    replay(before, s);
  });

  it("mixes the expiring credit with Patience, preserves its deferred reward, and revalidates atomically", () => {
    const f = tenebrumSetup();
    let s = nextTurn(f.state);
    const before = structuredClone(s);
    s = encounterIce(s, "hq", 449);
    const action = getLegalActions(s, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(action).toBeDefined();
    const missingSource = structuredClone(s);
    removeFromAllZones(missingSource, f.runabout);
    missingSource.runner.heap.push(f.runabout);
    missingSource.cardInstances[f.runabout]!.zone = {
      side: "runner",
      zone: "heap",
    };
    const unchanged = hashState(missingSource);
    expect(
      applyAction(missingSource, {
        matchId: s.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(missingSource)).toBe(unchanged);
    const version = s.stateVersion;
    s = apply(s, "runner", (a) => a.actionId === action.actionId);
    expect(bits(s, f.runabout)).toBe(0);
    expect(bits(s, f.breaker)).toBe(0);
    expect(s.runner.credits).toBe(before.runner.credits);
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: version,
      }).ok,
    ).toBe(false);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
    s = finishRun(s);
    expect(bits(s, f.breaker)).toBe(1);
    expect(bits(s, f.runabout)).toBe(0);
    replay(before, s);
  });

  it("pays a non-Stealth breaker pump, excludes other purposes, and leaves an exhausted deck installed", () => {
    const f = tenebrumSetup(456, true, 226);
    // The closed maintenance-entry model does not yet project run-start funding.
    expect(maintenanceEntryFacts(f.state, "hq")).toEqual({
      complete: false,
      reason: "unsupported_entry_mechanics",
    });
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 456);
    for (const use of [
      "increase_link",
      "install_programs",
      "trash_nodes",
      "play_events",
    ] as const)
      expect(
        restrictedHostedCredits(s, use, { installCardType: "program" }),
      ).toBe(0);
    const credits = s.runner.credits;
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    expect(s.runner.credits).toBe(credits);
    expect(bits(s, f.runabout)).toBe(0);
    expect(s.runner.rig.hardware).toContain(f.runabout);
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    s = finishRun(s);
    replay(before, s);
  });

  it("replacing another or the same deck transfers no reserve and uses ordinary leave effects", () => {
    const f = tenebrumSetup(449, false);
    const spinal = moveRunnerCardToGrip(f.state, 52);
    let s = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === spinal,
    );
    const before = structuredClone(s);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === f.runabout,
    );
    expect(s.runner.heap).toContain(spinal);
    expect(bits(s, spinal)).toBe(0);
    expect(bits(s, f.runabout)).toBe(0);
    expect(s.runner.coreDamage).toBe(before.runner.coreDamage + 2);
    replay(before, s);
    s = nextTurn(s);
    const second = moveRunnerCardCopyToGrip(s, 1053);
    const reinstallBefore = structuredClone(s);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === second,
    );
    expect(s.runner.heap).toContain(f.runabout);
    expect(s.runner.rig.hardware).toEqual([second]);
    expect(bits(s, second)).toBe(0);
    replay(reinstallBefore, s);
  });
});

it("mixes Runabout with One Hand Clapping and refreshes only the latter at the next turn", () => {
  const f = tenebrumSetup(442, true, 1046);
  const before = structuredClone(f.state);
  let s = encounterIce(f.state, "hq", 442);
  s = apply(
    s,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === f.breaker &&
      a.payload?.subroutineIndex === 0,
  );
  expect(bits(s, f.runabout)).toBe(0);
  expect(bits(s, f.breaker)).toBe(2);
  expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
    breakerCreditsPaid: 2,
    breakerCreditSourceDefinitionIds: "1053,1046",
    breakerCreditSourceAmounts: "1,1",
    breakerPoolCreditsPaid: 0,
  });
  s = apply(
    s,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === f.breaker &&
      a.payload?.subroutineIndex === 1,
  );
  expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(bits(s, f.breaker)).toBe(0);
  s = finishRun(s); // the third, unbroken end-the-run subroutine fires
  expect(bits(s, f.breaker)).toBe(0);
  expect(bits(s, f.runabout)).toBe(0);
  expect(s.runner.credits).toBe(before.runner.credits);
  s = nextTurn(s);
  expect(bits(s, f.breaker)).toBe(3);
  expect(bits(s, f.runabout)).toBe(0);
  replay(before, s);
});

it.each([3, 5])(
  "funds Looking Glass's signed adjustment to %s and exact-strength break",
  (target) => {
    const f = tenebrumSetup(449, true, 1045);
    f.state.cardInstances[f.ice]!.strengthModifier = target;
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 449);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    ).toBe(false);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "pump_breaker" &&
        a.source === f.breaker &&
        a.payload?.pumpStrengthAmount === (target === 3 ? -1 : 1),
    );
    expect(bits(s, f.runabout)).toBe(0);
    expect(bits(s, f.breaker)).toBe(target === 3 ? 2 : 1);
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )?.strength,
    ).toBe(target);
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(bits(s, f.breaker)).toBe(target === 3 ? 1 : 0);
    expect(s.runner.credits).toBe(before.runner.credits);
    s = finishRun(s);
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )?.strength,
    ).toBe(4);
    s = nextTurn(s);
    expect(bits(s, f.breaker)).toBe(2);
    expect(bits(s, f.runabout)).toBe(0);
    replay(before, s);
  },
);

it.each([1041, 1044])(
  "keeps the delayed two-break reward of %s separate from Runabout's expiry",
  (breakerId) => {
    const f = tenebrumSetup(442, true, breakerId);
    f.state.cardInstances[f.ice]!.strengthModifier = -3;
    const before = structuredClone(f.state);
    let s = f.state;
    if (breakerId === 1041) {
      // Patience accumulates three credits over three real turn starts.
      for (let i = 0; i < 3; i++) s = nextTurn(s);
      expect(bits(s, f.breaker)).toBe(3);
    } else {
      // Snowball earns its first personal credit from an earlier native break.
      s = encounterIce(s, "hq", 442);
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === 0,
      );
      s = finishRun(s);
      expect(bits(s, f.breaker)).toBe(1);
    }
    const credits = s.runner.credits;
    s =
      breakerId === 1044
        ? nextEncounter(
            apply(
              s,
              "runner",
              (a) => a.type === "start_run" && a.payload?.serverId === "hq",
            ),
          )
        : encounterIce(s, "hq", 442);
    for (const index of [0, 1])
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === index,
      );
    expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(bits(s, f.runabout)).toBe(0);
    expect(bits(s, f.breaker)).toBe(0);
    expect(s.runner.credits).toBe(credits);
    if (breakerId === 1044)
      expect(
        getPlayerView(s, "runner").own.rig!.find(
          (c) => c.instanceId === f.breaker,
        )?.strength,
      ).toBe(2);
    s = finishRun(s);
    expect(s.runnerTurnFlags?.successfulRunThisTurn).toBe(false);
    expect(bits(s, f.breaker)).toBe(breakerId === 1041 ? 2 : 1);
    expect(bits(s, f.runabout)).toBe(0);
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )?.strength,
    ).toBe(0);
    replay(before, s);
  },
);

it("installing through Shell Traders during a run grants no retroactive reserve", () => {
  const f = tenebrumSetup(449, false);
  const traders = moveRunnerCardToGrip(f.state, 388);
  const before = structuredClone(f.state);
  let s = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === traders,
  );
  s = apply(
    s,
    "runner",
    (a) =>
      a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      a.payload?.targetCardId === f.runabout,
  );
  expect(s.cardInstances[f.runabout]?.counters?.shell).toBe(6);
  s = encounterIce(s, "hq", 449);
  for (let i = 0; i < 6; i++)
    s = apply(
      s,
      "runner",
      (a) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        a.payload?.targetCardId === f.runabout,
    );
  expect(s.runner.rig.hardware).toContain(f.runabout);
  expect(bits(s, f.runabout)).toBe(0);
  expect(s.cardInstances[f.runabout]?.counters?.shell ?? 0).toBe(0);
  expect(
    getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === f.runabout)
      ?.counterDisplays?.[0]?.creditPool?.runStartQuote,
  ).toBeUndefined();
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(s.run).toBeUndefined();
  s = nextTurn(s);
  expect(bits(s, f.runabout)).toBe(0);
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  );
  expect(bits(s, f.runabout)).toBe(1);
  s = finishRun(s);
  replay(before, s);
});
