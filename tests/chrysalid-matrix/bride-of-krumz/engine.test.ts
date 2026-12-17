import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { iceStrengthModifierBonusFor } from "../../../packages/engine/src/ability-engine/ice-strength-modifiers";
import {
  apply,
  assertReplay,
  finishTrace,
  offer,
  reachTrace,
  ready,
  rez,
  spend,
} from "./fixture";

it("loads exactly one bit when rezzed, not liquid credits or a second turn-start bit", () => {
  const f = ready();
  expect(cardCounter(f.s, f.bride, "bit")).toBe(0);
  expect(cardCounter(f.rezzed, f.bride, "bit")).toBe(1);
  expect(f.rezzed.corp.credits).toBe(f.s.corp.credits - 2);
  const gains = apply(
    f.rezzed,
    offer(f.rezzed, "corp", (a) => a.type === "gain_credit"),
  );
  expect(cardCounter(gains, f.bride, "bit")).toBe(1);
  expect(
    cardCounter(
      toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(gains)),
      f.bride,
      "bit",
    ),
  ).toBe(1);
  const short = structuredClone(f.rezzed);
  short.corp.credits = 1;
  expect(
    getLegalActions(short, "corp").some(
      (a) => a.type === "rez_card" && a.source === f.tesseract,
    ),
  ).toBe(false);
  expect(cardCounter(short, f.bride, "bit")).toBe(1);
  assertReplay(f.s, gains);
});

it("buffs only the current all-trace sequence and removes the buff when an effective nontrace appears", () => {
  const f = ready();
  expect(
    iceStrengthModifierBonusFor(f.rezzed, f.trace, f.trace) -
      iceStrengthModifierBonusFor(f.s, f.trace, f.trace),
  ).toBe(1);
  expect(
    iceStrengthModifierBonusFor(f.rezzed, f.dynamic, f.dynamic) -
      iceStrengthModifierBonusFor(f.s, f.dynamic, f.dynamic),
  ).toBe(1);
  expect(
    iceStrengthModifierBonusFor(f.rezzed, f.wall, f.wall) -
      iceStrengthModifierBonusFor(f.s, f.wall, f.wall),
  ).toBe(0);
  const mixed = rez(f.rezzed, f.tesseract);
  expect(iceStrengthModifierBonusFor(mixed, f.dynamic, f.dynamic)).toBe(
    iceStrengthModifierBonusFor(f.s, f.dynamic, f.dynamic),
  );
  expect(iceStrengthModifierBonusFor(mixed, f.trace, f.trace)).toBe(
    iceStrengthModifierBonusFor(f.rezzed, f.trace, f.trace),
  );
  const view = getPlayerView(mixed, "runner");
  const published = view.servers.find((s) => s.id === "r1")!.ice[0]!
    .effectiveRunQuote!;
  expect(published.subroutines.map((s) => s.type)).toEqual([
    "initiate_trace",
    "end_the_run_unless_runner_pays",
  ]);
  assertReplay(f.s, mixed);
});

it("spends the actual hosted bit in a live trace and refills only on the next Corp turn", () => {
  const f = ready();
  const binding = reachTrace(f.rezzed, f.trace);
  const credits = binding.corp.credits;
  expect(cardCounter(binding, f.bride, "bit")).toBe(1);
  const settled = finishTrace(spend(binding, f.bride));
  expect(cardCounter(settled, f.bride, "bit")).toBe(0);
  expect(settled.corp.credits).toBe(credits);
  expect(settled.run).toBeUndefined();
  const refreshed = toCorpTurnFromRunnerMain(settled);
  expect(cardCounter(refreshed, f.bride, "bit")).toBe(1);
  assertReplay(f.s, refreshed);
});
