import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { toCorpTurnFromRunnerMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, assertReplay, choose, earned, offer, start } from "./fixture";

it("rolls only after acceptance, uses the three exact payout bands and replays", () => {
  const observed = new Set<number>();
  for (let i = 0; i < 32 && observed.size < 3; i++) {
    const f = start(`cm-r002-band-${i}`);
    expect(f.awaiting.pendingChoice?.source).toBe(
      "runner_start.hardware_reserve_roll",
    );
    const declined = choose(f.awaiting, "decline");
    expect(declined.randomCounter).toBe(f.awaiting.randomCounter);
    expect(cardCounter(declined, f.source, "bit")).toBe(0);
    const rolled = choose(f.awaiting, "roll");
    expect(rolled.randomCounter).toBe(f.awaiting.randomCounter + 1);
    const event = getPlayerView(rolled, "runner").publicEvents.at(
      -1,
    )!.publicPayload;
    const die = Number(event.runnerHardwareReserveRollDie);
    expect(die).toBeGreaterThanOrEqual(1);
    expect(die).toBeLessThanOrEqual(6);
    const expected = die <= 3 ? 1 : die <= 5 ? 2 : 3;
    expect(cardCounter(rolled, f.source, "bit")).toBe(expected);
    observed.add(expected);
    if (i === 0) {
      assertReplay(f.before, rolled);
      assertReplay(f.before, declined);
    }
  }
  expect([...observed].sort()).toEqual([1, 2, 3]);
});

it("pays for non-Deck hardware, never a program, and clears the unused reserve at end of turn", () => {
  const f = earned();
  const options = getLegalActions(f.after, "runner");
  expect(
    options.some((a) => a.type === "install_card" && a.source === f.program),
  ).toBe(false);
  const hw = offer(
    f.after,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === f.hardware &&
      a.payload?.runnerHardwareInstallReservePayment === true,
  );
  const reserve = cardCounter(f.after, f.source, "bit");
  const installed = apply(f.after, hw);
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.rig.hardware).toContain(f.hardware);
  expect(cardCounter(installed, f.source, "bit")).toBe(reserve - 1);
  const end = toCorpTurnFromRunnerMain(installed);
  expect(cardCounter(end, f.source, "bit")).toBe(0);
  expect(end.runner.credits).toBe(0);
  assertReplay(f.before, end);
});
