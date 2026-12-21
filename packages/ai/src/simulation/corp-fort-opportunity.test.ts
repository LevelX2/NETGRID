import { expect, it } from "vitest";
import { fortTiming, missingReserve, priceFort } from "./corp-fort-value";

it("charges only the joint event of another target and no matching replacement", () => {
  // Four cards. A, A, ICE and an operation have twelve ordered pairs.
  expect(missingReserve("second_agenda", 4, 2, 1, 0)).toBeCloseTo(2 / 12);
  expect(missingReserve("next_agenda", 4, 2, 1, 0)).toBeCloseTo(6 / 12);
  expect(missingReserve("central", 4, 2, 1, 0)).toBeCloseTo(6 / 12);
  expect(missingReserve("next_agenda", 4, 2, 0, 0)).toBeCloseTo(10 / 12);
  expect(missingReserve("central", 4, 2, 0, 1)).toBe(0);
  expect(missingReserve("covered", 4, 2, 0, 0)).toBe(0);
  expect(missingReserve("next_agenda", 1, 1, 0, 0)).toBeNull();
  expect(() => missingReserve("central", 4, 2, 3, 0)).toThrow("inventory");
});

it("changes the sign with the available supply, keeping the visible project and credits fixed", () => {
  const delta = (stoppers: number, held = 0) =>
    priceFort(0.5, missingReserve("next_agenda", 5, 2, stoppers, held)!, 8, 4);
  expect(delta(0).total).toBeLessThan(0);
  expect(delta(2).total).toBeGreaterThan(0);
  expect(delta(0, 1).total).toBe(1.5);
  expect(priceFort(0, 0, 4, 0).total).toBe(-2);
});

it("does not spend a click twice or count a payment that only recoups activation", () => {
  const income = { kind: "income" as const, cost: 3, payout: 3 };
  expect(fortTiming(income, 3, [1, 3], 2).earlier).toBe(false);
  const profitable = { ...income, payout: 5 };
  expect(fortTiming(profitable, 3, [1, 3], 2)).toMatchObject({
    prepared: 2,
    deferred: null,
    earlier: true,
  });
  expect(fortTiming(profitable, 3, [3, 3], 2).earlier).toBe(false);
  expect(fortTiming(profitable, 2, [1, 3], 2).earlier).toBe(false);
  expect(fortTiming(profitable, 3, [1, 3], 1).earlier).toBe(false);
  const agenda = {
    kind: "agenda" as const,
    advance: 2,
    afterScore: 0,
    delay: true,
  };
  expect(fortTiming(agenda, 4, [3, 3], 2)).toMatchObject({
    prepared: 2,
    deferred: 2,
    earlier: false,
  });
  expect(
    fortTiming({ ...agenda, delay: false, afterScore: 1 }, 2, [3, 3], 2)
      .earlier,
  ).toBe(false);
});
