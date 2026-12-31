import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { RandomPurposeCode } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  putCorpIceOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { createCounterTurnRuntimeServices } from "./counter-turn-runtime-services";
import { createLookupRuntimeServices } from "./lookup-runtime-services";
import { queueIncubatorStartOfTurnTransforms } from "./runtime-port-bindings";

const counters = createCounterTurnRuntimeServices(
  createLookupRuntimeServices(),
);
/** Controlled public Corp-main fixture; no HQ access, discard or selection
 * is played. Each pool count is declared, rather than acquired by a hidden run. */
function fixture(incubate: number, cockroach: number) {
  const state = createGameAfterSetup({
    seed: "u27-public-pool-fixed",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: DEMO_DECKS.demo_corp_001,
  });
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.activeSide = "corp";
  state.corp.clicks = 3;
  state.corp.credits = 40;
  state.purgeableRunnerVirusCounters = { corp: { incubate, cockroach } };
  return state;
}
it.each([0, 1, 4])(
  "reads the current public pool and reaches only the ordinary Runner-start boundary with %i counters",
  (count) => {
    const before = fixture(count, 1);
    const oldHash = hashState(before),
      oldRandom = before.randomCounter;
    expect(counters.incubatorCounterTotal(before)).toBe(count);
    expect(counters.cockroachCounterTotal(before)).toBe(1);
    expect(counters.cockroachRandomHqDiscardActive(before)).toBe(false);
    before.purgeableRunnerVirusCounters!.corp!.cockroach = 2;
    expect(counters.cockroachRandomHqDiscardActive(before)).toBe(true);
    before.purgeableRunnerVirusCounters!.corp!.cockroach = 1;
    expect(hashState(before)).toBe(oldHash);
    expect(before.randomCounter).toBe(oldRandom);
    expect(
      getLegalActions(before, "corp").some((a) => a.type === "end_turn"),
    ).toBe(true);
    const next = apply(before, "corp", (a) => a.type === "end_turn");
    // Stop immediately at the native boundary. No pending choice fields or
    // options are inspected or selected, no further transition is played.
    expect(next.purgeableRunnerVirusCounters?.corp?.incubate ?? 0).toBe(count);
    expect(next.purgeableRunnerVirusCounters?.corp?.cockroach ?? 0).toBe(1);
    const rolls = next.randomDrawRecords
      .slice(before.randomDrawRecords.length)
      .filter((r) => r.purpose[0] === RandomPurposeCode.VirusRunnerStartDie);
    expect(rolls).toHaveLength(count);
    expect(next.randomCounter - before.randomCounter).toBe(count);
    const publicJournal = next.eventLog.slice(before.eventLog.length);
    expect(publicJournal).toHaveLength(1);
    const visible = (side: "runner" | "corp") =>
      getPlayerView(next, side).publicEvents.filter(
        (e) => e.stateVersionAfter === next.stateVersion,
      );
    // Only public receipts; neither player's protected choice data is accessed.
    expect(visible("runner")).toEqual(visible("corp"));
    const replay = replayEvents(before, publicJournal);
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(hashState(replay.state)).toBe(hashState(next));
      expect(replay.state.randomCounter).toBe(next.randomCounter);
      expect(replay.state.randomDrawRecords).toEqual(next.randomDrawRecords);
    }
    expect(hashState(before)).toBe(oldHash);
    if (count === 0) {
      const again = structuredClone(next),
        afterHash = hashState(again);
      expect(queueIncubatorStartOfTurnTransforms(again)).toBe(false);
      expect(hashState(again)).toBe(afterHash);
      expect(again.randomCounter).toBe(next.randomCounter);
    }
  },
);

it("purges the controlled public pools through the ordinary legal action and uses the fresh zero on next start", () => {
  const before = fixture(4, 2);
  expect(counters.cockroachRandomHqDiscardActive(before)).toBe(true);
  const ice = putCorpIceOnServer(before, "hq", 589);
  Object.assign(before.cardInstances[ice]!, {
    faceup: true,
    rezzed: true,
    counters: { virus: 1 },
  });
  const purge = apply(before, "corp", (a) => a.type === "purge_virus_counters");
  expect(counters.incubatorCounterTotal(purge)).toBe(0);
  expect(counters.cockroachCounterTotal(purge)).toBe(0);
  expect(counters.cockroachRandomHqDiscardActive(purge)).toBe(false);
  const next =
    purge.activeSide === "corp"
      ? apply(purge, "corp", (a) => a.type === "end_turn")
      : purge;
  expect(next.activeSide).toBe("runner");
  expect(next.randomDrawRecords).toEqual(before.randomDrawRecords);
  const journal = next.eventLog.slice(before.eventLog.length);
  expect(journal).toHaveLength(purge.activeSide === "corp" ? 2 : 1);
  const replay = replayEvents(before, journal);
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(next));
});

it("continues Incubator choices without rolling again after the pool changes", () => {
  const count = 24;
  const before = fixture(count, 1);
  let state = apply(before, "corp", (a) => a.type === "end_turn");
  const pending = state.runnerTurnFlags?.incubatorPendingTransforms ?? 0;
  expect(pending).toBeGreaterThan(1);
  expect(state.randomCounter - before.randomCounter).toBe(count);
  const afterRolls = state.randomDrawRecords;
  for (let i = 0; i < pending; i++) {
    expect(state.runnerTurnFlags?.incubatorPendingTransforms).toBe(pending - i);
    expect(state.pendingChoice?.source).toMatch(/^v191\.incubator_transform/);
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const target = state.pendingChoice!.options.find(
      (o) => o.value === "corp_pool:incubate",
    );
    expect(target).toBeDefined();
    state = applyChoice(state, "runner", target!.id);
    expect(state.purgeableRunnerVirusCounters?.corp?.incubate).toBe(
      count + i + 1,
    );
    expect(state.randomDrawRecords).toEqual(afterRolls);
  }
  expect(state.runnerTurnFlags?.incubatorPendingTransforms).toBe(0);
  expect(
    state.pendingChoice?.source.startsWith("v191.incubator_transform"),
  ).not.toBe(true);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  expect(replay.state.randomDrawRecords).toEqual(afterRolls);
});
