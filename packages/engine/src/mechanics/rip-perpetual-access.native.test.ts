import { expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, cardCounterAmount } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  perpetualAccess,
  perpetualAccessLabyrinthFixture,
  perpetualAccessPatternTranscript,
} from "../../../../tests/cards/perpetual-access/fixture";

const receipts = (
  state: ReturnType<typeof perpetualAccessPatternTranscript>["marked"],
  side: "corp" | "runner",
) =>
  getPlayerView(state, side).publicEvents.flatMap(
    (e) => e.publicPayload.resolvedEffects ?? [],
  );
function replay(
  before: Parameters<typeof replayEvents>[0],
  end: Parameters<typeof replayEvents>[0],
) {
  expect(validateGameState(end).ok).toBe(true);
  expect(
    replayEvents(before, end.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
}

it.each([2, 3])(
  "only trashes when the actual run ends at %i + two real placements",
  (starting) => {
    const f = perpetualAccessPatternTranscript(starting);
    const [first, second] = f.sinks as [string, string];
    expect(f.marked.run).toBeDefined();
    expect(cardCounterAmount(f.marked, first, "rip")).toBe(starting + 2);
    expect(cardCounterAmount(f.marked, second, "rip")).toBe(0);
    expect(
      f.breakers.map((card) => cardCounterAmount(f.marked, card, "rip")),
    ).toEqual([1, 0]);
    expect(cardCounterAmount(f.marked, f.nonBreaker, "rip")).toBe(0);
    expect(f.marked.runner.heap).not.toContain(first);
    expect(f.end.run).toBeUndefined();
    expect(f.end.runner.heap.includes(first)).toBe(starting === 3);
    expect(f.end.runner.rig.programs).toContain(second);
    for (const side of ["corp", "runner"] as const) {
      expect(
        receipts(f.marked, side).filter(
          (effect) => effect.sourceDefinitionId === 1107,
        ),
      ).toMatchObject([
        {
          cardDefinitionId: perpetualAccess,
          redirectedCounterFromDefinitionId: 226,
          remainingCounters: starting + 1,
        },
        {
          cardDefinitionId: perpetualAccess,
          redirectedCounterFromDefinitionId: 248,
          remainingCounters: starting + 2,
        },
      ]);
      const lost = receipts(f.end, side).find(
        (effect) => effect.reason === "run_end_rip_counter_threshold",
      );
      if (starting === 3)
        expect(lost).toMatchObject({
          sourceDefinitionId: perpetualAccess,
          sourceTrashed: true,
          amount: 5,
        });
      else expect(lost).toBeUndefined();
    }
    replay(f.state, f.end);
  },
);

it("collects one real Labyrinth marker from a surviving breaker but not from the Icepick already back in Grip", () => {
  const f = perpetualAccessLabyrinthFixture({ useIcepick: true });
  expect(f.beforePass.runner.grip).toContain(f.secondBreaker);
  expect(f.counterAmount).toBe(5);
  expect(f.passed.runner.heap).not.toContain(f.sink);
  expect(cardCounterAmount(f.passed, f.breaker, "rip")).toBe(0);
  expect(
    receipts(f.passed, "corp").filter(
      (effect) => effect.redirectedCounterFromDefinitionId !== undefined,
    ),
  ).toMatchObject([
    {
      sourceDefinitionId: 1125,
      redirectedCounterFromDefinitionId: 1178,
      cardDefinitionId: perpetualAccess,
    },
  ]);
  replay(f.before, f.passed);
});

it("doesn't invent a placement for Icepick alone after its return or alter Labyrinth's unmarked condition", () => {
  const f = perpetualAccessLabyrinthFixture({
    useDecoder: false,
    useIcepick: true,
  });
  expect(f.counterAmount).toBe(4);
  expect(f.passed.runner.grip).toContain(f.secondBreaker);
  expect(f.passed.run).toBeDefined();
  expect(
    receipts(f.passed, "runner").some(
      (effect) => effect.redirectedCounterFromDefinitionId !== undefined,
    ),
  ).toBe(false);
  replay(f.before, f.passed);
});

it("checks the threshold on an unsuccessful run as well, but keeps it through the pass step", () => {
  const f = perpetualAccessLabyrinthFixture({ counters: 4 });
  expect(f.passed.runner.rig.programs).toContain(f.sink);
  const stopped = apply(f.passed, "runner", (a) => a.type === "jack_out");
  expect(stopped.run).toBeUndefined();
  expect(stopped.runner.heap).toContain(f.sink);
  expect(receipts(stopped, "runner")).toEqual(expect.arrayContaining([
    expect.objectContaining({ reason: "run_end_rip_counter_threshold", amount: 5, sourceTrashed: true }),
  ]));
  replay(f.before, stopped);
});
