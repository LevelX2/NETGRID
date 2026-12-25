import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import { electronsFixture } from "../../../../../tests/cards/rip-trace/electrons-fixture";

it("Wall of Electrons consumes one seeded W6 draw and ends the run only when the roll is strictly lower", () => {
  const baseline = electronsFixture(0);
  for (const [threshold, ends] of [
    [0, false],
    [baseline.dieRoll, false],
    [baseline.dieRoll + 1, true],
  ] as const) {
    const f = electronsFixture(threshold);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 3);
    expect(f.dieRoll).toBe(baseline.dieRoll);
    expect(f.result.run === undefined).toBe(ends);
    expect(f.receipt).toMatchObject({
      amount: threshold,
      endedRun: ends,
      dieRoll: baseline.dieRoll,
    });
    expect(f.result.randomCounter).toBe(f.encounter.randomCounter + 1);
    expect(f.result.randomDrawRecords).toHaveLength(
      f.encounter.randomDrawRecords.length + 1,
    );
    expect(f.result.randomDrawRecords.at(-1)?.purpose).toEqual([
      66,
      f.encounter.run!.runId,
      f.ice,
      0,
    ]);
    const installation = f.encounter.cardInstances[f.ice]!.publicInstallation;
    expect(installation).toMatch(/^installed-position-v2:\d+$/);
    for (const side of ["corp", "runner"] as const) {
      const ref = side === "corp" ? f.ice : installation;
      const view = getPlayerView(f.encounter, side);
      const ice = view.servers
        .find((s) => s.id === "rd")!
        .ice.find((c) => c.instanceId === ref);
      expect(ice).toMatchObject({
        known: true,
        definitionId: 1144,
        effectiveRunQuote: { iceInstanceId: ref },
      });
      expect(view.run?.encounteredIce?.instanceId).toBe(ref);
      if (side === "runner")
        expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.ice));
      const quote = ice?.effectiveRunQuote;
      expect(quote?.subroutines[0]?.randomEndRunSuccesses).toBe(
        Math.max(0, Math.min(6, threshold - 1)),
      );
    }
    const replay = replayEvents(
      f.before,
      f.result.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.actualFinalStateHash).toBe(hashState(f.result));
    expect(replay.state.randomDrawRecords).toEqual(f.result.randomDrawRecords);
  }
});

it("Wall of Electrons does not spend a draw if broken, and rejects stale encounter actions", () => {
  const f = electronsFixture(7);
  const old = getLegalActions(f.encounter, "runner").find(
    (a) => a.type === "continue_run",
  )!;
  expect(old.payload?.encounterWillEndRun).toBe(true);
  let state = f.encounter;
  for (let i = 0; i < 2; i++)
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: old.actionId,
      clientKnownStateVersion: f.encounter.stateVersion,
      idempotencyKey: "rip-electrons-stale",
    }).ok,
  ).toBe(false);
  state = apply(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.run).toBeDefined();
  expect(state.randomCounter).toBe(f.encounter.randomCounter);
  expect(state.randomDrawRecords).toEqual(f.encounter.randomDrawRecords);
});
