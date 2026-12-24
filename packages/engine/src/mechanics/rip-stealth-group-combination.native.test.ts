import { expect, it } from "vitest";
import { getLegalActions, hashState, replayEvents } from "../index";
import {
  apply,
  cardCounterAmount,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { redirectorEncounter } from "../../../../tests/cards/redirector/fixture";
import { softReset } from "../../../../tests/cards/soft-reset/fixture";

it("uses up Cloak in a real run, refreshes it with Soft Reset, and only then can Redirector pay again", () => {
  const f = redirectorEncounter("wall", 3);
  const s = f.encounter;
  const source = "soft-reset-group-grip";
  s.runner.grip.push(source);
  s.cardInstances[source] = {
    instanceId: source,
    definitionId: softReset,
    owner: "runner",
    controller: "runner",
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "grip" },
    advancementCounters: 0,
    strengthModifier: 0,
  };
  const exhaust = (start: typeof s) => {
    let run = start;
    for (const type of ["pump_breaker", "pump_breaker", "break_subroutine"] as const) {
      const bit = cardCounterAmount(run, f.stealthSources[0]!, "bit");
      const pool = run.runner.credits;
      const badPublicity = run.run?.badPublicityCredits;
      run = apply(run, "runner", (a) => a.type === type && a.source === f.breaker);
      expect(cardCounterAmount(run, f.stealthSources[0]!, "bit")).toBe(bit - 1);
      expect(run.runner.credits).toBe(pool);
      expect(run.run?.badPublicityCredits).toBe(badPublicity);
    }
    return run;
  };
  const firstBreak = exhaust(s);
  const passed = apply(firstBreak, "runner", (a) => a.type === "continue_run");
  const sameTurn = apply(passed, "runner", (a) => a.type === "jack_out");
  expect(cardCounterAmount(sameTurn, f.stealthSources[0]!, "bit")).toBe(0);
  const noRefresh = apply(
    sameTurn,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.server,
  );
  expect(
    getLegalActions(noRefresh, "runner").some((a) => a.source === f.breaker),
  ).toBe(false);
  const stopped = apply(noRefresh, "runner", (a) => a.type === "continue_run");
  expect(stopped.run).toBeUndefined();
  const reset = apply(
    sameTurn,
    "runner",
    (a) => a.type === "play_event" && a.source === source,
  );
  expect(cardCounterAmount(reset, f.stealthSources[0]!, "bit")).toBe(3);
  expect(reset.runner.credits).toBe(10);
  const wanted = apply(
    reset,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.server,
  );
  const secondBreak = exhaust(wanted);
  expect(secondBreak.runner.credits).toBe(10);
  expect(secondBreak.run?.badPublicityCredits).toBe(2);
  expect(cardCounterAmount(secondBreak, f.stealthSources[0]!, "bit")).toBe(0);
  const through = apply(
    secondBreak,
    "runner",
    (a) => a.type === "continue_run",
  );
  expect(through.run?.fullyBrokenIceIds).toContain(f.ice);
  for (const after of [through, stopped])
    expect(
      replayEvents(s, after.eventLog.slice(s.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
});
