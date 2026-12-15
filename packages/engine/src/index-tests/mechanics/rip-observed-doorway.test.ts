import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { observedDoorwayFixture } from "../../../../../tests/cards/observed-doorway/fixture";

it.each(
  [1131, 1132].flatMap((id) =>
    [false, true].map((marked) => [marked, id] as const),
  ),
)(
  "revalidates the run-ending condition at the actual subroutine (%s, %i)",
  (marked, id) => {
    const f = observedDoorwayFixture(marked, id);
    const s = apply(f.encounter, "runner", (a) => a.type === "continue_run");
    const effect = getPlayerView(s, "runner")
      .publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .find(
        (e) => e.sourceDefinitionId === id && e.kind === "resolve_subroutine",
      );
    expect(effect).toMatchObject({ endedRun: marked });
    if (marked) expect(s.run).toBeUndefined();
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(marked ? 1 : 0);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);
it("marks a used breaker once after encounter, and buys removal without touching other counters", () => {
  const f = observedDoorwayFixture(false);
  let s = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(0);
  s = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(0);
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(1);
  for (const side of ["runner", "corp"] as const) {
    expect(
      getPlayerView(s, side).publicEvents.flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      ),
    ).toContainEqual(
      expect.objectContaining({
        kind: "counter_change",
        counterType: "rip",
        sourceDefinitionId: 1131,
        cardDefinitionId: 226,
        addedCounterAmount: 1,
      }),
    );
  }
  for (let step = 0; s.run && step < 12; step++) {
    const offers = getLegalActions(s, s.activeSide);
    const next = [
      "jack_out",
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
      "steal_agenda",
    ]
      .map((type) => offers.find((a) => a.type === type))
      .find((a) => a !== undefined);
    if (!next)
      throw Error(`unclosed run ${offers.map((a) => a.type).join(", ")}`);
    s = apply(s, next.side, (a) => a.actionId === next.actionId);
  }
  expect(s.run).toBeUndefined();
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(1);
  const credits = s.runner.credits,
    clicks = s.runner.clicks;
  const offer = getLegalActions(s, "runner").find(
    (a) => a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
  )!;
  expect(offer.costs).toEqual([{ clicks: 1, credits: 1 }]);
  s = apply(s, "runner", (a) => a.actionId === offer.actionId);
  expect(s.runner).toMatchObject({ credits: credits - 1, clicks: clicks - 1 });
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(0);
  expect(
    replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
it("a pump alone counts as use, but does not make the just-resolving subroutine stop the run", () => {
  const f = observedDoorwayFixture(false);
  let s = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(1);
  expect(
    getPlayerView(s, "runner").publicEvents.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    ),
  ).toContainEqual(
    expect.objectContaining({
      subroutineType: "end_the_run_if_runner_icebreaker_counter",
      endedRun: false,
    }),
  );
});

it("Oral Exam charges 4 to rez and needs 3 paid pumps at strength zero before a break", () => {
  const f = observedDoorwayFixture(true, 1132);
  expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 4);
  let s = f.encounter;
  for (let n = 0; n < 3; n++) {
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.source === f.breaker && a.type === "break_subroutine",
      ),
    ).toBe(false);
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(1);
  }
  expect(s.runner.credits).toBe(f.before.runner.credits - 3);
  s = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(s, f.breaker, "rip")).toBe(2);
  expect(
    replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
