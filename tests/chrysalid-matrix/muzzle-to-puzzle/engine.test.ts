import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { effectiveSubtypesForCard } from "../../../packages/engine/src/ability-engine/card-implementation-modifiers";
import { uninstallCorpInstalledCardToHq } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  assertReplay,
  breakWith,
  continueRun,
  enter,
  conversions,
  convertedWall,
  offer,
  puzzle,
} from "./fixture";

it("charges all costs, leaves no temporary window or extra click, and persists the new type only while installed", () => {
  const { s, ice, source, encounter, passed, converted } = convertedWall();
  expect(conversions(encounter)).toHaveLength(0);
  expect(passed.runner.credits).toBe(encounter.runner.credits - 2);
  expect(converted.runner.credits).toBe(passed.runner.credits - 3);
  expect(converted.runner.clicks).toBe(passed.runner.clicks);
  expect(converted.runner.heap).toContain(source);
  expect(effectiveSubtypesForCard(converted, ice)).toEqual(["code_gate"]);
  expect(conversions(converted)).toHaveLength(0);
  assertReplay(s, converted);
  const copy = structuredClone(converted);
  uninstallCorpInstalledCardToHq(copy, ice);
  expect(
    copy.cardInstances[ice]?.installedIceSubtypeConversions,
  ).toBeUndefined();
  expect(effectiveSubtypesForCard(copy, ice)).toEqual(["wall"]);
  const reinstalled = putCorpIceOnServer(copy, "rd", 449);
  expect(reinstalled).toBe(ice);
  expect(effectiveSubtypesForCard(copy, reinstalled)).toEqual(["wall"]);
});

it("uses the true pump and does not allow the other breaker's pass or an already closed window", () => {
  const f = puzzle(491, true);
  const pumped = apply(
    f.encounter,
    offer(
      f.encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.source,
    ),
  );
  expect(pumped.runner.credits).toBe(f.encounter.runner.credits - 3);
  expect(
    conversions(continueRun(breakWith(f.encounter, f.other!))),
  ).toHaveLength(0);
  const passed = continueRun(breakWith(pumped, f.source));
  expect(conversions(passed)).toHaveLength(1);
  expect(conversions(continueRun(passed))).toHaveLength(0);
  assertReplay(f.s, passed);
});

it("has no paid offer without funds, and a multi-keyword ICE loses only the chosen keyword", () => {
  const poor = puzzle(449, false, 4);
  expect(
    conversions(continueRun(breakWith(poor.encounter, poor.source))),
  ).toHaveLength(0);
  const turnstile = puzzle(1022);
  const passed = continueRun(breakWith(turnstile.encounter, turnstile.source));
  const offers = conversions(passed);
  expect(offers.map((a) => a.payload?.convertedIceSubtypeFrom).sort()).toEqual([
    "sentry",
    "wall",
  ]);
  const after = apply(
    passed,
    offers.find((a) => a.payload?.convertedIceSubtypeFrom === "wall")!,
  );
  expect(effectiveSubtypesForCard(after, turnstile.ice).sort()).toEqual([
    "code_gate",
    "sentry",
  ]);
  assertReplay(turnstile.s, after);
});

it("does not mistake a fully broken ICE with mixed breaker attribution for this source", () => {
  const f = puzzle(449, true);
  f.s.cardInstances[f.ice]!.counters = { mark: 1 };
  const encounter = enter(f.s, f.ice);
  const pumped = apply(
    encounter,
    offer(
      encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.source,
    ),
  );
  const split = breakWith(breakWith(pumped, f.source), f.other!, 1);
  expect(split.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  const passed = continueRun(split);
  expect(passed.run?.fullyBrokenPassedIcePendingId).toBe(f.ice);
  expect(conversions(passed)).toHaveLength(0);
  assertReplay(f.s, passed);
});
