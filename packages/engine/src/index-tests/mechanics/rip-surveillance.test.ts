import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  finishSurveillanceRun,
  surveillance,
  surveillanceFixture,
} from "../../../../../tests/cards/surveillance/fixture";

it.each([0, 1, 2])(
  "counts repeated failed and successful runs once per active copy (%i copies)",
  (copies) => {
    const f = surveillanceFixture({ copies });
    const result = finishSurveillanceRun(
      finishSurveillanceRun(finishSurveillanceRun(f.start, false), false),
      true,
    );
    expect(result.runnerTurnFlags?.runAttemptsThisTurn).toBe(3);
    expect(result.runnerTurnRunHistory?.current).toEqual(["archives"]);
    const end = getLegalActions(result, "runner").filter(
      (a) => a.type === "end_turn",
    );
    expect(end).toHaveLength(1);
    expect(end[0]?.payload?.runnerRunHistoryEndTurnGainQuote ?? 0).toBe(
      3 * copies,
    );
    const next = apply(result, "runner", (a) => a.type === "end_turn");
    expect(next.runner.credits).toBe(3 * copies);
    for (const side of ["corp", "runner"] as const) {
      const effects =
        getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects ?? [];
      expect(
        effects.filter((effect) => effect.sourceDefinitionId === surveillance),
      ).toEqual(
        Array.from({ length: copies }, () =>
          expect.objectContaining({
            kind: "gain_credits",
            amount: 3,
            runCount: 3,
          }),
        ),
      );
    }
    expect(next.runnerTurnFlags?.runAttemptsThisTurn).toBe(0);
    expect(
      replayEvents(f.start, next.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("does not pay without a run, while inactive, on the Corp's end, or twice on the next turn", () => {
  const f = surveillanceFixture();
  const zero = apply(f.start, "runner", (a) => a.type === "end_turn");
  expect(zero.runner.credits).toBe(0);
  const started = finishSurveillanceRun(f.start, true);
  const inactive = structuredClone(started);
  inactive.cardInstances[f.sources[0]!]!.faceup = false;
  expect(
    apply(inactive, "runner", (a) => a.type === "end_turn").runner.credits,
  ).toBe(0);
  const corp = toCorpTurnFromRunnerMain(started);
  expect(corp.runner.credits).toBe(1);
  const second = toRunnerTurnFromCorpMain(corp);
  expect(second.runner.credits).toBe(1);
  expect(
    apply(second, "runner", (a) => a.type === "end_turn").runner.credits,
  ).toBe(1);
});

it("counts a direct jack-out before access, with no pending voluntary payout", () => {
  const { start } = surveillanceFixture();
  const defense = start.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  start.cardInstances[defense]!.faceup = false;
  start.cardInstances[defense]!.rezzed = false;
  const approach = apply(
    start,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const passed = apply(approach, "corp", (a) => a.type === "decline_rez");
  const stopped = apply(passed, "runner", (a) => a.type === "jack_out");
  expect(stopped.run).toBeUndefined();
  expect(stopped.runnerTurnRunHistory?.current).toEqual([]);
  const end = apply(stopped, "runner", (a) => a.type === "end_turn");
  expect(end.runner.credits).toBe(1);
});
